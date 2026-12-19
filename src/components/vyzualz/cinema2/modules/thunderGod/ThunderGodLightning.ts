import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { ThunderGodVec } from './ThunderGodDomain'

export const TG_BOLT_VARIANTS = 6

const seeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A forked path by repeated midpoint displacement across the direction of travel. */
export function thunderGodForkPath(a: ThunderGodVec, b: ThunderGodVec, amplitude: number, depth: number, random: () => number): ThunderGodVec[] {
  let points: ThunderGodVec[] = [a, b]
  for (let level = 0; level < depth; level++) {
    const next: ThunderGodVec[] = []
    for (let i = 0; i + 1 < points.length; i++) {
      const p = points[i]!, q = points[i + 1]!
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const, length = Math.hypot(...d) || 1
      const off = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1] as const
      const along = (off[0] * d[0] + off[1] * d[1] + off[2] * d[2]) / (length * length)
      const scale = amplitude / 1.85 ** level
      next.push(p, [
        (p[0] + q[0]) / 2 + (off[0] - d[0] * along) * scale,
        (p[1] + q[1]) / 2 + (off[1] - d[1] * along) * scale,
        (p[2] + q[2]) / 2 + (off[2] - d[2] * along) * scale,
      ])
    }
    next.push(points[points.length - 1]!)
    points = next
  }
  return points
}

/** Tube rings along a polyline, tapering from `radius` to `radius * taper`; appends into shared position and index lists. */
function appendTube(positions: number[], indices: number[], path: readonly ThunderGodVec[], radius: number, taper: number, sides: number) {
  const base = positions.length / 3
  for (let i = 0; i < path.length; i++) {
    const before = path[Math.max(0, i - 1)]!, after = path[Math.min(path.length - 1, i + 1)]!
    let tx = after[0] - before[0], ty = after[1] - before[1], tz = after[2] - before[2]
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl; ty /= tl; tz /= tl
    // Any axis not parallel to the tangent gives a stable ring frame.
    const up: ThunderGodVec = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    let ux = ty * up[2] - tz * up[1], uy = tz * up[0] - tx * up[2], uz = tx * up[1] - ty * up[0]
    const ul = Math.hypot(ux, uy, uz) || 1
    ux /= ul; uy /= ul; uz /= ul
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux
    const r = radius * (1 + (taper - 1) * i / Math.max(1, path.length - 1))
    for (let s = 0; s < sides; s++) {
      const angle = s / sides * Math.PI * 2, c = Math.cos(angle) * r, k = Math.sin(angle) * r, p = path[i]!
      positions.push(p[0] + ux * c + vx * k, p[1] + uy * c + vy * k, p[2] + uz * c + vz * k)
    }
  }
  for (let i = 0; i + 1 < path.length; i++) for (let s = 0; s < sides; s++) {
    const a = base + i * sides + s, b = base + i * sides + (s + 1) % sides
    indices.push(a, b, b + sides, a, b + sides, a + sides)
  }
}

export interface ThunderGodBoltSpec { from: ThunderGodVec; to: ThunderGodVec; amplitude: number; radius: number; depth: number; seed: number }

/**
 * One lightning channel: several pre-forked variants of a white core inside a soft colored sheath. A strike only picks which variant
 * is visible and how bright it is, so nothing is generated while playing.
 */
export class ThunderGodBolt {
  readonly group: Three.Group
  private readonly variants: Three.Group[] = []
  private readonly core: Three.MeshBasicMaterial
  private readonly sheath: Three.MeshBasicMaterial
  private readonly from: Three.Vector3
  private readonly to: Three.Vector3
  private readonly rest: Three.Vector3
  private readonly moved: Three.Vector3
  private readonly heading: Three.Vector3
  private readonly offset: Three.Vector3
  private readonly turn: Three.Quaternion

  constructor(library: Cinema2ThreeLibrary, spec: ThunderGodBoltSpec, materials: Set<Three.Material>, geometries: Set<Three.BufferGeometry>) {
    const T = library.THREE
    this.group = new T.Group()
    this.from = new T.Vector3(...spec.from); this.to = new T.Vector3(...spec.to)
    this.rest = new T.Vector3().subVectors(this.from, this.to); this.moved = new T.Vector3(); this.heading = new T.Vector3(); this.offset = new T.Vector3(); this.turn = new T.Quaternion()
    this.core = new T.MeshBasicMaterial({ color: 0xffffff, fog: false })
    this.sheath = new T.MeshBasicMaterial({ color: 0x639cff, fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
    materials.add(this.core); materials.add(this.sheath)
    for (let v = 0; v < TG_BOLT_VARIANTS; v++) {
      const random = seeded(spec.seed * 97 + v * 13 + 1), variant = new T.Group()
      const main = thunderGodForkPath(spec.from, spec.to, spec.amplitude, spec.depth, random)
      const paths: { path: ThunderGodVec[]; radius: number; taper: number }[] = [{ path: main, radius: spec.radius, taper: 0.75 }]
      for (const at of [0.3, 0.55, 0.72]) {
        const start = main[Math.floor(at * (main.length - 1))]!, reach = spec.amplitude * 1.9
        const end: ThunderGodVec = [
          start[0] + (spec.to[0] - spec.from[0]) * 0.13 + (random() * 2 - 1) * reach,
          start[1] + (spec.to[1] - spec.from[1]) * 0.13 + (random() * 2 - 1) * reach,
          start[2] + (spec.to[2] - spec.from[2]) * 0.13 + (random() * 2 - 1) * reach,
        ]
        paths.push({ path: thunderGodForkPath(start, end, spec.amplitude * 0.34, 3, random), radius: spec.radius * 0.6, taper: 0.15 })
      }
      for (const [material, scale, sides] of [[this.core, 1, 5], [this.sheath, 4.2, 6]] as const) {
        const positions: number[] = [], indices: number[] = []
        for (const p of paths) appendTube(positions, indices, p.path, p.radius * scale, p.taper, sides)
        const geometry = new T.BufferGeometry()
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices)
        geometries.add(geometry)
        const mesh = new T.Mesh(geometry, material)
        mesh.frustumCulled = false
        variant.add(mesh)
      }
      variant.visible = false
      this.variants.push(variant); this.group.add(variant)
    }
    this.group.matrixAutoUpdate = false
  }

  /**
   * `level` 0 hides the channel. `shift` moves the near end with the hammer while the far end stays anchored.
   */
  set(level: number, variant: number, shift: Three.Vector3 | null, core: Three.Color, sheath: Three.Color, gain: number) {
    const visible = level > 0.04
    this.group.visible = visible
    this.variants.forEach((group, i) => { group.visible = visible && i === variant % TG_BOLT_VARIANTS })
    if (!visible) return
    this.core.color.copy(core).multiplyScalar(0.6 + level * gain * 3.2)
    this.sheath.color.copy(sheath).multiplyScalar(0.7 + gain)
    this.sheath.opacity = Math.min(1, level) * 0.3
    this.moved.copy(this.rest)
    if (shift) this.moved.add(shift)
    const scale = this.moved.length() / (this.rest.length() || 1)
    this.turn.setFromUnitVectors(this.heading.copy(this.rest).normalize(), this.moved.normalize())
    this.offset.copy(this.to).multiplyScalar(scale).applyQuaternion(this.turn)
    this.group.matrix.makeRotationFromQuaternion(this.turn)
    this.group.matrix.scale(this.moved.setScalar(scale))
    this.group.matrix.setPosition(this.offset.subVectors(this.to, this.offset))
    this.group.matrixWorldNeedsUpdate = true
  }
}
