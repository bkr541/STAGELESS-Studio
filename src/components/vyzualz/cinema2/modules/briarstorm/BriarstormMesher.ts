/** A small builder for thorned canes: tapered tubes and pointed thorns gathered into one indexed geometry. */
import type * as Three from 'three'
import { hollowkingHash, hollowkingNoise } from '../hollowking/HollowkingDomain'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

type Point = readonly [number, number, number]

export interface BriarstormCane {
  radius: number
  segments: number
  sides: number
  thorns: number
  /** Length of the largest thorn. */
  thorn: number
  seed: number
  tone: Point
  /** How the cane may move at `t` along it: how freely it sways, and which way it is pulled. */
  motion?: (t: number) => { free: number; pull: readonly [number, number] }
}

export class BriarstormMesher {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly color: number[] = []
  private readonly free: number[] = []
  private readonly pull: number[] = []
  private readonly index: number[] = []
  private moving = false

  constructor(private readonly library: Cinema2ThreeLibrary) {}

  curve(points: readonly Point[]) {
    const T = this.library.THREE
    return new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  }

  private vertex(at: Three.Vector3, normal: Three.Vector3, tone: Point, motion?: { free: number; pull: readonly [number, number] }) {
    this.position.push(at.x, at.y, at.z); this.normal.push(normal.x, normal.y, normal.z); this.color.push(...tone)
    this.free.push(motion?.free ?? 0); this.pull.push(motion?.pull[0] ?? 0, motion?.pull[1] ?? 0)
    return this.position.length / 3 - 1
  }

  cane(points: readonly Point[], options: BriarstormCane) {
    const T = this.library.THREE, { radius, segments, sides, thorns, thorn, seed, tone } = options
    if (options.motion) this.moving = true
    const curve = this.curve(points)
    const at = new T.Vector3(), tangent = new T.Vector3(), across = new T.Vector3(0.31, 0.12, 0.94), other = new T.Vector3(), out = new T.Vector3(), put = new T.Vector3()
    const width = (t: number) => radius * (1 - 0.82 * t)
    const rings: number[][] = []
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      curve.getPoint(t, at); curve.getTangent(t, tangent)
      // Carried along from the last ring, so the tube never twists on itself.
      across.addScaledVector(tangent, -across.dot(tangent)).normalize(); other.crossVectors(tangent, across)
      const motion = options.motion?.(t), ring: number[] = []
      for (let k = 0; k < sides; k++) {
        // Knots that swell and pinch along the cane, under a rough skin.
        const a = k / sides * Math.PI * 2, r = width(t) * (1 + 0.75 * (hollowkingNoise(t * segments * 0.55 + seed, k * 0.9) - 0.5) + 0.3 * (hollowkingHash(i * sides + k, seed) - 0.5))
        out.copy(across).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a))
        ring.push(this.vertex(put.copy(at).addScaledVector(out, r), out, tone, motion))
      }
      rings.push(ring)
    }
    for (let i = 0; i < segments; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i]![k]!, b = rings[i]![(k + 1) % sides]!, c = rings[i + 1]![k]!, d = rings[i + 1]![(k + 1) % sides]!
      this.index.push(a, b, c, b, d, c)
    }
    for (let n = 0; n < thorns; n++) {
      const t = (n + 0.2 + hollowkingHash(n, seed + 1) * 0.7) / thorns
      curve.getPoint(t, at); curve.getTangent(t, tangent)
      const direction = new T.Vector3(hollowkingHash(n, seed + 2) - 0.5, hollowkingHash(n, seed + 3) - 0.5, hollowkingHash(n, seed + 4) - 0.5)
      direction.addScaledVector(tangent, -direction.dot(tangent)).normalize().addScaledVector(tangent, 0.45).normalize()
      const length = thorn * (0.55 + hollowkingHash(n, seed + 5) * 0.45) * (1 - 0.45 * t), base = width(t) * 0.75 + thorn * 0.04
      across.set(0.31, 0.12, 0.94).addScaledVector(direction, -across.dot(direction)).normalize(); other.crossVectors(direction, across)
      const motion = options.motion?.(t), corners: number[] = []
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * Math.PI * 2
        out.copy(across).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a))
        corners.push(this.vertex(put.copy(at).addScaledVector(out, base), out, tone, motion))
      }
      const tip = this.vertex(put.copy(at).addScaledVector(direction, length + width(t) * 0.6), direction, [tone[0] * 1.6, tone[1] * 1.5, tone[2] * 1.7], motion)
      for (let k = 0; k < 3; k++) this.index.push(corners[k]!, corners[(k + 1) % 3]!, tip)
    }
  }

  geometry() {
    const T = this.library.THREE, geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    if (this.moving) {
      geometry.setAttribute('aFree', new T.Float32BufferAttribute(this.free, 1))
      geometry.setAttribute('aPull', new T.Float32BufferAttribute(this.pull, 2))
    }
    geometry.setIndex(this.index)
    return geometry
  }
}
