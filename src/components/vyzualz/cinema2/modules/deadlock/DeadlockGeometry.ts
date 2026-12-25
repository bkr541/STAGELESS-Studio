import { DEADLOCK_ARMS, DEADLOCK_BAY_Z, DEADLOCK_CORE, DEADLOCK_EMITTER, DEADLOCK_FAN_Y, DEADLOCK_ROOM, DEADLOCK_TRIM_Y, DEADLOCK_WALLS, type DeadlockVec } from './DeadlockDomain'

/**
 * DEADLOCK's architecture as plain triangle lists, one per material: chamfered boxes and faceted cylinders, ported from the
 * renderings' source. The chamber, gates and X come from the camera study; the turbine walls from its RESONATOR enhancement, whose
 * 28 fans and LED sections are reproduced triangle for triangle. No Three.js here, so the layout can be tested alone.
 */
export const DEADLOCK_MATERIALS = {
  steel: { color: [0.19, 0.21, 0.25], metalness: 0.62, roughness: 0.34, textured: true },
  iron: { color: [0.075, 0.087, 0.11], metalness: 0.45, roughness: 0.48, textured: true },
  edge: { color: [0.32, 0.34, 0.38], metalness: 0.75, roughness: 0.28, textured: true },
  wall: { color: [0.15, 0.16, 0.18], metalness: 0.12, roughness: 0.69, textured: true },
  floor: { color: [0.18, 0.19, 0.22], metalness: 0.25, roughness: 0.42, textured: true },
  rubber: { color: [0.045, 0.047, 0.052], metalness: 0, roughness: 0.85, textured: false },
  hardware: { color: [0.26, 0.25, 0.23], metalness: 0.72, roughness: 0.39, textured: true },
  black: { color: [0.03, 0.035, 0.043], metalness: 0.2, roughness: 0.53, textured: false },
  grate: { color: [0.12, 0.14, 0.17], metalness: 0.66, roughness: 0.42, textured: true },
  armor: { color: [0.23, 0.245, 0.27], metalness: 0.66, roughness: 0.42, textured: false },
  recess: { color: [0.026, 0.03, 0.04], metalness: 0.25, roughness: 0.62, textured: false },
} as const
export type DeadlockMaterial = keyof typeof DEADLOCK_MATERIALS

type V = DeadlockVec
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
const length = (a: V) => Math.hypot(a[0], a[1], a[2])
const unit = (a: V): V => scale(a, 1 / length(a))
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** A cube of half size 1 with its corners cut back to 0.83: six octagons and eight corner triangles. */
const CHAMFERED_BOX: readonly (readonly [V, V, V])[] = (() => {
  const C = 0.83, faces: [V, V, V][] = []
  const push = (a: V, b: V, c: V, normal: V) => faces.push(dot(cross(sub(b, a), sub(c, a)), normal) >= 0 ? [a, b, c] : [a, c, b])
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const at = (u: number, v: number): V => { const p: [number, number, number] = [0, 0, 0]; p[axis] = side; p[(axis + 1) % 3] = u; p[(axis + 2) % 3] = v; return p }
    const ring = [at(-C, -1), at(C, -1), at(1, -C), at(1, C), at(C, 1), at(-C, 1), at(-1, C), at(-1, -C)]
    const normal: [number, number, number] = [0, 0, 0]; normal[axis] = side
    for (let i = 1; i < ring.length - 1; i++) push(ring[0]!, ring[i]!, ring[i + 1]!, normal)
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) push([x * C, y, z], [x, y * C, z], [x, y, z * C], [x, y, z])
  return faces
})()

export type DeadlockTriangles = Record<DeadlockMaterial, number[]>

const emptyTriangles = () => Object.fromEntries(Object.keys(DEADLOCK_MATERIALS).map(key => [key, [] as number[]])) as DeadlockTriangles

class Builder {
  readonly out = emptyTriangles()

  tri(material: DeadlockMaterial, a: V, b: V, c: V) { this.out[material].push(...a, ...b, ...c) }

