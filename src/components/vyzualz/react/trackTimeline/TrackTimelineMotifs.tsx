import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TrackTimelineArrangement } from './TrackTimelineArrangement'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { useSectionColor } from '../../../../features/appearance/sectionColors'
import { TimelineGroupHeading } from './TrackTimelineGroupHeader'
import { FILL_FLAG, TAG_HEIGHT, TTV, drawBlock, drawChip, drawCueStem, drawCueTag, drawFillFlag, drawMarker, drawMomentTag, drawPackedBlock, drawPhrase, drawPssiCard, drawSectionBar, motifColor, tagWidth } from './trackTimelineStyle'
import { cueLaneItems, cueTagName, layoutTags, momentLaneItems, packTiers } from './trackTimelineSources'
import type { VzCueMarker } from '../../../../types/cue'
import type { AudioEngine } from '../../../../hooks/useAudioEngine'
import type { BeatMarkerMI, TrackSectionMI } from '../../../../features/musicIntelligence/types'
import { trustedPhrases } from '../../../../features/musicIntelligence/motif/analyzeMotifs'
import { retryMotifAnalysis } from '../../../../features/musicIntelligence/motif/scheduling'
import type { MotifAnalysis, MotifInput, MotifPassage, MotifSoundEvent, MotifState } from '../../../../features/musicIntelligence/motif/types'
import type { TrackTimelineModel } from './trackTimelineModel'
import type { TrackTimelineViewport } from './trackTimelineViewport'
import { NO_CUES_MESSAGE, formatSelection, formatTime } from './trackTimelineCanvas'
export interface Item { start: number; end: number; label: string; family?: string | null; role?: string; details: string[]; kind?: string; color?: string; detail?: string; segments?: number; derived?: boolean; /** Shorter text for the block itself, where `label` names the item elsewhere. */ short?: string }
/** What a lane draws: solid motif chips, tinted blocks (banded for roles and rests), packed tiers of small blocks, stem
    markers, or one of the Source comparison styles (section bars, phrases, PSSI cards, fill flags, cue tags and moment tags). */
