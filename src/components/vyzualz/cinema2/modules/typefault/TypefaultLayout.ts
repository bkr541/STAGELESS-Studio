import { TF_DEPTH, TF_FOV, TF_MAX_LETTERS, TYPEFAULT_VIEWS, typefaultHash, type TypefaultView } from './TypefaultDomain'
import { typefaultFlank, typefaultIntervals, typefaultLetters, typefaultPointInRing, typefaultSized, typefaultUnderside, type TypefaultGlyph, type Vec2 } from './TypefaultGlyphs'

/**
 * Where every letter rests and what holds it there. Each letter is solved from its own outline so that, for any typed word, it touches the
 * floor, touches its support, and has its weight carried: leaning back onto a block, column, boulder or drum; leaning sideways into a wall; or
 * perched with a block under whatever would otherwise topple (a P or an F on one stem).
 *
 * A letter's frame: x across, y up, z toward the viewer. It is rolled in its own plane, then pitched back about the floor line of its back face,
 * then stood on `base`, then turned by `yaw` and moved to (x, z).
 */
export type TypefaultLean = 'slab' | 'column' | 'sphere' | 'drum' | 'wall' | 'step'
export type Vec3 = [number, number, number]

export interface TypefaultSupport {
  kind: 'box' | 'column' | 'sphere' | 'drum'
  role: 'back' | 'chock' | 'plinth' | 'wall'
  /** Centre in the letter's frame. */
  x: number; y: number; z: number
  /** Box size; a column uses h; a drum (lying along x) uses w for its length. */
  w: number; h: number; d: number
  r: number
}
export interface TypefaultAssembly {
  glyph: TypefaultGlyph
  lean: TypefaultLean
  /** The outline after rolling, standing on y = 0. */
  rings: Vec2[][]
  com: Vec2
  roll: number
  shiftY: number
  pitch: number
  base: number
  x: number
  z: number
  yaw: number
  supports: TypefaultSupport[]
  /** Where the letter meets the floor (or plinth) and its supports, in its frame. */
  contacts: Vec3[]
}
export interface TypefaultLayout {
  view: TypefaultView
  letters: TypefaultAssembly[]
  /** Uniform size of the finished arrangement, so any word length fits the frame. Contacts survive it unchanged. */
  scale: number
}

const DEG = Math.PI / 180
const HALF = TF_DEPTH / 2

export function typefaultRolled(rings: readonly Vec2[][], roll: number): { rings: Vec2[][]; shiftY: number } {
  const c = Math.cos(roll), s = Math.sin(roll)
  const turned = rings.map(ring => ring.map(([x, y]): Vec2 => [x * c - y * s, x * s + y * c]))
  const low = Math.min(...turned.flatMap(ring => ring.map(p => p[1])))
  for (const ring of turned) for (const p of ring) p[1] -= low
  return { rings: turned, shiftY: -low }
}
/** A point of the rolled outline at depth z, after pitching and standing on the base. */
export function typefaultPoint(a: Pick<TypefaultAssembly, 'pitch' | 'base'>, x: number, y: number, z: number): Vec3 {
  const c = Math.cos(a.pitch), s = Math.sin(a.pitch), back = z + HALF
  return [x, a.base + y * c + back * s, -y * s + back * c - HALF]
}
/** The assembly frame to the arrangement's frame. */
export function typefaultPlace(a: Pick<TypefaultAssembly, 'x' | 'z' | 'yaw'>, [x, y, z]: Vec3): Vec3 {
  const c = Math.cos(a.yaw), s = Math.sin(a.yaw)
  return [a.x + x * c + z * s, y, a.z - x * s + z * c]
}

