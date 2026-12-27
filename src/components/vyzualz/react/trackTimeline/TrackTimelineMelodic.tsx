import { useEffect, useMemo, useRef, useState } from 'react'
import { TimelineGroupHeading } from './TrackTimelineGroupHeader'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { Dropdown } from '../../../shared/Dropdown/Dropdown'
import { TTV } from './trackTimelineStyle'
import { useSharedAudio } from '../../../../context/AudioEngineContext'
import { retryMelodicAnalysis, useMelodicStore } from '../../../../features/musicIntelligence/melodic/scheduling'
import { queryMelodicRange } from '../../../../features/musicIntelligence/melodic/runtime'
import { describeMelodicNote, MELODIC_ROLE_LABELS } from '../../../../features/musicIntelligence/melodic/selectors'
import type { MelodicNote, MelodicRole } from '../../../../features/musicIntelligence/melodic/types'
import { drawMelodicCanvas, melodicNoteRect, type MelodicCanvasSpec } from './trackTimelineMelodicCanvas'
import type { TrackTimelineViewport } from './trackTimelineViewport'
const LAYER_OPTIONS = [{ value: 'all', label: 'All notes' }, ...(['bass', 'lead', 'harmony', 'other', 'unknown'] as const).map(r => ({ value: r, label: MELODIC_ROLE_LABELS[r] }))]
const VIEW_OPTIONS = [{ value: 'notes', label: 'Notes' }, { value: 'flow', label: 'Flow' }]
export function TrackTimelineMelodic({ viewport, onSeek, onSelectionChange }: { viewport: TrackTimelineViewport; onSeek: (time: number) => void; onSelectionChange?: (text: string | null) => void }) {
  const state = useMelodicStore(), engine = useSharedAudio(), engineRef = useRef(engine); engineRef.current = engine
  const artifact = state.trackId === engine.currentTrackId && engine.source === 'file' ? state.result : null
  const [open, setOpen] = useState(false), [role, setRole] = useState<MelodicRole | 'all'>('all')
  const [labels, setLabels] = useState(true), [fit, setFit] = useState(false), [mode, setMode] = useState<'notes' | 'flow'>('notes')
  const [confidence, setConfidence] = useState(0), [selected, setSelected] = useState<MelodicNote | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null), specRef = useRef<MelodicCanvasSpec | null>(null)
  useEffect(() => setSelected(null), [artifact?.revision, engine.currentTrackId])
  useEffect(() => onSelectionChange?.(selected ? describeMelodicNote(selected) : null), [selected, onSelectionChange])
  const visible = useMemo(() => artifact && state.trackId ? queryMelodicRange(state.trackId, state.trackId, viewport.startSec, viewport.endSec)
    .filter(n => (role === 'all' || n.role === role) && (n.pitchConfidence === null || n.pitchConfidence >= confidence)) : [], [artifact, state.trackId, viewport, role, confidence])
  const minMidi = fit ? Math.max(0, (artifact?.diagnostics.pitchMin ?? 24) - 2) : 24, maxMidi = fit ? Math.min(127, (artifact?.diagnostics.pitchMax ?? 88) + 2) : 88
  // Keep render cost bounded when the entire track is visible. Each occupied time/pitch cell retains a real note for display.
  const density = visible.length > 4000
  const displayed = useMemo(() => {
    if (!density) return visible
    const cells = new Map<string, MelodicNote>(), seconds = Math.max(.001, viewport.endSec - viewport.startSec)
    for (const n of visible) { const key = `${n.midi}:${Math.floor((n.startSec - viewport.startSec) / seconds * 32)}`; const prior = cells.get(key); if (!prior || n.strength > prior.strength) cells.set(key, n) }
    return [...cells.values()].slice(0, 4000)
  }, [visible, density, viewport])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!open || !canvas || !artifact) return
    let raf = 0, dirty = true, previousTime = NaN
    const prepare = () => {
      const style = getComputedStyle(canvas), width = Math.max(1, canvas.getBoundingClientRect().width), height = 260, dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * dpr); canvas.height = height * dpr
      const ctx = canvas.getContext('2d'); if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = style.font
      specRef.current = { notes: displayed, viewport, minMidi, maxMidi, width, height, labels: labels && !density, mode,
        colors: { bass: TTV.change, lead: TTV.curve, harmony: TTV.ordered, vocal: TTV.change, other: TTV.muted, unknown: TTV.muted }, text: TTV.text, grid: TTV.border }
      dirty = true
    }
    const observer = new ResizeObserver(prepare); observer.observe(canvas); prepare()
    const draw = () => {
      const time = engineRef.current.getCurrentTime(), spec = specRef.current, ctx = canvas.getContext('2d')
      if (spec && ctx && (dirty || time !== previousTime)) { drawMelodicCanvas(ctx, spec, time, selected?.id ?? null); previousTime = time; dirty = false }
      raf = requestAnimationFrame(draw)
    }
    draw(); return () => { cancelAnimationFrame(raf); observer.disconnect(); specRef.current = null }
  }, [open, artifact, displayed, viewport, minMidi, maxMidi, labels, mode, density, selected])
  // The controls live in the header so they work while the group is closed; only the title opens and closes it.
  return <section className="ttv-melodic-group" aria-label="Melodic intelligence">
    <div className="ttv-group-header ttv-group-header--static ttv-group-header--controls">
      <button type="button" className="ttv-group-toggle" aria-expanded={open} onClick={() => setOpen(value => !value)}><TimelineGroupHeading title="Melodic intelligence" /></button>
      <div className="ttv-melodic-controls">
        <button type="button" className="ttv-icon-btn" aria-label="Retry note analysis" title="Retry note analysis" onClick={retryMelodicAnalysis} disabled={!engine.currentTrackId || engine.source !== 'file'}><AppIcon kind="sync" size={16} /></button>
        <label><input type="checkbox" checked={state.allowDuringPlayback} onChange={e => useMelodicStore.setState({ allowDuringPlayback: e.target.checked })} />Analyze while playing (uses CPU)</label>
        <span className="ttv-melodic-choice">Layer<span className="ttv-melodic-choice-field ttv-melodic-choice-field--layer"><Dropdown size="dense" ariaLabel="Layer" options={LAYER_OPTIONS} value={role} disabled={!artifact} onChange={value => setRole(value as MelodicRole | 'all')} /></span></span>
        <span className="ttv-melodic-choice">View<span className="ttv-melodic-choice-field"><Dropdown size="dense" ariaLabel="View" options={VIEW_OPTIONS} value={mode} disabled={!artifact} onChange={value => setMode(value as 'notes' | 'flow')} /></span></span>
        <label><input type="checkbox" checked={labels} disabled={!artifact} onChange={e => setLabels(e.target.checked)} />Labels</label>
        <label><input type="checkbox" checked={fit} disabled={!artifact} onChange={e => setFit(e.target.checked)} />Fit whole-track pitch range</label>
        <label>Minimum known pitch confidence<input aria-label="Minimum known pitch confidence" type="range" min="0" max="1" step="0.05" value={confidence} disabled={!artifact} onChange={e => setConfidence(Number(e.target.value))} />{confidence.toFixed(2)}</label>
      </div>
      <span className="ttv-group-meta">{artifact ? `${visible.length.toLocaleString()} / ${artifact.notes.length.toLocaleString()} estimated notes${state.cached ? ' · cached' : ''}` : state.status}</span>
    </div>
    {open && <>
    <p className="ttv-motif-availability">Experimental local estimates. Bass and lead are candidates from the mix; instrument identity is unverified. Cache stays on this device.</p>
    {!artifact && <p className="ttv-motif-availability" role="status">{state.stage ?? 'Load a file to analyze pitched notes.'}{state.status === 'analyzing' ? ` · ${Math.round(state.progress * 100)}%` : ''}</p>}
    {state.error && <p className="ttv-motif-availability" role="alert">{state.error}</p>}
    {artifact && <>
      <p id="ttv-melodic-help" className="ttv-motif-availability">{visible.length} notes in view · MIDI {minMidi}–{maxMidi} · {density ? 'Density overview: representative real notes, zoom in for all events.' : 'Exact durations; one row per semitone.'} Unknown pitch confidence remains visible. Arrow keys select a note; Enter seeks to its attack.</p>
      {artifact.notes.length === 0 && <p className="ttv-motif-availability">Analysis finished with no supported pitched notes.</p>}
      <canvas ref={canvasRef} className="ttv-melodic-canvas" tabIndex={0} role="img" aria-label="Melodic pitch and time timeline" aria-describedby="ttv-melodic-help ttv-melodic-inspector"
        onPointerMove={e => {
          const spec = specRef.current; if (!spec) return
          const rect = e.currentTarget.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top
          const note = displayed.find(n => { const box = melodicNoteRect(n, spec); return x >= box.x && x <= box.x + Math.max(1, box.width) && y >= box.y && y <= box.y + box.height })
          e.currentTarget.title = note ? describeMelodicNote(note) : ''
        }}
        onClick={e => {
          const spec = specRef.current; if (!spec) return
          const rect = e.currentTarget.getBoundingClientRect(), time = viewport.startSec + (e.clientX - rect.left) / rect.width * (viewport.endSec - viewport.startSec), midi = spec.maxMidi - Math.floor((e.clientY - rect.top) / rect.height * (spec.maxMidi - spec.minMidi + 1))
          const note = displayed.find(n => n.midi === midi && n.startSec <= time && n.endSec > time)
          setSelected(note ?? null); onSeek(note?.startSec ?? Math.max(viewport.startSec, Math.min(viewport.endSec, time)))
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' && selected) { e.preventDefault(); onSeek(selected.startSec); return }
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
          e.preventDefault(); const at = selected ? visible.indexOf(selected) : -1, next = Math.max(0, Math.min(visible.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1)))
          setSelected(visible[next] ?? null)
        }} />
      <div id="ttv-melodic-inspector" className="ttv-motif-inspector" aria-live="polite">{selected ? describeMelodicNote(selected) : `${artifact.notes.length} estimated events. ${state.persistent ? 'Persistent local cache ready.' : 'Session cache only; local persistence unavailable.'}`}</div>
    </>}
    </>}
  </section>
}
