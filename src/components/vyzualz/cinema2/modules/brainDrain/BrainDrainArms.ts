/**
 * The chamber's four mechanical arms. The prepared chamber merges its parts by material, so the arms are cut back out of those meshes here:
 * each connected piece of geometry that lies along an arm joins that arm's upper arm, forearm or claw, and each of those hangs from its own
 * joint. The base and the shoulder disc stay with the room.
 *
 * The arms attend to the android: they close in while it gathers power, are driven back when it lets go, and each pattern gives them their
 * own routine, counted in beats. Angles are radians; `reach` and `bend` turn the arm toward the android when positive.
 */
import type * as Three from 'three'
import { BRAIN_DRAIN_PATTERNS, type BrainDrainPattern } from './BrainDrainDomain'

type Point = readonly [number, number, number]
export type BrainDrainArmSegment = 'upper' | 'fore' | 'hand'
export const BRAIN_DRAIN_ARM_SEGMENTS: readonly BrainDrainArmSegment[] = ['upper', 'fore', 'hand']

interface ArmRig { name: string; side: -1 | 1; overhead: boolean; shoulder: Point; elbow: Point; wrist: Point; tip: Point }
const rig = (name: string, side: -1 | 1, overhead: boolean, ...joints: Point[]): ArmRig => {
  const [shoulder, elbow, wrist, tip] = joints.map(([x, y, z]) => [x * side, y, z] as const)
  return { name, side, overhead, shoulder: shoulder!, elbow: elbow!, wrist: wrist!, tip: tip! }
}
const FLOOR: Point[] = [[4.15, 1.35, .93], [3.38, 2.42, .71], [2.56, 2.73, .52], [2.1, 2.82, .45]]
const OVERHEAD: Point[] = [[3.92, 5.48, .16], [3.48, 4.62, .13], [2.74, 4.06, -.01], [2.3, 3.88, -.04]]
/** Joint positions in the chamber model's own metres. */
export const BRAIN_DRAIN_ARMS: readonly ArmRig[] = [
  rig('floor-left', -1, false, ...FLOOR), rig('floor-right', 1, false, ...FLOOR),
  rig('overhead-left', -1, true, ...OVERHEAD), rig('overhead-right', 1, true, ...OVERHEAD),
]

/** Which arm piece a connected part of the chamber belongs to, from its bounds; `null` for everything that stays with the room. */
export function brainDrainArmPart(low: Point, high: Point): { arm: number; segment: BrainDrainArmSegment } | null {
  const x = (low[0] + high[0]) / 2, y = (low[1] + high[1]) / 2, z = (low[2] + high[2]) / 2
  // The hanging cables, racks and floor plates are all larger than any arm part.
  if (Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) > 1.6) return null
  const arm = BRAIN_DRAIN_ARMS.findIndex(a => Math.sign(x) === a.side && a.overhead === y > 3.4)
  if (arm < 0) return null
  const { shoulder, elbow, wrist, tip } = BRAIN_DRAIN_ARMS[arm]!
  const along = (from: Point, to: Point) => {
    const dx = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dx, dy)
    const t = ((x - from[0]) * dx + (y - from[1]) * dy) / length, clamped = Math.max(0, Math.min(length, t))
    return { t, length, distance: Math.hypot(x - from[0] - dx / length * clamped, y - from[1] - dy / length * clamped), depth: from[2] + (to[2] - from[2]) * clamped / length }
  }
  const upper = along(shoulder, elbow), fore = along(elbow, wrist), hand = along(wrist, tip)
  if (fore.t > fore.length + .12) return hand.distance < .55 && Math.abs(z - hand.depth) < .7 ? { arm, segment: 'hand' } : null
  const onUpper = upper.distance <= fore.distance + .02, piece = onUpper ? upper : fore
  if (piece.distance > .62 || Math.abs(z - piece.depth) > .7 || (onUpper && upper.t < .2)) return null
  return { arm, segment: onUpper ? 'upper' : 'fore' }
}

