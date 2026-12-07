import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { TagPill } from '../../../components/vyzualz/react/controls/TagPill'
import { Collapsible, SelectRow, TextInputRow } from '../../../components/vyzualz/react/ReactControlRows'
import { TagEditor } from './PresetCatalogInspector'
import {
  STATUS_DESCRIPTIONS, STATUS_LABELS, STATUS_ORDER, describeBulkChange, isBulkChangeEmpty, parseTags, sortTraits,
  type AdminPreset, type BulkChange, type BulkProblems, type BulkSwitch, type CatalogPack, type PresetTrait,
} from './presetAdmin'

const KEEP = 'keep'
const STATUS_OPTIONS = [
  { value: KEEP, label: 'Leave unchanged' },
  ...STATUS_ORDER.map(value => ({ value: value || 'unset', label: STATUS_LABELS[value || 'unset'], description: STATUS_DESCRIPTIONS[value || 'unset'] })),
]
const SWITCH_OPTIONS: { value: BulkSwitch; label: string }[] = [{ value: 'keep', label: 'Leave unchanged' }, { value: 'off', label: 'Switch off' }, { value: 'on', label: 'Switch back on' }]
const SHOWN_NAMES = 4

interface Props {
  /** The checked scenes: what Apply changes. */
  targets: readonly AdminPreset[]
  packs: readonly CatalogPack[]
  traits: readonly PresetTrait[]
  change: BulkChange
  problems: BulkProblems
  busy: boolean
  onChange: (patch: Partial<BulkChange>) => void
}

/** The bulk drawer's footer: what is ready, Apply and Reset. */
export function PresetCatalogBulkActions({ targets, packs, traits, change, problems, busy, onApply, onReset }: Omit<Props, 'onChange'> & { onApply: () => void; onReset: () => void }) {
  const count = describeBulkChange(change, { traits: new Map(traits.map(trait => [trait.id, trait.label])), packs: new Map(packs.map(pack => [pack.id, pack.name])) }).length
  const hasProblem = Object.keys(problems).length > 0
  return (
    <div className="adm-bulk-apply" role="group" aria-label="Apply to the selected scenes">
      <span className="adm-bulk-ready" role="status">{count === 0 ? 'Set a field to change it. Fields left unchanged are not touched.' : `${count} change${count === 1 ? '' : 's'} ready`}</span>
      <IconChipButton labeled icon={<AppIcon kind="rotateLeft" size={16} color="currentColor" aria-hidden="true" />} disabled={busy || isBulkChangeEmpty(change)} onClick={onReset}>Reset changes</IconChipButton>
      <IconChipButton labeled tone="primary" icon={<AppIcon kind="check" size={16} color="currentColor" aria-hidden="true" />} disabled={busy || isBulkChangeEmpty(change) || hasProblem} onClick={onApply}>
        {`Apply to ${targets.length} scene${targets.length === 1 ? '' : 's'}`}
      </IconChipButton>
    </div>
  )
}

/** Chips for the values staged to add or remove, each with an × to take it back out. */
function Staged({ label, ids, names, busy, onRemove }: { label: string; ids: readonly string[]; names: ReadonlyMap<string, string>; busy: boolean; onRemove: (id: string) => void }) {
  if (ids.length === 0) return null
  return (
    <ul className="adm-chips" aria-label={label}>
      {ids.map(id => <li key={id}><TagPill label={names.get(id) ?? id} removeLabel="Take back" disabled={busy} onRemove={() => onRemove(id)} /></li>)}
    </ul>
  )
}

/** A picker that stages the chosen value straight away (there is no separate Add step) and offers only what is not staged yet. */
function StagedPicker({ label, placeholder, options, busy, onPick }: { label: string; placeholder: string; options: { value: string; label: string; description?: string }[]; busy: boolean; onPick: (id: string) => void }) {
  return <SelectRow label={label} value="" onChange={onPick} placeholder={placeholder} options={options} disabled={busy || options.length === 0} showOptionDescriptions />
}

/**
 * The drawer for the checked scenes: the same groups as one scene's, but every field starts on "leave unchanged" and Apply (in the drawer's footer) gives the
 * checked scenes whatever was set. Status, the off switch, category and display order are set to one value; traits, packs and tags are added or removed, so each
 * scene keeps what it already has. Name, description and the store listing stay per scene.
 */
