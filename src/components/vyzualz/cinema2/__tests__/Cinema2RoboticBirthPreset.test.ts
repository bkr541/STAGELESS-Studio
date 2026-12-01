import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { cinema2RoboticBirthNativeModuleDefinition } from '../modules/Cinema2RoboticBirthNativeModule'
import { roboticBirthPose, ROBOTIC_BIRTH_SILENCE, type RoboticBirthControls } from '../modules/roboticBirth/RoboticBirthDomain'
import { RoboticBirthPerformance } from '../modules/roboticBirth/RoboticBirthPerformance'
import { RoboticBirthScene } from '../modules/roboticBirth/RoboticBirthScene'
import { CINEMA2_ROBOTIC_BIRTH_PRESET_MANIFEST as manifest } from '../presets/Cinema2RoboticBirthPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { MOOD_CAPABILITIES } from './support/MoodMigrationHarness'

const controls: RoboticBirthControls = { reach: .6, fingerCurl: .55, fingerMotion: .6, wristMotion: .5, corePulse: .7 }
const library = { THREE } as unknown as Cinema2ThreeLibrary

describe('ROBOTIC BIRTH preset', () => {
  it('compiles, passes the first-party authoring gate and is in the catalog', () => {
    const result = compileCinema2NativePreset(manifest, { availableCapabilities: MOOD_CAPABILITIES })
    expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true)
    const gate = validateCinema2PresetAuthoringConventions({ role: 'reference', manifest })
    expect(gate.ok, JSON.stringify(gate.diagnostics)).toBe(true)
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.some(d => d.manifest.id === manifest.id)).toBe(true)
    expect(manifest.metadata.name).toBe('ROBOTIC BIRTH')
    expect(cinema2RoboticBirthNativeModuleDefinition.validate!(manifest.modules![0]!)).toEqual([])
  })

  it('performs on the beat: a heartbeat in the core, strongest on the bar, and a finger ripple', () => {
    const at = (phase: number) => roboticBirthPose(phase, controls)
    expect(at(0).coreGlow).toBeGreaterThan(at(.5).coreGlow)
    expect(at(0).coreGlow).toBeGreaterThan(at(1).coreGlow)
    expect(at(4).coreGlow).toBeCloseTo(at(0).coreGlow)
    expect(at(2).upper.curls).not.toEqual(at(6).upper.curls)
    for (let i = 0; i < 64; i++) {
      const pose = at(i * .37)
      expect([pose.coreGlow, pose.coreScale, pose.jointGlow, ...pose.upper.curls, ...pose.lower.curls, pose.upper.advance, pose.lower.wristRoll].every(Number.isFinite)).toBe(true)
    }
    // With the motion controls at zero the fingers hold still.
    const still = { ...controls, fingerMotion: 0, wristMotion: 0, corePulse: 0 }
    expect(roboticBirthPose(1, still).upper.curls).toEqual(roboticBirthPose(7, still).upper.curls)
    expect(roboticBirthPose(1, still).coreGlow).toBe(1)
  })

  it('is ready for the music: a build closes the hands in, a drop opens them and flares the core', () => {
    const rest = roboticBirthPose(3, controls, ROBOTIC_BIRTH_SILENCE)
    expect(roboticBirthPose(3, controls, { ...ROBOTIC_BIRTH_SILENCE, build: 1 }).upper.advance).toBeCloseTo(rest.upper.advance + .22)
    const drop = roboticBirthPose(3, controls, { ...ROBOTIC_BIRTH_SILENCE, drop: 1 })
    expect(drop.upper.curls[1]!).toBeLessThan(rest.upper.curls[1]!)
    expect(drop.coreGlow).toBeGreaterThan(rest.coreGlow + 1.9)
  })

  it('builds both hands around the core, animates them and disposes cleanly', () => {
    const root = new THREE.Group(), scene = new RoboticBirthScene(library, root), performance = new RoboticBirthPerformance()
    for (const name of ['robotic-birth-hand-upper', 'robotic-birth-hand-lower', 'robotic-birth-core-sphere', 'robotic-birth-core-halo', 'robotic-birth-core-light']) expect(root.getObjectByName(name), name).toBeDefined()
    const tips: number[][] = []
    for (const phase of [0, 2, 4, 6]) {
      performance.phase = phase
      scene.apply(performance, 'high'); root.updateMatrixWorld(true)
      const state = scene.inspect()
      for (const hand of state.hands) expect(new THREE.Vector3(...hand.tip).length(), `${hand.name} fingertip stays outside the core at beat ${phase}`).toBeGreaterThan(.3 * state.coreScale)
      tips.push(state.hands[0]!.tip)
    }
    expect(new Set(tips.map(tip => tip.map(v => v.toFixed(3)).join())).size).toBeGreaterThan(1)
    scene.dispose()
    expect(root.children).toHaveLength(0)
  })
})
