/**
 * CIRCUIT BREAKER's board: one deterministic description of where every chip, spot and trace sits. Geometry and light both read it.
 * Coordinates are board units on the XY plane (+x right, +y up). The hero camera sees about x ±8, y ±4.5 at 16:9; buses that run to an
 * edge port continue past the frame.
 */
export type CircuitPoint = readonly [number, number]

export const CIRCUIT_CHIP_IDS = ['cpu', 'nw', 'ne', 'sw', 'se'] as const
export type CircuitChipId = typeof CIRCUIT_CHIP_IDS[number]

export interface CircuitChip { id: CircuitChipId; index: number; x: number; y: number; width: number; height: number }

const chip = (id: CircuitChipId, x: number, y: number, width: number, height: number): CircuitChip => ({ id, index: CIRCUIT_CHIP_IDS.indexOf(id), x, y, width, height })
/** One large central processor and four smaller chips, deliberately not mirrored. */
export const CIRCUIT_CHIPS: readonly CircuitChip[] = Object.freeze([
  chip('cpu', 0, 0, 2.7, 2.9),
  chip('nw', -5.4, 2.4, 1.3, 1.1),
  chip('ne', 5.2, 2.5, 1.1, 1.1),
  chip('sw', -5.0, -2.5, 1.1, 1.0),
  chip('se', 5.5, -2.3, 1.4, 1.2),
])

/** What sits at the far end of a bus. */
export type CircuitTerminator = 'ring' | 'box' | 'none'

export interface CircuitBusDefinition {
  id: string
  /** Where the spine starts and ends: a chip, or null for a pad or an off-frame edge port. */
  from: CircuitChipId | null
  to: CircuitChipId | null
  points: readonly CircuitPoint[]
  lanes: number
  start?: CircuitTerminator
  end?: CircuitTerminator
}

const bus = (id: string, from: CircuitChipId | null, to: CircuitChipId | null, lanes: number, points: readonly CircuitPoint[], end: CircuitTerminator = 'none', start: CircuitTerminator = 'none'): CircuitBusDefinition =>
  ({ id, from, to, lanes, points, start, end })

