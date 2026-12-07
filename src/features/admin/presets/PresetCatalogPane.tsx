import { useCallback, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AdminDrawer, AdminPage, DrawerActions, FiltersButton, SortControl } from '../AdminPage'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { HeaderActionIcon } from '../../../components/vyzualz/layout/HeaderActionIcon'
import { HeaderIconKey } from '../../../components/vyzualz/layout/HeaderIconKey'
import { notify } from '../../../stores/notificationStore'
import { ConfirmDialog } from '../../../components/vyzualz/react/controls/ConfirmDialog'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { LibraryViewToggle, type LibraryView } from '../../../components/vyzualz/react/controls/LibraryViewToggle'
import { LibrarySearchRow } from '../../../components/vyzualz/react/controls/LibrarySearchRow'
import { UnderlineDropdown } from '../../../components/vyzualz/react/controls/UnderlineDropdown'
import { UnderlineTabs } from '../../../components/vyzualz/react/controls/UnderlineTabs'
import type { PresetMetadataRow } from '../../presetCatalog/presetMetadata'
import { AdminHeaderActions } from '../AdminHeaderActions'
import { AdminPresetTableRow, AdminPresetTile, CATALOG_DETAILS_ID, type ShownPreset } from './PresetCatalogCards'
import { quoted, quotedNames } from '../noticeNames'
import { PresetCatalogBulkActions, PresetCatalogBulkEditor } from './PresetCatalogBulkEditor'
import { PresetCatalogInspector, SCENE_PROBLEM_TAB, SCENE_TABS, type SceneTab } from './PresetCatalogInspector'
import { PresetCatalogSummary } from './PresetCatalogSummary'
import { useWindowedRows } from './useWindowedRows'
import {
  ALL, EMPTY_BULK_CHANGE, NO_PACK, NO_TRAIT, STATUS_LABELS, STATUS_ORDER, SWITCHED_OFF, applyBulkToEdit, currentEdit, describeBulkChange, filterAdminPresets, isBulkChangeEmpty, isEditChanged, parseTags, rowFromEdit, rowWithStatus, sortAdminPresets, sortTraits, validateBulkChange, validateEdit,
  type AdminPreset, type BulkChange, type CatalogPack, type EditProblems, type PresetEdit, type PresetTrait, type PresetFilter, type PresetSortKey, type PublicationStatus,
} from './presetAdmin'

const SORTS: { value: PresetSortKey; label: string }[] = [{ value: 'name', label: 'Sort: Name' }, { value: 'engine', label: 'Sort: Engine' }, { value: 'category', label: 'Sort: Category' }, { value: 'order', label: 'Sort: Display order' }]
/** The status filter options, in publication order. */
const STATUS_FILTERS: readonly { value: string; label: string }[] = [{ value: ALL, label: 'All' }, ...STATUS_ORDER.map(value => ({ value: value || 'unset', label: STATUS_LABELS[value || 'unset'] })), { value: SWITCHED_OFF, label: 'Switched Off' }]
/** What the toast says after a status is saved, and the label on the confirm button for a change to several presets. */
const STATUS_DONE: Readonly<Record<PublicationStatus, string>> = { designing: 'set to designing', draft: 'set to draft', published: 'published', archived: 'archived' }

export interface SaveManyResult { saved: number; error?: string }

