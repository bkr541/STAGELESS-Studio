import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { NA_BODY_Y, NA_LEG_YAWS, NA_LEGS, type NeedleArrayField } from './NeedleArrayDomain'

export interface NeedleArraySpiderMaterials {
  armor: Three.MeshStandardMaterial
  dark: Three.MeshStandardMaterial
  trim: Three.MeshStandardMaterial
  cage: Three.MeshStandardMaterial
  eye: Three.MeshBasicMaterial
  core: Three.MeshBasicMaterial
  lamp: Three.MeshBasicMaterial
}

type V3 = readonly [number, number, number]
/** Upper and lower leg lengths (m). */
const UPPER = 2.7, LOWER = 3.9
const TAU = Math.PI * 2
const FINS = 2, SLATS = 7
/** The body (egg, face, fins) is built at unit scale and enlarged by this; hips sit on the enlarged shell. */
const BODY_SCALE = 1.2

interface Leg { hip: Three.Group; upper: Three.Group; lower: Three.Group; yaw: number; offset: V3 }

/**
 * The mechanical spider: an egg-shaped caged body, a faceted face plate with two eyes, two slatted collector fins and eight
 * two-segment legs. Legs are solved with two-bone IK to feet that stay planted on the floor, so a crouch or a pounce flexes the legs
 * instead of dragging them. Built once; `pose` only rewrites transforms.
 */
export class NeedleArraySpider {
  readonly group: Three.Group
  readonly body: Three.Group
  /** Fin tips, left then right: where the arcs land. */
  readonly anchors: Three.Object3D[] = []
  /** Where the eye and core lights sit. */
  readonly eyePoint: Three.Object3D
  readonly corePoint: Three.Object3D
  private readonly legs: Leg[] = []
  private readonly fins: { group: Three.Group; slats: Three.Group[]; side: number }[] = []
  private readonly hip = { x: 0, y: 0, z: 0 }

  constructor(private readonly library: Cinema2ThreeLibrary, mats: NeedleArraySpiderMaterials, geometries: Set<Three.BufferGeometry>) {
    const T = library.THREE
    this.group = new T.Group(); this.group.name = 'needle-array-spider'
    this.body = new T.Group(); this.body.name = 'needle-array-body'; this.body.scale.setScalar(BODY_SCALE); this.group.add(this.body)
    const geo = <G extends Three.BufferGeometry>(g: G) => { geometries.add(g); return g }
    const put = (parent: Three.Object3D, geometry: Three.BufferGeometry, material: Three.Material, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], shadow = true) => {
      const mesh = new T.Mesh(geometry, material)
      mesh.position.set(...at); mesh.rotation.set(...turn); mesh.scale.set(...scale); mesh.castShadow = shadow
      parent.add(mesh)
      return mesh
    }

    // ── Body: glowing core inside a ribbed cage with armor caps ──────────────
    put(this.body, geo(new T.SphereGeometry(0.62, 20, 14)), mats.core, [0, 0, 0], [0, 0, 0], [1, 1.15, 1.4], false)
    put(this.body, geo(new T.SphereGeometry(1, 28, 18, 0, TAU, 0, 1.25)), mats.armor, [0, 0, 0], [0, 0, 0], [1, 1.15, 1.4])
    put(this.body, geo(new T.SphereGeometry(1, 28, 18, 0, TAU, Math.PI - 1, 1)), mats.dark, [0, 0, 0], [0, 0, 0], [0.97, 1.1, 1.36])
    const cage = new T.Group(); cage.scale.set(1.04, 1.18, 1.44); this.body.add(cage)
    const rib = geo(new T.TorusGeometry(1, 0.03, 6, 40))
    for (let k = 0; k < 4; k++) put(cage, rib, mats.cage, [0, 0, 0], [0, k * Math.PI / 4, 0])
    for (const y of [-0.55, 0, 0.55]) put(cage, geo(new T.TorusGeometry(Math.sqrt(1 - y * y), 0.034, 6, 48)), mats.cage, [0, y, 0], [Math.PI / 2, 0, 0])
    put(this.body, geo(new T.CylinderGeometry(0.34, 0.42, 0.16, 10)), mats.trim, [0, 1.2, -0.05])