/** True when a point is deeper than `slack` inside a support. */
export function typefaultInsideSupport(support: TypefaultSupport, [x, y, z]: Vec3, slack: number): boolean {
  const dx = x - support.x, dy = y - support.y, dz = z - support.z
  if (support.kind === 'box') return Math.abs(dx) < support.w / 2 - slack && Math.abs(dy) < support.h / 2 - slack && Math.abs(dz) < support.d / 2 - slack
  if (support.kind === 'column') return Math.abs(dy) < support.h / 2 - slack && Math.hypot(dx, dz) < support.r - slack
  if (support.kind === 'drum') return Math.abs(dx) < support.w / 2 - slack && Math.hypot(dy, dz) < support.r - slack
  return Math.hypot(dx, dy, dz) < support.r - slack
}
/** True when a point of the arrangement is inside another letter's solid. */
export function typefaultInsideLetter(a: TypefaultAssembly, [px, py, pz]: Vec3, slack: number): boolean {
  const c = Math.cos(a.yaw), s = Math.sin(a.yaw), dx = px - a.x, dz = pz - a.z
  const x = dx * c - dz * s, z = dx * s + dz * c
  const up = py - a.base, back = z + HALF, cp = Math.cos(a.pitch), sp = Math.sin(a.pitch)
  const y = up * cp - back * sp, depth = up * sp + back * cp
  if (depth <= slack || depth >= TF_DEPTH - slack) return false
  return a.rings.reduce((inside, ring) => typefaultPointInRing([x, y], ring) ? !inside : inside, false)
}

interface Recipe {
  lean: TypefaultLean
  /** Degrees: back pitch for leans, sideways roll for wall and step. */
  angle: number
  side: 1 | -1
  yaw: number
  /** 0 to 1: how high up the letter the support reaches. */
  reach: number
  /** Height of the stone ledge the letter stands on; 0 is the floor. */
  ledge: number
}

const box = (role: TypefaultSupport['role'], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): TypefaultSupport =>
  ({ kind: 'box', role, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, w: x1 - x0, h: y1 - y0, d: z1 - z0, r: 0 })
const widest = (intervals: [number, number][]) => intervals.reduce<[number, number] | null>((best, next) => !best || next[1] - next[0] > best[1] - best[0] ? next : best, null)

/** Floor contacts of a rolled outline, as a span across. */
function footing(rings: readonly Vec2[][]): [number, number] {
  const xs = rings.flatMap(ring => ring.filter(p => p[1] < 0.06).map(p => p[0]))
  return [Math.min(...xs), Math.max(...xs)]
}
/** A block under one side of the letter, its top exactly at the lowest point above it. */
function chock(a: TypefaultAssembly, side: 1 | -1): void {
  const edge = side > 0 ? Math.max(...a.rings.flatMap(r => r.map(p => p[0]))) : Math.min(...a.rings.flatMap(r => r.map(p => p[0])))
  const half = 0.5
  const reach = Math.max(0.45, Math.abs(edge - a.com[0]) * 0.65)
  const x = a.com[0] + side * reach
  const touch = typefaultUnderside(a.rings, x - half, x + half) ?? typefaultUnderside(a.rings, edge - half, edge + half)
  if (!touch || touch[1] < 0.06) return
  const [cx, cy, cz] = typefaultPoint(a, touch[0], touch[1], -HALF)
  const center = typefaultUnderside(a.rings, x - half, x + half) ? x : edge
  a.supports.push(box('chock', center - half, center + half, 0, cy, cz - 0.35, cz + TF_DEPTH + 0.15))
  a.contacts.push([cx, cy, cz])
}

