import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import { InfoRow } from '../../components/vyzualz/react/controls/InfoRow'
import { Collapsible } from '../../components/vyzualz/react/ReactControlRows'
import type { SavedAudioMetadataPatch } from '../../stores/audioStore'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'
import { DetailsPopover } from './TrackOverviewWorkstation'

export interface TrackInfoField {
  label: string
  value: unknown
  /** Spans both columns, like Scene Info's Name and Description. */
  wide?: boolean
}

interface Props {
  track: LyricManagerTrack | null
  fields: readonly TrackInfoField[]
  /** Uploaded tracks only; Rekordbox-only tracks have no editable record here. */
  onSaveDetails?: (patch: SavedAudioMetadataPatch) => Promise<boolean>
  notice?: ReactNode
}

/**
 * The Info tab of Track Manager's Inspector, laid out like the Scene Manager's: one "Track Info" group of read-only
 * label-above-value fields in a two-column grid. An uploaded track's details are edited in an anchored popover.
 */
export function TrackInfoPanel({ track, fields, onSaveDetails, notice }: Props) {
  const [editing, setEditing] = useState(false)
  const trackId = track?.dbId ?? null
  useEffect(() => { setEditing(false) }, [trackId])
  const editRef = useRef<HTMLButtonElement>(null)

  if (!track) return null

  return (
    <div className="rv-workspace-panel pmv-info-panel" aria-label={`${track.title} track information`}>
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          <div className="rv-ctrl-group">
            <Collapsible label="Track Info">
              <div className="pmv-info-grid">
                {fields.map(field => <InfoRow key={field.label} label={field.label} value={field.value} wide={field.wide} />)}
              </div>
              {onSaveDetails && (
                <div className="rv-ctrl-action-row">
                  <IconChipButton ref={editRef} onClick={() => setEditing(open => !open)} aria-expanded={editing} icon={<AppIcon kind="edit" size={12} />}>Edit Details</IconChipButton>
                </div>
              )}
              {notice}
            </Collapsible>
          </div>
        </div>
      </div>
      {editing && onSaveDetails && <DetailsPopover track={track} anchorRef={editRef as RefObject<HTMLElement>} onSave={onSaveDetails} onClose={() => setEditing(false)} />}
    </div>
  )
}
