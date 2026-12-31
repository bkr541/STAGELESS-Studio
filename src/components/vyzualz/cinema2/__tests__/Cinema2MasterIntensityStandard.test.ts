import { describe, expect, it } from 'vitest'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { resolveCinema2FollowerParameters } from '../parameters/Cinema2FollowerParameters'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_SCENE_MASTER_FOLLOWERS } from '../presets/Cinema2MasterIntensityStandard'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'

const scenes = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS
  .filter(declaration => !declaration.manifest.metadata.tags?.includes('internal'))
  .map(declaration => {
    const compiled = cinema2NativePresetRegistry.compile(declaration.manifest.id)
    if (!compiled.ok) throw new Error(`${declaration.manifest.metadata.name} did not compile`)
    return { name: declaration.manifest.metadata.name, plan: compiled.plan.parameters, followers: resolveCinema2FollowerParameters(compiled.plan.parameters) }
  })

describe('one Master Intensity slider in every Cinema scene', () => {
  it('gives every scene exactly one Master Intensity slider in Master Controls', () => {
    const offenders = scenes.flatMap(scene => {
      const sliders = scene.plan.definitions.filter(item => item.label === 'Master Intensity' && item.type === 'float'
        && item.designParentGroup === 'master-controls' && item.exposure !== 'hidden' && item.exposure !== 'diagnostic')
      return sliders.length === 1 ? [] : [`${scene.name}: ${sliders.length}`]
    })
    expect(offenders).toEqual([])
  })

  it('shows no separate reactivity slider and no plain "Intensity" master slider', () => {
    const offenders = scenes.flatMap(scene => scene.plan.definitions
      .filter(item => item.designParentGroup === 'master-controls' && item.exposure !== 'hidden' && item.type === 'float')
      .filter(item => /^((music|audio|master) )?reactivity$|^reactive strength$|^intensity$/i.test(item.label))
      .map(item => `${scene.name}: ${item.label}`))
    expect(offenders).toEqual([])
  })

  it('keeps the authored values at default, follows Master Intensity, and ignores a saved value', () => {
    const following = scenes.filter(scene => scene.followers.length > 0)
    expect(following.length).toBeGreaterThan(60)
    for (const scene of following) {
      const state = new Cinema2ParameterState(scene.plan)
      for (const follower of scene.followers) {
        const id = follower.id as Cinema2ParameterId
        const leader = follower.leaderId as Cinema2ParameterId
        expect(state.getValue(id), scene.name).toBeCloseTo(follower.base)

        state.setPersistentValue(leader, follower.leaderBase / 2)
        const leaderNow = state.getValue(leader) as number
        const expected = Math.min(follower.max, Math.max(follower.min, follower.base * leaderNow / follower.leaderBase))
        expect(state.getValue(id), scene.name).toBeCloseTo(expected)

        const saved = JSON.parse(state.serialize())
        expect(saved.values, scene.name).not.toHaveProperty(follower.id)
        saved.values[follower.id] = follower.min
        expect(state.restore(saved).ok, scene.name).toBe(true)
        expect(state.getValue(id), scene.name).toBeCloseTo(expected)

        state.reset(leader)
        expect(state.getValue(id), scene.name).toBeCloseTo(follower.base)
      }
    }
  })

  it('hides every listed transient and drop slider and drives it from Master Intensity', () => {
    const listed = Object.values(CINEMA2_SCENE_MASTER_FOLLOWERS).flat()
    const definitions = scenes.flatMap(scene => scene.plan.definitions)
    const followers = scenes.flatMap(scene => scene.followers)
    for (const id of listed) {
      expect(definitions.find(item => item.id === id)?.exposure, id).toBe('hidden')
      expect(followers.map(item => item.id), id).toContain(id)
    }
  })

  it("makes EVERYWHERE's Motion Amount its Master Intensity, with Drop Impact following", () => {
    const everywhere = scenes.find(scene => scene.name === 'EVERYWHERE')!
    expect(everywhere.plan.definitions.find(item => item.id === 'everywhere-motion')?.label).toBe('Master Intensity')
    expect(everywhere.followers).toContainEqual(expect.objectContaining({ id: 'everywhere-camera-impact', leaderId: 'everywhere-motion', base: 0.7 }))
  })

  it('has no Drop Strength cap left in ALLSTAR, PURITY or Hypnotize', () => {
    const capped = scenes.flatMap(scene => scene.plan.definitions.filter(item => item.label === 'Drop Strength').map(() => scene.name))
    expect(capped).toEqual([])
  })
})
