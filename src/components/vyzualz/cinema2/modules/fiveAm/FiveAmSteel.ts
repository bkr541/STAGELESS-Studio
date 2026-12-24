import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { fiveAmSeeded, type FiveAmVec } from './FiveAmDomain'

/**
 * The hall's steel and concrete: rolled I-sections for the structural members, generated worn-metal and concrete surfaces, and the dim
 * reflections that make metal read as metal. Members are merged into one mesh per surface with texture coordinates projected in world
 * metres, so a long beam and a short bracket show the same grain.
 */

export interface FiveAmBox { readonly at: FiveAmVec; readonly size: FiveAmVec; readonly turn?: Three.Quaternion }
export type FiveAmSurface = 'steel' | 'galvanized' | 'concrete'

// ---------------------------------------------------------------- sections

/** Cross-section of the I-beam, as fractions of its width and depth: half the web, the flange and the fillet between them. */
const WEB = 0.065, FLANGE = 0.1, FILLET = 0.11

/** The outline of the section, counter-clockwise in (width, depth), with filleted junctions between web and flanges. */
function profile(): readonly (readonly [number, number])[] {
  const quarter = (cx: number, cy: number, from: number, to: number) =>
    Array.from({ length: 4 }, (_, i) => { const a = from + (to - from) * i / 3; return [cx + Math.cos(a) * FILLET, cy + Math.sin(a) * FILLET] as const })
  const x = WEB + FILLET, y = 0.5 - FLANGE - FILLET, P = Math.PI
  return [
    [-0.5, -0.5], [0.5, -0.5], [0.5, -0.5 + FLANGE],
    ...quarter(x, -y, -P / 2, -P), ...quarter(x, y, P, P / 2),
    [0.5, 0.5 - FLANGE], [0.5, 0.5], [-0.5, 0.5], [-0.5, 0.5 - FLANGE],
    ...quarter(-x, y, P / 2, 0), ...quarter(-x, -y, 0, -P / 2),
    [-0.5, -0.5 + FLANGE],
  ]
}

interface Template { readonly positions: Float32Array; readonly normals: Float32Array }

/** A one-metre I-beam along X: smooth over the fillets, sharp at the flange edges. Not indexed. */
function beamTemplate(T: Cinema2ThreeLibrary['THREE']): Template {
  const outline = profile(), n = outline.length
  const edge = outline.map((p, i) => { const q = outline[(i + 1) % n]!, du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv) || 1; return [dv / l, -du / l] as const })
  // The normal at point i, as the edge `own` sees it.
  const normal = (i: number, own: number): readonly [number, number] => {
    const before = edge[(i + n - 1) % n]!, after = edge[i]!
    if (before[0] * after[0] + before[1] * after[1] < 0.7) return edge[own]!
    const u = before[0] + after[0], v = before[1] + after[1], l = Math.hypot(u, v) || 1
    return [u / l, v / l]
  }
  const positions: number[] = [], normals: number[] = []
  // (width, depth) is (z, y).
  const put = (x: number, p: readonly [number, number], nx: number, m: readonly [number, number]) => { positions.push(x, p[1], p[0]); normals.push(nx, m[1], m[0]) }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = outline[i]!, b = outline[j]!, na = normal(i, i), nb = normal(j, i)
    put(-0.5, a, 0, na); put(0.5, b, 0, nb); put(-0.5, b, 0, nb)
    put(-0.5, a, 0, na); put(0.5, a, 0, na); put(0.5, b, 0, nb)
  }
  const flat: readonly [number, number] = [0, 0]
  for (const triangle of T.ShapeUtils.triangulateShape(outline.map(p => new T.Vector2(p[0], p[1])), [])) {
    const [a, b, c] = triangle.map(i => outline[i]!) as [readonly [number, number], readonly [number, number], readonly [number, number]]
    for (const p of [a, c, b]) put(0.5, p, 1, flat)
    for (const p of [a, b, c]) put(-0.5, p, -1, flat)
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals) }
}

