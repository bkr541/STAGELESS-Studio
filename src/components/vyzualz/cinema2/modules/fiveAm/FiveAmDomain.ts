import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * Layout, patterns and the pure field of 5AM: a long steel-framed warehouse, seen down its length from one end, that stays nearly
 * dark until its 100 lighting elements are driven by the music. Native Y-up, metres: the floor is at y 0, the hall runs along +X
 * from the camera end, a mezzanine runs along each side. The hall itself is built in code (`FiveAmHall`) from these numbers.
 */
export const CINEMA2_FIVE_AM_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('five-am-native')
/** The earlier brick-hall model. It is no longer loaded; its files stay until the owner asks for them to be removed. */
export const FIVE_AM_ASSET_ID = 'cinema2-5am-warehouse'

export const FIVE_AM_PATTERNS = [
  { value: 'breath', label: 'Breath' },
  { value: 'chase', label: 'Nave Chase' },
  { value: 'converge', label: 'Converge' },
  { value: 'split', label: 'Split' },
  { value: 'rehit', label: 'Blackout Re-Hit' },
  { value: 'starfield', label: 'Starfield' },
  { value: 'flood', label: 'Drop Flood' },
] as const
export type FiveAmPattern = (typeof FIVE_AM_PATTERNS)[number]['value']

export const FIVE_AM_SCHEMES = [
  { value: 'fluorescent', label: 'Fluorescent' },
  { value: 'nocturne', label: 'Nocturne' },
  { value: 'split', label: 'Red & Blue' },
  { value: 'mono', label: 'Mono White' },
  { value: 'custom', label: 'Custom' },
] as const
export type FiveAmScheme = (typeof FIVE_AM_SCHEMES)[number]['value']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export type FiveAmRole = 'primary' | 'secondary' | 'accent'
export type FiveAmColors = Record<FiveAmRole, Cinema2Color>
/** Element colors per scheme (sRGB). `custom` is overridden by the three color parameters. */
export const FIVE_AM_SCHEME_COLORS: Readonly<Record<Exclude<FiveAmScheme, 'custom'>, Readonly<FiveAmColors>>> = {
  fluorescent: { primary: hex('d8ffe6'), secondary: hex('9fd6ff'), accent: hex('ffffff') },
  nocturne: { primary: hex('4f86ff'), secondary: hex('8a5cff'), accent: hex('22d8ff') },
  split: { primary: hex('3b7dff'), secondary: hex('ff2a2a'), accent: hex('ffffff') },
  mono: { primary: hex('eaf2ff'), secondary: hex('eaf2ff'), accent: hex('ffffff') },
}
export const FIVE_AM_PALETTE = { background: hex('05070b'), primary: FIVE_AM_SCHEME_COLORS.fluorescent.primary, secondary: FIVE_AM_SCHEME_COLORS.fluorescent.secondary, accent: FIVE_AM_SCHEME_COLORS.fluorescent.accent } as const
export type FiveAmPalette = { -readonly [K in keyof typeof FIVE_AM_PALETTE]: Cinema2Color }

export type FiveAmVec = readonly [number, number, number]

/** The hall (metres). */
export const FIVE_AM_ROOM = {
  floorY: 0, ceilingY: 10.5, xMin: -4, xMax: 96, zMin: -12, zMax: 12, zMid: 0,
  /** The two rows of steel columns that line the centre aisle, and the twelve bays along it. */
  columnZ: 5, columnX: Array.from({ length: 12 }, (_, i) => 6 + i * 7.5),
  /** The walkway along each side wall: how far its front edge is from the centre line, and its deck height. */
  mezzanineZ: 7.8, mezzanineY: 3.8,
} as const

