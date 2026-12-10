import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePresetMetadataStore } from './presetMetadataStore'
import type { PresetTrait } from './presetTraits'

const db = vi.hoisted(() => ({ responses: {} as Record<string, { data: unknown; error: unknown }>, from: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabaseConfigured: true, supabase: { from: db.from } }))

const trait = (id: string, display_order: number, active = true): PresetTrait =>
  ({ id, label: id, description: null, icon_key: `trait-${id}`, trait_group: null, display_order, active })
const traits = [trait('text', 20), trait('shader', 10), trait('hidden', 0, false)]
const assignments = ['text', 'shader', 'hidden', 'missing', 'text'].map(trait_id => ({ engine_id: 'canvas', preset_key: 'shared-id', trait_id }))

beforeEach(() => {
  usePresetMetadataStore.setState({ status: 'idle', rows: [], index: new Map(), traitsByPreset: new Map() })
  db.responses = {
    preset_catalog_metadata: { data: [], error: null },
    preset_traits: { data: traits, error: null },
    preset_trait_assignments: { data: assignments, error: null },
  }
  db.from.mockReset().mockImplementation((table: string) => ({ select: vi.fn(async () => db.responses[table]) }))
})

describe('scene trait catalog loading', () => {
  it('loads assigned active traits once, in catalog order, using the owning engine and scene key', async () => {
    await usePresetMetadataStore.getState().load()
    const state = usePresetMetadataStore.getState()
    expect(state.status).toBe('ready')
    expect(state.traitsByPreset.get('canvas:shared-id')?.map(item => item.id)).toEqual(['shader', 'text'])
    expect(state.traitsByPreset.has('cinema2:shared-id')).toBe(false)
    expect(db.from.mock.calls.map(([table]) => table)).toEqual(['preset_catalog_metadata', 'preset_traits', 'preset_trait_assignments'])
  })

  it('retains the last trait snapshot when an optional trait table cannot be read', async () => {
    usePresetMetadataStore.getState().setTraits(traits, assignments)
    const previous = usePresetMetadataStore.getState().traitsByPreset
    db.responses.preset_traits = { data: null, error: { message: 'Missing table or offline' } }
    await usePresetMetadataStore.getState().load()
    expect(usePresetMetadataStore.getState().traitsByPreset).toBe(previous)
    expect(usePresetMetadataStore.getState().status).toBe('ready')
  })

  it('clears stale trait icons when the server returns no assignments', async () => {
    usePresetMetadataStore.getState().setTraits(traits, assignments)
    db.responses.preset_trait_assignments = { data: [], error: null }
    await usePresetMetadataStore.getState().load()
    expect(usePresetMetadataStore.getState().traitsByPreset.size).toBe(0)
  })
})