  /** A chamfered box at `at`, with its own axes when it is turned. */
  box(at: V, size: V, material: DeadlockMaterial = 'steel', axes: readonly [V, V, V] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    const place = (p: V): V => {
      const x = scale(axes[0], p[0] * size[0] / 2), y = scale(axes[1], p[1] * size[1] / 2), z = scale(axes[2], p[2] * size[2] / 2)
      return add(at, add(x, add(y, z)))
    }
    for (const [a, b, c] of CHAMFERED_BOX) this.tri(material, place(a), place(b), place(c))
  }

  beam(a: V, b: V, width: number, depth: number, material: DeadlockMaterial = 'steel') {
    const v = sub(b, a), l = length(v)
    if (l < 1e-5) return
    const y = scale(v, 1 / l), x = unit(cross(y, Math.abs(y[2]) < 0.94 ? [0, 0, 1] : [0, 1, 0])), z = cross(x, y)
    this.box(scale(add(a, b), 0.5), [width, l, depth], material, [x, y, z])
  }

  cylinder(a: V, b: V, radius: number, material: DeadlockMaterial, sides: number) {
    const y = unit(sub(b, a)), x = unit(cross(y, Math.abs(y[2]) < 0.94 ? [0, 0, 1] : [0, 1, 0])), z = cross(x, y)
    const rim = Array.from({ length: sides }, (_, j) => { const t = j * 2 * Math.PI / sides; return add(scale(x, Math.cos(t) * radius), scale(z, Math.sin(t) * radius)) })
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides, a0 = add(a, rim[j]!), a1 = add(a, rim[k]!), b0 = add(b, rim[j]!), b1 = add(b, rim[k]!)
      this.tri(material, a0, b0, b1); this.tri(material, a0, b1, a1); this.tri(material, a, a0, a1); this.tri(material, b, b1, b0)
    }
  }

  /** A plate of a convex outline in the wall's plane, between two depths. */
  prism(front: readonly V[], back: readonly V[], material: DeadlockMaterial) {
    const n = front.length, centre = scale([...front, ...back].reduce(add, [0, 0, 0]), 1 / (2 * n))
    const push = (a: V, b: V, c: V) => {
      const outward = sub(scale(add(add(a, b), c), 1 / 3), centre)
      if (dot(cross(sub(b, a), sub(c, a)), outward) >= 0) this.tri(material, a, b, c); else this.tri(material, a, c, b)
    }
    for (let i = 1; i < n - 1; i++) { push(front[0]!, front[i]!, front[i + 1]!); push(back[0]!, back[i]!, back[i + 1]!) }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; push(front[i]!, front[j]!, back[j]!); push(front[i]!, back[j]!, back[i]!) }
  }

  truss(a: V, b: V, width: number, depth: number) {
    const v = sub(b, a), l = length(v), u = scale(v, 1 / l), side = unit(cross(u, [0, 0, 1]))
    const q: V = [0, 0, depth / 2], p = scale(side, width / 2)
    for (const off of [add(p, q), sub(p, q), sub(q, p), scale(add(p, q), -1)]) this.beam(add(a, off), add(b, off), 0.14, 0.15, 'steel')
    const n = Math.max(2, Math.floor(l / 0.8))
    for (let i = 0; i <= n; i++) {
      const c = add(a, scale(v, i / n))
      const tl = add(sub(c, p), q), tr = add(add(c, p), q), bl = sub(sub(c, p), q), br = sub(add(c, p), q)
      this.beam(tl, tr, 0.105, 0.105, 'edge'); this.beam(bl, br, 0.105, 0.105, 'iron')
      this.beam(bl, tl, 0.1, 0.1, 'iron'); this.beam(br, tr, 0.1, 0.1, 'iron')
      if (i === n) continue
      const e = add(a, scale(v, (i + 1) / n)), s = i % 2 === 0 ? p : scale(p, -1)
      this.beam(add(add(c, s), q), add(sub(e, s), q), 0.115, 0.11, 'steel'); this.beam(sub(sub(c, s), q), sub(add(e, s), q), 0.115, 0.11, 'steel')
    }
    for (const end of [a, b]) this.box(end, [0.65, 0.65, 0.95], 'iron')
  }
}

