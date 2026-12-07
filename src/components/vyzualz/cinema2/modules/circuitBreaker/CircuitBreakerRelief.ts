import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { CircuitPoint } from './CircuitBreakerBoard'

/**
 * CIRCUIT BREAKER's raised surface. The board, the wire channels, the chip packages and the pads are one material, so they read as one piece of
 * hardware, and their height comes from real geometry: every raised thing has sloped sides (which a head-on camera can see), is lit from the upper
 * left and drops a soft shadow down and to the right.
 */

/** Toward the light: upper left, a little in front of the board. */
export const CIRCUIT_LIGHT = (() => {
  const v = [-0.55, 0.65, 0.52] as const, l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l] as const
})()
/** How far a shadow lands from the thing that casts it, per unit of height (longer than true, so low channels still read). */
const SHADOW_REACH = 1.5

export const CIRCUIT_HEIGHT = Object.freeze({ wire: 0.075, pad: 0.085, via: 0.05, plate: 0.07, chip: 0.2, cpu: 0.3, die: 0.08 })

const SOLID_VERTEX = `
attribute vec3 aNormal; attribute float aTone; attribute float aSheen;
varying vec3 vNormal_; varying float vTone; varying float vSheen;
void main() { vNormal_ = aNormal; vTone = aTone; vSheen = aSheen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const SOLID_FRAGMENT = `
uniform vec3 uSurface; uniform vec3 uMetal; uniform float uSheen; uniform vec3 uToLight;
varying vec3 vNormal_; varying float vTone; varying float vSheen;
void main() {
  vec3 n = normalize(vNormal_);
  // 1 on a flat top; above 1 on a slope facing the light; toward 0 on a slope facing away.
  float facing = dot(n, uToLight) / uToLight.z;
  float shade = facing < 1.0 ? mix(0.1, 1.0, clamp(facing, 0.0, 1.0)) : 1.0 + (min(facing, 2.2) - 1.0) * 3.2;
  // The metal highlight only catches edges that face the light, and mostly near the chips.
  float rim = clamp(facing - 1.0, 0.0, 1.0);
  gl_FragColor = vec4(uSurface * vTone * shade + uMetal * uSheen * rim * (0.02 + 0.09 * vSheen), 1.0);
}
`
const SHADOW_VERTEX = `
attribute float aAlpha; varying float vAlpha;
void main() { vAlpha = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const SHADOW_FRAGMENT = `
varying float vAlpha;
void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, vAlpha); }
`

type Vec3 = readonly [number, number, number]

/** The outward unit normal of each edge of a closed outline (first point repeated last). */
function edgeNormals(loop: readonly CircuitPoint[], cx: number, cy: number): CircuitPoint[] {
  return loop.slice(1).map((q, i) => {
    const p = loop[i]!, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1
    const nx = dy / l, ny = -dx / l
    const out = nx * ((p[0] + q[0]) / 2 - cx) + ny * ((p[1] + q[1]) / 2 - cy) >= 0 ? 1 : -1
    return [nx * out, ny * out] as const
  })
}
/** The outline moved outward (negative: inward) by `by`, mitred at the corners. */
function offsetLoop(loop: readonly CircuitPoint[], cx: number, cy: number, by: number): CircuitPoint[] {
  const normals = edgeNormals(loop, cx, cy), count = normals.length
  const moved = normals.map((n, i) => {
    const m = normals[(i - 1 + count) % count]!, k = by / Math.max(0.35, 1 + n[0] * m[0] + n[1] * m[1])
    return [loop[i]![0] + (n[0] + m[0]) * k, loop[i]![1] + (n[1] + m[1]) * k] as const
  })
  return [...moved, moved[0]!]
}
const centreOf = (loop: readonly CircuitPoint[]): CircuitPoint => {
  const points = loop.slice(0, -1)
  return [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length]
}

export class CircuitSolids {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly tone: number[] = []
  private readonly sheen: number[] = []
  private readonly shadowPosition: number[] = []
  private readonly shadowAlpha: number[] = []

  constructor(private readonly sheenAt: (x: number, y: number) => number) {}

  private triangle(a: Vec3, b: Vec3, c: Vec3, n: Vec3, tone: number): void {
    for (const p of [a, b, c]) { this.position.push(...p); this.normal.push(...n); this.tone.push(tone); this.sheen.push(this.sheenAt(p[0], p[1])) }
  }
  private face(a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3, tone: number): void { this.triangle(a, b, c, n, tone); this.triangle(a, c, d, n, tone) }
  private shade(points: readonly (readonly [number, number, number])[], z: number): void {
    for (const [x, y, alpha] of points) { this.shadowPosition.push(x, y, z); this.shadowAlpha.push(alpha) }
  }

  /** The board itself: a fine grid, a little darker away from the chips. */
  board(width: number, height: number, step = 0.8): void {
    const up: Vec3 = [0, 0, 1]
    for (let x = -width / 2; x < width / 2; x += step) for (let y = -height / 2; y < height / 2; y += step) {
      const corners: Vec3[] = [[x, y, 0], [x + step, y, 0], [x + step, y + step, 0], [x, y + step, 0]]
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]] as const) {
        for (const p of [corners[a]!, corners[b]!, corners[c]!]) {
          const sheen = this.sheenAt(p[0], p[1])
          this.position.push(...p); this.normal.push(...up); this.tone.push(0.65 + 0.35 * Math.min(1, sheen * 1.6)); this.sheen.push(sheen)
        }
      }
    }
  }

  /** A raised channel along a polyline: a flat top with a sloped side each way, and its shadow on the board. */
  rail(points: readonly CircuitPoint[], top: number, base: number, height: number, tone: number): void {
    const slope = (base - top) / 2
    const mitre = (i: number): CircuitPoint => {
      const unit = (a: number, b: number): CircuitPoint => {
        const p = points[a]!, q = points[b]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
        return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]
      }
      const before = i > 0 ? unit(i - 1, i) : unit(0, 1), after = i < points.length - 1 ? unit(i, i + 1) : before
      const k = 1 / Math.max(0.35, 1 + before[0] * after[0] + before[1] * after[1])
      return [(before[0] + after[0]) * k, (before[1] + after[1]) * k]
    }
    const sx = -CIRCUIT_LIGHT[0] / CIRCUIT_LIGHT[2] * height * SHADOW_REACH, sy = -CIRCUIT_LIGHT[1] / CIRCUIT_LIGHT[2] * height * SHADOW_REACH
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1]!, q = points[i]!, m = mitre(i - 1), n = mitre(i)
      const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l
      const at = (o: CircuitPoint, v: CircuitPoint, w: number, z: number): Vec3 => [o[0] + v[0] * w, o[1] + v[1] * w, z]
      this.face(at(p, m, top / 2, height), at(q, n, top / 2, height), at(q, n, -top / 2, height), at(p, m, -top / 2, height), [0, 0, 1], tone)
      for (const side of [1, -1]) {
        const length = Math.hypot(height, slope)
        this.face(at(p, m, side * top / 2, height), at(p, m, side * base / 2, 0), at(q, n, side * base / 2, 0), at(q, n, side * top / 2, height), [side * nx * height / length, side * ny * height / length, slope / length], tone)
        // The shadow: solid under the channel's own offset footprint, fading out at its edges.
        const edge = (o: CircuitPoint, v: CircuitPoint, w: number, alpha: number) => [o[0] + sx + v[0] * w, o[1] + sy + v[1] * w, alpha] as const
        const pc = edge(p, m, 0, 0.85), qc = edge(q, n, 0, 0.85), pe = edge(p, m, side * base * 0.75, 0), qe = edge(q, n, side * base * 0.75, 0)
        this.shade([pc, pe, qe, pc, qe, qc], 0.002)
      }
    }
  }

  /** A raised slab with a closed outline: a flat top inset by the bevel, sloped sides down to `from`, and a soft shadow drawn at `shadowAt` (default: just above what it stands on). */
  slab(loop: readonly CircuitPoint[], from: number, height: number, bevel: number, tone: number, shadowAt = from + 0.0025): void {
    const [cx, cy] = centreOf(loop), to = from + height
    const top = offsetLoop(loop, cx, cy, -bevel), normals = edgeNormals(loop, cx, cy)
    for (let i = 1; i < loop.length; i++) {
      this.triangle([cx, cy, to], [top[i - 1]![0], top[i - 1]![1], to], [top[i]![0], top[i]![1], to], [0, 0, 1], tone)
      const n = normals[i - 1]!, length = Math.hypot(height, bevel)
      this.face([top[i - 1]![0], top[i - 1]![1], to], [loop[i - 1]![0], loop[i - 1]![1], from], [loop[i]![0], loop[i]![1], from], [top[i]![0], top[i]![1], to],
        [n[0] * height / length, n[1] * height / length, bevel / length], tone)
    }
    const sx = -CIRCUIT_LIGHT[0] / CIRCUIT_LIGHT[2] * height * SHADOW_REACH, sy = -CIRCUIT_LIGHT[1] / CIRCUIT_LIGHT[2] * height * SHADOW_REACH
    const cast = loop.map(p => [p[0] + sx, p[1] + sy] as const), soft = offsetLoop(cast, cx + sx, cy + sy, height * 0.9)
    for (let i = 1; i < cast.length; i++) {
      const a = cast[i - 1]!, b = cast[i]!, c = soft[i]!, d = soft[i - 1]!
      this.shade([[cx + sx, cy + sy, 0.9], [a[0], a[1], 0.9], [b[0], b[1], 0.9], [a[0], a[1], 0.9], [d[0], d[1], 0], [c[0], c[1], 0], [a[0], a[1], 0.9], [c[0], c[1], 0], [b[0], b[1], 0.9]], shadowAt)
    }
  }

  /** The two meshes: the lit surface (opaque, writes depth) and the shadows over it. */
  meshes(T: Cinema2ThreeLibrary['THREE'], uniforms: { uSurface: { value: Three.Color }; uMetal: { value: Three.Color }; uSheen: { value: number } }) {
    const surface = new T.BufferGeometry()
    surface.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    surface.setAttribute('aNormal', new T.Float32BufferAttribute(this.normal, 3))
    surface.setAttribute('aTone', new T.Float32BufferAttribute(this.tone, 1))
    surface.setAttribute('aSheen', new T.Float32BufferAttribute(this.sheen, 1))
    const surfaceMaterial = new T.ShaderMaterial({ vertexShader: SOLID_VERTEX, fragmentShader: SOLID_FRAGMENT, uniforms: { ...uniforms, uToLight: { value: new T.Vector3(...CIRCUIT_LIGHT) } }, side: T.DoubleSide })
    surfaceMaterial.name = 'relief'
    const shadows = new T.BufferGeometry()
    shadows.setAttribute('position', new T.Float32BufferAttribute(this.shadowPosition, 3))
    shadows.setAttribute('aAlpha', new T.Float32BufferAttribute(this.shadowAlpha, 1))
    const shadowMaterial = new T.ShaderMaterial({ vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, transparent: true, depthWrite: false, side: T.DoubleSide })
    shadowMaterial.name = 'relief-shadow'
    return { surface: { geometry: surface, material: surfaceMaterial }, shadows: { geometry: shadows, material: shadowMaterial } }
  }
}
