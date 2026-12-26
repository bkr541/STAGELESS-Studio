import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TrackTimelineArrangement } from './TrackTimelineArrangement'
import { AppIcon } from '../../../shared/icons/AppIcon'
import type { AudioEngine } from '../../../../hooks/useAudioEngine'
import type { BeatMarkerMI, TrackSectionMI } from '../../../../features/musicIntelligence/types'
import { trustedPhrases } from '../../../../features/musicIntelligence/motif/analyzeMotifs'
import { retryMotifAnalysis } from '../../../../features/musicIntelligence/motif/scheduling'
import type { MotifAnalysis, MotifInput, MotifPassage, MotifSoundEvent, MotifState } from '../../../../features/musicIntelligence/motif/types'
import type { TrackTimelineModel } from './trackTimelineModel'
import type { TrackTimelineViewport } from './trackTimelineViewport'
export interface Item { start: number; end: number; label: string; family?: string | null; role?: string; details: string[]; kind?: string; color?: string }
const stamp = (t: number) => `${t.toFixed(3)} s`
function familyColor(id: string | null | undefined, lane: string) {
  if (!id) return '#879299'
  const n = Number(id.slice(1)) || 0
  return `hsl(${lane === 'Low tonal' ? 35 + n * 7 % 30 : lane === 'Percussive' ? 140 + n * 11 % 60 : lane === 'Mid/high tonal' ? 285 + n * 7 % 50 : 200 + n * 47 % 150} 65% 65%)`
}
export function Lane({ label, items, grid = [], waveform, viewport, selected, notes = true, warm = false, onSelect, onSeek }: {
  label: string; items: Item[]; grid?: BeatMarkerMI[]; waveform?: TrackTimelineModel['waveform']; viewport: TrackTimelineViewport
  selected: Item | null; notes?: boolean; warm?: boolean; onSelect: (item: Item) => void; onSeek: (t: number) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null), [width, setWidth] = useState(1), [cursor, setCursor] = useState(0)
  const height = waveform ? 80 : label === 'Boundaries' ? 30 : 42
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
    const style = getComputedStyle(canvas); ctx.font = `11px ${style.fontFamily}`; ctx.textBaseline = 'middle'
    const tint = warm ? '#ffad69' : '#62c9ff'
    for (const item of visible) {
      const left = x(item.start), right = Math.max(left + 2, x(item.end)), color = item.color ?? (waveform ? tint : familyColor(item.family, label))
      ctx.globalAlpha = selected?.family && item.family !== selected.family ? .18 : 1
      if (item.kind && item.start === item.end) {
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.beginPath()
        if (item.kind === 'acoustic') ctx.arc(left, height / 2, 3, 0, Math.PI * 2)
        else if (item.kind === 'fill') { ctx.moveTo(left - 5, 6); ctx.lineTo(left + 5, 6); ctx.lineTo(left, 16); ctx.closePath() }
        else { ctx.moveTo(left, 6); ctx.lineTo(left + 5, 12); ctx.lineTo(left, 18); ctx.lineTo(left - 5, 12); ctx.closePath() }
        ctx.fill(); continue
      }
      ctx.fillStyle = color; ctx.globalAlpha *= waveform ? .12 : .25; ctx.fillRect(left, 3, right - left, height - 6); ctx.globalAlpha = selected?.family && item.family !== selected.family ? .18 : 1
      ctx.strokeStyle = color; ctx.strokeRect(left + .5, 3.5, right - left - 1, height - 7)
      if (item.role === 'rest') { ctx.save(); ctx.beginPath(); ctx.rect(left, 3, right - left, height - 6); ctx.clip(); for (let p = left - height; p < right; p += 7) { ctx.beginPath(); ctx.moveTo(p, height); ctx.lineTo(p + height, 0); ctx.stroke() } ctx.restore() }
      if (right - left >= 23) { ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, left), 3, Math.min(width, right) - Math.max(0, left), waveform ? 20 : height - 6); ctx.clip(); ctx.fillStyle = color; ctx.fillText(notes ? item.label : item.family ?? (item.role === 'rest' ? 'REST' : 'Unmatched'), Math.max(left + 4, 4), waveform ? 14 : height / 2); ctx.restore() }
    }
    ctx.globalAlpha = 1
    if (waveform) {
      ctx.fillStyle = tint; ctx.globalAlpha = .55
      for (const bin of waveform) { if (bin.end < viewport.startSec || bin.start > viewport.endSec) continue; const left = x(bin.start), right = x(bin.end); ctx.fillRect(left, 53 - bin.positive * 23, Math.max(1, right - left), Math.max(1, (bin.positive + bin.negative) * 23)) }
      ctx.globalAlpha = 1
    }
    for (const beat of grid) {
      if (beat.timeSec < viewport.startSec || beat.timeSec > viewport.endSec) continue
      const left = x(beat.timeSec), beatWidth = width * (60 / (beat.bpm || 120)) / viewWidth
      if (!beat.isDownbeat && beatWidth < 12) continue
      ctx.strokeStyle = tint; ctx.globalAlpha = beat.isDownbeat ? .8 : .28; ctx.setLineDash(warm ? [3, 3] : []); ctx.beginPath(); ctx.moveTo(left, 24); ctx.lineTo(left, height); ctx.stroke(); ctx.setLineDash([])
      if (beat.isDownbeat) { ctx.fillStyle = tint; ctx.save(); ctx.translate(left, height - 6); if (warm) ctx.rotate(Math.PI / 4); ctx.fillRect(-2, -2, 4, 4); ctx.restore() }
    }
    ctx.globalAlpha = 1
    if (selected && visible.includes(selected)) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(Math.max(0, x(selected.start)) + 1, 2, Math.max(3, x(selected.end) - Math.max(0, x(selected.start))) - 2, height - 4) }
  }, [height, items, label, notes, selected, viewport, visible, warm, waveform, width, grid])
  return <div className="ttv-timeline-row ttv-motif-row">
    <div className="ttv-row-label"><strong>{label}</strong><small>{items.length ? `${items.length} ${label === 'Boundaries' ? 'boundaries' : 'regions / events'}` : 'Unavailable'}</small></div>
    <canvas ref={ref} style={{ height }} tabIndex={0} role="group" aria-label={`${label} timeline. Arrow keys inspect events; Enter seeks. Home and End select first and last visible event.`}
      title={visible[Math.min(cursor, Math.max(0, visible.length - 1))]?.label ?? `${label}: click to seek`}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect(), t = viewport.startSec + (event.clientX - rect.left) / rect.width * (viewport.endSec - viewport.startSec)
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
export function TrackTimelineMotifs({ input, result, state, engine, model, viewport, nativeSections, onSeek }: {
  onSeek?: (time: number) => void; nativeSections?: TrackSectionMI[] | null; input: MotifInput | null; result: MotifAnalysis | null; state: MotifState; engine: AudioEngine; model: TrackTimelineModel; viewport: TrackTimelineViewport
}) {
  const [selected, setSelected] = useState<Item | null>(null), [showNotes, setShowNotes] = useState(true), [showUnmatched, setShowUnmatched] = useState(true), [page, setPage] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => { setSelected(null); setPage(0) }, [input?.revision, result])
  const seek = onSeek ?? engine.seek
  const choose = (item: Item) => { setSelected(item.kind ? passageItems.find(p => Math.abs(p.start - item.start) < 1e-7) ?? item : item); seek(item.start); setPage(0) }
  const sections = useMemo(() => (result?.nativeSections ?? nativeSections ?? (!input?.phrases.length ? input?.analysis.sections : []) ?? []).map(s => ({ start: s.startSec, end: s.endSec, label: s.label, details: [`Native STAGELESS section: ${s.type}`, `Source grid: ${input?.analysis.musicalGrid?.source ?? 'unavailable'}`, `Label confidence: ${s.labelConfidence ?? s.confidence}`] })), [input, result, nativeSections])
  const phrases = useMemo(() => (input?.analysis.phrases ?? []).map(p => ({ start: p.timeSec, end: Math.min(model.durationSec, p.timeSec + (input?.effectiveBpm ? (p.lengthBars ?? p.phraseLength) * (model.meta.timeSignature ?? 4) * 60 / input.effectiveBpm : 0)), label: `${p.lengthBars ?? p.phraseLength} bars`, details: [`STAGELESS phrase; ${p.source}`, `Confidence: ${p.confidence}`] })), [input, model.durationSec, model.meta.timeSignature])
  const pssi = useMemo(() => {
    if (!input) return []
    const trusted = trustedPhrases(input)
    return input.phrases.filter(p => p.startTimeSec !== null && p.endTimeSec !== null && Number.isFinite(p.startTimeSec) && Number.isFinite(p.endTimeSec) && p.startTimeSec >= 0 && p.endTimeSec > p.startTimeSec && p.endTimeSec <= model.durationSec + .01).map(p => ({ start: p.startTimeSec!, end: p.endTimeSec!, label: `${trusted ? '' : 'Untrusted · '}${p.sourceLabel ?? p.rekordboxKind ?? 'Unknown'}`, details: [`Original Rekordbox PSSI: ${p.sourceLabel ?? p.rekordboxKind}`, `Trust: ${trusted ? 'validated source' : 'untrusted; excluded from anchors'}`, `Mood: ${p.mood ?? p.sourceMood}; kind: ${p.sourceKind}; bank: ${p.bank ?? p.sourceBank}`, `Source beats: ${p.startBeat}–${p.endBeat ?? '?'}`] }))
  }, [input, model.durationSec])
  const fills = useMemo(() => (input?.phrases ?? []).filter(p => p.fillStartTimeSec != null && Number.isFinite(p.fillStartTimeSec) && p.fillStartTimeSec >= 0 && p.fillStartTimeSec <= model.durationSec).map(p => ({ start: p.fillStartTimeSec!, end: p.fillStartTimeSec!, kind: 'fill', color: '#f4d875', label: `PSSI fill · ${p.sourceLabel}`, details: ['Original Rekordbox fill marker', `Phrase: ${p.sourceLabel}`, `Source beat: ${p.fillStartBeat}`] })), [input, model.durationSec])
  const boundaries: Item[] = useMemo(() => (result?.boundaries ?? []).map((b, i) => {
    const order = ['stop', 'semantic', 'fill', 'pssi', 'stage', 'phrase', 'supported', 'acoustic', 'edge'], kind = [...b.reasons].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0]?.kind
    return { start: b.timeSec, end: b.timeSec, kind, color: kind === 'stop' || kind === 'semantic' ? '#f18ca6' : kind === 'fill' ? '#f4d875' : kind === 'pssi' ? '#ffad69' : kind === 'stage' || kind === 'phrase' ? '#62c9ff' : '#be9bf5', label: `Boundary ${i + 1}`, details: b.reasons.map(r => `${r.label}${r.sourceConfidence != null ? ` · source confidence ${r.sourceConfidence}` : ''}${r.sourceTimeSec != null ? ` · ${stamp(r.sourceTimeSec)}` : ''}`) }
  }), [result])
  const passageItems: Item[] = useMemo(() => (result?.passages ?? []).map((p: MotifPassage) => ({ start: p.startSec, end: p.endSec, family: p.familyId, role: p.role, label: p.familyId ?? (p.role === 'rest' ? 'REST' : 'Unmatched'), details: [p.role.replaceAll('_', ' '), ...(p.durationBeats == null ? [] : [`${p.durationBeats} beats`]), `Minimum within-family similarity: ${p.minWithinFamilySimilarity ?? 'unmatched'}`, ...[p.startBoundaryIndex, p.endBoundaryIndex].flatMap((index, side) => (result?.boundaries[index].reasons ?? []).map(r => `${side ? 'End' : 'Start'}: ${r.label}${r.sourceConfidence == null ? '' : ` · source confidence ${r.sourceConfidence}`}`))] })), [result])
  const soundItems = useMemo(() => (['low', 'percussion', 'tonal'] as const).map(lane => (result?.[lane] ?? []).filter(e => showUnmatched || e.familyId).map((e: MotifSoundEvent) => ({ start: e.startSec, end: e.endSec, family: e.familyId, label: `${e.familyId ?? 'Unmatched'}${e.noteLabel ? ` · ${e.noteLabel}?` : ''}`, details: [`${lane} sound candidate; onset and envelope-decay estimate`, `Estimated note: ${e.noteLabel ? `${e.noteLabel}? (MIDI ${e.midi})` : 'unresolved / not applicable'}`, `Pitch prominence: ${e.pitchProminence ?? 'unavailable'}`, `Similarity to family centroid: ${e.prototypeSimilarity ?? 'unmatched'}`, `Normalized peak: ${e.normalizedPeakLevel}`] }))), [result, showUnmatched])
  const allItems = [...passageItems, ...soundItems.flat()], occurrences = selected?.family ? allItems.filter(i => i.family === selected.family) : []
  return <section className="ttv-motif-comparison" aria-label="Source comparison and motif intelligence">
    <div className="ttv-motif-source-heading"><AppIcon kind="audioTrack" />Source comparison <small>Native sections / original PSSI · seconds from audio start</small></div>
    <Lane label="STAGELESS" items={sections} grid={input?.effectiveGrid} waveform={model.waveform} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
    {!sections.length && <p className="ttv-motif-availability">{state.status === 'pending' ? 'Native section comparison pending' : 'Native section comparison unavailable'}</p>}
    <Lane label="PHRASES" items={phrases} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
    {pssi.length
      ? <Lane label="REKORDBOX PSSI" items={pssi} grid={input?.originalGrid} waveform={model.waveform} viewport={viewport} selected={selected} warm onSelect={choose} onSeek={seek} />
      : <div className="ttv-timeline-row ttv-motif-row">
        <div className="ttv-row-label"><strong>REKORDBOX PSSI</strong></div>
        <div className="ttv-motif-unavailable">Unavailable</div>
      </div>}
    {(pssi.length > 0 || fills.length > 0) && <Lane label="PSSI fills" items={fills} viewport={viewport} selected={selected} warm onSelect={choose} onSeek={seek} />}
    <button type="button" className="ttv-motif-source-heading ttv-motif-heading" aria-expanded={!collapsed} onClick={() => setCollapsed(v => !v)}><AppIcon kind="audioTrack" />Motif Intelligence <small>{state.stage}{state.status === 'pending' ? ` · ${Math.round(state.progress * 100)}%` : ''}</small></button>
    {!collapsed && <>
      <div className="ttv-motif-tools">
        <span>{result ? `${result.gridReference.reason} ${result.gridReference.bpm ? `${result.gridReference.bpm.toFixed(2)} BPM` : ''} · grid confidence ${result.gridReference.confidence ?? 'unavailable'}` : state.status === 'pending' ? 'Analyzing selected track' : 'Motif analysis unavailable'}</span>
        <label><input type="checkbox" checked={showNotes} onChange={e => setShowNotes(e.target.checked)} />Note labels</label>
        <label><input type="checkbox" checked={showUnmatched} onChange={e => setShowUnmatched(e.target.checked)} />Unmatched sounds</label>
        <button type="button" onClick={() => setSelected(null)}>Clear selection</button>
        {(state.status === 'failed' || state.status === 'unavailable') && <button type="button" onClick={retryMotifAnalysis}>Retry analysis</button>}
      </div>
      <Lane label="Boundaries" items={boundaries} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
      <Lane label="Recurring passages" items={passageItems} viewport={viewport} selected={selected} onSelect={choose} onSeek={seek} />
      {soundItems.map((items, i) => <Lane key={i} label={['Low tonal', 'Percussive', 'Mid/high tonal'][i]} items={items} viewport={viewport} selected={selected} notes={showNotes} onSelect={choose} onSeek={seek} />)}
      <div className="ttv-motif-inspector" aria-live="polite" aria-label="Motif inspector">
        {selected ? <><strong>{selected.label} · {stamp(selected.start)} → {stamp(selected.end)} · duration {stamp(selected.end - selected.start)}</strong>{selected.details.map((line, i) => <div key={i}>{line}</div>)}</> : <span>{result ? `${result.stats.regions} passages · ${result.stats.matched} matched · ${result.stats.families} families · ${result.stats.rests} rests` : state.stage || 'Waiting for track analysis'}</span>}
        {!!occurrences.length && <div className="ttv-motif-occurrences">{occurrences.slice(page * 20, page * 20 + 20).map((o, i) => <button type="button" key={`${o.start}-${i}`} onClick={() => { setSelected(o); seek(o.start) }}>{stamp(o.start)}</button>)}{page > 0 && <button type="button" onClick={() => setPage(p => p - 1)}>Previous occurrences</button>}{(page + 1) * 20 < occurrences.length && <button type="button" onClick={() => setPage(p => p + 1)}>More occurrences</button>}</div>}
      </div>
    </>}
    <TrackTimelineArrangement input={input} viewport={viewport} onSeek={seek} />
  </section>
}