function floor(s: Builder) {
  const { halfWidth: half, zMin, zMax } = DEADLOCK_ROOM
  s.box([0, -0.32, (zMin + zMax) / 2], [half * 2, 0.55, zMax - zMin], 'iron')
  for (let row = 0; zMin + row * 2.05 < zMax; row++) {
    const z = zMin + row * 2.05
    for (let i = -3; i <= 3; i++) {
      const x = i * half / 3.5
      s.box([x, -0.045, z], [half / 3.5 - 0.045, 0.16, 1.99], (i + Math.trunc(z)) % 5 ? 'floor' : 'steel')
      for (const side of [-1, 1]) s.box([x + side * (half / 7 - 0.1), 0.043, z], [0.025, 0.018, 1.91], 'rubber')
    }
    for (const side of [-1, 1]) {
      const x = side * (half - 0.8)
      s.box([x, 0.1, z], [1.3, 0.22, 2], 'grate')
      for (let k = 0; k < 13; k++) s.box([x, 0.23, z - 0.9 + k * 0.15], [1.24, 0.06, 0.055], 'iron')
    }
  }
  for (const x of [-half * 0.56, half * 0.56]) s.beam([x, 0.04, zMin], [x, 0.04, zMax], 0.085, 0.12, 'edge')
}

function chamber(s: Builder) {
  const { halfWidth: half, height: h, zMin, zMax } = DEADLOCK_ROOM, step = 3.6, mid = (zMin + zMax) / 2
  floor(s)
  s.box([0, h + 0.25, mid], [half * 2, 0.5, zMax - zMin], 'iron')
  for (const side of [-1, 1]) {
    s.box([side * (half + 0.15), h / 2, mid], [0.5, h, zMax - zMin], 'wall')
    for (let bay = 0; zMin + 1 + bay * step < zMax; bay++) {
      const z = zMin + 1 + bay * step
      s.beam([side * (half - 0.4), h - 1.1, z], [side * (half - 1.65), h - 0.1, z], 0.55, 0.5, 'steel')
    }
  }
  for (let bay = 0; zMin + bay * step < zMax; bay++) {
    const z = zMin + bay * step
    s.beam([-half, h - 0.25, z], [half, h - 0.25, z], 0.46, 0.6, 'steel')
    for (const x of [-half * 0.48, half * 0.48]) s.box([x, h - 0.43, z], [1.25, 0.55, step - 0.2], 'black')
  }
  s.box([0, h / 2, zMax + 0.45], [half * 2, h, 0.8], 'wall')
  for (let x = -half + 1; x < half; x += 1.5) s.box([x, h / 2, zMax], [0.09, h - 0.3, 0.2], 'edge')
}

/** A point on a wall: `depth` metres out from it toward the chamber's middle. */
export const deadlockWallPoint = (wall: number, depth: number, y: number, z: number): V => [wall * (DEADLOCK_ROOM.halfWidth - depth), y, z]

/** The static parts of the turbine walls: mounting rails, fan housings, rim bolts and blocks, pipes and the LED sections' mounts. */
function resonator(s: Builder, wall: number) {
  const at = (depth: number, y: number, z: number) => deadlockWallPoint(wall, depth, y, z)
  const box = (depth: number, y: number, z: number, size: V, material: DeadlockMaterial) => s.box(at(depth, y, z), size, material)
  const tube = (from: number, to: number, y: number, z: number, radius: number, material: DeadlockMaterial, sides: number) => s.cylinder(at(from, y, z), at(to, y, z), radius, material, sides)
  for (const z of DEADLOCK_BAY_Z) {
    for (const y of [0.65, 10.25]) { box(0.35, y, z, [0.6, 0.62, 5.42], 'iron'); box(0.69, y, z, [0.1, 0.13, 5.3], 'edge') }
    for (const y of DEADLOCK_FAN_Y) {
      tube(0.03, 0.38, y, z, 2.03, 'iron', 40); tube(0.38, 0.58, y, z, 1.79, 'recess', 40)
      for (const [depth, radius, width, material] of [[0.66, 1.92, 0.24, 'steel'], [0.83, 1.71, 0.1, 'edge']] as const) {
        for (let i = 0; i < 32; i++) {
          const [a, b] = [i, i + 1].map(j => j * 2 * Math.PI / 32)
          s.beam(at(depth, y + radius * Math.cos(a!), z + radius * Math.sin(a!)), at(depth, y + radius * Math.cos(b!), z + radius * Math.sin(b!)), width, width, material)
        }
      }
      for (let j = 0; j < 12; j++) {
        const t = j * Math.PI / 6
        tube(0.88, 0.975, y + 1.84 * Math.cos(t), z + 1.84 * Math.sin(t), 0.09, 'hardware', 6)
      }
      for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4; box(0.6, y + 2.13 * Math.cos(a), z + 2.13 * Math.sin(a), [0.85, 0.44, 0.44], 'hardware') }
    }
    for (const side of [-2.52, 2.52]) {
      s.cylinder(at(0.53, 1.1, z + side), at(0.53, 9.85, z + side), 0.17, 'hardware', 16)
      for (const y of [1.7, 5.4, 9.25]) s.cylinder(at(0.53, y - 0.17, z + side), at(0.53, y + 0.17, z + side), 0.28, 'iron', 16)
    }
    box(0.66, DEADLOCK_TRIM_Y, z, [0.8, 0.42, 2.5], 'iron')
  }
}

