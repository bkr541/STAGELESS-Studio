import { useId, useState } from 'react'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { Collapsible } from '../../components/vyzualz/react/ReactControlRows'
import { DreamVizTextInput } from '../../components/vyzualz/react/controls/DreamVizTextInput'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import { SettingsActionRow } from '../../components/vyzualz/settings/SettingsActionRow'
import { DEFAULT_SECTION_TYPES, isSectionNameTaken, normalizeSectionName, useSectionColorStore } from './sectionColors'
import { useSectionColorSync } from './sectionColorSync'

/** A colour swatch with its hex value, as React's ColorRow draws them. */
function Swatch({ id, label, color, onChange }: { id?: string; label: string; color: string; onChange: (color: string) => void }) {
  return (
    <>
      <input id={id} type="color" className="rv-ctrl-color-input" aria-label={label} value={color} onChange={event => onChange(event.target.value)} />
      <output className="rv-ctrl-color-value">{color.toUpperCase()}</output>
    </>
  )
}

function DefaultSectionRow({ type, name, color: defaultColor }: (typeof DEFAULT_SECTION_TYPES)[number]) {
  const id = useId()
  const override = useSectionColorStore(state => state.typeColors[type])
  const setTypeColor = useSectionColorStore(state => state.setTypeColor)
  const resetTypeColor = useSectionColorStore(state => state.resetTypeColor)
  return (
    <div className="rv-ctrl-row">
      <span className="rv-ctrl-label-cluster"><label className="rv-ctrl-label" htmlFor={id}>{name}</label></span>
      <div className="vsm-section-color-line">
        <Swatch id={id} label={`${name} color`} color={override ?? defaultColor} onChange={color => setTypeColor(type, color)} />
        <IconChipButton
          className="dv-icon-chip--icon-only"
          icon={<AppIcon kind="undo" size={16} />}
          onClick={() => resetTypeColor(type)}
          disabled={!override}
          title={`Reset ${name} to its default color`}
          aria-label={`Reset ${name} to its default color`}
        />
      </div>
      <span className="rv-ctrl-description">Default {defaultColor.toUpperCase()}</span>
    </div>
  )
}

function OwnSectionNames() {
  const { names, addName, updateName, removeName } = useSectionColorStore()
  const [draftName, setDraftName] = useState('')
  const [draftColor, setDraftColor] = useState('#ff8a3d')
  const draftTaken = normalizeSectionName(draftName) !== '' && isSectionNameTaken(draftName, names)
  const canAdd = normalizeSectionName(draftName) !== '' && !draftTaken

  const add = () => { if (addName(draftName, draftColor)) setDraftName('') }

  return (
    <div className="vsm-section-names">
      {names.map(entry => (
        <div key={entry.id} className="vsm-section-color-line">
          <DreamVizTextInput
            aria-label="Section name"
            value={entry.name}
            maxLength={32}
            onChange={event => updateName(entry.id, { name: event.target.value })}
          />
          <Swatch label={`${entry.name} color`} color={entry.color} onChange={color => updateName(entry.id, { color })} />
          <IconChipButton
            className="dv-icon-chip--icon-only"
            icon={<AppIcon kind="delete" size={16} />}
            onClick={() => removeName(entry.id)}
            title={`Remove ${entry.name}`}
            aria-label={`Remove ${entry.name}`}
          />
        </div>
      ))}
      <div className="vsm-section-color-line">
        <DreamVizTextInput
          aria-label="New section name"
          placeholder="Section name, e.g. Vocal"
          value={draftName}
          maxLength={32}
          onChange={event => setDraftName(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') add() }}
        />
        <Swatch label="New section name color" color={draftColor} onChange={setDraftColor} />
        <IconChipButton onClick={add} disabled={!canAdd}>Add section name</IconChipButton>
      </div>
      <span className="rv-ctrl-description" role="status" aria-live="polite">
        {draftTaken
          ? 'That name is already listed.'
          : 'A section with one of these names takes its color, with or without a number ("Vocal" also colors "Vocal 2").'}
      </span>
    </div>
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

/** The content of Appearance → Track Section Colors (a standard parent group supplies the heading). */
export function SectionColorSettingsPanel() {
  return (
    <>
      <Collapsible label="Default Sections" bodyClassName="vsm-settings-columns">
        {DEFAULT_SECTION_TYPES.map(entry => <DefaultSectionRow key={entry.type} {...entry} />)}
      </Collapsible>
      <Collapsible label="Your Section Names">
        <OwnSectionNames />
      </Collapsible>
      <SyncStatus />
    </>
  )
}
