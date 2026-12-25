import { METRO_BUILT, METRO_FLOOR, type MetroVec } from './MetropolisDomain'

/**
 * A city as plain data: structure boxes, LED strips and the screens and signs, each tagged with the tower it rises with. No Three.js
 * here, so a layout can be tested alone and further cities are further calls to these builders. Positions are city-local.
 */
export interface MetroTower { x: number; z: number; yaw: number; height: number; delay: number; side: -1 | 1; hero: boolean }
export interface MetroBox { centre: MetroVec; size: MetroVec; yaw: number; tower: number; shell: boolean }
export type MetroStripKind = 'line' | 'ledge' | 'dash' | 'crown' | 'frame' | 'ground'
export interface MetroStrip { centre: MetroVec; size: MetroVec; yaw: number; tower: number; kind: MetroStripKind; order: number; panel: number }
/** A screen (`index` 0-3) or a sign (4-6), facing out of its tower's front. */
export interface MetroPanel { index: number; kind: 'media' | 'text'; tower: number; centre: MetroVec; width: number; height: number; yaw: number; vertical: boolean }
export interface MetroCity { name: string; towers: readonly MetroTower[]; boxes: readonly MetroBox[]; strips: readonly MetroStrip[]; panels: readonly MetroPanel[] }

type PanelSpec = { index: number; y: number; width: number; height: number; vertical?: boolean }
interface TowerSpec {
  x: number; z: number; width: number; depth: number
  /** Setbacks from the ground up: [top height, footprint scale]. */
  tiers: readonly (readonly [number, number])[]
  delay: number; panel?: PanelSpec; spire?: number
  /** How tall the crown of blades stands, 1 by default; low towers in front of a screen keep it short. */
  crown?: number
}

/** Where the towers turn their fronts: toward the main camera. */
const FACING_Z = 38
const facing = (x: number, z: number) => Math.atan2(-x, FACING_Z - z)

class Builder {
  readonly towers: MetroTower[] = [{ x: 0, z: 0, yaw: 0, height: 1, delay: 0, side: 1, hero: false }]
  readonly boxes: MetroBox[] = []
  readonly strips: MetroStrip[] = []
  readonly panels: MetroPanel[] = []
  private seed: number
  private order = 0

  constructor(seed: number) { this.seed = seed }

