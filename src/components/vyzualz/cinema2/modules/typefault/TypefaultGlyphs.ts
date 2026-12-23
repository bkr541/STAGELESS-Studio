import fonts from '../monument/MonumentFonts.generated.json'
import { TF_CAP } from './TypefaultDomain'

/** Letter outlines in world units, centred across, standing on y = 0, with the 2D measurements the placement needs. */
export type Vec2 = [number, number]
export interface TypefaultGlyph {
  readonly ch: string
  /** Filled parts: an outline and its holes, for extrusion. */
  readonly shapes: readonly { outline: Vec2[]; holes: Vec2[][] }[]
  /** Every contour (outlines and holes), for contact tests. */
  readonly rings: readonly Vec2[][]
  readonly width: number
  readonly height: number
  /** Area centroid: where the weight acts. */
  readonly com: Vec2
}

type Font = { glyphs: Record<string, { advance: number; commands: readonly (readonly (string | number)[])[] }> }
const FONT = (fonts as unknown as Record<string, Font>).stageless!
const CAP_UNITS = Math.max(...FONT.glyphs.H!.commands.flatMap(command => command.length > 2 ? [command[command.length - 1] as number] : []))

function contours(commands: Font['glyphs'][string]['commands']): Vec2[][] {
  const out: Vec2[][] = []
  let ring: Vec2[] = [], x = 0, y = 0
  const close = () => {
    if (ring.length > 1 && Math.hypot(ring[0]![0] - ring[ring.length - 1]![0], ring[0]![1] - ring[ring.length - 1]![1]) < 1e-6) ring.pop()
    if (ring.length > 2) out.push(ring)
    ring = []
  }
  for (const [kind, ...a] of commands as unknown as [string, ...number[]][]) {
    if (kind === 'm') { close(); x = a[0]!; y = a[1]!; ring.push([x, y]) }
    else if (kind === 'l') { x = a[0]!; y = a[1]!; ring.push([x, y]) }
    else if (kind === 'q' || kind === 'c') {
      const cubic = kind === 'c', steps = cubic ? 10 : 8
      const ex = a[cubic ? 4 : 2]!, ey = a[cubic ? 5 : 3]!
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t
        ring.push(cubic
          ? [u * u * u * x + 3 * u * u * t * a[0]! + 3 * u * t * t * a[2]! + t * t * t * ex, u * u * u * y + 3 * u * u * t * a[1]! + 3 * u * t * t * a[3]! + t * t * t * ey]
          : [u * u * x + 2 * u * t * a[0]! + t * t * ex, u * u * y + 2 * u * t * a[1]! + t * t * ey])
      }
      x = ex; y = ey
    } else if (kind === 'z') close()
  }
  close()
  return out
}

export function typefaultPointInRing(point: Vec2, ring: readonly Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i]!, [bx, by] = ring[j]!
    if (ay > point[1] !== by > point[1] && point[0] < (bx - ax) * (point[1] - ay) / (by - ay) + ax) inside = !inside
  }
  return inside
}
const signedArea = (ring: readonly Vec2[]) => ring.reduce((sum, [x, y], i) => { const [nx, ny] = ring[(i + 1) % ring.length]!; return sum + x * ny - nx * y }, 0) / 2

