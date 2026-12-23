import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * CARDSTORM's pure data and motion: the authored 45-card pose from the approved offline reference (CARDSTORM_HOLOGRAPHIC.py), the eight
 * movement programs, the default suit and rank masks, and the palette. No Three.js and no DOM, so every part of it runs in tests.
 */
export const CINEMA2_CARDSTORM_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('cardstorm-deck')
export const CARDSTORM_PRESET_KEY = 'drmvyz.cinema2.cardstorm'

export const CS_CARD_W = 1.65
export const CS_CARD_H = 2.34
export const CS_CARD_R = 0.162
export const CS_CARD_HALF_DEPTH = 0.037
export const CS_MIN_CARDS = 12
export const CS_MAX_CARDS = 45

/** The reference lens: 36 mm on a 36 mm horizontal sensor, expressed as the vertical angle of a 16:9 frame. */
export const CARDSTORM_HERO_FOV = 2 * Math.atan(0.5625 * 0.5) * 180 / Math.PI
export const CARDSTORM_FOV_RANGE = { min: 26, max: 46 } as const
const HALF_V = 0.28125
const HALF_U = 0.5

export type CardstormView = 'hero' | 'alternate' | 'low' | 'high' | 'close'
export const CARDSTORM_VIEWS: Readonly<Record<CardstormView, { position: readonly [number, number, number]; target: readonly [number, number, number] }>> = {
  hero: { position: [0, 0, 0], target: [0, 0, -20] },
  alternate: { position: [2.3, -0.7, 0.9], target: [0.11, -0.04, -19] },
  low: { position: [-1.3, -3, 0.5], target: [0, 0.3, -18] },
  high: { position: [1.1, 3.1, 0.6], target: [0, -0.35, -18] },
  close: { position: [-0.5, 0.2, -2.2], target: [0, 0, -18] },
}
export const CARDSTORM_CAMERA_BOUNDS = { min: [-4, -4, -3.2], max: [4, 4, 4.5] } as const

export type CardstormSuit = 'S' | 'H' | 'D' | 'C'
export const CS_SUITS: readonly CardstormSuit[] = ['S', 'H', 'D', 'C']
export const CS_RANKS = ['A', '2', '3', '4', '5', '6'] as const
type Rank = (typeof CS_RANKS)[number]

