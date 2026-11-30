/**
 * SUBSTATION's physical power network, as pure deterministic data: five connected transformer sectors, the floor distribution channels and the
 * overhead busbars that connect them, and every LED segment placed on that hardware. The scene (SubstationScene) builds geometry from this
 * layout and the choreography (SubstationChoreography) routes light through the same graph, so a pulse can only travel along hardware that
 * physically exists. World frame: floor y = 0, metres-like units, the room spans x -11..11 and z -7.6..4.
 *
 * This graph is preset-owned. It does not use or extend the shared three-scene segment evaluator's fixed six patterns or eight routes.
 */

export type SubstationVec3 = readonly [number, number, number]

export interface SubstationSector {
  readonly index: number
  readonly id: string
  readonly x: number
  readonly z: number
  readonly width: number
  readonly depth: number
  /** Height of the main housing; the upper housing and the insulator terminals sit above it. */
  readonly height: number
  /** Number of horizontal LED rows on the front face, interleaved with cooling-fin banks. */
  readonly rows: number
  /** Segments per LED row. */
  readonly columns: number
  /** Fins per cooling bank between rows. */
  readonly fins: number
  /** Whether the tower has a rear floor intake (the rear distribution channel reaches it). */
  readonly rearIntake: boolean
}

/** Five logical sectors of one symmetric transformer assembly; the central housing is the focal point. */
export const SUBSTATION_SECTORS: readonly SubstationSector[] = Object.freeze([
  { index: 0, id: 'substation-sector-01', x: -7.0, z: -2.5, width: 2.5, depth: 2.2, height: 3.8, rows: 6, columns: 2, fins: 4, rearIntake: true },
  { index: 1, id: 'substation-sector-02', x: -3.0, z: -2.0, width: 2.8, depth: 2.5, height: 4.8, rows: 8, columns: 2, fins: 3, rearIntake: false },
  { index: 2, id: 'substation-sector-03', x: 0, z: -1.8, width: 3.0, depth: 2.6, height: 5.4, rows: 9, columns: 2, fins: 5, rearIntake: true },
  { index: 3, id: 'substation-sector-04', x: 3.0, z: -2.0, width: 2.8, depth: 2.5, height: 4.8, rows: 8, columns: 2, fins: 3, rearIntake: false },
  { index: 4, id: 'substation-sector-05', x: 7.0, z: -2.5, width: 2.5, depth: 2.2, height: 3.8, rows: 6, columns: 2, fins: 4, rearIntake: true },
].map(sector => Object.freeze(sector)))

export const SUBSTATION_ROOM = Object.freeze({ halfWidth: 11.2, backZ: -7.6, frontZ: 11.2, height: 10.2 })
/** Floor channels: the front trunk, the rear channel, and the overhead rails. */
export const SUBSTATION_TRUNK_Z = 0.45
export const SUBSTATION_REAR_Z = -6.1
export const SUBSTATION_BUS_Y = 8.8
export const SUBSTATION_BUS_Z = -6.5
export const SUBSTATION_REAR_BUS_Y = 7.5
export const SUBSTATION_REAR_BUS_Z = -5.9
/** Gaps used by the two cross-depth floor branches (between towers 1-2 and 4-5). */
export const SUBSTATION_CROSS_X = Object.freeze([-5.1, 5.1])

export type SubstationLayer = 'floor' | 'overhead'
export interface SubstationJunction {
  readonly index: number
  readonly id: string
  readonly position: SubstationVec3
  readonly layer: SubstationLayer
  /** The tower this junction feeds, or -1 for a network junction. */
  readonly sector: number
  /** Entry points where energy enters the room (the trunk ends, the rear channel). */
  readonly entry: boolean
}

export type SubstationEdgeKind = 'floor' | 'bus' | 'riser' | 'tower'
export interface SubstationEdge {
  readonly index: number
  readonly id: string
  readonly kind: SubstationEdgeKind
  readonly from: number
  readonly to: number
  /** Polyline from `from` to `to` (including circular circuits). */
  readonly points: readonly SubstationVec3[]
  readonly length: number
  /** The tower an edge belongs to (tower and riser edges, intake branches), else -1. */
  readonly sector: number
}