/** Authored camera studies (position, target, vertical FOV), all inside the hall. */
export const FIVE_AM_VIEWS = {
  nave: { position: [0.5, 2.5, -0.9], target: [40, 3.6, 0.3], fov: 62 },
  aisle: { position: [3, 0.7, 1.9], target: [40, 3.8, -0.6], fov: 70 },
  truss: { position: [3, 1.5, 0], target: [24, 8.2, 0], fov: 72 },
  cross: { position: [12.5, 5.5, 7.4], target: [36, 2.2, -5], fov: 62 },
  rear: { position: [91, 2.8, 0.8], target: [40, 3.4, -0.2], fov: 62 },
} as const satisfies Record<string, { position: FiveAmVec; target: FiveAmVec; fov: number }>
/** A slow push down the aisle and back. */
export const FIVE_AM_DRIFT: readonly FiveAmVec[] = [[0.5, 2.5, -0.9], [9, 2.4, -0.4], [19, 2.6, -1.1], [29, 2.8, -0.3], [19, 2.6, -1.1], [9, 2.4, -0.4], [0.5, 2.5, -0.9]]
export const FIVE_AM_CAMERA_BOUNDS = { min: [-3, 0.35, -11], max: [93, 8.5, 11] } as const

export type FiveAmType = 'column' | 'leaner' | 'pendant' | 'truss' | 'window' | 'floor' | 'door'
export const FIVE_AM_TYPES: readonly FiveAmType[] = ['column', 'leaner', 'pendant', 'truss', 'window', 'floor', 'door']
export const FIVE_AM_TYPE_LABELS: Readonly<Record<FiveAmType, string>> = {
  column: 'Column Tubes', leaner: 'Floor Leaners', pendant: 'Pendant Pixel Clusters', truss: 'Truss LED Bars', window: 'Window Backlights', floor: 'Aisle Floor Strips', door: 'Door Slits',
}
/** Design pattern each type is laid out in (documentation and the inspector read this). */
export const FIVE_AM_LAYOUT_PATTERNS: Readonly<Record<FiveAmType, string>> = {
  column: 'mirrored pairs on every column', leaner: 'staggered diagonals against the walls', pendant: 'hanging rings of pixel tubes',
  truss: 'converging rows across the roof', window: 'flat backlit panels', floor: 'leading lines to the rear doors', door: 'vertical reveal slits',
}
const ROLE: Readonly<Record<FiveAmType, FiveAmRole>> = { column: 'primary', leaner: 'primary', pendant: 'secondary', truss: 'primary', window: 'secondary', floor: 'accent', door: 'accent' }
/** How strongly a drop lights each type. */
const DROP_WEIGHT: Readonly<Record<FiveAmType, number>> = { column: 0.95, leaner: 0.9, pendant: 0.95, truss: 1, window: 1, floor: 1, door: 1 }

/** One tube-like cell of an element: a short emissive cylinder. */
export interface FiveAmCell {
  readonly position: FiveAmVec
  /** Unit direction of the cell's long axis. */
  readonly axis: FiveAmVec
  readonly length: number
  readonly radius: number
  /** Position along the element, 0 to 1 (drives chases). */
  readonly u: number
}

export interface FiveAmElement {
  readonly id: string
  readonly type: FiveAmType
  readonly index: number
  /** Global index into the field arrays. */
  readonly slot: number
  readonly role: FiveAmRole
  /** Position along the nave, 0 at the open end and 1 at the rear doors. */
  readonly t: number
  /** Which long wall it sits against: -1 toward the window wall (+Z), 1 toward the far wall (-Z). */
  readonly side: -1 | 1
  readonly zone: number
  /** Where the element sits: the middle of its cells. */
  readonly center: FiveAmVec
  readonly cells: readonly FiveAmCell[]
  /** Windows are glowing panels instead of cells: [x, y, z] centre and [width, height] with the panel facing `normal`. */
  readonly panel?: { readonly size: readonly [number, number]; readonly normal: FiveAmVec }
}

export const FIVE_AM_ZONES = 8
const span = FIVE_AM_ROOM.xMax - FIVE_AM_ROOM.xMin
const along = (x: number) => Math.max(0, Math.min(1, (x - FIVE_AM_ROOM.xMin) / span))
const zoneOf = (t: number) => Math.min(FIVE_AM_ZONES - 1, Math.floor(t * FIVE_AM_ZONES))
const sideOf = (z: number): -1 | 1 => (z > FIVE_AM_ROOM.zMid ? -1 : 1)
const normalize = (v: FiveAmVec): FiveAmVec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }

