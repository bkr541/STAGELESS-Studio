import { describe, expect, it } from 'vitest'
import type { PresetManagerRecord } from '../../../components/vyzualz/presetManager/presetManagerCatalog'
import type { PresetMetadataRow } from '../../presetCatalog/presetMetadata'
import {
  ALL, NO_PACK, NO_TRAIT, STATUS_DESCRIPTIONS, STATUS_LABELS, STATUS_ORDER, SWITCHED_OFF, buildAdminPresets, currentEdit, editFromPreset, filterAdminPresets, groupByEngine, groupByPack, isEditChanged, parseTags, rowFromEdit, rowWithStatus, sharedStatus, sortAdminPresets, statusCounts, validateEdit,
  type CatalogPack, type PackMember, type PresetFilter, type PresetTrait,
  EMPTY_BULK_CHANGE, applyBulkToEdit, describeBulkChange, isBulkChangeEmpty, validateBulkChange,
  defaultTraitIconKey, sortTraits, traitDraftFrom, traitIdFromLabel, traitPatchFromDraft, validateTrait,
} from './presetAdmin'

const record = (source: PresetManagerRecord['artwork'], sourceId: string, name: string, engineName: string, category = 'Light', tags: string[] = ['a']): PresetManagerRecord => ({
  id: `${source}:${sourceId}`, sourceId, name, description: `${name} description`, engineName, category, tags, artwork: source, activation: 'react',
  hasCamera: false, canIntegrateUserMedia: false, is3dEnvironment: false, sourceData: {},
})
const RECORDS = [record('cinema2', 'x', 'Xenon', 'Cinema'), record('cinema2', 'a', 'Alpha', 'Cinema', 'Dark'), record('canvas', 'c', 'Cube', 'CANVAS')]
const row = (engine: string, key: string, patch: Partial<PresetMetadataRow> = {}): PresetMetadataRow => ({
  engine_id: engine, preset_key: key, name: null, description: null, category: null, tags: null, display_order: null, publication_status: null,
  store_title: null, store_subtitle: null, store_cover_ref: null, store_preview_ref: null, ...patch,
})
const PACKS: CatalogPack[] = [{ id: 'p2', name: 'Second', description: null, display_order: 2 }, { id: 'p1', name: 'First', description: null, display_order: 1 }, { id: 'p3', name: 'Empty', description: null, display_order: 3 }]
const MEMBERS: PackMember[] = [{ pack_id: 'p1', engine_id: 'cinema2', preset_key: 'x', position: 1 }, { pack_id: 'p2', engine_id: 'cinema2', preset_key: 'x', position: 1 }, { pack_id: 'p2', engine_id: 'canvas', preset_key: 'c', position: 2 }]
const RECORDS_FOR_OFF_SWITCH = [record('cinema2', 'off', 'Offline', 'Cinema')]
const OFF_ROW = row('cinema2', 'off', { disabled: true, disabled_reason: 'being fixed', publication_status: 'published' })
const OPEN: PresetFilter = { query: '', engine: ALL, category: ALL, packId: ALL, traitId: ALL, status: ALL }
const names = (list: { name: string }[]) => list.map(item => item.name)