/** Framing x and y (0..1), screen-height fraction, Blender XYZ rotation in degrees, suit, rank, edge color index. */
type LayoutRow = readonly [number, number, number, number, number, number, CardstormSuit, Rank, number]
const LAYOUT: readonly LayoutRow[] = [
  [.52, .52, .49, 13, -18, -11, 'S', 'A', 0], [.16, .62, .37, -12, 29, 27, 'H', 'A', 2], [.81, .38, .40, 10, -37, -23, 'D', 'A', 3],
  [.32, .13, .34, 26, 18, -30, 'C', 'A', 1], [.69, .90, .36, -22, -17, 31, 'H', 'A', 4], [-.025, .20, .43, 8, -30, 24, 'D', 'A', 1],
  [1.03, .79, .46, -15, 26, -35, 'C', 'A', 0], [.07, .96, .36, 25, 32, -15, 'S', 'A', 3], [.91, .04, .40, 20, -24, 24, 'H', 'A', 2],
  [.42, .94, .29, -25, 23, -28, 'D', '5', 2], [.22, .35, .29, -28, 47, -20, 'D', '3', 0], [.72, .68, .29, 3, 58, 38, 'H', '5', 2],
  [.92, .57, .26, 39, 16, -43, 'C', '4', 5], [.11, .28, .23, -44, -33, 34, 'S', '4', 3], [.36, .70, .24, 29, -34, 22, 'C', '6', 4],
  [.64, .23, .24, -31, 39, 17, 'S', '3', 2], [.83, .88, .22, -51, 150, 24, 'S', 'A', 4], [.27, .83, .22, 22, -49, -36, 'D', '4', 3],
  [.51, .19, .24, -21, 73, -35, 'H', '2', 5], [.04, .50, .25, 14, 70, 46, 'C', 'A', 4], [.76, .10, .22, 32, -45, -8, 'C', '5', 0],
  [.95, .36, .20, -32, -145, -25, 'H', 'A', 1], [.60, .78, .18, -35, 20, 20, 'S', '5', 0], [.23, .52, .18, -14, -58, 42, 'S', '2', 1],
  [.46, .33, .16, 38, -25, -32, 'D', '6', 3], [.87, .65, .18, 18, 47, 16, 'D', '5', 2], [.12, .77, .18, 15, 23, -30, 'H', '3', 0],
  [.34, .43, .16, -27, -46, 50, 'C', 'A', 2], [.63, .40, .17, 43, 28, -54, 'H', '4', 1], [.52, .04, .18, -12, -50, 16, 'C', '2', 3],
  [.95, .93, .19, 31, 105, -37, 'D', 'A', 5], [.02, .72, .15, 32, -53, -45, 'H', 'A', 2], [.73, .50, .17, 13, -80, 25, 'S', 'A', 4],
  [.31, .97, .14, 40, 37, 12, 'C', '3', 5], [.40, .56, .13, -32, 25, -10, 'D', 'A', 0], [.13, .09, .15, 48, 30, -47, 'S', '2', 0],
  [.58, .95, .14, 15, 46, 28, 'H', '6', 5], [.91, .17, .14, -24, -47, -18, 'D', '5', 4], [.04, .12, .13, 25, 30, 43, 'S', '3', 3],
  [.77, .31, .13, -35, 19, 37, 'C', '3', 2], [.19, .90, .12, -19, -36, 43, 'D', '4', 4], [.64, .58, .12, 10, -22, 17, 'H', '2', 3],
  [.48, .82, .13, 30, 54, 11, 'S', '4', 5], [.39, .24, .14, 43, 150, 29, 'D', 'A', 2], [.85, .24, .11, 38, -15, -10, 'C', '2', 0],
]
/** The offline clearance pass pushed one card back so no two bodies intersect. */
const CLEARANCE: Readonly<Record<number, number>> = { 8: 1.07 }

export function csHash(a: number, b = 0): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// ── Small quaternion helpers (x, y, z, w) ────────────────────────────────────
export type Quat = [number, number, number, number]
export function quatAxis(x: number, y: number, z: number, angle: number): Quat {
  const s = Math.sin(angle / 2), n = Math.hypot(x, y, z) || 1
  return [x / n * s, y / n * s, z / n * s, Math.cos(angle / 2)]
}
export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ]
}
/** Blender's "XYZ" rotation: about X first, then Y, then Z. */
const blenderEuler = (rx: number, ry: number, rz: number): Quat => {
  const d = Math.PI / 180
  return quatMul(quatAxis(0, 0, 1, rz * d), quatMul(quatAxis(0, 1, 0, ry * d), quatAxis(1, 0, 0, rx * d)))
}

export interface CardstormCard {
  readonly suit: number
  readonly rank: Rank
  readonly color: number
  /** Home position in camera space (the camera sits at the origin looking down -Z) and the authored orientation. */
  readonly home: readonly [number, number, number]
  readonly quat: Readonly<Quat>
  /** Home position in screen units: -1..1 spans the frame horizontally (u) and vertically (v). */
  readonly u: number
  readonly v: number
  readonly depth: number
  /** Column of nine across the frame, for spatial sequencing. */
  readonly lane: number
}

export const CARDSTORM_CARDS: readonly CardstormCard[] = LAYOUT.map(([x, y, frac, rx, ry, rz, suit, rank, color], i) => {
  const d = CS_CARD_H / (0.5625 * frac), scale = CLEARANCE[i] ?? 1
  const home = [(x - .5) * d * scale, (y - .5) * d * .5625 * scale, -d * scale] as const
  return {
    suit: CS_SUITS.indexOf(suit), rank, color, home, quat: blenderEuler(rx, ry, rz),
    u: (x - .5) * 2, v: (y - .5) * 2, depth: d * scale, lane: Math.max(0, Math.min(8, Math.floor(x * 9))),
  }
})