/** Solves one letter. Falls back to a plain back lean if the asked-for rest cannot hold this shape. */
export function typefaultRest(glyph: TypefaultGlyph, recipe: Recipe): TypefaultAssembly {
  const wallLike = recipe.lean === 'wall', stepLike = recipe.lean === 'step'
  let roll = 0, pitch = 0
  if (wallLike) {
    // Tip toward the wall until the weight is past the foot it stands on, so it can only rest on the wall.
    let found: number | null = null
    for (let angle = recipe.angle; angle <= WALL_MAX_ROLL && found === null; angle += 4) {
      const turned = typefaultRolled(glyph.rings, -recipe.side * angle * DEG)
      const c = Math.cos(-recipe.side * angle * DEG), s = Math.sin(-recipe.side * angle * DEG)
      const com = glyph.com[0] * c - glyph.com[1] * s
      const [a, b] = footing(turned.rings)
      if ((com - (recipe.side > 0 ? b : a)) * recipe.side > 0.3) found = -recipe.side * angle * DEG
    }
    if (found === null) return typefaultRest(glyph, { ...recipe, lean: 'slab', angle: 24 })
    roll = found
  } else if (stepLike) roll = recipe.side * recipe.angle * DEG
  // Far enough back that the weight is behind the foot, so a short letter really does rest on its support.
  else pitch = Math.max(recipe.angle * DEG, Math.atan(HALF * 1.15 / glyph.com[1]))

  const turned = typefaultRolled(glyph.rings, roll)
  const c = Math.cos(roll), s = Math.sin(roll)
  const com: Vec2 = [glyph.com[0] * c - glyph.com[1] * s, glyph.com[0] * s + glyph.com[1] * c + turned.shiftY]
  const base = recipe.ledge
  const a: TypefaultAssembly = {
    glyph, lean: recipe.lean, rings: turned.rings, com, roll, shiftY: turned.shiftY, pitch, base,
    x: 0, z: 0, yaw: recipe.yaw * DEG, supports: [], contacts: [],
  }
  const top = Math.max(...a.rings.flatMap(r => r.map(p => p[1])))
  const [left, right] = footing(a.rings)
  for (const x of [left, right]) a.contacts.push([x, base, -HALF])

  // Wide enough to stand on; any chocks rise from inside it.
  if (base > 0) a.supports.push(box('plinth', Math.min(left - 0.45, com[0] - 1.1), Math.max(right + 0.45, com[0] + 1.1), 0, base, -HALF - 0.5, HALF + 0.4))

  if (wallLike) {
    const h = top * (0.45 + 0.25 * recipe.reach)
    const touch = typefaultFlank(a.rings, recipe.side, h)!
    const face = touch[0], thick = 0.7
    a.supports.push(box('wall', recipe.side > 0 ? face : face - thick, recipe.side > 0 ? face + thick : face, 0, base + h, -1, 1))
    a.contacts.push([face, base + touch[1], 0])
    return a
  }

  // Whatever the weight hangs past gets a block under it.
  const margin = Math.min(0.25, (right - left) / 4)
  const needsRight = com[0] > right - margin, needsLeft = com[0] < left + margin
  if (needsRight || (stepLike && recipe.side > 0)) chock(a, 1)
  if (needsLeft || (stepLike && recipe.side < 0)) chock(a, -1)
  if (stepLike) return a

  // Back support. The letter's back face is the plane z = -depth/2 - (height above base) * tan(pitch).
  const tan = Math.tan(pitch), cos = Math.cos(pitch), sin = Math.sin(pitch)
  if (recipe.lean === 'slab' || recipe.lean === 'column') {
    let h = top * cos * (0.45 + 0.35 * recipe.reach)
    let span = typefaultIntervals(a.rings, h / cos)
    for (let tries = 0; !span.length && tries < 12; tries++) { h *= 0.93; span = typefaultIntervals(a.rings, h / cos) }
    const z = -HALF - h * tan
    if (recipe.lean === 'column') {
      const piece = widest(span)!, x = (piece[0] + piece[1]) / 2, r = 0.75
      a.supports.push({ kind: 'column', role: 'back', x, y: (base + h) / 2, z: z - r, w: 2 * r, h: base + h, d: 2 * r, r })
      a.contacts.push([x, base + h, z])
    } else {
      const x0 = span[0]![0] - 0.25, x1 = span[span.length - 1]![1] + 0.25
      a.supports.push(box('back', x0, x1, 0, base + h, z - 1.3, z))
      const piece = widest(span)!
      a.contacts.push([(piece[0] + piece[1]) / 2, base + h, z])
    }
    return a
  }
  // A boulder or a lying drum resting on the floor: the radius sets how high it meets the letter.
  const share = recipe.lean === 'sphere' ? 0.38 + 0.18 * recipe.reach : 0.24 + 0.14 * recipe.reach
  let r = top * cos * share / (1 + sin)
  let span = typefaultIntervals(a.rings, r * (1 + sin) / cos)
  for (let tries = 0; !span.length && tries < 12; tries++) { r *= 0.93; span = typefaultIntervals(a.rings, r * (1 + sin) / cos) }
  const piece = widest(span)!, x = (piece[0] + piece[1]) / 2, height = r * (1 + sin), z = -HALF - r * (1 + sin) / cos
  if (recipe.lean === 'sphere') a.supports.push({ kind: 'sphere', role: 'back', x, y: r, z, w: 2 * r, h: 2 * r, d: 2 * r, r })
  else {
    const x0 = span[0]![0] - 0.2, x1 = span[span.length - 1]![1] + 0.2
    a.supports.push({ kind: 'drum', role: 'back', x: (x0 + x1) / 2, y: r, z, w: x1 - x0, h: 2 * r, d: 2 * r, r })
  }
  a.contacts.push([x, height, z + r * cos])
  return a
}

