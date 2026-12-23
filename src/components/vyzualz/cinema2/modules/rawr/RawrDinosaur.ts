import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { RAWR_JAW, RAWR_TREX_SCALE } from './RawrDomain'
import type { RawrPerformance } from './RawrPerformance'

/** How far in front of the lens the mouth stops at the end of a lunge: closer as Lunge Reach rises. */
export const rawrMouthGap = (reach: number) => 6.5 - 5 * reach

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

interface Channel { node: Three.Object3D; property: 'position' | 'quaternion' | 'scale'; interpolant: Three.Interpolant }

/**
 * The T-Rex: the file's one clip sampled directly (so a paused or repeated time always gives the same pose), blended between the calm
 * prowl and a bite, then steered on top: the body turns, the neck and head aim at the lens and the whole animal lunges for it.
 */
export class RawrDinosaur {
  readonly stage: Three.Group
  private readonly rig: Three.Group
  private readonly model: Three.Object3D
  /** How far the model is raised so its feet meet the floor. */
  private lift = 0
  private readonly channels: Channel[] = []
  private readonly head: Three.Object3D
  private readonly jaw: Three.Object3D
  private readonly mouth: Three.Object3D
  private readonly neck: Three.Object3D[]
  private readonly chest: Three.Object3D
  private readonly hips: Three.Object3D
  private readonly jawOpen: Three.Quaternion
  private readonly a: Three.Vector3
  private readonly b: Three.Vector3
  private readonly q: Three.Quaternion
  private readonly p: Three.Quaternion
  private readonly turn: Three.Quaternion
  private readonly axis: Three.Vector3
  private readonly offset: Three.Vector3

  constructor(library: Cinema2ThreeLibrary, parent: Three.Object3D, model: Three.Object3D, clip: Three.AnimationClip) {
    const T = library.THREE
    this.a = new T.Vector3(); this.b = new T.Vector3(); this.q = new T.Quaternion(); this.p = new T.Quaternion()
    this.turn = new T.Quaternion(); this.axis = new T.Vector3(); this.offset = new T.Vector3()
    this.stage = new T.Group(); this.stage.name = 'rawr-trex'
    this.rig = new T.Group()
    this.stage.add(this.rig)
    parent.add(this.stage)
    this.rig.add(model)
    this.model = model

    for (const track of clip.tracks) {
      const dot = track.name.lastIndexOf('.')
      const node = model.getObjectByName(track.name.slice(0, dot)), property = track.name.slice(dot + 1)
      if (!node || (property !== 'position' && property !== 'quaternion' && property !== 'scale')) continue
      // createInterpolant is the track's own sampler (linear, slerp or spline as authored).
      const interpolant = (track as unknown as { createInterpolant(): Three.Interpolant }).createInterpolant()
      this.channels.push({ node, property, interpolant })
    }

    const find = (prefix: string) => {
      let found: Three.Object3D | null = null
      model.traverse(object => { if (!found && object.name.startsWith(prefix)) found = object })
      if (!found) throw new Error(`The T-Rex has no "${prefix}" bone.`)
      return found as Three.Object3D
    }
    this.head = find('bn_Head'); this.jaw = find('bn_Jaw'); this.mouth = find('bn_Tongue3'); this.hips = find('bn_Spine')
    // Three neck bones below the head, then the chest they grow from.
    const chain = [this.head]
    for (let i = 0; i < 3 && chain[chain.length - 1]!.parent; i++) chain.push(chain[chain.length - 1]!.parent!)
    this.neck = chain.reverse()
    this.chest = this.neck[0]!.parent ?? this.neck[0]!

    model.traverse(object => {
      const mesh = object as Three.SkinnedMesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      // Its bounds follow the bind pose, and it lunges far outside them.
      mesh.frustumCulled = false
    })

    this.sample(RAWR_JAW.open)
    this.jawOpen = this.jaw.quaternion.clone()
    this.sample(RAWR_JAW.closed)
    // Stand it on the floor with its hips over the origin.
    this.stage.updateWorldMatrix(true, true)
    let floor = Infinity
    model.traverse(object => { if ((object as Three.Bone).isBone) floor = Math.min(floor, object.getWorldPosition(this.a).y) })
    this.lift = Number.isFinite(floor) ? -floor + 0.02 : 0
    this.pin()
  }

  /**
   * Holds the hips over the stage's origin. The clip walks the whole animal about by several units, which would carry it out of frame;
   * here only the stance and the lunge move it.
   */
  private pin() {
    this.model.position.set(0, this.lift, 0)
    this.stage.updateWorldMatrix(true, true)
    this.rig.worldToLocal(this.hips.getWorldPosition(this.b))
    this.model.position.set(-this.b.x, this.lift, -this.b.z)
    this.stage.updateWorldMatrix(true, true)
  }