/** `count` cells spread along a segment from `a` to `b` (the first and last sit at the ends), each filling `fill` of its share. */
function segment(a: FiveAmVec, b: FiveAmVec, count: number, radius: number, fill = 0.88): FiveAmCell[] {
  const dir = normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), total = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), step = total / count
  return Array.from({ length: count }, (_, k) => {
    const c = (k + 0.5) * step
    return { position: [a[0] + dir[0] * c, a[1] + dir[1] * c, a[2] + dir[2] * c] as FiveAmVec, axis: dir, length: step * fill, radius, u: count === 1 ? 0 : k / (count - 1) }
  })
}
const mid = (cells: readonly FiveAmCell[]): FiveAmVec => {
  const sum = cells.reduce((s, c) => [s[0] + c.position[0], s[1] + c.position[1], s[2] + c.position[2]], [0, 0, 0])
  return [sum[0] / cells.length, sum[1] / cells.length, sum[2] / cells.length]
}

/** Pendant clusters hang in the two side aisles: [x, z, height of the cluster's top]. */
const PENDANTS: readonly (readonly [number, number, number])[] = [
  ...[13.5, 36, 58.5, 81].map(x => [x, 9.4, 7.6] as const),
  ...[13.5, 36, 58.5, 81].map(x => [x, -9.4, 7.6] as const),
]
/** Height of the high side windows: bottom and top. */
export const FIVE_AM_WINDOW_Y = [6.2, 8.2] as const

/** Builds the whole rig: 24 column tubes, 24 floor leaners, 8 pendant clusters, 24 overhead bars, 12 window panels, 4 floor lines and 4 end slits. */
export function buildFiveAmLayout(): readonly FiveAmElement[] {
  const out: FiveAmElement[] = []
  const add = (type: FiveAmType, index: number, cells: readonly FiveAmCell[], extra: { panel?: FiveAmElement['panel']; center?: FiveAmVec; side?: -1 | 1 } = {}) => {
    const center = extra.center ?? mid(cells)
    const t = along(center[0])
    out.push({ id: `${type}:${index}`, type, index, slot: out.length, role: ROLE[type], t, side: extra.side ?? sideOf(center[2]), zone: zoneOf(t), center, cells, ...(extra.panel ? { panel: extra.panel } : {}) })
  }
  const { columnX, columnZ } = FIVE_AM_ROOM
  // Column tubes: one vertical tube on the aisle face of every column.
  let n = 0
  for (const row of [1, -1]) for (const x of columnX) add('column', n++, segment([x, 2.5, row * (columnZ - 0.34)], [x, 5.4, row * (columnZ - 0.34)], 6, 0.06))
  // Floor leaners: a tube propped from every column down to the floor, toward the aisle.
  n = 0
  for (const row of [1, -1]) for (const x of columnX) add('leaner', n++, segment([x - 0.42, 0.08, row * (columnZ - 1.7)], [x - 0.42, 2.3, row * (columnZ - 0.3)], 8, 0.055))
  // Pendant pixel clusters: five vertical pixel tubes in a ring.
  n = 0
  for (const [x, z, y] of PENDANTS) {
    const cells: FiveAmCell[] = []
    for (let tube = 0; tube < 5; tube++) {
      const angle = tube / 5 * Math.PI * 2, px = x + Math.cos(angle) * 0.45, pz = z + Math.sin(angle) * 0.45
      cells.push(...segment([px, y - 1.5, pz], [px, y, pz], 6, 0.04))
    }
    add('pendant', n++, cells, { center: [x, y - 0.75, z] })
  }
  // Overhead bars: two broken lines running the length of the hall, one bar to a bay. The main source of light.
  n = 0
  for (const x of columnX) for (const z of [-2.2, 2.2]) add('truss', n++, segment([x - 3, 7.4, z], [x + 3, 7.4, z], 12, 0.065, 0.96))
  // Window backlights: the high side windows, two bays to a panel.
  n = 0
  const [low, high] = FIVE_AM_WINDOW_Y
  for (const [z, facing] of [[FIVE_AM_ROOM.zMax - 0.1, -1], [FIVE_AM_ROOM.zMin + 0.1, 1]] as const) {
    for (let k = 0; k < 6; k++) {
      const x = columnX[k * 2]! + 3.75
      add('window', n++, [], { center: [x, (low + high) / 2, z], side: facing === -1 ? -1 : 1, panel: { size: [9, high - low], normal: [0, 0, facing] } })
    }
  }
  // Floor lines: dashes of light set into the slab, running to the far wall.
  n = 0
  for (const z of [-6.4, -2.7, 2.7, 6.4]) add('floor', n++, segment([3, 0.03, z], [93, 0.03, z], 60, 0.05, 0.22))
  // End slits: vertical bars of light on the far wall.
  n = 0
  for (const z of [-4.5, -1.5, 1.5, 4.5]) add('door', n++, segment([95.8, 0.3, z], [95.8, 5.2, z], 8, 0.09))
  return out
}

