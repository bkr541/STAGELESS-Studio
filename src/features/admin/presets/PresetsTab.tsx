import { useCallback, useEffect, useMemo, useState } from 'react'
import { WorkspaceSurface } from '../../../components/vyzualz/layout/FloatingWorkspace'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { DrawerNotice } from '../../../components/vyzualz/shared/DrawerNotice'
import { UnderlineTabs } from '../../../components/vyzualz/react/controls/UnderlineTabs'
import { PRESET_MANAGER_PRESETS } from '../../../components/vyzualz/presetManager/presetManagerCatalog'
import type { PresetMetadataRow } from '../../presetCatalog/presetMetadata'
import { buildAdminPresets, recordKey, type AdminPreset, type CatalogPack, type CatalogPackEdit, type PackMember, type PresetTrait, type PresetTraitEdit, type TraitAssignment } from './presetAdmin'
import { PackPane } from './PackPane'
import { PresetCatalogPane, type SaveManyResult } from './PresetCatalogPane'
import { TraitPane, type NewTrait } from './TraitPane'
import { addPackMember, addPackMembers, addTraitAssignment, addTraitAssignments, createPack, createTrait, deletePack, deleteTrait, deleteTraits, loadPackMembers, loadPacks, loadPresetMetadata, loadTraitAssignments, loadTraits, movePackMember, removePackMember, removePackMembers, removeTraitAssignment, removeTraitAssignments, savePresetMetadata, updatePack, updateTrait, uploadPackArtwork } from './presetsApi'

type Section = 'presets' | 'packs' | 'traits'

/**
 * Preset Catalog Manager: the presets the app ships, across every engine, with their metadata and the packs they are in. It edits existing presets and
 * packs only; nothing here uploads, downloads or distributes a preset file.
 */
