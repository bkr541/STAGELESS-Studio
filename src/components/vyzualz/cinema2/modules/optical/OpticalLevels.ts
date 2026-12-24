/**
 * Four platform designs that are not louvers or petals. Each has its own tessellation,
 * opening motion, LED fixtures and raised surface design. Everything is authored in
 * platform coordinates, so a leaf's motion carries its plate, relief and LEDs together.
 */
import { OPTICAL_GATES, opticalApproachOpening, type OpticalGateDefinition, type OpticalPoint } from './OpticalGates'

export type OpticalLevelStyle = 'blade-iris' | 'hex-cascade' | 'vault-rings' | 'interlock-jaws'

export interface OpticalLevelLeaf {
  /** Index into the level's shapes, then where that shape sits on the platform. */
  shape: number; x: number; y: number; angle: number
  /** 0 releases first, 1 last. */
  order: number
  /** Leaf number around or across the platform, and its concentric ring. */
  lane: number; ring: number
}
export interface OpticalLevelFixture {
  leaf: number; kind: 'bar' | 'dot'
  x: number; y: number; angle: number; length: number; width: number
  /** 0..1 along its own run of LEDs, and which of the two runs it belongs to. */
  along: number; row: 0 | 1
}
export interface OpticalLevelRelief {
  leaf: number; kind: 'block' | 'hex' | 'stud'
  x: number; y: number; angle: number; sx: number; sy: number; depth: number
}
/** Rotation about a pivot, then translation. */
export interface OpticalLevelPose { px: number; py: number; x: number; y: number; z: number; rx: number; ry: number; rz: number }
export interface OpticalLevel {
  style: OpticalLevelStyle
  /** Each is visible from its first vertex, counter-clockwise. */
  shapes: OpticalPoint[][]
  leaves: OpticalLevelLeaf[]
  fixtures: OpticalLevelFixture[]
  reliefs: OpticalLevelRelief[]
  pose(leaf: OpticalLevelLeaf, open: number): OpticalLevelPose
}

const TAU = Math.PI * 2
const polar = (radius: number, angle: number): [number, number] => [Math.cos(angle) * radius, Math.sin(angle) * radius]
const still = (): OpticalLevelPose => ({ px: 0, py: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 })
/** A bar running between two points, shortened so neighbouring segments stay separate. */
function bar(leaf: number, from: OpticalPoint, to: OpticalPoint, width: number, along: number, row: 0 | 1, fill = .8): OpticalLevelFixture {
  const dx = to[0] - from[0], dy = to[1] - from[1]
  return { leaf, kind: 'bar', x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, angle: Math.atan2(dy, dx), length: Math.hypot(dx, dy) * fill, width, along, row }
}
function block(leaf: number, from: OpticalPoint, to: OpticalPoint, width: number, depth: number): OpticalLevelRelief {
  const dx = to[0] - from[0], dy = to[1] - from[1]
  return { leaf, kind: 'block', x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, angle: Math.atan2(dy, dx), sx: Math.hypot(dx, dy), sy: width, depth }
}

/** Nine swept blades that swivel on the rim like a camera iris. LEDs run in curved ribbons. */
function bladeIris(): OpticalLevel {
  const BLADES = 9, R = 19, SECTOR = TAU / BLADES
  const leaves: OpticalLevelLeaf[] = [], fixtures: OpticalLevelFixture[] = [], reliefs: OpticalLevelRelief[] = []
  for (let i = 0; i < BLADES; i++) {
    const a = i * SECTOR
    leaves.push({ shape: 0, x: 0, y: 0, angle: a, order: i / (BLADES - 1) * .35, lane: i, ring: 0 })
    const curve = (k: number) => polar(1.6 + k, a + SECTOR * (.5 + (k / 9.8 - .5) * .45))
    for (let k = 0; k < 10; k++) fixtures.push(bar(i, curve(k * .98), curve((k + 1) * .98), .2, k / 9, 0))
    // Second run beside the leading edge of the blade.
    const edge = (radius: number, inset: number): OpticalPoint => { const [x, y] = polar(radius, a); return [x - Math.sin(a) * inset, y + Math.cos(a) * inset] }
    for (let k = 0; k < 8; k++) fixtures.push(bar(i, edge(3 + k * 1.07, .55), edge(4.07 + k * 1.07, .55), .13, k / 7, 1, .62))
    reliefs.push(block(i, edge(2.4, 1.15), edge(12, 1.15), .34, .34))
    reliefs.push(block(i, polar(8.6, a + SECTOR * .3), polar(8.6, a + SECTOR * .92), .5, .22))
    const [x, y] = polar(12.1, a + SECTOR * .5)
    reliefs.push({ leaf: i, kind: 'stud', x, y, angle: 0, sx: .55, sy: .55, depth: .45 })
  }
  return {
    style: 'blade-iris', shapes: [[[0, 0], [R, 0], polar(R, SECTOR)]], leaves, fixtures, reliefs,
    pose(leaf, open) {
      const [px, py] = polar(R, leaf.angle)
      return { ...still(), px, py, z: open * leaf.lane * .07, rz: -open * 1.15 }
    },
  }
}