/** The corners of everything in an assembly, in the arrangement's frame. */
function corners(a: TypefaultAssembly): Vec3[] {
  const out: Vec3[] = []
  for (const ring of a.rings) for (const [x, y] of ring) for (const z of [-HALF, HALF]) out.push(typefaultPlace(a, typefaultPoint(a, x, y, z)))
  for (const s of a.supports) for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) out.push(typefaultPlace(a, [s.x + dx * s.w, s.y + dy * s.h, s.z + dz * s.d]))
  return out
}
export function typefaultBounds(a: TypefaultAssembly): { min: Vec3; max: Vec3 } {
  const points = corners(a)
  const pick = (f: (...values: number[]) => number) => [0, 1, 2].map(i => f(...points.map(p => p[i]!))) as Vec3
  return { min: pick(Math.min), max: pick(Math.max) }
}

/** One camera view's own staging of a word: what holds each row, how letters turn, how high the back row stands and how the line bends. */
interface Formation {
  front: readonly TypefaultLean[]
  rear: readonly TypefaultLean[]
  yaws: readonly number[]
  pitches: readonly number[]
  arc: number
  skew: number
  /** Height of the back row's ledges, and how far the two rows are slid apart. */
  ledge: number
  shift: number
  seed: number
}
const FORMATIONS: Readonly<Record<TypefaultView, Formation>> = {
  rupture: { front: ['step', 'slab', 'wall', 'drum'], rear: ['slab', 'column', 'step'], yaws: [18, -14, 8, -22, 12], pitches: [24, 30, 18, 34], arc: 0, skew: -0.1, ledge: 3.6, shift: -1.6, seed: 3 },
  impact: { front: ['slab', 'sphere', 'step', 'wall'], rear: ['column', 'slab', 'wall'], yaws: [-22, 12, -8, 24, -14], pitches: [20, 28, 36, 24], arc: 0.012, skew: 0, ledge: 3.7, shift: 1.8, seed: 11 },
  aftershock: { front: ['drum', 'slab', 'sphere'], rear: ['column', 'step', 'slab'], yaws: [10, -26, 16, -6, 22], pitches: [34, 26, 40, 30], arc: 0, skew: 0.14, ledge: 1.8, shift: 1.2, seed: 23 },
  faultline: { front: ['slab', 'column', 'step', 'sphere'], rear: ['slab', 'slab', 'column'], yaws: [-9, 7, -4, 12], pitches: [20, 24, 18, 28], arc: -0.009, skew: 0, ledge: 3.6, shift: 0, seed: 31 },
  undercut: { front: ['wall', 'step', 'slab'], rear: ['slab', 'column'], yaws: [28, -30, 14, -18], pitches: [18, 26, 22], arc: 0, skew: -0.16, ledge: 3.9, shift: -2.2, seed: 43 },
  overlook: { front: ['drum', 'sphere', 'slab', 'step'], rear: ['slab', 'column', 'wall'], yaws: [-30, 24, -12, 34], pitches: [38, 30, 44, 34], arc: 0.018, skew: 0.06, ledge: 1.4, shift: 2.4, seed: 57 },
}

/** The frame the finished arrangement should fit, in world units at the view's distance. */
const FIT_WIDTH = 20.8
const FIT_HEIGHT = 11.3
/** How much of the half frame, across, the arrangement may fill. */
const FIT_ACROSS = 0.9
const GAP = 0.14
/** Degrees. A letter tipped further into a wall reads as another letter, so it leans on a slab instead. */
const WALL_MAX_ROLL = 52
const MAX_SCALE = 1.3
const DEAL_TRIES = 5
/** Cuts a letter comes in. The back row draws from the first three, the front row from the last three. */
const SIZES = [0.86, 0.95, 1.04, 1.14]