// ── Patterns ─────────────────────────────────────────────────────────────────
export const CARDSTORM_PATTERNS = [
  { value: 'void-drift', label: 'Void Drift' },
  { value: 'cyclone', label: 'Cyclone' },
  { value: 'card-rain', label: 'Card Rain' },
  { value: 'warp-rush', label: 'Warp Rush' },
  { value: 'flip-wave', label: 'Flip Wave' },
  { value: 'royal-fan', label: 'Royal Fan' },
  { value: 'double-helix', label: 'Double Helix' },
  { value: 'dealer-wall', label: 'Dealer’s Wall' },
] as const
export type CardstormPattern = (typeof CARDSTORM_PATTERNS)[number]['value']
export const CARDSTORM_PATTERN_CYCLE: readonly CardstormPattern[] = ['void-drift', 'cyclone', 'flip-wave', 'card-rain', 'royal-fan', 'warp-rush', 'double-helix', 'dealer-wall']

export interface CardstormPoseInput {
  pattern: CardstormPattern
  /** Accumulated travel in beats; it only ever moves forward while playing. */
  phase: number
  /** 0 holds the authored composition. */
  motion: number
  tumble: number
  spread: number
  size: number
  /** 0..1 transient pushes. */
  punch: number
  build: number
  burst: number
}
export interface CardstormPose { x: number; y: number; z: number; q: Quat; scale: number }

export const cardstormPoseInput = (): CardstormPoseInput => ({ pattern: 'void-drift', phase: 0, motion: 0.65, tumble: 0.45, spread: 1, size: 1, punch: 0, build: 0, burst: 0 })

const wrap = (v: number, m: number) => ((v % m) + m) % m
const ramp = (v: number) => { const x = v < 0 ? 0 : v > 1 ? 1 : v; return x * x * (3 - 2 * x) }
const FAN_CARDS = 13
/** Nothing may come closer than this to the lens plane of the authored camera. */
export const CS_NEAREST_DEPTH = 3.6