/** Between one bay and the next: a panelled column with square modules, and the leaning brace at its foot. */
function paneling(s: Builder, wall: number) {
  for (const centre of DEADLOCK_BAY_Z) {
    const z = centre + 2.8, at = (depth: number, y: number, dz = 0) => deadlockWallPoint(wall, depth, y, z + dz)
    s.box(at(0.22, 5.5), [0.32, 10.4, 1.3], 'iron')
    for (let y = 1.15; y < 10; y += 1.05) s.box(at(0.41, y), [0.07, 0.08, 1.3], 'edge')
    for (const y of [2.6, 3.65, 4.6, 6.35, 7.35, 8.35]) {
      s.box(at(0.72, y), [0.24, 0.74, 0.7], 'armor')
      s.box(at(0.87, y), [0.08, 0.48, 0.46], 'iron')
      for (const dy of [-0.28, 0.28]) for (const dz of [-0.26, 0.26]) s.cylinder(at(0.84, y + dy, dz), at(0.92, y + dy, dz), 0.045, 'hardware', 6)
    }
    s.beam(at(0.4, 0.3), at(1.4, 2.6), 0.44, 0.45, 'iron')
  }
}

/** The bulb on each fan's hub: a rounded dome of `radius`, standing `rise` proud of the hub's cap at `depth`. */
export const DEADLOCK_BULB = { depth: 1.16, radius: 0.34, rise: 0.12 } as const

/** One fan's turning part, centred on its axis (the X axis): twelve swept blades and the hub. */
export function buildDeadlockRotor(wall: number): DeadlockTriangles {
  const s = new Builder()
  const at = (depth: number, y: number, z: number): V => [-wall * depth, y, z]
  const blade = [[0.48, -0.13], [1.48, 0.27], [1.56, 0.52], [0.68, 0.24]] as const
  for (let j = 0; j < 12; j++) {
    const t = j * Math.PI / 6
    const face = (depth: number) => blade.map(([radius, turn]) => at(depth, radius * Math.cos(t + turn), radius * Math.sin(t + turn)))
    s.prism(face(0.685), face(0.895), 'armor')
  }
  s.cylinder(at(0.66, 0, 0), at(1.08, 0, 0), 0.55, 'steel', 12)
  s.cylinder(at(1.08, 0, 0), at(1.16, 0, 0), 0.34, 'iron', 8)
  return s.out
}

/**
 * Depth from the wall of a fan's LED ring, and of an LED section's bar. The source puts the ring at radius 1.52, where the blades hide
 * most of it; it sits just outside their tips here, so it reads as a whole circle.
 */
export const DEADLOCK_RING_DEPTH = 0.9
const RING_RADIUS = 1.6
export const DEADLOCK_TRIM = { depth: 1.08, size: [0.08, 0.14, 1.6] as V }