export const FIVE_AM_ELEMENTS: readonly FiveAmElement[] = buildFiveAmLayout()
export const FIVE_AM_ELEMENT_COUNT = FIVE_AM_ELEMENTS.length
export const FIVE_AM_CELL_COUNT = FIVE_AM_ELEMENTS.reduce((sum, e) => sum + e.cells.length, 0)
export const FIVE_AM_TYPE_RANGES: Readonly<Record<FiveAmType, readonly [number, number]>> = Object.fromEntries(FIVE_AM_TYPES.map(type => {
  const slots = FIVE_AM_ELEMENTS.filter(e => e.type === type).map(e => e.slot)
  return [type, [Math.min(...slots), Math.max(...slots) + 1] as const]
})) as Record<FiveAmType, readonly [number, number]>

export const fiveAmSeeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const hash = (a: number, b: number) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
const frac = (v: number) => v - Math.floor(v)
const tri = (x: number, w: number) => Math.max(0, 1 - Math.abs(x) / w)
/** A pulse travelling along the nave: 1 at the front, falling to 0 a width away. */
const front = (t: number, at: number, w: number) => tri(t - at, w)

export interface FiveAmInput {
  pattern: FiveAmPattern
  /** Absolute beat position of the shared clock. */
  beat: number
  bass: number; mid: number; high: number; energy: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; bar: number; phrase: number; drop: number
  /** 0 with no music source, 1 with one. */
  engage: number
}

export interface FiveAmField {
  /** Target brightness of each element, 0 to 1. */
  level: Float32Array
  /** Where a chase head sits along each element's cells (0 to 1), or -1 for none. */
  head: Float32Array
  /** Share of an element's cells that sparkle. */
  spark: Float32Array
  /** Whole-room flash for a drop. */
  flash: number
}

export function createFiveAmField(): FiveAmField {
  return { level: new Float32Array(FIVE_AM_ELEMENT_COUNT), head: new Float32Array(FIVE_AM_ELEMENT_COUNT).fill(-1), spark: new Float32Array(FIVE_AM_ELEMENT_COUNT), flash: 0 }
}

/**
 * The pure field: what every element wants to be at this instant. With no music (`engage` 0) every level is exactly zero, so the hall
 * rests at its ambient visibility. Allocation-free when given `out`.
 */