/** Metres covered by one repeat of each surface. */
const TILE: Readonly<Record<FiveAmSurface, number>> = { steel: 1.6, galvanized: 1.1, concrete: 1.8 }

/** A member long and thick enough to read as a rolled section; rods, plates and blocks stay boxes. */
const isSection = (size: FiveAmVec) => { const sorted = [...size].sort((a, b) => a - b); return sorted[0]! >= 0.09 && sorted[2]! > sorted[1]! * 3.5 }

/** Every member of one surface as a single geometry. */
export function mergeFiveAmMembers(T: Cinema2ThreeLibrary['THREE'], list: readonly FiveAmBox[], surface: FiveAmSurface): Three.BufferGeometry {
  const box = new T.BoxGeometry(1, 1, 1).toNonIndexed()
  const boxTemplate: Template = { positions: box.attributes.position!.array as Float32Array, normals: box.attributes.normal!.array as Float32Array }
  const beam = beamTemplate(T)
  const templateOf = (member: FiveAmBox) => surface !== 'concrete' && isSection(member.size) ? beam : boxTemplate
  let count = 0
  for (const member of list) count += templateOf(member).positions.length / 3
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), uvs = new Float32Array(count * 2)
  const level = new T.Quaternion(), p = new T.Vector3(), m = new T.Vector3(), scale = new T.Vector3(), inverse = new T.Vector3()
  const tile = TILE[surface]
  let at = 0
  for (const member of list) {
    const template = templateOf(member), turn = member.turn ?? level
    const [sx, sy, sz] = member.size
    const axis = template === beam ? (sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2) : 0
    scale.set(sx, sy, sz); inverse.set(1 / sx, 1 / sy, 1 / sz)
    for (let i = 0; i < template.positions.length; i += 3, at++) {
      p.fromArray(template.positions, i); m.fromArray(template.normals, i)
      // Turn the section to run along the member's longest side.
      if (axis === 1) { p.set(-p.y, p.x, p.z); m.set(-m.y, m.x, m.z) } else if (axis === 2) { p.set(-p.z, p.y, p.x); m.set(-m.z, m.y, m.x) }
      p.multiply(scale).applyQuaternion(turn); p.x += member.at[0]; p.y += member.at[1]; p.z += member.at[2]
      m.multiply(inverse).normalize().applyQuaternion(turn)
      p.toArray(positions, at * 3); m.toArray(normals, at * 3)
      const ax = Math.abs(m.x), ay = Math.abs(m.y), az = Math.abs(m.z)
      uvs[at * 2] = (ay >= ax && ay >= az ? p.x : ax >= az ? p.z : p.x) / tile
      uvs[at * 2 + 1] = (ay >= ax && ay >= az ? p.z : p.y) / tile
    }
  }
  box.dispose()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new T.BufferAttribute(uvs, 2))
  return geometry
}

// ---------------------------------------------------------------- surfaces

const SIZE = 512

/** Smooth noise that repeats every `SIZE` pixels, in 0 to 1: `cells` lattice points across and down. */
function lattice(random: () => number, cellsX: number, cellsY = cellsX) {
  const values = Float32Array.from({ length: cellsX * cellsY }, random)
  const at = (x: number, y: number) => values[(y % cellsY) * cellsX + (x % cellsX)]!
  return (px: number, py: number) => {
    const x = px / SIZE * cellsX, y = py / SIZE * cellsY, ix = Math.floor(x), iy = Math.floor(y)
    const fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx, bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
    return top + (bottom - top) * sy
  }
}

/** One point of a surface: its colour (0 to 255), how rough it is (0 to 1) and its height. */
interface Texel { r: number; g: number; b: number; rough: number; height: number }

