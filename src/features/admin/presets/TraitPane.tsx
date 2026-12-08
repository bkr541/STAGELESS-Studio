import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { resolvePresetTraitIcon, PresetTraitIcon } from '../../presetCatalog/PresetTraitIcon'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { HeaderActionIcon } from '../../../components/vyzualz/layout/HeaderActionIcon'
import { HeaderIconKey } from '../../../components/vyzualz/layout/HeaderIconKey'
import { ConfirmDialog } from '../../../components/vyzualz/react/controls/ConfirmDialog'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { LibrarySearchRow } from '../../../components/vyzualz/react/controls/LibrarySearchRow'
import { Collapsible, TextAreaRow, TextInputRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import { DrawerNotice } from '../../../components/vyzualz/shared/DrawerNotice'
import { notify } from '../../../stores/notificationStore'
import { AdminHeaderActions } from '../AdminHeaderActions'
import { AdminDrawer, AdminPage, AdminPrimaryAction, DiscardChangesDialog, DrawerActions } from '../AdminPage'
import { quoted, quotedNames } from '../noticeNames'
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
  onDeleteMany: (ids: readonly string[]) => Promise<void>
}

const errorText = (reason: unknown) => (reason instanceof Error ? reason.message : 'That did not work.')
const sceneCount = (count: number) => `${count} scene${count === 1 ? '' : 's'}`
const traitCount = (count: number) => `${count} trait${count === 1 ? '' : 's'}`

type TraitTab = 'overview' | 'scenes'

/**
 * The drawer for one trait: its details, and the scenes that have it. Delete is a header icon, as for packs; Save is in the header and the drawer's footer.
 * While traits are checked, Delete applies to the checked ones instead of the open one, as the header actions do on the Scenes page.
 */
