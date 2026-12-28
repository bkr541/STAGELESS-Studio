import { beforeEach, describe, expect, it } from 'vitest'
import {
  mergeReactStoreState,
  migrateReactStore,
  REACT_PROJECT_STATE_KEYS,
  reactStorePartialize,
  repairReactEnginePresetSelection,
  useReactStore,
} from './reactStore'
import {
  DEFAULT_PERFORMANCE_PADS,
  DEFAULT_REACT_PRESETS,
} from '../components/vyzualz/react/ReactTypes'
import { splitStorageValue } from '../lib/splitPersistStorage'

const firstFor = (engine: (typeof DEFAULT_REACT_PRESETS)[number]['engine']) =>
  DEFAULT_REACT_PRESETS.find(p => p.engine === engine)!

describe('repairReactEnginePresetSelection', () => {
  it('preserves an explicitly selected PixGrid preset in live memory', () => {
    const preset = firstFor('pixGrid')
    expect(repairReactEnginePresetSelection(preset.id, 'pixGrid')).toEqual({
      activeReactPresetId: preset.id,
      activeReactEngineId: 'pixGrid',
    })
  })

  it('keeps Sound Drawing XY preset-free', () => {
    expect(repairReactEnginePresetSelection(null, 'xyScope')).toEqual({
      activeReactPresetId: null,
      activeReactEngineId: 'xyScope',
    })
  })

  it('preserves the valid engine and replaces a preset from another engine', () => {
    const wrongPreset = firstFor('cinematicPortal')
    const expected = firstFor('pixGrid')
    expect(repairReactEnginePresetSelection(wrongPreset.id, 'pixGrid')).toEqual({
      activeReactPresetId: expected.id,
      activeReactEngineId: 'pixGrid',
    })
  })

  it('retires a stale Neon engine selection to the explicit startup pair', () => {
    expect(repairReactEnginePresetSelection('removed-preset', 'neonLattice' as never)).toEqual({
      activeReactPresetId: null,
      activeReactEngineId: 'cinema2',
    })
  })

  it('retires the standalone Cinema engine to Cinema 2.0', () => {
    const stalePreset = firstFor('cinematicPortal')
    expect(repairReactEnginePresetSelection(stalePreset.id, 'cinema')).toEqual({
      activeReactPresetId: null,
      activeReactEngineId: 'cinema2',
    })
  })

  it('retires the standalone Shader compatibility identity to Cinema 2.0', () => {
    const stalePreset = firstFor('cinematicPortal')
    expect(repairReactEnginePresetSelection(stalePreset.id, 'shaderPads')).toEqual({
      activeReactPresetId: null,
      activeReactEngineId: 'cinema2',
    })
  })

  it('recovers an invalid engine from a valid preset', () => {
    const preset = firstFor('pixGrid')
    expect(repairReactEnginePresetSelection(preset.id, 'removed-engine')).toEqual({
      activeReactPresetId: preset.id,
      activeReactEngineId: 'pixGrid',
    })
  })

  it('falls back to the explicit startup pair when both values are invalid', () => {
    expect(repairReactEnginePresetSelection('removed-preset', 'removed-engine')).toEqual({
      activeReactPresetId: null,
      activeReactEngineId: 'cinema2',
    })
  })
})

