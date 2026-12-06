import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { HeaderActionIcon } from '../../../components/vyzualz/layout/HeaderActionIcon'
import { HeaderIconKey } from '../../../components/vyzualz/layout/HeaderIconKey'
import { ConfirmDialog } from '../../../components/vyzualz/react/controls/ConfirmDialog'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { Collapsible, TextAreaRow, TextInputRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import { DrawerNotice } from '../../../components/vyzualz/shared/DrawerNotice'
import { notify } from '../../../stores/notificationStore'
import { AdminHeaderActions } from '../AdminHeaderActions'
import {
  defaultTraitIconKey, sortTraits, traitDraftFrom, traitIdFromLabel, traitPatchFromDraft, validateTrait,
  type AdminPreset, type PresetTrait, type PresetTraitEdit,
} from './presetAdmin'

export interface NewTrait { id: string; label: string; description: null; icon_key: string; trait_group: string | null; display_order: number }

interface Props {
  traits: readonly PresetTrait[]
  presets: readonly AdminPreset[]
  /** Why the master list could not be loaded (for example the migration has not been applied yet); null when it loaded. */
  unavailable: string | null
  /** False while another tab is showing: the pane stays mounted, so nothing typed in it is lost, but it takes nothing from the header. */
  active?: boolean
  onCreate: (trait: NewTrait) => Promise<PresetTrait>
  onUpdate: (id: string, patch: PresetTraitEdit) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

const errorText = (reason: unknown) => (reason instanceof Error ? reason.message : 'That did not work.')
const sceneCount = (count: number) => `${count} scene${count === 1 ? '' : 's'}`

/** The right window: one trait's details, and the scenes that have it. Save and Delete are the header's icons, as for packs. */
function TraitInspector({ trait, scenes, active, onUpdate, onDelete }: { trait: PresetTrait; scenes: readonly AdminPreset[]; active: boolean } & Pick<Props, 'onUpdate' | 'onDelete'>) {
  const [draft, setDraft] = useState(() => traitDraftFrom(trait))
  const [isActive, setIsActive] = useState(trait.active)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => { setDraft(traitDraftFrom(trait)); setIsActive(trait.active) }, [trait])

  const problems = validateTrait(draft)
  const valid = Object.keys(problems).length === 0
  const patch: PresetTraitEdit = { ...traitPatchFromDraft(trait, draft), ...(isActive !== trait.active ? { active: isActive } : {}) }
  const changed = Object.keys(patch).length > 0
  const patchDraft = (next: Partial<typeof draft>) => setDraft(current => ({ ...current, ...next }))

  const run = async (work: () => Promise<void>, message: string) => {
    setBusy(true)
    try { await work(); notify('admin', { tone: 'success', title: 'Saved', message }) } catch (reason) { notify('admin', { tone: 'warning', title: 'Not saved', message: errorText(reason) }) } finally { setBusy(false) }
  }

  return (
    <div className="adm-inspector-body" aria-label={`${trait.label} trait`}>
      {active && (
        <AdminHeaderActions>
          <HeaderIconKey label="Save trait" icon={<HeaderActionIcon action="save" />} disabled={busy || !valid || !changed} onClick={() => void run(() => onUpdate(trait.id, patch), 'Trait updated.')} />
          <HeaderIconKey label="Delete trait" icon={<HeaderActionIcon action="delete" />} danger disabled={busy} onClick={() => setConfirmDelete(true)} />
        </AdminHeaderActions>
      )}
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          <Collapsible label="Trait">
            <TextInputRow label="Label" value={draft.label} onChange={label => patchDraft({ label })} maxLength={40} />
            {problems.label && <p className="adm-field-error" role="alert">{problems.label}</p>}
            <TextAreaRow label="Description" value={draft.description} onChange={description => patchDraft({ description })} rows={3} spellCheck />
            {problems.description && <p className="adm-field-error" role="alert">{problems.description}</p>}
            <TextInputRow label="Icon Key" value={draft.iconKey} onChange={iconKey => patchDraft({ iconKey })} maxLength={64} description="The name the icon for this trait is looked up by." />
            {problems.iconKey && <p className="adm-field-error" role="alert">{problems.iconKey}</p>}
            <TextInputRow label="Group" value={draft.group} onChange={group => patchDraft({ group })} maxLength={40} placeholder="Optional, for example Look or Music" description="Traits with the same group are listed together." />
            {problems.group && <p className="adm-field-error" role="alert">{problems.group}</p>}
            <TextInputRow label="Display Order" value={draft.orderText} onChange={orderText => patchDraft({ orderText })} maxLength={7} inputMode="numeric" description="Lower comes first." />
            {problems.order && <p className="adm-field-error" role="alert">{problems.order}</p>}
            <ToggleRow label="Shown to Users" value={isActive} onChange={setIsActive} disabled={busy}
              description="Off keeps the trait in this list and on its scenes, but users do not see it." />
            <TextInputRow label="Key" value={trait.id} onChange={() => undefined} readOnly maxLength={40} description="Fixed once created; scenes refer to the trait by it." />
          </Collapsible>
          <Collapsible label={`Scenes (${scenes.length})`}>
            {scenes.length === 0 ? <p className="adm-muted">No scene has this trait yet. Assign it from a scene in the Scenes tab.</p> : (
              <ul className="adm-members">
                {scenes.map(scene => <li key={scene.record.id} className="adm-member"><span className="adm-member-name">{scene.name}<small>{scene.record.engineName}</small></span></li>)}
              </ul>
            )}
          </Collapsible>
        </div>
      </div>
      {active && confirmDelete && createPortal(
        <ConfirmDialog title="Delete trait?" busy={busy} confirmLabel="Delete"
          message={<>“{trait.label}” will be deleted from the master list{scenes.length > 0 ? <> and removed from {sceneCount(scenes.length)}</> : null}. This cannot be undone. To hide it from users and keep it on its scenes, switch off Shown to Users instead.</>}
          onCancel={() => setConfirmDelete(false)} onConfirm={() => void run(async () => { await onDelete(trait.id); setConfirmDelete(false) }, 'Trait deleted.')} />, document.body,
      )}
    </div>
  )
}

/**
 * The Traits tab: the master list of values a scene can have, on the left, and the open trait on the right. Values are added and edited here; which scene has which is set on
 * the scene itself, in the Scenes tab. A trait is a short characteristic users can see or do (for example 3D World or Custom Text), later drawn as an icon on its scenes.
 */
export function TraitPane({ traits, presets, unavailable, active = true, onCreate, onUpdate, onDelete }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [newGroup, setNewGroup] = useState('')
  const [busy, setBusy] = useState(false)

  const ordered = useMemo(() => sortTraits(traits), [traits])
  const selected = traits.find(trait => trait.id === selectedId) ?? ordered[0] ?? null
  const scenesByTrait = useMemo(() => {
    const map = new Map<string, AdminPreset[]>()
    for (const preset of presets) for (const id of preset.traitIds) map.set(id, [...(map.get(id) ?? []), preset])
    return map
  }, [presets])

  const newId = traitIdFromLabel(newLabel)
  const labelTaken = traits.some(trait => trait.label.trim().toLowerCase() === newLabel.trim().toLowerCase())
  const idTaken = traits.some(trait => trait.id === newId)
  const labelProblem = !newLabel.trim() ? null : !newId ? 'Start the label with a letter.' : labelTaken || idTaken ? 'A trait with that name already exists.' : newLabel.trim().length > 40 ? 'Use 40 characters or fewer.' : null

  const create = async () => {
    setBusy(true)
    try {
      const created = await onCreate({ id: newId, label: newLabel.trim(), description: null, icon_key: defaultTraitIconKey(newId), trait_group: newGroup.trim() || null, display_order: ordered.reduce((max, trait) => Math.max(max, trait.display_order), 0) + 10 })
      setNewLabel(''); setNewGroup(''); setSelectedId(created.id)
      notify('admin', { tone: 'success', title: 'Saved', message: `${created.label} added.` })
    } catch (reason) { notify('admin', { tone: 'warning', title: 'Not created', message: errorText(reason) }) } finally { setBusy(false) }
  }

  return (
    <div className="adm-surface adm-pc" role="region" aria-label="Scene traits">
      <div className="adm-split adm-split--catalog">
        <section className="adm-main adm-browser" aria-label="Traits">
          {unavailable !== null && (
            <DrawerNotice tone="warning" title="Traits are not available yet" role="alert">
              {unavailable} If the traits migration (0074) has not been applied to this database, apply it first.
            </DrawerNotice>
          )}
          <div className="adm-new-pack">
            <TextInputRow label="New Trait" value={newLabel} onChange={setNewLabel} maxLength={40} placeholder="Trait name" disabled={unavailable !== null} />
            <TextInputRow label="Group" value={newGroup} onChange={setNewGroup} maxLength={40} placeholder="Optional" disabled={unavailable !== null} />
            <IconChipButton tone="primary" disabled={busy || unavailable !== null || !newLabel.trim() || labelProblem !== null} onClick={() => void create()}>Add Trait</IconChipButton>
          </div>
          {labelProblem && <p className="adm-field-error adm-pad" role="alert">{labelProblem}</p>}
          {newId && !labelProblem && <p className="adm-muted adm-pad">Key: {newId}. It cannot be changed once created.</p>}
          <div className="adm-list-head">
            <span className="adm-count" role="status" aria-live="polite"><strong>{ordered.length}</strong> trait{ordered.length === 1 ? '' : 's'}</span>
          </div>
          <div className="adm-table-wrap adm-list">
            {ordered.length === 0 ? <p className="adm-empty">{unavailable !== null ? 'The master list could not be loaded.' : 'No traits yet. Add the first one above.'}</p> : (
              <ul className="adm-cards">
                {ordered.map(trait => {
                  const count = scenesByTrait.get(trait.id)?.length ?? 0
                  return (
                    <li key={trait.id} className={`adm-card${trait.id === selected?.id ? ' is-selected' : ''}`}>
                      <button type="button" className="adm-card-button" aria-pressed={trait.id === selected?.id} aria-label={`Select ${trait.label} (${sceneCount(count)}${trait.active ? '' : ', hidden from users'})`} onClick={() => setSelectedId(trait.id)}>
                        <span className="adm-card-head"><strong>{trait.label}</strong>{!trait.active && <span className="adm-muted">Hidden</span>}</span>
                        <span className="adm-card-meta"><span>{trait.trait_group || 'No group'}</span><span>{sceneCount(count)}</span></span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>
        <aside className="adm-detail adm-detail--preset" aria-label="Trait details">
          <div className="adm-detail-scroll rv-inspector-scroll">
            {selected
              ? <TraitInspector key={selected.id} trait={selected} scenes={scenesByTrait.get(selected.id) ?? []} active={active} onUpdate={onUpdate} onDelete={onDelete} />
              : <p className="adm-empty adm-inspector-empty">Select a trait to edit it.</p>}
          </div>
        </aside>
      </div>
    </div>
  )
}
