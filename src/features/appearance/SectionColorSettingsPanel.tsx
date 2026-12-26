import { useEffect, useState } from 'react'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { DreamVizTextInput } from '../../components/vyzualz/react/controls/DreamVizTextInput'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import { SettingsActionRow } from '../../components/vyzualz/settings/SettingsActionRow'
import { SectionColorPicker } from './SectionColorPicker'
import { DEFAULT_SECTION_TYPES, isSectionNameTaken, newSectionNameId, normalizeSectionName, useSectionColorStore, type NamedSectionColor } from './sectionColors'
import { useSectionColorSync } from './sectionColorSync'

const NEW_NAME_COLOR = '#ff8a3d'

function DefaultSectionRow({ type, name, color: defaultColor }: (typeof DEFAULT_SECTION_TYPES)[number]) {
  const override = useSectionColorStore(state => state.typeColors[type])
  const setTypeColor = useSectionColorStore(state => state.setTypeColor)
  const resetTypeColor = useSectionColorStore(state => state.resetTypeColor)
  return (
    <div className="vsm-section-color-row">
      <DreamVizTextInput aria-label={`${name} section name`} value={name} readOnly />
      <SectionColorPicker
        label={`${name} color`}
        value={override ?? defaultColor}
        defaultColor={defaultColor}
        onChange={color => (color === defaultColor ? resetTypeColor(type) : setTypeColor(type, color))}
      />
    </div>
  )
}

/**
 * The user's own names, listed after STAGELESS's, and the button that adds one. A new row is saved as soon as it has a name
 * that is not already listed.
 */
function OwnSectionRows() {
  const { names, addName, updateName, removeName } = useSectionColorStore()
  const [draft, setDraft] = useState<NamedSectionColor | null>(null)

  // A saved name the user emptied matches nothing: drop it on the way out.
  useEffect(() => () => {
    const { names: saved, removeName: remove } = useSectionColorStore.getState()
    saved.filter(entry => !normalizeSectionName(entry.name)).forEach(entry => remove(entry.id))
  }, [])

  const rows = draft ? [...names, draft] : names
  const duplicate = rows.some(entry => normalizeSectionName(entry.name) !== '' && isSectionNameTaken(entry.name, names, entry.id))

  const change = (entry: NamedSectionColor, patch: Partial<NamedSectionColor>) => {
    if (entry !== draft) { updateName(entry.id, patch); return }
    const next = { ...draft, ...patch }
    setDraft(addName(next.name, next.color, next.id) ? null : next)
  }

  return (
    <>
      {rows.map(entry => (
        <div key={entry.id} className="vsm-section-color-row">
          <DreamVizTextInput
            aria-label="Section name"
            placeholder="Section name"
            value={entry.name}
            maxLength={32}
            autoFocus={entry === draft}
            onChange={event => change(entry, { name: event.target.value })}
          />
          <SectionColorPicker label={`${entry.name || 'New section'} color`} value={entry.color} onChange={color => change(entry, { color })} />
          <IconChipButton
            className="dv-icon-chip--icon-only"
            icon={<AppIcon kind="delete" size={16} />}
            onClick={() => (entry === draft ? setDraft(null) : removeName(entry.id))}
            title={`Remove ${entry.name || 'new section name'}`}
            aria-label={`Remove ${entry.name || 'new section name'}`}
          />
        </div>
      ))}
      {/* The next cell of the list, so a new row appears where the button was. */}
      <div className="vsm-section-color-add">
        <IconChipButton onClick={() => setDraft({ id: newSectionNameId(), name: '', color: NEW_NAME_COLOR })} disabled={draft !== null}>
          Add section name
        </IconChipButton>
      </div>
      <span className="rv-ctrl-description vsm-section-colors-note" role="status" aria-live="polite">
        {duplicate
          ? 'That name is already listed.'
          : 'A section with one of these names takes its color, with or without a number ("Vocal" also colors "Vocal 2").'}
      </span>
    </>
  )
}

function SyncStatus() {
  const { currentUserId, syncing, error, sync } = useSectionColorSync()
  return (
    <div className="vsm-section-colors-status">
      {error
        ? <SettingsActionRow label="Retry Cloud Sync" icon={<AppIcon kind="sync" size={16} />} onClick={() => void sync()} description="Saved on this device. Cloud sync needs attention." descriptionRole="status" />
        : <span className="rv-ctrl-description" role="status" aria-live="polite">
          {!currentUserId ? 'Saved on this device.' : syncing ? 'Saved on this device. Syncing to your account…' : 'Saved on this device and synced to your account.'}
        </span>}
    </div>
  )
}

/** The content of Appearance → Track Section Colors (a standard parent group supplies the heading and two-column body). */
export function SectionColorSettingsPanel() {
  return (
    <>
      {DEFAULT_SECTION_TYPES.map(entry => <DefaultSectionRow key={entry.type} {...entry} />)}
      <OwnSectionRows />
      <SyncStatus />
    </>
  )
}
