import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { AppIcon, type AppIconKind } from '../../components/shared/icons/AppIcon'
import { InfoPopover } from '../../components/shared/InfoPopover/InfoPopover'
import { Badge } from '../../components/vyzualz/react/controls/Badge'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import { NumberInputRow, TextInputRow } from '../../components/vyzualz/react/ReactControlRows'
import type { ReactTrackSection } from '../../components/vyzualz/react/ReactTypes'
import type { SavedAudioMetadataPatch } from '../../stores/audioStore'
import { LyricTrackTimelineWindow } from '../lyrics/components/LyricTrackTimelineWindow'
import { LyricWaveformCanvas } from '../lyrics/editor/LyricWaveformCanvas'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'
import type { BeatMarkerMI } from '../musicIntelligence/types'
import { computeWaveformViewport, timeToViewportRatio, type TimelineViewport } from '../timeline/timelineViewport'
import type { RekordboxStoredCue } from './rekordboxLibraryTracks'

export interface TrackOverviewCue {
  id: string
  kind: 'hot' | 'memory' | 'loop'
  slot: string | null
  name: string
  startSec: number
  endSec: number | null
  color: string
}

export const HOT_FALLBACK = '#3ad6c5'
const MEMORY_FALLBACK = '#e0526f'

/** Rekordbox cues as the Overview shows them: hot cues by slot, then memory cues and loops, in time order. */
export function toOverviewCues(cues: readonly RekordboxStoredCue[]): TrackOverviewCue[] {
  return cues
    .filter(cue => Number.isFinite(cue.startSec))
    .map((cue, index) => {
      const kind = cue.kind === 'hot_cue' ? 'hot' : cue.kind === 'loop' ? 'loop' : 'memory'
      return {
        id: `${kind}-${cue.slot ?? index}-${Math.round(cue.startSec * 1000)}`,
        kind,
        slot: cue.slot ?? null,
        name: cue.name?.trim() || (kind === 'hot' ? `Hot Cue ${cue.slot ?? ''}`.trim() : kind === 'loop' ? 'Loop' : 'Memory Cue'),
        startSec: cue.startSec,
        endSec: cue.endSec ?? null,
        color: cue.color || (kind === 'hot' ? HOT_FALLBACK : MEMORY_FALLBACK),
      } satisfies TrackOverviewCue
    })
    .sort((a, b) => a.startSec - b.startSec)
}

export const formatCueClock = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(2).padStart(5, '0')}`
const formatDuration = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`

export function barBeatAt(beatGrid: readonly BeatMarkerMI[], sec: number): string | null {
  if (beatGrid.length < 2) return null
  let index = -1
  for (let i = 0; i < beatGrid.length; i++) { if (beatGrid[i]!.timeSec <= sec + 0.001) index = i; else break }
  if (index < 0) return null
  let firstDownbeat = beatGrid.findIndex(beat => beat.isDownbeat)
  if (firstDownbeat < 0) firstDownbeat = 0
  const fromDownbeat = index - firstDownbeat
  return `Bar ${Math.floor(fromDownbeat / 4) + 1} · Beat ${((fromDownbeat % 4) + 4) % 4 + 1}`
}

const pct = (sec: number, viewport: TimelineViewport) => timeToViewportRatio(sec, viewport) * 100
const inView = (sec: number, viewport: TimelineViewport) => sec >= viewport.startSec && sec <= viewport.endSec

/** A lane in the Track Timeline's own markup (label gutter + content) for the lanes it does not draw itself. */
function ExtraLane({ label, icon, kind, children }: { label: string; icon: AppIconKind; kind: string; children: ReactNode }) {
  return <div className={`lmv-track-timeline-lane tmv-lane tmv-lane--${kind}`}>
    <span className="rv-timeline-lane-icon" title={label}><AppIcon kind={icon} size={16} /><span>{label}</span></span>
    <div className="lmv-track-timeline-lane-body"><div className="lmv-track-timeline-lane-content">{children}</div></div>
  </div>
}

