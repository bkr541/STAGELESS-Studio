import { AppIcon } from '../../shared/icons/AppIcon'

/** What the Track Map shows before a track is loaded. */
export function TrackMapEmptyState() {
  return (
    <div className="rv-track-map-empty">
      <AppIcon kind="waveform" size={22} aria-hidden="true" />
      <strong>No track loaded</strong>
      <p>Load a track to see its beat grid, sections and cues.</p>
    </div>
  )
}