export const CIRCUIT_BUSES: readonly CircuitBusDefinition[] = Object.freeze([
  // Processor to satellite chips.
  bus('cpu-nw', 'cpu', 'nw', 4, [[-1.35, 0.8], [-2.4, 0.8], [-4.0, 2.4], [-4.75, 2.4]]),
  bus('cpu-ne', 'cpu', 'ne', 4, [[1.35, 0.8], [2.3, 0.8], [4.0, 2.5], [4.65, 2.5]]),
  bus('cpu-sw', 'cpu', 'sw', 3, [[-1.35, -0.8], [-2.65, -0.8], [-4.35, -2.5], [-4.45, -2.5]]),
  bus('cpu-se', 'cpu', 'se', 3, [[1.35, -0.8], [2.9, -0.8], [4.4, -2.3], [4.8, -2.3]]),
  // Processor to pads and edge ports.
  bus('cpu-top', 'cpu', null, 3, [[-0.4, 1.45], [-0.4, 2.5], [-1.2, 3.3], [-1.2, 6.4]]),
  bus('cpu-top-ring', 'cpu', null, 2, [[0.6, 1.45], [0.6, 2.4], [1.4, 3.2], [1.9, 3.2]], 'ring'),
  bus('cpu-bottom', 'cpu', null, 3, [[0.25, -1.45], [0.25, -2.8], [1.05, -3.6], [1.05, -6.4]]),
  bus('cpu-bottom-box', 'cpu', null, 3, [[-0.7, -1.45], [-0.7, -2.4], [-1.6, -3.3], [-2.3, -3.3]], 'box'),
  bus('cpu-left', 'cpu', null, 2, [[-1.35, 0], [-5.0, 0]], 'ring'),
  bus('cpu-right', 'cpu', null, 2, [[1.35, 0], [5.1, 0]], 'ring'),
  // Satellite chips to edge ports.
  bus('nw-top', 'nw', null, 3, [[-5.7, 2.95], [-5.7, 3.7], [-6.8, 4.8], [-6.8, 6.4]]),
  bus('nw-left', 'nw', null, 3, [[-6.05, 2.4], [-7.2, 2.4], [-8.2, 1.4], [-10.4, 1.4]]),
  bus('ne-top', 'ne', null, 3, [[5.0, 3.05], [5.0, 3.6], [3.8, 4.8], [3.8, 6.4]]),
  bus('ne-right', 'ne', null, 4, [[5.75, 2.5], [6.9, 2.5], [8.4, 1.0], [10.4, 1.0]]),
  bus('sw-left', 'sw', null, 3, [[-5.55, -2.5], [-7.0, -2.5], [-7.9, -1.6], [-10.4, -1.6]]),
  bus('sw-bottom', 'sw', null, 3, [[-4.8, -3.0], [-4.8, -3.6], [-3.2, -5.2], [-3.2, -6.4]]),
  bus('se-right', 'se', null, 3, [[6.2, -2.3], [7.2, -2.3], [8.4, -1.1], [10.4, -1.1]]),
  bus('se-bottom', 'se', null, 3, [[5.8, -2.9], [5.8, -3.5], [7.4, -5.1], [7.4, -6.4]]),
  // Satellite to satellite: the outer circuit that never touches the processor.
  bus('nw-ne', 'nw', 'ne', 2, [[-5.0, 2.95], [-5.0, 3.2], [-4.0, 4.2], [2.6, 4.2], [4.0, 2.8], [4.65, 2.8]]),
  bus('ne-se', 'ne', 'se', 2, [[5.3, 1.95], [5.3, 1.4], [6.1, 0.6], [6.1, -1.1], [5.5, -1.7]]),
  bus('sw-se', 'sw', 'se', 2, [[-4.6, -3.0], [-4.6, -3.2], [-3.6, -4.2], [4.4, -4.2], [5.1, -3.5], [5.1, -2.9]]),
  bus('nw-sw', 'nw', 'sw', 2, [[-5.4, 1.85], [-5.4, 1.3], [-6.1, 0.6], [-6.1, -1.1], [-5.2, -2.0]]),
  // Corner runs between two edge ports.
  bus('corner-tl', null, null, 2, [[-10.4, 3.2], [-8.6, 3.2], [-7.6, 4.2], [-7.6, 6.4]]),
  bus('corner-tr', null, null, 3, [[10.4, 3.4], [8.2, 3.4], [7.0, 4.6], [7.0, 6.4]]),
  bus('corner-bl', null, null, 2, [[-10.4, -3.4], [-8.4, -3.4], [-7.2, -4.6], [-7.2, -6.4]]),
  bus('corner-br', null, null, 2, [[10.4, -3.3], [9.2, -3.3], [8.6, -3.9], [8.6, -6.4]]),
])

export const CIRCUIT_LANE_SPACING = 0.14

/** A single-wire branch off a bus that ends in a ring or a loop. It lights as the signal passes the point it leaves from. */
export interface CircuitSpur { bus: string; points: readonly CircuitPoint[]; end: 'ring' | 'box' }
const spur = (busId: string, end: 'ring' | 'box', points: readonly CircuitPoint[]): CircuitSpur => ({ bus: busId, end, points })
export const CIRCUIT_SPURS: readonly CircuitSpur[] = Object.freeze([
  spur('cpu-nw', 'ring', [[-3.2, 1.6], [-3.2, 2.55], [-3.45, 2.8]]),
  spur('cpu-ne', 'ring', [[3.15, 1.65], [3.15, 2.8], [2.9, 3.05]]),
  spur('cpu-top', 'box', [[-1.2, 3.7], [-1.9, 3.7]]),
  spur('cpu-bottom', 'box', [[1.05, -4.9], [1.85, -4.9]]),
  spur('cpu-left', 'ring', [[-3.4, 0], [-3.4, -0.45], [-3.7, -0.75]]),
  spur('cpu-right', 'ring', [[3.4, 0], [3.4, 0.45], [3.7, 0.75]]),
  spur('nw-ne', 'ring', [[-2.4, 4.2], [-2.4, 3.65], [-2.75, 3.3]]),
  spur('nw-ne', 'box', [[1.1, 4.2], [1.1, 3.75]]),
  spur('sw-se', 'box', [[-1.7, -4.2], [-1.7, -3.85]]),
  spur('sw-se', 'ring', [[2.5, -4.2], [2.5, -3.5], [2.85, -3.15]]),
  spur('nw-left', 'box', [[-8.8, 1.4], [-8.8, 2.1], [-8.3, 2.6]]),
  spur('ne-right', 'ring', [[8.9, 1.0], [8.9, 1.65], [8.4, 2.15]]),
  spur('sw-left', 'ring', [[-8.5, -1.6], [-8.5, -0.95], [-8.1, -0.55]]),
  spur('se-right', 'box', [[8.9, -1.1], [8.9, -0.55]]),
  spur('ne-top', 'box', [[4.4, 4.2], [5.5, 4.2]]),
  spur('sw-bottom', 'box', [[-4.0, -4.4], [-5.1, -4.4]]),
  spur('se-bottom', 'ring', [[6.6, -4.3], [5.7, -4.3]]),
  spur('nw-sw', 'box', [[-6.1, -0.25], [-6.7, -0.25]]),
  spur('ne-se', 'ring', [[6.1, 0], [6.85, 0]]),
])