    // ── Face: an angular plate with two slanted eyes ─────────────────────────
    const outline: readonly (readonly [number, number])[] = [[0, 0.86], [0.7, 0.46], [0.82, -0.1], [0.46, -0.74], [0, -0.94], [-0.46, -0.74], [-0.82, -0.1], [-0.7, 0.46]]
    const shape = new T.Shape()
    outline.forEach(([x, y], i) => i ? shape.lineTo(x * 0.62, y * 0.62) : shape.moveTo(x * 0.62, y * 0.62)); shape.closePath()
    const face = geo(new T.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 1 }))
    put(this.body, face, mats.armor, [0, 0.08, 1.3], [-0.12, 0, 0])
    const brow = geo(new T.BoxGeometry(0.78, 0.05, 0.06))
    put(this.body, brow, mats.trim, [0, 0.42, 1.62], [-0.12, 0, 0])
    put(this.body, geo(new T.BoxGeometry(0.18, 0.5, 0.05)), mats.dark, [0, -0.18, 1.62], [-0.12, 0, 0])
    const eye = geo(new T.BoxGeometry(0.3, 0.075, 0.05))
    for (const side of [-1, 1]) put(this.body, eye, mats.eye, [0.25 * side, 0.2, 1.64], [-0.12, 0, -0.4 * side], [1, 1, 1], false)
    this.eyePoint = new T.Object3D(); this.eyePoint.position.set(0, 0.25, 1.9); this.body.add(this.eyePoint)
    this.corePoint = new T.Object3D(); this.body.add(this.corePoint)

    // ── Collector fins ───────────────────────────────────────────────────────
    const slat = geo(new T.BoxGeometry(0.09, 2.9, 0.035).translate(0, 1.45, 0))
    const edge = geo(new T.BoxGeometry(0.035, 2.9, 0.05).translate(0, 1.45, 0))
    const rail = geo(new T.BoxGeometry(1.2, 0.05, 0.07))
    for (let f = 0; f < FINS; f++) {
      const side = f === 0 ? -1 : 1, group = new T.Group(); group.position.set(0.85 * side, 1.0, -0.75); this.body.add(group)
      const slats: Three.Group[] = []
      for (let k = 0; k < SLATS; k++) {
        const holder = new T.Group(); group.add(holder); slats.push(holder)
        put(holder, slat, mats.armor)
        if (k === 0 || k === SLATS - 1) put(holder, edge, mats.lamp, [0.065 * (k ? 1 : -1), 0, 0], [0, 0, 0], [1, 1, 1], false)
      }
      for (const y of [0.9, 1.9]) put(group, rail, mats.trim, [0, y, 0])
      const anchor = new T.Object3D(); anchor.position.set(0, 2.95, 0); group.add(anchor); this.anchors.push(anchor)
      this.fins.push({ group, slats, side })
    }

    // ── Legs ─────────────────────────────────────────────────────────────────
    const upperBone = geo(new T.CylinderGeometry(0.12, 0.17, UPPER, 8).rotateX(Math.PI / 2).translate(0, 0, UPPER / 2))
    const shin = LOWER - 0.5
    const lowerBone = geo(new T.CylinderGeometry(0.06, 0.13, shin, 8).rotateX(Math.PI / 2).translate(0, 0, shin / 2))
    const coxa = geo(new T.SphereGeometry(0.26, 12, 10)), knee = geo(new T.SphereGeometry(0.24, 12, 10)), lamp = geo(new T.SphereGeometry(0.1, 8, 6))
    const kneeRing = geo(new T.TorusGeometry(0.3, 0.028, 6, 14))
    // The point of each foot, then three stripes up the shin.
    const tip = geo(new T.ConeGeometry(0.06, 0.5, 8).rotateX(Math.PI / 2).translate(0, 0, shin + 0.25))
    const stripe = geo(new T.TorusGeometry(1, 0.022, 5, 12))
    for (let i = 0; i < NA_LEGS; i++) {
      const yaw = NA_LEG_YAWS[i]!
      const hip = new T.Group(); this.group.add(hip)
      put(hip, coxa, mats.armor)
      const upper = new T.Group(); hip.add(upper)
      put(upper, upperBone, mats.armor)
      const joint = new T.Group(); joint.position.set(0, 0, UPPER); upper.add(joint)
      put(joint, knee, mats.dark); put(joint, kneeRing, mats.cage, [0, 0, 0]); put(joint, kneeRing, mats.cage, [0, 0, 0], [0, Math.PI / 2, 0], [1, 1, 1])
      put(joint, lamp, mats.lamp, [0, 0.2, 0.05], [0, 0, 0], [1, 1, 1], false)
      const lower = new T.Group(); joint.add(lower)
      put(lower, lowerBone, mats.armor); put(lower, tip, mats.dark)
      ;([0.62, 0.74, 0.86] as const).forEach((t, k) => {
        const radius = 0.13 + (0.06 - 0.13) * t + 0.02
        put(lower, stripe, k % 2 ? mats.trim : mats.dark, [0, 0, shin * t], [0, 0, 0], [radius, radius, 1])
      })
      this.legs.push({ hip, upper, lower, yaw, offset: [Math.sin(yaw) * 0.95 * BODY_SCALE, -0.25 * BODY_SCALE, Math.cos(yaw) * 1.25 * BODY_SCALE] })
    }
  }

  /** Where the first leg's hip is, after `pose` (for tests). */
  get hipWorld() { return this.hip }

  pose(field: NeedleArrayField, legMotion: number, finSpread: number) {
    const bodyY = NA_BODY_Y + field.bodyLift, pitch = field.bodyPitch, c = Math.cos(pitch), s = Math.sin(pitch)
    this.body.position.set(0, bodyY, field.bodyForward); this.body.rotation.set(pitch, 0, 0)
    for (let i = 0; i < NA_LEGS; i++) {
      const leg = this.legs[i]!
      // Hip in world space: the body's pitch turns the offset about X.
      const hx = leg.offset[0], hy = bodyY + leg.offset[1] * c - leg.offset[2] * s, hz = field.bodyForward + leg.offset[1] * s + leg.offset[2] * c
      const direction = leg.yaw + field.legSwing[i]! * legMotion, reach = field.legReach[i]!
      const dx = Math.sin(direction) * reach - hx, dz = Math.cos(direction) * reach - hz, dy = field.legLift[i]! * legMotion - hy
      leg.hip.position.set(hx, hy, hz); leg.hip.rotation.y = Math.atan2(dx, dz)
      // Two-bone solve in the leg's own vertical plane; the knee stays above the line from hip to foot.
      const run = Math.hypot(dx, dz), D = Math.max(Math.abs(UPPER - LOWER) + 0.05, Math.min(UPPER + LOWER - 0.05, Math.hypot(run, dy)))
      const knee = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + LOWER * LOWER - D * D) / (2 * UPPER * LOWER))))
      const shoulder = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + D * D - LOWER * LOWER) / (2 * UPPER * D))))
      leg.upper.rotation.x = -(Math.atan2(dy, run) + shoulder)
      leg.lower.rotation.x = Math.PI - knee
      if (i === 0) { this.hip.x = hx; this.hip.y = hy; this.hip.z = hz }
    }
    const open = Math.max(0, Math.min(1, field.fin * finSpread))
    for (const fin of this.fins) {
      fin.group.rotation.set(-(0.15 + 0.3 * open), 0, -fin.side * (0.2 + 0.5 * open))
      const spread = 0.045 + 0.1 * open
      fin.slats.forEach((holder, k) => { holder.rotation.z = (k - (SLATS - 1) / 2) * spread })
    }
  }
}
