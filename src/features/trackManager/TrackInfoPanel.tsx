import type { ReactNode } from 'react'
import { InfoRow } from '../../components/vyzualz/react/controls/InfoRow'
import { Collapsible, NumberInputRow, SelectRow, TextInputRow } from '../../components/vyzualz/react/ReactControlRows'
import { MUSICAL_KEYS } from '../../lib/mediaRoles'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'
import type { TrackDetailsDraft, TrackDetailsField } from './trackDetails'

export interface TrackInfoField {
  label: string
  value: unknown
  /** Spans both columns, like Scene Info's Name and Description. */
  wide?: boolean
  /** Which saved detail this row edits when the panel is editable; absent rows are always read-only. */
  edit?: TrackDetailsField
}

interface Props {
  track: LyricManagerTrack | null
  fields: readonly TrackInfoField[]
  /** The draft the editable rows show and change. Omitted for Rekordbox-only tracks, which have no saved record to edit. */
  details?: { draft: TrackDetailsDraft; onChange: (field: TrackDetailsField, value: string) => void }
  notice?: ReactNode
}

function EditableRow({ field, details }: { field: TrackDetailsField; details: NonNullable<Props['details']> }) {
  const { draft, onChange } = details
  switch (field) {
    case 'title':
      return <TextInputRow id="tmv-info-title" label="Title" value={draft.title} maxLength={160} onChange={value => onChange('title', value)} />
    case 'artist':
      return <TextInputRow id="tmv-info-artist" label="Artist" value={draft.artist} maxLength={160} placeholder="Unknown artist" onChange={value => onChange('artist', value)} />
    case 'genre':
      return <TextInputRow id="tmv-info-genre" label="Genre" value={draft.genre} maxLength={120} placeholder="e.g. Electronic" onChange={value => onChange('genre', value)} />
    case 'bpm':
      return <NumberInputRow id="tmv-info-bpm" label="BPM" value={draft.bpm === '' ? '' : Number(draft.bpm)} min={1} max={999} step={0.1} placeholder="e.g. 128"
        onChange={value => onChange('bpm', String(value))} onEmpty={() => onChange('bpm', '')} />
    case 'musicalKey': {
      const custom = draft.musicalKey && !MUSICAL_KEYS.includes(draft.musicalKey) ? [{ value: draft.musicalKey, label: draft.musicalKey }] : []
      return <SelectRow id="tmv-info-key" label="Key" value={draft.musicalKey}
        options={[{ value: '', label: 'Unknown' }, ...custom, ...MUSICAL_KEYS.map(key => ({ value: key, label: key }))]} onChange={value => onChange('musicalKey', value)} />
    }
  }
}

/**
 * The Info tab of Track Manager's Inspector, laid out like the Scene Manager's: one "Track Info" group of label-above-value
 * fields in a two-column grid. An uploaded track's details are edited right in their fields, as in the Media Manager's track
 * editor, and saved with the header's Save.
 */
export function TrackInfoPanel({ track, fields, details, notice }: Props) {
  if (!track) return null
  return (
    <div className="rv-workspace-panel pmv-info-panel" aria-label={`${track.title} track information`}>
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          <div className="rv-ctrl-group">
            <Collapsible label="Track Info">
              <div className="pmv-info-grid">
                {fields.map(field => field.edit && details
                  ? <div key={field.label} className={field.wide ? 'pmv-info-wide' : undefined}><EditableRow field={field.edit} details={details} /></div>
                  : <InfoRow key={field.label} label={field.label} value={field.value} wide={field.wide} />)}
              </div>
              {notice}
            </Collapsible>
          </div>
        </div>
      </div>
    </div>
  )
}
