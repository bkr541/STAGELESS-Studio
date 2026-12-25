import type { ThunderGodBuilder } from '../thunderGod/ThunderGodBuilder'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  AFTERSTREET_WINDOWS, AS_COLUMNS, AS_COLUMN_SPACING, AS_FACADE_X, AS_FIRST_COLUMN_Z, AS_FIRST_FLOOR_Y, AS_FLOODS, AS_FLOOD_X, AS_FLOOD_Y, AS_FLOOD_Z,
  AS_FLOORS, AS_FLOOR_HEIGHT, AS_LAMP, AS_WALL, AS_WINDOW_INSET,
} from './AfterstreetDomain'
import type { AfterstreetMaterials } from './AfterstreetMaterials'

/**
 * The standing structure of the alley: the two facades with their recessed windows and ironwork, the dressing of the end wall, the
 * pavement, the lamp posts and what has been left at the sides. Everything here is merged by material and never moves.
 */

/** Height of the facades' roofline, and their run along the alley. */
export const AS_ROOF = AS_FIRST_FLOOR_Y + (AS_FLOORS - 0.45) * AS_FLOOR_HEIGHT
export const AS_FACADE_Z = [AS_FIRST_COLUMN_Z + AS_COLUMN_SPACING / 2, AS_FIRST_COLUMN_Z - (AS_COLUMNS - 0.5) * AS_COLUMN_SPACING] as const

/** Which window columns carry a fire escape, per side. */
const ESCAPES: Readonly<Record<-1 | 1, readonly [number, number]>> = { [-1]: [11, 12], [1]: [10, 11] }

const seeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const columnZ = (column: number) => AS_FIRST_COLUMN_Z - column * AS_COLUMN_SPACING

function facades(near: ThunderGodBuilder, m: AfterstreetMaterials) {
  const [zStart, zEnd] = AS_FACADE_Z, length = zStart - zEnd, middle = (zStart + zEnd) / 2
  for (const side of [-1, 1] as const) {
    const face = side * AS_FACADE_X, brick = side < 0 ? m.brickLeft : m.brickRight
    // Depth behind the face is toward +side.
    const deep = (d: number) => face + side * d
    near.box(m.inner, 0.1, AS_ROOF, length, [deep(AS_WINDOW_INSET + 0.14), AS_ROOF / 2, middle], 0)
    // Piers between the window columns.
    for (let column = 0; column <= AS_COLUMNS; column++) near.box(brick, 0.3, AS_ROOF, AS_COLUMN_SPACING - 1, [deep(0.15), AS_ROOF / 2, zStart - column * AS_COLUMN_SPACING], 0.015)
    // Corrugated cladding at street level, then a band of brick between floors and above the last.
    near.box(m.cladding, 0.28, 0.95, length, [deep(0.165), 0.475, middle], 0)
    for (let floor = 1; floor < AS_FLOORS; floor++) near.box(brick, 0.28, AS_FLOOR_HEIGHT - 1, length, [deep(0.158), AS_FIRST_FLOOR_Y + (floor - 0.5) * AS_FLOOR_HEIGHT, middle], 0)
    const lastHead = AS_FIRST_FLOOR_Y + (AS_FLOORS - 1) * AS_FLOOR_HEIGHT + 0.5
    near.box(brick, 0.28, AS_ROOF - lastHead, length, [deep(0.158), (AS_ROOF + lastHead) / 2, middle], 0)
    near.box(m.concrete, 0.62, 0.3, length, [deep(0.08), AS_ROOF + 0.15, middle], 0.07)
    near.box(m.concrete, 0.4, 0.12, length, [deep(0.14), AS_ROOF - 0.12, middle], 0.02)
    // Stone ledge strips under each floor; the neon runs along them.
    for (let floor = 0; floor < AS_FLOORS; floor++) near.box(m.concrete, 0.3, 0.09, length, [deep(-0.02), AS_FIRST_FLOOR_Y + floor * AS_FLOOR_HEIGHT - 0.66, middle], 0.02)
    near.rod(m.pipe, [deep(-0.16), 0.2, zEnd + 2.9], [deep(-0.16), AS_ROOF + 0.2, zEnd + 2.9], 0.055)
    near.rod(m.pipe, [deep(-0.14), 0.2, columnZ(2) - AS_COLUMN_SPACING / 2], [deep(-0.14), AS_ROOF + 0.2, columnZ(2) - AS_COLUMN_SPACING / 2], 0.045)
  }
  for (const w of AFTERSTREET_WINDOWS) {
    const [x, y, z] = w.position, frame = x + w.side * (AS_WINDOW_INSET - 0.05)
    for (const dy of [-0.48, 0.48]) near.box(m.iron, 0.09, 0.07, 1, [frame, y + dy, z], 0)
    for (const dz of [-0.47, 0.47]) near.box(m.iron, 0.09, 0.96, 0.06, [frame, y, z + dz], 0)
    near.box(m.iron, 0.05, 0.92, 0.035, [frame, y, z], 0)
    near.box(m.iron, 0.05, 0.035, 0.9, [frame, y + 0.14, z], 0)
    near.box(m.stone, 0.36, 0.08, 1.14, [x + w.side * 0.09, y - 0.54, z], 0.015)
    near.box(m.stone, 0.34, 0.11, 1.08, [x + w.side * 0.14, y + 0.555, z], 0.015)
  }
}