/** One fan's LED ring, centred on its axis. */
export function buildDeadlockRing(): number[] {
  const s = new Builder()
  for (let i = 0; i < 32; i++) {
    const [a, b] = [i, i + 1].map(j => j * 2 * Math.PI / 32)
    s.beam([0, RING_RADIUS * Math.cos(a!), RING_RADIUS * Math.sin(a!)], [0, RING_RADIUS * Math.cos(b!), RING_RADIUS * Math.sin(b!)], 0.085, 0.085, 'edge')
  }
  return s.out.edge
}

/** One LED section's bar, centred on itself. */
export function buildDeadlockTrim(): number[] {
  const s = new Builder()
  s.box([0, 0, 0], DEADLOCK_TRIM.size, 'edge')
  return s.out.edge
}

/** The two diamond gates, the near one larger than the far one. */
export const DEADLOCK_GATES = [{ z: 6, scale: 1.12, top: 10.6 }, { z: 15, scale: 0.95, top: 10.4 * 0.95 }] as const

function gates(s: Builder) {
  for (const { z, scale: size, top } of DEADLOCK_GATES) {
    const points: V[] = [[0, top, z], [5.4 * size, 5.4, z], [0, 0.38, z], [-5.4 * size, 5.4, z], [0, top, z]]
    for (let i = 0; i < 4; i++) s.truss(points[i]!, points[i + 1]!, 0.74, 0.85)
    for (const side of [-1, 1]) s.beam([side * 5.4 * size, 5.4, z], [side * 7.6, 5.4, z], 0.8, 1, 'iron')
    foot(s, z)
  }
}

/** A gate's footing: a solid block from the floor up into the truss's bottom node, so no light passes under the gate. */
function foot(s: Builder, z: number) {
  const face = (dz: number): V[] => [[-1.3, 0, z + dz], [1.3, 0, z + dz], [0.9, 0.68, z + dz], [-0.9, 0.68, z + dz]]
  s.prism(face(-0.55), face(0.55), 'iron')
  // The base plate is sunk into the floor tiles.
  s.box([0, 0.06, z], [2.9, 0.16, 1.35], 'steel')
}

/** The body of the X: arms, hardware rings and hub. The glowing bars are separate, see `deadlockArmPoint`. */
function core(s: Builder) {
  for (const arm of DEADLOCK_ARMS) {
    s.cylinder(deadlockArmPoint(arm, 0.85), deadlockArmPoint(arm, 5.8), 0.48, 'steel', 24)
    const u = unit([arm.x, arm.y, 0])
    for (let j = 0; j < 20; j++) {
      const q = deadlockArmPoint(arm, 1.1 + j * 0.23)
      s.cylinder(sub(q, scale(u, 0.035)), add(q, scale(u, 0.035)), 0.51, 'hardware', 20)
    }
  }
  s.cylinder([0, DEADLOCK_CORE[1], 21.7], [0, DEADLOCK_CORE[1], 23.5], 0.91, 'iron', 8)
}

/** The point `distance` metres out along an arm, from the core. */
export function deadlockArmPoint(arm: Readonly<{ x: number; y: number }>, distance: number, offsetZ = 0): V {
  const u = unit([arm.x, arm.y, 0])
  return add(add(DEADLOCK_CORE, scale(u, distance)), [0, 0, offsetZ])
}

/** Triangles of the four glowing bars in the study: one 20-sided cylinder each. */
export const DEADLOCK_BAR_TRIANGLES = DEADLOCK_ARMS.length * 20 * 4
export const DEADLOCK_BAR_LENGTH = DEADLOCK_EMITTER.to - DEADLOCK_EMITTER.from

export interface DeadlockGeometry {
  /** The chamber, gates, X and the static parts of the turbine walls. */
  readonly fixed: DeadlockTriangles
  /** The panelled columns and braces between the bays. */
  readonly paneling: DeadlockTriangles
}

export function buildDeadlockGeometry(): DeadlockGeometry {
  const fixed = new Builder(), between = new Builder()
  chamber(fixed); gates(fixed); core(fixed)
  for (const wall of DEADLOCK_WALLS) { resonator(fixed, wall); paneling(between, wall) }
  return { fixed: fixed.out, paneling: between.out }
}
