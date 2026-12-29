/**
 * Settings > "Auto-enable BPM Sync": off means no scene turns BPM Sync on by itself, in any engine;
 * the user can still turn it on by hand, and switching the setting back on restores the authored toggles.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    from: vi.fn(),
    storage: { from: vi.fn() },
  },
  supabaseConfigured: false,
}))

import { useReactStore } from './reactStore'
import { useVisualStore } from './visualStore'
import { setBpmSyncAutoEnable } from '../lib/bpmSyncDefault'
import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID,
  CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  Cinema2ParameterState,
  cinema2NamespacedId,
  cinema2StableId,
  compileCinema2NativePreset,
  type Cinema2ParameterId,
  type Cinema2PresetId,
} from '../components/vyzualz/cinema2'
import { HEADLINER_PRESETS, resolveHeadlinerParameters } from '../components/vyzualz/react/headliner/HeadlinerEffectCatalog'

const toggleId = cinema2StableId<Cinema2ParameterId>('sync')

function cinemaState(): Cinema2ParameterState {
  const result = compileCinema2NativePreset({
    schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID,
    schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
    id: cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.bpm-sync-default-test'),
    revision: 1,
    metadata: { name: 'BPM Sync Default Test' },
    parameters: [
      { id: toggleId, label: 'BPM Sync', type: 'boolean', defaultValue: true, designParentGroup: 'master-controls' },
    ],
  })
  if (!result.ok) throw new Error(result.diagnostics.map(diagnostic => diagnostic.message).join('; '))
  return new Cinema2ParameterState(result.plan.parameters)
}

const setting = (value: boolean) => useVisualStore.getState().setAutoEnableBpmSync(value)

afterEach(() => {
  setting(true)
  setBpmSyncAutoEnable(true)
})

describe('Auto-enable BPM Sync', () => {
  it('is on by default', () => {
    expect(useVisualStore.getState().autoEnableBpmSync).toBe(true)
    expect(cinemaState().getValue(toggleId)).toBe(true)
  })

  it('starts a Cinema scene unsynced when off, without saving that over the authored toggle', () => {
    setting(false)
    const state = cinemaState()
    expect(state.getValue(toggleId)).toBe(false)
    const saved = state.serialize()

    setting(true)
    const reloaded = cinemaState()
    expect(reloaded.restore(saved).ok).toBe(true)
    expect(reloaded.getValue(toggleId)).toBe(true)
  })

  it('does not let a saved "on" switch a Cinema toggle back on while off, and still allows it by hand', () => {
    const saved = cinemaState().serialize()
    setting(false)
    const state = cinemaState()
    expect(state.restore(saved).ok).toBe(true)
    expect(state.getValue(toggleId)).toBe(false)
    expect(state.setPersistentValue(toggleId, true).ok).toBe(true)
    expect(state.getValue(toggleId)).toBe(true)
  })

  it('switches the React view toggles off, keeps them off through a scene change, and restores them', () => {
    useReactStore.getState().resetCanvasPresetSettings()
    const before = useReactStore.getState()
    expect(before.pixGridState.bpmSync).toBe(true)

    setting(false)
    expect(useReactStore.getState().pixGridState.bpmSync).toBe(false)
    useReactStore.getState().resetCanvasPresetSettings()
    const canvas = useReactStore.getState().canvasPresetSettings as unknown as Record<string, unknown>
    const toggles = Object.entries(canvas).flatMap(([key, value]) => {
      if (key.endsWith('BpmSync')) return [value]
      const nested = value as { bpmSync?: unknown } | null
      return typeof nested?.bpmSync === 'boolean' ? [nested.bpmSync] : []
    })
    expect(toggles.length).toBeGreaterThan(5)
    expect(toggles.every(value => value === false)).toBe(true)

    setting(true)
    expect(useReactStore.getState().pixGridState.bpmSync).toBe(true)
    expect(useReactStore.getState().canvasPresetSettings).toEqual(before.canvasPresetSettings)
  })

  it('starts a HEADLINER preset unsynced when off, unless the user set it by hand', () => {
    const preset = HEADLINER_PRESETS.find(candidate => candidate.parameters.some(parameter => parameter.id === 'bpmSync'))!
    setting(false)
    expect(resolveHeadlinerParameters(preset.id).bpmSync).toBe(false)
    expect(resolveHeadlinerParameters(preset.id, { bpmSync: true }).bpmSync).toBe(true)
  })
})