/** Honeycomb cells that tumble away in a ripple from the centre. LEDs form hex halos and pucks. */
function hexCascade(): OpticalLevel {
  const H = 3.1, RINGS = 3
  const leaves: OpticalLevelLeaf[] = [], fixtures: OpticalLevelFixture[] = [], reliefs: OpticalLevelRelief[] = []
  for (let q = -RINGS; q <= RINGS; q++) for (let r = -RINGS; r <= RINGS; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
    if (ring > RINGS) continue
    const x = H * 1.5 * q, y = H * Math.sqrt(3) * (r + q / 2), i = leaves.length
    leaves.push({ shape: 0, x, y, angle: 0, order: ring / RINGS, lane: i, ring })
    const corner = (k: number): OpticalPoint => { const [cx, cy] = polar(H * .66, k * TAU / 6); return [x + cx, y + cy] }
    for (let k = 0; k < 6; k++) fixtures.push(bar(i, corner(k), corner(k + 1), .18, k / 5, 0, .74))
    fixtures.push({ leaf: i, kind: 'dot', x, y, angle: 0, length: .9, width: .9, along: ring / RINGS, row: 1 })
    reliefs.push({ leaf: i, kind: 'hex', x, y, angle: 0, sx: H * .9, sy: H * .9, depth: .3 })
  }
  return {
    style: 'hex-cascade', shapes: [Array.from({ length: 6 }, (_, k) => polar(H, k * TAU / 6))], leaves, fixtures, reliefs,
    pose(leaf, open) {
      const length = Math.hypot(leaf.x, leaf.y), ux = length ? leaf.x / length : 0, uy = length ? leaf.y / length : -1
      return { px: leaf.x, py: leaf.y, x: ux * open * 13, y: uy * open * 13, z: open * (.9 - leaf.ring * .45), rx: -uy * open * 1.35, ry: ux * open * 1.35, rz: 0 }
    },
  }
}

/** Three counter-spinning rings of a vault door. LEDs are round bulbs in concentric circles. */
function vaultRings(): OpticalLevel {
  const SECTORS = 12, SECTOR = TAU / SECTORS, BOUNDS = [0, 4, 8, 18]
  const shapes: OpticalPoint[][] = [
    [[0, 0], [BOUNDS[1]!, 0], polar(BOUNDS[1]!, SECTOR)],
    ...[1, 2].map((ring): OpticalPoint[] => [[BOUNDS[ring]!, 0], [BOUNDS[ring + 1]!, 0], polar(BOUNDS[ring + 1]!, SECTOR), polar(BOUNDS[ring]!, SECTOR)]),
  ]
  /** [radius, bulbs per sector] for each ring of leaves. */
  const circles: readonly (readonly (readonly [number, number])[])[] = [[[2.6, 2]], [[5.1, 3], [6.6, 3]], [[9.4, 4], [11.1, 5]]]
  const leaves: OpticalLevelLeaf[] = [], fixtures: OpticalLevelFixture[] = [], reliefs: OpticalLevelRelief[] = []
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < SECTORS; i++) {
    const a = i * SECTOR, leaf = leaves.length
    leaves.push({ shape: ring, x: 0, y: 0, angle: a, order: ring / 2 * .85 + i / SECTORS * .15, lane: i, ring })
    circles[ring]!.forEach(([radius, count], row) => {
      for (let k = 0; k < count; k++) {
        const [x, y] = polar(radius, a + SECTOR * (k + .5) / count)
        fixtures.push({ leaf, kind: 'dot', x, y, angle: 0, length: .46, width: .46, along: (i + (k + .5) / count) / SECTORS, row: row as 0 | 1 })
      }
    })
    const rim = [3.55, 7.6, 12.3][ring]!
    reliefs.push(block(leaf, polar(rim, a + SECTOR * .06), polar(rim, a + SECTOR * .94), [.3, .42, .6][ring]!, .34))
    if (ring) {
      const [x, y] = polar([0, 4.55, 8.55][ring]!, a + SECTOR * .08)
      reliefs.push({ leaf, kind: 'stud', x, y, angle: 0, sx: .42, sy: .42, depth: .42 })
    }
  }
  return {
    style: 'vault-rings', shapes, leaves, fixtures, reliefs,
    pose(leaf, open) {
      const [x, y] = polar(open * 15, leaf.angle + SECTOR / 2)
      return { ...still(), x, y, z: open * (.9 - leaf.ring * .45), rz: (leaf.ring % 2 ? -1 : 1) * open * .9 }
    },
  }
}