const cache = new Map<string, TypefaultGlyph | null>()
/** The outline of one character, or null when the typeface has nothing to draw for it. */
export function typefaultGlyph(ch: string): TypefaultGlyph | null {
  const cached = cache.get(ch)
  if (cached !== undefined) return cached
  const raw = contours(FONT.glyphs[ch]?.commands ?? [])
  if (!raw.length) { cache.set(ch, null); return null }
  const xs = raw.flatMap(ring => ring.map(p => p[0])), ys = raw.flatMap(ring => ring.map(p => p[1]))
  const scale = TF_CAP / CAP_UNITS, mid = (Math.min(...xs) + Math.max(...xs)) / 2, low = Math.min(...ys)
  const rings = raw.map(ring => ring.map(([x, y]): Vec2 => [(x - mid) * scale, (y - low) * scale]))
  const depth = rings.map((ring, i) => rings.reduce((n, other, j) => n + (i !== j && typefaultPointInRing(ring[0]!, other) ? 1 : 0), 0))
  const shapes = rings.flatMap((ring, i) => depth[i]! % 2 ? [] : [{ outline: ring, holes: rings.filter((hole, j) => depth[j] === depth[i]! + 1 && typefaultPointInRing(hole[0]!, ring)) }])
  let area = 0, mx = 0, my = 0
  rings.forEach((ring, i) => {
    const sign = depth[i]! % 2 ? -1 : 1, orientation = Math.sign(signedArea(ring)) || 1
    ring.forEach(([x, y], k) => {
      const [nx, ny] = ring[(k + 1) % ring.length]!, cross = (x * ny - nx * y) * orientation * sign
      area += cross / 2; mx += (x + nx) * cross / 6; my += (y + ny) * cross / 6
    })
  })
  const glyph: TypefaultGlyph = {
    ch, shapes, rings, width: (Math.max(...xs) - Math.min(...xs)) * scale, height: (Math.max(...ys) - low) * scale,
    com: [mx / area, my / area],
  }
  cache.set(ch, glyph)
  return glyph
}

/** The same character cut larger or smaller. */
export function typefaultSized(glyph: TypefaultGlyph, size: number): TypefaultGlyph {
  const at = ([x, y]: Vec2): Vec2 => [x * size, y * size]
  return {
    ch: glyph.ch, width: glyph.width * size, height: glyph.height * size, com: at(glyph.com), rings: glyph.rings.map(ring => ring.map(at)),
    shapes: glyph.shapes.map(part => ({ outline: part.outline.map(at), holes: part.holes.map(hole => hole.map(at)) })),
  }
}

/** The characters of the typed text that become letters, in order. Spaces and unknown characters are left out. */
export function typefaultLetters(text: string, max: number): TypefaultGlyph[] {
  return Array.from(text.normalize('NFC')).flatMap(ch => { const glyph = ch.trim() ? typefaultGlyph(ch) : null; return glyph ? [glyph] : [] }).slice(0, max)
}

// ── Contact measurements on a (rolled) outline ──────────────────────────────

/** The solid stretches crossed at height y. */
export function typefaultIntervals(rings: readonly Vec2[][], y: number): [number, number][] {
  const xs: number[] = []
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i]!, [bx, by] = ring[(i + 1) % ring.length]!
    if (ay > y !== by > y) xs.push(ax + (bx - ax) * (y - ay) / (by - ay))
  }
  xs.sort((a, b) => a - b)
  const out: [number, number][] = []
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i]!, xs[i + 1]!])
  return out
}
/** Calls back with the ends of every outline segment after clipping it to lo <= coordinate[axis] <= hi. */
function clipped(rings: readonly Vec2[][], axis: 0 | 1, lo: number, hi: number, visit: (point: Vec2) => void) {
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!
    const delta = b[axis] - a[axis]
    let t0 = 0, t1 = 1
    if (Math.abs(delta) < 1e-12) { if (a[axis] < lo || a[axis] > hi) continue }
    else {
      const u = (lo - a[axis]) / delta, v = (hi - a[axis]) / delta
      t0 = Math.max(0, Math.min(u, v)); t1 = Math.min(1, Math.max(u, v))
      if (t0 > t1) continue
    }
    for (const t of [t0, t1]) visit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
}
/** The lowest outline point between two x positions: where a block of that width would touch from below. */
export function typefaultUnderside(rings: readonly Vec2[][], x0: number, x1: number): Vec2 | null {
  let best: Vec2 | null = null
  clipped(rings, 0, x0, x1, point => { if (!best || point[1] < best[1]) best = point })
  return best
}
/** The furthest outline point toward a side (+1 right, -1 left) no higher than h: where a wall on that side would touch. */
export function typefaultFlank(rings: readonly Vec2[][], side: 1 | -1, h: number): Vec2 | null {
  let best: Vec2 | null = null
  clipped(rings, 1, -Infinity, h, point => { if (!best || point[0] * side > best[0] * side) best = point })
  return best
}