/** How far along a bus spine (0..1) the point nearest to `at` is. */
export function circuitAlong(points: readonly CircuitPoint[], at: CircuitPoint): number {
  let best = Infinity, found = 0, travelled = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
    const t = Math.min(1, Math.max(0, ((at[0] - a[0]) * dx + (at[1] - a[1]) * dy) / (l * l)))
    const d = Math.hypot(a[0] + dx * t - at[0], a[1] + dy * t - at[1])
    if (d < best) { best = d; found = travelled + t * l }
    travelled += l
  }
  return found / (travelled || 1)
}

export interface CircuitPath { index: number; bus: number; lane: number; points: CircuitPoint[]; length: number }

export const circuitHash = (a: number, b = 0): number => {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

export function circuitLength(points: readonly CircuitPoint[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1])
  return total
}

/** The unit miter direction (to the left of travel) at a polyline vertex, with the factor that keeps parallel offsets parallel. */
export function circuitMiter(points: readonly CircuitPoint[], i: number): CircuitPoint {
  const normal = (a: CircuitPoint, b: CircuitPoint): CircuitPoint => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
    return [-dy / l, dx / l]
  }
  const before = i > 0 ? normal(points[i - 1]!, points[i]!) : null
  const after = i < points.length - 1 ? normal(points[i]!, points[i + 1]!) : null
  if (!before || !after) return (before ?? after)!
  const mx = before[0] + after[0], my = before[1] + after[1], l = Math.hypot(mx, my) || 1
  const unit: CircuitPoint = [mx / l, my / l]
  const scale = 1 / Math.max(0.4, unit[0] * before[0] + unit[1] * before[1])
  return [unit[0] * scale, unit[1] * scale]
}

export const circuitOffset = (points: readonly CircuitPoint[], distance: number): CircuitPoint[] =>
  points.map((p, i) => { const m = circuitMiter(points, i); return [p[0] + m[0] * distance, p[1] + m[1] * distance] })

export interface CircuitBoard {
  chips: readonly CircuitChip[]
  buses: readonly CircuitBusDefinition[]
  /** One lit path per lane of every bus. */
  paths: readonly CircuitPath[]
  busIndex: Readonly<Record<string, number>>
  busPaths: readonly (readonly number[])[]
}

export function buildCircuitBoard(): CircuitBoard {
  const paths: CircuitPath[] = [], busPaths: number[][] = []
  CIRCUIT_BUSES.forEach((definition, busIndex) => {
    const own: number[] = []
    for (let lane = 0; lane < definition.lanes; lane++) {
      const points = circuitOffset(definition.points, (lane - (definition.lanes - 1) / 2) * CIRCUIT_LANE_SPACING)
      own.push(paths.length)
      paths.push({ index: paths.length, bus: busIndex, lane, points, length: circuitLength(points) })
    }
    busPaths.push(own)
  })
  return { chips: CIRCUIT_CHIPS, buses: CIRCUIT_BUSES, paths, busPaths, busIndex: Object.fromEntries(CIRCUIT_BUSES.map((b, i) => [b.id, i])) }
}

let cached: CircuitBoard | null = null
export const circuitBoard = (): CircuitBoard => cached ??= buildCircuitBoard()