/** Where card `i` is under the chosen program. Deterministic: the same inputs always give the same pose. */
export function cardstormPose(i: number, input: Readonly<CardstormPoseInput>, out: CardstormPose): CardstormPose {
  const card = CARDSTORM_CARDS[i]!, { phase, motion, tumble, spread } = input
  const s1 = csHash(i, 1), s2 = csHash(i, 2), s3 = csHash(i, 3)
  const wobbleAxis = (): Quat => quatAxis(s1 - .5, s2 - .5, (s3 - .5) * .6, Math.sin(phase * (.22 + .2 * s2) + s1 * 6.28) * 1.1 * tumble * motion)
  let [x, y, z] = card.home
  let q: Quat = [...card.quat] as Quat
  let scale = 1
  let lateral = true
  switch (input.pattern) {
    case 'void-drift': {
      x += Math.sin(phase * .34 + s1 * 6.28) * .34 * motion
      y += Math.sin(phase * .26 + s2 * 6.28) * .46 * motion
      z += Math.sin(phase * .19 + s3 * 6.28) * .8 * motion
      q = quatMul(wobbleAxis(), q)
      break
    }
    case 'cyclone': {
      // The whole field wheels around the view axis, near cards faster than far ones, on an ellipse that matches the frame.
      const angle = phase * .32 * (.55 + 8 / (card.depth + 4)) * motion, c = Math.cos(angle), s = Math.sin(angle)
      const u = card.u * c - card.v * s, v = card.u * s + card.v * c
      x = u * card.depth * HALF_U; y = v * card.depth * HALF_V
      q = quatMul(quatAxis(0, 0, 1, angle), quatMul(wobbleAxis(), q))
      break
    }
    case 'card-rain': {
      const fall = phase * (.2 + .16 * s1) * motion
      const v = wrap(card.v - fall + 1.7, 3.4) - 1.7
      y = v * card.depth * HALF_V
      x += Math.sin(phase * .4 + s2 * 6.28) * .5 * motion
      q = quatMul(quatAxis(1, s2 - .5, 0, phase * (s3 - .5) * 2.4 * tumble * motion), q)
      break
    }
    case 'warp-rush': {
      // Cards keep their lane and race at the lens, then re-enter from the far fog.
      const near = 4, far = 40, angle = Math.atan2(card.v * HALF_V, card.u * HALF_U), radius = 2.3 + 6 * s2
      const d = near + wrap(card.depth - near - phase * 2.6 * motion, far - near)
      x = Math.cos(angle) * radius * 1.35; y = Math.sin(angle) * radius * .8; z = -d
      scale = ramp((d - near) / 2) * ramp((far - d) / 5)
      q = quatMul(quatAxis(0, 0, 1, phase * (s1 - .5) * .9 * motion), quatMul(wobbleAxis(), q))
      break
    }
    case 'flip-wave': {
      // A wave crosses the frame left to right and turns each card over as it passes.
      const turns = phase * .25 * (motion > 0 ? 1 : 0) - (card.u + 1.2) * .3
      const half = Math.floor(turns), within = ramp((turns - half) * 3.2)
      q = quatMul(q, quatAxis(0, 1, 0, Math.PI * (half + within)))
      z += Math.sin(Math.PI * within) * 1.4 * motion
      break
    }
    case 'royal-fan': {
      if (i < FAN_CARDS) {
        // The nine aces and four more spread into one hand, the hero ace in the middle.
        const slot = i === 0 ? 6 : i <= 6 ? i - 1 : i
        const open = .82 + .1 * Math.sin(phase * .5) * motion + .16 * input.punch
        const theta = (slot / (FAN_CARDS - 1) - .5) * 1.85 * open
        x = Math.sin(theta) * 4.9; y = -4.35 + Math.cos(theta) * 4.9; z = -12.6 + slot * .11
        q = quatMul(quatAxis(0, 0, 1, -theta), quatAxis(0, 1, 0, Math.sin(phase * .35) * .05 * motion))
        lateral = false
      } else {
        x *= 1.25; y *= 1.25; z = z * 1.3 - 5
        q = quatMul(wobbleAxis(), q)
      }
      break
    }
    case 'double-helix': {
      const strand = i % 2, t = Math.floor(i / 2) / 22
      const angle = t * Math.PI * 4 + phase * .55 * motion + strand * Math.PI
      x = (t - .5) * 21; y = Math.cos(angle) * 3; z = -17 + Math.sin(angle) * 3.6
      q = quatMul(quatAxis(1, 0, 0, -Math.cos(angle) * .35), quatAxis(0, 1, 0, Math.sin(angle) * .9 + strand * Math.PI * .08))
      break
    }
    case 'dealer-wall': {
      const column = i % 9, row = Math.floor(i / 9)
      // Deal the biggest cards to the centre of the wall first.
      const columnOrder = [4, 3, 5, 2, 6, 1, 7, 0, 8][column]!, rowOrder = [2, 1, 3, 0, 4][row]!
      x = (columnOrder - 4) * 2.28; y = (rowOrder - 2) * 2.42
      const ripple = Math.sin(Math.hypot(x, y) * .75 - phase * Math.PI) * motion
      z = -22.5 + ripple * .9
      q = quatMul(quatAxis(1, 0, 0, ripple * .2), quatAxis(0, 1, 0, Math.sin(phase * .4 + columnOrder * .5) * .28 * motion))
      scale = .94
      lateral = false
      break
    }
  }
  if (lateral) { x *= spread; y *= spread }
  // A build draws the storm in; a drop throws it apart; a kick shoves it at the lens.
  const squeeze = 1 - .3 * input.build + .55 * input.burst
  x *= squeeze; y *= squeeze
  z += input.punch * 1.25 + input.burst * 1.6
  if (input.burst > 0) q = quatMul(quatAxis(s2 - .5, s1 - .5, s3 - .5, input.burst * 2.4), q)
  out.x = x; out.y = y; out.z = Math.min(z, -CS_NEAREST_DEPTH); out.q = q
  out.scale = scale * input.size * (1 + .06 * input.punch)
  return out
}