describe('admin preset catalog', () => {
  const presets = buildAdminPresets(RECORDS, [row('cinema2', 'a', { name: 'Alpha Prime', publication_status: 'draft', display_order: 3 })], MEMBERS)

  it('shows the shipped metadata with the admin\'s changes and the packs each preset is in', () => {
    expect(names(presets)).toEqual(['Xenon', 'Alpha Prime', 'Cube'])
    expect(presets[1]).toMatchObject({ category: 'Dark', status: 'draft', order: 3, packIds: [] })
    expect(presets[0]!.packIds).toEqual(['p1', 'p2'])
  })

  it('filters by search, engine, category, pack, no pack and status', () => {
    const find = (patch: Partial<PresetFilter>) => names(filterAdminPresets(presets, { ...OPEN, ...patch }))
    expect(find({ query: 'prime' })).toEqual(['Alpha Prime'])
    expect(find({ query: 'cinema2:x' })).toEqual(['Xenon'])
    expect(find({ engine: 'CANVAS' })).toEqual(['Cube'])
    expect(find({ category: 'Dark' })).toEqual(['Alpha Prime'])
    expect(find({ packId: 'p2' })).toEqual(['Xenon', 'Cube'])
    expect(find({ packId: NO_PACK })).toEqual(['Alpha Prime'])
    expect(find({ status: 'draft' })).toEqual(['Alpha Prime'])
    expect(find({ status: 'unset' })).toEqual(['Xenon', 'Cube'])
  })

  it('sorts by name, engine, category and the order the app uses', () => {
    expect(names(sortAdminPresets(presets, 'name'))).toEqual(['Alpha Prime', 'Cube', 'Xenon'])
    expect(names(sortAdminPresets(presets, 'engine'))).toEqual(['Cube', 'Alpha Prime', 'Xenon'])
    expect(names(sortAdminPresets(presets, 'category'))).toEqual(['Alpha Prime', 'Cube', 'Xenon'])
    expect(names(sortAdminPresets(presets, 'order'))).toEqual(['Xenon', 'Cube', 'Alpha Prime'])
  })

  it('groups by engine, and by pack with empty packs kept and unpacked presets last', () => {
    expect(groupByEngine(presets).map(group => [group.label, names(group.presets)])).toEqual([['Cinema', ['Xenon', 'Alpha Prime']], ['CANVAS', ['Cube']]])
    expect(groupByPack(presets, PACKS).map(group => [group.label, names(group.presets)])).toEqual([
      ['First', ['Xenon']], ['Second', ['Xenon', 'Cube']], ['Empty', []], ['No pack', ['Alpha Prime']],
    ])
  })

  it('parses tags: trimmed, de-duplicated, empties dropped', () => {
    expect(parseTags(' neon, , Glow,neon ,')).toEqual(['neon', 'Glow'])
  })

  it('stores only what differs from the shipped metadata, and nothing at all when nothing does', () => {
    const edit = editFromPreset(buildAdminPresets(RECORDS, [], [])[0]!)
    expect(rowFromEdit(RECORDS[0]!, edit)).toBeNull()
    expect(rowFromEdit(RECORDS[0]!, { ...edit, name: 'Renamed', tagsText: 'a, b', orderText: '-2', status: 'published', storeTitle: 'Store' })).toMatchObject({
      engine_id: 'cinema2', preset_key: 'x', name: 'Renamed', description: null, category: null, tags: ['a', 'b'], display_order: -2, publication_status: 'published', store_title: 'Store',
    })
    // Clearing every tag is a change, because the shipped preset has one.
    expect(rowFromEdit(RECORDS[0]!, { ...edit, tagsText: '' })?.tags).toEqual([])
  })

  it('rejects an empty name, a bad order and too many or too long tags', () => {
    const edit = editFromPreset(presets[0]!)
    expect(validateEdit(edit)).toEqual({})
    expect(validateEdit({ ...edit, name: ' ' }).name).toBeTruthy()
    expect(validateEdit({ ...edit, orderText: '1.5' }).order).toBeTruthy()
    expect(validateEdit({ ...edit, orderText: '999999' }).order).toBeTruthy()
    expect(validateEdit({ ...edit, tagsText: Array.from({ length: 33 }, (_, index) => `t${index}`).join(',') }).tags).toBeTruthy()
    expect(validateEdit({ ...edit, tagsText: 'x'.repeat(41) }).tags).toBeTruthy()
  })

  it('counts presets by status for the filter chips', () => {
    expect(statusCounts(presets)).toEqual({ all: 3, unset: 2, designing: 0, draft: 1, published: 0, archived: 0, off: 0 })
    expect(statusCounts([])).toEqual({ all: 0, unset: 0, designing: 0, draft: 0, published: 0, archived: 0, off: 0 })
  })

  it('tells a changed draft from an unchanged one, ignoring spacing', () => {
    const preset = presets[0]!, edit = editFromPreset(preset)
    expect(isEditChanged(preset, undefined)).toBe(false)
    expect(isEditChanged(preset, edit)).toBe(false)
    expect(isEditChanged(preset, { ...edit, name: `  ${edit.name} `, tagsText: ` ${edit.tagsText} ,`, orderText: ' ' })).toBe(false)
    expect(isEditChanged(preset, { ...edit, status: 'published' })).toBe(true)
    expect(isEditChanged(preset, { ...edit, tagsText: 'a, b' })).toBe(true)
  })

  it('shows the unsaved draft when there is one and what is stored otherwise', () => {
    const preset = presets[0]!, draft = { ...editFromPreset(preset), name: 'Draft name' }
    expect(currentEdit(preset, {}).name).toBe('Xenon')
    expect(currentEdit(preset, { [preset.record.id]: draft }).name).toBe('Draft name')
  })

  it('builds the row that saves a status, keeping the unsaved draft of the other fields', () => {
    const preset = presets[0]!
    expect(rowWithStatus(preset, 'published')).toMatchObject({ engine_id: 'cinema2', preset_key: 'x', publication_status: 'published', name: null })
    expect(rowWithStatus(preset, 'published', { ...editFromPreset(preset), name: 'Renamed', status: 'draft' })).toMatchObject({ publication_status: 'published', name: 'Renamed' })
    // Setting a preset back to "Not set" with nothing else changed leaves no row at all.
    expect(rowWithStatus(preset, '')).toBeNull()
    expect(rowWithStatus(presets[1]!, '')).toMatchObject({ name: 'Alpha Prime', publication_status: null, display_order: 3 })
  })

  it('reports the status a selection shares, or mixed', () => {
    expect(sharedStatus([presets[0]!, presets[2]!])).toBe('unset')
    expect(sharedStatus([presets[1]!])).toBe('draft')
    expect(sharedStatus([presets[0]!, presets[1]!])).toBe('mixed')
  })

  it('has Designing among the statuses, with a one-sentence meaning for every status, in the order they are offered', () => {
    expect(STATUS_ORDER).toEqual(['', 'designing', 'draft', 'published', 'archived'])
    expect(STATUS_LABELS.designing).toBe('Designing')
    for (const value of STATUS_ORDER) {
      const sentence = STATUS_DESCRIPTIONS[value || 'unset']
      expect(sentence.endsWith('.')).toBe(true); expect(sentence.split('. ')).toHaveLength(1); expect(sentence.length).toBeLessThan(90)
    }
    const designing = buildAdminPresets(RECORDS, [row('cinema2', 'a', { publication_status: 'designing' })], MEMBERS)
    expect(designing[1]).toMatchObject({ status: 'designing' })
    expect(statusCounts(designing).designing).toBe(1)
  })

  it('stores the off switch with its note, keeps the status, and treats "off" like an unchanged column', () => {
    const [preset] = buildAdminPresets(RECORDS_FOR_OFF_SWITCH, [], [])
    const edit = { ...editFromPreset(preset!), disabled: true, disabledReason: '  being fixed  ' }
    expect(rowFromEdit(preset!.record, edit)).toMatchObject({ disabled: true, disabled_reason: 'being fixed', publication_status: null })
    expect(rowFromEdit(preset!.record, { ...edit, disabled: false })).toBeNull()
    expect(rowFromEdit(preset!.record, { ...edit, disabled: false, status: 'published' })).toMatchObject({ disabled: false, disabled_reason: null, publication_status: 'published' })
    expect(validateEdit({ ...edit, disabledReason: 'x'.repeat(281) }).disabledReason).toBe('At most 280 characters.')
  })

  it('finds switched-off presets with their own filter and counts them', () => {
    const presets = buildAdminPresets(RECORDS_FOR_OFF_SWITCH, [{ ...OFF_ROW }], [])
    expect(presets[0]!.disabled).toBe(true)
    expect(filterAdminPresets(presets, { ...OPEN, status: SWITCHED_OFF })).toHaveLength(1)
    expect(statusCounts(presets).off).toBe(1)
  })
})