export type SubstationSegmentKind = 'floor' | 'bus' | 'row' | 'side' | 'junction' | 'vent' | 'wall'
export interface SubstationSegment {
  readonly index: number
  readonly id: string
  readonly kind: SubstationSegmentKind
  /** Owning tower, or -1. */
  readonly sector: number
  /** Edge the segment sits on (floor/bus/row/side), or -1. */
  readonly edge: number
  /** Distance along that edge from its `from` junction, in world units. */
  readonly along: number
  /** Junction the segment belongs to (junction segments), or the nearest junction (vents, wall strips). */
  readonly junction: number
  /** Row index for tower rows (0 = lowest), the side strip's step, else -1. */
  readonly row: number
  /** -1..1 across a tower row (left to right); 0 elsewhere. */
  readonly lateral: number
  /** 0 floor, 1 low, 2 mid, 3 upper, 4 overhead. */
  readonly tier: number
  readonly position: SubstationVec3
  /** Box size (x along the segment's local direction, y, z) and yaw about Y, for the instanced diffuser. */
  readonly size: SubstationVec3
  readonly yaw: number
  readonly roll?: number
  /** 0 = Energy Color, 1 = neutral utility white. */
  readonly white: number
  /** Stable hash in [0, 1) for flicker and seeded variation. */
  readonly seed: number
}

export interface SubstationNetwork {
  readonly sectors: readonly SubstationSector[]
  readonly junctions: readonly SubstationJunction[]
  readonly edges: readonly SubstationEdge[]
  readonly segments: readonly SubstationSegment[]
  /** Junction indices by name. */
  readonly junction: Readonly<Record<string, number>>
  /** Per junction: the incident edges. */
  readonly incident: readonly (readonly number[])[]
  /** All-pairs shortest path lengths through the whole network. */
  readonly distance: readonly Float32Array[]
  /** Per sector: floor intake, overhead terminal, rear intake (or -1), and the tower edge. */
  readonly sectorNodes: readonly Readonly<{ intake: number; terminal: number; overhead: number; rear: number; tower: number }>[]
}

const round = (value: number) => Math.round(value * 1e4) / 1e4
const dist = (a: SubstationVec3, b: SubstationVec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const polylineLength = (points: readonly SubstationVec3[]) => points.slice(1).reduce((sum, p, i) => sum + dist(points[i]!, p), 0)

/** Deterministic hash of a string to [0, 1). */
export function substationHash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 100000) / 100000
}

/** Point at `along` world units into a polyline, with the direction of that leg. */
export function substationPointAt(points: readonly SubstationVec3[], along: number): { position: SubstationVec3; direction: SubstationVec3 } {
  let remaining = Math.max(0, along)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!, leg = dist(a, b)
    if (remaining <= leg || i === points.length - 1) {
      const t = leg > 0 ? Math.min(1, remaining / leg) : 0
      const direction: SubstationVec3 = leg > 0 ? [(b[0] - a[0]) / leg, (b[1] - a[1]) / leg, (b[2] - a[2]) / leg] : [1, 0, 0]
      return { position: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], direction }
    }
    remaining -= leg
  }
  return { position: points[0]!, direction: [1, 0, 0] }
}

/** Front face z of a tower (the face the camera sees). */
export const substationFrontZ = (s: SubstationSector) => s.z + s.depth / 2
/** Height of the LED row `row` on tower `s` (rows interleave with cooling banks from 0.75 up to 88% of the housing). */
export const substationRowY = (s: SubstationSector, row: number) => 0.75 + (s.height * 0.88 - 0.75) * (s.rows <= 1 ? 0 : row / (s.rows - 1))
/** Terminal height: top of the upper housing plus the insulator stack. */
export const substationTerminalY = (s: SubstationSector) => s.height + (s.index === 0 || s.index === 4 ? 3.45 : s.index === 2 ? 2.15 : 1.85)