// ── Faces: where the ranks and pips sit ──────────────────────────────────────
export interface CardstormGlyph {
  readonly card: number
  /** +1 on the front face, -1 on the back. */
  readonly side: 1 | -1
  readonly x: number
  readonly y: number
  /** Half size in card units of the glyph's authored [-1, 1] shape. */
  readonly size: number
  readonly flipped: boolean
  /** Atlas cell: 0..3 the suits, 4.. the ranks in CS_RANKS order. */
  readonly cell: number
  readonly suit: boolean
}

function pipLocations(n: number): [number, number][] {
  if (n === 2) return [[0, .53], [0, -.53]]
  if (n === 3) return [[0, .53], [0, 0], [0, -.53]]
  const rows = n <= 5 ? 2 : 3
  const out: [number, number][] = []
  for (let j = 0; j < rows; j++) for (const x of [-.32, .32]) out.push([x, .56 - 1.12 * j / (rows - 1)])
  if (n % 2) out.push([0, 0])
  return out
}

export const CARDSTORM_GLYPHS: readonly CardstormGlyph[] = CARDSTORM_CARDS.flatMap((card, i) => {
  const glyphs: CardstormGlyph[] = []
  const rankCell = 4 + CS_RANKS.indexOf(card.rank)
  for (const side of [1, -1] as const) {
    for (const f of [-1, 1] as const) {
      const flipped = f === -1
      glyphs.push({ card: i, side, x: -f * .565, y: f * .815, size: .104, flipped, cell: rankCell, suit: false })
      glyphs.push({ card: i, side, x: -f * .565, y: f * .6, size: .09, flipped, cell: card.suit, suit: true })
    }
    if (card.rank === 'A' || side < 0) glyphs.push({ card: i, side, x: 0, y: 0, size: side > 0 ? .51 : .43, flipped: false, cell: card.suit, suit: true })
    else {
      const n = Number(card.rank)
      for (const [x, y] of pipLocations(n)) glyphs.push({ card: i, side, x, y, size: n < 6 ? .225 : .18, flipped: y < -.12, cell: card.suit, suit: true })
    }
  }
  return glyphs
})

// ── Default suit and rank masks ──────────────────────────────────────────────
type Point = [number, number]
function bezier(out: Point[], a: Point, b: Point, c: Point, d: Point) {
  for (let j = 0; j <= 16; j++) {
    const t = j / 16, q = 1 - t
    out.push([q * q * q * a[0] + 3 * q * q * t * b[0] + 3 * q * t * t * c[0] + t * t * t * d[0], q * q * q * a[1] + 3 * q * q * t * b[1] + 3 * q * t * t * c[1] + t * t * t * d[1]])
  }
}
const circle = (cx: number, cy: number, r: number): Point[] => Array.from({ length: 32 }, (_, i) => [cx + r * Math.cos(i / 32 * 2 * Math.PI), cy + r * Math.sin(i / 32 * 2 * Math.PI)])

/** The reference suit silhouettes, in [-1, 1] with +y up. A suit is the union of its polygons. */
export function cardstormSuitShapes(suit: CardstormSuit): Point[][] {
  if (suit === 'D') return [[[0, 1], [-.69, 0], [0, -1], [.69, 0]]]
  if (suit === 'S') {
    const p: Point[] = []
    bezier(p, [0, 1], [-.22, .69], [-.89, .27], [-.89, -.08]); bezier(p, [-.89, -.08], [-.89, -.53], [-.50, -.62], [-.27, -.43]); bezier(p, [-.27, -.43], [-.20, -.38], [-.17, -.32], [-.13, -.29])
    p.push([-.17, -.60], [-.30, -.89], [.30, -.89], [.17, -.60], [.13, -.29])
    bezier(p, [.13, -.29], [.17, -.32], [.20, -.38], [.27, -.43]); bezier(p, [.27, -.43], [.5, -.62], [.89, -.53], [.89, -.08]); bezier(p, [.89, -.08], [.89, .27], [.22, .69], [0, 1])
    return [p]
  }
  if (suit === 'H') return [Array.from({ length: 72 }, (_, i): Point => {
    const t = 2 * Math.PI * i / 72
    return [16 * Math.sin(t) ** 3 / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17]
  })]
  return [circle(0, .43, .49), circle(-.43, -.13, .46), circle(.43, -.13, .46), [[-.13, .1], [-.32, -.86], [.32, -.86], [.13, .1]]]
}