  random() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647 }

  /** A point given in a tower's own frame (x across its front, z out of it). */
  place(tower: number, x: number, y: number, z: number): MetroVec {
    const t = this.towers[tower]!, cos = Math.cos(t.yaw), sin = Math.sin(t.yaw)
    return [t.x + x * cos + z * sin, y, t.z - x * sin + z * cos]
  }

  box(tower: number, x: number, y: number, z: number, size: MetroVec, shell = false, turn = 0) {
    this.boxes.push({ centre: this.place(tower, x, y, z), size, yaw: this.towers[tower]!.yaw + turn, tower, shell })
  }

  strip(tower: number, x: number, y: number, z: number, size: MetroVec, kind: MetroStripKind, panel = -1, turn = 0) {
    this.strips.push({ centre: this.place(tower, x, y, z), size, yaw: this.towers[tower]!.yaw + turn, tower, kind, order: this.order++, panel })
  }

  /** A vertical LED run cut into storeys, so light can travel up it. */
  run(tower: number, x: number, z: number, from: number, to: number, width = 0.24) {
    for (let y = from; y < to - 0.4; y += METRO_FLOOR) {
      const length = Math.min(METRO_FLOOR, to - y)
      this.strip(tower, x, y + length / 2, z, [width, length - 0.28, 0.1], 'line')
    }
  }

  tower(spec: TowerSpec) {
    const index = this.towers.length, height = spec.tiers[spec.tiers.length - 1]![0]
    this.towers.push({ x: spec.x, z: spec.z, yaw: facing(spec.x, spec.z), height: height + Math.max(8, spec.spire ?? 8), delay: spec.delay, side: spec.x < 0 ? -1 : 1, hero: true })
    const { width, depth } = spec
    // The podium.
    this.box(index, 0, 1.1, 0, [width + 2.2, 2.2, depth + 2.2])
    for (let x = -width / 2 + 0.2; x < width / 2; x += 1.3) this.strip(index, x + 0.4, 1.5, depth / 2 + 1.16, [0.7, 0.13, 0.08], 'dash')
    let base = 2.2
    spec.tiers.forEach(([top, scale], tier) => {
      const w = width * scale, d = depth * scale, tall = top - base, mid = base + tall / 2
      this.box(index, 0, mid, 0, [w, tall, d], true)
      // Ribs: the front and both flanks carry deep vertical fins, heavier at the corners, which run on past the tier.
      const ribs = Math.max(3, Math.round(w / 1.45))
      for (let i = 1; i < ribs; i++) {
        const x = -w / 2 + i * w / ribs
        this.box(index, x, mid, d / 2 + 0.2, [0.17, tall, 0.5])
        if (i % 3 === tier % 3) this.run(index, x, d / 2 + 0.49, base, top, 0.17)
      }
      const flank = Math.max(2, Math.round(d / 1.9))
      for (const side of [-1, 1]) {
        for (let i = 1; i < flank; i++) this.box(index, side * (w / 2 + 0.2), mid, -d / 2 + i * d / flank, [0.5, tall, 0.17])
        this.box(index, side * w / 2, mid + 0.7, d / 2, [0.72, tall + 1.4, 0.72])
        this.run(index, side * (w / 2 + 0.1), d / 2 + 0.41, base, top)
        this.run(index, side * (w / 2 + 0.45), -d / 6, base, top, 0.17)
      }
      // Floor bands, then the heavy cornice that closes the tier.
      for (let y = base + METRO_FLOOR * 2; y < top - 1; y += METRO_FLOOR * 2) this.box(index, 0, y, 0, [w + 0.34, 0.24, d + 0.34])
      this.box(index, 0, top, 0, [w + 1.1, 0.5, d + 1.1])
      this.strip(index, 0, top - 0.34, d / 2 + 0.58, [w * 0.92, 0.2, 0.08], 'ledge')
      for (const side of [-1, 1]) this.strip(index, side * (w / 2 + 0.58), top - 0.34, 0, [0.08, 0.2, d * 0.85], 'ledge')
      // Plant boxes break the flat flanks.
      for (let i = 0; i < 5; i++) {
        const side = this.random() > 0.5 ? 1 : -1, y = base + 1.5 + this.random() * Math.max(0.1, tall - 3), size = 0.7 + this.random() * 1.1
        this.box(index, side * (w / 2 + 0.35), y, (this.random() - 0.5) * d * 0.7, [0.75, size * 1.5, size])
        this.strip(index, side * (w / 2 + 0.75), y, (this.random() - 0.5) * d * 0.5, [0.07, size, 0.07], 'dash')
      }
      base = top
    })
    // A jagged crown of blades, then the mast.
    const scale = spec.tiers[spec.tiers.length - 1]![1], w = width * scale, d = depth * scale
    for (let i = 0; i < 7; i++) {
      const x = (i / 6 - 0.5) * w * 0.9, tall = (1.6 + (1 - Math.abs(i - 3) / 3) * 4 + this.random() * 1.8) * (spec.crown ?? 1), z = (this.random() - 0.3) * d * 0.5
      this.box(index, x, height + tall / 2, z, [0.34, tall, 0.9 + this.random() * 0.9])
      this.strip(index, x, height + tall * 0.62, z + 0.95, [0.13, tall * 0.6, 0.13], 'crown')
    }
    const mast = spec.spire ?? 8
    this.box(index, 0, height + mast / 2, -d * 0.1, [0.3, mast, 0.3])
    this.strip(index, 0, height + mast - 0.5, -d * 0.1, [0.16, 1.1, 0.16], 'crown')
    if (spec.panel) this.panel(index, spec, spec.panel)
  }

  private panel(tower: number, spec: TowerSpec, panel: PanelSpec) {
    // Mounted on the widest tier it crosses (the one at its foot), proud of the fins.
    const bottom = panel.y - panel.height / 2
    const scale = (spec.tiers.find(([top]) => top > bottom) ?? spec.tiers[0]!)[1]
    const z = spec.depth * scale / 2 + 1, { width: w, height: h, y } = panel
    this.box(tower, 0, y, z - 0.25, [w + 0.9, h + 0.9, 0.34])
    for (const side of [-1, 1]) {
      this.strip(tower, side * (w / 2 + 0.16), y, z + 0.04, [0.26, h + 0.58, 0.12], 'frame', panel.index)
      this.strip(tower, 0, y + side * (h / 2 + 0.16), z + 0.04, [w + 0.58, 0.26, 0.12], 'frame', panel.index)
      // Standoff arms behind the corners.
      for (const end of [-1, 1]) this.box(tower, side * w * 0.42, y + end * h * 0.42, z - 0.65, [0.3, 0.3, 0.9])
    }
    this.panels.push({ index: panel.index, kind: panel.index < 4 ? 'media' : 'text', tower, centre: this.place(tower, 0, y, z), width: w, height: h, yaw: this.towers[tower]!.yaw, vertical: panel.vertical === true })
  }

  /** A distant tower: silhouette, a few storey lights and a crown, no facade relief. */
  distant(x: number, z: number, width: number, height: number, delay: number) {
    const index = this.towers.length
    this.towers.push({ x, z, yaw: facing(x, z) * 0.6, height: height + 7, delay, side: x < 0 ? -1 : 1, hero: false })
    const shoulder = height * (0.62 + this.random() * 0.18)
    this.box(index, 0, shoulder / 2, 0, [width, shoulder, width * 0.8], true)
    this.box(index, 0, (shoulder + height) / 2, 0, [width * 0.62, height - shoulder, width * 0.5], true)
    this.box(index, 0, shoulder, 0, [width + 0.6, 0.4, width * 0.8 + 0.6])
    for (const side of [-1, 1]) {
      this.box(index, side * width * 0.42, shoulder / 2 + 1.5, width * 0.4, [0.5, shoulder + 3, 0.5])
      this.run(index, side * width * 0.42, width * 0.4 + 0.3, 1, shoulder, 0.16)
    }
    this.strip(index, 0, shoulder - 0.3, width * 0.4 + 0.34, [width * 0.9, 0.14, 0.08], 'ledge')
    this.box(index, 0, height + 3.5, 0, [0.35, 7, 0.35])
    this.strip(index, 0, height + 6.4, 0, [0.22, 1.2, 0.22], 'crown')
  }

  build(name: string): MetroCity {
    return { name, towers: this.towers, boxes: this.boxes, strips: this.strips, panels: this.panels }
  }
}

