import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * Layout, patterns and the pure field of BITCRUSH: a colossal arcade idol built from individually addressable blocks, in an open
 * data landscape of floor rails, pylons and raster strips. Native Y-up, metres, the idol faces +Z.
 *
 * The reference design is authored with X horizontal, Y depth (away from the camera) and Z up. `design()` converts a design point to
 * Three.js as (X, Y, Z) -> (X, Z, -Y), so every number below can be checked against the specification directly.
 *
 * Everything is deterministic and allocation-free per frame: the idol, the world and the fragment pool are fixed-size typed arrays that
 * `bitcrushField` rewrites from a handful of scalars. The compositor order is rest -> pattern stance -> performance pose -> transient
 * channel -> root pose -> world.
 */
export const CINEMA2_BITCRUSH_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('bitcrush-native')

export const BITCRUSH_PATTERNS = [
  { value: 'raster-ascent', label: 'Raster Ascent' },
  { value: 'jaw-snap', label: 'Jaw Snap' },
  { value: 'total-corruption', label: 'Total Corruption' },
  { value: 'respawn', label: 'Respawn' },
  { value: 'counter-code', label: 'Counter Code' },
  { value: 'clockwork-grid', label: 'Clockwork Grid' },
  { value: 'core-exposure', label: 'Core Exposure' },
  { value: 'packet-cascade', label: 'Packet Cascade' },
] as const
export type BitcrushPattern = (typeof BITCRUSH_PATTERNS)[number]['value']
/** The order Pattern Change walks: a readable arc from scan to rupture and back, not a shuffle. */
export const BITCRUSH_PATTERN_CYCLE: readonly BitcrushPattern[] = Object.freeze(['raster-ascent', 'counter-code', 'clockwork-grid', 'jaw-snap', 'core-exposure', 'packet-cascade', 'total-corruption', 'respawn'])

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const BITCRUSH_PALETTE = {
  shell: hex('8543BA'), eye: hex('FFAD45'), corruption: hex('F337A8'), signal: hex('34D9F5'), core: hex('FFD8A2'), teeth: hex('DE9BEB'), background: hex('09051E'),
} as const satisfies Record<string, Cinema2Color>
export type BitcrushPalette = { -readonly [K in keyof typeof BITCRUSH_PALETTE]: Cinema2Color }
/** Fixed neutral roles the reference uses for the recessed face, the monoliths and the floor. */
export const BITCRUSH_NEUTRALS = { socket: hex('191028'), monolith: hex('282044'), ground: hex('100D24'), gridLine: hex('3B2F78') } as const

export type BitcrushVec = readonly [number, number, number]
/** Design coordinates (X right, Y away, Z up) to Three.js (X right, Y up, Z toward the camera). */
export const design = (x: number, y: number, z: number): BitcrushVec => [x, z, -y]

// ── Reference shots ───────────────────────────────────────────────────────
/** Vertical field of view for a 16:9 frame from a lens on a 36 mm sensor (the reference lens values are focal lengths, not angles). */
export const bitcrushVerticalFov = (lensMm: number) => 2 * Math.atan(Math.tan(Math.atan(18 / lensMm)) / (16 / 9)) * 180 / Math.PI
export const BITCRUSH_HERO_FOV = bitcrushVerticalFov(40)
const SHOTS = {
  hero: { position: design(6.3, -27, 10.3), target: design(0, 2, 6.6), lens: 40 },
  raster: { position: design(-12.8, -28.2, 6.4), target: design(0, 1.2, 6.4), lens: 40 },
  jaw: { position: design(15.2, -27.2, 7.6), target: design(1, -2.2, 5.8), lens: 37 },
  // The 360 degree orbit. It keeps the id of the view it replaced, so settings saved with that view still load.
  corruption: { position: design(0, -31, 14), target: design(0, -0.5, 6.4), lens: 40 },
  respawn: { position: design(-18.3, -25.1, 13.6), target: design(0.5, 1.2, 6.6), lens: 41 },
} as const
export type BitcrushView = keyof typeof SHOTS
/**
 * The Field of View control is one absolute lens for every shot, so each shot keeps its authored framing at that lens: its distance is
 * scaled by the ratio of the tangents of the authored and the control's half angles. At the default the hero is exactly the reference.
 */
export const BITCRUSH_VIEWS = Object.fromEntries((Object.entries(SHOTS) as [BitcrushView, (typeof SHOTS)[BitcrushView]][]).map(([name, shot]) => {
  const ratio = Math.tan(bitcrushVerticalFov(shot.lens) * Math.PI / 360) / Math.tan(BITCRUSH_HERO_FOV * Math.PI / 360)
  const position = shot.position.map((value, axis) => shot.target[axis]! + (value - shot.target[axis]!) * ratio) as unknown as BitcrushVec
  return [name, { position, target: shot.target, fov: BITCRUSH_HERO_FOV }]
})) as Record<BitcrushView, { position: BitcrushVec; target: BitcrushVec; fov: number }>
export const BITCRUSH_CAMERA_BOUNDS = { min: [-36, 1.2, -40], max: [36, 34, 56] } as const

/**
 * How each view travels around the idol: how far it swings to each side, how far it cranes up and pushes in on the way, and how long one loop
 * takes at full Camera Motion Intensity. `full` goes all the way round.
 */