describe('traits', () => {
  const trait = (patch: Partial<PresetTrait> = {}): PresetTrait => ({ id: 'world', label: '3D World', description: 'A real 3D space.', icon_key: 'trait-world', trait_group: 'Look', display_order: 30, active: true, ...patch })

  it('lists a scene\'s traits from the assignments, by the scene\'s engine and id', () => {
    const built = buildAdminPresets(RECORDS, [], [], [{ engine_id: 'cinema2', preset_key: 'x', trait_id: 'world' }, { engine_id: 'cinema2', preset_key: 'x', trait_id: 'custom-text' }])
    expect(built[0]!.traitIds).toEqual(['world', 'custom-text'])
    expect(built[1]!.traitIds).toEqual([])
    expect(buildAdminPresets(RECORDS, [], [])[0]!.traitIds).toEqual([])
  })

  it('filters scenes by a trait, and finds the ones with no trait yet', () => {
    const built = buildAdminPresets(RECORDS, [], [], [{ engine_id: 'cinema2', preset_key: 'x', trait_id: 'world' }])
    expect(filterAdminPresets(built, { ...OPEN, traitId: 'world' }).map(item => item.record.sourceId)).toEqual(['x'])
    expect(filterAdminPresets(built, { ...OPEN, traitId: 'custom-text' })).toHaveLength(0)
    expect(filterAdminPresets(built, { ...OPEN, traitId: NO_TRAIT }).map(item => item.record.sourceId)).not.toContain('x')
    expect(filterAdminPresets(built, { ...OPEN, traitId: NO_TRAIT })).toHaveLength(built.length - 1)
    expect(filterAdminPresets(built, OPEN)).toHaveLength(built.length)
  })

  it('orders the master list by display order, then label', () => {
    expect(sortTraits([trait({ id: 'b', label: 'B', display_order: 2 }), trait({ id: 'a2', label: 'Zed', display_order: 1 }), trait({ id: 'a1', label: 'Alpha', display_order: 1 })]).map(item => item.id)).toEqual(['a1', 'a2', 'b'])
  })

  it('makes a key from a label that satisfies the database rule, or nothing when it cannot', () => {
    expect(traitIdFromLabel('Custom 3D Model')).toBe('custom-3d-model')
    expect(traitIdFromLabel('Build & Drop')).toBe('build-and-drop')
    expect(traitIdFromLabel('  Lyric   Reactive!! ')).toBe('lyric-reactive')
    expect(traitIdFromLabel('3D World')).toBe('trait-3d-world')
    expect(traitIdFromLabel('!!!')).toBe('')
    expect(traitIdFromLabel('x'.repeat(60))).toBe('x'.repeat(40))
    expect(defaultTraitIconKey('custom-text')).toBe('trait-custom-text')
    expect(defaultTraitIconKey('trait-3d-world')).toBe('trait-3d-world')
    expect(defaultTraitIconKey('')).toBe('')
  })

  it('validates a draft against the database limits', () => {
    const draft = traitDraftFrom(trait())
    expect(validateTrait(draft)).toEqual({})
    expect(validateTrait({ ...draft, label: ' ' }).label).toBeTruthy()
    expect(validateTrait({ ...draft, label: 'x'.repeat(41) }).label).toBeTruthy()
    expect(validateTrait({ ...draft, description: 'x'.repeat(281) }).description).toBeTruthy()
    expect(validateTrait({ ...draft, iconKey: 'Trait World' }).iconKey).toBeTruthy()
    expect(validateTrait({ ...draft, iconKey: '' }).iconKey).toBeTruthy()
    expect(validateTrait({ ...draft, group: 'x'.repeat(41) }).group).toBeTruthy()
    expect(validateTrait({ ...draft, orderText: '1.5' }).order).toBeTruthy()
    expect(validateTrait({ ...draft, orderText: '100001' }).order).toBeTruthy()
  })

  it('sends only what changed, ignoring spacing, and clears an emptied description or group', () => {
    const current = trait()
    expect(traitPatchFromDraft(current, traitDraftFrom(current))).toEqual({})
    expect(traitPatchFromDraft(current, { ...traitDraftFrom(current), label: '  3D World ', group: ' Look ' })).toEqual({})
    expect(traitPatchFromDraft(current, { ...traitDraftFrom(current), label: '3D Space', iconKey: 'trait-space', orderText: '5' })).toEqual({ label: '3D Space', icon_key: 'trait-space', display_order: 5 })
    expect(traitPatchFromDraft(current, { ...traitDraftFrom(current), description: ' ', group: '' })).toEqual({ description: null, trait_group: null })
  })
})