interface Props {
  presets: readonly AdminPreset[]
  packs: readonly CatalogPack[]
  /** The master list of traits a scene can be given. */
  traits: readonly PresetTrait[]
  /** Optional content above the catalog in standalone hosts. */
  section?: ReactNode
  /** False while the Packs tab is showing: the pane stays mounted so its unsaved edits are kept, but it takes nothing from the header. */
  active?: boolean
  onSave: (preset: AdminPreset, row: PresetMetadataRow | null) => Promise<void>
  /** Saves several presets one after another and says how many were saved before any failure. */
  onSaveMany: (changes: readonly { preset: AdminPreset; row: PresetMetadataRow | null }[]) => Promise<SaveManyResult>
  onAddToPack: (preset: AdminPreset, packId: string) => Promise<void>
  onRemoveFromPack: (preset: AdminPreset, packId: string) => Promise<void>
  onAddTrait: (preset: AdminPreset, traitId: string) => Promise<void>
  onRemoveTrait: (preset: AdminPreset, traitId: string) => Promise<void>
  /** Gives one trait to several scenes at once (the caller passes only the ones that lack it). */
  onAddTraitMany: (presets: readonly AdminPreset[], traitId: string) => Promise<void>
  /** Takes one trait off several scenes at once (the caller passes only the ones that have it). */
  onRemoveTraitMany: (presets: readonly AdminPreset[], traitId: string) => Promise<void>
  /** Adds several scenes to a pack at once (the caller passes only the ones that are not in it). */
  onAddToPackMany: (presets: readonly AdminPreset[], packId: string) => Promise<void>
  /** Takes several scenes out of a pack at once (the caller passes only the ones that are in it). */
  onRemoveFromPackMany: (presets: readonly AdminPreset[], packId: string) => Promise<void>
}

interface PendingConfirm { status: PublicationStatus; targets: readonly AdminPreset[] }
interface PendingBulk { change: BulkChange; targets: readonly AdminPreset[] }

const errorText = (reason: unknown) => (reason instanceof Error ? reason.message : 'That did not work.')

/**
 * The Scene Catalog page, laid out like every Admin page: status tabs, search, filters and sort above a table (or poster grid) of every shipped preset, with a
 * multi-select for bulk changes. A row opens the preset in the drawer; the checked rows open the bulk drawer.
 * Edits are kept as drafts per preset until saved, so the admin can move around and push everything at once from the header.
 */
