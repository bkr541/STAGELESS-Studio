import type * as Three from 'three'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { CIRCUIT_CHIPS, CIRCUIT_SPURS, circuitAlong, circuitBoard, circuitHash, circuitMiter, type CircuitBoard, type CircuitChip, type CircuitPoint } from './CircuitBreakerBoard'
import { CIRCUIT_CHIP_STRIDE } from './CircuitBreakerChoreography'
import { CIRCUIT_HEIGHT, CircuitSolids } from './CircuitBreakerRelief'
import type { CircuitLook } from './CircuitBreakerPerformance'

const CORE_WIDTH = 0.052
const HALO_WIDTH = 0.42
/** Light drawn on top of a raised surface sits this far above it. */
const LIFT = 0.003
/** The board's own colour above the Background Color: dark enough to stay near black, light enough for channels and shadows to show on it. */
const SURFACE_LIFT = [0.185, 0.165, 0.175] as const
/** The processor die as a share of its package, and the largest share of the die the user's artwork fills. */
const CPU_DIE = [0.5, 0.72] as const
const LOGO_FILL = [0.86, 0.86] as const

/** Where unlit metal catches light: brightest around the processor, faintly around the other chips, black elsewhere (as in the reference). */
export function circuitSheenAt(x: number, y: number): number {
  let sheen = 0
  for (const c of CIRCUIT_CHIPS) {
    const radius = c.id === 'cpu' ? 2.7 : 1.25
    const d = Math.hypot(x - c.x, y - c.y) / radius
    sheen = Math.max(sheen, (c.id === 'cpu' ? 1 : 0.55) * Math.exp(-d * d * d))
  }
  return Math.max(0.035, sheen)
}

/** Vertex data for flat ribbons; `a` and `b` are meanings chosen by the material that draws them. */
class Ribbons {
  readonly position: number[] = []
  readonly across: number[] = []
  readonly a: number[] = []
  readonly b: number[] = []
  readonly sheen: number[] = []
  private vertex(x: number, y: number, z: number, across: number, a: number, b: number, sheen: number): void {
    this.position.push(x, y, z); this.across.push(across); this.a.push(a); this.b.push(b); this.sheen.push(sheen)
  }
  quad(corners: readonly (readonly [number, number, number, number])[], z: number, b: number, sheen: (x: number, y: number) => number): void {
    for (const i of [0, 1, 2, 2, 1, 3]) { const [x, y, across, a] = corners[i]!; this.vertex(x, y, z, across, a, b, sheen(x, y)) }
  }
  /** A mitred strip along a polyline. `along` gives the `a` value at a distance 0..1 along it. */
  line(points: readonly CircuitPoint[], width: number, z: number, b: number, along: (t: number) => number, sheen: (x: number, y: number) => number = circuitSheenAt): void {
    // Long straight runs are split so the position-dependent sheen can fade along them.
    const dense: CircuitPoint[] = [], at: number[] = []
    const mitres: CircuitPoint[] = []
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]))
    const total = lengths.reduce((s, v) => s + v, 0) || 1
    let travelled = 0
    for (let i = 0; i < points.length; i++) {
      if (i > 0) {
        const p = points[i - 1]!, q = points[i]!, steps = Math.max(1, Math.ceil(lengths[i - 1]! / 0.35))
        const dx = q[0] - p[0], dy = q[1] - p[1], l = lengths[i - 1]! || 1
        for (let s = 1; s < steps; s++) { dense.push([p[0] + dx * s / steps, p[1] + dy * s / steps]); mitres.push([-dy / l, dx / l]); at.push((travelled + l * s / steps) / total) }
        travelled += lengths[i - 1]!
      }
      dense.push(points[i]!); mitres.push(circuitMiter(points, i)); at.push(travelled / total)
    }
    const h = width / 2
    for (let i = 1; i < dense.length; i++) {
      const p = dense[i - 1]!, q = dense[i]!, m = mitres[i - 1]!, n = mitres[i]!, a = along(at[i - 1]!), c = along(at[i]!)
      this.quad([[p[0] + m[0] * h, p[1] + m[1] * h, 1, a], [p[0] - m[0] * h, p[1] - m[1] * h, -1, a], [q[0] + n[0] * h, q[1] + n[1] * h, 1, c], [q[0] - n[0] * h, q[1] - n[1] * h, -1, c]], z, b, sheen)
    }
  }
  geometry(T: Cinema2ThreeLibrary['THREE']): Three.BufferGeometry {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    g.setAttribute('aAcross', new T.Float32BufferAttribute(this.across, 1))
    g.setAttribute('aA', new T.Float32BufferAttribute(this.a, 1))
    g.setAttribute('aB', new T.Float32BufferAttribute(this.b, 1))
    g.setAttribute('aSheen', new T.Float32BufferAttribute(this.sheen, 1))
    g.computeBoundingSphere()
    return g
  }
}