function fireEscapes(near: ThunderGodBuilder, m: AfterstreetMaterials) {
  for (const side of [-1, 1] as const) {
    const [from, to] = ESCAPES[side], z0 = columnZ(from) + 0.62, z1 = columnZ(to) - 0.62
    const face = side * AS_FACADE_X, outer = face - side * 0.7, middle = (face + outer) / 2
    const deck = (floor: number) => AS_FIRST_FLOOR_Y + floor * AS_FLOOR_HEIGHT - 0.62
    for (let floor = 1; floor < AS_FLOORS; floor++) {
      const y = deck(floor)
      for (let k = 0; k < 5; k++) near.box(m.iron, 0.09, 0.025, z0 - z1, [face - side * (0.08 + k * 0.145), y, (z0 + z1) / 2], 0)
      near.box(m.iron, 0.04, 0.1, z0 - z1, [outer, y - 0.03, (z0 + z1) / 2], 0)
      for (const dy of [0.45, 0.9]) near.rod(m.iron, [outer, y + dy, z0], [outer, y + dy, z1], dy > 0.5 ? 0.025 : 0.014, 5)
      for (let z = z0; z >= z1 - 0.01; z -= (z0 - z1) / 7) near.rod(m.iron, [outer, y, z], [outer, y + 0.9, z], 0.013, 4)
      for (const z of [z0, z1]) {
        near.rod(m.iron, [face, y + 0.9, z], [outer, y + 0.9, z], 0.025, 5)
        near.rod(m.iron, [face, y - 0.55, z], [outer, y - 0.04, z], 0.022, 5)
      }
      if (floor === AS_FLOORS - 1) continue
      // The stair to the next deck, turning back on itself floor by floor.
      const up = floor % 2 ? [z0 - 0.3, z1 + 0.6] as const : [z1 + 0.3, z0 - 0.6] as const
      for (const dx of [-0.2, 0.14]) near.rod(m.iron, [middle + side * dx, y, up[0]], [middle + side * dx, deck(floor + 1), up[1]], 0.022, 5)
      for (let k = 1; k < 8; k++) near.box(m.iron, 0.36, 0.022, 0.12, [middle - side * 0.03, y + (deck(floor + 1) - y) * k / 8, up[0] + (up[1] - up[0]) * k / 8], 0)
    }
    // The drop ladder under the first deck.
    for (const dz of [-0.19, 0.19]) near.rod(m.iron, [outer, 1.5, z1 + 0.35 + dz], [outer, deck(1), z1 + 0.35 + dz], 0.018, 5)
    for (let y = 1.62; y < deck(1); y += 0.24) near.rod(m.iron, [outer, y, z1 + 0.16], [outer, y, z1 + 0.54], 0.012, 4)
  }
}