describe('React selection persistence invariant', () => {
  beforeEach(() => {
    useReactStore.getState().resetReactView()
  })

  it('repairs a version-19 mismatched persisted pair during v20 migration', () => {
    const result = migrateReactStore({
      activeReactPresetId: firstFor('cinematicPortal').id,
      activeReactEngineId: 'laserDmx',
    }, 19)

    expect(result.activeReactEngineId).toBe('cinema2')
    expect(result.activeReactPresetId).toBeNull()
  })

  it('migrates a version-65 Cinema selection without retaining a legacy preset', () => {
    const result = migrateReactStore({
      activeReactPresetId: firstFor('cinematicPortal').id,
      activeReactEngineId: 'cinema',
    }, 65)

    expect(result.activeReactEngineId).toBe('cinema2')
    expect(result.activeReactPresetId).toBeNull()
  })

  it('partialize retires a Neon selection even if external code corrupts memory', () => {
    useReactStore.setState({
      activeReactPresetId: firstFor('cinematicPortal').id,
      activeReactEngineId: 'neonLattice' as never,
    } as never)

    const persisted = reactStorePartialize(useReactStore.getState())
    expect(persisted.activeReactEngineId).toBe('cinema2')
    expect(persisted.activeReactPresetId).toBeNull()
  })

  it('retires a saved Sound Drawing selection, its presets, pads, cues and state to Sound Drawing XY', () => {
    const userPreset = { ...firstFor('pixGrid'), id: 'user-sound-drawing', engine: 'oscilloscope' }
    const migrated = migrateReactStore({
      activeReactPresetId: 'preset-xy-cyan-scope',
      activeReactEngineId: 'oscilloscope',
      reactPresets: [...DEFAULT_REACT_PRESETS, userPreset],
      performancePads: [
        { ...DEFAULT_PERFORMANCE_PADS[0], id: 'pad-a', presetId: 'preset-bass-triangle-reactor', label: 'Reactor' },
        { ...DEFAULT_PERFORMANCE_PADS[0], id: 'pad-b', presetId: 'user-sound-drawing', label: 'Mine' },
        { ...DEFAULT_PERFORMANCE_PADS[0], id: 'pad-c', presetId: null, label: 'Old', destination: { schemaVersion: 1, engineId: 'oscilloscope', presetId: 'preset-lissajous-flower' } },
        { ...DEFAULT_PERFORMANCE_PADS[0], id: 'pad-d', presetId: firstFor('pixGrid').id, label: 'Keep' },
      ],
      presetAutomationCuesByTrackId: {
        track: [
          { id: 'cue-old', timeSec: 1, presetId: 'preset-spiral-signal', label: 'Old', enabled: true, transitionMs: 0 },
          { id: 'cue-keep', timeSec: 2, presetId: firstFor('pixGrid').id, label: 'Keep', enabled: true, transitionMs: 0 },
        ],
      },
      oscillatorSettings: { sourceType: 'text', text: 'OLD' },
      soundDrawingPerformanceSettings: {},
      oscillatorGlyphAssets: [],
      soundDrawingLayersByTrackId: {},
      soundDrawingClipsByTrackId: {},
    }, 59)

    expect(migrated.activeReactEngineId).toBe('xyScope')
    expect(migrated.activeReactPresetId).toBeNull()
    const presets = migrated.reactPresets as { id: string; engine: string }[]
    expect(presets.some(preset => preset.engine === 'oscilloscope')).toBe(false)
    const pads = migrated.performancePads as { id: string; presetId: string | null; label: string; destination?: unknown }[]
    expect(pads.find(pad => pad.id === 'pad-a')).toMatchObject({ presetId: null, label: 'OCTA', destination: { schemaVersion: 1, engineId: 'xyScope', presetId: 'octa' } })
    expect(pads.find(pad => pad.id === 'pad-b')).toMatchObject({ presetId: null, label: 'Converse', destination: { engineId: 'xyScope', presetId: 'conversation' } })
    expect(pads.find(pad => pad.id === 'pad-c')).toMatchObject({ presetId: null, label: 'Clean Scope', destination: { engineId: 'xyScope', presetId: 'clean-scope' } })
    expect(pads.find(pad => pad.id === 'pad-d')?.presetId).toBe(firstFor('pixGrid').id)
    const cues = (migrated.presetAutomationCuesByTrackId as Record<string, { id: string }[]>).track
    expect(cues.map(cue => cue.id)).toEqual(['cue-keep'])
    for (const key of ['oscillatorSettings', 'soundDrawingPerformanceSettings', 'oscillatorGlyphAssets', 'soundDrawingLayersByTrackId', 'soundDrawingClipsByTrackId']) {
      expect(migrated).not.toHaveProperty(key)
    }
  })

  it('retires a Sound Drawing selection in a current-version snapshot too', () => {
    const migrated = migrateReactStore({ activeReactPresetId: null, activeReactEngineId: 'oscilloscope' }, 86)
    expect(migrated.activeReactEngineId).toBe('xyScope')
  })

  it('migrates a live Cinema selection to Cinema 2.0 at the persistence boundary', () => {
    useReactStore.getState().selectReactEngine('cinema')
    const persisted = reactStorePartialize(useReactStore.getState())
    expect(persisted.activeReactEngineId).toBe('cinema2')
    expect(persisted.activeReactPresetId).toBeNull()

    const merged = mergeReactStoreState(persisted, useReactStore.getState())
    expect(merged.activeReactEngineId).toBe('cinema2')
    expect(merged.activeReactPresetId).toBeNull()
  })

  it('sends a saved LaserDMX selection to Cinema', () => {
    expect(repairReactEnginePresetSelection('preset-laser-dmx-beam-matrix', 'laserDmx')).toEqual({
      activeReactPresetId: null,
      activeReactEngineId: 'cinema2',
    })
  })

  it('compatibility engine setter routes through the invariant-preserving selector', () => {
    useReactStore.getState().setActiveReactEngineId('pixGrid')
    const state = useReactStore.getState()
    const preset = state.reactPresets.find(p => p.id === state.activeReactPresetId)

    expect(state.activeReactEngineId).toBe('pixGrid')
    expect(preset?.engine).toBe('pixGrid')
  })

  it('compatibility preset setter also synchronizes the engine', () => {
    const preset = firstFor('pixGrid')
    useReactStore.getState().setActiveReactPresetId(preset.id)

    const state = useReactStore.getState()
    expect(state.activeReactPresetId).toBe(preset.id)
    expect(state.activeReactEngineId).toBe('pixGrid')
  })
})