const circle = (x: number, y: number, r: number, segments = 28): CircuitPoint[] =>
  Array.from({ length: segments + 1 }, (_, i) => [x + Math.cos(i / segments * Math.PI * 2) * r, y + Math.sin(i / segments * Math.PI * 2) * r] as const)
const chamfered = (x: number, y: number, w: number, h: number, c: number): CircuitPoint[] => {
  const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2
  return [[l + c, b], [r - c, b], [r, b + c], [r, t - c], [r - c, t], [l + c, t], [l, t - c], [l, b + c], [l + c, b]]
}

/** The slab under an end pad: a little wider than the lit outline drawn on top of it. */
const offsetPad = (kind: 'ring' | 'box', x: number, y: number, size: number): CircuitPoint[] =>
  kind === 'ring' ? circle(x, y, size + 0.08, 24) : chamfered(x, y, size * 2.8 + 0.14, size * 1.8 + 0.14, 0.08)
/** A point of a closed outline pulled toward the outline's middle, so a highlight sits on the slab's flat top rather than its slope. */
const insetToward = (p: CircuitPoint, loop: readonly CircuitPoint[], by: number): CircuitPoint => {
  const points = loop.slice(0, -1)
  const cx = points.reduce((s, q) => s + q[0], 0) / points.length, cy = points.reduce((s, q) => s + q[1], 0) / points.length
  const d = Math.hypot(p[0] - cx, p[1] - cy) || 1
  return [p[0] - (p[0] - cx) / d * by, p[1] - (p[1] - cy) / d * by]
}