export const SUBSTATION_FLOOR_CENTER: SubstationVec3 = [0, 0, 4.65]
export const SUBSTATION_RING_CENTER: SubstationVec3 = [0, 8.65, -2.4]
/** Seven visible discharge terminals, five logical routing sectors. */
export function substationTerminals(sectors: readonly SubstationSector[]) {
  return [...sectors.map(s => ({ sector: s.index, x: s.x, z: s.z, base: s.height + 0.25, top: substationTerminalY(s), radius: s.index === 0 || s.index === 4 ? 0.48 : 0.38 })),
    ...[0, 4].map(i => ({ sector: i, x: sectors[i]!.x * 0.73, z: -2.9, base: 3.65, top: 6.45, radius: 0.32 }))].sort((a,b) => a.x-b.x)
}

export function buildSubstationNetwork(sectors: readonly SubstationSector[] = SUBSTATION_SECTORS): SubstationNetwork {
  const junctions: SubstationJunction[] = []
  const junction: Record<string, number> = {}
  const addJunction = (id: string, position: SubstationVec3, layer: SubstationLayer, sector = -1, entry = false) => {
    junction[id] = junctions.length
    junctions.push(Object.freeze({ index: junctions.length, id: `substation-junction-${id}`, position: Object.freeze(position.map(round)) as unknown as SubstationVec3, layer, sector, entry }))
    return junctions.length - 1
  }
  const edges: SubstationEdge[] = []
  const addEdge = (id: string, kind: SubstationEdgeKind, from: number, to: number, via: readonly SubstationVec3[] = [], sector = -1) => {
    const points = [junctions[from]!.position, ...via, junctions[to]!.position]
    edges.push(Object.freeze({ index: edges.length, id, kind, from, to, points: Object.freeze(points), length: round(polylineLength(points)), sector }))
    return edges.length - 1
  }

  // Front floor trunk: entries at both walls, a junction in front of every tower, plus the two cross-depth junctions.
  const trunkXs = [-10.6, ...sectors.map(s => s.x), ...SUBSTATION_CROSS_X, 10.6].sort((a, b) => a - b)
  const trunk: number[] = trunkXs.map(x => {
    const sector = sectors.findIndex(s => s.x === x)
    const entry = Math.abs(x) > 10
    const name = entry ? (x < 0 ? 'trunk-west' : 'trunk-east') : sector >= 0 ? `trunk-${sector + 1}` : `trunk-cross-${x < 0 ? 'west' : 'east'}`
    return addJunction(name, [x, 0, SUBSTATION_TRUNK_Z], 'floor', -1, entry)
  })
  for (let i = 1; i < trunk.length; i++) addEdge(`substation-floor-route-trunk-${i}`, 'floor', trunk[i - 1]!, trunk[i]!)

  // Rear channel behind the back-row towers, entered from the rear wall.
  const rearXs = [...sectors.filter(s => s.rearIntake).map(s => s.x), ...SUBSTATION_CROSS_X].sort((a, b) => a - b)
  const rear: number[] = rearXs.map(x => {
    const sector = sectors.findIndex(s => s.x === x && s.rearIntake)
    return addJunction(sector >= 0 ? `rear-${sector + 1}` : `rear-cross-${x < 0 ? 'west' : 'east'}`, [x, 0, SUBSTATION_REAR_Z], 'floor')
  })
  const rearEntry = addJunction('rear-entry', [-0.5 + 1.6, 0, SUBSTATION_ROOM.backZ + 0.35], 'floor', -1, true)
  for (let i = 1; i < rear.length; i++) addEdge(`substation-floor-route-rear-${i}`, 'floor', rear[i - 1]!, rear[i]!)
  const rearMid = rear[rearXs.indexOf(sectors[2]!.x)]!
  addEdge('substation-floor-route-rear-feed', 'floor', rearEntry, rearMid, [[1.1, 0, SUBSTATION_REAR_Z]])

  // Two branches cross the room's depth through the gaps between towers.
  SUBSTATION_CROSS_X.forEach((x, i) => {
    const side = i === 0 ? 'west' : 'east'
    addEdge(`substation-floor-route-cross-${side}`, 'floor', junction[`trunk-cross-${side}`]!, junction[`rear-cross-${side}`]!, [[x, 0, -1.2 - i * 0.2], [x + (i === 0 ? 0.35 : -0.35), 0, -4.4]])
  })

  // Per tower: a floor intake in front, an angular branch from the trunk, the tower itself (floor intake to top terminal), the riser to
  // the overhead busbar, and a rear intake where the rear channel reaches it.
  const sectorNodes = sectors.map(s => {
    const front = substationFrontZ(s)
    const intake = addJunction(`intake-${s.index + 1}`, [s.x, 0, front + 0.5], 'floor', s.index)
    const trunkNode = junction[`trunk-${s.index + 1}`]!
    const kinkZ = (SUBSTATION_TRUNK_Z + front + 0.5) / 2
    addEdge(`substation-floor-route-branch-${s.index + 1}`, 'floor', trunkNode, intake, [[s.x + (s.index % 2 ? 0.45 : -0.45), 0, kinkZ]], s.index)
    const terminal = addJunction(`terminal-${s.index + 1}`, [s.x, substationTerminalY(s), s.z], 'overhead', s.index)
    const tower = addEdge(`substation-sector-path-${s.index + 1}`, 'tower', intake, terminal, [[s.x, 0.6, front], [s.x, s.height, front], [s.x, s.height + 0.55, s.z]], s.index)
    const overhead = addJunction(`bus-${s.index + 1}`, [s.x, SUBSTATION_BUS_Y, SUBSTATION_BUS_Z], 'overhead', s.index)
    addEdge(`substation-bus-riser-${s.index + 1}`, 'riser', terminal, overhead, [[s.x, SUBSTATION_BUS_Y - 0.55, s.z], [s.x, SUBSTATION_BUS_Y - 0.55, SUBSTATION_BUS_Z]], s.index)
    let rearIntake = -1
    if (s.rearIntake) {
      rearIntake = addJunction(`rear-intake-${s.index + 1}`, [s.x, 0, s.z - s.depth / 2 - 0.45], 'floor', s.index)
      addEdge(`substation-floor-route-rear-branch-${s.index + 1}`, 'floor', junction[`rear-${s.index + 1}`]!, rearIntake, [], s.index)
    }
    return Object.freeze({ intake, terminal, overhead, rear: rearIntake, tower })
  })

  // Overhead: the main busbar runs the width of the room; a lower rear rail links the back-row towers, tied up to the main bar.
  const busWest = addJunction('bus-west', [-10.6, SUBSTATION_BUS_Y, SUBSTATION_BUS_Z], 'overhead', -1, true)
  const busEast = addJunction('bus-east', [10.6, SUBSTATION_BUS_Y, SUBSTATION_BUS_Z], 'overhead', -1, true)
  const busChain = [busWest, ...sectorNodes.map(n => n.overhead), busEast]
  for (let i = 1; i < busChain.length; i++) addEdge(`substation-bus-main-${i}`, 'bus', busChain[i - 1]!, busChain[i]!)
  const rearBus = sectors.filter(s => s.rearIntake).map(s => addJunction(`rear-bus-${s.index + 1}`, [s.x, SUBSTATION_REAR_BUS_Y, SUBSTATION_REAR_BUS_Z], 'overhead', s.index))
  for (let i = 1; i < rearBus.length; i++) addEdge(`substation-bus-rear-${i}`, 'bus', rearBus[i - 1]!, rearBus[i]!)
  sectors.filter(s => s.rearIntake).forEach((s, i) => addEdge(`substation-bus-tie-${s.index + 1}`, 'bus', rearBus[i]!, sectorNodes[s.index]!.overhead, [[s.x, SUBSTATION_BUS_Y - 0.2, SUBSTATION_REAR_BUS_Z]], s.index))

  // Physical concentric circuits share the existing graph and its wave propagation.
  const ring = (id: string, kind: 'floor' | 'bus', center: SubstationVec3, radius: number, feed: number) => {
    const point = (a: number): SubstationVec3 => [center[0] + Math.sin(a) * radius, center[1], center[2] - Math.cos(a) * radius]
    const nodes = Array.from({ length: 8 }, (_, i) => addJunction(`${id}-${i}`, point(i * Math.PI / 4), kind === 'floor' ? 'floor' : 'overhead'))
    for (let i = 0; i < nodes.length; i++) {
      const via = Array.from({ length: 7 }, (_, k) => point((i + (k + 1) / 8) * Math.PI / 4))
      addEdge(`${id}-arc-${i}`, kind, nodes[i]!, nodes[(i + 1) % nodes.length]!, via)
    }
    addEdge(`${id}-feed`, kind, feed, nodes[0]!)
  }
  ring('substation-floor-route-ring-outer', 'floor', SUBSTATION_FLOOR_CENTER, 5.15, junction['trunk-3']!)
  ring('substation-floor-route-ring-inner', 'floor', SUBSTATION_FLOOR_CENTER, 3.65, junction['trunk-3']!)
  ring('substation-bus-ring', 'bus', SUBSTATION_RING_CENTER, 4.7, sectorNodes[2]!.overhead)

  const incident: number[][] = junctions.map(() => [])
  for (const edge of edges) { incident[edge.from]!.push(edge.index); incident[edge.to]!.push(edge.index) }
  const distance = junctions.map((_, source) => shortestPaths(junctions.length, edges, incident, source))

  const segments = placeSegments(sectors, junctions, edges, sectorNodes)
  return Object.freeze({
    sectors, junctions: Object.freeze(junctions), edges: Object.freeze(edges), segments,
    junction: Object.freeze(junction), incident: Object.freeze(incident.map(list => Object.freeze(list))), distance: Object.freeze(distance), sectorNodes: Object.freeze(sectorNodes),
  })
}