type TrackLyricCue = { id: string; startMs: number; endMs: number; text: string }

/**
 * The Track Timeline's hot cue, memory cue and lyric lanes. With `onSelect` the cue markers are buttons (Track Manager);
 * without it they are read-only marks (the STAGELESS Link decks).
 */
export function TrackCueLanes({ cues, lyricCues, viewport, selectedId, buttonRef, onSelect }: {
  cues: readonly TrackOverviewCue[]
  lyricCues: readonly TrackLyricCue[]
  viewport: TimelineViewport
  selectedId?: string | null
  buttonRef?(cueId: string): { current: HTMLButtonElement | null }
  onSelect?(cue: TrackOverviewCue): void
}) {
  const mark = (cue: TrackOverviewCue, className: string, label: string, title: string | undefined, children?: ReactNode) => {
    const props = {
      className: `${className}${selectedId === cue.id ? ' is-selected' : ''}`,
      style: { left: `${pct(cue.startSec, viewport)}%`, '--cue-color': cue.color } as CSSProperties,
      'aria-label': `${label} ${cue.name}, ${formatCueClock(cue.startSec)}`,
    }
    return onSelect
      ? <button key={cue.id} ref={buttonRef?.(cue.id)} type="button" {...props} title={title} onClick={() => onSelect(cue)}>{children}</button>
      : <span key={cue.id} role="img" {...props} title={title ?? cue.name}>{children}</span>
  }
  return <>
    <ExtraLane label="Hot Cues" icon="cue" kind="hot">
      {cues.filter(cue => cue.kind === 'hot' && inView(cue.startSec, viewport)).map(cue => mark(cue, 'tmv-hot-cue', `Hot cue ${cue.slot ?? ''}`, undefined,
        <><span className="tmv-hot-cue-flag">{cue.slot ?? '•'}</span><span className="tmv-hot-cue-name">{cue.name}</span></>))}
    </ExtraLane>
    <ExtraLane label="Memory" icon="cue" kind="memory">
      {cues.filter(cue => cue.kind !== 'hot' && inView(cue.startSec, viewport)).map(cue => mark(cue,
        `tmv-memory-cue${cue.kind === 'loop' ? ' tmv-memory-cue--loop' : ''}`, cue.kind === 'loop' ? 'Loop' : 'Memory cue', cue.name))}
    </ExtraLane>
    <ExtraLane label="Lyrics" icon="lyrics" kind="lyrics">
      {lyricCues.filter(cue => cue.endMs / 1000 >= viewport.startSec && cue.startMs / 1000 <= viewport.endSec).map(cue => {
        const left = Math.max(0, pct(cue.startMs / 1000, viewport))
        const right = Math.min(100, pct(cue.endMs / 1000, viewport))
        return <span key={cue.id} className="tmv-lyric-bar" style={{ left: `${left}%`, width: `${Math.max(0.4, right - left)}%` }} title={cue.text} />
      })}
    </ExtraLane>
  </>
}

function OverviewStrip({ durationSec, peaks, loading, cues, viewport, focusSec, onFocus }: {
  durationSec: number
  peaks: number[] | null
  loading: boolean
  cues: readonly TrackOverviewCue[]
  viewport: TimelineViewport
  focusSec: number
  onFocus(sec: number): void
}) {
  const whole = useMemo(() => ({ startSec: 0, endSec: durationSec }), [durationSec])
  const showWindow = viewport.endSec - viewport.startSec < durationSec - 0.01
  return <div
    className="tmv-overview-strip"
    role="slider"
    tabIndex={0}
    aria-label="Track overview"
    aria-valuemin={0}
    aria-valuemax={Math.round(durationSec)}
    aria-valuenow={Math.round(focusSec)}
    aria-valuetext={formatCueClock(focusSec)}
    onPointerDown={event => {
      const rect = event.currentTarget.getBoundingClientRect()
      onFocus(Math.max(0, Math.min(durationSec, ((event.clientX - rect.left) / Math.max(1, rect.width)) * durationSec)))
    }}
    onKeyDown={event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        onFocus(Math.max(0, Math.min(durationSec, focusSec + (event.key === 'ArrowLeft' ? -5 : 5))))
      }
    }}
  >
    <LyricWaveformCanvas peaks={peaks} loading={loading} durationSec={durationSec} currentTimeSec={focusSec} viewport={whole} className="tmv-overview-wave" />
    {cues.map(cue => <span key={cue.id} className={`tmv-overview-tick tmv-overview-tick--${cue.kind}`} style={{ left: `${pct(cue.startSec, whole)}%`, '--cue-color': cue.color } as CSSProperties} />)}
    {showWindow && <span className="tmv-overview-window" style={{ left: `${pct(viewport.startSec, whole)}%`, width: `${pct(viewport.endSec, whole) - pct(viewport.startSec, whole)}%` }} />}
  </div>
}