describe('React authored-state persistence', () => {
  beforeEach(() => {
    useReactStore.getState().resetReactView()
  })

  it('includes editable preset definitions, and performance pads', () => {
    const preset = DEFAULT_REACT_PRESETS[0]
    const pad = DEFAULT_PERFORMANCE_PADS[0]
    useReactStore.getState().updateReactPresetParams(preset.id, { glow: 0.123 })
    useReactStore.getState().updatePerformancePad(pad.id, { label: 'Edited Pad' })

    const persisted = reactStorePartialize(useReactStore.getState())
    expect(persisted.reactPresets.find(p => p.id === preset.id)?.params.glow).toBe(0.123)
    expect(persisted.performancePads.find(p => p.id === pad.id)?.label).toBe('Edited Pad')
  })

  it('routes project-sized fields away from the localStorage envelope', () => {
    const persisted = reactStorePartialize(useReactStore.getState())
    const split = splitStorageValue({ state: persisted, version: 21 }, REACT_PROJECT_STATE_KEYS)

    expect(split.local.state.performancePads).toBeDefined()

    expect(split.project.state.reactPresets).toBeDefined()
  })

  it('merges persisted edits with current built-ins', () => {
    const current = useReactStore.getState()
    const editedPreset = {
      ...current.reactPresets[0],
      params: { ...current.reactPresets[0].params, motion: 0.111 },
    }
    const merged = mergeReactStoreState({
      reactPresets: [editedPreset],
      performancePads: [{ ...current.performancePads[0], label: 'Persisted' }],
    }, current)

    expect(merged.reactPresets.find(p => p.id === editedPreset.id)?.params.motion).toBe(0.111)
    expect(merged.reactPresets.length).toBe(current.reactPresets.length)
    expect(merged.performancePads[0].label).toBe('Persisted')
    expect(merged.performancePads.length).toBe(current.performancePads.length)
  })
})