export const BITCRUSH_ORBITS: Readonly<Record<BitcrushView, { swing: number; rise: number; push: number; seconds: number; full?: boolean }>> = {
  hero: { swing: 40, rise: 7, push: 0.12, seconds: 14 },
  raster: { swing: 32, rise: 24, push: 0.06, seconds: 13 },
  jaw: { swing: 30, rise: 8, push: 0.2, seconds: 12 },
  corruption: { swing: 0, rise: 7, push: 0.08, seconds: 22, full: true },
  respawn: { swing: 34, rise: -11, push: 0.1, seconds: 15 },
}
const ORBIT_STEPS = 48
/** One closed loop around the view's target. It starts, and ends, exactly on the view's own shot. */
export function bitcrushOrbitPoints(view: BitcrushView): { position: BitcrushVec; target: BitcrushVec }[] {
  const { position, target } = BITCRUSH_VIEWS[view], orbit = BITCRUSH_ORBITS[view]
  const dx = position[0] - target[0], dy = position[1] - target[1], dz = position[2] - target[2], radius = Math.hypot(dx, dy, dz)
  const azimuth = Math.atan2(dx, dz), elevation = Math.asin(dy / radius), rad = Math.PI / 180
  return Array.from({ length: ORBIT_STEPS + 1 }, (_, i) => {
    const u = i / ORBIT_STEPS, away = (1 - Math.cos(u * Math.PI * 2)) / 2
    const a = azimuth + (orbit.full ? u * Math.PI * 2 : Math.sin(u * Math.PI * 2) * orbit.swing * rad)
    const e = elevation + (orbit.full ? Math.sin(u * Math.PI * 4) : away) * orbit.rise * rad
    const r = radius * (1 - orbit.push * (orbit.full ? Math.abs(Math.sin(u * Math.PI * 2)) : away))
    return { position: [target[0] + Math.sin(a) * Math.cos(e) * r, target[1] + Math.sin(e) * r, target[2] + Math.cos(a) * Math.cos(e) * r], target }
  })
}
export const BITCRUSH_FOV_RANGE = { min: 20, max: 44 } as const

// ── Small maths ───────────────────────────────────────────────────────────
const TAU = Math.PI * 2
const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }
const wrap = (v: number, m: number) => ((v % m) + m) % m
const tri = (x: number, w: number) => Math.max(0, 1 - Math.abs(x) / w)
/** A triangular pulse once per cycle of `phase`, `w` cycles wide on each side. */
const pulse = (phase: number, w: number) => tri(wrap(phase + 0.5, 1) - 0.5, w)
export const bcHash = (a: number, b: number, c = 0) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
/** A value that holds for a step, then eases to the next step's value in the first sixth of it. */
const stepped = (x: number, id: number, sharp = 6) => {
  const k = Math.floor(x), a = bcHash(k - 1, id, 7), b = bcHash(k, id, 7)
  return a + (b - a) * smooth((x - k) * sharp)
}

// ── Idol ──────────────────────────────────────────────────────────────────
export const BC_PITCH = 0.53
export const BC_CUBE = 0.5
export const BC_SEED = 41007
/** Rows of the 21 x 21 design grid that hold blocks: j = -9 .. 9. */
export const BC_ROWS = 19
export const BC_ROW0 = -9
/** Centre of the face in Three space, and the jaw hinge. */
export const BC_FACE_Y = 7.2
export const BC_HINGE = [0, 4.55, 1.1] as const
export const BC_GROUP = { shell: 0, back: 1, socket: 2, teeth: 3, eye: 4, core: 5, lattice: 6 } as const
export type BitcrushGroup = keyof typeof BC_GROUP
/** Which void of the face a cell belongs to: the eyes, the mouth or the nose. */
export const BC_ZONE = { none: 0, eye: 1, mouth: 2, nose: 3 } as const

const inOutline = (i: number, j: number) => {
  const xx = i / 10, zz = j / 10
  if (!(Math.abs(xx) < 0.98 - 0.25 * Math.max(0, Math.abs(zz) - 0.45) && zz > -0.93 && zz < 0.96)) return false
  if (j >= 7 && Math.abs(i) > 8 - (j - 7)) return false
  if (j <= -6 && Math.abs(i) > 7 + (j + 6)) return false
  return true
}
const eyeBand = (a: number) => 0.51 * a - 1.05
const zoneOf = (i: number, j: number) => {
  const a = Math.abs(i)
  if (a >= 2 && a <= 8 && Math.abs(j - eyeBand(a)) <= 1.35) return BC_ZONE.eye
  if (j >= -8 && j <= -3 && a <= 4 + Math.floor((j + 8) * 0.44)) return BC_ZONE.mouth
  if (a <= 1 && j >= -2 && j <= 1) return BC_ZONE.nose
  return BC_ZONE.none
}
/** Depth of the front face for a grid cell (Three +Z toward the camera). */
const frontDepth = (i: number, j: number) => 1.18 + 1.15 * (1 - (i / 10) ** 2) + 0.27 * Math.cos(0.26 * j)
const isCheek = (i: number, j: number) => Math.abs(i) >= 4 && Math.abs(i) <= 8 && j >= -4 && j <= 2

export interface BitcrushBlocks {
  readonly count: number
  /** Blocks [0, stdCount) are lit shell, back, socket and teeth; the rest are emissive eyes, core and lattice. */
  readonly stdCount: number
  readonly rest: Float32Array
  readonly group: Uint8Array
  readonly jaw: Uint8Array
  readonly zone: Uint8Array
  readonly col: Int8Array
  readonly row: Int8Array
  readonly layer: Uint8Array
  readonly seed: Float32Array
  readonly tone: Float32Array
  readonly size: Float32Array
  /** 0 at the middle of the face to 1 at its rim. */
  readonly radial: Float32Array
  /** 1 for the shell blocks that carry a lit raster tick. */
  readonly tick: Uint8Array
  readonly counts: Readonly<Record<BitcrushGroup, number>>
}