/** Interlocking teeth that part vertically in a travelling wave. LEDs are ladder rungs and chevrons. */
function interlockJaws(): OpticalLevel {
  const COLUMNS = 12, WIDTH = 3, HALF = WIDTH / 2, TOOTH = 2.6, REACH = 18
  const shapes: OpticalPoint[][] = [
    // Even columns: the boundary points up. Odd columns: it points down.
    [[-HALF, REACH], [-HALF, 0], [0, TOOTH], [HALF, 0], [HALF, REACH]],
    [[-HALF, -REACH], [HALF, -REACH], [HALF, 0], [0, TOOTH], [-HALF, 0]],
    [[-HALF, REACH], [-HALF, 0], [0, -TOOTH], [HALF, 0], [HALF, REACH]],
    [[-HALF, -REACH], [HALF, -REACH], [HALF, 0], [0, -TOOTH], [-HALF, 0]],
  ]
  const leaves: OpticalLevelLeaf[] = [], fixtures: OpticalLevelFixture[] = [], reliefs: OpticalLevelRelief[] = []
  for (let column = 0; column < COLUMNS; column++) for (let half = 0; half < 2; half++) {
    const x = (column - (COLUMNS - 1) / 2) * WIDTH, side = half ? -1 : 1, tip = column % 2 ? -TOOTH : TOOTH, leaf = leaves.length
    leaves.push({ shape: column % 2 * 2 + half, x, y: 0, angle: 0, order: column / (COLUMNS - 1), lane: column, ring: half })
    for (let k = 0; k < 8; k++) {
      const y = side * (3.7 + k * 1.05)
      fixtures.push(bar(leaf, [x - 1, y], [x + 1, y], .24, k / 7, 0, .95))
    }
    const chevron = (offset: number, inset: number): [OpticalPoint, OpticalPoint, OpticalPoint] => [[x - inset, side * offset], [x, tip + side * offset], [x + inset, side * offset]]
    const [a, b, c] = chevron(.45, 1.3)
    fixtures.push(bar(leaf, a, b, .16, .25, 1, .9), bar(leaf, b, c, .16, .75, 1, .9))
    const [d, e, f] = chevron(1.05, 1.3)
    reliefs.push(block(leaf, d, e, .28, .3), block(leaf, e, f, .28, .3))
    for (const rail of [-1.3, 1.3]) reliefs.push(block(leaf, [x + rail, side * 3.4], [x + rail, side * 12.2], .16, .24))
  }
  return {
    style: 'interlock-jaws', shapes, leaves, fixtures, reliefs,
    pose(leaf, open) {
      const side = leaf.ring ? -1 : 1
      // Each tooth leans its point away from the camera while it withdraws.
      return { ...still(), px: leaf.x, py: side * 12, y: side * open * 16, z: open * (leaf.lane % 2 ? .5 : -.3), rx: side * open * .45 }
    },
  }
}

export const OPTICAL_LEVELS: readonly OpticalLevel[] = [bladeIris(), hexCascade(), vaultRings(), interlockJaws()]

export type OpticalStage =
  | { kind: 'gate'; index: number; definition: OpticalGateDefinition }
  | { kind: 'level'; index: number; definition: OpticalLevel }
const gate = (index: number): OpticalStage => ({ kind: 'gate', index, definition: OPTICAL_GATES[index]! })
const level = (index: number): OpticalStage => ({ kind: 'level', index, definition: OPTICAL_LEVELS[index]! })
/** Streaming order: a new design follows each of the first four platforms. */
export const OPTICAL_SEQUENCE: readonly OpticalStage[] = [gate(0), level(0), gate(1), level(1), gate(2), level(2), gate(3), level(3), gate(4), gate(5)]

/** Levels start to open farther out than the louvers and petals, so their motion plays in view.
 * Once passed, they close behind the camera exactly as the other platforms do. */
export function opticalLevelApproach(distance: number, spread: number, spacing = Infinity) {
  if (distance < 0) return opticalApproachOpening(distance, spread, spacing)
  const start = Math.min(12.5 * spread, spacing * .92), end = Math.min(3.5 * spread, start * .4)
  const t = Math.max(0, Math.min(1, (start - distance) / Math.max(.1, start - end)))
  return t * t * (3 - 2 * t)
}
/** Staggered release with exact closed and open ends; music can tighten the stagger. */
export function opticalLevelRelease(order: number, approach: number, sync: number, accent: number) {
  const clamp = (n: number) => Math.max(0, Math.min(1, n))
  const delay = (.04 + .34 * clamp(order)) * (1 - .85 * clamp(sync))
  const t = clamp((approach + clamp(accent) * .1 * Math.sin(Math.PI * approach) - delay) / (1 - delay))
  return t * t * (3 - 2 * t)
}