export function PresetCatalogBulkEditor({ targets, packs, traits, change, problems, busy, onChange }: Props) {
  const orderedTraits = sortTraits(traits)
  const traitNames = new Map(orderedTraits.map(trait => [trait.id, trait.label]))
  const packNames = new Map(packs.map(pack => [pack.id, pack.name]))
  const names = targets.slice(0, SHOWN_NAMES).map(preset => preset.name).join(', ')
  const more = targets.length - SHOWN_NAMES
  const without = (ids: readonly string[], ...others: readonly (readonly string[])[]) => (value: { value: string }) => !ids.includes(value.value) && others.every(other => !other.includes(value.value))
  const traitOptions = orderedTraits.map(trait => ({ value: trait.id, label: trait.label, description: trait.description ?? undefined }))
  const packOptions = packs.map(pack => ({ value: pack.id, label: pack.name }))

  return (
    <div className="adm-bulk-editor" data-selected-count={targets.length}>
      <p className="adm-muted adm-bulk-names">{names}{more > 0 ? ` and ${more} more` : ''}</p>
      <div className="adm-inspector-body">
        <div className="rv-inspector">
          <div className="rv-ctrl-group">
            <Collapsible label="Publishing" icon={<AppIcon kind="upload" size={12} />}>
              <SelectRow label="Status" value={change.status} onChange={value => onChange({ status: value as BulkChange['status'] })} options={STATUS_OPTIONS} showOptionDescriptions disabled={busy} />
              <SelectRow label="Switched Off" value={change.switchedOff} onChange={value => onChange({ switchedOff: value as BulkSwitch })} options={SWITCH_OPTIONS} disabled={busy} />
              {change.switchedOff === 'off' && (
                <TextInputRow label="Note for Users" value={change.disabledReason} onChange={value => onChange({ disabledReason: value })} maxLength={280}
                  placeholder="Optional, for example: being fixed for a display issue" description="Shown to anyone who tries to use a scene while it is off. Blank keeps each scene's own note." />
              )}
              {problems.disabledReason && <p className="adm-field-error" role="alert">{problems.disabledReason}</p>}
            </Collapsible>
            <Collapsible label="Scene Info" icon={<AppIcon kind="info" size={12} />}>
              <TextInputRow label="Category" value={change.category} onChange={value => onChange({ category: value })} maxLength={80} placeholder="Leave unchanged" />
              {problems.category && <p className="adm-field-error" role="alert">{problems.category}</p>}
            </Collapsible>
            <Collapsible label="Traits" icon={<AppIcon kind="tag" size={12} />}>
              {traits.length === 0 && <p className="adm-muted">No traits exist yet. Add some in the Traits tab.</p>}
              <StagedPicker label="Add Trait" placeholder="Choose a trait to add" busy={busy} options={traitOptions.filter(without(change.traitsAdd, change.traitsRemove))} onPick={id => onChange({ traitsAdd: [...change.traitsAdd, id] })} />
              <Staged label="Traits to add" ids={change.traitsAdd} names={traitNames} busy={busy} onRemove={id => onChange({ traitsAdd: change.traitsAdd.filter(item => item !== id) })} />
              <StagedPicker label="Remove Trait" placeholder="Choose a trait to remove" busy={busy} options={traitOptions.filter(without(change.traitsAdd, change.traitsRemove))} onPick={id => onChange({ traitsRemove: [...change.traitsRemove, id] })} />
              <Staged label="Traits to remove" ids={change.traitsRemove} names={traitNames} busy={busy} onRemove={id => onChange({ traitsRemove: change.traitsRemove.filter(item => item !== id) })} />
              {problems.traits && <p className="adm-field-error" role="alert">{problems.traits}</p>}
            </Collapsible>
            <Collapsible label="Tags & Collections" icon={<AppIcon kind="layers" size={12} />}>
              <TagEditor label="Add Tags" inputLabel="Tags to add" tagsText={change.tagsAdd.join(', ')} onChange={text => onChange({ tagsAdd: parseTags(text) })} />
              <TagEditor label="Remove Tags" inputLabel="Tags to remove" tagsText={change.tagsRemove.join(', ')} onChange={text => onChange({ tagsRemove: parseTags(text) })} error={problems.tags} />
              <TextInputRow label="Display Order" value={change.orderText} onChange={value => onChange({ orderText: value })} maxLength={7} inputMode="numeric" placeholder="Leave unchanged" description="Sets the same number on every selected scene." />
              {problems.order && <p className="adm-field-error" role="alert">{problems.order}</p>}
              <StagedPicker label="Add to Pack" placeholder="Choose a pack" busy={busy} options={packOptions.filter(without(change.packsAdd, change.packsRemove))} onPick={id => onChange({ packsAdd: [...change.packsAdd, id] })} />
              <Staged label="Packs to add to" ids={change.packsAdd} names={packNames} busy={busy} onRemove={id => onChange({ packsAdd: change.packsAdd.filter(item => item !== id) })} />
              <StagedPicker label="Remove from Pack" placeholder="Choose a pack" busy={busy} options={packOptions.filter(without(change.packsAdd, change.packsRemove))} onPick={id => onChange({ packsRemove: [...change.packsRemove, id] })} />
              <Staged label="Packs to remove from" ids={change.packsRemove} names={packNames} busy={busy} onRemove={id => onChange({ packsRemove: change.packsRemove.filter(item => item !== id) })} />
              {problems.packs && <p className="adm-field-error" role="alert">{problems.packs}</p>}
            </Collapsible>
          </div>
        </div>
      </div>
    </div>
  )
}