/** Dijkstra over the junction graph, optionally restricted to an edge mask. */
export function shortestPaths(count: number, edges: readonly SubstationEdge[], incident: readonly (readonly number[])[], source: number, allowed?: Uint8Array): Float32Array {
  const d = new Float32Array(count).fill(Infinity)
  const done = new Uint8Array(count)
  d[source] = 0
  for (let step = 0; step < count; step++) {
    let u = -1
    for (let i = 0; i < count; i++) if (!done[i] && d[i]! < Infinity && (u < 0 || d[i]! < d[u]!)) u = i
    if (u < 0) break
    done[u] = 1
    for (const e of incident[u]!) {
      if (allowed && !allowed[e]) continue
      const edge = edges[e]!, v = edge.from === u ? edge.to : edge.from
      const next = d[u]! + edge.length
      if (next < d[v]!) d[v] = next
    }
  }
  return d
}

/** Edge indices of the shortest path from `a` to `b` (empty if unreachable). */
export function substationPath(network: SubstationNetwork, a: number, b: number, allowed?: Uint8Array): number[] {
  const d = allowed ? shortestPaths(network.junctions.length, network.edges, network.incident, b, allowed) : network.distance[b]!
  if (!Number.isFinite(d[a]!)) return []
  const path: number[] = []
  let u = a
  for (let guard = 0; u !== b && guard < network.edges.length; guard++) {
    let best = -1, bestCost = Infinity
    for (const e of network.incident[u]!) {
      if (allowed && !allowed[e]) continue
      const edge = network.edges[e]!, v = edge.from === u ? edge.to : edge.from
      const cost = edge.length + d[v]!
      if (cost < bestCost - 1e-6) { bestCost = cost; best = e }
    }
    if (best < 0) return []
    path.push(best)
    const edge = network.edges[best]!
    u = edge.from === u ? edge.to : edge.from
  }
  return path
}