/** The first city, laid out after the owner's poster: a big portrait screen upper left, the headline running up beside it, a tall spire. */
export function buildAscension(): MetroCity {
  const city = new Builder(9173)
  city.tower({ x: -20, z: 2, width: 12, depth: 9, tiers: [[23, 1], [35, 0.95], [45, 0.76]], delay: 0.08, panel: { index: 0, y: 26.5, width: 10, height: 15 } })
  city.tower({ x: -6.4, z: -7, width: 9, depth: 8, tiers: [[34, 1], [49, 0.88], [59, 0.62]], delay: 0.02, spire: 11, panel: { index: 4, y: 32.5, width: 7.4, height: 29, vertical: true } })
  city.tower({ x: 8.6, z: -11, width: 8.5, depth: 8, tiers: [[31, 1], [53, 0.82], [66, 0.6], [73, 0.4]], delay: 0, spire: 13, panel: { index: 6, y: 40, width: 4, height: 23, vertical: true } })
  city.tower({ x: 1.4, z: -2, width: 7, depth: 6, tiers: [[22, 1], [30, 0.86], [35, 0.6]], delay: 0.16, panel: { index: 1, y: 17, width: 5.6, height: 8.2 } })
  city.tower({ x: 16.5, z: 2, width: 12, depth: 9, tiers: [[22, 1], [31, 0.84]], delay: 0.12, panel: { index: 2, y: 13.5, width: 9, height: 11.5 } })
  city.tower({ x: -13, z: 11, width: 8.6, depth: 5, tiers: [[13, 1], [14.5, 0.8]], delay: 0.2, spire: 4, crown: 0.3, panel: { index: 3, y: 7.7, width: 6.8, height: 9.2 } })
  city.tower({ x: -2.6, z: 7, width: 10, depth: 3.6, tiers: [[8.6, 1]], delay: 0.24, spire: 3, crown: 0.25, panel: { index: 5, y: 5.6, width: 9.2, height: 3.5 } })
  // Flanking towers carry the city out to the edges of a wide frame.
  city.tower({ x: -33, z: -9, width: 9, depth: 8, tiers: [[30, 1], [44, 0.8], [52, 0.55]], delay: 0.14, spire: 10 })
  city.tower({ x: 31, z: -8, width: 10, depth: 8, tiers: [[36, 1], [50, 0.82], [60, 0.55]], delay: 0.1, spire: 12 })
  // The far city, in three loose ranks.
  for (let rank = 0; rank < 3; rank++) for (let i = 0; i < 7; i++) {
    const x = (i - 3) * (14 + rank * 4) + (city.random() - 0.5) * 8, z = -27 - rank * 17 - city.random() * 7
    city.distant(x, z, 5 + city.random() * 4, 24 + rank * 9 + city.random() * 30, 0.18 + city.random() * 0.3)
  }
  // A lintel to the right and a high bridge behind the centre tower tie the towers together.
  const east = 5 // the right-hand screen's tower
  city.box(east, 10.5, 25, 0, [11, 1.4, 4])
  city.strip(east, 10.5, 24.2, 2.1, [10.4, 0.2, 0.1], 'ledge')
  city.strip(east, 10.5, 25.8, 2.1, [10.4, 0.2, 0.1], 'ledge')
  // Street level: two lit kerbs toward the camera, a ring of bollards round the plaza.
  for (const side of [-1, 1]) for (let z = 10; z < 34; z += 2.6) city.strip(0, side * 4.6, 0.06, z, [0.12, 0.05, 1.7], 'ground')
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20, x = Math.sin(a) * 22.5, z = Math.cos(a) * 22.5
    city.box(0, x, 0.35, z, [0.3, 0.7, 0.3])
    city.strip(0, x, 0.76, z, [0.34, 0.1, 0.34], 'ground')
  }
  return city.build('ASCENSION')
}

/**
 * How high a tower stands at `progress` (0-1) of the city's construction. Each starts after its own delay and climbs a storey at a time,
 * each storey landing quickly and then holding.
 */
export function metroRise(tower: Readonly<MetroTower>, progress: number): number {
  if (progress >= 1) return METRO_BUILT
  const p = Math.max(0, Math.min(1, (progress - tower.delay) / (0.95 - tower.delay)))
  if (p >= 1) return METRO_BUILT
  if (p <= 0) return 0
  // The top of the crown and mast is METRO_FLOOR above the nominal height, so nothing is still missing when the storeys run out.
  const storeys = p * (tower.height + METRO_FLOOR) / METRO_FLOOR, landed = Math.floor(storeys), t = Math.min(1, (storeys - landed) / 0.45)
  return (landed + t * t * (3 - 2 * t)) * METRO_FLOOR
}
