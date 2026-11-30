import { useState, type ReactNode } from 'react'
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
import { TM_SECTIONS } from './layoutLabTrackMapFixture'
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
type Scenario = 'view' | 'edit' | 'extract-empty' | 'extract-setup' | 'extract-running' | 'extract-done'

const PAGE_TABS = [
  { id: 'overview' as const, label: 'Overview' },
  { id: 'trackMap' as const, label: 'Track Map' },
  { id: 'lyrics' as const, label: 'Lyrics' },
]

const FRAME_CSS = [
  baseStyles, appearanceStyles, typographyStyles, vyzualzStyles, reactViewStyles, lyricManagerStyles, mediaManagerStyles, groupSpacingStyles,
  tabRowStyles, canonicalStyles, dualRailStyles, headerGroupStyles, railHeaderStyles, headerReadoutStyles, librarySearchStyles, libraryToggleStyles,
  dropdownStyles, iconStyles, sidebarStyles, studyStyles,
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

// ── Overview ──────────────────────────────────────────────────────────────────────────────────────

function OverviewTab({ onTab }: { onTab(tab: PageTab): void }) {
  return <div className="tmg-overview">
    <Collapsible label="Audio Intelligence" icon={<AppIcon kind="energy" size={15} color="currentColor" />}>
      <DetailRow label="Status" value="Detected" />
      <DetailRow label="BPM" value={`${TMG_ANALYSIS.bpm} · ${Math.round(TMG_ANALYSIS.bpmConfidence * 100)}% confidence`} />
      <DetailRow label="Time Signature" value={TMG_ANALYSIS.timeSignature} />
      <DetailRow label="Beat Grid" value={`${TMG_ANALYSIS.beatGridSource} · ${Math.round(TMG_ANALYSIS.barGridConfidence * 100)}%`} />
      <DetailRow label="Sections" value={TMG_ANALYSIS.sections} />
      <DetailRow label="Phrases" value={TMG_ANALYSIS.phrases} />
      <DetailRow label="Analysed" value={`${TMG_ANALYSIS.analysedAt} · ${TMG_ANALYSIS.version}`} />
      <Actions>
        <IconChipButton tone="primary" onClick={() => onTab('trackMap')}>Open Track Map</IconChipButton>
        <IconChipButton>Re-analyze Track</IconChipButton>
      </Actions>
    </Collapsible>
    <Collapsible label="Lyrics" icon={<AppIcon kind="lyrics" size={15} color="currentColor" />}>
      <DetailRow label="Active Version" value={TMG_LYRICS.active?.title ?? 'None'} />
      <DetailRow label="Versions" value={TMG_LYRICS.versions} />
      <DetailRow label="Cues" value={TMG_LYRICS.active?.cueCount ?? 0} />
      <DetailRow label="Review" value={`${TMG_LYRICS.review.unreviewed} unreviewed · ${TMG_LYRICS.review.lowConfidence} low confidence`} />
      <Actions>
        <IconChipButton tone="primary" onClick={() => onTab('lyrics')}>Open Lyrics</IconChipButton>
        <IconChipButton>Extract Lyrics</IconChipButton>
        <IconChipButton>Import Lyrics</IconChipButton>
      </Actions>
    </Collapsible>
    <Collapsible label="Rekordbox" icon={<AppIcon kind="rekordbox" size={15} color="currentColor" />}>
      <DetailRow label="Source" value={TMG_REKORDBOX.source} />
      <DetailRow label="Album" value={TMG_REKORDBOX.album} />
      <DetailRow label="Label" value={TMG_REKORDBOX.label} />
      <DetailRow label="Rating" value={'★'.repeat(TMG_REKORDBOX.rating) + '☆'.repeat(5 - TMG_REKORDBOX.rating)} />
      <DetailRow label="Color" value={TMG_REKORDBOX.color} />
      <DetailRow label="Comments" value={TMG_REKORDBOX.comments} />
      <Collapsible label="Hot Cues" icon={false}>
        {TMG_REKORDBOX.hotCues.map(cue => <DetailRow key={cue.slot} label={`${cue.slot} · ${cue.name}`}
          value={<span className="tmg-cue-value"><span className="tmg-swatch" style={{ background: cue.color }} />{cue.time}</span>} />)}
      </Collapsible>
      <DetailRow label="Memory Cues" value={TMG_REKORDBOX.memoryCues} />
      <DetailRow label="Loops" value={TMG_REKORDBOX.loops} />
      <DetailRow label="Phrases" value={TMG_REKORDBOX.phrases} />
      <DetailRow label="Beat Grid" value={TMG_REKORDBOX.beatGrid} />
    </Collapsible>
    <Collapsible label="Stems" icon={<AppIcon kind="layers" size={15} color="currentColor" />}>
      {TMG_STEMS.map(stem => <DetailRow key={stem.id} label={STEM_LABELS[stem.kind]}
        value={<span className="tmg-stem-value">{stem.title} · {formatDuration(stem.durationSec)}{stem.usedForLyrics && <span className="tmg-note"> · Lyric source</span>}</span>} />)}
      <Actions>
        <IconChipButton tone="primary">Add Stem</IconChipButton>
      </Actions>
    </Collapsible>
    <Collapsible label="Used In" icon={<AppIcon kind="navShow" size={15} color="currentColor" />}>
      {TMG_SHOWS.map(show => <DetailRow key={show.id} label={show.name} value={show.engines} />)}
    </Collapsible>
  </div>
}

function DetailsInspector({ editing }: { editing: boolean }) {
  const [title, setTitle] = useState(editing ? 'Neon Cathedral (Club Edit)' : selectedTrack.title)
  const [artist, setArtist] = useState(selectedTrack.artist ?? '')
  const [genre, setGenre] = useState(selectedTrack.genre ?? '')
  const [bpm, setBpm] = useState<number | ''>(selectedTrack.bpm ?? '')
  const [key, setKey] = useState(selectedTrack.musicalKey ?? '')
  return <div className="lmv-workspace-shell">
    <RailWindowHeader side="right" icon={<AppIcon kind="edit" size={15} color="currentColor" aria-hidden="true" />} label="Track Details" />
    <div className="tmg-rail-body">
      <Collapsible label="Details" icon={false}>
        <TextInputRow id="tmg-title" label="Title" value={title} onChange={setTitle} maxLength={200} />
        <TextInputRow id="tmg-artist" label="Artist" value={artist} onChange={setArtist} maxLength={200} />
        <TextInputRow id="tmg-genre" label="Genre" value={genre} onChange={setGenre} maxLength={100} />
        <NumberInputRow id="tmg-bpm" label="BPM" value={bpm} min={40} max={260} step={0.01} onChange={value => setBpm(value)} onEmpty={() => setBpm('')}
          description="Detected 129 by Audio Intelligence; Rekordbox reports 129." />
        <TextInputRow id="tmg-key" label="Key" value={key} onChange={setKey} maxLength={8} />
      </Collapsible>
      <Collapsible label="File" icon={false} defaultOpen={false}>
        <DetailRow label="File" value={selectedTrack.fileName} />
        <DetailRow label="Duration" value={formatDuration(selectedTrack.durationSec ?? 0)} />
        <DetailRow label="Format" value="WAV · 48 kHz · Stereo" />
        <DetailRow label="Added" value="Nov 21, 2026" />
      </Collapsible>
      <Actions>
        <IconChipButton tone="primary" disabled={!editing}>Save</IconChipButton>
        <IconChipButton disabled={!editing}>Revert</IconChipButton>
      </Actions>
    </div>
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
    ? <><HeaderIconKey label="Add Tracks" icon={<HeaderActionIcon action="create" />} onClick={noop} />
        <HeaderIconKey label="Save Track Details" icon={<HeaderActionIcon action="save" />} onClick={noop} disabled={scenario !== 'edit'} /></>
    : tab === 'trackMap'
      ? <><HeaderIconKey label="Undo" icon={<HeaderActionIcon action="undo" />} onClick={noop} />
          <HeaderIconKey label="Redo" icon={<HeaderActionIcon action="redo" />} onClick={noop} disabled />
          <HeaderIconKey label="Save Track Map" icon={<HeaderActionIcon action="save" />} onClick={noop} /></>
      : <><HeaderIconKey label="Show Lyrics in the Visualizer" icon={<HeaderActionIcon action="lyrics" />} onClick={noop} pressed />
          <HeaderIconKey label="Save Lyric Version" icon={<HeaderActionIcon action="save" />} onClick={noop} />
          <HeaderIconKey label="Save and Make Active" icon={<HeaderActionIcon action="saveActive" />} onClick={noop} />
          <HeaderIconKey label="Undo" icon={<HeaderActionIcon action="undo" />} onClick={noop} />
          <HeaderIconKey label="Redo" icon={<HeaderActionIcon action="redo" />} onClick={noop} disabled /></>
  const rightRail = tab === 'overview' ? <DetailsInspector editing={scenario === 'edit'} />
    : tab === 'trackMap' ? <SectionInspector sectionId={section} />
      : extractStep ? <AiExtractPanel step={extractStep} /> : <LyricsInspector />
  // Lyric Manager's own responsive modes (lyricLayoutMode.ts): the 1342px frames resolve to 'standard'; the 960px frame to 'laptop',
  // where the Tracks rail becomes a slide-over drawer opened from the drawer bar and the Inspector stays docked.
  const [drawerOpen, setDrawerOpen] = useState(false)
  return <div className="lmv-root tmg-root" data-layout={narrow ? 'laptop' : 'standard'}>
    <header className="lmv-header">
      <HeaderControlGroup label="Track Manager controls" className="lmv-header-controls">{headerKeys}</HeaderControlGroup>
    </header>
    <div className="lmv-body">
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
          {tab === 'overview' && <OverviewTab onTab={setTab} />}
          {tab === 'trackMap' && <TrackMapTab selectedSection={section} onSelectSection={setSection} />}
          {tab === 'lyrics' && <LyricsTab scenario={scenario} />}
        </div>
      </main>
      <WorkspaceRail side="right" label="Inspector" collapsed={false} onToggleCollapsed={noop} className="lmv-right-rail">{rightRail}</WorkspaceRail>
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
    <Frame caption="Overview" note="Track Library with status lines · track header and transport · Overview groups · Track Details inspector." height={900}>
      <TrackManagerPage initialTab="overview" scenario="view" />
    </Frame>
    <Frame caption="Overview · Editing Details" note="Track details are edited here (moved from Media Manager). Save and Revert enable once something changes." height={900}>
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