function buildBlocks(): BitcrushBlocks {
  interface Draft { x: number; y: number; z: number; group: number; jaw: number; zone: number; col: number; row: number; layer: number; size: number; tick: number }
  const std: Draft[] = [], glow: Draft[] = []
  const at = (i: number, j: number) => [i * BC_PITCH, BC_FACE_Y + j * BC_PITCH] as const
  for (let j = -9; j <= 9; j++) for (let i = -10; i <= 10; i++) {
    if (!inOutline(i, j)) continue
    const [x, y] = at(i, j), zone = zoneOf(i, j), jawFlag = j <= -6 ? 1 : 0
    const jitter = Math.floor(bcHash(i, j, 3) * 3) * 0.11
    const front = frontDepth(i, j) + (isCheek(i, j) ? 0.32 : 0) + jitter
    if (zone !== BC_ZONE.none) {
      std.push({ x, y, z: front - 1.5 * BC_PITCH, group: BC_GROUP.socket, jaw: jawFlag, zone, col: i, row: j, layer: 0, size: BC_CUBE, tick: 0 })
      continue
    }
    std.push({ x, y, z: front, group: BC_GROUP.shell, jaw: jawFlag, zone, col: i, row: j, layer: 0, size: BC_CUBE, tick: bcHash(i, j, 9) < 0.075 ? 1 : 0 })
    for (let k = 1; k <= 2; k++) std.push({ x, y, z: front - k * BC_PITCH, group: BC_GROUP.back, jaw: jawFlag, zone, col: i, row: j, layer: k, size: BC_CUBE, tick: 0 })
  }
  // Teeth: pairs along the top of the mouth, and a lower set that rides with the jaw.
  for (let i = -6; i <= 6; i++) {
    const a = Math.abs(i)
    if (a <= 5 && a % 3 !== 2) { const [x, y] = at(i, -3); std.push({ x, y: y + 0.06, z: frontDepth(i, -3) - 0.6, group: BC_GROUP.teeth, jaw: 0, zone: BC_ZONE.mouth, col: i, row: -3, layer: 0, size: 0.38, tick: 0 }) }
    if (a <= 3 && a % 3 !== 1) { const [x, y] = at(i, -8); std.push({ x, y: y - 0.02, z: frontDepth(i, -8) - 0.6, group: BC_GROUP.teeth, jaw: 1, zone: BC_ZONE.mouth, col: i, row: -8, layer: 0, size: 0.38, tick: 0 }) }
  }
  // Eyes: two pupils a side, two cells apart along the slanted band, set into the dark socket.
  for (const side of [-1, 1]) for (const a of [5, 7]) {
    const j = Math.round(eyeBand(a)), i = side * a, [x, y] = at(i, j)
    glow.push({ x, y, z: frontDepth(i, j), group: BC_GROUP.eye, jaw: 0, zone: BC_ZONE.eye, col: i, row: j, layer: 0, size: 0.66, tick: 0 })
  }
  // Core: a three by three by three cluster behind the mouth.
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    glow.push({ x: a * 0.36, y: BC_FACE_Y + -5.5 * BC_PITCH + b * 0.36, z: 1.05 + c * 0.36, group: BC_GROUP.core, jaw: 0, zone: BC_ZONE.mouth, col: a, row: b, layer: c, size: 0.3, tick: 0 })
  }
  // Inner lattice: a face of small cubes along every other grid line, behind the sockets and shell until the shell parts.
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    if (i % 2 !== 0 && j % 2 !== 0) continue
    const [x, y] = at(i, j + 1)
    glow.push({ x, y, z: 0.55, group: BC_GROUP.lattice, jaw: 0, zone: BC_ZONE.none, col: i, row: j, layer: 0, size: 0.2, tick: 0 })
  }
  const all = [...std, ...glow], n = all.length
  const out = {
    count: n, stdCount: std.length, rest: new Float32Array(n * 3), group: new Uint8Array(n), jaw: new Uint8Array(n), zone: new Uint8Array(n),
    col: new Int8Array(n), row: new Int8Array(n), layer: new Uint8Array(n), seed: new Float32Array(n), tone: new Float32Array(n), size: new Float32Array(n),
    radial: new Float32Array(n), tick: new Uint8Array(n),
  }
  const counts: Record<BitcrushGroup, number> = { shell: 0, back: 0, socket: 0, teeth: 0, eye: 0, core: 0, lattice: 0 }
  const names = Object.keys(BC_GROUP) as BitcrushGroup[]
  all.forEach((d, b) => {
    out.rest.set([d.x, d.y, d.z], b * 3); out.group[b] = d.group; out.jaw[b] = d.jaw; out.zone[b] = d.zone
    out.col[b] = d.col; out.row[b] = d.row; out.layer[b] = d.layer; out.size[b] = d.size; out.tick[b] = d.tick
    out.seed[b] = bcHash(b, BC_SEED, 1); out.tone[b] = bcHash(d.col, d.row, 11 + d.layer)
    out.radial[b] = clamp01(Math.hypot(d.x / 5.3, (d.y - BC_FACE_Y) / 5))
    counts[names[d.group]!]++
  })
  return { ...out, counts }
}
export const BITCRUSH_BLOCKS: BitcrushBlocks = buildBlocks()
export const BC_BLOCKS = BITCRUSH_BLOCKS.count