export interface BrainDrainArmPose { reach: number; bend: number; flick: number; roll: number }
const KEYS = ['reach', 'bend', 'flick', 'roll'] as const
const rest = (): BrainDrainArmPose => ({ reach: 0, bend: 0, flick: 0, roll: 0 })
/** Gathered around the android, and thrown back from it. */
const CLOSED: BrainDrainArmPose = { reach: .13, bend: .17, flick: .3, roll: 0 }
const OPEN: BrainDrainArmPose = { reach: -.27, bend: -.24, flick: -.4, roll: .9 }
/** As far as the joints go. Inward limits keep the claws clear of the android. */
export const BRAIN_DRAIN_ARM_LIMITS: Readonly<Record<keyof BrainDrainArmPose, readonly [number, number]>> =
  { reach: [-.36, .18], bend: [-.42, .25], flick: [-.6, .6], roll: [-1.6, 1.6] }

const { sin, max, min, PI, exp } = Math
const clamp = (value: number) => max(0, min(1, value))
const smooth = (value: number) => { const x = clamp(value); return x * x * (3 - 2 * x) }
const cycle = (beat: number, beats: number) => ((beat / beats) % 1 + 1) % 1
const mix = (from: BrainDrainArmPose, to: BrainDrainArmPose, amount: number) => { for (const key of KEYS) from[key] += (to[key] - from[key]) * amount; return from }

/** One pattern's routine for one arm (an index into `BRAIN_DRAIN_ARMS`) at beat `b`. */
export function brainDrainArmRoutine(pattern: BrainDrainPattern, b: number, arm: number): BrainDrainArmPose {
  const { side, overhead } = BRAIN_DRAIN_ARMS[arm]!
  switch (pattern) {
    // Idle servos: each arm scans slowly on its own.
    case 'dormant-circuit': return { reach: .06 * sin(b * PI / 8 + arm * 1.6), bend: .11 * sin(b * PI / 4 + arm * 2.1), flick: .22 * sin(b * PI / 4 + arm) ** 3, roll: .5 * sin(b * PI / 8 + arm) }
    case 'neural-pulse': {
      // One arm a beat stabs in and recoils, crossing the chamber corner to corner.
      const since = cycle(b - [0, 2, 3, 1][arm]!, 4) * 4, jab = exp(-since * 2.6) * smooth(since / .12)
      return { reach: .14 * jab - .03, bend: .26 * jab - .04, flick: -.45 * jab, roll: .25 * sin(b * PI / 4 + arm) }
    }
    case 'synaptic-cascade': {
      // A wave handed from arm to arm.
      const at = b * PI / 4 - [0, 3, 1, 2][arm]! * PI / 2
      return { reach: .13 * sin(at), bend: .2 * sin(at - .8), flick: .35 * sin(at - 1.6), roll: .7 * sin(at) }
    }
    case 'cortex-bloom': {
      // The arms open with the android as it rises, then close again as it sinks.
      const c = cycle(b, 16), rise = smooth(c / .72) * (1 - smooth((c - .86) / .14))
      return mix(mix(rest(), CLOSED, .5 * (1 - rise)), { ...OPEN, roll: 1.5 * side * sin(b * PI / 4) }, .9 * rise)
    }
    case 'memory-loop': {
      // They probe where it looks: the left pair, then the right.
      const probe = max(0, sin(b * PI / 4 - .5) * -side) ** 2
      return { reach: .15 * probe - .05, bend: (overhead ? .16 : .24) * probe - .05, flick: .4 * sin(b * PI / 2) * probe, roll: .6 * probe }
    }
    case 'feedback-spiral': {
      // Upper against lower, left against right, claws spinning.
      const s = sin(b * PI / 2) * (overhead ? -1 : 1) * -side
      return { reach: .12 * s - .06, bend: .2 * s - .06, flick: -.35 * s, roll: 1.5 * sin(b * PI / 4) * side }
    }
    // Crowding in on it and trembling.
    case 'signal-collapse': return { reach: .09 + .05 * sin(b * PI / 4 + arm), bend: .14 + .06 * sin(b * PI / 4 + arm), flick: .3 + .1 * sin(b * PI * 2 + arm * 2), roll: .2 * sin(b * PI + arm) }
    case 'reboot': {
      // Every arm together: a hard close and a harder release every four beats.
      const c = cycle(b, 4), charge = c < .72 ? smooth(c / .72) : 1 - smooth((c - .72) / .08), release = c < .72 ? 0 : c < .82 ? smooth((c - .72) / .08) : 1 - smooth((c - .82) / .18)
      return mix(mix(rest(), CLOSED, charge), OPEN, release)
    }
  }
}