describe('bulk editing', () => {
  const edit = editFromPreset(buildAdminPresets(RECORDS, [row('cinema2', 'a', { category: 'Old', tags: ['x', 'y'], display_order: 4, publication_status: 'published' })], [])[0]!)

  it('starts empty, and any field that is set makes it non-empty', () => {
    expect(isBulkChangeEmpty(EMPTY_BULK_CHANGE)).toBe(true)
    expect(isBulkChangeEmpty({ ...EMPTY_BULK_CHANGE, category: '  ' })).toBe(true)
    for (const patch of [{ status: 'draft' as const }, { switchedOff: 'on' as const }, { category: 'A' }, { orderText: '1' }, { tagsAdd: ['t'] }, { traitsRemove: ['w'] }, { packsAdd: ['p'] }]) expect(isBulkChangeEmpty({ ...EMPTY_BULK_CHANGE, ...patch })).toBe(false)
  })

  it('leaves a scene as it is for every field left unchanged', () => {
    expect(applyBulkToEdit(edit, EMPTY_BULK_CHANGE)).toEqual(edit)
  })

  it('sets status, category and order, and clears the status with "unset"', () => {
    const next = applyBulkToEdit(edit, { ...EMPTY_BULK_CHANGE, status: 'archived', category: ' 3D ', orderText: ' 9 ' })
    expect([next.status, next.category, next.orderText]).toEqual(['archived', '3D', '9'])
    expect(applyBulkToEdit(edit, { ...EMPTY_BULK_CHANGE, status: 'unset' }).status).toBe('')
  })

  it('switches scenes off with a note (keeping their own note when none is given) and back on', () => {
    expect(applyBulkToEdit(edit, { ...EMPTY_BULK_CHANGE, switchedOff: 'off', disabledReason: ' fixing ' })).toMatchObject({ disabled: true, disabledReason: 'fixing' })
    expect(applyBulkToEdit({ ...edit, disabledReason: 'own note' }, { ...EMPTY_BULK_CHANGE, switchedOff: 'off' })).toMatchObject({ disabled: true, disabledReason: 'own note' })
    expect(applyBulkToEdit({ ...edit, disabled: true }, { ...EMPTY_BULK_CHANGE, switchedOff: 'on' }).disabled).toBe(false)
  })

  it('adds and removes tags without losing the ones a scene already has', () => {
    expect(applyBulkToEdit({ ...edit, tagsText: 'x, y' }, { ...EMPTY_BULK_CHANGE, tagsAdd: ['z', 'x'], tagsRemove: ['y'] }).tagsText).toBe('x, z')
  })

  it('validates the order, the note, and values that are both added and removed', () => {
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, orderText: 'abc' }).order).toBe('Use a whole number.')
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, orderText: '100001' }).order).toBe('Between -100,000 and 100,000.')
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, orderText: '-5' })).toEqual({})
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, disabledReason: 'x'.repeat(281) }).disabledReason).toBeDefined()
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, tagsAdd: ['a'], tagsRemove: ['a'] }).tags).toBeDefined()
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, traitsAdd: ['a'], traitsRemove: ['a'] }).traits).toBeDefined()
    expect(validateBulkChange({ ...EMPTY_BULK_CHANGE, packsAdd: ['a'], packsRemove: ['a'] }).packs).toBeDefined()
  })

  it('describes the change in plain sentences, using names rather than ids', () => {
    const lines = describeBulkChange({ ...EMPTY_BULK_CHANGE, status: 'draft', category: '3D', traitsAdd: ['world'], packsRemove: ['p1'], tagsAdd: ['neon'] }, { traits: new Map([['world', '3D World']]), packs: new Map([['p1', 'Starters']]) })
    expect(lines).toEqual(['Status: Draft', 'Category: 3D', 'Add traits: 3D World', 'Add tags: neon', 'Remove from packs: Starters'])
  })
})