export type LaneVariant = 'chip' | 'block' | 'banded' | 'packed' | 'marker' | 'change' | 'section' | 'phrase' | 'card' | 'fill' | 'cue' | 'moment'
const LANE_HEIGHTS: Record<LaneVariant, number> = { chip: 32, block: 32, banded: 32, packed: 44, change: 27, marker: 26, section: 36, phrase: 30, card: 50, fill: 30, cue: 28, moment: 48 }
const PACKED_TIER = { top: 2, height: 12, gap: 1 } as const
interface TagBox { x1: number; x2: number; y1: number; y2: number; item: Item }
const stamp = (t: number) => `${t.toFixed(3)} s`
export function Lane({ label, items, count = items.length, emptyText, loading = false, grid = [], viewport, selected, notes = true, variant = 'block', onSelect, onSeek }: {
  /** Shown across the middle of a lane that has nothing at all, in place of "Unavailable" beside its name. */
  emptyText?: string
  /** Still being analyzed: an empty lane is not called unavailable. */
  loading?: boolean
  label: string; items: Item[]; count?: number; grid?: BeatMarkerMI[]; viewport: TrackTimelineViewport
  selected: Item | null; notes?: boolean; variant?: LaneVariant; onSelect: (item: Item) => void; onSeek: (t: number) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null), [width, setWidth] = useState(1), [cursor, setCursor] = useState(0)
  const tagBoxes = useRef<TagBox[]>([])
  const height = LANE_HEIGHTS[variant]
  const visible = useMemo(() => {
    let lo = 0, hi = items.length
    while (lo < hi) { const m = (lo + hi) >> 1; if (items[m].start < viewport.startSec) lo = m + 1; else hi = m }
    // Include all intervals overlapping the left edge, including long sustained sounds.
    const result = items.slice(0, lo).filter(i => i.end >= viewport.startSec)
    for (let i = lo; i < items.length && items[i].start <= viewport.endSec; i++) result.push(items[i])
    return result
  }, [items, viewport])
  useLayoutEffect(() => {
    const canvas = ref.current; if (!canvas) return
    const observer = new ResizeObserver(() => setWidth(canvas.getBoundingClientRect().width)); observer.observe(canvas)
    setWidth(canvas.getBoundingClientRect().width); return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d'); if (!canvas || !ctx) return
    const dpr = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1
    canvas.width = Math.max(1, Math.round(width * dpr)); canvas.height = height * dpr; ctx.scale(dpr, dpr)
    const viewWidth = Math.max(.001, viewport.endSec - viewport.startSec), x = (t: number) => (t - viewport.startSec) / viewWidth * width
    const family = getComputedStyle(canvas).fontFamily
    ctx.fillStyle = TTV.panel; ctx.fillRect(0, 0, width, height)
    // Faint bar lines, so items can be read against the bars.
    for (const beat of grid) {
      if (beat.timeSec < viewport.startSec || beat.timeSec > viewport.endSec) continue
      const beatWidth = width * (60 / (beat.bpm || 120)) / viewWidth
      if (!beat.isDownbeat && beatWidth < 12) continue
      ctx.fillStyle = beat.isDownbeat ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.025)'; ctx.fillRect(Math.round(x(beat.timeSec)), 0, 1, height)
    }
    const boxes: TagBox[] = []
    if (variant === 'fill') {
      ctx.fillStyle = TTV.chip; ctx.fillRect(0, height - 2, width, 2)
      for (const item of visible) {
        const left = drawFillFlag(ctx, x(item.start), width, height, family)
        boxes.push({ x1: left, x2: left + FILL_FLAG.width, y1: 0, y2: height, item })
      }
    } else if (variant === 'cue') {
      const top = 3
      let edge = -Infinity
      for (const item of visible) {
        const at = Math.max(0, Math.min(width - 1, x(item.start)))
        const text = `${cueTagName(item.label)}  ${formatTime(item.start, false)}`
        const tag = tagWidth(ctx, text, family), left = Math.max(0, Math.min(at, width - tag - 2))
        // A tag that would cover its neighbour is left as a stem.
        // It starts under the tags, so it neither crosses the neighbour's name nor loses its own click area.
        if (left < edge + 3) { drawCueStem(ctx, at, top + TAG_HEIGHT, height, item.color ?? TTV.gold); boxes.push({ x1: at - 4, x2: at + 4, y1: top + TAG_HEIGHT, y2: height, item }); continue }
        drawCueTag(ctx, { x: at, left, top, width: tag, laneHeight: height, color: item.color ?? TTV.gold, label: text, family })
        boxes.push({ x1: left, x2: left + tag, y1: 0, y2: top + TAG_HEIGHT, item }); edge = left + tag
      }
    } else if (variant === 'moment') {
      const { tiers, placements } = layoutTags(visible.map(item => ({ x: x(item.start), width: tagWidth(ctx, item.label, family) })), width)
      visible.forEach((item, index) => {
        const place = placements[index]!
        const top = tiers === 1 ? Math.round((height - TAG_HEIGHT) / 2) : Math.round((height - TAG_HEIGHT * 2 - 3) / 2) + place.tier * (TAG_HEIGHT + 3)
        drawMomentTag(ctx, { left: place.left, top, width: place.width, color: item.color ?? TTV.muted, label: item.label, family })
        boxes.push({ x1: place.left, x2: place.left + place.width, y1: top, y2: top + TAG_HEIGHT, item })
      })
    } else if (variant === 'packed') {
      const spans = visible.map(item => ({ left: Math.max(0, x(item.start)), right: Math.min(width, x(item.end)) }))
      packTiers(spans).forEach((tier, index) => {
        const item = visible[index]!, { left, right } = spans[index]!
        const alpha = selected?.family && item.family !== selected.family ? .18 : 1
        const color = item.color ?? motifColor(item.family), w = Math.max(2, right - left)
        if (tier === null) {
          ctx.save(); ctx.globalAlpha = alpha * .45; ctx.fillStyle = color; ctx.fillRect(left, height - 2.5, w, 1.5); ctx.restore()
          boxes.push({ x1: left, x2: left + w, y1: height - 3, y2: height, item })
          return
        }
        const top = PACKED_TIER.top + tier * (PACKED_TIER.height + PACKED_TIER.gap)
        drawPackedBlock(ctx, { x: left, y: top, width: w, height: PACKED_TIER.height, color, label: item.short ?? (notes ? item.label : item.family ?? ''), alpha, family })
        boxes.push({ x1: left, x2: left + w, y1: top, y2: top + PACKED_TIER.height, item })
      })
    }
    tagBoxes.current = boxes
    if (!items.length && emptyText) {
      ctx.fillStyle = TTV.muted; ctx.font = `11px ${family}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(emptyText, width / 2, height / 2)
    }
    const tagged = variant === 'fill' || variant === 'cue' || variant === 'moment' || variant === 'packed'
    const blockY = variant === 'section' ? 2 : 3
    const blockHeight = variant === 'section' ? height - 2 : height - 6
    for (const item of tagged ? [] : visible) {
      const left = x(item.start), right = Math.max(left + 2, x(item.end)), boxWidth = right - left
      const alpha = selected?.family && item.family !== selected.family ? .18 : 1
      const box = { x: left, y: blockY, width: boxWidth, height: blockHeight, alpha, family }
      if (item.kind && item.start === item.end) {
        const color = item.color ?? TTV.gold
        drawMarker(ctx, { x: Math.floor(left), top: 4, bottom: height - 4, color, alpha, family, head: variant === 'change' ? 'dot' : 'diamond' })
        continue
      }
      // Cards are drawn across the visible part only, so their labels stay on screen.
      const clipped = { ...box, x: Math.max(0, left), width: Math.min(width, right) - Math.max(0, left) }
      if (variant === 'section') drawSectionBar(ctx, { ...clipped, color: item.color ?? TTV.muted, label: item.label })
      else if (variant === 'card') drawPssiCard(ctx, { ...clipped, color: item.color ?? TTV.muted, label: item.label, detail: item.detail ?? '' })
      else if (variant === 'phrase') drawPhrase(ctx, { ...box, label: item.label, detail: item.detail ?? '', segments: item.segments ?? 1, derived: item.derived })
      else if (item.role === 'rest') drawBlock(ctx, { ...box, color: TTV.rest, label: notes ? item.label : 'Rest', band: true })
      else if (variant === 'chip') {
        const text = item.short ?? (notes ? item.label : item.family ?? 'Unmatched')
        drawChip(ctx, item.family ? { ...box, color: motifColor(item.family), label: text } : { ...box, color: TTV.unmatched, ink: TTV.unmatchedText, label: text })
      } else drawBlock(ctx, { ...box, color: item.color ?? motifColor(item.family), label: notes ? item.label : item.family ?? 'Unmatched', band: variant === 'banded' })
    }
    if (selected && visible.includes(selected)) {
      const tag = boxes.find(box => box.item === selected)
      ctx.strokeStyle = TTV.text; ctx.lineWidth = 1
      if (tag) ctx.strokeRect(tag.x1 + .5, tag.y1 + .5, Math.max(2, tag.x2 - tag.x1 - 1), Math.max(2, Math.min(TAG_HEIGHT, tag.y2 - tag.y1) - 1))
      else ctx.strokeRect(Math.max(0, x(selected.start)) + .5, blockY - 1.5, Math.max(7, x(selected.end) - Math.max(0, x(selected.start))) - 1, blockHeight + 3)
    }
  }, [emptyText, height, items, label, notes, selected, variant, viewport, visible, width, grid])
  return <div className="ttv-timeline-row ttv-motif-row">
    <div className="ttv-row-label"><strong>{label}</strong>{count ? <small>{count.toLocaleString()}</small> : !emptyText && !loading && <small>Unavailable</small>}</div>
    <canvas ref={ref} style={{ height }} tabIndex={0} role="group" aria-label={`${label} timeline. Arrow keys inspect events; Enter seeks. Home and End select first and last visible event.`}
      title={visible[Math.min(cursor, Math.max(0, visible.length - 1))]?.label ?? `${label}: click to seek`}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect(), t = viewport.startSec + (event.clientX - rect.left) / rect.width * (viewport.endSec - viewport.startSec)
        // A tag extends past its time, so a click anywhere on it selects it.
        const px = event.clientX - rect.left, py = event.clientY - rect.top
        const tagged = tagBoxes.current.find(box => px >= box.x1 && px <= box.x2 && py >= box.y1 && py <= box.y2)
        if (tagged) { setCursor(visible.indexOf(tagged.item)); onSelect(tagged.item); return }
        // Packed lanes stack items sounding together, so only the block under the pointer counts.
        if (variant === 'packed') { onSeek(t); return }
        const tolerance = (viewport.endSec - viewport.startSec) * 6 / Math.max(1, rect.width)
        const hits = visible.filter(i => (i.kind && i.start === i.end) ? Math.abs(i.start - t) <= tolerance : i.start <= t && i.end > t)
        // Cycle coincident hit targets so every boundary remains inspectable.
        const item = hits.length ? hits[(Math.max(-1, hits.indexOf(selected!)) + 1) % hits.length] : null
        if (item) { setCursor(visible.indexOf(item)); onSelect(item) } else onSeek(t)
      }}
      onKeyDown={event => {
        if (!visible.length || !['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' '].includes(event.key)) return
        event.preventDefault(); let i = Math.max(0, Math.min(cursor, visible.length - 1))
        if (event.key === 'ArrowLeft') i = Math.max(0, i - 1)
        if (event.key === 'ArrowRight') i = Math.min(visible.length - 1, i + 1)
        if (event.key === 'Home') i = 0
        if (event.key === 'End') i = visible.length - 1
        setCursor(i); onSelect(visible[i])
      }} />
  </div>
}
const NO_CUES: readonly VzCueMarker[] = []
export function TrackTimelineMotifs({ input, result, state, engine, model, viewport, nativeSections, cueMarkers = NO_CUES, onSeek, onSelectionChange, onArrangementSelectionChange }: {
  cueMarkers?: readonly VzCueMarker[]
  onSeek?: (time: number) => void; onSelectionChange?: (text: string | null) => void; onArrangementSelectionChange?: (text: string | null) => void; nativeSections?: TrackSectionMI[] | null; input: MotifInput | null; result: MotifAnalysis | null; state: MotifState; engine: AudioEngine; model: TrackTimelineModel; viewport: TrackTimelineViewport
}) {
  const [selected, setSelected] = useState<Item | null>(null), [showNotes, setShowNotes] = useState(true), [showUnmatched, setShowUnmatched] = useState(true), [page, setPage] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => { setSelected(null); setPage(0) }, [input?.revision, result])
  useEffect(() => onSelectionChange?.(selected ? formatSelection(selected.label, selected.start, selected.end) : null), [selected, onSelectionChange])
  const seek = onSeek ?? engine.seek
  const sectionColor = useSectionColor()
  const choose = (item: Item) => { setSelected(item.kind && item.kind !== 'cue' && item.kind !== 'moment' ? passageItems.find(p => Math.abs(p.start - item.start) < 1e-7) ?? item : item); seek(item.start); setPage(0) }
  const sections = useMemo(() => (result?.nativeSections ?? nativeSections ?? (!input?.phrases.length ? input?.analysis.sections : []) ?? []).map(s => ({ start: s.startSec, end: s.endSec, label: s.label, color: sectionColor(s), details: [`Native STAGELESS section: ${s.type}`, `Source grid: ${input?.analysis.musicalGrid?.source ?? 'unavailable'}`, `Label confidence: ${s.labelConfidence ?? s.confidence}`] })), [input, result, nativeSections, sectionColor])
  const phrases = useMemo(() => (input?.analysis.phrases ?? []).map((p, i) => ({ start: p.timeSec, end: Math.min(model.durationSec, p.timeSec + (input?.effectiveBpm ? (p.lengthBars ?? p.phraseLength) * (model.meta.timeSignature ?? 4) * 60 / input.effectiveBpm : 0)), label: `P${String(i + 1).padStart(2, '0')}`, detail: `${p.lengthBars ?? p.phraseLength} bars`, segments: p.lengthBars ?? p.phraseLength, derived: p.source === 'grid_derived', details: [`STAGELESS phrase; ${p.source}`, `Confidence: ${p.confidence}`] })), [input, model.durationSec, model.meta.timeSignature])
  const pssi = useMemo(() => {
    if (!input) return []
    const trusted = trustedPhrases(input)
    return input.phrases.filter(p => p.startTimeSec !== null && p.endTimeSec !== null && Number.isFinite(p.startTimeSec) && Number.isFinite(p.endTimeSec) && p.startTimeSec >= 0 && p.endTimeSec > p.startTimeSec && p.endTimeSec <= model.durationSec + .01).map(p => ({ start: p.startTimeSec!, end: p.endTimeSec!, label: `${trusted ? '' : 'Untrusted · '}${p.sourceLabel ?? p.rekordboxKind ?? 'Unknown'}`, detail: p.endBeat == null ? '' : `${Math.max(1, Math.round((p.endBeat - p.startBeat) / (model.meta.timeSignature ?? 4)))} BARS`, color: sectionColor({ type: String(p.rekordboxKind ?? p.sourceLabel ?? ''), label: String(p.sourceLabel ?? p.rekordboxKind ?? '') }), details: [`Original Rekordbox PSSI: ${p.sourceLabel ?? p.rekordboxKind}`, `Trust: ${trusted ? 'validated source' : 'untrusted; excluded from anchors'}`, `Mood: ${p.mood ?? p.sourceMood}; kind: ${p.sourceKind}; bank: ${p.bank ?? p.sourceBank}`, `Source beats: ${p.startBeat}–${p.endBeat ?? '?'}`] }))
  }, [input, model.durationSec, model.meta.timeSignature, sectionColor])
  const fills = useMemo(() => (input?.phrases ?? []).filter(p => p.fillStartTimeSec != null && Number.isFinite(p.fillStartTimeSec) && p.fillStartTimeSec >= 0 && p.fillStartTimeSec <= model.durationSec).map(p => ({ start: p.fillStartTimeSec!, end: p.fillStartTimeSec!, kind: 'fill', color: TTV.gold, label: `PSSI fill · ${p.sourceLabel}`, details: ['Original Rekordbox fill marker', `Phrase: ${p.sourceLabel}`, `Source beat: ${p.fillStartBeat}`] })), [input, model.durationSec])
  const hotCues = useMemo(() => cueLaneItems(cueMarkers), [cueMarkers])
  const moments = useMemo(() => momentLaneItems(model.semanticMoments ?? []), [model.semanticMoments])
  const boundaries: Item[] = useMemo(() => (result?.boundaries ?? []).map((b, i) => {
    const order = ['stop', 'semantic', 'fill', 'pssi', 'stage', 'phrase', 'supported', 'acoustic', 'edge'], kind = [...b.reasons].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0]?.kind
    return { start: b.timeSec, end: b.timeSec, kind, color: kind === 'stop' || kind === 'semantic' ? TTV.red : kind === 'pssi' ? TTV.impact : kind === 'stage' || kind === 'phrase' ? TTV.tonal : TTV.gold, label: `Boundary ${i + 1}`, details: b.reasons.map(r => `${r.label}${r.sourceConfidence != null ? ` · source confidence ${r.sourceConfidence}` : ''}${r.sourceTimeSec != null ? ` · ${stamp(r.sourceTimeSec)}` : ''}`) }
  }), [result])
  const passageItems: Item[] = useMemo(() => (result?.passages ?? []).map((p: MotifPassage) => ({ start: p.startSec, end: p.endSec, family: p.familyId, role: p.role, label: p.familyId ?? (p.role === 'rest' ? 'REST' : 'Unmatched'), details: [p.role.replaceAll('_', ' '), ...(p.durationBeats == null ? [] : [`${p.durationBeats} beats`]), `Minimum within-family similarity: ${p.minWithinFamilySimilarity ?? 'unmatched'}`, ...[p.startBoundaryIndex, p.endBoundaryIndex].flatMap((index, side) => (result?.boundaries[index].reasons ?? []).map(r => `${side ? 'End' : 'Start'}: ${r.label}${r.sourceConfidence == null ? '' : ` · source confidence ${r.sourceConfidence}`}`))] })), [result])
  const soundItems = useMemo(() => (['low', 'percussion', 'tonal'] as const).map(lane => (result?.[lane] ?? []).filter(e => showUnmatched || e.familyId).map((e: MotifSoundEvent) => ({ start: e.startSec, end: e.endSec, family: e.familyId, short: e.familyId ? undefined : '–', label: `${e.familyId ?? 'Unmatched'}${e.noteLabel ? ` · ${e.noteLabel}?` : ''}`, details: [`${lane} sound candidate; onset and envelope-decay estimate`, `Estimated note: ${e.noteLabel ? `${e.noteLabel}? (MIDI ${e.midi})` : 'unresolved / not applicable'}`, `Pitch prominence: ${e.pitchProminence ?? 'unavailable'}`, `Similarity to family centroid: ${e.prototypeSimilarity ?? 'unmatched'}`, `Normalized peak: ${e.normalizedPeakLevel}`] }))), [result, showUnmatched])
  const stats = result?.stats
  const loading = state.status === 'pending'
  const counted = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`
  const motifMeta = state.status === 'pending' ? `${state.stage} · ${Math.round(state.progress * 100)}%`
    : stats ? `${counted(stats.regions, 'passage', 'passages')} · ${stats.matched.toLocaleString()} matched · ${counted(stats.families, 'family', 'families')} · ${counted(stats.rests, 'rest', 'rests')}`
      : state.stage
  const allItems = [...passageItems, ...soundItems.flat()], occurrences = selected?.family ? allItems.filter(i => i.family === selected.family) : []
  return <section className="ttv-motif-comparison" aria-label="Source comparison and motif intelligence">
    <div className="ttv-group-header ttv-group-header--static"><TimelineGroupHeading title="Source comparison" icon={<AppIcon kind="audioTrack" size={16} />} /></div>
    <Lane label="STAGELESS" variant="section" items={sections} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
    {!sections.length && <p className="ttv-motif-availability">{state.status === 'pending' ? 'Native section comparison pending' : 'Native section comparison unavailable'}</p>}
    <Lane label="PHRASES" variant="phrase" items={phrases} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
    {pssi.length
      ? <Lane label="REKORDBOX PSSI" variant="card" items={pssi} grid={input?.originalGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
      : <div className="ttv-timeline-row ttv-motif-row">
        <div className="ttv-row-label"><strong>REKORDBOX PSSI</strong></div>
        <div className="ttv-motif-unavailable">Unavailable</div>
      </div>}
    {(pssi.length > 0 || fills.length > 0) && <Lane label="PSSI fills" variant="fill" items={fills} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />}
    <Lane label="Hot cues" variant="cue" emptyText={NO_CUES_MESSAGE} items={hotCues} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
    {moments.length > 0 && <Lane label="Moments" variant="moment" items={moments} count={model.semanticMoments.length} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />}
    <div className="ttv-motif-group" aria-busy={loading}>
    {loading && <div className="ttv-motif-loading" role="status" aria-label="Loading motif intelligence"><AppIcon kind="loading" size={32} className="app-icon--spinning" /></div>}
    <button type="button" className="ttv-group-header" aria-expanded={!collapsed} onClick={() => setCollapsed(v => !v)}><TimelineGroupHeading title="Motif Intelligence" meta={motifMeta} /></button>
    {!collapsed && <>
      <div className="ttv-motif-tools ttv-motif-tools--compact">
        {!result && !loading && <span>Motif analysis unavailable</span>}
        <label><input type="checkbox" checked={showNotes} onChange={e => setShowNotes(e.target.checked)} />Note labels</label>
        <label><input type="checkbox" checked={showUnmatched} onChange={e => setShowUnmatched(e.target.checked)} />Unmatched sounds</label>
        <button type="button" onClick={() => setSelected(null)}>Clear selection</button>
        {(state.status === 'failed' || state.status === 'unavailable') && <button type="button" onClick={retryMotifAnalysis}>Retry analysis</button>}
      </div>
      <Lane loading={loading} label="Boundaries" variant="marker" items={boundaries} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
      <Lane loading={loading} label="Recurring passages" variant="chip" items={passageItems} grid={input?.effectiveGrid} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
      {soundItems.map((items, i) => <Lane key={i} loading={loading} variant="chip" label={['Low tonal', 'Percussive', 'Mid/high tonal'][i]} items={items} grid={input?.effectiveGrid} viewport={viewport} selected={selected} notes={showNotes} onSelect={choose} onSeek={seek} />)}
      {selected && <div className="ttv-motif-inspector" aria-live="polite" aria-label="Motif inspector">
        <strong>{selected.label} · {stamp(selected.start)} → {stamp(selected.end)} · duration {stamp(selected.end - selected.start)}</strong>
        {selected.details.map((line, i) => <div key={i}>{line}</div>)}
        {!!occurrences.length && <div className="ttv-motif-occurrences">{occurrences.slice(page * 20, page * 20 + 20).map((o, i) => <button type="button" key={`${o.start}-${i}`} onClick={() => { setSelected(o); seek(o.start) }}>{stamp(o.start)}</button>)}{page > 0 && <button type="button" onClick={() => setPage(p => p - 1)}>Previous occurrences</button>}{(page + 1) * 20 < occurrences.length && <button type="button" onClick={() => setPage(p => p + 1)}>More occurrences</button>}</div>}
      </div>}
    </>}
    </div>
    <TrackTimelineArrangement input={input} motifLoading={loading} viewport={viewport} onSeek={seek} onSelectionChange={onArrangementSelectionChange} />
  </section>
}
