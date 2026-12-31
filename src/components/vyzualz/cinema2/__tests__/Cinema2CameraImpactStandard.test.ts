import { describe, expect, it } from 'vitest'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2MoodFrame } from '../conductor/Cinema2MoodConductor'
import { cinema2CameraImpactScale, isCinema2CameraImpactToggle, resolveCinema2CameraImpactIds } from '../parameters/Cinema2CameraImpact'
import { createCinema2DesignParentGroupModel, type Cinema2InspectorControlModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'

const scenes = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS
  .filter(declaration => !declaration.manifest.metadata.tags?.includes('internal'))
  .map(declaration => {
    const compiled = cinema2NativePresetRegistry.compile(declaration.manifest.id)
    if (!compiled.ok) throw new Error(`${declaration.manifest.metadata.name} did not compile`)
    return { name: declaration.manifest.metadata.name, compiled: compiled.plan, plan: compiled.plan.parameters }
  })
const withImpact = scenes.filter(scene => scene.plan.definitions.some(isCinema2CameraImpactToggle))

describe('Cinema Camera Impact standard', () => {
  it('leaves no scene with a Zoom on Kick, Kick Zoom, Camera Impacts or Camera Impact slider', () => {
    const offenders = scenes.flatMap(scene => scene.plan.definitions
      .filter(item => item.exposure !== 'hidden' && /^(zoom on kick|kick zoom|camera impacts?)$/i.test(item.label))
      .filter(item => !(item.label === 'Camera Impact' && isCinema2CameraImpactToggle(item)))
      .map(item => `${scene.name}: ${item.label}`))
    expect(offenders).toEqual([])
    expect(withImpact).toHaveLength(27)
  })

  it('keeps each former slider at its authored strength while the toggle is on, and at zero while it is off', () => {
    const former = withImpact.filter(scene => resolveCinema2CameraImpactIds(scene.plan).strengths.size > 0)
    expect(former).toHaveLength(7)
    for (const scene of former) {
      const state = new Cinema2ParameterState(scene.plan)
      const ids = resolveCinema2CameraImpactIds(scene.plan)
      const toggle = [...ids.toggles][0] as Cinema2ParameterId
      const strength = [...ids.strengths][0] as Cinema2ParameterId
      const authored = scene.plan.authoredDefaults[strength]
      expect(state.getValue(toggle), scene.name).toBe(true)
      expect(state.getValue(strength), scene.name).toBe(authored)
      expect(state.setPersistentValue(toggle, false).ok, scene.name).toBe(true)
      expect(state.getValue(strength), scene.name).toBe(0)
      const reloaded = new Cinema2ParameterState(scene.plan)
      expect(reloaded.restore(state.serialize()).ok, scene.name).toBe(true)
      expect(reloaded.getValue(strength), scene.name).toBe(0)
    }
  })

  it('stays editable while Auto Performance is on', () => {
    let lockedScenes = 0
    let shown = 0
    const controls = (node: unknown): Cinema2InspectorControlModel[] => node == null || typeof node !== 'object' ? []
      : 'definition' in node && 'enabled' in node ? [node as Cinema2InspectorControlModel] : Object.values(node).flatMap(controls)
    for (const scene of withImpact) {
      const state = new Cinema2ParameterState(scene.compiled.parameters)
      const auto = scene.plan.definitions.find(item => item.label === 'Auto Performance')!
      state.setPersistentValue(auto.id, true)
      const all = controls(createCinema2DesignParentGroupModel(scene.compiled, state.getSnapshot()))
      for (const id of resolveCinema2CameraImpactIds(scene.plan).toggles) {
        for (const control of all.filter(item => item.definition.id === id)) {
          shown += 1
          expect(control.locked, `${scene.name}: ${id}`).not.toBe(true)
        }
      }
      if (all.some(item => item.locked)) lockedScenes += 1
    }
    // Only scenes on the shared Mood Conductor lock at all, so this guards against the check passing on unlocked panels alone.
    expect(lockedScenes).toBeGreaterThan(0)
    expect(shown).toBeGreaterThan(0)
  })

  it('uses the authored strength with Auto Performance off and lets the music set it with Auto Performance on', () => {
    const mood = (values: Partial<Cinema2MoodFrame>) => ({ activity: 0, shock: 0, peak: 0, calm: 0, ...values }) as Cinema2MoodFrame
    const calm = mood({ activity: 0.2, calm: 1 })
    const drop = mood({ activity: 0.9, shock: 1, peak: 1 })
    expect(cinema2CameraImpactScale(false, calm)).toBe(1)
    expect(cinema2CameraImpactScale(false, drop)).toBe(1)
    expect(cinema2CameraImpactScale(true, null)).toBe(1)
    expect(cinema2CameraImpactScale(true, calm)).toBeLessThan(0.6)
    expect(cinema2CameraImpactScale(true, drop)).toBe(1.5)
  })
})