function placeSegments(
  sectors: readonly SubstationSector[], junctions: readonly SubstationJunction[], edges: readonly SubstationEdge[],
  sectorNodes: readonly Readonly<{ intake: number; terminal: number; overhead: number; rear: number; tower: number }>[],
): readonly SubstationSegment[] {
  const out: SubstationSegment[] = []
  const push = (s: Omit<SubstationSegment, 'index' | 'seed'>) => {
    out.push(Object.freeze({ ...s, index: out.length, seed: substationHash(s.id), position: Object.freeze(s.position.map(round)) as unknown as SubstationVec3, size: Object.freeze([...s.size]) as unknown as SubstationVec3 }))
  }
  const yawOf = (d: SubstationVec3) => Math.atan2(-d[2], d[0])
  // The tower edge runs intake -> foot of the front face (this first leg) -> up the face -> back over the top to the terminal.
  const footLeg = Math.hypot(0.6, 0.5)

  // Floor channel windows and busbar windows along every floor/bus/riser edge.
  for (const edge of edges) {
    if (edge.kind === 'tower') continue
    const floor = edge.kind === 'floor'
    const ring = edge.id.includes("-ring-") && edge.id.includes("-arc-")
    const spacing = ring ? 0.78 : floor ? 0.56 : 0.62
    const count = Math.max(1, Math.floor((edge.length - 0.5) / spacing))
    for (let k = 0; k < count; k++) {
      const along = 0.25 + (k + 0.5) * ((edge.length - 0.5) / count)
      const { position, direction } = substationPointAt(edge.points, along)
      const vertical = Math.abs(direction[1]) > 0.7
      push({
        id: `${edge.id}-led-${k + 1}`, kind: floor ? 'floor' : 'bus', sector: edge.sector, edge: edge.index, along, junction: -1, row: -1, lateral: 0,
        tier: floor ? 0 : 4,
        position: floor ? [position[0], 0.018, position[2]] : vertical ? [position[0] + 0.13, position[1], position[2]] : [position[0], position[1] - 0.13, position[2]],
        size: ring ? (floor ? [0.65, 0.045, edge.id.includes("inner") ? 0.13 : 0.30] : [0.62, 0.085, 0.35]) : floor ? [0.36, 0.03, 0.12] : vertical ? [0.08, 0.34, 0.08] : [0.4, 0.07, 0.1],
        yaw: vertical ? 0 : yawOf(direction), white: ring && (edge.id.includes("inner") || (edge.kind === "bus" && k % 4 === 0)) ? 1 : 0,
      })
    }
  }

  // Tower rows and the vertical side strips at the front corners, all on the tower edge.
  for (const s of sectors) {
    const tower = edges[sectorNodes[s.index]!.tower]!
    const front = substationFrontZ(s) + 0.035
    const usable = s.width * 0.74
    for (let row = 0; row < s.rows; row++) {
      const y = substationRowY(s, row)
      for (let c = 0; c < s.columns; c++) {
        const lateral = s.columns <= 1 ? 0 : (c / (s.columns - 1)) * 2 - 1
        push({
          id: `substation-sector-led-${s.index + 1}-r${row + 1}-c${c + 1}`, kind: 'row', sector: s.index, edge: tower.index,
          along: footLeg + (y - 0.6), junction: -1, row, lateral,
          tier: y < 2.2 ? 1 : y < 4.4 ? 2 : 3,
          position: [s.x + lateral * (s.index === 2 ? 0.29 : usable * 0.28), y, front + 0.12],
          size: s.index === 2 ? [0.20, (s.height * 0.88 - 0.75) / (s.rows - 1) - 0.025, 0.10] : [0.56, 0.14, 0.10],
          yaw: 0, roll: s.index === 2 ? 0 : (s.index < 2 ? Math.PI / 4 : -Math.PI / 4), white: 0,
        })
      }
    }
    const steps = Math.max(4, Math.round(s.height / 0.52))
    for (const side of [-1, 1]) for (let k = 0; k < steps; k++) {
      const y = 0.55 + (k + 0.5) * ((s.height - 0.75) / steps)
      push({
        id: `substation-sector-led-${s.index + 1}-side-${side < 0 ? 'l' : 'r'}-${k + 1}`, kind: 'side', sector: s.index, edge: tower.index,
        along: footLeg + (y - 0.6), junction: -1, row: k, lateral: side, tier: y < 2.2 ? 1 : y < 4.4 ? 2 : 3,
        position: [s.x + side * (s.width / 2 - 0.52), y, substationFrontZ(s) + 0.16], size: [0.115, (s.height - 0.75) / steps - 0.07, 0.05], yaw: 0, white: 0,
      })
    }
  }

  // A square of four bars on every floor junction plate; a collar on every overhead junction.
  for (const j of junctions) {
    const overhead = j.layer === 'overhead'
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, r = overhead ? 0.2 : 0.3
      push({
        id: `${j.id}-led-${k + 1}`, kind: 'junction', sector: j.sector, edge: -1, along: 0, junction: j.index, row: -1, lateral: 0, tier: overhead ? 4 : 0,
        position: overhead ? [j.position[0] + Math.cos(a) * r, j.position[1] - 0.02, j.position[2] + Math.sin(a) * r] : [j.position[0] + Math.cos(a) * r, 0.02, j.position[2] + Math.sin(a) * r],
        size: overhead ? [0.2, 0.05, 0.05] : [0.24, 0.035, 0.07], yaw: a + Math.PI / 2, white: 0,
      })
    }
  }

  // Segmented base banks, collars and cylindrical transfer-conduit windows.
  sectors.forEach(s => {
    for (let k = 0; k < 5; k++) push({ id: `${s.id}-base-${k}`, kind: 'vent', sector: s.index, edge: -1, along: 0, junction: sectorNodes[s.index]!.intake, row: k, lateral: 0, tier: 1,
      position: [s.x + (k - 2) * 0.32, 0.38, substationFrontZ(s) + 0.81], size: [0.26, 0.19, 0.08], yaw: 0, white: 0 })
  })
  substationTerminals(sectors).forEach((t, i) => {
    for (const y of [t.base + 0.13, t.top - 0.18]) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, r = t.radius * 0.89
      push({ id: `substation-coil-${i}-${y}-${k}`, kind: 'junction', sector: t.sector, edge: -1, along: 0, junction: sectorNodes[t.sector]!.terminal, row: k, lateral: 0, tier: 3,
        position: [t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r], size: [r * 0.39, 0.105, 0.09], yaw: -a - Math.PI / 2, white: 0 })
    }
  })
  for (const side of [-1, 1]) for (let k = 0; k < 9; k++) push({ id: `substation-conduit-${side}-${k}`, kind: 'vent', sector: side < 0 ? 0 : 4, edge: -1, along: 0, junction: sectorNodes[side < 0 ? 0 : 4]!.intake, row: k, lateral: 0, tier: 2,
    position: [side * (4.65 + k * 0.63), 2.02, -0.55], size: [0.57, 0.18, 0.09], yaw: 0, white: 0 })

  // Neutral utility strips on the back wall: service lighting, not energy.
  SUBSTATION_WALL_STRIPS.forEach((x, w) => {
    const nearest = nearestJunction(junctions, [x, 0, SUBSTATION_REAR_Z], 'floor')
    for (let k = 0; k < 6; k++) push({
      id: `substation-wall-strip-${w + 1}-${k + 1}`, kind: 'wall', sector: -1, edge: -1, along: 0, junction: nearest, row: k, lateral: 0, tier: 3,
      position: [x, 1.2 + k * 1.2, SUBSTATION_ROOM.backZ + 0.09], size: [0.09, 1.0, 0.05], yaw: 0, white: 1,
    })
  })
  return Object.freeze(out)
}

function nearestJunction(junctions: readonly SubstationJunction[], p: SubstationVec3, layer: SubstationLayer) {
  let best = 0, bestD = Infinity
  for (const j of junctions) if (j.layer === layer) { const d = dist(j.position, p); if (d < bestD) { bestD = d; best = j.index } }
  return best
}

/** Shorter auxiliary cooling cabinets in the rear and side spaces. */
export const SUBSTATION_COOLING = Object.freeze([
  { x: -9.9, z: -6.2, width: 1.4, depth: 1.0, height: 2.0 },
  { x: -2.4, z: -6.4, width: 1.8, depth: 0.9, height: 2.4 },
  { x: 3.6, z: -6.3, width: 1.5, depth: 1.0, height: 2.1 },
  { x: 10.0, z: -5.4, width: 1.2, depth: 1.1, height: 1.8 },
].map(unit => Object.freeze(unit)))

/** X positions of the back wall's vertical utility strips. */
export const SUBSTATION_WALL_STRIPS = Object.freeze([-10.4, -6, -2, 2, 6, 10.4])

let cached: SubstationNetwork | null = null
/** The shared, immutable network (built once). */
export function substationNetwork(): SubstationNetwork {
  cached ??= buildSubstationNetwork()
  return cached
}