function airUnitsAndCables(library: Cinema2ThreeLibrary, near: ThunderGodBuilder, m: AfterstreetMaterials) {
  const random = seeded(61), T = library.THREE
  for (const w of AFTERSTREET_WINDOWS) {
    const [from, to] = ESCAPES[w.side]
    if (w.floor === 0 || (w.column >= from && w.column <= to) || random() > 0.13) continue
    const x = w.side * (AS_FACADE_X - 0.13), y = w.position[1] - 0.75, z = w.position[2] + (random() - 0.5) * 0.2
    near.box(m.unit, 0.3, 0.34, 0.58, [x, y, z], 0.03)
    for (let k = 0; k < 5; k++) near.box(m.iron, 0.012, 0.022, 0.4, [x - w.side * 0.158, y - 0.11 + k * 0.055, z - 0.05], 0)
    near.rod(m.cable, [x, y - 0.17, z + 0.2], [w.side * AS_FACADE_X, y - 0.55, z + 0.2], 0.012, 4)
  }
  // Cables strung across the alley, sagging.
  const spans: readonly (readonly [number, number, number, number])[] = [[10.6, 7.6, 7.1, 0.55], [7.9, 6.9, 8.1, 0.4], [4.4, 8.3, 7.4, 0.7], [2.2, 6.9, 7.9, 0.35], [13.4, 8.2, 8.4, 0.5]]
  for (const [z, left, right, sag] of spans) {
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12
      return new T.Vector3(-AS_FACADE_X + t * AS_FACADE_X * 2, left + (right - left) * t - Math.sin(t * Math.PI) * sag, z + Math.sin(t * Math.PI) * 0.15)
    })
    near.add(m.cable, new T.TubeGeometry(new T.CatmullRomCurve3(points), 36, 0.012, 4))
  }
}

function endWall(near: ThunderGodBuilder, m: AfterstreetMaterials) {
  const wide = AS_WALL.halfWidth * 2, front = AS_WALL.z
  near.box(m.brickLeft, wide, AS_WALL.height, 0.4, [0, AS_WALL.height / 2, front - 0.23], 0)
  near.box(m.stone, wide, 0.24, 0.62, [0, AS_WALL.height + 0.1, front - 0.12], 0.05)
  near.box(m.concrete, wide, 0.34, 0.34, [0, 0.17, front + 0.1], 0.05)
  for (const side of [-1, 1]) {
    const x = side * (AS_WALL.halfWidth - 0.45)
    near.rod(m.pipe, [x, 0.3, front + 0.16], [x, AS_WALL.height, front + 0.16], 0.075)
    for (const y of [1.2, 3.2, 5.2]) near.box(m.steel, 0.22, 0.07, 0.2, [x, y, front + 0.12], 0.015)
  }
  // Gooseneck floodlights: an arm out of the coping and a hood over each lens.
  for (let i = 0; i < AS_FLOODS; i++) {
    const x = AS_FLOOD_X[i]!
    near.rod(m.iron, [x, AS_FLOOD_Y + 0.3, front], [x, AS_FLOOD_Y + 0.45, front + 0.55], 0.04)
    near.rod(m.iron, [x, AS_FLOOD_Y + 0.45, front + 0.55], [x, AS_FLOOD_Y + 0.14, AS_FLOOD_Z], 0.04)
    near.box(m.iron, 0.52, 0.14, 0.36, [x, AS_FLOOD_Y + 0.08, AS_FLOOD_Z], 0.05)
  }
  // Torn posters pasted over one another at the ends of the wall.
  const torn = seeded(92)
  const posters = [[-6.15, 2.0, 0.6, 0.85, m.paper], [-6.3, 1.65, 0.52, 0.72, m.faded], [-6.2, 4.3, 0.56, 0.8, m.teal], [6.15, 2.05, 0.62, 0.88, m.teal], [6.32, 1.7, 0.5, 0.7, m.paper], [6.18, 4.4, 0.56, 0.78, m.faded]] as const
  posters.forEach(([x, y, width, height, paper], i) => {
    const z = front + 0.012 + i * 0.004, strips = 5
    // Each poster is strips of uneven length, so its foot and head are ragged.
    for (let k = 0; k < strips; k++) {
      const short = torn() * 0.16, high = torn() * 0.06
      near.box(paper, width / strips + 0.004, height - short - high, 0.006, [x - width / 2 + (k + 0.5) * width / strips, y + (short - high) / 2, z], 0)
    }
    for (let line = 0; line < 3; line++) near.box(m.ink, width * (line ? 0.7 : 0.8), line ? 0.045 : 0.2, 0.004, [x, y + height * 0.24 - line * 0.17, z + 0.005], 0)
  })
}

function pavement(library: Cinema2ThreeLibrary, near: ThunderGodBuilder, m: AfterstreetMaterials) {
  const T = library.THREE
  for (const side of [-1, 1]) {
    for (let j = 0; j < 18; j++) {
      const z = 25 - j * 2
      near.box(m.concrete, 1.1, 0.2, 1.97, [side * 6.5, 0.08, z], 0.02)
      near.box(m.stone, 0.18, 0.22, 1.97, [side * 5.86, 0.08, z], 0.03)
    }
  }
  near.cylinder(m.iron, 0.46, 0.012, [1.3, 0.006, 5.6], 28)
  near.add(m.steel, new T.TorusGeometry(0.46, 0.028, 6, 36).rotateX(Math.PI / 2), [1.3, 0.008, 5.6])
}

