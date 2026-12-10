import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { Badge } from '../../components/vyzualz/react/controls/Badge'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import type { SavedAudioMetadataPatch } from '../../stores/audioStore'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'
import { DetailsPopover, FACT_TONES } from './TrackOverviewWorkstation'

interface Props {
  track: LyricManagerTrack | null
  /** Read-only facts shown as chips: tempo, key, length, cues, sections, source. */
  facts: readonly { label: string; tone?: 'accent' | 'neutral' | 'source' }[]
  /** Uploaded tracks only; Rekordbox-only tracks have no editable record here. */
  onSaveDetails?: (patch: SavedAudioMetadataPatch) => Promise<boolean>
  notice?: ReactNode
}

/**
 * The Info tab of Track Manager's Inspector: the selected track's facts as read-only chips, with its details editable in an
 * anchored popover for uploaded tracks. These moved here from the Overview so the center holds only the timeline.
 */
export function TrackInfoPanel({ track, facts, onSaveDetails, notice }: Props) {
  const [editing, setEditing] = useState(false)
  const trackId = track?.dbId ?? null
  useEffect(() => { setEditing(false) }, [trackId])
  const editRef = useRef<HTMLButtonElement>(null)

  if (!track) return <div className="lmv-inspector-empty">Select a track to see its facts.</div>

  return <div className="tmv-info-panel">
    <div className="tmv-facts" aria-label="Track facts">
      {facts.map(fact => <Badge key={fact.label} label={fact.label} tone={FACT_TONES[fact.tone ?? 'neutral']} />)}
    </div>
    {onSaveDetails && (
      <div className="tmv-info-actions">
        <IconChipButton ref={editRef} onClick={() => setEditing(open => !open)} aria-expanded={editing} icon={<AppIcon kind="edit" size={12} />}>Edit Details</IconChipButton>
      </div>
    )}
    {notice}
    {editing && onSaveDetails && <DetailsPopover track={track} anchorRef={editRef as RefObject<HTMLElement>} onSave={onSaveDetails} onClose={() => setEditing(false)} />}
  </div>
}
