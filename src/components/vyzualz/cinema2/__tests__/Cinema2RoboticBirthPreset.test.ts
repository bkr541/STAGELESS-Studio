import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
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

  it('ships a hand model with all nineteen named finger joints, credited under CC BY 4.0', () => {
    const glb = readFileSync('public/cinema2/models/robotic-birth-hand.glb'), json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'))
    const names = new Set((json.nodes as { name?: string }[]).map(node => node.name))
    const joints = [0, 1, 2, 3, 4].flatMap(f => [0, 1, 2, 3].map(j => `finger-${f}-joint-${j}`)).filter(name => names.has(name))
    expect(joints).toHaveLength(19)
    expect(names.has('finger-0-joint-3')).toBe(false)
    const record = JSON.parse(readFileSync('assets/cinema2/cinema2-robotic-birth-hand/asset.json', 'utf8'))
    expect(record).toMatchObject({ license: 'CC-BY-4.0', files: { high: 'public/cinema2/models/robotic-birth-hand.glb' } })
    expect(record.attribution).toContain('Etherium Hand Prosthetic by ekngo92')
  })

  it('poses both hands around the core from the shipped joints, animates them and disposes only what it created', () => {
    const template = handTemplate(), templateGold = template.getObjectByName('gold-cable') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
    const disposeTemplateMaterial = vi.spyOn(templateGold.material, 'dispose')
    const root = new THREE.Group(), scene = new RoboticBirthScene(library, root, template), performance = new RoboticBirthPerformance()
    for (const name of ['robotic-birth-hand-upper', 'robotic-birth-hand-lower', 'robotic-birth-core-sphere', 'robotic-birth-core-halo', 'robotic-birth-core-light']) expect(root.getObjectByName(name), name).toBeDefined()
    const tips: number[][] = []
    for (const phase of [0, 2, 4, 6]) {
      performance.phase = phase
      scene.apply(performance, 'high'); root.updateMatrixWorld(true)
      const state = scene.inspect()
      for (const hand of state.hands) {
        expect(hand.joints).toBe(19)
        expect(new THREE.Vector3(...hand.tip).length(), `${hand.name} fingertip stays outside the core at beat ${phase}`).toBeGreaterThan(.24 * state.coreScale)
      }
      tips.push(state.hands[0]!.tip)
    }
    expect(new Set(tips.map(tip => tip.map(v => v.toFixed(3)).join())).size).toBeGreaterThan(1)
    // The hands wear this scene's glowing copy of the gold; the asset's own material is never changed or disposed.
    const glowing: THREE.MeshStandardMaterial[] = []
    root.traverse(object => { const m = (object as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.name === 'Gold') glowing.push(m) })
    expect(glowing).toHaveLength(2); expect(glowing.every(m => m !== templateGold.material && m.emissiveIntensity > 0)).toBe(true)
    expect(templateGold.material.emissive.getHex()).toBe(0)
    scene.dispose()
    expect(root.children).toHaveLength(0)
    expect(disposeTemplateMaterial).not.toHaveBeenCalled()
  })
})

/** A stand-in with the shipped hand's structure: palm space with fingers along +Z, the palm facing -Y, and the real joint pivots. */
function handTemplate(): THREE.Object3D {
  const pivots: [number, number, number][][] = [
    [[.233, -.033, .23], [.277, -.069, .324], [.287, -.137, .426]],
    [[.068, .052, .318], [.088, .021, .476], [.102, -.044, .682], [.113, -.131, .828]],
    [[-.042, .073, .294], [-.042, .039, .481], [-.042, -.035, .723], [-.042, -.136, .893]],
    [[-.164, .078, .362], [-.164, .05, .509], [-.164, -.009, .699], [-.157, -.088, .834]],
    [[-.268, .052, .393], [-.274, .029, .504], [-.276, -.017, .647], [-.271, -.078, .749]],
  ]
  const model = new THREE.Group(), palm = new THREE.Group(); palm.name = 'palm'; model.add(palm)
  const gold = new THREE.Mesh(new THREE.BoxGeometry(.4, .05, .6), new THREE.MeshStandardMaterial({ name: 'Gold' })); gold.name = 'gold-cable'; palm.add(gold)
  pivots.forEach((finger, f) => {
    let parent: THREE.Object3D = palm, previous = [0, 0, 0]
    finger.forEach((pivot, j) => {
      const joint = new THREE.Group(); joint.name = `finger-${f}-joint-${j}`; joint.position.set(pivot[0] - previous[0]!, pivot[1] - previous[1]!, pivot[2] - previous[2]!)
      joint.add(new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .12), new THREE.MeshStandardMaterial()))
      parent.add(joint); parent = joint; previous = pivot
    })
  })
  return model
}