const VERTEX = `
attribute float aAcross; attribute float aA; attribute float aB; attribute float aSheen;
varying float vAcross; varying float vA; varying float vB; varying float vSheen;
void main() { vAcross = aAcross; vA = aA; vB = aB; vSheen = aSheen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
/** aA: distance along the wire (0..1). aB: the wire's index in the light texture. */
const TRACE_FRAGMENT = `
uniform sampler2D uLight; uniform vec3 uSignal; uniform vec3 uMetal; uniform float uSheen; uniform float uGlow; uniform float uHalo;
varying float vAcross; varying float vA; varying float vB; varying float vSheen;
float window_(float lo, float hi, float level) {
  if (level <= 0.0) return 0.0;
  float soft = 0.025;
  float body = smoothstep(lo - soft, lo + 0.001, vA) * (1.0 - smoothstep(hi - 0.001, hi + soft, vA));
  return body * level;
}
void main() {
  int path = int(vB + 0.5);
  vec4 first = texelFetch(uLight, ivec2(path, 0), 0), second = texelFetch(uLight, ivec2(path, 1), 0);
  float lit = max(window_(first.r, first.g, first.b), window_(first.a, second.r, second.g));
  float edge = abs(vAcross);
  if (uHalo > 0.5) {
    float fall = exp(-edge * edge * 5.0) * (1.0 - edge);
    gl_FragColor = vec4(uSignal * lit * fall * uGlow * 0.3, 1.0);
    return;
  }
  // Unlit: a thin metal highlight. Lit: saturated signal with a slightly paler centre line.
  vec3 metal = uMetal * vSheen * uSheen * (0.25 + 0.75 * smoothstep(0.9, 0.0, abs(vAcross - 0.35)));
  vec3 hot = uSignal * 2.1 + vec3(0.55, 0.12, 0.16) * pow(max(0.0, 1.0 - edge), 3.0);
  float cover = 1.0 - smoothstep(0.7, 1.0, edge);
  gl_FragColor = vec4(mix(metal, hot, clamp(lit, 0.0, 1.0)) * cover, 1.0);
}
`
/** aA: role (0 frame, 1 micro trace, 2 dot, 3 die fill) plus micro group / 10. aB: chip index. */
const CHIP_FRAGMENT = `
uniform vec4 uChip[5]; uniform vec3 uColor; uniform vec3 uSignal; uniform float uGroup; uniform float uGlow; uniform float uHalo; uniform float uLogo;
varying float vAcross; varying float vA; varying float vB; varying float vSheen;
void main() {
  vec4 chip = uChip[int(vB + 0.5)];
  float role = floor(vA + 0.001), group = floor(fract(vA + 0.001) * 10.0);
  // The user's artwork takes the place of the processor's dot grid.
  if (uLogo > 0.5 && vB < 0.5 && role > 1.5 && role < 2.5) discard;
  float edge = abs(vAcross);
  float level = role < 0.5 ? chip.x : role < 1.5 ? chip.y * (abs(group - uGroup) < 0.5 ? 1.5 : 0.35) : role < 2.5 ? chip.z : chip.w;
  if (uHalo > 0.5) { gl_FragColor = vec4(uSignal * max(0.0, level - 0.35) * exp(-edge * edge * 5.0) * (1.0 - edge) * uGlow * 0.4, 1.0); return; }
  if (role > 2.5) { gl_FragColor = vec4(uColor * level * 0.3 * (0.25 + 0.75 * (1.0 - vSheen)), 1.0); return; }
  float cover = role > 1.5 ? 1.0 - smoothstep(0.75, 1.0, edge) : 1.0 - smoothstep(0.65, 1.0, edge);
  vec3 tint = mix(uColor, uSignal * 1.2, clamp(level, 0.0, 1.0));
  gl_FragColor = vec4(tint * clamp(level * 1.5, 0.0, 1.3) * cover, 1.0);
}
`
/** Static metalwork: pins, outlines and vias that never light. aA: strength. */
const METAL_FRAGMENT = `
uniform vec3 uMetal; uniform float uSheen;
varying float vAcross; varying float vA; varying float vB; varying float vSheen;
void main() {
  float edge = abs(vAcross);
  float cover = (1.0 - smoothstep(0.55, 1.0, edge));
  gl_FragColor = vec4(uMetal * vA * vSheen * uSheen * cover, 1.0);
}
`
const LOGO_VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
/** The artwork is a stencil: only its alpha is read, lit in the scene's colors at the processor dot grid's level. */
const LOGO_FRAGMENT = `
uniform sampler2D uArt; uniform vec4 uChip[5]; uniform vec3 uColor; uniform vec3 uSignal;
varying vec2 vUv;
void main() {
  // Image row 0 is its top.
  float mask = texture2D(uArt, vec2(vUv.x, 1.0 - vUv.y)).a;
  if (mask < 0.01) discard;
  float level = clamp(uChip[0].z, 0.0, 1.0);
  gl_FragColor = vec4(mix(uColor, uSignal * 1.2, 0.35 + 0.65 * level) * (0.7 + 0.6 * level) * mask, 1.0);
}
`

export class CircuitBreakerScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly texture: Three.DataTexture
  private readonly lightData: Float32Array
  private readonly shared: { uSignal: { value: Three.Color }; uMetal: { value: Three.Color }; uColor: { value: Three.Color }; uSheen: { value: number }; uGlow: { value: number }; uGroup: { value: number }; uLogo: { value: number }; uLight: { value: Three.DataTexture }; uChip: { value: Three.Vector4[] } }
  private readonly surface: { uSurface: { value: Three.Color }; uMetal: { value: Three.Color }; uSheen: { value: number } }
  /** Stands in for the engine-owned texture of the user's SVG. */
  private readonly art: Three.Texture
  private readonly logo: Three.Mesh
  private media: Readonly<Cinema2ManagedMediaResource> | null = null
  private renderer: Three.WebGLRenderer | null = null
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, board: CircuitBoard = circuitBoard()) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'circuit-breaker-root'; parent.add(this.root)
    this.lightData = new Float32Array(board.paths.length * 8)
    this.texture = new T.DataTexture(this.lightData, board.paths.length, 2, T.RGBAFormat, T.FloatType)
    this.texture.needsUpdate = true
    this.shared = {
      uSignal: { value: new T.Color() }, uMetal: { value: new T.Color() }, uColor: { value: new T.Color() }, uSheen: { value: 0.4 }, uGlow: { value: 0.55 }, uGroup: { value: 0 }, uLogo: { value: 0 },
      uLight: { value: this.texture }, uChip: { value: CIRCUIT_CHIPS.map(() => new T.Vector4()) },
    }

    const traces = new Ribbons(), halos = new Ribbons(), chipLines = new Ribbons(), chipHalos = new Ribbons(), metal = new Ribbons()
    const solids = new CircuitSolids(circuitSheenAt)
    solids.board(26, 18)
    const wireTop = CIRCUIT_HEIGHT.wire + LIFT, padTop = CIRCUIT_HEIGHT.pad + LIFT

    // ── Wires and their end pads ─────────────────────────────────────────────────────────────────────────────────────────────
    for (const path of board.paths) {
      const bus = board.buses[path.bus]!
      solids.rail(path.points, 0.066, 0.118, CIRCUIT_HEIGHT.wire, 1.5)
      traces.line(path.points, CORE_WIDTH, wireTop + path.bus * 0.00002, path.index, t => t)
      halos.line(path.points, HALO_WIDTH, 0.005, path.index, t => t)
      if (path.lane !== 0) continue
      for (const [kind, at, value] of [[bus.end, bus.points[bus.points.length - 1]!, 0.999], [bus.start, bus.points[0]!, 0.001]] as const) {
        if (!kind || kind === 'none') continue
        const previous = value > 0.5 ? bus.points[bus.points.length - 2]! : bus.points[1]!
        const dx = at[0] - previous[0], dy = at[1] - previous[1], l = Math.hypot(dx, dy) || 1
        const size = 0.24 + 0.05 * (bus.lanes - 2)
        const cx = at[0] + dx / l * size, cy = at[1] + dy / l * size
        const outline = kind === 'ring' ? circle(cx, cy, size) : chamfered(cx, cy, size * 2.8, size * 1.8, 0.03)
        // A pad lights when the signal on its wires reaches that end.
        const lane = board.busPaths[path.bus]![0]!
        solids.slab(offsetPad(kind, cx, cy, size), 0, CIRCUIT_HEIGHT.pad, 0.06, 1.35)
        traces.line(outline, CORE_WIDTH, padTop, lane, () => value)
        halos.line(outline, HALO_WIDTH * 0.85, 0.006, lane, () => value)
      }
    }

    // ── Branches: rings and loops that light as the signal passes ────────────────────────────────────────────────────────────
    for (const spur of CIRCUIT_SPURS) {
      const index = board.busIndex[spur.bus]!, lane = board.busPaths[index]![0]!
      const from = circuitAlong(board.buses[index]!.points, spur.points[0]!)
      const at = spur.points[spur.points.length - 1]!, previous = spur.points[spur.points.length - 2]!
      const dx = at[0] - previous[0], dy = at[1] - previous[1], l = Math.hypot(dx, dy) || 1
      const boxed = spur.end === 'box', size = 0.17
      const cx = at[0] + dx / l * (boxed ? 0.36 : size), cy = at[1] + dy / l * (boxed ? 0.3 : size)
      const outline = boxed ? chamfered(cx, cy, 0.72, 0.52, 0.03) : circle(cx, cy, size)
      solids.rail(spur.points, 0.066, 0.118, CIRCUIT_HEIGHT.wire, 1.5)
      solids.slab(boxed ? chamfered(cx, cy, 0.86, 0.66, 0.08) : circle(cx, cy, size + 0.08, 24), 0, CIRCUIT_HEIGHT.pad, 0.06, 1.35)
      for (const [points, reach, z] of [[spur.points, (t: number) => Math.min(0.999, from + t * 0.04), wireTop], [outline, () => Math.min(0.999, from + 0.04), padTop]] as const) {
        traces.line(points, CORE_WIDTH, z, lane, reach)
        halos.line(points, HALO_WIDTH * 0.85, 0.007, lane, reach)
      }
    }

    // ── Chips ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    const flat = () => 1
    /** The processor bus lane whose start is closest to a point on its package. */
    const nearest = (at: CircuitPoint) => board.paths.reduce<{ path: number; length: number; d: number }>((best, path) => {
      if (board.buses[path.bus]!.from !== 'cpu') return best
      const d = Math.hypot(path.points[0]![0] - at[0], path.points[0]![1] - at[1])
      return d < best.d ? { path: path.index, length: path.length, d } : best
    }, { path: 0, length: 1, d: Infinity })
    const dot = (target: Ribbons, x: number, y: number, r: number, z: number, a: number, b: number) =>
      target.quad([[x - r, y + r, 1, a], [x - r, y - r, -1, a], [x + r, y + r, 1, a], [x + r, y - r, -1, a]], z, b, flat)
    const decorate = (c: CircuitChip) => {
      const main = c.id === 'cpu', i = c.index
      // The package is a slab of the same surface as the board; the die is a second, smaller step on top of it.
      const packageTop = main ? CIRCUIT_HEIGHT.cpu : CIRCUIT_HEIGHT.chip, bevel = main ? 0.13 : 0.07, dieTop = packageTop + CIRCUIT_HEIGHT.die
      const z = packageTop + LIFT, onDie = dieTop + LIFT
      const dieW = c.width * (main ? CPU_DIE[0] : 0.56), dieH = c.height * (main ? CPU_DIE[1] : 0.56), corner = main ? 0.14 : 0.07
      // A package stands well above the channels around it, so its shadow falls across them.
      solids.slab(chamfered(c.x, c.y, c.width + 0.02, c.height + 0.02, bevel), 0, packageTop, bevel, 1.1, CIRCUIT_HEIGHT.wire + 0.0015)
      solids.slab(chamfered(c.x, c.y, dieW + 0.24, dieH + 0.24, corner + 0.05), packageTop, CIRCUIT_HEIGHT.die, 0.055, 1.15)
      // Die fill: darker toward the middle edge, brightest at the centre.
      const rings = 6
      for (let k = 0; k < rings; k++) {
        const f = 1 - k / rings
        chipLines.quad([[c.x - dieW * f / 2, c.y + dieH * f / 2, 0, 3], [c.x - dieW * f / 2, c.y - dieH * f / 2, 0, 3], [c.x + dieW * f / 2, c.y + dieH * f / 2, 0, 3], [c.x + dieW * f / 2, c.y - dieH * f / 2, 0, 3]], dieTop + 0.0005 + k * 0.0003, i, () => f)
      }
      for (const [grow, width] of [[0, main ? 0.045 : 0.035], [main ? 0.12 : 0.08, main ? 0.028 : 0.022]] as const) {
        const outline = chamfered(c.x, c.y, dieW + grow, dieH + grow, corner)
        chipLines.line(outline, width, onDie, i, () => 0, flat)
        chipHalos.line(outline, 0.34, dieTop + 0.002, i, () => 0, flat)
      }
      const columns = main ? 4 : 3, rows = main ? 7 : 3
      for (let col = 0; col < columns; col++) for (let row = 0; row < rows; row++) {
        dot(chipLines, c.x + (col - (columns - 1) / 2) * dieW * 0.76 / Math.max(1, columns - 1), c.y + (row - (rows - 1) / 2) * dieH * 0.8 / Math.max(1, rows - 1), main ? 0.032 : 0.022, onDie + 0.002, 2, i)
      }
      // Micro traces in the package margin: short dog-legs from the die toward the pins, in four groups.
      const marginX = (c.width - dieW) / 2 - 0.1, count = main ? 26 : 8
      for (let k = 0; k < count; k++) {
        const side = k % 2 === 0 ? -1 : 1, r = circuitHash(i * 97 + k, 1), s = circuitHash(i * 97 + k, 2)
        const x0 = c.x + side * (dieW / 2 + 0.1), y0 = c.y + (r - 0.5) * (c.height - 0.25)
        const x1 = x0 + side * marginX * (0.25 + 0.3 * s), rise = (s < 0.5 ? -1 : 1) * Math.min(marginX * 0.35, 0.16)
        const x2 = x1 + side * Math.abs(rise), y2 = Math.max(c.y - c.height / 2 + 0.06, Math.min(c.y + c.height / 2 - 0.06, y0 + rise))
        const points: CircuitPoint[] = [[x0, y0], [x1, y0], [x2, y2], [x2 + side * marginX * 0.2 * r, y2]]
        chipLines.line(points, 0.022, z, i, () => 1 + (k % 4) / 10, flat)
        dot(chipLines, points[3]![0], points[3]![1], 0.024, z + 0.001, 1 + (k % 4) / 10, i)
      }
      if (main) {
        // The side emblem and the lower test points.
        const ex = c.x + 0.98, ey = c.y + 0.02
        for (const outline of [chamfered(ex, ey, 0.34, 0.34, 0.07), circle(ex, ey, 0.09, 16)]) { chipLines.line(outline, 0.04, z + 0.003, i, () => 0, flat); chipHalos.line(outline, 0.3, packageTop + 0.002, i, () => 0, flat) }
        for (const x of [0.18, 0.42, 0.62]) chipLines.line(chamfered(c.x + x, c.y - c.height / 2 + 0.17, 0.11, 0.11, 0.02), 0.022, z, i, () => 0, flat)
      }
      // Pins: a comb of bright hairlines on all four sides, fading as it leaves the package.
      const reach = main ? 1.05 : 0.3
      const pins = (along: number, make: (offset: number, k: number) => [CircuitPoint, CircuitPoint]) => {
        const step = main ? 0.13 : 0.12, total = Math.floor((along - 0.2) / step)
        for (let k = 0; k <= total; k++) {
          const [from, to] = make((k - total / 2) * step, k)
          const mid: CircuitPoint = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
          const strength = (main ? 0.95 : 0.5) * (0.55 + 0.45 * circuitHash(i * 53 + k, 5))
          solids.rail([from, to], main ? 0.042 : 0.032, main ? 0.082 : 0.066, CIRCUIT_HEIGHT.wire, 1.5)
          if (!main) {
            metal.line([from, mid], 0.028, wireTop, 0, () => strength, flat)
            metal.line([mid, to], 0.02, wireTop, 0, () => strength * 0.4, flat)
            continue
          }
          // The processor's pins are the first stretch of the nearest bus on their side, so they turn red as a signal passes.
          const { path, length } = nearest(from)
          const reach_ = (a: CircuitPoint, b: CircuitPoint, near: number, far: number, width: number, level: number) =>
            traces.line([a, b], width, wireTop, path, t => (near + (far - near) * t) / length, () => level)
          const span = Math.hypot(to[0] - from[0], to[1] - from[1])
          reach_(from, mid, 0.02, span / 2, 0.036, strength)
          reach_(mid, to, span / 2, span, 0.026, strength * 0.4)
        }
      }
      const jitter = (k: number, side: number) => reach * (0.55 + 0.45 * circuitHash(i * 19 + k, side))
      pins(c.height, (o, k) => [[c.x - c.width / 2 - 0.03, c.y + o], [c.x - c.width / 2 - 0.03 - jitter(k, 1), c.y + o]])
      pins(c.height, (o, k) => [[c.x + c.width / 2 + 0.03, c.y + o], [c.x + c.width / 2 + 0.03 + jitter(k, 2), c.y + o]])
      pins(c.width, (o, k) => [[c.x + o, c.y + c.height / 2 + 0.03], [c.x + o, c.y + c.height / 2 + 0.03 + jitter(k, 3) * 0.8]])
      pins(c.width, (o, k) => [[c.x + o, c.y - c.height / 2 - 0.03], [c.x + o, c.y - c.height / 2 - 0.03 - jitter(k, 4)]])
      metal.line(chamfered(c.x, c.y, c.width + 0.02 - bevel * 2, c.height + 0.02 - bevel * 2, 0.06), 0.02, z, 0, () => main ? 0.3 : 0.22, flat)
    }
    CIRCUIT_CHIPS.forEach(decorate)

    // ── Unlit furniture: outlines, slots and vias that only catch a highlight ────────────────────────────────────────────────
    const etched: CircuitPoint[][] = [
      chamfered(-2.9, 2.05, 0.9, 0.62, 0.16), chamfered(-1.9, 1.55, 0.85, 0.3, 0.14), chamfered(2.55, 1.6, 0.28, 0.85, 0.13), circle(1.2, 2.35, 0.34), circle(3.0, 1.75, 0.2),
      chamfered(2.6, -2.1, 0.22, 0.8, 0.08), chamfered(-2.55, -1.95, 0.3, 0.55, 0.05), chamfered(-8.9, 0.1, 0.7, 1.1, 0.12), circle(8.1, -0.1, 0.42), chamfered(3.0, -5.0, 1.3, 0.5, 0.2),
    ]
    for (const outline of etched) { solids.slab(outline, 0, CIRCUIT_HEIGHT.plate, 0.05, 1.35); metal.line(outline.map(p => insetToward(p, outline, 0.055)), 0.03, CIRCUIT_HEIGHT.plate + LIFT, 0, () => 0.75) }
    for (let k = 0; k < 150; k++) {
      const x = (circuitHash(k, 11) - 0.5) * 18, y = (circuitHash(k, 12) - 0.5) * 10.5
      if (CIRCUIT_CHIPS.some(c => Math.abs(x - c.x) < c.width / 2 + 0.15 && Math.abs(y - c.y) < c.height / 2 + 0.15)) continue
      const radius = 0.025 + 0.03 * circuitHash(k, 13)
      solids.slab(circle(x, y, radius + 0.025, 10), 0, CIRCUIT_HEIGHT.via, 0.022, 1.4)
      metal.line(circle(x, y, radius, 10), 0.016, CIRCUIT_HEIGHT.via + LIFT, 0, () => 0.55)
    }

    // ── Materials and meshes ─────────────────────────────────────────────────────────────────────────────────────────────────
    const material = (name: string, fragment: string, halo: number, additive: boolean) => {
      const m = new T.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: fragment, uniforms: { ...this.shared, uHalo: { value: halo } },
        transparent: additive, depthWrite: false, side: T.DoubleSide, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      })
      m.name = name; this.materials.add(m); return m
    }
    const mesh = (name: string, ribbons: Ribbons, m: Three.Material, order: number) => {
      const geometry = ribbons.geometry(T); this.geometries.add(geometry)
      const node = new T.Mesh(geometry, m); node.name = name; node.renderOrder = order; node.frustumCulled = false; this.root.add(node)
    }
    this.surface = { uSurface: { value: new T.Color() }, uMetal: this.shared.uMetal, uSheen: this.shared.uSheen }
    const relief = solids.meshes(T, this.surface)
    for (const [name, part, order] of [['circuit-breaker-relief', relief.surface, -1], ['circuit-breaker-shadows', relief.shadows, 0]] as const) {
      this.geometries.add(part.geometry); this.materials.add(part.material)
      const node = new T.Mesh(part.geometry, part.material); node.name = name; node.renderOrder = order; node.frustumCulled = false; this.root.add(node)
    }
    // Every ribbon layer adds light over the dark board, so overlaps and draw order never cut one another out.
    mesh('circuit-breaker-metal', metal, material('metal', METAL_FRAGMENT, 0, true), 1)
    mesh('circuit-breaker-halo', halos, material('halo', TRACE_FRAGMENT, 1, true), 2)
    mesh('circuit-breaker-traces', traces, material('trace', TRACE_FRAGMENT, 0, true), 3)
    mesh('circuit-breaker-chip-halo', chipHalos, material('chip-halo', CHIP_FRAGMENT, 1, true), 4)
    mesh('circuit-breaker-chips', chipLines, material('chip', CHIP_FRAGMENT, 0, true), 5)

    // ── The user's artwork on the processor die ──────────────────────────────────────────────────────────────────────────────
    this.art = new T.Texture()
    const logoMaterial = new T.ShaderMaterial({
      vertexShader: LOGO_VERTEX, fragmentShader: LOGO_FRAGMENT, uniforms: { ...this.shared, uArt: { value: this.art } },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    })
    const logoGeometry = new T.PlaneGeometry(1, 1)
    this.materials.add(logoMaterial); this.geometries.add(logoGeometry)
    this.logo = new T.Mesh(logoGeometry, logoMaterial); this.logo.name = 'circuit-breaker-logo'
    this.logo.renderOrder = 6; this.logo.frustumCulled = false; this.logo.visible = false
    const cpu = CIRCUIT_CHIPS[0]!
    this.logo.position.set(cpu.x, cpu.y, CIRCUIT_HEIGHT.cpu + CIRCUIT_HEIGHT.die + LIFT * 2)
    // The engine owns the user's decoded texture; point Three at it for the draw instead of uploading a second copy.
    this.logo.onBeforeRender = renderer => {
      this.renderer = renderer as Three.WebGLRenderer
      const properties = renderer.properties.get(this.art) as { __webglTexture?: WebGLTexture; __version?: number }
      if (this.media) { properties.__webglTexture = this.media.texture; properties.__version = this.art.version }
    }
    this.root.add(this.logo)
  }

  get ready(): boolean { return !this.disposed }
  /** True while the processor shows the user's artwork. */
  get customLogo(): boolean { return this.logo.visible }

  /** Contain-fits the artwork on the processor die, or gives the die back to its dot grid. */
  private showArtwork(media: Readonly<Cinema2ManagedMediaResource> | null): void {
    this.media = media && media.width > 0 && media.height > 0 ? media : null
    this.logo.visible = this.media !== null
    this.shared.uLogo.value = this.media ? 1 : 0
    if (!this.media) return
    const cpu = CIRCUIT_CHIPS[0]!
    const boxW = cpu.width * CPU_DIE[0] * LOGO_FILL[0], boxH = cpu.height * CPU_DIE[1] * LOGO_FILL[1]
    const scale = Math.min(boxW / this.media.width, boxH / this.media.height)
    this.logo.scale.set(this.media.width * scale, this.media.height * scale, 1)
  }

  apply(look: Readonly<CircuitLook>, quality: string, media: Readonly<Cinema2ManagedMediaResource> | null = null): void {
    if (this.disposed) return
    const T = this.library.THREE
    this.showArtwork(media)
    const set = (color: Three.Color, v: readonly number[]) => color.setRGB(v[0]!, v[1]!, v[2]!, T.SRGBColorSpace)
    set(this.shared.uSignal.value, look.colors.signal)
    set(this.shared.uColor.value, look.colors.chip)
    set(this.shared.uMetal.value, look.colors.metal)
    set(this.surface.uSurface.value, SURFACE_LIFT.map((lift, i) => Math.min(1, look.colors.background[i]! + lift)))
    // Board Visibility 0.4 is the reference's hairline; bass widens the spill a little.
    this.shared.uSheen.value = look.sheen * 2
    this.shared.uGlow.value = look.glow * (1 + 0.45 * look.bass) * (quality === 'low' ? 0.75 : 1)
    this.shared.uGroup.value = look.bars % 4
    this.shared.uChip.value.forEach((v, i) => v.fromArray(look.chips, i * CIRCUIT_CHIP_STRIDE))
    // The choreography keeps eight floats per wire; the texture wants them as two rows of one RGBA texel per wire.
    const wires = this.lightData.length / 8
    for (let wire = 0; wire < wires; wire++) {
      this.lightData.set(look.light.subarray(wire * 8, wire * 8 + 4), wire * 4)
      this.lightData.set(look.light.subarray(wire * 8 + 4, wire * 8 + 8), (wires + wire) * 4)
    }
    this.texture.needsUpdate = true
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    // Never let Three delete the engine-owned texture.
    this.renderer?.properties.remove(this.art)
    this.media = null
    this.art.dispose()
    this.texture.dispose()
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
