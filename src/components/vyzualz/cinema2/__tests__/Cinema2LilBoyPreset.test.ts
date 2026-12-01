import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { cinema2LilBoyNativeModuleDefinition } from '../modules/Cinema2LilBoyNativeModule'
import { lilBoyPose, LIL_BOY_SILENCE, type LilBoyControls } from '../modules/lilBoy/LilBoyDomain'
import { LilBoyPerformance } from '../modules/lilBoy/LilBoyPerformance'
import { LilBoyScene } from '../modules/lilBoy/LilBoyScene'
import { CINEMA2_LIL_BOY_PRESET_MANIFEST as manifest } from '../presets/Cinema2LilBoyPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { MOOD_CAPABILITIES } from './support/MoodMigrationHarness'

const controls: LilBoyControls = { hover: .6, sway: .5, gunSpin: .6, recoil: .6, flameLength: 1, eyeGlow: .6 }
const library = { THREE } as unknown as Cinema2ThreeLibrary

describe('LIL BOY preset', () => {
  it('compiles, passes the first-party authoring gate and is in the catalog', () => {
    const result = compileCinema2NativePreset(manifest, { availableCapabilities: MOOD_CAPABILITIES })
    expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true)
    const gate = validateCinema2PresetAuthoringConventions({ role: 'reference', manifest })
    expect(gate.ok, JSON.stringify(gate.diagnostics)).toBe(true)
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.some(d => d.manifest.id === manifest.id)).toBe(true)
    expect(manifest.metadata.name).toBe('LIL BOY')
    expect(cinema2LilBoyNativeModuleDefinition.validate!(manifest.modules![0]!)).toEqual([])
  })

  it('performs on the beat: cannon barrels alternate, the grin snaps every other beat, the spinner keeps turning', () => {
    const at = (phase: number) => lilBoyPose(phase, controls)
    expect(at(0).recoilUpper).toBeCloseTo(.6); expect(at(0).recoilLower).toBeLessThan(.01)
    expect(at(2).recoilLower).toBeCloseTo(.6); expect(at(2).recoilUpper).toBeLessThan(.01)
    expect(at(0).chomp).toBeCloseTo(.45); expect(at(1).chomp).toBeLessThan(.01)
    expect(at(1).spin - at(0).spin).toBeCloseTo(Math.PI * 2 / 6 * .7)
    expect(lilBoyPose(1, { ...controls, gunSpin: 0 }).spin).toBeGreaterThan(0)
    for (let i = 0; i < 64; i++) expect(Object.values(at(i * .37)).every(Number.isFinite)).toBe(true)
  })

  it('is ready for the music: a kick fires both barrels, a snare chomps, a drop lights the flames and eyes', () => {
    const rest = lilBoyPose(1.5, controls, LIL_BOY_SILENCE)
    const kick = lilBoyPose(1.5, controls, { ...LIL_BOY_SILENCE, kick: 1 })
    expect(kick.recoilUpper).toBeCloseTo(.6); expect(kick.recoilLower).toBeCloseTo(.6)
    expect(lilBoyPose(1.5, controls, { ...LIL_BOY_SILENCE, snare: 1 }).chomp).toBeCloseTo(rest.chomp + .6)
    const drop = lilBoyPose(1.5, controls, { ...LIL_BOY_SILENCE, drop: 1 })
    expect(drop.flame).toBeCloseTo(rest.flame + .8); expect(drop.eyes).toBeCloseTo(rest.eyes + 1.5)
  })

  it('builds the mech, animates it and disposes cleanly', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    for (const name of ['lil-boy-skull', 'lil-boy-cap', 'lil-boy-grin', 'lil-boy-spinner', 'lil-boy-collar', 'lil-boy-pad']) expect(root.getObjectByName(name), name).toBeDefined()
    let flames = 0; root.traverse(object => { if (object.name === 'lil-boy-flame') flames++ }); expect(flames).toBe(3)
    performance.phase = 0; scene.apply(performance, 'high'); const first = scene.inspect()
    performance.phase = 2; scene.apply(performance, 'high'); const third = scene.inspect()
    expect(third.spin).toBeGreaterThan(first.spin)
    expect(first.recoil[0]).toBeLessThan(-.1); expect(third.recoil[1]).toBeLessThan(-.1)
    scene.dispose()
    expect(root.children).toHaveLength(0)
  })
})