function TraitDrawer({ trait, scenes, active, checkedCount, onDeleteChecked, onClose, onUpdate, onDelete }: { trait: PresetTrait; scenes: readonly AdminPreset[]; active: boolean; checkedCount: number; onDeleteChecked: () => void; onClose: () => void } & Pick<Props, 'onUpdate' | 'onDelete'>) {
  const [tab, setTab] = useState<TraitTab>('overview')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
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

  const run = async (work: () => Promise<void>, message: string, failed: string) => {
    setBusy(true)
    try { await work(); notify('admin', { tone: 'success', title: 'Saved', message }) } catch (reason) { notify('admin', { tone: 'warning', title: 'Not saved', message: `${failed} ${errorText(reason)}` }) } finally { setBusy(false) }
  }
  const requestClose = () => { if (changed) setConfirmDiscard(true); else onClose() }
  const save = () => void run(() => onUpdate(trait.id, patch),
    patch.label && patch.label !== trait.label ? `Trait ${quoted(trait.label)} renamed to ${quoted(patch.label)}.` : `Trait ${quoted(trait.label)} updated.`,
    `Trait ${quoted(trait.label)} was not updated.`)

  return (
    <AdminDrawer label="Trait details" eyebrow="Scene Catalog / Traits" title={trait.label} onClose={requestClose} tabs={[{ id: 'overview', label: 'Overview' }, { id: 'scenes', label: `Scenes (${scenes.length})` }]} tab={tab} onTab={setTab}
      footer={<DrawerActions onClose={requestClose} busy={busy}><IconChipButton labeled tone="primary" disabled={busy || !valid || !changed} onClick={save}>Save changes</IconChipButton></DrawerActions>}>
      {active && (
        <AdminHeaderActions>
          <HeaderIconKey label="Save trait" icon={<HeaderActionIcon action="save" />} disabled={busy || !valid || !changed} onClick={save} />
          <HeaderIconKey label={checkedCount > 0 ? `Delete ${traitCount(checkedCount)} selected` : 'Delete trait'} icon={<HeaderActionIcon action="delete" />} danger disabled={busy}
            onClick={() => (checkedCount > 0 ? onDeleteChecked() : setConfirmDelete(true))} />
        </AdminHeaderActions>
      )}
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          {tab === 'overview' && <Collapsible label="Trait" icon={<AppIcon kind="tag" size={12} />}>
            <TextInputRow label="Label" value={draft.label} onChange={label => patchDraft({ label })} maxLength={40} />
            {problems.label && <p className="adm-field-error" role="alert">{problems.label}</p>}
            <TextAreaRow label="Description" value={draft.description} onChange={description => patchDraft({ description })} rows={3} spellCheck />
            {problems.description && <p className="adm-field-error" role="alert">{problems.description}</p>}
            <TextInputRow label="Icon Key" value={draft.iconKey} onChange={iconKey => patchDraft({ iconKey })} maxLength={64} description="The name the icon for this trait is looked up by." />
            <PresetTraitIcon iconKey={draft.iconKey.trim()} label={draft.label} />
            {problems.iconKey && <p className="adm-field-error" role="alert">{problems.iconKey}</p>}
            <TextInputRow label="Group" value={draft.group} onChange={group => patchDraft({ group })} maxLength={40} placeholder="Optional, for example Look or Music" description="Traits with the same group are listed together." />
            {problems.group && <p className="adm-field-error" role="alert">{problems.group}</p>}
            <TextInputRow label="Display Order" value={draft.orderText} onChange={orderText => patchDraft({ orderText })} maxLength={7} inputMode="numeric" description="Lower comes first." />
            {problems.order && <p className="adm-field-error" role="alert">{problems.order}</p>}
            <ToggleRow label="Shown to Users" value={isActive} onChange={setIsActive} disabled={busy}
              description="Off keeps the trait in this list and on its scenes, but users do not see it." />
            <TextInputRow label="Key" value={trait.id} onChange={() => undefined} readOnly maxLength={40} description="Fixed once created; scenes refer to the trait by it." />
          </Collapsible>}
          {tab === 'scenes' && <Collapsible label="Scenes With This Trait" icon={<AppIcon kind="image" size={12} />}>
            {scenes.length === 0 ? <p className="adm-muted">No scene has this trait yet. Assign it from a scene in the Scenes tab.</p> : (
              <ul className="adm-members">
                {scenes.map(scene => <li key={scene.record.id} className="adm-member"><span className="adm-member-name">{scene.name}<small>{scene.record.engineName}</small></span></li>)}
              </ul>
            )}
          </Collapsible>}
        </div>
      </div>
      {active && confirmDiscard && createPortal(<DiscardChangesDialog onKeep={() => setConfirmDiscard(false)} onDiscard={onClose} />, document.body)}
      {active && confirmDelete && createPortal(
        <ConfirmDialog title="Delete trait?" busy={busy} confirmLabel="Delete"
          message={<>“{trait.label}” will be deleted from the master list{scenes.length > 0 ? <> and removed from {sceneCount(scenes.length)}</> : null}. This cannot be undone. To hide it from users and keep it on its scenes, switch off Shown to Users instead.</>}
          onCancel={() => setConfirmDelete(false)} onConfirm={() => void run(async () => { await onDelete(trait.id); setConfirmDelete(false) }, `Trait ${quoted(trait.label)} deleted.`, `Trait ${quoted(trait.label)} was not deleted.`)} />, document.body,
      )}
    </AdminDrawer>
  )
}

/**
 * The Traits page: the master list of values a scene can have, as a table, with the open trait in the drawer. Values are added and edited here; which scene has which is
 * set on the scene itself, on the Scenes page. A trait is a short characteristic users can see or do (for example 3D World or Custom Text), later drawn as an icon on its scenes.
 */