// ── World ─────────────────────────────────────────────────────────────────
export const BC_RAILS = 4
export const BC_RAIL_RADII: readonly number[] = [3.1, 5.6, 8.1, 11.5]
export const BC_RAIL_DASHES: readonly number[] = [22, 38, 54, 76]
/** Which palette role each rail takes: amber, cyan, magenta, cyan. */
export const BC_RAIL_ROLES = ['eye', 'signal', 'corruption', 'signal'] as const
export const BC_RAIL_SPIN: readonly number[] = [0.11, -0.07, 0.05, -0.03]
export const BC_WORLD_CENTRE = [0, 0.03, 0.5] as const
export const BC_PYLONS = 18
export const BC_PYLON_TICKS = 5
export const BC_STRIPS = 64
export const BC_WAVES = 3
export const BC_WINDOWS = 6
export const BC_WINDOW_CUBES = 14
export const BC_WINDOW_DASHES = 28
export const BC_ORBIT = 170
export const BC_LANE = 170
export const BC_DEBRIS = 140
export const BC_FRAGMENTS = BC_ORBIT + BC_LANE + BC_DEBRIS

export interface BitcrushPylon { x: number; z: number; height: number; width: number; depth: number; side: -1 | 1; index: number }
/** Nine staggered pylons a side, between X 9.7 and 16 and Y 6 to 38+ in design coordinates. */
export const BITCRUSH_PYLONS: readonly BitcrushPylon[] = (() => {
  const out: BitcrushPylon[] = []
  for (const side of [-1, 1] as const) for (let k = 0; k < 9; k++) {
    const [x, , z] = design(side * (9.7 + ((k * 5 + (side > 0 ? 2 : 0)) % 7) / 7 * 6.3), 6 + k * 4 + (side > 0 ? 1.6 : 0), 0)
    out.push({ x, z, height: 2.4 + ((k * 3 + (side > 0 ? 1 : 0)) % 5) * 0.95, width: 1.5, depth: 1.4, side, index: out.length })
  }
  return out
})()

export interface BitcrushStrip { x: number; y: number; z: number; length: number; dir: 1 | -1; speed: number; hot: number }
export const BITCRUSH_STRIPS: readonly BitcrushStrip[] = Array.from({ length: BC_STRIPS }, (_, i) => {
  const side = i % 2 ? 1 : -1, h = (k: number) => bcHash(i, BC_SEED, 20 + k)
  return { x: side * (4 + h(0) * 28), y: 8 + h(1) * 17, z: -(7 + h(2) * 34), length: 3 + h(3) * 10, dir: (h(4) > 0.5 ? 1 : -1) as 1 | -1, speed: 0.3 + h(5) * 0.9, hot: h(6) }
})

/** Fixed per-fragment identity. Roles: 0 data signal, 1 corruption, 2 eye/charge, 3 dark shell. */
export interface BitcrushFragments { readonly role: Uint8Array; readonly size: Float32Array; readonly seed: Float32Array }
export const BITCRUSH_FRAGMENTS: BitcrushFragments = (() => {
  const role = new Uint8Array(BC_FRAGMENTS), size = new Float32Array(BC_FRAGMENTS), seed = new Float32Array(BC_FRAGMENTS)
  for (let f = 0; f < BC_FRAGMENTS; f++) {
    const r = bcHash(f, BC_SEED, 40)
    seed[f] = bcHash(f, BC_SEED, 41)
    role[f] = f >= BC_ORBIT + BC_LANE ? (r < 0.5 ? 3 : r < 0.75 ? 1 : 2) : f >= BC_ORBIT ? (r < 0.65 ? 0 : 1) : (r < 0.3 ? 0 : r < 0.55 ? 1 : r < 0.8 ? 2 : 3)
    size[f] = f >= BC_ORBIT + BC_LANE ? 0.2 + bcHash(f, BC_SEED, 42) * 0.34 : 0.12 + bcHash(f, BC_SEED, 42) * 0.26
  }
  return { role, size, seed }
})()

// ── Field ─────────────────────────────────────────────────────────────────
export interface BitcrushField {
  /** Per block: offset from the rest position, Euler rotation, uniform scale, extra length along Z (a cuboid), brightness and tint toward Corruption. */
  off: Float32Array; rot: Float32Array; scale: Float32Array; elong: Float32Array; glow: Float32Array; tint: Float32Array
  rowShift: Float32Array; rowScan: Float32Array; rowPush: Float32Array
  fragPos: Float32Array; fragRot: Float32Array; fragScale: Float32Array; fragGlow: Float32Array
  railLevel: Float32Array; pylon: Float32Array
  waveRadius: Float32Array; waveLevel: Float32Array
  jawAngle: number; jawThrust: number
  eyes: number; core: number; lattice: number; mouthHot: number; floor: number; flash: number; stripGain: number; packets: number
  /** How open the dark mouth sockets are (they shrink away to show the hot core). */
  mouthOpen: number
  /** Total fraction of the shell that has left its place, for tests and diagnostics. */
  broken: number
}
export function createBitcrushField(): BitcrushField {
  const n = BC_BLOCKS
  return {
    off: new Float32Array(n * 3), rot: new Float32Array(n * 3), scale: new Float32Array(n).fill(1), elong: new Float32Array(n).fill(1), glow: new Float32Array(n), tint: new Float32Array(n),
    rowShift: new Float32Array(BC_ROWS), rowScan: new Float32Array(BC_ROWS), rowPush: new Float32Array(BC_ROWS),
    fragPos: new Float32Array(BC_FRAGMENTS * 3), fragRot: new Float32Array(BC_FRAGMENTS * 3), fragScale: new Float32Array(BC_FRAGMENTS), fragGlow: new Float32Array(BC_FRAGMENTS),
    railLevel: new Float32Array(BC_RAILS), pylon: new Float32Array(BC_PYLONS), waveRadius: new Float32Array(BC_WAVES), waveLevel: new Float32Array(BC_WAVES),
    jawAngle: 0, jawThrust: 0, eyes: 0.18, core: 0.1, lattice: 0.1, mouthHot: 0, floor: 0.1, flash: 0, stripGain: 0.2, packets: 0, mouthOpen: 0, broken: 0,
  }
}