function DetailsPopover({ track, anchorRef, onSave, onClose }: {
  track: LyricManagerTrack
  anchorRef: RefObject<HTMLElement>
  onSave(patch: SavedAudioMetadataPatch): Promise<boolean>
  onClose(): void
}) {
  const [title, setTitle] = useState(track.title)
  const [artist, setArtist] = useState(track.artist ?? '')
  const [genre, setGenre] = useState(track.genre ?? '')
  const [bpm, setBpm] = useState<number | ''>(track.bpm ?? '')
  const [key, setKey] = useState(track.musicalKey ?? '')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const dirty = title.trim() !== track.title || (artist.trim() || null) !== track.artist || (genre.trim() || null) !== track.genre
    || (bpm === '' ? null : bpm) !== track.bpm || (key.trim() || null) !== track.musicalKey
  const save = async () => {
    if (!title.trim()) return
    setSaving(true)
    setFailed(false)
    const saved = await onSave({ title: title.trim(), artist: artist.trim() || null, genre: genre.trim() || null, bpm: bpm === '' ? null : bpm, musicalKey: key.trim() || null })
    setSaving(false)
    if (saved) onClose()
    else setFailed(true)
  }
  return <InfoPopover open anchorRef={anchorRef} width={320} placement="below" align="end" showBackdrop={false} title="Track Details"
    onOpenChange={open => { if (!open) onClose() }}
    footer={<div className="tmv-popover-actions">
      <IconChipButton tone="primary" onClick={() => void save()} disabled={!dirty || saving || !title.trim()}>{saving ? 'Saving…' : 'Save'}</IconChipButton>
      <IconChipButton onClick={onClose} disabled={saving}>Cancel</IconChipButton>
    </div>}>
    <div className="tmv-details-form">
      <TextInputRow id="tmv-title" label="Title" value={title} onChange={setTitle} maxLength={200} />
      <TextInputRow id="tmv-artist" label="Artist" value={artist} onChange={setArtist} maxLength={200} />
      <TextInputRow id="tmv-genre" label="Genre" value={genre} onChange={setGenre} maxLength={100} />
      <NumberInputRow id="tmv-bpm" label="BPM" value={bpm} min={40} max={260} step={0.01} onChange={value => setBpm(value)} onEmpty={() => setBpm('')} />
      <TextInputRow id="tmv-key" label="Key" value={key} onChange={setKey} maxLength={8} />
      {failed && <p className="tmv-popover-error" role="alert">The details could not be saved. Try again.</p>}
    </div>
  </InfoPopover>
}

interface Props {
  track: LyricManagerTrack
  durationMs: number
  /** The deck position when this track is loaded; null when it is not. */
  currentTimeMs: number | null
  getCurrentTimeMs?: () => number | null
  sections: ReactTrackSection[]
  beatGrid: BeatMarkerMI[]
  peaks: number[] | null
  peaksLoading: boolean
  cues: readonly TrackOverviewCue[]
  lyricCues: readonly TrackLyricCue[]
  /** Read-only facts shown as chips under the track header. */
  facts: readonly { label: string; tone?: 'accent' | 'neutral' | 'source' }[]
  zoom: number
  onZoomChange(zoom: number): void
  laneIconsExpanded: boolean
  /** Seeks the deck; only called while this track is loaded. */
  onSeek(timeMs: number): void
  onPlayFromCue(timeMs: number): void
  /** Uploaded tracks only; Rekordbox-only tracks have no editable record here. */
  onSaveDetails?: (patch: SavedAudioMetadataPatch) => Promise<boolean>
  notice?: ReactNode
}