const SEGMENTS: Readonly<Record<string, [Point, Point]>> = {
  a: [[-1, 1], [1, 1]], b: [[1, 1], [1, 0]], c: [[1, 0], [1, -1]], d: [[-1, -1], [1, -1]], e: [[-1, 0], [-1, -1]], f: [[-1, 1], [-1, 0]], g: [[-1, 0], [1, 0]],
}
const DIGITS: Readonly<Record<string, string>> = { 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd' }
const rankStrokes = (rank: Rank): [Point, Point][] => rank === 'A'
  ? [[[-.43, -1], [0, 1]], [[0, 1], [.43, -1]], [[-.236, -.12], [.236, -.12]]]
  : [...DIGITS[rank]!].map(key => { const [a, b] = SEGMENTS[key]!; return [[a[0] * .52, a[1]], [b[0] * .52, b[1]]] })

export const CS_ATLAS_COLUMNS = 4
export const CS_ATLAS_CELL = 128
/** A cell covers [-CS_CELL_SPAN, CS_CELL_SPAN] of the authored shape, which leaves a margin against bleeding. */
export const CS_CELL_SPAN = 1.16

function segmentDistance(px: number, py: number, a: Point, b: Point) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t)
}
/** Signed distance to one polygon, negative inside. */
function polygonDistance(px: number, py: number, polygon: Point[]) {
  let inside = false, best = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!, b = polygon[j]!
    if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside
    best = Math.min(best, segmentDistance(px, py, a, b))
  }
  return inside ? -best : best
}

let atlas: Uint8Array | null = null
/** RGBA atlas, coverage in every channel. Row 0 is the top of each cell, the same way the engine uploads user images. Built once. */
export function cardstormGlyphAtlas(): Uint8Array {
  if (atlas) return atlas
  const side = CS_ATLAS_COLUMNS * CS_ATLAS_CELL, data = new Uint8Array(side * side * 4)
  const texel = 2 * CS_CELL_SPAN / CS_ATLAS_CELL
  const cells: ((x: number, y: number) => number)[] = [
    ...CS_SUITS.map(suit => { const shapes = cardstormSuitShapes(suit); return (x: number, y: number) => Math.min(...shapes.map(polygon => polygonDistance(x, y, polygon))) }),
    ...CS_RANKS.map(rank => { const strokes = rankStrokes(rank); return (x: number, y: number) => Math.min(...strokes.map(([a, b]) => segmentDistance(x, y, a, b))) - .12 }),
  ]
  cells.forEach((distance, cell) => {
    const ox = (cell % CS_ATLAS_COLUMNS) * CS_ATLAS_CELL, oy = Math.floor(cell / CS_ATLAS_COLUMNS) * CS_ATLAS_CELL
    for (let row = 0; row < CS_ATLAS_CELL; row++) for (let column = 0; column < CS_ATLAS_CELL; column++) {
      const x = (column + .5) * texel - CS_CELL_SPAN, y = CS_CELL_SPAN - (row + .5) * texel
      const coverage = Math.round(Math.max(0, Math.min(1, .5 - distance(x, y) / texel)) * 255)
      data.fill(coverage, ((oy + row) * side + ox + column) * 4, ((oy + row) * side + ox + column) * 4 + 4)
    }
  })
  return atlas = data
}

// ── Palette ──────────────────────────────────────────────────────────────────
const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const CARDSTORM_PALETTE = {
  background: hex('060a1a'), face: hex('05070a'), cyan: hex('26efff'), violet: hex('aa54ff'), pink: hex('ff48a6'),
  mint: hex('65ffcc'), amber: hex('ffbe4d'), blue: hex('427dff'), highlight: hex('ffec70'),
}
export type CardstormPalette = { -readonly [Key in keyof typeof CARDSTORM_PALETTE]: Cinema2Color }
/** The six neon edge colors, in the order a card's color index refers to them. */
export const CS_EDGE_KEYS = ['cyan', 'violet', 'pink', 'mint', 'amber', 'blue'] as const