function paintSteel(random: () => number) {
  const patch = lattice(random, 5), mottle = lattice(random, 22), grain = lattice(random, 160)
  const streak = lattice(random, 90, 4), scratch = lattice(random, 6, 240), wear = lattice(random, 9)
  return (x: number, y: number, out: Texel) => {
    const run = Math.max(0, streak(x, y) - 0.62) * 2.6, line = Math.max(0, scratch(x, y) - 0.78) * 4 * Math.max(0, wear(x, y) - 0.45) * 2
    const shade = 128 + (patch(x, y) - 0.5) * 30 + (mottle(x, y) - 0.5) * 10 + (grain(x, y) - 0.5) * 4 - run * 26 + line * 60
    out.r = shade - 4; out.g = shade; out.b = shade + 7
    // Rubbed patches are glossy; the runs of grime are dull.
    out.rough = 0.21 + (patch(x, y) - 0.5) * 0.2 + (mottle(x, y) - 0.5) * 0.07 + run * 0.3 - line * 0.12
    out.height = mottle(x, y) * 0.22 + grain(x, y) * 0.05 - line * 0.25
  }
}

function paintGalvanized(random: () => number) {
  // Zinc spangle: angular crystals of slightly different brightness and gloss.
  const CELLS = 14, seeds = Array.from({ length: CELLS * CELLS }, (_, i) => ({ x: (i % CELLS + random()) * SIZE / CELLS, y: (Math.floor(i / CELLS) + random()) * SIZE / CELLS, tone: random() }))
  const grain = lattice(random, 180), cloud = lattice(random, 6)
  return (x: number, y: number, out: Texel) => {
    const cx = Math.floor(x / SIZE * CELLS), cy = Math.floor(y / SIZE * CELLS)
    let best = Infinity, tone = 0.5
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gx = (cx + dx + CELLS) % CELLS, gy = (cy + dy + CELLS) % CELLS, seed = seeds[gy * CELLS + gx]!
      const sx = seed.x + (cx + dx - gx) * SIZE / CELLS, sy = seed.y + (cy + dy - gy) * SIZE / CELLS
      const d = Math.abs(x - sx) + Math.abs(y - sy)
      if (d < best) { best = d; tone = seed.tone }
    }
    const shade = 134 + (tone - 0.5) * 34 + (cloud(x, y) - 0.5) * 44 + (grain(x, y) - 0.5) * 8
    out.r = shade - 3; out.g = shade; out.b = shade + 5
    out.rough = 0.32 + (tone - 0.5) * 0.2 + (cloud(x, y) - 0.5) * 0.2
    out.height = grain(x, y) * 0.08 + tone * 0.1
  }
}

function paintConcrete(random: () => number) {
  const patch = lattice(random, 4), mottle = lattice(random, 18), grit = lattice(random, 128), pit = lattice(random, 96)
  return (x: number, y: number, out: Texel) => {
    const hole = Math.max(0, pit(x, y) - 0.76) * 4
    const shade = 134 + (patch(x, y) - 0.5) * 40 + (mottle(x, y) - 0.5) * 30 + (grit(x, y) - 0.5) * 22 - hole * 34
    out.r = shade + 2; out.g = shade; out.b = shade - 3
    out.rough = 0.8 + (mottle(x, y) - 0.5) * 0.3
    out.height = grit(x, y) * 0.7 + mottle(x, y) * 0.6 - hole
  }
}

/** Colour, roughness and normal maps of one surface. Repeats without a seam. */
export interface FiveAmFinish { readonly map: Three.Texture; readonly roughnessMap: Three.Texture; readonly normalMap: Three.Texture }

const PAINTERS: Readonly<Record<FiveAmSurface, { paint: typeof paintSteel; seed: number; relief: number }>> = {
  steel: { paint: paintSteel, seed: 23, relief: 1.1 },
  galvanized: { paint: paintGalvanized, seed: 29, relief: 0.8 },
  concrete: { paint: paintConcrete, seed: 31, relief: 1.2 },
}

