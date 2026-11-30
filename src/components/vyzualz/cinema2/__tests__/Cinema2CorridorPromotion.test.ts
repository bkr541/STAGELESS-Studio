import { afterEach, describe, expect, it } from 'vitest'
import { setAutoPerformanceUserDefault } from '../../../../lib/autoPerformanceDefault'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_CORRIDOR_BASE_PRESET_MANIFEST } from '../presets/Cinema2CorridorBasePreset'
import { CINEMA2_CORRIDOR_PRESET_MANIFEST as corridor } from '../presets/Cinema2CorridorPreset'
import { CINEMA2_GOONZ_CORRIDOR_PRESET_MANIFEST as goonz } from '../presets/Cinema2GoonzCorridorPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'

afterEach(() => setAutoPerformanceUserDefault(null))

describe('CORRIDOR promotion', () => {
  it('ships the enhanced composition once while retaining lookup of the legacy ID', () => {
    const discovered = cinema2NativePresetRegistry.list()
    expect(discovered.filter(preset => preset.id === corridor.id)).toHaveLength(1)
    expect(discovered.some(preset => preset.id === goonz.id)).toBe(false)
    expect(cinema2NativePresetRegistry.has(goonz.id)).toBe(true)
    expect(cinema2NativePresetRegistry.get(goonz.id)?.metadata.name).toBe('GOONZ CORRIDOR')
    expect(corridor.metadata.name).toBe('CORRIDOR')
    for (const key of ['parameters', 'modules', 'choreography', 'effects', 'mediaSlots', 'cameras', 'render'] as const) {
      expect(corridor[key]).toEqual(goonz[key])
    }
  })

  it.each([CINEMA2_CORRIDOR_BASE_PRESET_MANIFEST, goonz])('restores saved settings and media identity from $metadata.name', manifest => {
    setAutoPerformanceUserDefault(null)
    const before = compileCinema2NativePreset(manifest)
    const after = cinema2NativePresetRegistry.compile(manifest.id)
    if (!before.ok || !after.ok) throw new Error('Corridor must compile before and after promotion')
    const saved = new Cinema2ParameterState(before.plan.parameters)
    const values = {
      'corridor-pattern': manifest.id === goonz.id ? 'overload' : 'counterflow',
      'corridor-pattern-change': true,
      'corridor-trigger': 'bar8',
      'corridor-pool-trigger': 'kick',
      'corridor-intensity': .62,
      'corridor-bloom': .21,
    }
    // Media descriptors and pools live outside parameter state; the stable slot
    // and module binding preserve their existing association on restoration.
    for (const [id, value] of Object.entries(values)) {
      expect(saved.setPersistentValue(id as Parameters<typeof saved.setPersistentValue>[0], value).ok).toBe(true)
    }
    const restored = new Cinema2ParameterState(after.plan.parameters)
    expect(restored.restore(saved.serialize())).toMatchObject({ ok: true, diagnostics: [] })
    for (const [id, value] of Object.entries(values)) {
      expect(restored.getValue(id as Parameters<typeof restored.getValue>[0])).toEqual(value)
    }
    expect(restored.getValue('corridor-perimeter' as Parameters<typeof restored.getValue>[0])).toBe(1.25)
    expect(after.plan.manifest.mediaSlots).toEqual(before.plan.manifest.mediaSlots)
    expect(after.plan.manifest.modules?.[0]?.media).toEqual(before.plan.manifest.modules?.[0]?.media)
  })
})
