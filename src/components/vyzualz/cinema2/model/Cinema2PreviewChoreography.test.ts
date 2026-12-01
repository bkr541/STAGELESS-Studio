import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { Cinema2PreviewChoreography, cinema2ChoreographedValue } from './Cinema2PreviewChoreography'
import type { Cinema2PreviewStageLook, Cinema2PreviewStagePhase } from './Cinema2PreviewStageDirector'
import { Cinema2PreviewStageExtras, type Cinema2PreviewStageExtrasInput } from './Cinema2PreviewStageExtras'

const look = (phase: Cinema2PreviewStagePhase, shockwave = -1): Cinema2PreviewStageLook => ({
  phase, backdrop: .65, haze: .3, wall: .4, wallFlare: 0, wallFill: .5, beams: .5, beamSpread: .5, beamSweep: 0, halo: .5, haloScale: 1, pool: .5, shockwave, spot: 0, reflection: .4,
})
const quiet = { snare: 0 }
const value = (frame: ReturnType<Cinema2PreviewChoreography['update']>, name: string, saved: unknown) => cinema2ChoreographedValue(frame, name, saved)

describe('model preview choreography', () => {
  it('Dust: a build pulls the cloud in and the drop blows it out', () => {
    const c = new Cinema2PreviewChoreography('dust')
    expect(value(c.update(look('build'), quiet, .016, 1), 'dustDrift', 1)).toBeCloseTo(.55)
    expect(value(c.update(look('predrop'), quiet, .016, 1), 'dustDrift', 1)).toBeCloseTo(.25)
    const drop = c.update(look('drop', 0), quiet, .016, 1)
    expect(drop.dropAge).toBe(0)
    expect(value(drop, 'dustImpulse', 0)).toBe(1)
    let after = drop
    for (let i = 0; i < 125; i++) after = c.update(look('drop', -1), quiet, .016, 1)
    expect(value(after, 'dustImpulse', 0)).toBeLessThan(.07)
    expect(value(after, 'dustDrift', 1)).toBe(1)
  })

  it('Hologram: snares tear it, and only a breakdown flickers it out', () => {
    const c = new Cinema2PreviewChoreography('hologram')
    const snare = c.update(look('groove'), { snare: 1 }, .016, 1)
    expect(value(snare, 'hologramInterference', 0)).toBeCloseTo(.9)
    expect(snare.overrides.has('opacity')).toBe(false)
    const breakdown = c.update(look('breakdown'), quiet, .016, 1)
    const opacity = value(breakdown, 'opacity', 1) as number
    expect(opacity).toBeGreaterThanOrEqual(.15); expect(opacity).toBeLessThanOrEqual(.55)
  })

  it('Shatter: slow motion before the drop, a fast release on it', () => {
    const c = new Cinema2PreviewChoreography('shatter')
    expect(c.update(look('predrop'), quiet, .016, 1).motionRate).toBeCloseTo(.1)
    const drop = c.update(look('drop', 0), quiet, .016, 1)
    expect(drop.motionRate).toBeCloseTo(4)
    expect(value(drop, 'shardImpulse', 0)).toBe(1)
    for (let i = 0; i < 400; i++) c.update(look('groove'), quiet, .016, 1)
    expect(c.update(look('groove'), quiet, .016, 1).motionRate).toBeCloseTo(1, 2)
  })

  it('Slices: a build stacks the slices, never below the preview minimum', () => {
    const c = new Cinema2PreviewChoreography('slices')
    expect(value(c.update(look('build'), quiet, .016, 1), 'sliceSeparation', 1)).toBeCloseTo(.49)
    expect(value(c.update(look('predrop'), quiet, .016, 1), 'sliceSeparation', .2)).toBe(.05)
    expect(value(c.update(look('groove'), quiet, .016, 1), 'sliceSeparation', .8)).toBe(.8)
  })

  it('Preset Elements at 0 leaves every saved value and the motion speed alone', () => {
    const c = new Cinema2PreviewChoreography('shatter')
    const frame = c.update(look('predrop'), { snare: 1 }, .016, 0)
    expect(frame.overrides.size).toBe(0); expect(frame.motionRate).toBe(1)
    expect(cinema2ChoreographedValue(null, 'dustDrift', 'unchanged')).toBe('unchanged')
  })
})

describe('model preview stage extras', () => {
  const library = { THREE } as unknown as Cinema2ThreeLibrary
  const bounds = { center: new THREE.Vector3(0, 1, 0), size: new THREE.Vector3(1, 2, 1), extent: 2 }
  const palette = { background: [0, 0, 0], primary: [.4, .8, 1], secondary: [.5, .6, 1], accent: [.1, .9, .6] } as const
  const input = (patch: Partial<Cinema2PreviewStageExtrasInput> = {}): Cinema2PreviewStageExtrasInput => ({ level: 1, kick: 0, high: 0, dropAge: Infinity, pull: 0, spread: 0, sliceAxis: 'y', sliceCount: 14, ...patch })

  it('shows the Dust vortex only while a build pulls', () => {
    const root = new THREE.Group(), extras = new Cinema2PreviewStageExtras(library, root, 'dust', bounds)
    extras.update(look('groove'), palette, 'high', .016, input())
    expect(root.getObjectByName('StageExtraVortex')!.visible).toBe(false)
    expect(root.getObjectByName('StageExtraEmbers')!.visible).toBe(true)
    extras.update(look('build'), palette, 'high', .016, input({ pull: .6 }))
    expect(root.getObjectByName('StageExtraVortex')!.visible).toBe(true)
    extras.dispose(); expect(root.children).toHaveLength(0)
  })

  it('throws Shatter sparks on the drop and draws fewer points at low quality', () => {
    const root = new THREE.Group(), extras = new Cinema2PreviewStageExtras(library, root, 'shatter', bounds)
    extras.update(look('groove'), palette, 'low', .016, input())
    const sparks = root.getObjectByName('StageExtraSparks') as THREE.Points
    expect(sparks.visible).toBe(false)
    expect(sparks.geometry.drawRange.count).toBe(80)
    extras.update(look('drop', 0), palette, 'high', .016, input({ dropAge: 0 }))
    expect(sparks.visible).toBe(true)
    expect(sparks.geometry.drawRange.count).toBe(200)
    extras.dispose()
  })

  it('lights one Slices leak per cut, only while the slices are open', () => {
    const root = new THREE.Group(), extras = new Cinema2PreviewStageExtras(library, root, 'slices', bounds)
    const leaks = () => root.getObjectByName('ModelPreviewStageExtras:slices')!.children[0]!.children.filter(child => child.name.startsWith('StageExtraLeak') && child.visible).length
    extras.update(look('groove'), palette, 'high', .016, input({ spread: 0, sliceCount: 6 }))
    expect(leaks()).toBe(0)
    extras.update(look('groove'), palette, 'high', .016, input({ spread: .8, sliceCount: 6 }))
    expect(leaks()).toBe(5)
    extras.dispose()
  })
})
