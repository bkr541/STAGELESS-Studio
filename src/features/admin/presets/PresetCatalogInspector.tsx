import { useState } from 'react'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { DreamVizTextInput } from '../../../components/vyzualz/react/controls/DreamVizTextInput'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { TagPill } from '../../../components/vyzualz/react/controls/TagPill'
import { Collapsible, SelectRow, TextAreaRow, TextInputRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import { parseTags, STATUS_DESCRIPTIONS, STATUS_LABELS, STATUS_ORDER, sortTraits, type AdminPreset, type CatalogPack, type EditProblems, type PresetEdit, type PresetTrait, type PublicationStatus } from './presetAdmin'
import type { ShownPreset } from './PresetCatalogCards'
import { PresetInAppCards } from './PresetCatalogSummary'
import { activationLabel, presetVersionInfo } from './presetTechnical'

const NOOP = () => undefined
/** The status dropdown's options: each status with the sentence that says what it means. The empty status (nothing recorded) is `unset`. */
const STATUS_OPTIONS = STATUS_ORDER.map(value => ({ value: value || 'unset', label: STATUS_LABELS[value || 'unset'], description: STATUS_DESCRIPTIONS[value || 'unset'] }))

/** The scene drawer's tabs, each showing some of the groups below. */
export type SceneTab = 'overview' | 'metadata' | 'publishing' | 'technical'
export const SCENE_TABS: readonly { id: SceneTab; label: string }[] = [{ id: 'overview', label: 'Overview' }, { id: 'metadata', label: 'Metadata' }, { id: 'publishing', label: 'Publishing' }, { id: 'technical', label: 'Technical' }]
/** The tab that shows each field a save can be refused for. */
export const SCENE_PROBLEM_TAB: Readonly<Record<keyof EditProblems, SceneTab>> = { name: 'overview', tags: 'metadata', order: 'metadata', storeTitle: 'metadata', disabledReason: 'publishing' }

interface Props {
  tab: SceneTab
  preset: AdminPreset
  /** The preset as users will see it with the unsaved edit applied (the In the App section). */
  shown: ShownPreset
  edit: PresetEdit
  problems: EditProblems
  busy: boolean
  packs: readonly CatalogPack[]
  /** The master list of traits. */
  traits: readonly PresetTrait[]
  onPatch: (patch: Partial<PresetEdit>) => void
  onAddToPack: (packId: string) => void
  onRemoveFromPack: (packId: string) => void
  onAddTrait: (traitId: string) => void
  onRemoveTrait: (traitId: string) => void
}

/** Tags as chips: type one and press Enter or a comma to add it, click a chip's × to remove it. */
export function TagEditor({ tagsText, onChange, error, label = 'Tags', inputLabel = 'Add a tag' }: { tagsText: string; onChange: (text: string) => void; error?: string; label?: string; inputLabel?: string }) {
  const [draft, setDraft] = useState('')
  const tags = parseTags(tagsText)
  const add = (raw: string) => {
    const next = parseTags(raw)
    if (next.length === 0) return
    onChange([...new Set([...tags, ...next])].join(', '))
    setDraft('')
  }
  return (
    <div className="adm-tags">
      <span className="rv-ctrl-label">{label}</span>
      {tags.length > 0 && (
        <ul className="adm-chips" aria-label={label}>
          {tags.map(tag => (
            <li key={tag}><TagPill label={tag} removeLabel="Remove tag" onRemove={() => onChange(tags.filter(entry => entry !== tag).join(', '))} /></li>
          ))}
        </ul>
      )}
      <DreamVizTextInput
        aria-label={inputLabel} placeholder="Type a tag and press Enter" value={draft} maxLength={40}
        onChange={event => { const value = event.target.value; if (value.includes(',')) add(value); else setDraft(value) }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(draft) } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) onChange(tags.slice(0, -1).join(', ')) }}
        onBlur={() => add(draft)}
      />
      {error && <p className="adm-field-error" role="alert">{error}</p>}
    </div>
  )
}