export function fiveAmField(input: FiveAmInput, out: FiveAmField = createFiveAmField()): FiveAmField {
  const { level, head, spark } = out
  level.fill(0); head.fill(-1); spark.fill(0)
  const beat = input.beat, beatIndex = Math.floor(beat), bp = frac(beat), barPos = frac(beat / 4)
  const kick = clamp01(input.kick), snare = clamp01(input.snare), bass = clamp01(input.bass), energy = clamp01(input.energy), high = clamp01(input.high)
  const down = clamp01(input.downbeat), build = clamp01(input.build)
  for (const e of FIVE_AM_ELEMENTS) {
    const i = e.slot, t = e.t, type = e.type
    let v = 0
    switch (input.pattern) {
      case 'breath': {
        const sparse = (e.index * 5 + Math.floor(beat / 4) * 3 + e.slot) % 7 === 0
        v = sparse ? 0.1 + 0.1 * (0.5 + 0.5 * Math.sin(beat * Math.PI + e.slot)) + bass * 0.12 : 0
        if (type === 'window') v *= 0.6
        break
      }
      case 'chase': {
        const at = frac(beat / 2)
        v = front(t, at, 0.2) * (0.55 + 0.45 * kick) + 0.1 * energy
        if (type === 'pendant') v = 0.25 + 0.75 * bass
        else if (type === 'window') v = snare * 0.9 + front(t, at, 0.15) * 0.3
        else if (type === 'floor') { v = 0.45 + 0.4 * build + 0.15 * energy; head[i] = at }
        else if (type === 'door') v = Math.max(down * 0.8, front(t, at, 0.12) * 0.5)
        else if (type === 'truss') { head[i] = at; v = Math.max(v, 0.2 + 0.4 * high) }
        break
      }
      case 'converge': {
        const at = 1 - barPos
        v = front(t, at, 0.24) * (0.6 + 0.4 * kick) + 0.08 * energy
        if (type === 'pendant') v = Math.max(front(t, at, 0.3), 0.2 * bass)
        else if (type === 'window') v = Math.max(snare * 0.7, front(t, at, 0.18) * 0.5)
        else if (type === 'floor') { v = 0.35 + 0.5 * barPos; head[i] = at }
        else if (type === 'door') v = 0.25 + 0.75 * barPos * barPos
        if (down > 0.2 && type === 'column') v = Math.max(v, down * 0.8)
        break
      }
      case 'split': {
        const left = beatIndex % 2 === 0 ? -1 : 1
        const on = e.side === left
        v = on ? 0.82 : 0.07
        if (type === 'truss') v = ((e.index >> 1) + beatIndex) % 2 === 0 ? 0.8 : 0.1
        if (type === 'pendant') v = 0.2 + 0.7 * bass
        if (type === 'floor') { v = 0.4 + 0.3 * energy; head[i] = frac(beat / 2) }
        if (type === 'door') v = 0.15 + down * 0.7
        v = Math.max(v, down * 0.95, kick * (type === 'column' ? 0.35 : 0.1))
        break
      }
      case 'rehit': {
        if (barPos < 0.25) {
          const delay = type === 'column' ? 0 : type === 'truss' ? 0.03 : type === 'pendant' ? 0.06 : type === 'window' ? 0.02 : 0.04
          const x = Math.max(0, barPos - delay)
          v = 0.12 + 0.88 * Math.exp(-x * 9)
        } else {
          // Dark between hits: one ember walks the rig, and a build recruits more of them.
          const embers = 1 + Math.floor(build * 10)
          for (let k = 0; k < embers; k++) if ((beatIndex * 5 + k * 7) % FIVE_AM_ELEMENT_COUNT === i) v = 0.3 + 0.15 * build
        }
        break
      }
      case 'starfield': {
        if (type === 'column') v = 0.16 + 0.3 * bass
        else if (type === 'window') v = snare > 0.4 ? 0.5 : 0
        else if (type === 'door') v = 0
        else { v = 0.32 + 0.3 * energy; spark[i] = clamp01(0.3 + 0.5 * energy + 0.2 * high) }
        break
      }
      case 'flood': {
        const pulse = 1 - 0.28 * bp
        v = (0.78 + 0.22 * pulse) + front(t, frac(beat / 2), 0.3) * 0.2
        if (type === 'window') v = 0.9 + 0.1 * snare
        else if (type === 'floor') { v = 1; head[i] = frac(beat) }
        else if (type === 'door') v = 1
        break
      }
    }
    // A drop lights every type, whatever the pattern; a build raises a riser from the open end toward the doors.
    v = Math.max(v, clamp01(input.drop) * DROP_WEIGHT[type])
    if ((type === 'floor' || type === 'column' || type === 'truss') && build > 0 && t <= build * 1.05) v = Math.max(v, 0.42 * build)
    level[i] = clamp01(v) * clamp01(input.engage)
  }
  out.flash = clamp01(input.drop) * clamp01(input.engage)
  return out
}

/** Brightness of one cell: the element's level shaped by its chase head and sparkle. Shared by the scene and the tests. */
export function fiveAmCellBrightness(level: number, head: number, spark: number, u: number, cell: number, tick: number): number {
  if (level <= 0) return 0
  let b = level
  if (head >= 0) b *= 0.22 + 0.78 * tri(u - head, 0.32)
  if (spark > 0) {
    const r = hash(cell, tick)
    b = r < spark ? Math.max(b, level * 1.25) : b * (1 - 0.55 * spark)
  }
  return b
}
