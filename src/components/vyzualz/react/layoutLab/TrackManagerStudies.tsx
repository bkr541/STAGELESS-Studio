import { useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AppIcon, type AppIconKind } from '../../../shared/icons/AppIcon'
import { AudioTrackCard } from '../../media/AudioTrackCard'
import { WorkspaceRail } from '../../layout/WorkspaceRail'
import { RailWindowHeader } from '../../layout/RailWindowHeader'
import { RailTabs } from '../../layout/RailTabs'
import { HeaderControlGroup } from '../../layout/HeaderControlGroup'
import { HeaderIconKey } from '../../layout/HeaderIconKey'
import { HeaderActionIcon } from '../../layout/HeaderActionIcon'
import { NavMedallionIcon } from '../../navMedallionIcons'
import { Collapsible, NumberInputRow, SelectRow, SliderRow, TextInputRow } from '../ReactControlRows'
import { IconChipButton } from '../controls/IconChipButton'
import { Badge } from '../controls/Badge'
import { InfoPopover } from '../../../shared/InfoPopover/InfoPopover'
import { LyricWaveformCanvas } from '../../../../features/lyrics/editor/LyricWaveformCanvas'
import { computeWaveformViewport, timeToViewportRatio, type TimelineViewport } from '../../../../features/timeline/timelineViewport'
import { SECTION_COLORS } from '../ReactTrackMapStrip'
import { LyricSearchFilterRow } from '../../../../features/lyrics/components/LyricSearchFilterRow'
import { LyricTrackMetaHeader } from '../../../../features/lyrics/components/LyricTrackMetaHeader'
import { LyricTimelineToolbar } from '../../../../features/lyrics/components/LyricTimelineToolbar'
import { LyricTrackTimelineWindow } from '../../../../features/lyrics/components/LyricTrackTimelineWindow'
import { LyricLivePreviewPanel } from '../../../../features/lyrics/components/LyricPreviewPanel'
import { LyricInspector, type LyricInspectorTab } from '../../../../features/lyrics/components/LyricInspector'
import { LyricWorkflowStatus } from '../../../../features/lyrics/components/LyricWorkflowStatus'
import { LayoutLabLyricManagerWindows } from './LayoutLabLyricManagerWindows'
import { LT_BEAT_GRID, LT_CUES, LT_DURATION_MS, LT_PLAYHEAD_MS, LT_WAVEFORM_PEAKS } from './layoutLabLyricTimelineFixture'
import { TM_BPM, TM_SECTIONS } from './layoutLabTrackMapFixture'
import {
  STEM_LABELS, TMG_ANALYSIS, TMG_FILTERS, TMG_LYRICS, TMG_REKORDBOX, TMG_SELECTED_ID, TMG_SHOWS, TMG_STEMS, TMG_TRACKS, TMG_VERSIONS,
  formatDuration, statusFor,
} from './trackManagerFixture'
import { BRAND_FONT_LINK } from './brandKitModel'
import baseStyles from '../../../../styles.css?inline'
import appearanceStyles from '../../../../styles/appearance.css?inline'
import typographyStyles from '../../../../styles/typography.css?inline'
import vyzualzStyles from '../../../../styles/vyzualz.css?inline'
import reactViewStyles from '../../../../styles/reactView.css?inline'
import lyricManagerStyles from '../../../../styles/lyricManager.css?inline'
import mediaManagerStyles from '../../../../styles/mediaManager.css?inline'
import groupSpacingStyles from '../../../../styles/groupSpacing.css?inline'
import tabRowStyles from '../../../../styles/tabRows.css?inline'
import canonicalStyles from '../controls/canonicalControls.css?inline'
import dualRailStyles from '../DualRailCollapsible.css?inline'
import headerGroupStyles from '../../layout/HeaderControlGroup.css?inline'
import railHeaderStyles from '../../layout/RailWindowHeader.css?inline'
import headerReadoutStyles from '../../layout/HeaderReadout.css?inline'
import librarySearchStyles from '../controls/LibrarySearchRow.css?inline'
import libraryToggleStyles from '../controls/LibraryViewToggle.css?inline'
import dropdownStyles from '../../../shared/Dropdown/Dropdown.css?inline'
import iconStyles from '../../../shared/icons/appIcon.css?inline'
import infoPopoverStyles from '../../../shared/InfoPopover/InfoPopover.css?inline'
import sidebarStyles from '../../../../styles/sidebar.css?inline'
import studyStyles from './trackManagerStudies.css?inline'

/**
 * Layout Lab · Track Manager: the proposed replacement for Lyric Manager, for approval before it is built.
 *
 * Track Manager makes the audio track the subject of the page and lyrics one part of it: a Track Library on the left, the selected track's
 * header and transport across the top, Overview / Track Map / Lyrics tabs in the centre, and an inspector on the right that follows the tab.
 * Everything is the app's own components and stylesheets (the track cards, rails, header keys, control rows, timeline, cue list and lyric
 * inspector); the only new pieces are the arrangement and the status line under each card, which reuses the card's own metadata row.
 * Each screen renders in its own frame carrying the app's stylesheets, because Layout Lab is a separate window that receives none of them.
 * The data is placeholder (trackManagerFixture.ts); nothing is saved.
 */

type PageTab = 'overview' | 'trackMap' | 'lyrics'
type Scenario = 'view' | 'edit' | 'cue' | 'extract-empty' | 'extract-setup' | 'extract-running' | 'extract-done'

const PAGE_TABS = [
  { id: 'overview' as const, label: 'Overview' },
  { id: 'trackMap' as const, label: 'Track Map' },
  { id: 'lyrics' as const, label: 'Lyrics' },
]