/**
 * How many leading letters form the back row. One or two letters stand in a single row; three or more are stacked, split at the typed word
 * break nearest the middle, else near half (`pick`, 0 to 1, moves the split about; without it the split is exactly half).
 */
export function typefaultRowSplit(text: string, count: number, pick?: number): number {
  if (count < 3) return 0
  const breaks: number[] = []
  let letters = 0
  for (const ch of text.normalize('NFC').trim()) {
    if (!ch.trim()) breaks.push(letters)
    else if (typefaultLetters(ch, 1).length) letters++
  }
  const usable = breaks.filter(at => at >= count * 0.3 && at <= count * 0.7)
  if (usable.length) return usable.reduce((best, at) => Math.abs(at - count / 2) < Math.abs(best - count / 2) ? at : best)
  if (pick === undefined) return Math.floor(count / 2)
  const low = Math.max(1, Math.floor(count * 0.35)), high = Math.min(count - 1, Math.ceil(count * 0.65))
  return low + Math.min(high - low, Math.floor(pick * (high - low + 1)))
}

/**
 * `arrangement` 0 is the view's authored staging; any other number deals a new one, still solved by the same resting rules. A deal that
 * sprawls would shrink the letters to fit the frame, so a few are tried and the one with the largest letters stands.
 */
export function typefaultLayout(view: TypefaultView, text: string, lean = 1, arrangement = 0): TypefaultLayout {
  let best = typefaultStaging(view, text, lean, arrangement)
  for (let tries = 1; arrangement > 0 && tries < DEAL_TRIES && best.scale < MAX_SCALE - 0.05; tries++) {
    const next = typefaultStaging(view, text, lean, arrangement + tries * 131.7)
    if (next.scale > best.scale) best = next
  }
  return best
}