export interface BrainDrainArmDrive {
  weights: readonly number[]
  beat: number
  /** The shared 0..1 audio channels. */
  response: Readonly<Record<string, number>>
  /** The android's own gather and release, so the arms answer it. */
  charge: number
  release: number
}

/** The blended pattern routines for all four arms, taken over by the music. */
export function brainDrainArmPoses({ weights, beat, response, charge, release }: BrainDrainArmDrive): BrainDrainArmPose[] {
  const a = (key: string) => clamp(response[key] ?? 0)
  return BRAIN_DRAIN_ARMS.map(({ side, overhead }, arm) => {
    const pose = rest()
    BRAIN_DRAIN_PATTERNS.forEach(({ value }, i) => {
      const weight = weights[i] ?? 0
      if (!weight) return
      const routine = brainDrainArmRoutine(value, beat, arm)
      for (const key of KEYS) pose[key] += routine[key] * weight
    })
    mix(pose, CLOSED, .55 * clamp(charge))
    mix(pose, OPEN, .7 * clamp(release))
    // The track outranks the pattern: a build draws the arms in, a drop throws them open.
    const drop = a('drop')
    mix(pose, CLOSED, a('build') * (1 - drop))
    mix(pose, OPEN, drop)
    // Hits land in the joints: the kick jabs the lower pair, the snare snaps the upper pair's claws.
    const kick = a('kick') * (overhead ? .45 : 1), snare = a('snare') * (overhead ? 1 : .45), mid = a('mid')
    pose.bend += .13 * kick + .09 * mid * sin(beat * PI + arm * 1.9)
    pose.flick += -.3 * kick + .4 * snare * side + .16 * a('high') * sin(beat * PI * 4 + arm * 2.3)
    pose.roll += .7 * snare * side + .5 * a('phrase') * side
    pose.reach += .07 * a('downbeat') - .06 * a('phrase') + .05 * a('bass') * sin(beat * PI / 2 + arm * PI / 2)
    for (const key of KEYS) pose[key] = max(BRAIN_DRAIN_ARM_LIMITS[key][0], min(BRAIN_DRAIN_ARM_LIMITS[key][1], pose[key]))
    return pose
  })
}

/** Cuts each mesh of `model` into the parts that stay and the parts that ride an arm. Geometry attributes are shared with the source. */
function splitArmMeshes(T: typeof Three, model: Three.Object3D, geo: <G extends Three.BufferGeometry>(g: G) => G) {
  const meshes: Three.Mesh[] = []
  model.traverse(object => { if ((object as Three.Mesh).isMesh) meshes.push(object as Three.Mesh) })
  const joints = BRAIN_DRAIN_ARMS.map((arm, i) => {
    const group = (name: string, at: Point, origin: Point, parent: Three.Object3D) => {
      const joint = new T.Group(); joint.name = `brain-drain-arm-${arm.name}-${name}`
      joint.position.set(at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]); parent.add(joint); return joint
    }
    const upper = group('upper', arm.shoulder, [0, 0, 0], model), fore = group('fore', arm.elbow, arm.shoulder, upper), hand = group('hand', arm.wrist, arm.elbow, fore)
    return { index: i, upper, fore, hand }
  })
  const pieces = new Set<string>()
  model.updateWorldMatrix(true, true)
  const toModel = new T.Matrix4().copy(model.matrixWorld).invert(), point = new T.Vector3()
  for (const mesh of meshes) {
    const source = mesh.geometry, position = source.getAttribute('position'), index = source.index
    if (!index) continue
    const local = new T.Matrix4().multiplyMatrices(toModel, mesh.matrixWorld)
    const parent = Int32Array.from({ length: position.count }, (_, i) => i)
    const find = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!; return i }
    const union = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) parent[a] = b }
    for (let i = 0; i < index.count; i += 3) { union(index.getX(i), index.getX(i + 1)); union(index.getX(i), index.getX(i + 2)) }
    // Vertices split for shading still sit at the same place, and belong to the same piece.
    const at = new Float32Array(position.count * 3), seen = new Map<string, number>()
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(local); point.toArray(at, i * 3)
      const key = `${Math.round(point.x * 500)},${Math.round(point.y * 500)},${Math.round(point.z * 500)}`, twin = seen.get(key)
      if (twin === undefined) seen.set(key, i); else union(i, twin)
    }
    const bounds = new Map<number, [number, number, number, number, number, number]>()
    for (let i = 0; i < position.count; i++) {
      const root = find(i), x = at[i * 3]!, y = at[i * 3 + 1]!, z = at[i * 3 + 2]!, b = bounds.get(root)
      if (!b) bounds.set(root, [x, y, z, x, y, z])
      else { b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = min(b[2], z); b[3] = max(b[3], x); b[4] = max(b[4], y); b[5] = max(b[5], z) }
    }
    const parts = new Map([...bounds].map(([root, b]) => [root, brainDrainArmPart([b[0], b[1], b[2]], [b[3], b[4], b[5]])]))
    const lists = new Map<string, number[]>()
    for (let i = 0; i < index.count; i += 3) {
      const part = parts.get(find(index.getX(i))), key = part ? `${part.arm}:${part.segment}` : ''
      let list = lists.get(key); if (!list) lists.set(key, list = [])
      list.push(index.getX(i), index.getX(i + 1), index.getX(i + 2))
    }
    if (lists.size === 1 && lists.has('')) continue
    const subset = (list: number[]) => {
      const g = geo(new T.BufferGeometry())
      for (const [name, attribute] of Object.entries(source.attributes)) g.setAttribute(name, attribute)
      g.setIndex(list); return g
    }
    for (const [key, list] of lists) {
      if (!key) continue
      const [armIndex, segment] = key.split(':') as [string, BrainDrainArmSegment]
      const arm = BRAIN_DRAIN_ARMS[Number(armIndex)]!, pivot = segment === 'upper' ? arm.shoulder : segment === 'fore' ? arm.elbow : arm.wrist
      const part = new T.Mesh(subset(list), mesh.material); part.name = `${mesh.name}-${arm.name}-${segment}`
      new T.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]).multiply(local).decompose(part.position, part.quaternion, part.scale)
      joints[Number(armIndex)]![segment].add(part); pieces.add(key)
    }
    mesh.geometry = subset(lists.get('') ?? [])
  }
  return { joints, pieces }
}