export function TraitPane({ traits, presets, unavailable, active = true, onCreate, onUpdate, onDelete, onDeleteMany }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [newGroup, setNewGroup] = useState('')
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set())
  const [confirmMany, setConfirmMany] = useState(false)
  /** Where a Shift + click range starts: the last trait clicked or checked without Shift. */
  const anchorId = useRef<string | null>(null)

  const ordered = useMemo(() => sortTraits(traits), [traits])
  const selected = traits.find(trait => trait.id === selectedId) ?? null
  const shown = useMemo(() => { const needle = query.trim().toLowerCase(); return needle ? ordered.filter(trait => `${trait.label} ${trait.trait_group ?? ''}`.toLowerCase().includes(needle)) : ordered }, [ordered, query])
  const scenesByTrait = useMemo(() => {
    const map = new Map<string, AdminPreset[]>()
    for (const preset of presets) for (const id of preset.traitIds) map.set(id, [...(map.get(id) ?? []), preset])
    return map
  }, [presets])

  const checkedTraits = useMemo(() => ordered.filter(trait => checked.has(trait.id)), [ordered, checked])
  const allChecked = shown.length > 0 && shown.every(trait => checked.has(trait.id))
  /** How many scenes lose at least one trait if the checked ones are deleted. */
  const checkedSceneCount = useMemo(() => new Set(checkedTraits.flatMap(trait => (scenesByTrait.get(trait.id) ?? []).map(scene => scene.record.id))).size, [checkedTraits, scenesByTrait])

  /** Every trait from the anchor to `id`, in list order. Without an anchor still in the list, the open trait starts the range. */
  const rangeTo = (id: string) => {
    const ids = shown.map(trait => trait.id)
    const from = ids.indexOf(anchorId.current ?? '')
    const start = from >= 0 ? from : ids.indexOf(selected?.id ?? id)
    const end = ids.indexOf(id)
    return ids.slice(Math.min(start, end), Math.max(start, end) + 1)
  }
  const setMany = (ids: readonly string[], on: boolean) => setChecked(current => { const next = new Set(current); for (const id of ids) { if (on) next.add(id); else next.delete(id) } return next })
  /** A checkbox click: toggles that trait, or with Shift gives the whole range the state the clicked box is taking. */
  const toggleChecked = (id: string, shift: boolean) => {
    setMany(shift ? rangeTo(id) : [id], !checked.has(id))
    if (!shift) anchorId.current = id
  }
  /** A click on the trait itself opens it; Shift + click checks everything from the anchor to it and leaves the open trait alone. */
  const clickTrait = (id: string, shift: boolean) => {
    if (shift) { setMany(rangeTo(id), true); return }
    anchorId.current = id
    setSelectedId(id)
  }
  const clearChecked = () => setChecked(new Set())
  const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && checked.size > 0 && !confirmMany) clearChecked() }

  const deleteChecked = async () => {
    const ids = checkedTraits.map(trait => trait.id)
    const labels = checkedTraits.map(trait => trait.label)
    const one = labels.length === 1
    setBusy(true)
    try {
      await onDeleteMany(ids)
      clearChecked(); setConfirmMany(false)
      notify('admin', { tone: 'success', title: 'Saved', message: one ? `Trait ${quoted(labels[0]!)} deleted.` : `${traitCount(ids.length)} deleted: ${quotedNames(labels)}.` })
    } catch (reason) {
      notify('admin', { tone: 'warning', title: 'Not deleted', message: `${one ? `Trait ${quoted(labels[0]!)} was` : `${traitCount(ids.length)} (${quotedNames(labels)}) were`} not deleted. ${errorText(reason)}` })
    } finally { setBusy(false) }
  }

  const newId = traitIdFromLabel(newLabel)
  const labelTaken = traits.some(trait => trait.label.trim().toLowerCase() === newLabel.trim().toLowerCase())
  const idTaken = traits.some(trait => trait.id === newId)
  const labelProblem = !newLabel.trim() ? null : !newId ? 'Start the label with a letter.' : labelTaken || idTaken ? 'A trait with that name already exists.' : newLabel.trim().length > 40 ? 'Use 40 characters or fewer.' : null

  const create = async () => {
    setBusy(true)
    try {
      const created = await onCreate({ id: newId, label: newLabel.trim(), description: null, icon_key: defaultTraitIconKey(newId), trait_group: newGroup.trim() || null, display_order: ordered.reduce((max, trait) => Math.max(max, trait.display_order), 0) + 10 })
      setNewLabel(''); setNewGroup(''); setCreating(false); setSelectedId(created.id)
      notify('admin', { tone: 'success', title: 'Saved', message: `Trait ${quoted(created.label)} added.` })
    } catch (reason) { notify('admin', { tone: 'warning', title: 'Not created', message: `Trait ${quoted(newLabel.trim())} was not created. ${errorText(reason)}` }) } finally { setBusy(false) }
  }

  const closeNew = () => { setCreating(false); setNewLabel(''); setNewGroup('') }
  const drawer = creating ? (
    <AdminDrawer label="New trait" eyebrow="Scene Catalog / Traits" title="New trait" onClose={closeNew}
      footer={<DrawerActions onClose={closeNew} busy={busy}><IconChipButton labeled tone="primary" disabled={busy || unavailable !== null || !newLabel.trim() || labelProblem !== null} onClick={() => void create()}>Add Trait</IconChipButton></DrawerActions>}>
      <div className="rv-inspector">
        <div className="rv-ctrl-group adm-new-pack">
          <Collapsible label="Trait" icon={<AppIcon kind="tag" size={12} />}>
            <TextInputRow label="New Trait" value={newLabel} onChange={setNewLabel} maxLength={40} placeholder="Trait name" disabled={unavailable !== null} />
            <TextInputRow label="Group" value={newGroup} onChange={setNewGroup} maxLength={40} placeholder="Optional" disabled={unavailable !== null} />
            {labelProblem && <p className="adm-field-error" role="alert">{labelProblem}</p>}
            {newId && !labelProblem && <p className="adm-muted">Key: {newId}. It cannot be changed once created.</p>}
          </Collapsible>
        </div>
      </div>
    </AdminDrawer>
  ) : selected ? (
    <TraitDrawer key={selected.id} trait={selected} scenes={scenesByTrait.get(selected.id) ?? []} active={active} checkedCount={checkedTraits.length} onDeleteChecked={() => setConfirmMany(true)} onClose={() => setSelectedId(null)} onUpdate={onUpdate} onDelete={onDelete} />
  ) : null

  return (
    <div className="adm-surface adm-pc" role="region" aria-label="Scene traits" onKeyDown={onKeyDown}>
      {/* With no drawer open, the header still deletes the checked traits; the drawer brings its own header actions. */}
      {active && !drawer && checkedTraits.length > 0 && (
        <AdminHeaderActions>
          <HeaderIconKey label={`Delete ${traitCount(checkedTraits.length)} selected`} icon={<HeaderActionIcon action="delete" />} danger disabled={busy} onClick={() => setConfirmMany(true)} />
        </AdminHeaderActions>
      )}
      <AdminPage crumb="Scene Catalog / Traits" title="Traits" description="Short characteristics a scene can have, assigned from the scene itself." drawer={drawer}
        action={<AdminPrimaryAction disabled={unavailable !== null} onClick={() => { setSelectedId(null); setCreating(true) }}>New trait</AdminPrimaryAction>}
        footer={<span className="adm-count" role="status" aria-live="polite"><strong>{shown.length}</strong> of {ordered.length} trait{ordered.length === 1 ? '' : 's'}</span>}>
        {unavailable !== null && (
          <DrawerNotice tone="warning" title="Traits are not available yet" role="alert">
            {unavailable} If the traits migration (0074) has not been applied to this database, apply it first.
          </DrawerNotice>
        )}
        {/* The selection actions share the search row, so checking a trait never moves the table. */}
        <div className="adm-toolbar adm-toolbar--selection">
          <LibrarySearchRow value={query} onChange={setQuery} placeholder="Search traits…" label="Search traits" clearable className="adm-search" />
          {checkedTraits.length > 0 && (
            <span className="adm-selection adm-toolbar-end">
              <span className="adm-selection-count" role="status"><strong>{checkedTraits.length}</strong> selected</span>
              <span className="adm-chip-row">
                <IconChipButton className="dv-icon-chip--danger" icon={<AppIcon kind="delete" size={16} />} disabled={busy} onClick={() => setConfirmMany(true)}>Delete selected</IconChipButton>
                <IconChipButton icon={<AppIcon kind="close" size={16} />} disabled={busy} onClick={clearChecked}>Clear selection</IconChipButton>
              </span>
            </span>
          )}
        </div>
        <div className="adm-table-wrap adm-list">
          {ordered.length === 0 ? <p className="adm-empty">{unavailable !== null ? 'The master list could not be loaded.' : 'No traits yet. Add the first one with New trait.'}</p> : shown.length === 0 ? <p className="adm-empty">No traits match.</p> : (
            <table className="adm-table adm-trait-table">
              <thead>
                <tr>
                  <th scope="col" className="adm-cell-check">
                    <input className="adm-checkbox" type="checkbox" checked={allChecked} aria-label="Select all traits"
                      ref={node => { if (node) node.indeterminate = !allChecked && checkedTraits.length > 0 }}
                      onChange={() => setMany(shown.map(trait => trait.id), !allChecked)} />
                  </th>
                  <th scope="col">Trait</th><th scope="col">Group</th><th scope="col">Scenes</th><th scope="col">Shown to users</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(trait => {
                  const count = scenesByTrait.get(trait.id)?.length ?? 0
                  return (
                    <tr key={trait.id} data-trait-id={trait.id} className={trait.id === selected?.id ? 'is-selected' : undefined} data-checked={checked.has(trait.id) || undefined}
                      onMouseDown={event => { if (event.shiftKey) event.preventDefault() }} onClick={event => clickTrait(trait.id, event.shiftKey)}>
                      <td className="adm-cell-check" onClick={event => event.stopPropagation()}>
                        <input className="adm-checkbox" type="checkbox" checked={checked.has(trait.id)} aria-label={`Select ${trait.label} for bulk actions`}
                          onChange={event => toggleChecked(trait.id, (event.nativeEvent as MouseEvent).shiftKey)} />
                      </td>
                      <td className="adm-cell-wide">
                        <button type="button" className="adm-row-button adm-identity" aria-label={`Select ${trait.label} (${sceneCount(count)}${trait.active ? '' : ', hidden from users'})`} onClick={event => { event.stopPropagation(); clickTrait(trait.id, event.shiftKey) }}>
                          <span className="adm-identity-icon" aria-hidden="true">{resolvePresetTraitIcon(trait.icon_key, trait.label) ? <PresetTraitIcon iconKey={trait.icon_key} label={trait.label} /> : <AppIcon kind="tag" size={14} color="currentColor" />}</span>
                          <span className="adm-identity-text"><strong>{trait.label}</strong><small>{trait.description ?? trait.id}</small></span>
                        </button>
                      </td>
                      <td>{trait.trait_group || 'No group'}</td>
                      <td>{sceneCount(count)}</td>
                      <td><span className="adm-status" data-status={trait.active ? 'published' : 'unset'}>{trait.active ? 'Shown' : 'Hidden'}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </AdminPage>
      {active && confirmMany && checkedTraits.length > 0 && createPortal(
        <ConfirmDialog title={`Delete ${traitCount(checkedTraits.length)}?`} busy={busy} confirmLabel="Delete"
          message={<>{checkedTraits.map(trait => `“${trait.label}”`).join(', ')} will be deleted from the master list{checkedSceneCount > 0 ? <> and removed from {sceneCount(checkedSceneCount)}</> : null}. This cannot be undone.</>}
          onCancel={() => setConfirmMany(false)} onConfirm={() => void deleteChecked()} />, document.body,
      )}
    </div>
  )
}
