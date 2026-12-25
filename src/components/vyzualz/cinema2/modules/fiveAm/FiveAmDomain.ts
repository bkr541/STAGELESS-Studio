import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * Layout, patterns and colours of 5AM: a long steel-framed warehouse, seen down its length from one end, that stays nearly
 * dark until its 158 lighting elements are driven by the music (`FiveAmChoreography`). Native Y-up, metres: the floor is at y 0, the hall runs along +X
 * from the camera end, a mezzanine runs along each side. The hall itself is built in code (`FiveAmHall`) from these numbers.
 */
export const CINEMA2_FIVE_AM_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('five-am-native')
/** The earlier brick-hall model. It is no longer loaded; its files stay until the owner asks for them to be removed. */
export const FIVE_AM_ASSET_ID = 'cinema2-5am-warehouse'

export const FIVE_AM_PATTERNS = [
  { value: 'breath', label: 'Breath' },
  { value: 'chase', label: 'Tunnel Run' },
  { value: 'converge', label: 'Converge' },
  { value: 'split', label: 'Split' },
  { value: 'rehit', label: 'Blackout Re-Hit' },
  { value: 'starfield', label: 'Starfield' },
  { value: 'flood', label: 'Drop Flood' },
] as const
export type FiveAmPattern = (typeof FIVE_AM_PATTERNS)[number]['value']

export const FIVE_AM_SCHEMES = [
  { value: 'tunnel', label: 'Tunnel' },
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
  tunnel: { primary: hex('3a6bff'), secondary: hex('5a3cff'), accent: hex('bcd0ff') },
  fluorescent: { primary: hex('d8ffe6'), secondary: hex('9fd6ff'), accent: hex('ffffff') },
  nocturne: { primary: hex('4f86ff'), secondary: hex('8a5cff'), accent: hex('22d8ff') },
  split: { primary: hex('3b7dff'), secondary: hex('ff2a2a'), accent: hex('ffffff') },
  mono: { primary: hex('eaf2ff'), secondary: hex('eaf2ff'), accent: hex('ffffff') },
}
/** The colour states the Tunnel scheme moves through, one every four bars, and the pale one a drop opens into. */
export const FIVE_AM_TUNNEL_STATES: readonly Readonly<FiveAmColors>[] = [
  FIVE_AM_SCHEME_COLORS.tunnel,
  { primary: hex('7a34ff'), secondary: hex('b43cff'), accent: hex('e2c8ff') },
  { primary: hex('16c8ff'), secondary: hex('1f7bff'), accent: hex('c8fbff') },
]
export const FIVE_AM_TUNNEL_DROP: Readonly<FiveAmColors> = { primary: hex('aebfff'), secondary: hex('7d92ff'), accent: hex('ffffff') }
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
  cross: { position: [8.4, 2.2, 7], target: [40, 2.7, -2.4], fov: 62 },
  rear: { position: [91, 2.8, 0.8], target: [40, 3.4, -0.2], fov: 62 },
} as const satisfies Record<string, { position: FiveAmVec; target: FiveAmVec; fov: number }>
/** A slow push down the aisle and back. */
export const FIVE_AM_DRIFT: readonly FiveAmVec[] = [[0.5, 2.5, -0.9], [9, 2.4, -0.4], [19, 2.6, -1.1], [29, 2.8, -0.3], [19, 2.6, -1.1], [9, 2.4, -0.4], [0.5, 2.5, -0.9]]
export const FIVE_AM_CAMERA_BOUNDS = { min: [-3, 0.35, -11], max: [93, 8.5, 11] } as const