export function createFiveAmFinish(T: Cinema2ThreeLibrary['THREE'], surface: FiveAmSurface): FiveAmFinish {
  const { paint, seed, relief } = PAINTERS[surface]
  const texel: Texel = { r: 0, g: 0, b: 0, rough: 0, height: 0 }, sample = paint(fiveAmSeeded(seed))
  const color = new ImageData(SIZE, SIZE), rough = new ImageData(SIZE, SIZE), normal = new ImageData(SIZE, SIZE), height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    sample(x, y, texel)
    const i = y * SIZE + x, o = i * 4
    color.data[o] = texel.r; color.data[o + 1] = texel.g; color.data[o + 2] = texel.b; color.data[o + 3] = 255
    // Three reads roughness from the green channel.
    rough.data[o] = rough.data[o + 1] = rough.data[o + 2] = Math.max(0.06, Math.min(1, texel.rough)) * 255; rough.data[o + 3] = 255
    height[i] = texel.height
  }
  const h = (x: number, y: number) => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)]!
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    // The canvas runs downward and the texture upward, so the vertical slope is taken the other way round.
    const nx = -(h(x + 1, y) - h(x - 1, y)) * relief, ny = -(h(x, y - 1) - h(x, y + 1)) * relief, l = Math.hypot(nx, ny, 1), o = (y * SIZE + x) * 4
    normal.data[o] = (nx / l * 0.5 + 0.5) * 255; normal.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; normal.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; normal.data[o + 3] = 255
  }
  const texture = (image: ImageData, colour: boolean) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE
    canvas.getContext('2d')!.putImageData(image, 0, 0)
    const out = new T.CanvasTexture(canvas)
    out.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace; out.wrapS = out.wrapT = T.RepeatWrapping; out.anisotropy = 8
    return out
  }
  return { map: texture(color, true), roughnessMap: texture(rough, false), normalMap: texture(normal, false) }
}

// ---------------------------------------------------------------- reflections

/**
 * What the metal reflects: a dark hall with two cool lines of light overhead and the high windows down each side.
 * Built once per renderer and never changed; how strongly it shows follows the lighting.
 */
export function createFiveAmReflections(T: Cinema2ThreeLibrary['THREE'], renderer: Three.WebGLRenderer): Three.WebGLRenderTarget {
  const scene = new T.Scene()
  const geometries: Three.BufferGeometry[] = [], materials: Three.Material[] = []
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number, r: number, g: number, b: number) => {
    const geometry = new T.BoxGeometry(w, h, d), material = new T.MeshBasicMaterial({ color: new T.Color(r, g, b), side: T.DoubleSide })
    geometries.push(geometry); materials.push(material)
    const mesh = new T.Mesh(geometry, material); mesh.position.set(x, y, z); scene.add(mesh)
  }
  panel(40, 20, 24, 0, 2, 0, 0.012, 0.015, 0.022)
  for (const z of [-3, 3]) panel(36, 0.2, 0.7, 0, 9, z, 3.2, 3.6, 4.4)
  for (const z of [-11.5, 11.5]) for (let x = -15; x <= 15; x += 7.5) panel(4.5, 2, 0.2, x, 5.5, z, 0.45, 0.55, 0.8)
  panel(36, 0.2, 6, 0, -7.5, 0, 0.09, 0.095, 0.11)
  for (const x of [-19.5, 19.5]) panel(0.2, 3, 5, x, 3, 0, 0.6, 0.66, 0.85)
  // Upright strips, so vertical members have something to catch along their length.
  for (const [x, z, level] of [[-13, -7, 1.9], [-11, 8, 1.1], [6, -10, 0.9], [14, 7, 1.5]] as const) panel(0.45, 13, 0.45, x, 2, z, level * 0.8, level * 0.92, level * 1.2)
  const generator = new T.PMREMGenerator(renderer)
  const target = generator.fromScene(scene, 0.035)
  generator.dispose()
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
  return target
}
