import { useState } from 'react'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { Collapsible } from '../../components/vyzualz/react/ReactControlRows'
import { SECTION_COLORS } from '../../components/vyzualz/react/ReactTrackMapStrip'
import type { ReactTrackSection } from '../../components/vyzualz/react/ReactTypes'
import { LyricTrackTimelineWindow } from '../lyrics/components/LyricTrackTimelineWindow'
import type { BeatMarkerMI } from '../musicIntelligence/types'
import { formatTrackDuration } from './TrackOverviewWorkstation'

function sectionSource(section: ReactTrackSection): string {
  if (section.provenance?.analysisSource === 'rekordbox') return 'Rekordbox'
  if (section.source === 'user-created') return 'Added by you'
  if (section.source === 'user-edited-auto') return 'Edited'
  return 'Detected'
}

/**
 * Track Manager's Track Map tab: the track's Audio Intelligence (sections, beat grid, waveform) on the Track Timeline, and
 * its sections as a list. Selecting a section moves the timeline there. Section editing stays in React's Track Map editor.
 */
export function TrackMapPanel({ durationMs, currentTimeMs, getCurrentTimeMs, sections, beatGrid, peaks, peaksLoading, zoom, onZoomChange, laneIconsExpanded, onSeek }: {
  durationMs: number
  currentTimeMs: number | null
  getCurrentTimeMs?: () => number | null
  sections: ReactTrackSection[]
  beatGrid: BeatMarkerMI[]
  peaks: number[] | null
  peaksLoading: boolean
  zoom: number
  onZoomChange(zoom: number): void
  laneIconsExpanded: boolean
  onSeek(timeMs: number): void
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusMs, setFocusMs] = useState(0)
  const loaded = currentTimeMs !== null
  const moveTo = (timeMs: number) => { if (loaded) onSeek(timeMs); else setFocusMs(timeMs) }
  return <div className="tmv-trackmap">
    <LyricTrackTimelineWindow
      laneIconsExpanded={laneIconsExpanded}
      durationMs={durationMs}
      currentTimeMs={loaded ? currentTimeMs : focusMs}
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
    />
    <Collapsible label="Sections" icon={<AppIcon kind="timeline" size={15} color="currentColor" />}>
      {sections.length === 0
        ? <p className="tmv-empty-note">No sections yet. Load the track to the deck to analyse it, or import its Rekordbox USB for Rekordbox phrases.</p>
        : <div className="tmv-section-list" role="listbox" aria-label="Sections">
            {sections.map(section => (
              <button key={section.id} type="button" role="option" aria-selected={section.id === selectedId}
                className={`tmv-section-row${section.id === selectedId ? ' is-selected' : ''}`}
                onClick={() => { setSelectedId(section.id); moveTo(Math.round(section.startSec * 1000)) }}>
                <span className="tmv-swatch" style={{ background: SECTION_COLORS[section.type] ?? '#6a7a8a' }} />
                <span className="tmv-section-name">{section.label}</span>
                <span className="tmv-section-time">{formatTrackDuration(section.startSec)} – {formatTrackDuration(section.endSec)}</span>
                <span className="tmv-section-source">{sectionSource(section)}</span>
              </button>
            ))}
          </div>}
    </Collapsible>
  </div>
}
