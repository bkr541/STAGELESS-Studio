import { AppIcon } from './AppIcon'

/** The small mark in front of a track's title (music) or artist (user). Decorative: the text itself names the value. */
export function TrackFieldIcon({ kind }: { kind: 'music' | 'user' }) {
  return (
    <span className="vz-track-field-icon" aria-hidden="true">
      <AppIcon kind={kind} size={11} color="currentColor" />
    </span>
  )
}