  private sample(time: number) {
    for (const { node, property, interpolant } of this.channels) {
      const value = interpolant.evaluate(time) as ArrayLike<number>
      if (property === 'quaternion') node.quaternion.fromArray(value as number[])
      else node[property].fromArray(value as number[])
    }
  }

  private blend(time: number, weight: number) {
    if (weight <= 0) return
    for (const { node, property, interpolant } of this.channels) {
      const value = interpolant.evaluate(time) as ArrayLike<number>
      if (property === 'quaternion') node.quaternion.slerp(this.q.fromArray(value as number[]), weight)
      else node[property].lerp(this.a.fromArray(value as number[]), weight)
    }
  }

  private heading(from: Three.Object3D, to: Three.Object3D) {
    from.getWorldPosition(this.a); to.getWorldPosition(this.b)
    const x = this.b.x - this.a.x, y = this.b.y - this.a.y, z = this.b.z - this.a.z
    return { yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)) }
  }

  /** Turns a bone about a world axis, on top of its current pose. */
  private rotate(bone: Three.Object3D, axis: Three.Vector3, angle: number) {
    if (!bone.parent) return
    bone.parent.updateWorldMatrix(true, false)
    bone.parent.getWorldQuaternion(this.p)
    this.turn.setFromAxisAngle(axis, angle)
    // local' = parent⁻¹ · turn · parent · local
    bone.quaternion.premultiply(this.p).premultiply(this.turn).premultiply(this.p.invert())
  }

  /** `eye` and `target` are the camera's, after sway, in the space of the stage's parent. */
  apply(look: RawrPerformance, eye: Three.Vector3, target: Three.Vector3) {
    const { stance } = look
    this.sample(look.prowlTime)
    this.blend(look.biteTime, look.biteWeight)
    if (stance.roar > 0) this.jaw.quaternion.slerp(this.jawOpen, clamp(stance.roar, 0, 1))

    const azimuth = Math.atan2(eye.x - target.x, eye.z - target.z)
    const lunge = look.lunge, lock = Math.max(stance.lock, look.biteWeight, lunge)
    const creep = stance.creep * (1 - lunge)
    this.rig.scale.setScalar(RAWR_TREX_SCALE * look.size)
    this.stage.position.set(Math.sin(azimuth) * creep, -0.35 * Math.max(0, stance.crouch), Math.cos(azimuth) * creep)
    // Body: turn so the chest points where the pattern wants it, whatever the clip is doing.
    this.stage.rotation.y = 0
    this.pin()
    const chest = this.heading(this.hips, this.chest).yaw
    this.stage.rotation.y = wrap(azimuth + stance.body * (1 - lunge) - chest)
    this.stage.updateWorldMatrix(true, true)

    // Head: yaw and pitch toward the lens, shared along the neck.
    const now = this.heading(this.head, this.mouth)
    const wobble = stance.roar * Math.sin(look.time * 31) * 0.07
    const yaw = clamp(wrap(azimuth + stance.head * (1 - lunge) - now.yaw) * lock, -1.5, 1.5) + wobble
    this.head.getWorldPosition(this.a)
    const wanted = Math.atan2(eye.y - this.a.y, Math.hypot(eye.x - this.a.x, eye.z - this.a.z))
    const pitch = clamp((wanted * 0.6 - now.pitch) * lock - 0.22 * stance.crouch * (1 - lunge) + 0.45 * stance.roar, -0.7, 0.7)
    for (const bone of this.neck) {
      this.rotate(bone, this.axis.set(0, 1, 0), yaw / this.neck.length)
      const facing = now.yaw + yaw
      this.rotate(bone, this.axis.set(-Math.cos(facing), 0, Math.sin(facing)), pitch / this.neck.length)
    }
    this.stage.updateWorldMatrix(true, true)

    // Lunge: carry the mouth to just in front of the lens, from whichever view.
    if (lunge > 0) {
      this.mouth.getWorldPosition(this.a)
      this.offset.copy(target).sub(eye).normalize().multiplyScalar(rawrMouthGap(look.reach) * look.size).add(eye)
      this.offset.y -= 0.2
      this.offset.sub(this.a).multiplyScalar(lunge)
      this.offset.y = clamp(this.offset.y, -1.2, 6.5)
      this.stage.position.add(this.offset)
      this.stage.updateWorldMatrix(true, true)
    }
  }

  /** Where the mouth is, for tests and the flash light. */
  mouthPosition(out: Three.Vector3) { return this.mouth.getWorldPosition(out) }
  get jawAngle() { return this.jaw.quaternion.angleTo(this.jawOpen) }
}