function lampPosts(library: Cinema2ThreeLibrary, near: ThunderGodBuilder, m: AfterstreetMaterials) {
  const T = library.THREE, { postX, headX, headY, z } = AS_LAMP
  for (const side of [-1, 1]) {
    const bend = new T.CatmullRomCurve3([[postX, 0, z], [postX, headY - 1.2, z], [postX - 0.12, headY - 0.2, z], [postX - 0.45, headY + 0.22, z], [headX, headY + 0.16, z]]
      .map(([x, y, pz]) => new T.Vector3(side * x!, y!, pz!)))
    near.add(m.steel, new T.TubeGeometry(bend, 40, 0.07, 10))
    near.cylinder(m.steel, 0.13, 0.7, [side * postX, 0.35, z], 12)
    near.cylinder(m.steel, 0.2, 0.08, [side * postX, 0.04, z], 12)
    near.add(m.iron, new T.CylinderGeometry(0.11, 0.34, 0.22, 18), [side * headX, headY + 0.06, z])
  }
}

/** A full sack: flat underneath, drawn in to its knot and creased all over. */
function bagGeometry(T: Cinema2ThreeLibrary['THREE'], r: number, seed: number) {
  const geometry = new T.SphereGeometry(r, 18, 12), position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / r, y = position.getY(i) / r, z = position.getZ(i) / r
    const crease = 1 + 0.14 * Math.sin(x * 5.1 + z * 3.7 + seed) + 0.1 * Math.sin(y * 7.3 - x * 4.2 + seed * 2) + 0.07 * Math.sin(z * 11 + y * 6 + seed)
    const neck = y > 0.3 ? 1 - (y - 0.3) * 0.75 : 1
    position.setXYZ(i, x * r * crease * neck * 1.05, Math.max(y * r * 0.95 * (1 + Math.max(0, y) * 0.35), -r * 0.7), z * r * crease * neck * 1.1)
  }
  geometry.computeVertexNormals()
  return geometry
}

function leftovers(library: Cinema2ThreeLibrary, near: ThunderGodBuilder, m: AfterstreetMaterials) {
  const T = library.THREE, random = seeded(7)
  for (const [x, z] of [[-5.2, 1.7], [5.25, 5.6]] as const) {
    near.box(m.bin, 0.9, 0.95, 1.55, [x, 0.62, z], 0.06)
    near.box(m.iron, 0.98, 0.07, 1.63, [x, 1.13, z], 0.02)
    near.box(m.bin, 0.92, 0.06, 0.76, [x, 1.19, z - 0.39], 0.02)
    near.box(m.bin, 0.92, 0.06, 0.76, [x, 1.19, z + 0.39], 0.02)
    for (const dz of [-0.45, 0, 0.45]) near.box(m.iron, 0.93, 0.8, 0.05, [x, 0.6, z + dz], 0.01)
    for (const dx of [-0.34, 0.34]) for (const dz of [-0.62, 0.62]) near.cylinder(m.iron, 0.09, 0.09, [x + dx, 0.09, z + dz], 10, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2))
  }
  for (const [x, z] of [[-5.35, 3.1], [-5.0, 3.55], [5.3, 1.1], [5.55, 1.65], [4.9, 1.35]] as const) {
    const r = 0.22 + random() * 0.1
    near.add(m.bag, bagGeometry(T, r, random() * 9), [x, r * 0.7, z])
    near.add(m.bag, new T.ConeGeometry(r * 0.2, r * 0.42, 5), [x, r * 1.55, z])
  }
  for (const [x, y, z] of [[-5.45, 0.22, 8.4], [-5.35, 0.66, 8.3], [5.4, 0.22, 9.3]] as const) {
    near.box(m.wood, 0.52, 0.42, 0.66, [x, y, z], 0.015)
    for (const dy of [-0.14, 0, 0.14]) near.box(m.ink, 0.53, 0.012, 0.67, [x, y + dy, z], 0)
  }
}

export function buildAfterstreetBlock(library: Cinema2ThreeLibrary, near: ThunderGodBuilder, materials: AfterstreetMaterials) {
  facades(near, materials)
  fireEscapes(near, materials)
  airUnitsAndCables(library, near, materials)
  endWall(near, materials)
  pavement(library, near, materials)
  lampPosts(library, near, materials)
  leftovers(library, near, materials)
}