const FRAME_CSS = [
  baseStyles, appearanceStyles, typographyStyles, vyzualzStyles, reactViewStyles, lyricManagerStyles, mediaManagerStyles, groupSpacingStyles,
  tabRowStyles, canonicalStyles, dualRailStyles, headerGroupStyles, railHeaderStyles, headerReadoutStyles, librarySearchStyles, libraryToggleStyles,
  dropdownStyles, iconStyles, infoPopoverStyles, sidebarStyles, studyStyles,
].join('\n')
const FRAME_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="${BRAND_FONT_LINK}"></head><body></body></html>`

const selectedTrack = TMG_TRACKS.find(track => track.dbId === TMG_SELECTED_ID)!
const noop = () => {}

// ── Shared pieces ─────────────────────────────────────────────────────────────────────────────────

/** A read-only detail row, as Media Manager's inspector shows file details. */
function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return <div className="rv-ctrl-row"><span className="rv-ctrl-label-cluster"><span className="rv-ctrl-label">{label}</span></span><span className="mmi-readonly">{value}</span></div>
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="tmg-actions">{children}</div>
}

/** The new status line under each library card, built from the card's own icon metadata row (`vz-track-row-stats--icons`). */
function TrackStatusLine({ dbId, hasLyrics, needsReview }: { dbId: string; hasLyrics: boolean; needsReview: boolean }) {
  const status = statusFor(dbId)
  const analysisText = { detected: 'Analysed', temporary: 'Temporary grid', analyzing: 'Analysing…', failed: 'Analysis failed', none: 'Not analysed' }[status.analysis]
  const stats: { label: string; icon: AppIconKind; value: string }[] = [
    { label: 'Audio Intelligence', icon: 'energy', value: analysisText },
    { label: 'Lyrics', icon: 'lyrics', value: needsReview ? 'Needs review' : hasLyrics ? 'Active' : 'None' },
    ...(status.rekordbox ? [{ label: 'Rekordbox', icon: 'rekordbox' as const, value: 'Rekordbox' }] : []),
    ...(status.stems ? [{ label: 'Stems', icon: 'layers' as const, value: `${status.stems} stem${status.stems === 1 ? '' : 's'}` }] : []),
  ]
  return <dl className="vz-track-row-stats vz-track-row-stats--icons tmg-status-line" data-analysis={status.analysis}>
    {stats.map(stat => <div key={stat.label} className="vz-track-row-stat">
      <dt className="sr-only">{stat.label}</dt>
      <dd className="lmv-track-stat-value" title={`${stat.label}: ${stat.value}`}><AppIcon kind={stat.icon} size={12} />{stat.value}</dd>
    </div>)}
  </dl>
}

function TrackLibrary({ selectedId, onSelect }: { selectedId: string; onSelect(id: string): void }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const tracks = TMG_TRACKS.filter(track => !search.trim() || `${track.title} ${track.artist ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()))
  return <div className="lmv-workspace-shell">
    <section className="lmv-track-workspace" aria-label="Track Library">
      <RailWindowHeader side="left" icon={<AppIcon kind="audioTrack" size={15} color="currentColor" aria-hidden="true" />} label="Tracks" />
      <div className="lmv-workspace-tab-panel" role="region" aria-label="Track Library">
        <LyricSearchFilterRow searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search tracks…" searchAriaLabel="Search tracks"
          filterId="tmg-track-filter" filterValue={filter} filterOptions={TMG_FILTERS} onFilterChange={setFilter} filterAriaLabel="Filter tracks" filterMenuLabel="Show" />
        <div className="lmv-track-grid">
          {tracks.map(track => <div key={track.dbId} className="lmv-track-group">
            <AudioTrackCard track={track} onSelect={() => onSelect(track.dbId)} onLoad={noop} loading={false} loaded={track.dbId === TMG_SELECTED_ID} loadedDot
              playing={false} canLoad canOpenLyrics isActive={track.dbId === selectedId} selectedBadge actionsInOverflow listRow artistFirst metadataIcons
              activeLyricsIcon="audioTrack" canRemove confirmRemove={false} onRemove={noop}
              onOpenActiveLyrics={track.activeLyricDocumentId ? noop : undefined} onOpenAiExtract={noop} />
            <TrackStatusLine dbId={track.dbId} hasLyrics={Boolean(track.activeLyricDocumentId)} needsReview={track.needsReview === true} />
          </div>)}
        </div>
      </div>
    </section>
  </div>
}

function Transport() {
  return <LyricTimelineToolbar selectedTrackLoaded selectedTrackPlaying={false} currentTimeMs={LT_PLAYHEAD_MS} durationMs={LT_DURATION_MS} volume={0.8}
    onTogglePlayback={noop} onVolumeChange={noop} onSeek={noop} />
}

// ── Overview: the track's timeline workstation ─────────────────────────────────────────────────────
// Click a track and the centre is its timeline, as in DropDex's Cue Points: an overview strip of the whole track, then the Track
// Timeline's own lanes (time, beats, sections, audio) with hot cue, memory cue and lyric lanes added beneath in the same lane style.
// Nothing in the centre is a form: facts are read-only chips, and a cue or the track's details open in the app's anchored popover.

const DURATION_SEC = LT_DURATION_MS / 1000
const cueSeconds = (time: string) => { const [minutes, seconds] = time.split(':'); return Number(minutes) * 60 + Number(seconds) }
const HOT_CUES = TMG_REKORDBOX.hotCues.map(cue => ({ ...cue, id: `hot-${cue.slot}`, sec: cueSeconds(cue.time) }))
const MEMORY_CUES = [
  { id: 'mem-1', name: 'Mix in', sec: 15.03, color: '#e0526f' },
  { id: 'mem-2', name: 'Vocal hook', sec: 52.1, color: '#e0526f' },
  { id: 'mem-3', name: 'Mix out', sec: 96.0, color: '#e0526f' },
]
type CueView = { id: string; kind: 'hot' | 'memory'; label: string; name: string; sec: number; color: string }
const ALL_CUES: CueView[] = [
  ...HOT_CUES.map(cue => ({ id: cue.id, kind: 'hot' as const, label: cue.slot, name: cue.name, sec: cue.sec, color: cue.color })),
  ...MEMORY_CUES.map(cue => ({ id: cue.id, kind: 'memory' as const, label: 'Memory', name: cue.name, sec: cue.sec, color: cue.color })),
].sort((a, b) => a.sec - b.sec)