export interface BitcrushInput {
  pattern: BitcrushPattern
  /** Absolute beats from the shared beat clock, and wall seconds for jitter that must not follow tempo. */
  beat: number; seconds: number
  engage: number
  rowDisplacement: number; rasterSpeed: number; motion: number
  fractureExtent: number; coreGlow: number; groundResponse: number; worldSignal: number; packetDensity: number; chargeIntensity: number
  jawAttacks: boolean; totalCorruption: boolean; pressureWaves: boolean
  sub: number; bass: number; mid: number; high: number; energy: number; build: number
  /** Transient channels from the performance state machine, each 0..1. */
  charge: number; jaw: number; thrust: number; rowKick: number; fracture: number; assemble: number; flash: number; hit: number
  /** Seconds since each ground pressure wave began (large when idle) and its strength. */
  waveAge: Float32Array; waveStrength: Float32Array
}
export const BC_WAVE_SPEED = 9
export const BC_WAVE_REACH = 17

/** Where a Jaw Snap cycle is: it opens over most of two beats, then bites. */
export function bitcrushJawCycle(beat: number, speed: number) {
  const p = wrap(beat * speed / 2, 1)
  const open = p < 0.7 ? smooth(p / 0.7) * 0.78 : p < 0.78 ? 0.78 * (1 - smooth((p - 0.7) / 0.08)) : 0
  return { phase: p, open, thrust: tri(p - 0.8, 0.12) }
}
export const BC_JAW_BITE_PHASE = 0.78

export const bitcrushDefaultInput = (): BitcrushInput => ({
  pattern: 'raster-ascent', beat: 0, seconds: 0, engage: 1, rowDisplacement: 0.45, rasterSpeed: 1, motion: 0.65, fractureExtent: 0.65, coreGlow: 0.62, groundResponse: 0.55,
  worldSignal: 0.55, packetDensity: 0.55, chargeIntensity: 0.55, jawAttacks: true, totalCorruption: true, pressureWaves: true,
  sub: 0, bass: 0, mid: 0, high: 0, energy: 0, build: 0, charge: 0, jaw: 0, thrust: 0, rowKick: 0, fracture: 0, assemble: 1, flash: 0, hit: 0,
  waveAge: new Float32Array(BC_WAVES).fill(99), waveStrength: new Float32Array(BC_WAVES),
})