export function PresetCatalogPane({ presets, packs, traits, section, active = true, onSave, onSaveMany, onAddToPack, onRemoveFromPack, onAddTrait, onRemoveTrait, onAddTraitMany, onRemoveTraitMany, onAddToPackMany, onRemoveFromPackMany }: Props) {
  const [filter, setFilter] = useState<PresetFilter>({ query: '', engine: ALL, category: ALL, packId: ALL, traitId: ALL, status: ALL })
  const [sort, setSort] = useState<PresetSortKey>('name')
  /** What the drawer shows: one scene, the checked scenes, or nothing. */
  const [drawerMode, setDrawerMode] = useState<'scene' | 'bulk' | null>(null)
  const [sceneTab, setSceneTab] = useState<SceneTab>('overview')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc')
  const [view, setView] = useState<LibraryView>('list')
  // The highlighted scene: the last one opened. Nothing is highlighted on arrival, so the header cannot act on a scene nobody chose.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set())
  const [drafts, setDrafts] = useState<Readonly<Record<string, PresetEdit>>>({})
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null)
  const [bulk, setBulk] = useState<BulkChange>(EMPTY_BULK_CHANGE)
  const [confirmBulk, setConfirmBulk] = useState<PendingBulk | null>(null)
  const patchFilter = (value: Partial<PresetFilter>) => setFilter(current => ({ ...current, ...value }))

  const engines = useMemo(() => [...new Set(presets.map(preset => preset.record.engineName))].sort(), [presets])
  const categories = useMemo(() => [...new Set(presets.map(preset => preset.category))].sort(), [presets])
  const visible = useMemo(() => { const sorted = sortAdminPresets(filterAdminPresets(presets, filter), sort); return direction === 'asc' ? sorted : sorted.reverse() }, [presets, filter, sort, direction])
  const byId = useMemo(() => new Map(presets.map(preset => [preset.record.id, preset])), [presets])
  const selected = selectedId ? byId.get(selectedId) ?? null : null

  const shownFor = useCallback((preset: AdminPreset): ShownPreset => {
    const edit = drafts[preset.record.id]
    const name = edit?.name.trim() || preset.name
    const description = edit ? edit.description : preset.description
    return { name, description, record: { ...preset.record, name, description, category: edit?.category.trim() || preset.category, tags: edit ? parseTags(edit.tagsText) : preset.tags } }
  }, [drafts])
  const changedPresets = useMemo(() => presets.filter(preset => isEditChanged(preset, drafts[preset.record.id])), [presets, drafts])
  const changedIds = useMemo(() => new Set(changedPresets.map(preset => preset.record.id)), [changedPresets])
  const edit = selected ? currentEdit(selected, drafts) : null
  const problems = useMemo(() => (edit ? validateEdit(edit) : {}), [edit])

  const say = (message: string | null, failure: string | null = null) => {
    if (failure) notify('admin', { tone: 'warning', title: 'Not saved', message: failure })
    else if (message) notify('admin', { tone: 'success', title: 'Saved', message })
  }
  /** `failed` names what did not happen; leave it out when the error the work throws already names the scenes. */
  const run = async (work: () => Promise<void>, failed?: string) => {
    setBusy(true)
    try { await work() } catch (reason) { say(null, failed ? `${failed} ${errorText(reason)}` : errorText(reason)) } finally { setBusy(false) }
  }
  const sceneNames = (list: readonly AdminPreset[]) => list.map(preset => shownFor(preset).name)
  const scenesLabel = (names: readonly string[]) => (names.length === 1 ? `scene ${quoted(names[0]!)}` : `${names.length} scenes: ${quotedNames(names)}`)
  /** For a save that stopped part way: which scenes were written and which were not. The first `saved` of the list are the written ones. */
  const partlySaved = (names: readonly string[], saved: number) => `${saved > 0 ? `Saved: ${quotedNames(names.slice(0, saved))}. ` : ''}Not saved: ${quotedNames(names.slice(saved))}.`
  const dropDrafts = (ids: readonly string[]) => setDrafts(current => { const next = { ...current }; for (const id of ids) delete next[id]; return next })

  const patchEdit = (patch: Partial<PresetEdit>) => {
    if (!selected || !edit) return
    const next = { ...edit, ...patch }
    setDrafts(current => {
      const rest = { ...current }
      if (isEditChanged(selected, next)) rest[selected.record.id] = next
      else delete rest[selected.record.id]
      return rest
    })
  }

  const rowWindow = useWindowedRows(visible.length, view === 'list')
  const toggleChecked = (id: string) => setChecked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const allVisibleChecked = visible.length > 0 && visible.every(preset => checked.has(preset.record.id))
  const checkedPresets = useMemo(() => presets.filter(preset => checked.has(preset.record.id)), [presets, checked])
  /** What a header or bulk action applies to: the checked presets, else the one that is open. */
  const targets = checkedPresets.length > 0 ? checkedPresets : selected ? [selected] : []

  const saveAll = () => run(async () => {
    const ready = changedPresets.filter(preset => Object.keys(validateEdit(currentEdit(preset, drafts))).length === 0)
    const held = sceneNames(changedPresets.filter(preset => !ready.includes(preset)))
    const names = sceneNames(ready)
    const result = await onSaveMany(ready.map(preset => ({ preset, row: rowFromEdit(preset.record, currentEdit(preset, drafts)) })))
    dropDrafts(ready.slice(0, result.saved).map(preset => preset.record.id))
    if (result.error) throw new Error(`Saved ${result.saved} of ${ready.length}. ${partlySaved(names, result.saved)} ${result.error}`)
    say(`${names.length > 0 ? `Saved ${scenesLabel(names)}.` : 'Nothing was saved.'}${held.length > 0 ? ` Still to fix before saving: ${quotedNames(held)}.` : ''}`)
  })
  const resetSelectedToShipped = () => {
    if (!selected) return
    const name = quoted(shownFor(selected).name)
    void run(async () => { await onSave(selected, null); dropDrafts([selected.record.id]); say(`Scene ${name} is back to what the app ships.`) }, `Scene ${name} was not reset.`)
  }
  const discardAll = () => setDrafts({})
  /** The drawer's Save: the open scene's draft only. */
  const saveSelected = () => {
    if (!selected || !edit) return
    const name = shownFor(selected).name
    void run(async () => {
      const result = await onSaveMany([{ preset: selected, row: rowFromEdit(selected.record, edit) }])
      if (result.error) throw new Error(result.error)
      dropDrafts([selected.record.id])
      say(`Saved ${scenesLabel([name])}.`)
    }, `Scene ${quoted(name)} was not saved.`)
  }

  const applyStatus = (list: readonly AdminPreset[], status: PublicationStatus) => run(async () => {
    const invalid = list.find(preset => Object.keys(validateEdit(currentEdit(preset, drafts))).length > 0)
    if (invalid) throw new Error(`Fix ${invalid.name} first: it has a change that cannot be saved.`)
    const names = sceneNames(list)
    const result = await onSaveMany(list.map(preset => ({ preset, row: rowWithStatus(preset, status, drafts[preset.record.id]) })))
    dropDrafts(list.slice(0, result.saved).map(preset => preset.record.id))
    setChecked(current => { const next = new Set(current); for (const preset of list.slice(0, result.saved)) next.delete(preset.record.id); return next })
    if (result.error) throw new Error(`${STATUS_LABELS[status]}: ${result.saved} of ${list.length} saved. ${partlySaved(names, result.saved)} ${result.error}`)
    say(names.length === 1 ? `Scene ${quoted(names[0]!)} ${STATUS_DONE[status]}.` : `${names.length} scenes ${STATUS_DONE[status]}: ${quotedNames(names)}.`)
  })
  /** Archiving, and any change to several presets at once, asks first; publishing one preset does not. */
  const requestStatus = (list: readonly AdminPreset[], status: PublicationStatus) => {
    if (list.length === 0 || busy) return
    if (status === 'archived' || list.length > 1) setConfirm({ status, targets: list })
    else void applyStatus(list, status)
  }

  const bulkProblems = useMemo(() => validateBulkChange(bulk), [bulk])
  const bulkNames = useMemo(() => ({ traits: new Map(traits.map(trait => [trait.id, trait.label])), packs: new Map(packs.map(pack => [pack.id, pack.name])) }), [traits, packs])
  const patchBulk = (patch: Partial<BulkChange>) => setBulk(current => ({ ...current, ...patch }))
  const packLabel = (id: string) => quoted(bulkNames.packs.get(id) ?? id)
  const traitLabel = (id: string) => quoted(bulkNames.traits.get(id) ?? id)
  /** One pack or trait given to, or taken off, the open scene. */
  const assign = (preset: AdminPreset, done: (scene: string) => string, failed: (scene: string) => string, work: () => Promise<void>) => {
    const name = quoted(shownFor(preset).name)
    void run(async () => { await work(); say(done(name)) }, failed(name))
  }

  /**
   * Gives every checked scene the bulk change, saving at once. The scenes' fields (status, switch, category, order, tags) are written together with any unsaved
   * edits to those scenes, as a status change is; traits and packs are assignments, added to or removed from only the scenes that need it.
   */
  const applyBulk = (pending: PendingBulk) => run(async () => {
    const { change, targets: list } = pending
    const edits = list.map(preset => { const before = currentEdit(preset, drafts); return { preset, before, after: applyBulkToEdit(before, change) } })
    const invalid = edits.find(item => Object.keys(validateEdit(item.after)).length > 0)
    if (invalid) throw new Error(`Fix ${invalid.preset.name} first: this change would leave it with a value that cannot be saved.`)
    const rowChanges = edits.filter(item => JSON.stringify(item.before) !== JSON.stringify(item.after))
    if (rowChanges.length > 0) {
      const result = await onSaveMany(rowChanges.map(item => ({ preset: item.preset, row: rowFromEdit(item.preset.record, item.after) })))
      dropDrafts(rowChanges.slice(0, result.saved).map(item => item.preset.record.id))
      if (result.error) throw new Error(`Saved ${result.saved} of ${rowChanges.length} scenes. ${partlySaved(sceneNames(rowChanges.map(item => item.preset)), result.saved)} ${result.error}`)
    }
    for (const id of change.traitsAdd) { const needed = list.filter(preset => !preset.traitIds.includes(id)); if (needed.length > 0) await onAddTraitMany(needed, id) }
    for (const id of change.traitsRemove) { const needed = list.filter(preset => preset.traitIds.includes(id)); if (needed.length > 0) await onRemoveTraitMany(needed, id) }
    for (const id of change.packsAdd) { const needed = list.filter(preset => !preset.packIds.includes(id)); if (needed.length > 0) await onAddToPackMany(needed, id) }
    for (const id of change.packsRemove) { const needed = list.filter(preset => preset.packIds.includes(id)); if (needed.length > 0) await onRemoveFromPackMany(needed, id) }
    setBulk(EMPTY_BULK_CHANGE)
    say(`${describeBulkChange(change, bulkNames).join('. ')}. Applied to ${scenesLabel(sceneNames(list))}.`)
  }, `Changes to ${scenesLabel(sceneNames(pending.targets))} were not all applied.`)
  /** A change to several scenes asks first, and so does archiving; one scene is changed at once. */
  const requestBulk = () => {
    if (checkedPresets.length === 0 || busy || isBulkChangeEmpty(bulk) || Object.keys(bulkProblems).length > 0) return
    const pending = { change: bulk, targets: checkedPresets }
    if (checkedPresets.length > 1 || bulk.status === 'archived') setConfirmBulk(pending)
    else void applyBulk(pending)
  }

  const moveSelection = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    if ((event.target as HTMLElement).closest('input, textarea, select')) return
    event.preventDefault()
    const index = visible.findIndex(preset => preset.record.id === selectedId)
    const next = visible[Math.min(visible.length - 1, Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)))]
    if (next) { setSelectedId(next.record.id); rowWindow.ensureVisible(visible.indexOf(next)) }
  }
  const onRootKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); if (changedPresets.length > 0 && !busy) void saveAll() }
    else if (event.key === 'Escape' && checked.size > 0 && !confirm) setChecked(new Set())
  }

  const openScene = (id: string) => { setSelectedId(id); setSceneTab('overview'); setDrawerMode('scene') }
  const closeDrawer = () => setDrawerMode(null)
  const cardProps = (preset: AdminPreset) => ({
    preset, shown: shownFor(preset), active: preset.record.id === selectedId, checked: checked.has(preset.record.id), changed: changedIds.has(preset.record.id),
    onSelect: () => openScene(preset.record.id), onToggleChecked: () => toggleChecked(preset.record.id),
  })
  const toggleAllVisible = () => setChecked(current => { const next = new Set(current); for (const preset of visible) { if (allVisibleChecked) next.delete(preset.record.id); else next.add(preset.record.id) } return next })
  const traitLabelsFor = (preset: AdminPreset) => sortTraits(traits).filter(trait => preset.traitIds.includes(trait.id)).map(trait => trait.label)
  const publishCount = targets.length
  const publishBlocked = targets.some(preset => Object.keys(validateEdit(currentEdit(preset, drafts))).length > 0)

  const filterCount = [filter.engine, filter.category, filter.packId, filter.traitId].filter(value => value !== ALL).length
  const clearFilters = () => patchFilter({ query: '', engine: ALL, category: ALL, packId: ALL, traitId: ALL })
  const problemTabs = [...new Set((Object.keys(problems) as (keyof EditProblems)[]).map(key => SCENE_PROBLEM_TAB[key]))]
  const bulkProps = { targets: checkedPresets, packs, traits, change: bulk, problems: bulkProblems, busy }

  const drawer = drawerMode === 'bulk' && checkedPresets.length > 0 ? (
    <AdminDrawer id={CATALOG_DETAILS_ID} label="Bulk edit" eyebrow="Bulk edit" title={`${checkedPresets.length} scene${checkedPresets.length === 1 ? '' : 's'} selected`} onClose={closeDrawer}
      footer={<><PresetCatalogBulkActions {...bulkProps} onApply={requestBulk} onReset={() => setBulk(EMPTY_BULK_CHANGE)} /><DrawerActions onClose={closeDrawer} /></>}>
      <PresetCatalogBulkEditor {...bulkProps} onChange={patchBulk} />
    </AdminDrawer>
  ) : drawerMode === 'scene' && selected && edit ? (
    <AdminDrawer id={CATALOG_DETAILS_ID} label="Scene details" eyebrow="Scene Catalog" title={shownFor(selected).name} onClose={closeDrawer} tabs={SCENE_TABS} tab={sceneTab} onTab={setSceneTab}
      footer={<>
        {problemTabs.length > 0 && <p className="adm-field-error" role="status">Fix the {problemTabs.map(id => SCENE_TABS.find(entry => entry.id === id)!.label).join(' and ')} tab before saving.</p>}
        <DrawerActions onClose={closeDrawer}>
          <IconChipButton labeled tone="primary" disabled={busy || !changedIds.has(selected.record.id) || problemTabs.length > 0} onClick={saveSelected}>Save changes</IconChipButton>
        </DrawerActions>
      </>}>
      {sceneTab === 'overview' && <PresetCatalogSummary key={`summary:${selected.record.id}`} preset={selected} shown={shownFor(selected)} packs={packs} traits={traits} changed={changedIds.has(selected.record.id)} active={active} />}
      <PresetCatalogInspector
        key={`inspector:${selected.record.id}`} tab={sceneTab} preset={selected} shown={shownFor(selected)} edit={edit} problems={problems} busy={busy} packs={packs} traits={traits}
        onPatch={patchEdit}
        onAddToPack={packId => assign(selected, name => `${name} added to pack ${packLabel(packId)}.`, name => `${name} was not added to pack ${packLabel(packId)}.`, () => onAddToPack(selected, packId))}
        onRemoveFromPack={packId => assign(selected, name => `${name} removed from pack ${packLabel(packId)}.`, name => `${name} was not removed from pack ${packLabel(packId)}.`, () => onRemoveFromPack(selected, packId))}
        onAddTrait={traitId => assign(selected, name => `Trait ${traitLabel(traitId)} added to ${name}.`, name => `Trait ${traitLabel(traitId)} was not added to ${name}.`, () => onAddTrait(selected, traitId))}
        onRemoveTrait={traitId => assign(selected, name => `Trait ${traitLabel(traitId)} removed from ${name}.`, name => `Trait ${traitLabel(traitId)} was not removed from ${name}.`, () => onRemoveTrait(selected, traitId))}
      />
    </AdminDrawer>
  ) : null

  return (
    <div className="adm-surface adm-pc" role="region" aria-label="Scene catalog" onKeyDown={onRootKeyDown}>
      {active && <AdminHeaderActions>
        <HeaderIconKey label={`Save changes${changedPresets.length > 0 ? ` (${changedPresets.length})` : ''}`} icon={<HeaderActionIcon action="save" />} disabled={busy || changedPresets.length === 0} onClick={() => void saveAll()} />
        <HeaderIconKey label={publishCount > 1 ? `Publish ${publishCount} scenes` : 'Publish scene'} icon={<AppIcon kind="upload" size={12} color="currentColor" aria-hidden="true" />} disabled={busy || publishCount === 0 || publishBlocked} onClick={() => requestStatus(targets, 'published')} />
        <HeaderIconKey label="Reset to shipped" title="Remove every saved change to the open scene and show what the app ships" icon={<HeaderActionIcon action="restore" />} disabled={busy || !selected?.row} onClick={resetSelectedToShipped} />
        <HeaderIconKey label="Discard unsaved changes" icon={<HeaderActionIcon action="reset" />} danger disabled={busy || changedPresets.length === 0} onClick={discardAll} />
      </AdminHeaderActions>}
      {section}
      <AdminPage crumb="Scene Catalog" title="Scene Catalog" description="Manage the scenes the app ships, across every engine." drawer={drawer}
        footer={<span className="adm-count" role="status" aria-live="polite"><strong>{visible.length.toLocaleString()}</strong> of {presets.length.toLocaleString()} scenes</span>}>
        <UnderlineTabs ariaLabel="Filter by status" activeTab={filter.status} onChange={value => patchFilter({ status: value })} className="adm-view-tabs dv-underline-tabs--wrap"
          tabs={STATUS_FILTERS.map(option => ({ id: option.value, label: option.value === ALL ? 'All scenes' : option.label }))} />
        <div className="adm-toolbar">
          <LibrarySearchRow value={filter.query} onChange={value => patchFilter({ query: value })} placeholder="Search scenes" label="Search scenes" clearable className="adm-search" />
          <FiltersButton open={filtersOpen} count={filterCount} controls="adm-scene-filters" onToggle={() => setFiltersOpen(value => !value)} />
          <div className="adm-toolbar-end">
            <SortControl id="adm-sort" label="Sort scenes" value={sort} options={SORTS} direction={direction} onChange={value => setSort(value as PresetSortKey)} onDirection={() => setDirection(current => (current === 'asc' ? 'desc' : 'asc'))} />
            <LibraryViewToggle view={view} onChange={setView} />
          </div>
        </div>
        {filtersOpen && (
          <div className="adm-filterbox" id="adm-scene-filters">
            <UnderlineDropdown id="adm-engine" value={filter.engine} onChange={value => patchFilter({ engine: value })} ariaLabel="Filter by engine" menuLabel="Engine" title="Engine" size="dense" menuWidth={190} showDescriptions={false}
              options={[{ value: ALL, label: 'All Engines' }, ...engines.map(engine => ({ value: engine, label: engine }))]} />
            <UnderlineDropdown id="adm-category" value={filter.category} onChange={value => patchFilter({ category: value })} ariaLabel="Filter by category" menuLabel="Category" title="Category" size="dense" menuWidth={190} showDescriptions={false}
              options={[{ value: ALL, label: 'All Categories' }, ...categories.map(category => ({ value: category, label: category }))]} />
            <UnderlineDropdown id="adm-pack" value={filter.packId} onChange={value => patchFilter({ packId: value })} ariaLabel="Filter by pack" menuLabel="Pack" title="Pack" size="dense" menuWidth={190} showDescriptions={false}
              options={[{ value: ALL, label: 'All Packs' }, { value: NO_PACK, label: 'No Pack' }, ...packs.map(pack => ({ value: pack.id, label: pack.name }))]} />
            <UnderlineDropdown id="adm-trait" value={filter.traitId} onChange={value => patchFilter({ traitId: value })} ariaLabel="Filter by trait" menuLabel="Trait" title="Trait" size="dense" menuWidth={190} showDescriptions={false}
              options={[{ value: ALL, label: 'All Traits' }, { value: NO_TRAIT, label: 'No Trait' }, ...sortTraits(traits).map(trait => ({ value: trait.id, label: trait.label }))]} />
            <IconChipButton labeled disabled={filterCount === 0 && !filter.query} onClick={clearFilters}>Clear filters</IconChipButton>
          </div>
        )}
        {(checkedPresets.length > 0 || view === 'grid') && (
          <div className="adm-selection-row">
            <span className="adm-selection">
              {checkedPresets.length > 0 && <span className="adm-selection-count" role="status"><strong>{checkedPresets.length.toLocaleString()}</strong> selected</span>}
              {checkedPresets.length > 0 && <IconChipButton labeled tone="primary" icon={<AppIcon kind="edit" size={12} color="currentColor" aria-hidden="true" />} disabled={busy} onClick={() => setDrawerMode('bulk')}>Edit selected</IconChipButton>}
              {checkedPresets.length > 0 && <IconChipButton labeled disabled={busy} onClick={() => setChecked(new Set())}>Clear selection</IconChipButton>}
              {view === 'grid' && !allVisibleChecked && <IconChipButton labeled disabled={visible.length === 0} icon={<AppIcon kind="checklist" size={16} color="currentColor" aria-hidden="true" />} onClick={toggleAllVisible}>Select all shown</IconChipButton>}
            </span>
          </div>
        )}
        <div className="adm-table-wrap adm-list" aria-live="polite" onKeyDown={moveSelection} ref={rowWindow.wrapRef}>
          {visible.length === 0 ? <div className="pmv-empty">No scenes match.</div> : view === 'grid'
            ? <div className="adm-grid">{visible.map(preset => <AdminPresetTile key={preset.record.id} {...cardProps(preset)} />)}</div>
            : (
              <table className="adm-table adm-preset-table">
                <thead>
                  <tr>
                    <th scope="col" className="adm-cell-check">
                      <input className="adm-checkbox" type="checkbox" checked={allVisibleChecked} ref={node => { if (node) node.indeterminate = !allVisibleChecked && visible.some(preset => checked.has(preset.record.id)) }}
                        onChange={toggleAllVisible} aria-label="Select all shown scenes for bulk actions" />
                    </th>
                    <th scope="col">Scene</th><th scope="col" className="adm-col-engine">Engine</th><th scope="col" className="adm-col-category">Category</th><th scope="col" className="adm-col-status">Status</th><th scope="col" className="adm-col-traits">Traits</th><th scope="col" className="adm-col-actions"><span className="adm-visually-hidden">Details</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rowWindow.topPad > 0 && <tr className="adm-row-spacer" aria-hidden="true" style={{ height: rowWindow.topPad }}><td colSpan={7} /></tr>}
                  {visible.slice(rowWindow.first, rowWindow.last).map(preset => <AdminPresetTableRow key={preset.record.id} {...cardProps(preset)} traitLabels={traitLabelsFor(preset)} detailsShown={drawerMode === 'scene' && preset.record.id === selectedId} />)}
                  {rowWindow.bottomPad > 0 && <tr className="adm-row-spacer" aria-hidden="true" style={{ height: rowWindow.bottomPad }}><td colSpan={7} /></tr>}
                </tbody>
              </table>
            )}
        </div>
      </AdminPage>
      {active && confirm && createPortal(
        <ConfirmDialog
          title={confirm.status === 'archived' ? `Archive ${confirm.targets.length === 1 ? shownFor(confirm.targets[0]!).name : `${confirm.targets.length} scenes`}?` : confirm.status === 'published' ? `Publish ${confirm.targets.length} scenes?` : `Set ${confirm.targets.length} scenes to ${STATUS_LABELS[confirm.status].toLowerCase()}?`}
          message={confirm.status === 'archived' ? 'Archived scenes are marked as retired for the store. Their saved name, description, category, tags and order stay as they are.' : `This saves the status of ${confirm.targets.length} scenes, together with any unsaved changes to them.`}
          confirmLabel={confirm.status === 'archived' ? 'Archive' : confirm.status === 'published' ? 'Publish' : `Set to ${STATUS_LABELS[confirm.status]}`} danger={confirm.status === 'archived'} confirmTone={confirm.status === 'archived' ? 'default' : 'primary'} iconTone="neutral"
          busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => { const pending = confirm; setConfirm(null); void applyStatus(pending.targets, pending.status) }}
        />, document.body
      )}
      {active && confirmBulk && createPortal(
        <ConfirmDialog
          title={`Apply these changes to ${confirmBulk.targets.length === 1 ? shownFor(confirmBulk.targets[0]!).name : `${confirmBulk.targets.length} scenes`}?`}
          message={<>{describeBulkChange(confirmBulk.change, bulkNames).map(line => <span key={line} style={{ display: 'block' }}>{line}</span>)}<span style={{ display: 'block', marginTop: 8 }}>Everything is saved at once, together with any unsaved changes to these scenes. Scenes that already have a value are left as they are.</span></>}
          confirmLabel="Apply" danger={confirmBulk.change.status === 'archived'} confirmTone={confirmBulk.change.status === 'archived' ? 'default' : 'primary'} iconTone="neutral"
          busy={busy} onCancel={() => setConfirmBulk(null)} onConfirm={() => { const pending = confirmBulk; setConfirmBulk(null); void applyBulk(pending) }}
        />, document.body
      )}
    </div>
  )
}