const clock = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(2).padStart(5, '0')}`
function barBeat(sec: number) {
  let index = 0
  LT_BEAT_GRID.forEach((beat, i) => { if (beat.timeSec <= sec + 0.001) index = i })
  return `Bar ${Math.floor(index / 4) + 1} · Beat ${(index % 4) + 1}`
}
const sectionAt = (sec: number) => TM_SECTIONS.find(section => sec >= section.startSec && sec < section.endSec)

/** A lane in the Track Timeline's own markup (label gutter + content), for the lanes the timeline does not draw itself. */
function ExtraLane({ label, icon, className, children }: { label: string; icon: AppIconKind; className: string; children: ReactNode }) {
  return <div className={`lmv-track-timeline-lane tmg-lane ${className}`}>
    <span className="rv-timeline-lane-icon" title={label}><AppIcon kind={icon} size={16} /><span>{label}</span></span>
    <div className="lmv-track-timeline-lane-body"><div className="lmv-track-timeline-lane-content">{children}</div></div>
  </div>
}

const pct = (sec: number, viewport: TimelineViewport) => timeToViewportRatio(sec, viewport) * 100
const inView = (sec: number, viewport: TimelineViewport) => sec >= viewport.startSec && sec <= viewport.endSec

function CueLanes({ viewport, selectedCue, onSelectCue, anchors }: {
  viewport: TimelineViewport
  selectedCue: string | null
  onSelectCue(id: string): void
  anchors: Record<string, RefObject<HTMLButtonElement>>
}) {
  return <>
    <ExtraLane label="Hot Cues" icon="cue" className="tmg-lane--hot">
      {ALL_CUES.filter(cue => cue.kind === 'hot' && inView(cue.sec, viewport)).map(cue => (
        <button key={cue.id} ref={anchors[`lane-${cue.id}`]} type="button" className={`tmg-hot-cue${selectedCue === cue.id ? ' is-selected' : ''}`}
          style={{ left: `${pct(cue.sec, viewport)}%`, '--cue-color': cue.color } as CSSProperties}
          aria-label={`Hot cue ${cue.label}, ${cue.name}, ${clock(cue.sec)}`} onClick={() => onSelectCue(cue.id)}>
          <span className="tmg-hot-cue-flag">{cue.label}</span><span className="tmg-hot-cue-name">{cue.name}</span>
        </button>
      ))}
    </ExtraLane>
    <ExtraLane label="Memory" icon="cue" className="tmg-lane--memory">
      {ALL_CUES.filter(cue => cue.kind === 'memory' && inView(cue.sec, viewport)).map(cue => (
        <button key={cue.id} ref={anchors[`lane-${cue.id}`]} type="button" className={`tmg-memory-cue${selectedCue === cue.id ? ' is-selected' : ''}`}
          style={{ left: `${pct(cue.sec, viewport)}%`, '--cue-color': cue.color } as CSSProperties}
          aria-label={`Memory cue, ${cue.name}, ${clock(cue.sec)}`} title={cue.name} onClick={() => onSelectCue(cue.id)} />
      ))}
    </ExtraLane>
    <ExtraLane label="Lyrics" icon="lyrics" className="tmg-lane--lyrics">
      {LT_CUES.filter(cue => cue.endMs / 1000 >= viewport.startSec && cue.startMs / 1000 <= viewport.endSec).map(cue => {
        const left = Math.max(0, pct(cue.startMs / 1000, viewport))
        const right = Math.min(100, pct(cue.endMs / 1000, viewport))
        return <span key={cue.id} className="tmg-lyric-bar" style={{ left: `${left}%`, width: `${Math.max(0.4, right - left)}%` }} title={cue.text} />
      })}
    </ExtraLane>
  </>
}

/** The whole track at a glance: waveform, cue ticks and the window the lanes below are showing. Click to move there. */
function OverviewStrip({ viewport, playheadSec, onSeek }: { viewport: TimelineViewport; playheadSec: number; onSeek(sec: number): void }) {
  const whole = useMemo(() => ({ startSec: 0, endSec: DURATION_SEC }), [])
  return <div className="tmg-overview-strip" role="slider" aria-label="Track overview" aria-valuemin={0} aria-valuemax={Math.round(DURATION_SEC)} aria-valuenow={Math.round(playheadSec)}
    onPointerDown={event => { const rect = event.currentTarget.getBoundingClientRect(); onSeek(((event.clientX - rect.left) / rect.width) * DURATION_SEC) }}>
    <LyricWaveformCanvas peaks={LT_WAVEFORM_PEAKS} loading={false} durationSec={DURATION_SEC} currentTimeSec={playheadSec} viewport={whole} className="tmg-overview-wave" />
    {ALL_CUES.map(cue => <span key={cue.id} className={`tmg-overview-tick tmg-overview-tick--${cue.kind}`} style={{ left: `${pct(cue.sec, whole)}%`, '--cue-color': cue.color } as CSSProperties} />)}
    <span className="tmg-overview-window" style={{ left: `${pct(viewport.startSec, whole)}%`, width: `${pct(viewport.endSec, whole) - pct(viewport.startSec, whole)}%` }} />
  </div>
}

function CuePopover({ cueId, anchorRef, onClose }: { cueId: string; anchorRef: RefObject<HTMLElement | null>; onClose(): void }) {
  const cue = ALL_CUES.find(item => item.id === cueId)!
  const section = sectionAt(cue.sec)
  return <InfoPopover open anchorRef={anchorRef} width={260} placement="below" showBackdrop={false} onOpenChange={open => { if (!open) onClose() }}
    headerIcon={<span className="tmg-swatch tmg-swatch--lg" style={{ background: cue.color }} />}
    title={cue.kind === 'hot' ? `${cue.label} · ${cue.name}` : cue.name}
    sections={[
      { label: 'Time', content: clock(cue.sec) },
      { label: 'Position', content: barBeat(cue.sec) },
      { label: 'Section', content: section?.label ?? '—' },
      { label: 'Type', content: `${cue.kind === 'hot' ? 'Hot cue' : 'Memory cue'} · from Rekordbox` },
    ]}
    footer={<IconChipButton tone="primary" onClick={onClose}><AppIcon kind="play" size={12} /> Play from Cue</IconChipButton>} />
}

function DetailsPopover({ anchorRef, onClose }: { anchorRef: RefObject<HTMLElement | null>; onClose(): void }) {
  const [title, setTitle] = useState('Neon Cathedral (Club Edit)')
  const [artist, setArtist] = useState(selectedTrack.artist ?? '')
  const [genre, setGenre] = useState(selectedTrack.genre ?? '')
  const [bpm, setBpm] = useState<number | ''>(selectedTrack.bpm ?? '')
  const [key, setKey] = useState(selectedTrack.musicalKey ?? '')
  return <InfoPopover open anchorRef={anchorRef} width={320} placement="below" align="end" showBackdrop={false} title="Track Details" onOpenChange={open => { if (!open) onClose() }}
    footer={<Actions><IconChipButton tone="primary" onClick={onClose}>Save</IconChipButton><IconChipButton onClick={onClose}>Cancel</IconChipButton></Actions>}>
    <div className="tmg-details-form">
      <TextInputRow id="tmg-title" label="Title" value={title} onChange={setTitle} maxLength={200} />
      <TextInputRow id="tmg-artist" label="Artist" value={artist} onChange={setArtist} maxLength={200} />
      <TextInputRow id="tmg-genre" label="Genre" value={genre} onChange={setGenre} maxLength={100} />
      <NumberInputRow id="tmg-bpm" label="BPM" value={bpm} min={40} max={260} step={0.01} onChange={value => setBpm(value)} onEmpty={() => setBpm('')}
        description="Detected 129 by Audio Intelligence; Rekordbox reports 129." />
      <TextInputRow id="tmg-key" label="Key" value={key} onChange={setKey} maxLength={8} />
    </div>
  </InfoPopover>
}

function TrackWorkstation({ scenario }: { scenario: Scenario }) {
  const [playheadMs, setPlayheadMs] = useState(scenario === 'cue' ? 30000 : LT_PLAYHEAD_MS)
  const [zoom, setZoom] = useState(2)
  const [selectedCue, setSelectedCue] = useState<string | null>(scenario === 'cue' ? 'hot-B' : null)
  const [popoverFrom, setPopoverFrom] = useState<'lane' | 'chip'>('lane')
  const [editing, setEditing] = useState(scenario === 'edit')
  const editRef = useRef<HTMLButtonElement>(null)
  const anchors = useMemo(() => Object.fromEntries(ALL_CUES.flatMap(cue => [[`lane-${cue.id}`, { current: null }], [`chip-${cue.id}`, { current: null }]])) as Record<string, RefObject<HTMLButtonElement>>, [])
  const viewport = computeWaveformViewport(DURATION_SEC, playheadMs / 1000, zoom)
  const select = (id: string, from: 'lane' | 'chip') => { setSelectedCue(current => current === id && popoverFrom === from ? null : id); setPopoverFrom(from) }
  const hot = ALL_CUES.filter(cue => cue.kind === 'hot').length
  return <div className="tmg-workstation">
    <div className="tmg-facts" aria-label="Track facts">
      <Badge label={`${TM_BPM} BPM`} tone="#4ac7db" />
      <Badge label={selectedTrack.musicalKey ?? '8A'} tone="#4ac7db" />
      <Badge label="4/4" tone="#9ab2bc" />
      <Badge label={formatDuration(selectedTrack.durationSec ?? 0)} tone="#9ab2bc" />
      <Badge label={`${hot} hot · ${MEMORY_CUES.length} memory cues`} tone="#9ab2bc" />
      <Badge label="Rekordbox" tone="#61d6aa" />
      <span className="tmg-facts-spacer" />
      <IconChipButton ref={editRef} onClick={() => setEditing(open => !open)} aria-expanded={editing}><AppIcon kind="edit" size={12} /> Edit Details</IconChipButton>
    </div>
    <OverviewStrip viewport={viewport} playheadSec={playheadMs / 1000} onSeek={sec => setPlayheadMs(Math.round(sec * 1000))} />
    <div className="tmg-timeline" data-workspace-layout="floating" data-app-workspace="lyrics">
      <LyricTrackTimelineWindow laneIconsExpanded durationMs={LT_DURATION_MS} currentTimeMs={playheadMs} zoom={zoom} onZoomChange={setZoom} sections={TM_SECTIONS} beatGrid={LT_BEAT_GRID}
        trackId={null} trackUrl={null} waveformPeaks={LT_WAVEFORM_PEAKS} waveformLoading={false} onSeek={setPlayheadMs}
        cueTimeline={<CueLanes viewport={viewport} selectedCue={popoverFrom === 'lane' ? selectedCue : null} onSelectCue={id => select(id, 'lane')} anchors={anchors} />}
        toolbar={<div className="tmg-zoom-row"><span className="tmg-note">Scroll over the lanes to zoom · {zoom.toFixed(1)}×</span>
          <IconChipButton onClick={() => setZoom(value => Math.max(1, value / 1.5))} disabled={zoom <= 1}>−</IconChipButton>
          <IconChipButton onClick={() => setZoom(value => Math.min(16, value * 1.5))}>+</IconChipButton></div>} />
    </div>
    <div className="tmg-cue-chips" role="list" aria-label="Cues">
      {ALL_CUES.map(cue => (
        <button key={cue.id} ref={anchors[`chip-${cue.id}`]} type="button" role="listitem" className={`tmg-cue-chip${selectedCue === cue.id && popoverFrom === 'chip' ? ' is-selected' : ''}`}
          onClick={() => { setPlayheadMs(Math.round(cue.sec * 1000)); select(cue.id, 'chip') }}>
          <span className="tmg-swatch" style={{ background: cue.color }} />
          <span className="tmg-cue-chip-slot">{cue.kind === 'hot' ? cue.label : '▼'}</span>
          <span className="tmg-cue-chip-name">{cue.name}</span>
          <span className="tmg-cue-chip-time">{clock(cue.sec)}</span>
        </button>
      ))}
    </div>
    {selectedCue && <CuePopover key={`${selectedCue}-${popoverFrom}`} cueId={selectedCue} anchorRef={anchors[`${popoverFrom}-${selectedCue}`]!} onClose={() => setSelectedCue(null)} />}
    {editing && <DetailsPopover anchorRef={editRef} onClose={() => setEditing(false)} />}
  </div>
}

// ── Track Map ─────────────────────────────────────────────────────────────────────────────────────

function TrackMapTab({ selectedSection, onSelectSection }: { selectedSection: string; onSelectSection(id: string): void }) {
  return <div className="tmg-trackmap" data-workspace-layout="floating" data-app-workspace="lyrics">
    <LyricTrackTimelineWindow laneIconsExpanded durationMs={LT_DURATION_MS} currentTimeMs={LT_PLAYHEAD_MS} zoom={1} sections={TM_SECTIONS} beatGrid={LT_BEAT_GRID}
      trackId={null} trackUrl={null} waveformPeaks={LT_WAVEFORM_PEAKS} waveformLoading={false} onSeek={noop} />
    <Collapsible label="Sections" icon={<AppIcon kind="timeline" size={15} color="currentColor" />}>
      <div className="tmg-section-list" role="listbox" aria-label="Sections">
        {TM_SECTIONS.map(section => <button key={section.id} type="button" role="option" aria-selected={section.id === selectedSection}
          className={`tmg-section-row${section.id === selectedSection ? ' is-selected' : ''}`} onClick={() => onSelectSection(section.id)}>
          <span className="tmg-swatch" style={{ background: SECTION_COLORS[section.type] }} />
          <span className="tmg-section-name">{section.label}</span>
          <span className="tmg-section-time">{formatDuration(section.startSec)} – {formatDuration(section.endSec)}</span>
          <span className="tmg-section-source">{section.provenance?.analysisSource === 'rekordbox' ? 'Rekordbox' : section.source === 'user-created' ? 'Added by you' : section.source === 'user-edited-auto' ? 'Edited' : 'Detected'}</span>
        </button>)}
      </div>
    </Collapsible>
  </div>
}

function SectionInspector({ sectionId }: { sectionId: string }) {
  const section = TM_SECTIONS.find(item => item.id === sectionId) ?? TM_SECTIONS[0]
  const [type, setType] = useState<string>(section.type)
  return <div className="lmv-workspace-shell">
    <RailWindowHeader side="right" icon={<AppIcon kind="timeline" size={15} color="currentColor" aria-hidden="true" />} label="Section" />
    <div className="tmg-rail-body">
      <Collapsible label={section.label} icon={false}>
        <SelectRow id="tmg-section-type" label="Section Type" value={type} onChange={setType} options={[
          { value: 'intro', label: 'Intro' }, { value: 'verse', label: 'Verse' }, { value: 'build', label: 'Build' }, { value: 'preDrop', label: 'Pre-Drop' },
          { value: 'drop', label: 'Drop' }, { value: 'breakdown', label: 'Breakdown' }, { value: 'bridge', label: 'Bridge' }, { value: 'outro', label: 'Outro' },
        ]} />
        <NumberInputRow id="tmg-section-start" label="Start (bar)" value={Math.round(section.startSec / (60 / TMG_ANALYSIS.bpm) / 4) + 1} min={1} step={1} onChange={noop} />
        <NumberInputRow id="tmg-section-end" label="End (bar)" value={Math.round(section.endSec / (60 / TMG_ANALYSIS.bpm) / 4) + 1} min={1} step={1} onChange={noop} />
        <DetailRow label="Confidence" value={`${Math.round((section.confidence ?? 0) * 100)}%`} />
        <DetailRow label="Source" value={section.provenance?.analysisSource === 'rekordbox' ? 'Rekordbox phrase' : 'Audio Intelligence'} />
        <Actions>
          <IconChipButton>Split at Playhead</IconChipButton>
          <IconChipButton>Merge with Next</IconChipButton>
        </Actions>
      </Collapsible>
      <Collapsible label="Boundary Alternatives" icon={false}>
        <DetailRow label="Bar 9 · 72%" value={<IconChipButton>Use</IconChipButton>} />
        <DetailRow label="Bar 13 · 58%" value={<IconChipButton>Use</IconChipButton>} />
      </Collapsible>
      <Collapsible label="Analysis" icon={false}>
        <DetailRow label="BPM" value={`${TMG_ANALYSIS.bpm} · ${Math.round(TMG_ANALYSIS.bpmConfidence * 100)}%`} />
        <DetailRow label="Beat Grid" value={TMG_ANALYSIS.beatGridSource} />
        <Actions>
          <IconChipButton>Re-analyze Track</IconChipButton>
          <IconChipButton>Reset to Detected</IconChipButton>
        </Actions>
      </Collapsible>
    </div>
  </div>
}

// ── Lyrics ────────────────────────────────────────────────────────────────────────────────────────

const ACTIVE_VERSION = TMG_LYRICS.active!

function LyricsTab({ scenario }: { scenario: Scenario }) {
  const [version, setVersion] = useState(ACTIVE_VERSION.id)
  const empty = scenario === 'extract-empty'
  return <div className="tmg-lyrics">
    <div className="tmg-version-bar">
      <SelectRow id="tmg-version" label="Version" value={empty ? '' : version} onChange={setVersion} placeholder="No lyrics yet"
        options={TMG_VERSIONS.map(document => ({ value: document.id, label: `${document.title}${document.isActive ? ' (active)' : ''}` }))} disabled={empty} />
      <Actions>
        <IconChipButton tone={empty ? 'primary' : 'default'}><AppIcon kind="wand" size={14} /> Extract Lyrics</IconChipButton>
        <IconChipButton><AppIcon kind="fileImport" size={14} /> Import</IconChipButton>
        <IconChipButton><AppIcon kind="plus" size={14} /> New Blank</IconChipButton>
      </Actions>
    </div>
    {empty
      ? <div className="lmv-editor-placeholder">
          <div>This track has no lyrics yet. Extract them from the audio, import a lyric file, or start blank.</div>
          <div className="lmv-editor-placeholder-actions">
            <IconChipButton tone="primary">Extract Lyrics</IconChipButton>
            <IconChipButton>Import Lyrics</IconChipButton>
            <IconChipButton>Create Blank Lyrics</IconChipButton>
          </div>
        </div>
      : <LayoutLabLyricManagerWindows />}
  </div>
}

function LyricsInspector() {
  const [tab, setTab] = useState<LyricInspectorTab>('review')
  const cue = LT_CUES[5] ?? LT_CUES[0]
  return <div className="lmv-workspace-shell">
    <RailWindowHeader side="right" icon={<AppIcon kind="lyrics" size={15} color="currentColor" aria-hidden="true" />} label="Document Workspace" />
    <LyricInspector activeTab={tab} onTabChange={setTab}
      cue={<div className="tmg-rail-body"><p className="tmg-note">Unchanged from Lyric Manager: text, timing, words and presentation for the selected cue (“{cue.text}”).</p></div>}
      document={<div className="tmg-rail-body"><p className="tmg-note">Unchanged from Lyric Manager: document defaults and presentation.</p></div>}
      review={<LyricWorkflowStatus selectedTrack={selectedTrack} loadedTrackMatches activeVersion={ACTIVE_VERSION} editorDocument={ACTIVE_VERSION} cues={LT_CUES}
        trackMapAvailable trackMapRevision="r12" saveStatus="saved" saveRevision={4} runtimeAudioTrackId={TMG_SELECTED_ID} runtimeActiveDocumentId={ACTIVE_VERSION.id}
        lyricsDisplayEnabled latestJob={null} />} />
  </div>
}

function AiExtractPanel({ step }: { step: 'setup' | 'running' | 'done' }) {
  const [source, setSource] = useState('stem-vocals')
  const [style, setStyle] = useState('melodic')
  const [timing, setTiming] = useState('line+word')
  const [language, setLanguage] = useState('en')
  const [threshold, setThreshold] = useState(0.6)
  return <div className="lmv-workspace-shell">
    <RailWindowHeader side="right" icon={<AppIcon kind="wand" size={15} color="currentColor" aria-hidden="true" />} label="AI Extract"
      actions={<HeaderIconKey label="Back to Document Workspace" icon={<HeaderActionIcon action="back" />} onClick={noop} />} />
    <div className="tmg-rail-body">
      <Collapsible label="Extraction Source" icon={false}>
        <SelectRow id="tmg-source" label="Source" value={source} onChange={setSource} disabled={step !== 'setup'} options={[
          { value: 'full-mix', label: 'Full mix' },
          ...TMG_STEMS.filter(stem => stem.kind === 'vocals').map(stem => ({ value: stem.id, label: `Vocals stem · ${stem.title}` })),
        ]} description="A vocal stem gives cleaner word timing; lyrics stay attached to the full mix." />
      </Collapsible>
      <Collapsible label="Options" icon={false}>
        <SelectRow id="tmg-style" label="Cue Style" value={style} onChange={setStyle} disabled={step !== 'setup'} showOptionDescriptions options={[
          { value: 'hip-hop', label: 'Hip-Hop / Rap', description: 'Short rhythmic phrases' },
          { value: 'balanced', label: 'Balanced', description: 'General-purpose lyric phrasing' },
          { value: 'melodic', label: 'Melodic', description: 'Longer sung phrases' },
          { value: 'vocal-chops', label: 'Vocal Chops', description: 'Short repeated words and samples' },
        ]} />
        <SelectRow id="tmg-timing" label="Timing" value={timing} onChange={setTiming} disabled={step !== 'setup'}
          options={[{ value: 'line', label: 'Line-level' }, { value: 'word', label: 'Word-level' }, { value: 'line+word', label: 'Line + Word' }]} />
        <SelectRow id="tmg-language" label="Language" value={language} onChange={setLanguage} disabled={step !== 'setup'}
          options={[{ value: 'en', label: 'English' }, { value: 'es', label: 'Spanish' }, { value: 'auto', label: 'Detect automatically' }]} />
        <SliderRow id="tmg-threshold" label="Confidence Threshold" value={threshold} onChange={setThreshold} disabled={step !== 'setup'} formatValue={value => `${Math.round(value * 100)}%`} />
      </Collapsible>
      {step === 'setup' && <Actions><IconChipButton tone="primary">Start Extraction</IconChipButton></Actions>}
      {step !== 'setup' && <Collapsible label="Extraction Progress" icon={false} bodyClassName="lmv-ai-group-body lmv-ai-progress-group-body">
        <div className={`lmv-job-card lmv-job-card--${step === 'running' ? 'processing' : 'completed'}`}>
          <div className="lmv-job-header">
            <div>
              <span className="lmv-job-status">{step === 'running' ? 'Transcribing' : 'Complete'}</span>
              <span className="lmv-job-stage">{step === 'running' ? 'Vocals stem · word timing' : '24 cues · 182 words'}</span>
            </div>
            <span className="lmv-job-progress-label">{step === 'running' ? '62%' : '100%'}</span>
          </div>
          <div className="lmv-job-progress" role="progressbar" aria-label="Transcription progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={step === 'running' ? 62 : 100}>
            <div style={{ width: step === 'running' ? '62%' : '100%' }} />
          </div>
        </div>
        {step === 'running'
          ? <Actions><IconChipButton>Cancel</IconChipButton></Actions>
          : <>
              <p className="tmg-note">Saved as a new version: “Neon Cathedral — AI Extract (Nov 30)”. Your active version is “{ACTIVE_VERSION.title}”.</p>
              <Actions>
                <IconChipButton tone="primary">Make Active</IconChipButton>
                <IconChipButton>Review First</IconChipButton>
              </Actions>
            </>}
      </Collapsible>}
    </div>
  </div>
}

// ── The page ──────────────────────────────────────────────────────────────────────────────────────

function TrackManagerPage({ initialTab, scenario, narrow }: { initialTab: PageTab; scenario: Scenario; narrow?: boolean }) {
  const [tab, setTab] = useState<PageTab>(initialTab)
  const [selectedId, setSelectedId] = useState(TMG_SELECTED_ID)
  const [section, setSection] = useState('s5')
  const extractStep = scenario === 'extract-setup' ? 'setup' : scenario === 'extract-running' ? 'running' : scenario === 'extract-done' ? 'done' : null
  const headerKeys = tab === 'overview'
    ? <HeaderIconKey label="Add Tracks" icon={<HeaderActionIcon action="create" />} onClick={noop} />
    : tab === 'trackMap'
      ? <><HeaderIconKey label="Undo" icon={<HeaderActionIcon action="undo" />} onClick={noop} />
          <HeaderIconKey label="Redo" icon={<HeaderActionIcon action="redo" />} onClick={noop} disabled />
          <HeaderIconKey label="Save Track Map" icon={<HeaderActionIcon action="save" />} onClick={noop} /></>
      : <><HeaderIconKey label="Show Lyrics in the Visualizer" icon={<HeaderActionIcon action="lyrics" />} onClick={noop} pressed />
          <HeaderIconKey label="Save Lyric Version" icon={<HeaderActionIcon action="save" />} onClick={noop} />
          <HeaderIconKey label="Save and Make Active" icon={<HeaderActionIcon action="saveActive" />} onClick={noop} />
          <HeaderIconKey label="Undo" icon={<HeaderActionIcon action="undo" />} onClick={noop} />
          <HeaderIconKey label="Redo" icon={<HeaderActionIcon action="redo" />} onClick={noop} disabled /></>
  const rightRail = tab === 'overview' ? null
    : tab === 'trackMap' ? <SectionInspector sectionId={section} />
      : extractStep ? <AiExtractPanel step={extractStep} /> : <LyricsInspector />
  // Lyric Manager's own responsive modes (lyricLayoutMode.ts): the 1342px frames resolve to 'standard'; the 960px frame to 'laptop',
  // where the Tracks rail becomes a slide-over drawer opened from the drawer bar and the Inspector stays docked.
  const [drawerOpen, setDrawerOpen] = useState(false)
  return <div className="lmv-root tmg-root" data-layout={narrow ? 'laptop' : 'standard'}>
    <header className="lmv-header">
      <HeaderControlGroup label="Track Manager controls" className="lmv-header-controls">{headerKeys}</HeaderControlGroup>
    </header>
    {/* Overview has no inspector rail: the page grid's right column closes so the timeline takes the width. */}
    <div className="lmv-body" style={rightRail ? undefined : { '--lmv-right-width': '0px' } as CSSProperties}>
      {narrow && drawerOpen && <div className="lmv-drawer-scrim" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}
      <WorkspaceRail side="left" label="Track Library" collapsed={false} onToggleCollapsed={narrow ? undefined : noop} className={`lmv-left-rail${narrow ? ` lmv-rail--drawer${drawerOpen ? ' lmv-rail--drawer-open' : ''}` : ''}`}>
        {narrow && <div className="lmv-drawer-head">
          <span>Tracks</span>
          <button type="button" className="lmv-drawer-close" aria-label="Close tracks" onClick={() => setDrawerOpen(false)}><AppIcon kind="close" size={14} /></button>
        </div>}
        <TrackLibrary selectedId={selectedId} onSelect={setSelectedId} />
      </WorkspaceRail>
      <main className="lmv-center" aria-label="Selected track">
        {narrow && <div className="lmv-drawer-bar">
          <button type="button" className="lmv-drawer-toggle" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(open => !open)}>☰ Tracks</button>
        </div>}
        {tab === 'lyrics' && scenario !== 'extract-empty'
          ? <LyricLivePreviewPanel cues={LT_CUES} document={ACTIVE_VERSION} selectedCue={LT_CUES[5] ?? null} currentAudioTimeMs={LT_PLAYHEAD_MS} isPlaying={false}
              globalOffsetMs={0} onPreviewLyrics={noop} previewDestination="React" track={selectedTrack} loading={false} selectedTrackLoaded onLoadTrack={noop} controls={<Transport />} />
          : <LyricTrackMetaHeader track={selectedTrack} loading={false} selectedTrackLoaded selectedTrackPlaying={false} onLoadTrack={noop} controls={<Transport />} />}
        <RailTabs tabs={PAGE_TABS} activeTab={tab} onChange={setTab} ariaLabel="Track sections" className="tmg-page-tabs" variant="underline" />
        <div className="lmv-tab-content" role="tabpanel" aria-label={PAGE_TABS.find(item => item.id === tab)?.label}>
          {tab === 'overview' && <TrackWorkstation scenario={scenario} />}
          {tab === 'trackMap' && <TrackMapTab selectedSection={section} onSelectSection={setSection} />}
          {tab === 'lyrics' && <LyricsTab scenario={scenario} />}
        </div>
      </main>
      {rightRail && <WorkspaceRail side="right" label="Inspector" collapsed={false} onToggleCollapsed={noop} className="lmv-right-rail">{rightRail}</WorkspaceRail>}
    </div>
  </div>
}

/** How users reach Track Manager: the renamed sidebar item. (Media Manager's audio row menu changes "Open in Lyric Manager" to "Open in Track Manager".) */
function EntryPoints() {
  return <div className="tmg-entry">
    <aside className="az-sidebar">
      <nav className="az-nav">
        <div className="az-nav-section-label">Managers</div>
        <button type="button" className="az-nav-item" title="Show Manager" aria-label="Show Manager">
          <span className="az-nav-fill" aria-hidden="true" />
          <NavMedallionIcon kind="navShow" size={36} />
          <span className="az-nav-label">Show Manager</span>
        </button>
        <button type="button" className="az-nav-item az-nav-item--active" aria-current="page" title="Track Manager" aria-label="Track Manager">
          <span className="az-nav-fill" aria-hidden="true" />
          <NavMedallionIcon kind="navLyrics" size={36} />
          <span className="az-nav-label">Track Manager</span>
        </button>
        <button type="button" className="az-nav-item" title="Media Manager" aria-label="Media Manager">
          <span className="az-nav-fill" aria-hidden="true" />
          <NavMedallionIcon kind="navMedia" size={36} />
          <span className="az-nav-label">Media Manager</span>
        </button>
      </nav>
    </aside>
  </div>
}

// ── Frames ────────────────────────────────────────────────────────────────────────────────────────

function Frame({ caption, note, height, width = '100%', children }: { caption: string; note: string; height: number; width?: number | string; children: ReactNode }) {
  const [body, setBody] = useState<HTMLElement | null>(null)
  return <figure className="ll-tmg-figure">
    <figcaption><span className="ll-tmg-caption">{caption}</span><span className="ll-tmg-note">{note}</span></figcaption>
    <iframe className="ll-tmg-frame" title={caption} srcDoc={FRAME_HTML} style={{ width, height }}
      onLoad={event => {
        const doc = event.currentTarget.contentDocument
        if (!doc) return
        doc.documentElement.dataset.theme = 'dark'
        // The timeline canvases size themselves on mount, and the popup's ResizeObserver does not report elements inside this iframe,
        // so the page mounts only once the styles are in and the iframe has its width (it is 0 while the Layout Lab tab lays out).
        const style = doc.createElement('style')
        style.textContent = FRAME_CSS
        doc.head.append(style)
        const view = doc.defaultView
        if (!view) { setBody(doc.body); return }
        const mountWhenSized = () => doc.documentElement.clientWidth > 0 ? setBody(doc.body) : view.requestAnimationFrame(mountWhenSized)
        mountWhenSized()
      }} />
    {body && createPortal(children, body)}
  </figure>
}

const EXTRACT_STEPS: { id: Scenario; label: string }[] = [
  { id: 'extract-empty', label: '1 · No lyrics yet' },
  { id: 'extract-setup', label: '2 · Choose source' },
  { id: 'extract-running', label: '3 · Extracting' },
  { id: 'extract-done', label: '4 · Done' },
]

export function TrackManagerStudies(): ReactNode {
  const [extractStep, setExtractStep] = useState<Scenario>('extract-setup')
  return <div className="ll-tmg-studies" aria-label="Track Manager mockup">
    <style>{studyStyles}</style>
    <Frame caption="Overview · Track Timeline" note="Click a track and the centre is its timeline, as in DropDex Cue Points: an overview strip of the whole track, then time, beats, sections, audio, hot cues, memory cues and lyrics on one zoomable timeline. Facts are read-only chips; no forms." height={900}>
      <TrackManagerPage initialTab="overview" scenario="view" />
    </Frame>
    <Frame caption="Overview · Cue Selected" note="Clicking a cue (on the timeline or in the cue row) opens a small popover: time, bar and beat, section, type. The playhead jumps to it." height={900}>
      <TrackManagerPage initialTab="overview" scenario="cue" />
    </Frame>
    <Frame caption="Overview · Editing Details" note="Track details (moved from Media Manager) are edited in a popover from Edit Details, not in a side form." height={900}>
      <TrackManagerPage initialTab="overview" scenario="edit" />
    </Frame>
    <Frame caption="Track Map" note="Audio Intelligence for the track: sections, beat grid and waveform, a section list, and a Section inspector. React's Track Map editor stays as it is." height={900}>
      <TrackManagerPage initialTab="trackMap" scenario="view" />
    </Frame>
    <Frame caption="Lyrics" note="Today's Lyric Manager editor inside the track: live preview, Track Timeline and Cue list, with a version switcher and Extract / Import / New Blank." height={980}>
      <TrackManagerPage initialTab="lyrics" scenario="view" />
    </Frame>
    <figure className="ll-tmg-figure ll-tmg-figure--steps">
      <figcaption><span className="ll-tmg-caption">Lyrics · AI Extract</span><span className="ll-tmg-note">From no lyrics to a new version. AI Extract opens in the right rail; the first extraction becomes active only if the track has none.</span></figcaption>
      <RailTabs tabs={EXTRACT_STEPS} activeTab={extractStep} onChange={setExtractStep} ariaLabel="AI Extract step" className="ll-tmg-steps" variant="underline" />
    </figure>
    <Frame key={extractStep} caption={EXTRACT_STEPS.find(step => step.id === extractStep)!.label} note="" height={980}>
      <TrackManagerPage initialTab="lyrics" scenario={extractStep} />
    </Frame>
    <Frame caption="Narrow Window" note="Lyric Manager's laptop mode (900–1259px): Tracks becomes a slide-over drawer from the ☰ Tracks bar; the Inspector stays docked. Below 900px the Inspector becomes a drawer too." width={960} height={820}>
      <TrackManagerPage initialTab="overview" scenario="view" narrow />
    </Frame>
    <Frame caption="Entry Point" note="The sidebar item is renamed Track Manager (icon to be decided)." width={290} height={230}>
      <EntryPoints />
    </Frame>
  </div>
}