const IDOL_C = [0, 7.465, 0.9] as const
/** The whole scene for one instant: pure in its input, so a seek or a pause lands on exactly the same picture. */
export function bitcrushField(input: BitcrushInput, out: BitcrushField = createBitcrushField()): BitcrushField {
  const B = BITCRUSH_BLOCKS
  const { pattern, beat, seconds, bass, sub, mid, high, energy } = input
  const e = clamp01(input.engage), m = clamp01(input.motion) * e, speed = Math.max(0.1, input.rasterSpeed)
  const rd = clamp01(input.rowDisplacement)
  const extent = 0.4 + 1.2 * clamp01(input.fractureExtent)
  const corrupt = input.totalCorruption

  // ── Pattern stance: the idol's own programs, one set of scalars and one set of row arrays ────────
  let jawStance = 0, thrustStance = 0, fracStance = 0, exposeStance = 0, assembleStance = 1, clock = 0, packet = 0
  out.rowShift.fill(0); out.rowScan.fill(0); out.rowPush.fill(0)
  const idle = beat * 0.5 * speed
  for (let r = 0; r < BC_ROWS; r++) {
    // A few rows always jump a cell or two on the beat: the bit-crush grain under every pattern.
    const live = bcHash(r, BC_SEED, 31) > 0.72 ? 1 : 0
    out.rowShift[r] = (stepped(idle, r) - 0.5) * 2 * live * (0.08 + rd * 0.9) * BC_PITCH * 2 * e
  }
  const p8 = wrap(beat * speed / 8, 1), p4 = wrap(beat * speed / 4, 1)
  switch (pattern) {
    case 'raster-ascent': {
      const s = p8 * (BC_ROWS + 8) - 4
      for (let r = 0; r < BC_ROWS; r++) {
        const d = r - s, band = tri(d, 2.6), sign = r & 1 ? 1 : -1
        out.rowShift[r]! += sign * rd * m * (1.2 + bass * 0.8) * band * BC_PITCH * 3
        out.rowScan[r] = Math.max(band, 0.35 * tri(d + 3, 3.5)) * e
        out.rowPush[r] = band * 0.3 * m
      }
      break
    }
    case 'counter-code': {
      const tick = beat * 2 * speed
      for (let r = 0; r < BC_ROWS; r++) {
        const amount = stepped(tick, r + 40, 10) * 2 - 1, dir = r & 1 ? 1 : -1
        out.rowShift[r]! += dir * amount * (0.25 + rd) * m * 3.4 * BC_PITCH
        out.rowScan[r] = Math.abs(amount) * 0.6 * e
      }
      break
    }
    case 'clockwork-grid': clock = beat * 2 * speed; break
    case 'jaw-snap': {
      const cycle = bitcrushJawCycle(beat, speed)
      jawStance = cycle.open * m; thrustStance = cycle.thrust * m
      for (let r = 0; r < BC_ROWS; r++) out.rowScan[r] = cycle.thrust * tri(r - 4, 5) * e
      break
    }
    case 'total-corruption': {
      fracStance = smooth(p8 / 0.55) * (1 - smooth((p8 - 0.6) / 0.3)) * (0.45 + 0.75 * clamp01(input.motion)) * e
      for (let r = 0; r < BC_ROWS; r++) {
        out.rowShift[r]! += (bcHash(r, Math.floor(beat * 4 * speed), 5) - 0.5) * fracStance * (0.5 + rd) * BC_PITCH * 4
        out.rowScan[r] = fracStance * bcHash(r, Math.floor(beat * 2), 6) * e
      }
      break
    }
    case 'respawn': {
      assembleStance = 1 - (1 - smooth(p4 * 1.25)) * clamp01(0.45 + m)
      for (let r = 0; r < BC_ROWS; r++) {
        const delay = r / BC_ROWS * 0.35, local = smooth((smooth(p4 * 1.25) - delay) / 0.65), dir = r & 1 ? 1 : -1
        out.rowShift[r]! += dir * (1 - local) ** 2 * (1.5 + rd * 4) * BC_PITCH * m
        out.rowScan[r] = (1 - local) * 0.7 * e
      }
      break
    }
    case 'core-exposure': exposeStance = smooth(p8 / 0.45) * (1 - smooth((p8 - 0.6) / 0.3)) * m; break
    case 'packet-cascade':
      packet = 1
      for (let r = 0; r < BC_ROWS; r++) {
        const hit = pulse(beat * 0.5 * speed + bcHash(r, BC_SEED, 8) * 3, 0.06)
        out.rowScan[r] = hit * e; out.rowPush[r] = hit * 0.35 * m
        out.rowShift[r]! += (r & 1 ? 1 : -1) * hit * rd * BC_PITCH * 1.5 * m
      }
      break
  }

  // ── Performance pose and transients over the stance ─────────────────────────────────────────────
  const jaw = input.jawAttacks ? Math.max(jawStance, input.jaw) : 0
  const thrust = input.jawAttacks ? Math.max(thrustStance, input.thrust) : 0
  const fracture = corrupt ? Math.max(fracStance, input.fracture) : 0
  const expose = Math.max(exposeStance, corrupt ? input.fracture * 0.6 : 0)
  const assemble = Math.min(assembleStance, input.assemble)
  const kick = input.rowKick
  for (let r = 0; r < BC_ROWS; r++) {
    out.rowShift[r]! += (r & 1 ? 1 : -1) * kick * (0.35 + rd) * BC_PITCH * 2.2 * Math.sin(r * 2.1 + beat * 3)
    out.rowScan[r] = Math.min(1.6, out.rowScan[r]! + kick * 0.5 * (0.5 + 0.5 * bcHash(r, 3, 4)))
  }
  const jawAngle = jaw * 0.55, shiver = input.charge * 0.035 * e
  const hy = BC_HINGE[1], hz = BC_HINGE[2], cosJ = Math.cos(jawAngle), sinJ = Math.sin(jawAngle)
  const shakeStep = Math.floor(seconds * 30)
  const tickStep = Math.floor(clock), tickFade = smooth((clock - tickStep) * 5)
  let broken = 0

  for (let b = 0; b < BC_BLOCKS; b++) {
    const g = B.group[b]!, i3 = b * 3
    const x = B.rest[i3]!, y = B.rest[i3 + 1]!, z = B.rest[i3 + 2]!
    const col = B.col[b]!, row = B.row[b]!, seed = B.seed[b]!, radial = B.radial[b]!
    let ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0, sc = 1, el = 1, glow = 0, tint = 0

    if (g === BC_GROUP.shell || g === BC_GROUP.back) {
      // Shell and back layers: the raster rows slide, push and light.
      const r = row - BC_ROW0, weight = g === BC_GROUP.shell ? 1 : 0.6
      ox += out.rowShift[r]! * weight; oz += out.rowPush[r]! * weight; glow += out.rowScan[r]! * (g === BC_GROUP.shell ? 1 : 0.5)
      if (pattern === 'clockwork-grid') {
        const cur = wrap(col + row + tickStep, 8), prev = wrap(col + row + tickStep - 1, 8)
        const level = (phase: number) => phase === 0 ? 1 : phase === 1 ? 0.45 : 0
        const lift = level(prev) + (level(cur) - level(prev)) * tickFade
        oz += lift * (0.18 + 0.5 * rd) * (0.3 + m) * (g === BC_GROUP.shell ? 1 : 0.5); glow += lift * 0.7 * e
      }
    }
    if (g === BC_GROUP.shell || g === BC_GROUP.back || g === BC_GROUP.socket || g === BC_GROUP.teeth) {
      // Core Exposure: an iris opens from the middle of the face.
      if (expose > 0.001) {
        const dx = x, dy = y - IDOL_C[1], d = Math.hypot(dx, dy)
        const dirx = d > 0.05 ? dx / d : seed - 0.5, diry = d > 0.05 ? dy / d : bcHash(b, 2) - 0.5
        const w = expose * (1 - smooth(d / 6.2)) * (g === BC_GROUP.back ? 0.8 : 1)
        ox += dirx * w * 3.3; oy += diry * w * 2.6; oz += w * 0.7
        rx += (seed - 0.5) * w * 0.9; rz += (bcHash(b, 5) - 0.5) * w * 0.9; glow += w * 0.35
      }
      // Fracture: the shell leaves in a ripple out from the middle, each block along its own line, as spinning cuboids.
      if (fracture > 0.001 && g !== BC_GROUP.socket) {
        const thr = (0.08 + 0.5 * (1 - radial * 0.5) * (1 - seed * 0.4)) * (g === BC_GROUP.back ? 1.15 : 1)
        const f = smooth((fracture - thr * 0.7) / 0.32)
        if (f > 0) {
          const h1 = bcHash(b, 21) * 2 - 1, h2 = bcHash(b, 22) * 2 - 1, h3 = bcHash(b, 23)
          let dx = h1 + (x / 5.3) * 0.8, dy = h2 * 0.8 + 0.25 + (y - IDOL_C[1]) / 6 * 0.4, dz = 0.2 + h3 * 0.8
          const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l
          const dist = f * extent * (1.1 + seed * 4.6)
          ox += dx * dist; oy += dy * dist * 0.85 - f * f * 0.9; oz += dz * dist
          rx += (bcHash(b, 24) - 0.5) * f * 9; ry += (bcHash(b, 25) - 0.5) * f * 9; rz += (bcHash(b, 26) - 0.5) * f * 9
          el *= 1 + (h3 > 0.62 ? 1.7 : 0.25) * f; sc *= 1 - 0.18 * f; glow += f * 0.9; tint = f; broken += f
        }
      }
    }
    if (B.jaw[b]) {
      // The lower jaw: a hinge about the cheeks, then a lunge forward.
      const dy = y + oy - hy, dz = z + oz - hz
      oy += dy * cosJ - dz * sinJ - dy; oz += dy * sinJ + dz * cosJ - dz + thrust * 1.15; rx += jawAngle
    }
    if (g === BC_GROUP.socket && B.zone[b] === BC_ZONE.mouth) {
      // The dark mouth shrinks away from the hot core behind it while the jaw works.
      sc *= 1 - 0.92 * smooth(jaw * 1.3)
    }
    if (shiver > 0 && g !== BC_GROUP.eye) {
      ox += (bcHash(b, shakeStep, 1) - 0.5) * shiver; oy += (bcHash(b, shakeStep, 2) - 0.5) * shiver
    }
    if (g === BC_GROUP.eye) {
      sc *= 1 + 0.18 * (input.hit + input.charge * 0.5) + 0.08 * high
    } else if (g === BC_GROUP.core) {
      sc *= 0.9 + 0.35 * (jaw + bass * 0.5 + input.flash * 0.4) ; ry += seconds * 0.8 * (1 + b % 3)
    } else if (g === BC_GROUP.lattice) {
      sc *= 0.8 + 0.5 * Math.max(expose, fracture)
    }
    if (assemble < 0.999 && g !== BC_GROUP.eye && g !== BC_GROUP.core && g !== BC_GROUP.lattice) {
      // A fresh respawn: each block pops in along its raster row.
      const delay = (row - BC_ROW0) / BC_ROWS * 0.4, local = smooth((assemble - delay * 0.8) / 0.6)
      sc *= 0.2 + 0.8 * local; ox += (1 - local) * (bcHash(b, 28) - 0.5) * 1.4 * BC_PITCH * 3; glow += (1 - local) * 0.7
    }
    const i3o = i3
    out.off[i3o] = ox; out.off[i3o + 1] = oy; out.off[i3o + 2] = oz
    out.rot[i3o] = rx; out.rot[i3o + 1] = ry; out.rot[i3o + 2] = rz
    out.scale[b] = sc; out.elong[b] = el; out.glow[b] = glow; out.tint[b] = tint
  }
  out.broken = broken / Math.max(1, B.counts.shell + B.counts.back)

  // ── Idol lights ───────────────────────────────────────────────────────────────────────────────
  const gate = (v: number) => Math.min(1.6, v)
  out.jawAngle = jawAngle; out.jawThrust = thrust
  out.eyes = gate(0.42 + e * (0.3 + 0.4 * energy + 0.5 * input.charge + 0.45 * input.hit) + 0.2 * input.flash)
  out.core = gate(input.coreGlow * (0.12 + e * (0.5 * jaw + 0.55 * fracture + 0.5 * expose + 0.4 * bass + 0.4 * input.flash + 0.25 * input.charge)))
  out.lattice = gate(0.1 + e * (0.9 * Math.max(fracture, expose) + 0.25 * input.charge + 0.2 * mid))
  out.mouthHot = clamp01(jaw * 1.3 * input.coreGlow * 1.4 + 0.5 * input.flash * input.coreGlow)
  out.mouthOpen = smooth(jaw * 1.3)
  out.flash = e * input.flash
  out.packets = packet

  // ── World ─────────────────────────────────────────────────────────────────────────────────────
  out.floor = clamp01(0.1 + input.groundResponse * e * (0.55 * sub + 0.35 * bass + 0.5 * input.hit))
  for (let k = 0; k < BC_WAVES; k++) {
    const age = input.waveAge[k]!, radius = age * BC_WAVE_SPEED
    out.waveRadius[k] = radius
    out.waveLevel[k] = input.pressureWaves && radius < BC_WAVE_REACH ? e * input.waveStrength[k]! * smooth(age / 0.08) * (1 - radius / BC_WAVE_REACH) ** 1.4 : 0
  }
  for (let k = 0; k < BC_RAILS; k++) {
    let level = 0.42 + 0.28 * e + input.groundResponse * e * (0.4 * sub + 0.3 * mid)
    if (pattern === 'raster-ascent') level += 0.35 * e * pulse(beat * speed / 4 - k * 0.25, 0.12)
    else if (pattern === 'clockwork-grid') level += 0.45 * e * ((k + Math.floor(beat * 2 * speed)) % 4 === 0 ? 1 : 0)
    else if (pattern === 'counter-code') level += 0.3 * e * ((k + Math.floor(beat * 2 * speed)) & 1)
    out.railLevel[k] = Math.min(1.6, level + 0.5 * input.hit * (k % 2 ? 0.6 : 1))
  }
  const signal = input.worldSignal * e
  for (let k = 0; k < BC_PYLONS; k++) {
    const phase = beat * 0.25 * speed - (BITCRUSH_PYLONS[k]!.index % 9) / 9 * 1.5
    out.pylon[k] = Math.min(1.6, signal * (0.18 + 0.4 * energy + 0.65 * pulse(phase, 0.1) * (0.5 + 0.5 * input.packetDensity)) + 0.4 * input.flash * e)
  }
  out.stripGain = Math.min(1.5, signal * (0.5 + 0.5 * energy + 0.5 * high) + 0.3 * input.flash)

  // ── Fragments: orbital currents, packet lanes and shell debris ─────────────────────────────────
  const F = BITCRUSH_FRAGMENTS
  const orbitShow = clamp01((0.28 + 0.72 * input.worldSignal) * (0.35 + 0.65 * e)), laneShow = (packet ? 1 : 0.2) * input.packetDensity * (0.25 + 0.75 * e)
  const rise = pattern === 'raster-ascent' ? 2.2 : 1
  for (let f = 0; f < BC_FRAGMENTS; f++) {
    const i3 = f * 3, s1 = bcHash(f, BC_SEED, 50), s2 = bcHash(f, BC_SEED, 51), s3 = F.seed[f]!
    let px = 0, py = 0, pz = 0, size = 0, glow = 0.8 + 0.6 * s2
    if (f < BC_ORBIT) {
      const side = f & 1 ? 1 : -1, active = f / BC_ORBIT < orbitShow ? 1 : 0
      const theta = s3 * TAU + beat * 0.22 * speed * (0.35 + m) * (0.5 + s1) * side
      px = side * (6.2 + 3.8 * s1 + 0.9 * Math.sin(theta * 2 + s2 * 6))
      pz = BC_WORLD_CENTRE[2] + (4.5 + 3 * s3) * Math.sin(theta)
      py = 1 + wrap(s2 + beat * 0.045 * speed * (0.5 + s1) * (0.3 + m) * rise, 1) * 13
      size = F.size[f]! * 1.8 * active * (0.55 + 0.45 * Math.sin(theta + s1 * 9) ** 2) * (0.7 + 0.3 * input.flash + 0.2 * high)
    } else if (f < BC_ORBIT + BC_LANE) {
      const k = (f - BC_ORBIT) % BC_PYLONS, pylon = BITCRUSH_PYLONS[k]!
      const u = wrap(s2 + beat * 0.2 * speed * (0.5 + 0.8 * s1), 1), end = [pylon.side * 5.6, 3 + s1 * 8.4, 1.4 + s3 * 1.2] as const
      const sy = pylon.height * (0.3 + 0.6 * s3)
      px = pylon.x + (end[0] - pylon.x) * u; pz = pylon.z + 0.8 + (end[2] - pylon.z - 0.8) * u
      py = sy + (end[1] - sy) * u + Math.sin(Math.PI * u) * (1 + 2 * s3)
      const active = (f - BC_ORBIT) / BC_LANE < laneShow ? 1 : 0
      size = F.size[f]! * active * smooth(u * 8) * (1 - smooth((u - 0.9) * 10)) * 1.9
      glow = 1.2 + 0.8 * pulse(beat * speed * 0.5 + s1, 0.2)
    } else {
      const d = f - BC_ORBIT - BC_LANE
      const ox = (bcHash(d, BC_SEED, 60) * 2 - 1) * 4.4, oy = BC_FACE_Y + (bcHash(d, BC_SEED, 61) * 2 - 1) * 4.2, oz = 2.7
      let dx = bcHash(d, BC_SEED, 62) * 2 - 1 + ox / 5, dy = bcHash(d, BC_SEED, 63) * 2 - 0.6, dz = 0.4 + bcHash(d, BC_SEED, 64)
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l
      const fr = corrupt ? Math.max(fracStance, input.fracture) : 0, travel = fr * extent * (2.5 + s1 * 6)
      px = ox + dx * travel; py = oy + dy * travel - fr * fr * 1.2; pz = oz + dz * travel
      size = F.size[f]! * smooth(fr * 4) * (1.2 - 0.3 * fr); glow = 0.8 + 0.5 * fr
    }
    out.fragPos[i3] = px; out.fragPos[i3 + 1] = py; out.fragPos[i3 + 2] = pz
    out.fragRot[i3] = seconds * (0.4 + s1) * 2 + s2 * 6; out.fragRot[i3 + 1] = seconds * (0.3 + s2) * 2 + s3 * 6; out.fragRot[i3 + 2] = s1 * 6
    out.fragScale[f] = size; out.fragGlow[f] = glow
  }
  return out
}