export type FiveAmType = 'column' | 'leaner' | 'aframe' | 'portal' | 'truss' | 'bundle' | 'pendant' | 'edge' | 'window' | 'floor' | 'door'
export const FIVE_AM_TYPES: readonly FiveAmType[] = ['column', 'leaner', 'aframe', 'portal', 'truss', 'bundle', 'pendant', 'edge', 'window', 'floor', 'door']
export const FIVE_AM_TYPE_LABELS: Readonly<Record<FiveAmType, string>> = {
  column: 'Column Tubes', leaner: 'Floor Leaners', aframe: 'A-Frames', portal: 'Portal Gates', truss: 'Overhead Bars', bundle: 'Side Bar Clusters',
  pendant: 'Hanging Rings & Frames', edge: 'Walkway Strips', window: 'Window Backlights', floor: 'Floor Lines', door: 'End Slits',
}
/** Design pattern each type is laid out in (documentation and the inspector read this). */
export const FIVE_AM_LAYOUT_PATTERNS: Readonly<Record<FiveAmType, string>> = {
  column: 'mirrored pairs on every column', leaner: 'single diagonals on every other column', aframe: 'A shapes round the columns between them',
  portal: 'gates across the aisle, one behind another', truss: 'two lines the length of the hall', bundle: 'clusters of four bars high on each side',
  pendant: 'rings and squares hung in turn', edge: 'a line under each walkway', window: 'flat backlit panels', floor: 'leading lines to the far wall', door: 'vertical reveal slits',
}
const ROLE: Readonly<Record<FiveAmType, FiveAmRole>> = { column: 'primary', leaner: 'primary', aframe: 'primary', portal: 'accent', truss: 'primary', bundle: 'primary', pendant: 'secondary', edge: 'secondary', window: 'secondary', floor: 'accent', door: 'accent' }
/**
 * The portal gates: a wide frame up both sides of the aisle and across it, faced front and back with separate square lamps.
 * `halfSpan` is from the centre line to the middle of a side, `headY` the middle of the top. The sides run from `footY` to the
 * underside of the top, which covers both corners.
 */
export const FIVE_AM_GATE = { halfSpan: 4.4, headY: 6.4, footY: 0.14, width: 0.72, square: 0.66, depth: 0.24, sideSquares: 8, headSquares: 13 } as const

