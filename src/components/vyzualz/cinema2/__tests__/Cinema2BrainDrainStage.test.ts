import { beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { BRAIN_DRAIN_ARM_LIMITS, BRAIN_DRAIN_ARMS, brainDrainArmPoses, brainDrainArmRoutine } from '../modules/brainDrain/BrainDrainArms'
import { BRAIN_DRAIN_CAMERA, BRAIN_DRAIN_CAMERA_RULES } from '../modules/brainDrain/BrainDrainCamera'
import { BRAIN_DRAIN_PATTERNS } from '../modules/brainDrain/BrainDrainDomain'
import { brainDrainStage } from './support/brainDrainStage'

const only = (i: number) => BRAIN_DRAIN_PATTERNS.map((_, k) => k === i ? 1 : 0)
const drive = (i: number, beat: number, response: Record<string, number> = {}) => ({ weights: only(i), beat, response, charge: 0, release: 0 })
const BUSY = { kick: 1, downbeat: 1, snare: 1, mid: 1, high: 1, energy: 1, bass: 1, phrase: 1 }
const RESPONSES: Record<string, number>[] = [{}, { drop: 1 }, { build: 1 }, BUSY]

describe('BRAIN DRAIN mechanical arm choreography', () => {
  it('gives every pattern its own arm routine', () => {
    const signatures = BRAIN_DRAIN_PATTERNS.map(({ value }) => JSON.stringify(Array.from({ length: 64 }, (_, i) => BRAIN_DRAIN_ARMS.map((_, arm) => brainDrainArmRoutine(value, i / 4, arm)))))
    expect(new Set(signatures).size).toBe(8)
    for (const { value } of BRAIN_DRAIN_PATTERNS) for (let arm = 0; arm < 4; arm++) {
      const reach = Array.from({ length: 640 }, (_, i) => brainDrainArmRoutine(value, i / 20, arm).reach)
      expect(Math.max(...reach) - Math.min(...reach), `${value} arm ${arm} moves`).toBeGreaterThan(.08)
    }
  })
  it('jolts on hits, draws in on a build, throws open on a drop and stays inside the joint limits', () => {
    for (let i = 0; i < 8; i++) {
      const quiet = brainDrainArmPoses(drive(i, 1.3)), hit = brainDrainArmPoses(drive(i, 1.3, { kick: 1, snare: 1 }))
      const built = brainDrainArmPoses(drive(i, 1.3, { build: 1 })), dropped = brainDrainArmPoses(drive(i, 1.3, { drop: 1 }))
      for (let arm = 0; arm < 4; arm++) {
        expect(Math.abs(hit[arm]!.flick - quiet[arm]!.flick) + Math.abs(hit[arm]!.bend - quiet[arm]!.bend)).toBeGreaterThan(.05)
        expect(built[arm]!.reach).toBeGreaterThan(dropped[arm]!.reach + .3)
      }
      for (let beat = 0; beat < 32; beat += .3) for (const pose of brainDrainArmPoses(drive(i, beat, BUSY))) for (const [key, [low, high]] of Object.entries(BRAIN_DRAIN_ARM_LIMITS)) {
        const value = pose[key as keyof typeof pose]
        expect(value).toBeGreaterThanOrEqual(low); expect(value).toBeLessThanOrEqual(high)
      }
    }
  })
})

describe('BRAIN DRAIN posed chamber', () => {
  let stage: Awaited<ReturnType<typeof brainDrainStage>>
  beforeAll(async () => { stage = await brainDrainStage() }, 120_000)
  const arms = () => (stage.scene.inspect() as { armPose: number[] }).armPose

  it('cuts all four arms into three jointed pieces without losing a triangle', () => {
    expect((stage.scene.inspect() as { armPieces: number }).armPieces).toBe(12)
    let triangles = 0
    stage.root.getObjectByName('brain-drain-chamber')!.traverse(object => {
      const mesh = object as THREE.Mesh
      if (mesh.isMesh && mesh.parent?.name !== 'brain-drain-chamber' && mesh.geometry.index && mesh.geometry.getAttribute('position')) triangles += mesh.geometry.index.count / 3
    })
    // Every triangle of the prepared model; the light shaft and platform pool hang directly from the group and are not counted.
    expect(triangles).toBe(188556)
  })
  it('leaves every arm piece exactly where it was authored while motion is held', () => {
    stage.apply({ weights: only(1), phase: 6, response: BUSY, safety: 0 })
    for (const arm of BRAIN_DRAIN_ARMS) {
      const hand = stage.root.getObjectByName(`brain-drain-arm-${arm.name}-hand`)!
      expect(hand.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6)
    }
  })
  it('moves the claws to the music and keeps them off the android', () => {
    const tips = () => BRAIN_DRAIN_ARMS.map(arm => {
      const hand = stage.root.getObjectByName(`brain-drain-arm-${arm.name}-hand`)!
      return hand.localToWorld(new THREE.Vector3(arm.tip[0] - arm.wrist[0], arm.tip[1] - arm.wrist[1], arm.tip[2] - arm.wrist[2]))
    })
    let nearest = Infinity
    const travelled = [0, 0, 0, 0]
    for (let i = 0; i < 8; i++) {
      let before: THREE.Vector3[] | null = null
      for (let beat = 0; beat < 16; beat += .25) {
        stage.apply({ weights: only(i), phase: beat, response: beat % 1 ? {} : { kick: 1 } })
        const now = tips()
        now.forEach((tip, arm) => { nearest = Math.min(nearest, Math.abs(tip.x)); if (before) travelled[arm]! += tip.distanceTo(before[arm]!) })
        before = now
      }
    }
    for (const distance of travelled) expect(distance).toBeGreaterThan(20)
    expect(nearest).toBeGreaterThan(3)
    const still = arms(); stage.apply({ weights: only(0), phase: 0, response: { drop: 1 } })
    expect(arms().some((v, i) => Math.abs(v - still[i]!) > .02)).toBe(true)
  })
  it('keeps the whole android in frame from the hero, orbit and every music-directed camera position', () => {
    const points: THREE.Vector3[] = []
    for (let i = 0; i < 8; i++) for (const response of RESPONSES)
      for (let beat = 0; beat < 32; beat += 1) { stage.apply({ weights: only(i), phase: beat, response }); points.push(...stage.androidPoints(61)) }
    const hero = BRAIN_DRAIN_CAMERA.transform!.position!, aim = BRAIN_DRAIN_CAMERA.target!, fov = BRAIN_DRAIN_CAMERA.fovDegrees!
    const orbit = BRAIN_DRAIN_CAMERA.rigVariants!.orbit as { points: readonly { position: readonly number[]; target: readonly number[]; fovDegrees: number }[] }
    const shots = orbit.points.map(p => ({ name: 'orbit', position: [...p.position], target: [...p.target], fov: p.fovDegrees }))
    for (const rule of BRAIN_DRAIN_CAMERA_RULES) {
      const shot = { name: String(rule.id), position: [...hero], target: [...aim], fov }
      for (const action of rule.actions) {
        const { property } = action.target as { property: string }, value = (action as { value: number | number[] }).value
        if (property === 'fovDegrees') shot.fov += value as number
        else (property === 'target' ? shot.target : shot.position).forEach((_, c, list) => { list[c]! += (value as number[])[c]! })
      }
      shots.push(shot)
    }
    const camera = new THREE.PerspectiveCamera()
    for (const shot of shots) {
      camera.fov = shot.fov; camera.aspect = BRAIN_DRAIN_CAMERA.minAspect!; camera.updateProjectionMatrix()
      camera.position.fromArray(shot.position); camera.lookAt(new THREE.Vector3().fromArray(shot.target)); camera.updateMatrixWorld(true)
      const furthest = points.reduce((most, point) => { const at = point.clone().project(camera); return Math.max(most, Math.abs(at.x), Math.abs(at.y)) }, 0)
      expect(furthest, shot.name).toBeLessThan(.99)
    }
  }, 120_000)
})