const FACT_TONES = { accent: '#4ac7db', neutral: '#9ab2bc', source: '#61d6aa' } as const

/**
 * Track Manager's Overview: the selected track's timeline, as in DropDex's Cue Points. An overview strip of the whole track,
 * then the Track Timeline's own lanes (time, beats, sections, audio) with hot cue, memory cue and lyric lanes beneath in the
 * same lane style, and a row of cues. Facts are read-only chips; a cue or the track's details open in an anchored popover.
 */
export function TrackOverviewWorkstation({
  track, durationMs, currentTimeMs, getCurrentTimeMs, sections, beatGrid, peaks, peaksLoading, cues, lyricCues, facts, zoom, onZoomChange,
  laneIconsExpanded, onSeek, onPlayFromCue, onSaveDetails, notice,
}: Props) {
  const durationSec = Math.max(1, durationMs / 1000)
  const loaded = currentTimeMs !== null
  // Without the deck, clicking the overview or a cue moves the timeline's focus (and the playhead line) instead of seeking.
  const [focusMs, setFocusMs] = useState(0)
  useEffect(() => { setFocusMs(0) }, [track.dbId])
  const positionMs = loaded ? currentTimeMs : focusMs
  const viewport = computeWaveformViewport(durationSec, positionMs / 1000, Math.max(1, zoom))
  const moveTo = (timeMs: number) => { if (loaded) onSeek(timeMs); else setFocusMs(timeMs) }

  const [selected, setSelected] = useState<{ id: string; from: 'lane' | 'chip' } | null>(null)
  useEffect(() => { setSelected(null) }, [track.dbId])
  const anchors = useRef(new Map<string, { current: HTMLButtonElement | null }>())
  const anchor = (key: string) => {
    let ref = anchors.current.get(key)
    if (!ref) { ref = { current: null }; anchors.current.set(key, ref) }
    return ref
  }
  const select = (cue: TrackOverviewCue, from: 'lane' | 'chip') => {
    setSelected(current => current?.id === cue.id && current.from === from ? null : { id: cue.id, from })
    moveTo(Math.round(cue.startSec * 1000))
  }
  const selectedCue = selected ? cues.find(cue => cue.id === selected.id) ?? null : null
  const section = selectedCue ? sections.find(item => selectedCue.startSec >= item.startSec && selectedCue.startSec < item.endSec) : null

  const [editing, setEditing] = useState(false)
  useEffect(() => { setEditing(false) }, [track.dbId])
  const editRef = useRef<HTMLButtonElement>(null)

  return <div className="tmv-workstation">
    <div className="tmv-facts" aria-label="Track facts">
      {facts.map(fact => <Badge key={fact.label} label={fact.label} tone={FACT_TONES[fact.tone ?? 'neutral']} />)}
      <span className="tmv-facts-spacer" />
      {onSaveDetails && (
        <IconChipButton ref={editRef} onClick={() => setEditing(open => !open)} aria-expanded={editing} icon={<AppIcon kind="edit" size={12} />}>Edit Details</IconChipButton>
      )}
    </div>
    {notice}
    <OverviewStrip durationSec={durationSec} peaks={peaks} loading={peaksLoading} cues={cues} viewport={viewport} focusSec={positionMs / 1000} onFocus={sec => moveTo(Math.round(sec * 1000))} />
    <div className="tmv-timeline">
      <LyricTrackTimelineWindow
        laneIconsExpanded={laneIconsExpanded}
        durationMs={durationMs}
        currentTimeMs={positionMs}
        getCurrentTimeMs={loaded ? getCurrentTimeMs : undefined}
        zoom={zoom}
        onZoomChange={onZoomChange}
        sections={sections}
        beatGrid={beatGrid}
        trackId={null}
        trackUrl={null}
        waveformPeaks={peaks}
        waveformLoading={peaksLoading}
        onSeek={moveTo}
        cueTimeline={<TrackCueLanes cues={cues} lyricCues={lyricCues} viewport={viewport}
          selectedId={selected?.from === 'lane' ? selected.id : null} buttonRef={id => anchor(`lane-${id}`)} onSelect={cue => select(cue, 'lane')} />}
        toolbar={<div className="tmv-zoom-row">
          <span className="tmv-zoom-note">{loaded ? 'Scroll over the lanes to zoom' : 'Not on the deck: clicks move the timeline only'} · {zoom.toFixed(1)}×</span>
          <IconChipButton aria-label="Zoom out" onClick={() => onZoomChange(Math.max(1, zoom / 1.5))} disabled={zoom <= 1}>−</IconChipButton>
          <IconChipButton aria-label="Zoom in" onClick={() => onZoomChange(Math.min(16, zoom * 1.5))} disabled={zoom >= 16}>+</IconChipButton>
        </div>}
      />
    </div>
    {cues.length > 0
      ? <div className="tmv-cue-chips" role="list" aria-label="Cues">
          {cues.map(cue => (
            <button key={cue.id} ref={anchor(`chip-${cue.id}`)} type="button" role="listitem"
              className={`tmv-cue-chip${selected?.id === cue.id && selected.from === 'chip' ? ' is-selected' : ''}`}
              onClick={() => select(cue, 'chip')}>
              <span className="tmv-swatch" style={{ background: cue.color }} />
              <span className="tmv-cue-chip-slot">{cue.kind === 'hot' ? (cue.slot ?? '•') : cue.kind === 'loop' ? '⟲' : '▼'}</span>
              <span className="tmv-cue-chip-name">{cue.name}</span>
              <span className="tmv-cue-chip-time">{formatCueClock(cue.startSec)}</span>
            </button>
          ))}
        </div>
      : <p className="tmv-empty-note">No Rekordbox cues for this track. Import its Rekordbox USB in Settings → DJ Software to see hot and memory cues here.</p>}
    {selectedCue && selected && (
      <InfoPopover
        key={`${selected.id}-${selected.from}`}
        open
        anchorRef={anchor(`${selected.from}-${selectedCue.id}`) as RefObject<HTMLElement>}
        width={260}
        placement="below"
        showBackdrop={false}
        onOpenChange={open => { if (!open) setSelected(null) }}
        headerIcon={<span className="tmv-swatch tmv-swatch--lg" style={{ background: selectedCue.color }} />}
        title={selectedCue.kind === 'hot' && selectedCue.slot ? `${selectedCue.slot} · ${selectedCue.name}` : selectedCue.name}
        sections={[
          { label: 'Time', content: selectedCue.endSec ? `${formatCueClock(selectedCue.startSec)} – ${formatCueClock(selectedCue.endSec)}` : formatCueClock(selectedCue.startSec) },
          ...(barBeatAt(beatGrid, selectedCue.startSec) ? [{ label: 'Position', content: barBeatAt(beatGrid, selectedCue.startSec) }] : []),
          ...(section ? [{ label: 'Section', content: section.label }] : []),
          { label: 'Type', content: `${selectedCue.kind === 'hot' ? 'Hot cue' : selectedCue.kind === 'loop' ? 'Loop' : 'Memory cue'} · from Rekordbox` },
        ]}
        footer={<IconChipButton tone="primary" icon={<AppIcon kind="play" size={12} />} onClick={() => { onPlayFromCue(Math.round(selectedCue.startSec * 1000)); setSelected(null) }}>Play from Cue</IconChipButton>}
      />
    )}
    {editing && onSaveDetails && <DetailsPopover track={track} anchorRef={editRef as RefObject<HTMLElement>} onSave={onSaveDetails} onClose={() => setEditing(false)} />}
  </div>
}

export { formatDuration as formatTrackDuration }
