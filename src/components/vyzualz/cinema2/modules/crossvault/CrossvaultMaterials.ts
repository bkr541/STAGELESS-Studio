import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/**
 * Deterministic procedural PBR maps for CROSSVAULT. Each kind returns a grey color variation (sRGB), a tangent-space normal map and an
 * ORM-style data map (roughness in G, metalness in B; linear), generated once per activation from fixed seeds.
 *
 * - `steel`: machined wall and strut metal: broad tonal drift, fine directional brushing, grain speckle, scratches and edge wear.
 * - `plate`: recessed service panels: weld seams on a panel grid, rivet rows, grime in the corners and a stipple of grain.
 */
export type CrossvaultSurfaceKind = 'steel' | 'plate'
export interface CrossvaultSurfaceMaps { map: Three.DataTexture; normalMap: Three.DataTexture; ormMap: Three.DataTexture }

const SIZE = 256

const hash = (x: number, y: number, seed: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
/** Tileable value noise on a `cx` x `cy` lattice. Returns -1..1. */
function noise(u: number, v: number, cx: number, cy: number, seed: number) {
  const x = u * cx, y = v * cy, ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const at = (dx: number, dy: number) => hash((ix + dx) % cx, (iy + dy) % cy, seed)
  const a = at(0, 0) + (at(1, 0) - at(0, 0)) * sx, b = at(0, 1) + (at(1, 1) - at(0, 1)) * sx
  return (a + (b - a) * sy) * 2 - 1
}
const clamp = (value: number, min = 0, max = 1) => value < min ? min : value > max ? max : value

export function createCrossvaultSurface(library: Cinema2ThreeLibrary, kind: CrossvaultSurfaceKind): CrossvaultSurfaceMaps {
  const T = library.THREE, count = SIZE * SIZE
  const gray = new Float32Array(count), rough = new Float32Array(count), metal = new Float32Array(count), height = new Float32Array(count)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE, v = y / SIZE, i = y * SIZE + x
    const grain = hash(x, y, 11) * 2 - 1, fine = noise(u, v, 128, 128, 1), mid = noise(u, v, 32, 32, 2), broad = noise(u, v, 6, 6, 3)
    if (kind === 'steel') {
      // Directional brushing along U, plus a few long scratches and soft worn patches.
      const brush = noise(u, v, 3, 192, 4), scratch = Math.max(0, noise(u + v * 0.23, v, 5, 120, 5) - 0.66) * 2.8
      const wear = Math.max(0, noise(u, v, 4, 4, 6) - 0.25) * 1.4
      gray[i] = clamp(0.62 + 0.1 * broad + 0.05 * mid + 0.06 * brush + 0.07 * grain + 0.22 * scratch + 0.12 * wear, 0.2, 1)
      rough[i] = clamp(0.5 + 0.16 * broad + 0.1 * mid + 0.08 * brush - 0.22 * scratch + 0.14 * wear + 0.05 * grain, 0.22, 0.95)
      metal[i] = clamp(0.92 - 0.3 * wear - 0.05 * Math.abs(grain), 0.45, 1)
      height[i] = 0.1 * brush + 0.2 * fine + 0.35 * grain - 0.8 * scratch + 0.15 * mid
    } else {
      // Panel grid of 4 x 4 cells: groove at each cell border, rivets near the corners, grime pooling toward the edges.
      const cell = SIZE / 4, lx = x % cell, ly = y % cell, edge = Math.min(lx, ly, cell - 1 - lx, cell - 1 - ly)
      const groove = edge < 2 ? 1 : 0, ramp = edge < 7 ? (7 - edge) / 7 : 0
      const rivet = Math.hypot(Math.min(lx, cell - 1 - lx) - 11, Math.min(ly, cell - 1 - ly) - 11) < 2.6 ? 1 : 0
      const cellTone = hash(Math.floor(x / cell), Math.floor(y / cell), 7)
      gray[i] = clamp(0.56 + 0.14 * (cellTone - 0.5) + 0.08 * broad + 0.05 * mid + 0.08 * grain - 0.3 * groove - 0.12 * ramp + 0.18 * rivet, 0.12, 1)
      rough[i] = clamp(0.58 + 0.14 * broad + 0.12 * ramp + 0.08 * mid + 0.06 * grain - 0.18 * rivet, 0.25, 0.95)
      metal[i] = clamp(0.82 - 0.35 * ramp - 0.2 * groove + 0.12 * rivet, 0.3, 1)
      height[i] = 0.2 * fine + 0.15 * mid + 0.3 * grain - 1.4 * groove - 0.35 * ramp + 0.9 * rivet
    }
  }
  const strength = kind === 'steel' ? 1.5 : 1.7
  const color = new Uint8Array(count * 4), normal = new Uint8Array(count * 4), orm = new Uint8Array(count * 4)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x
    const dx = (height[y * SIZE + ((x + 1) % SIZE)]! - height[y * SIZE + ((x + SIZE - 1) % SIZE)]!) * strength
    const dy = (height[((y + 1) % SIZE) * SIZE + x]! - height[((y + SIZE - 1) % SIZE) * SIZE + x]!) * strength
    const length = Math.hypot(dx, dy, 1), g = Math.round(gray[i]! * 255)
    color.set([g, g, g, 255], i * 4)
    normal.set([Math.round((-dx / length * 0.5 + 0.5) * 255), Math.round((-dy / length * 0.5 + 0.5) * 255), Math.round((1 / length * 0.5 + 0.5) * 255), 255], i * 4)
    orm.set([255, Math.round(rough[i]! * 255), Math.round(metal[i]! * 255), 255], i * 4)
  }
  const texture = (data: Uint8Array, srgb: boolean) => {
    const t = new T.DataTexture(data, SIZE, SIZE, T.RGBAFormat)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
    t.needsUpdate = true
    return t
  }
  return { map: texture(color, true), normalMap: texture(normal, false), ormMap: texture(orm, false) }
}