/** One cell of an element: a short emissive cylinder, or a square lamp on a gate. */
export interface FiveAmCell {
  readonly position: FiveAmVec
  /** Unit direction of the cell's long axis. */
  readonly axis: FiveAmVec
  readonly length: number
  readonly radius: number
  /** Position along the element, 0 to 1 (drives chases). */
  readonly u: number
  /** Set on a square lamp: the length of its side. It faces along the hall, both ways. */
  readonly square?: number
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

/** A gate's squares, in order from one foot, over the top, to the other. */
function gateSquares(x: number): FiveAmCell[] {
  const { halfSpan, headY, footY, width, square, depth, sideSquares, headSquares } = FIVE_AM_GATE
  const rise = (headY - width / 2 - footY) / sideSquares, reach = halfSpan + width / 2, run = reach * 2 / headSquares
  const post = (z: number) => Array.from({ length: sideSquares }, (_, k): FiveAmVec => [x, footY + (k + 0.5) * rise, z])
  const head = Array.from({ length: headSquares }, (_, k): FiveAmVec => [x, headY, -reach + (k + 0.5) * run])
  const at = [...post(-halfSpan), ...head, ...post(halfSpan).reverse()]
  return at.map((position, k) => ({ position, axis: [1, 0, 0], length: depth, radius: square / 2, square, u: k / (at.length - 1) }))
}

/** Height of the high side windows: bottom and top. */
export const FIVE_AM_WINDOW_Y = [6.2, 8.2] as const

/** Cells joined end to end along several segments, so a chase runs round the whole shape. */
function path(segments: readonly (readonly [FiveAmVec, FiveAmVec, number])[], radius: number): FiveAmCell[] {
  const cells = segments.flatMap(([a, b, count]) => segment(a, b, count, radius, 0.995))
  return cells.map((cell, k) => ({ ...cell, u: k / (cells.length - 1) }))
}

/**
 * Builds the whole rig, mirrored left and right: tubes on the columns, diagonals and A-frames round their feet, gates across the aisle, two lines
 * of bars overhead with clusters of bars either side, hung rings and squares, strips under the walkways, the side windows, floor lines and end slits.
 */
export function buildFiveAmLayout(): readonly FiveAmElement[] {
  const out: FiveAmElement[] = []
  const add = (type: FiveAmType, index: number, cells: readonly FiveAmCell[], extra: { panel?: FiveAmElement['panel']; center?: FiveAmVec; side?: -1 | 1 } = {}) => {
    const center = extra.center ?? mid(cells)
    const t = along(center[0])
    out.push({ id: `${type}:${index}`, type, index, slot: out.length, role: ROLE[type], t, side: extra.side ?? sideOf(center[2]), zone: zoneOf(t), center, cells, ...(extra.panel ? { panel: extra.panel } : {}) })
  }
  const { columnX, columnZ, mezzanineZ } = FIVE_AM_ROOM
  const sides = [1, -1] as const
  // Column tubes: one vertical tube high on the aisle face of every column.
  let n = 0
  for (const row of sides) for (const x of columnX) add('column', n++, segment([x, 3.9, row * (columnZ - 0.34)], [x, 6.4, row * (columnZ - 0.34)], 6, 0.065, 0.995))
  // Floor leaners: a long diagonal from the slab up to every other column.
  n = 0
  for (const row of sides) for (const x of columnX.filter((_, i) => i % 2 === 0)) add('leaner', n++, segment([x - 0.42, 0.14, row * (columnZ - 2)], [x - 0.42, 3.2, row * (columnZ - 0.34)], 8, 0.065, 0.995))
  // A-frames: on the columns between, two tubes meeting above the base, seen face on down the hall.
  n = 0
  for (const row of sides) for (const x of columnX.filter((_, i) => i % 2 === 1)) {
    const z = row * columnZ, apex: FiveAmVec = [x - 0.55, 3.7, z]
    add('aframe', n++, path([[[x - 0.55, 0.16, z - 1.5], apex, 8], [apex, [x - 0.55, 0.16, z + 1.5], 8]], 0.065), { side: row === 1 ? -1 : 1 })
  }
  // Portal gates: up one side of the aisle, across, and down the other, one every second bay.
  n = 0
  for (const x of [0, 1, 2, 3, 4, 5].map(k => columnX[0]! + 3.75 + k * 15)) {
    add('portal', n++, gateSquares(x), { center: [x, 4.3, 0] })
  }
  // Overhead bars: two broken lines running the length of the hall, one bar to a bay. The main source of light.
  n = 0
  for (const x of columnX) for (const z of [-2.2, 2.2]) add('truss', n++, segment([x - 3, 7.4, z], [x + 3, 7.4, z], 12, 0.1, 0.995))
  // Side bar clusters: four parallel bars held together, high between the columns and the walls.
  n = 0
  for (const x of columnX) for (const row of sides) {
    const cells = [[-0.34, -0.34], [-0.34, 0.34], [0.34, -0.34], [0.34, 0.34]].flatMap(([dy, dz]) => segment([x - 3.1, 8 + dy!, row * 6.4 + dz!], [x + 3.1, 8 + dy!, row * 6.4 + dz!], 6, 0.065, 0.995))
    add('bundle', n++, cells, { side: row === 1 ? -1 : 1 })
  }
  // Hanging rings and square frames, in turn, in the bays the gates leave open.
  n = 0
  for (const x of [0, 1, 2, 3, 4, 5].map(k => columnX[1]! + 3.75 + k * 15)) for (const row of sides) {
    const z = row * 3.2, y = 5.5
    if (n % 4 < 2) {
      const at = (k: number): FiveAmVec => [x + Math.cos(k / 24 * Math.PI * 2) * 0.95, y, z + Math.sin(k / 24 * Math.PI * 2) * 0.95]
      add('pendant', n++, path(Array.from({ length: 24 }, (_, k) => [at(k), at(k + 1), 1] as const), 0.055), { center: [x, y, z] })
    } else {
      const h = 0.85, a: FiveAmVec = [x - h, y, z - h], b: FiveAmVec = [x + h, y, z - h], c: FiveAmVec = [x + h, y, z + h], d: FiveAmVec = [x - h, y, z + h]
      add('pendant', n++, path([[a, b, 6], [b, c, 6], [c, d, 6], [d, a, 6]], 0.055), { center: [x, y, z] })
    }
  }
  // Walkway strips: a line of light under the front edge of each deck.
  n = 0
  for (const x of columnX) for (const row of sides) add('edge', n++, segment([x - 3.6, 3.46, row * (mezzanineZ - 0.14)], [x + 3.6, 3.46, row * (mezzanineZ - 0.14)], 10, 0.04, 0.995))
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
  for (const z of [-4.5, -1.5, 1.5, 4.5]) add('door', n++, segment([95.8, 0.3, z], [95.8, 5.2, z], 8, 0.09, 0.995))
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