/**
 * The editing half of the scene drawer: one preset's details, by tab. Everything here edits an unsaved draft (so the admin can move to another preset and come
 * back); Save writes it, Publish sets the status to Published and writes the draft in one step.
 */
export function PresetCatalogInspector({ tab, preset, shown, edit, problems, busy, packs, traits, onPatch, onAddToPack, onRemoveFromPack, onAddTrait, onRemoveTrait }: Props) {
  const [addPack, setAddPack] = useState('')
  const [addTrait, setAddTrait] = useState('')
  const record = preset.record
  const version = presetVersionInfo(record)
  const memberOf = packs.filter(pack => preset.packIds.includes(pack.id))
  const available = packs.filter(pack => !preset.packIds.includes(pack.id))
  const orderedTraits = sortTraits(traits)
  const hasTraits = orderedTraits.filter(trait => preset.traitIds.includes(trait.id))
  const availableTraits = orderedTraits.filter(trait => !preset.traitIds.includes(trait.id))

  return (
    <div className="adm-inspector-body" data-selected-preset={record.sourceId}>
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          {tab === 'overview' && <>
          <Collapsible label="Scene Info" icon={<AppIcon kind="info" size={12} />}>
            <TextInputRow label="Name" value={edit.name} onChange={value => onPatch({ name: value })} maxLength={160} />
            {problems.name && <p className="adm-field-error" role="alert">{problems.name}</p>}
            <TextAreaRow label="Description" value={edit.description} onChange={value => onPatch({ description: value })} rows={4} spellCheck />
            <SelectRow label="Status" value={edit.status || 'unset'} onChange={value => onPatch({ status: value === 'unset' ? '' : value as PublicationStatus })} options={STATUS_OPTIONS} showOptionDescriptions disabled={busy} />
          </Collapsible>
          <Collapsible label="Traits" icon={<AppIcon kind="tag" size={12} />}>
            {hasTraits.length === 0 && <p className="adm-muted">{traits.length === 0 ? 'No traits exist yet. Add some in the Traits tab.' : 'No traits assigned.'}</p>}
            <ul className="adm-chips" aria-label="Traits this scene has">
              {hasTraits.map(trait => (
                <li key={trait.id}><TagPill label={trait.active ? trait.label : `${trait.label} (hidden)`} removeLabel="Remove trait" disabled={busy} onRemove={() => onRemoveTrait(trait.id)} /></li>
              ))}
            </ul>
            {availableTraits.length > 0 && (
              <div className="adm-inline-actions">
                <SelectRow label="Add Trait" value={addTrait} onChange={setAddTrait} placeholder="Choose a trait" showOptionDescriptions
                  options={availableTraits.map(trait => ({ value: trait.id, label: trait.label, description: trait.description ?? undefined }))} />
                <IconChipButton disabled={busy || !addTrait} onClick={() => { onAddTrait(addTrait); setAddTrait('') }}>Add</IconChipButton>
              </div>
            )}
          </Collapsible>
          </>}
          {tab === 'metadata' && <>
          <Collapsible label="Classification" icon={<AppIcon kind="list" size={12} />}>
            <TextInputRow label="Category" value={edit.category} onChange={value => onPatch({ category: value })} maxLength={80} />
            <TextInputRow label="Engine" value={record.engineName} onChange={NOOP} readOnly maxLength={100} />
          </Collapsible>
          <Collapsible label="Tags & Collections" icon={<AppIcon kind="layers" size={12} />}>
            <TagEditor tagsText={edit.tagsText} onChange={text => onPatch({ tagsText: text })} error={problems.tags} />
            <TextInputRow label="Display Order" value={edit.orderText} onChange={value => onPatch({ orderText: value })} maxLength={7} inputMode="numeric" placeholder="Shipped order" description="Lower comes first; blank keeps the shipped order." />
            {problems.order && <p className="adm-field-error" role="alert">{problems.order}</p>}
            <span className="rv-ctrl-label">Packs</span>
            {memberOf.length === 0 && <p className="adm-muted">Not in any pack.</p>}
            <ul className="adm-chips" aria-label="Packs this scene is in">
              {memberOf.map(pack => (
                <li key={pack.id}><TagPill label={pack.name} removeLabel="Remove from" disabled={busy} onRemove={() => onRemoveFromPack(pack.id)} /></li>
              ))}
            </ul>
            {available.length > 0 && (
              <div className="adm-inline-actions">
                <SelectRow label="Add to Pack" value={addPack} onChange={setAddPack} placeholder="Choose a pack" options={available.map(pack => ({ value: pack.id, label: pack.name }))} />
                <IconChipButton disabled={busy || !addPack} onClick={() => { onAddToPack(addPack); setAddPack('') }}>Add</IconChipButton>
              </div>
            )}
          </Collapsible>
          <Collapsible label="Store Listing" icon={<AppIcon kind="image" size={12} />}>
            <TextInputRow label="Store Title" value={edit.storeTitle} onChange={value => onPatch({ storeTitle: value })} maxLength={160} />
            <TextInputRow label="Store Subtitle" value={edit.storeSubtitle} onChange={value => onPatch({ storeSubtitle: value })} maxLength={200} />
            <TextInputRow label="Artwork Reference" value={edit.storeCover} onChange={value => onPatch({ storeCover: value })} maxLength={500} />
            <TextInputRow label="Preview Reference" value={edit.storePreview} onChange={value => onPatch({ storePreview: value })} maxLength={500} />
          </Collapsible>
          </>}
          {tab === 'publishing' && <>
          <Collapsible label="Publishing" icon={<AppIcon kind="upload" size={12} />}>
            <SelectRow label="Status" value={edit.status || 'unset'} onChange={value => onPatch({ status: value === 'unset' ? '' : value as PublicationStatus })} options={STATUS_OPTIONS} showOptionDescriptions disabled={busy} />
            <ToggleRow label="Switched Off" value={edit.disabled} onChange={value => onPatch({ disabled: value })} disabled={busy}
              description="Takes the scene out of every app, including pads, cues and saved work, within minutes of saving, whatever its status." />
            {edit.disabled && (
              <TextInputRow label="Note for Users" value={edit.disabledReason} onChange={value => onPatch({ disabledReason: value })} maxLength={280}
                placeholder="Optional, for example: being fixed for a display issue" description="Shown to anyone who tries to use the scene while it is off." />
            )}
            {problems.disabledReason && <p className="adm-field-error" role="alert">{problems.disabledReason}</p>}
          </Collapsible>
          <Collapsible label="In the App" icon={<AppIcon kind="eye" size={12} />}>
            <PresetInAppCards shown={shown} />
          </Collapsible>
          </>}
          {tab === 'technical' && (
          <Collapsible label="Technical" icon={<AppIcon kind="cpu" size={12} />}>
            <TextInputRow label="Scene ID" value={record.id} onChange={NOOP} readOnly maxLength={400} />
            <TextInputRow label="Source ID" value={record.sourceId} onChange={NOOP} readOnly maxLength={400} />
            <TextInputRow label="Activation Type" value={activationLabel(record)} onChange={NOOP} readOnly maxLength={100} />
            <TextInputRow label="Camera Support" value={record.hasCamera ? 'Yes' : 'No'} onChange={NOOP} readOnly maxLength={10} />
            <TextInputRow label="User Media Integration" value={record.canIntegrateUserMedia ? 'Yes' : 'No'} onChange={NOOP} readOnly maxLength={10} />
            <TextInputRow label="3D Environment" value={record.is3dEnvironment ? 'Yes' : 'No'} onChange={NOOP} readOnly maxLength={10} />
            <TextInputRow label="Version" value={version.version} onChange={NOOP} readOnly maxLength={100} />
            <TextInputRow label="Compatibility" value={version.compatibility} onChange={NOOP} readOnly maxLength={400} />
            <TextInputRow label="Last Changed" value={preset.row?.updated_at ? new Date(preset.row.updated_at).toLocaleString() : 'As shipped'} onChange={NOOP} readOnly maxLength={100} />
          </Collapsible>
          )}
        </div>
      </div>
    </div>
  )
}