export function PresetsTab() {
  const [section, setSection] = useState<Section>('presets')
  const [rows, setRows] = useState<readonly PresetMetadataRow[]>([])
  const [packs, setPacks] = useState<readonly CatalogPack[]>([])
  const [members, setMembers] = useState<readonly PackMember[]>([])
  const [traits, setTraits] = useState<readonly PresetTrait[]>([])
  const [traitAssignments, setTraitAssignments] = useState<readonly TraitAssignment[]>([])
  // The catalog still opens when traits cannot be read (for example before migration 0074 is applied); the Traits tab says why.
  const [traitsUnavailable, setTraitsUnavailable] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setStatus('loading'); setError(null)
    Promise.all([loadPresetMetadata(), loadPacks(), loadPackMembers(), loadTraits().then(list => ({ list, error: null as string | null }), (reason: Error) => ({ list: [] as PresetTrait[], error: reason.message })), loadTraitAssignments().catch(() => [] as TraitAssignment[])])
      .then(([metadata, packRows, memberRows, traitResult, assignmentRows]) => {
        setRows(metadata); setPacks(packRows); setMembers(memberRows)
        setTraits(traitResult.list); setTraitsUnavailable(traitResult.error); setTraitAssignments(traitResult.error ? [] : assignmentRows)
        setStatus('ready')
      })
      .catch((reason: Error) => { setError(reason.message); setStatus('error') })
  }, [])
  useEffect(load, [load])

  const presets = useMemo(() => buildAdminPresets(PRESET_MANAGER_PRESETS, rows, members, traitAssignments), [rows, members, traitAssignments])

  const nextPosition = (packId: string) => members.filter(member => member.pack_id === packId).reduce((max, member) => Math.max(max, member.position), 0) + 1
  const handlers = {
    onSave: async (preset: AdminPreset, row: PresetMetadataRow | null) => {
      const key = recordKey(preset.record)
      setRows(await savePresetMetadata(key.engine_id, key.preset_key, row, rows))
    },
    /**
     * Saves several presets one after another, each on top of the rows the one before left. It never throws: it says how many were saved and, if one failed,
     * why, so the list can show exactly where it stopped and keep the ones that went through.
     */
    onSaveMany: async (changes: readonly { preset: AdminPreset; row: PresetMetadataRow | null }[]): Promise<SaveManyResult> => {
      let current = rows
      let saved = 0
      let error: string | undefined
      try {
        for (const { preset, row } of changes) {
          const key = recordKey(preset.record)
          current = await savePresetMetadata(key.engine_id, key.preset_key, row, current)
          saved += 1
        }
      } catch (reason) {
        error = reason instanceof Error ? reason.message : 'That did not work.'
      }
      if (saved > 0) setRows(current)
      return error ? { saved, error } : { saved }
    },
    onAddToPack: async (preset: AdminPreset, packId: string) => {
      const key = recordKey(preset.record)
      const added = await addPackMember({ pack_id: packId, ...key, position: nextPosition(packId) })
      setMembers(current => [...current, added])
    },
    onRemoveFromPack: async (preset: AdminPreset, packId: string) => {
      const key = recordKey(preset.record)
      await removePackMember(packId, key.engine_id, key.preset_key)
      setMembers(current => current.filter(member => !(member.pack_id === packId && member.engine_id === key.engine_id && member.preset_key === key.preset_key)))
    },
    /** Adds the scenes that are not in the pack yet, in one request, each at the end in the order given. */
    onAddToPackMany: async (list: readonly AdminPreset[], packId: string) => {
      const start = nextPosition(packId)
      const added = list.map((preset, index) => ({ pack_id: packId, ...recordKey(preset.record), position: start + index }))
      await addPackMembers(added)
      setMembers(current => [...current, ...added.filter(item => !current.some(member => member.pack_id === packId && member.engine_id === item.engine_id && member.preset_key === item.preset_key))])
    },
    /** Takes the scenes that are in the pack out of it, one request per engine; what was removed before a failure stays removed. */
    onRemoveFromPackMany: async (list: readonly AdminPreset[], packId: string) => {
      const keys = list.map(preset => recordKey(preset.record))
      for (const engineId of [...new Set(keys.map(key => key.engine_id))]) {
        const presetKeys = keys.filter(key => key.engine_id === engineId).map(key => key.preset_key)
        await removePackMembers(packId, engineId, presetKeys)
        setMembers(current => current.filter(member => !(member.pack_id === packId && member.engine_id === engineId && presetKeys.includes(member.preset_key))))
      }
    },
  }
  const traitHandlers = {
    onAddTrait: async (preset: AdminPreset, traitId: string) => {
      const assignment = { ...recordKey(preset.record), trait_id: traitId }
      const added = await addTraitAssignment(assignment)
      setTraitAssignments(current => [...current, added])
    },
    onRemoveTrait: async (preset: AdminPreset, traitId: string) => {
      const assignment = { ...recordKey(preset.record), trait_id: traitId }
      await removeTraitAssignment(assignment)
      setTraitAssignments(current => current.filter(item => !(item.engine_id === assignment.engine_id && item.preset_key === assignment.preset_key && item.trait_id === traitId)))
    },
    /** Gives a trait to the scenes that lack it, in one request. */
    onAddTraitMany: async (list: readonly AdminPreset[], traitId: string) => {
      const added = list.map(preset => ({ ...recordKey(preset.record), trait_id: traitId }))
      await addTraitAssignments(added)
      setTraitAssignments(current => [...current, ...added.filter(item => !current.some(existing => existing.engine_id === item.engine_id && existing.preset_key === item.preset_key && existing.trait_id === traitId))])
    },
    /** Takes a trait off the scenes that have it, one request per engine; what was removed before a failure stays removed. */
    onRemoveTraitMany: async (list: readonly AdminPreset[], traitId: string) => {
      const keys = list.map(preset => recordKey(preset.record))
      for (const engineId of [...new Set(keys.map(key => key.engine_id))]) {
        const presetKeys = keys.filter(key => key.engine_id === engineId).map(key => key.preset_key)
        await removeTraitAssignments(engineId, traitId, presetKeys)
        setTraitAssignments(current => current.filter(item => !(item.engine_id === engineId && item.trait_id === traitId && presetKeys.includes(item.preset_key))))
      }
    },
  }
  const traitListHandlers = {
    onCreate: async (trait: NewTrait) => {
      const created = await createTrait(trait)
      setTraits(current => [...current, created])
      return created
    },
    onUpdate: async (id: string, patch: PresetTraitEdit) => {
      const saved = await updateTrait(id, patch)
      setTraits(current => current.map(trait => (trait.id === id ? saved : trait)))
    },
    onDelete: async (id: string) => {
      await deleteTrait(id)
      setTraits(current => current.filter(trait => trait.id !== id))
      setTraitAssignments(current => current.filter(item => item.trait_id !== id))
    },
    onDeleteMany: async (ids: readonly string[]) => {
      await deleteTraits(ids)
      setTraits(current => current.filter(trait => !ids.includes(trait.id)))
      setTraitAssignments(current => current.filter(item => !ids.includes(item.trait_id)))
    },
  }
  const packHandlers = {
    onCreate: async (name: string) => {
      const created = await createPack(name, packs.reduce((max, pack) => Math.max(max, pack.display_order), 0) + 1)
      setPacks(current => [...current, created])
      return created
    },
    onUpdate: async (id: string, patch: CatalogPackEdit) => {
      const saved = await updatePack(id, patch)
      setPacks(current => current.map(pack => (pack.id === id ? { ...saved, thumbnail_path: pack.thumbnail_path } : pack)))
    },
    onUploadArtwork: async (pack: CatalogPack, file: File) => {
      const saved = await uploadPackArtwork(pack, file)
      setPacks(current => current.map(item => item.id === pack.id ? { ...item, thumbnail_path: saved.thumbnail_path } : item))
    },
    onDelete: async (id: string) => {
      await deletePack(id)
      setPacks(current => current.filter(pack => pack.id !== id))
      setMembers(current => current.filter(member => member.pack_id !== id))
    },
    onAddMember: (packId: string, preset: AdminPreset) => handlers.onAddToPack(preset, packId),
    onRemoveMember: (packId: string, preset: AdminPreset) => handlers.onRemoveFromPack(preset, packId),
    onMoveMember: async (packId: string, preset: AdminPreset, direction: -1 | 1) => {
      const key = recordKey(preset.record)
      const ordered = members.filter(member => member.pack_id === packId).sort((a, b) => a.position - b.position)
      const index = ordered.findIndex(member => member.engine_id === key.engine_id && member.preset_key === key.preset_key)
      const other = ordered[index + direction]
      if (index < 0 || !other) return
      const mine = ordered[index]!
      // Swap the two positions (they are unique per pack by construction: new members take the next one).
      await Promise.all([movePackMember(packId, mine.engine_id, mine.preset_key, other.position), movePackMember(packId, other.engine_id, other.preset_key, mine.position)])
      setMembers(current => current.map(member => (member.pack_id !== packId ? member
        : member === mine ? { ...member, position: other.position } : member === other ? { ...member, position: mine.position } : member)))
    },
  }

  const sections = <UnderlineTabs ariaLabel="Scene catalog sections" activeTab={section} onChange={setSection} tabs={[{ id: 'presets', label: 'Scenes' }, { id: 'packs', label: 'Packs' }, { id: 'traits', label: 'Traits' }]} className="pmv-tabs vz-filter-tabs dv-underline-tabs--equal adm-subtabs" />
  const notices = <>
    {status === 'error' && <DrawerNotice tone="warning" title="The catalog could not be loaded" role="alert">{error} <IconChipButton onClick={load}>Try again</IconChipButton></DrawerNotice>}
    {status === 'loading' && <p className="adm-empty" role="status">Loading the catalog…</p>}
  </>

  if (status !== 'ready') {
    return (
      <WorkspaceSurface className="adm-surface adm-presets">
        {sections}
        {notices}
      </WorkspaceSurface>
    )
  }
  // One stationary catalog window; both content groups stay mounted so drafts survive tab switches.
  return (
    <WorkspaceSurface className="adm-surface adm-catalog-shell">
      {sections}
      <div className="adm-catalog-panels">
        <div className="adm-pane" data-active={section === 'presets'} aria-hidden={section !== 'presets'} ref={element => { element?.toggleAttribute('inert', section !== 'presets') }}>
          <PresetCatalogPane presets={presets} packs={packs} traits={traits} active={section === 'presets'} {...handlers} {...traitHandlers} />
        </div>
        <div className="adm-pane" data-active={section === 'packs'} aria-hidden={section !== 'packs'} ref={element => { element?.toggleAttribute('inert', section !== 'packs') }}>
          <PackPane presets={presets} packs={packs} members={members} active={section === 'packs'} {...packHandlers} />
        </div>
        <div className="adm-pane" data-active={section === 'traits'} aria-hidden={section !== 'traits'} ref={element => { element?.toggleAttribute('inert', section !== 'traits') }}>
          <TraitPane traits={traits} presets={presets} unavailable={traitsUnavailable} active={section === 'traits'} {...traitListHandlers} />
        </div>
      </div>
    </WorkspaceSurface>
  )
}