export function createBrainDrainArms(T: typeof Three, model: Three.Object3D, geo: <G extends Three.BufferGeometry>(g: G) => G) {
  const { joints, pieces } = splitArmMeshes(T, model, geo)
  const forward = new T.Vector3(0, 0, 1), axis = new T.Vector3(), turn = new T.Quaternion(), twist = new T.Quaternion()
  let worn: BrainDrainArmPose[] | null = null
  return {
    /** How many of the twelve arm pieces were found in the model. */
    pieces: pieces.size,
    /** `travel` is the Movement, Articulation and Motion Safety amount; zero holds the arms in their authored rest. */
    update(drive: BrainDrainArmDrive, travel: number, seconds: number) {
      const wanted = brainDrainArmPoses(drive), blend = worn ? 1 - exp(-max(0, seconds) * (11 + 9 * clamp(drive.release))) : 1
      if (!worn) worn = wanted
      else worn.forEach((pose, i) => mix(pose, wanted[i]!, blend))
      for (const { index, upper, fore, hand } of joints) {
        const arm = BRAIN_DRAIN_ARMS[index]!, pose = worn[index]!, limit = (key: keyof BrainDrainArmPose) => max(BRAIN_DRAIN_ARM_LIMITS[key][0], min(BRAIN_DRAIN_ARM_LIMITS[key][1], pose[key] * travel))
        // Turning toward the middle is clockwise for one side and the other way up top.
        const inward = arm.side * (arm.overhead ? -1 : 1)
        upper.quaternion.setFromAxisAngle(forward, inward * limit('reach'))
        fore.quaternion.setFromAxisAngle(forward, inward * limit('bend'))
        axis.set(arm.tip[0] - arm.wrist[0], arm.tip[1] - arm.wrist[1], arm.tip[2] - arm.wrist[2]).normalize()
        hand.quaternion.copy(turn.setFromAxisAngle(forward, inward * limit('flick'))).multiply(twist.setFromAxisAngle(axis, limit('roll')))
      }
    },
    /** Upper arm, forearm and claw orientations, arm by arm. */
    inspect: () => joints.flatMap(({ upper, fore, hand }) => [upper, fore, hand].flatMap(joint => joint.quaternion.toArray())),
  }
}