function typefaultStaging(view: TypefaultView, text: string, lean: number, arrangement: number): TypefaultLayout {
  const formation = FORMATIONS[view]
  const dealt = arrangement > 0
  const draw = (i: number, salt: number) => typefaultHash(i, formation.seed + salt + arrangement * 0.731)
  const glyphs = typefaultLetters(text, TF_MAX_LETTERS)
  const split = typefaultRowSplit(text, glyphs.length, dealt ? draw(glyphs.length, 20) : undefined)
  const rank = glyphs.map((_, i) => i < split ? 1 : 0)
  // A boulder takes room beside its neighbours, so long words lean on narrower things.
  const long = dealt && glyphs.length > 7
  const letters = glyphs.map((plain, i) => {
    const rear = rank[i] === 1, list = rear ? formation.rear : formation.front
    let kind = list[dealt ? Math.floor(draw(i, 3) * list.length) : (rear ? i : i - split) % list.length]!
    // Resting on a wall tips a letter far enough to read as another one, so a typed word steps it onto a block instead.
    if (dealt && kind === 'wall') kind = 'step'
    if (long && kind === 'sphere') kind = 'column'
    const glyph = typefaultSized(plain, SIZES[(rear ? 0 : 1) + Math.floor(draw(i, 4) * 3)]!)
    const jitter = draw(i, 0)
    const angle = kind === 'wall' ? 40 + 8 * jitter : kind === 'step' ? 9 + 8 * jitter
      : formation.pitches[dealt ? Math.floor(draw(i, 6) * formation.pitches.length) : i % formation.pitches.length]!
    // The back row stands high on ledges; a dealt stack also lifts the odd front letter onto a low block.
    const ledge = rear ? formation.ledge * (dealt ? 0.75 + 0.5 * draw(i, 2) : 0.88 + 0.24 * draw(i, 2))
      : dealt && split && draw(i, 8) < 0.45 ? 0.4 + 0.6 * draw(i, 9) : 0
    // A boulder or a drum rests on the floor, so a letter raised on a block leans on a slab instead.
    if (ledge > 0 && (kind === 'sphere' || kind === 'drum')) kind = 'slab'
    return typefaultRest(glyph, {
      lean: kind, side: (dealt ? draw(i, 7) < 0.5 : !((i + formation.seed) % 2)) ? -1 : 1,
      yaw: (dealt ? (draw(i, 5) - 0.5) * 30 : formation.yaws[i % formation.yaws.length]!) * (long ? 0.55 : 1),
      angle: kind === 'wall' ? angle : kind === 'drum' ? Math.max(30, angle * lean) : Math.max(15, Math.min(48, angle * lean)),
      reach: draw(i, 1), ledge,
    })
  })
  const shift = dealt ? (draw(0, 10) - 0.5) * 6 : formation.shift
  const skew = formation.skew + (dealt ? (draw(0, 11) - 0.5) * 0.1 : 0)
  if (!letters.length) return { view, letters, scale: 1 }

  // Across: each row in reading order, side by side and centred, the rows slid apart a little.
  const local = letters.map(typefaultBounds)
  for (const row of [0, 1]) {
    let edge = 0
    const members = letters.map((a, i) => ({ a, b: local[i]! })).filter((_, i) => rank[i] === row)
    let last = 0
    for (const [n, { a, b }] of members.entries()) {
      // A dealt row is unevenly spaced.
      a.x = edge - b.min[0]; last = a.x + b.max[0]; edge = last + GAP + (dealt ? 0.6 * draw(n, 13 + row) : 0)
    }
    for (const { a } of members) a.x -= last / 2 + (row ? -shift / 2 : shift / 2)
  }
  // Depth: the back row stands wholly behind the front one; then the line bends.
  const frontBack = Math.min(0, ...local.filter((_, i) => !rank[i]).map(b => b.min[2]))
  const rearFront = Math.max(0, ...local.filter((_, i) => rank[i]).map(b => b.max[2]))
  const step = split ? rearFront - frontBack + GAP : 0
  letters.forEach((a, i) => { a.z = formation.arc * a.x * a.x + skew * a.x - rank[i]! * step + (dealt ? (draw(i, 12) - 0.5) * 1.6 : 0) })
  // The bend can bring two letters together again, along a row or between rows: move them apart until nothing overlaps.
  let placed = letters.map(typefaultBounds)
  const overlap = (i: number, j: number) => placed[i]!.min[0] < placed[j]!.max[0] && placed[i]!.max[0] > placed[j]!.min[0]
    && placed[i]!.min[2] < placed[j]!.max[2] && placed[i]!.max[2] > placed[j]!.min[2]
  for (let tries = 0; tries < 40; tries++) {
    placed = letters.map(typefaultBounds)
    if (!placed.some((_, i) => rank[i] === 1 && placed.some((__, j) => rank[j] === 0 && overlap(i, j)))) break
    letters.forEach((a, i) => { if (rank[i]) a.z -= 0.3 })
  }
  placed = letters.map(typefaultBounds)
  const centre = (Math.min(...placed.map(b => b.min[0])) + Math.max(...placed.map(b => b.max[0]))) / 2
  const depth = (Math.min(...placed.map(b => b.min[2])) + Math.max(...placed.map(b => b.max[2]))) / 2
  for (const a of letters) { a.x -= centre; a.z -= depth }
  const width = Math.max(...placed.map(b => b.max[0])) - Math.min(...placed.map(b => b.min[0]))
  const height = Math.max(...placed.map(b => b.max[1]))
  // Whatever stands nearer the camera looks wider, so a deep stack is held to the frame edge by edge.
  const { distance, elevation, targetY } = TYPEFAULT_VIEWS[view]
  const e = elevation * DEG, across = FIT_ACROSS * Math.tan(TF_FOV / 2 * DEG) * 16 / 9
  const near = Math.min(...letters.map(typefaultBounds).map(b => across * (distance + targetY * Math.sin(e))
    / (Math.max(-b.min[0], b.max[0]) + across * (Math.max(0, b.max[2]) * Math.cos(e) + b.max[1] * Math.sin(e)))))
  return { view, letters, scale: Math.min(MAX_SCALE, FIT_WIDTH / width, FIT_HEIGHT / height, near) }
}
