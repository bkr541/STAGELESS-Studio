import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_REACT_PRESET_RENDER_SETTINGS,
  DEFAULT_REACT_PRESETS,
} from '../components/vyzualz/react/ReactTypes'
import { resolveReactPresetProvenance } from '../components/vyzualz/react/ReactPresetProvenance'
import {
  buildPresetPatch,
  mergeReactStoreState,
  migrateReactStore,
  reactStorePartialize,
  useReactStore,
} from './reactStore'

// Not the first PixGrid scene: that one is already the grid's selection, and re-selecting it keeps the current controls.
const scenePreset = DEFAULT_REACT_PRESETS.filter(p => p.engine === 'pixGrid')[1]
const cinematicPreset = DEFAULT_REACT_PRESETS.find(p => p.engine === 'cinematicPortal')!

describe('React preset contracts', () => {
  beforeEach(() => {
    useReactStore.getState().resetReactView()
  })

  it('resets every global render control when a preset is selected', () => {
    const patch = buildPresetPatch(scenePreset)
    const expected = { ...DEFAULT_REACT_PRESET_RENDER_SETTINGS, ...scenePreset.renderSettings }
    expect(patch.reactTrailDecay).toBe(expected.trailDecay)
    expect(patch.reactFogDensity).toBe(expected.fogDensity)
    expect(patch.reactParticleDensity).toBe(expected.particleDensity)
  })

  it('keeps stable preset provenance while manual masters diverge', () => {
    useReactStore.getState().selectReactPreset(scenePreset.id)
    const selectedId = useReactStore.getState().activeReactPresetId
    useReactStore.getState().setReactIntensity(0.11)
    useReactStore.getState().setReactMotion(0.22)
    useReactStore.getState().setReactGlow(0.33)
    useReactStore.getState().setReactBassReactivity(0.44)
    useReactStore.getState().setReactTrailDecay(0.55)
    useReactStore.getState().setReactFogDensity(0.66)
    useReactStore.getState().setReactParticleDensity(0.77)
    expect(useReactStore.getState().activeReactPresetId).toBe(selectedId)

    // Re-selecting the same PixGrid scene keeps the hand-set masters.
    useReactStore.getState().selectReactPreset(scenePreset.id)
    expect(useReactStore.getState().activeReactPresetId).toBe(scenePreset.id)
    expect(useReactStore.getState().reactIntensity).toBe(0.11)
  })


  it('preserves modified preset provenance across save and reload', () => {
    useReactStore.getState().selectReactPreset(scenePreset.id)
    useReactStore.getState().setReactGlow(0.19)
    const saved = reactStorePartialize(useReactStore.getState())
    const merged = mergeReactStoreState(saved, useReactStore.getState())
    const provenance = resolveReactPresetProvenance({
      presets: merged.reactPresets,
      activePresetId: merged.activeReactPresetId,
      activeEngineId: merged.activeReactEngineId,
      controls: {
        intensity: merged.reactIntensity,
        motion: merged.reactMotion,
        glow: merged.reactGlow,
        bassReactivity: merged.reactBassReactivity,
        trailDecay: merged.reactTrailDecay,
        fogDensity: merged.reactFogDensity,
        particleDensity: merged.reactParticleDensity,
      },
    })
    expect(merged.activeReactPresetId).toBe(scenePreset.id)
    expect(provenance.status).toBe('modified')
    expect(provenance.changedFields).toContain('glow')
  })

  it('empties a saved pad that points at a retired LaserDMX scene and keeps the others', () => {
    const laserPreset = DEFAULT_REACT_PRESETS.find(p => p.engine === 'laserDmx')!
    const current = useReactStore.getState()
    const saved = reactStorePartialize(current)
    const performancePads = current.performancePads.map(pad => pad.id === 'pad-2'
      ? { ...pad, presetId: laserPreset.id, label: 'Old laser scene' }
      : pad)
    const merged = mergeReactStoreState({ ...saved, performancePads }, current)

    expect(merged.performancePads.find(pad => pad.id === 'pad-2')).toMatchObject({ presetId: null, destination: null, label: 'Empty' })
    const pad1 = current.performancePads.find(pad => pad.id === 'pad-1')!
    expect(merged.performancePads.find(pad => pad.id === 'pad-1')?.label).toBe(pad1.label)
  })

  it('creates a transient visual transition from the pad transitionTimeMs', () => {
    const store = useReactStore.getState()
    store.setReactIntensity(0.11)
    store.setReactMotion(0.22)
    store.setReactGlow(0.33)
    store.setReactBassReactivity(0.44)
    store.setReactTrailDecay(0.55)
    store.setReactFogDensity(0.66)
    store.setReactParticleDensity(0.77)

    store.updatePerformancePad('pad-1', { presetId: scenePreset.id, destination: null })
    const pad = useReactStore.getState().performancePads.find(p => p.id === 'pad-1')!
    useReactStore.getState().setActivePadId(pad.id)

    const state = useReactStore.getState()
    const transition = state.performancePadTransition
    const preset = state.reactPresets.find(p => p.id === pad.presetId)!

    expect(transition?.durationMs).toBe(pad.transitionTimeMs)
    expect(transition?.from).toMatchObject({
      intensity: 0.11,
      motion: 0.22,
      glow: 0.33,
      bassReactivity: 0.44,
      trailDecay: 0.55,
      fogDensity: 0.66,
      particleDensity: 0.77,
    })
    expect(transition?.to.intensity).toBe(preset.params.intensity)
    expect(state.reactIntensity).toBe(preset.params.intensity)
    expect('performancePadTransition' in reactStorePartialize(state)).toBe(false)
  })

  it('strips decorative preset fields and dead palette state during v22 migration', () => {
    const migrated = migrateReactStore({
      reactColorPalette: 'legacy',
      reactPresets: [{
        ...cinematicPreset,
        params: { ...cinematicPreset.params, colorShift: 0.5, complexity: 0.8 },
        scenes: [{
          ...cinematicPreset.scenes[0],
          params: { ...cinematicPreset.scenes[0].params, colorShift: 0.2 },
          palette: { primary: '#fff' },
        }],
      }],
    }, 21)

    expect(migrated).not.toHaveProperty('reactColorPalette')
    const migratedPreset = (migrated.reactPresets as typeof DEFAULT_REACT_PRESETS)[0]
    expect(migratedPreset.params).not.toHaveProperty('colorShift')
    expect(migratedPreset.params).not.toHaveProperty('complexity')
    expect(migratedPreset.scenes[0]).not.toHaveProperty('palette')
    expect(migratedPreset.scenes[0].params).not.toHaveProperty('colorShift')
  })
})
