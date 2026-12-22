import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/**
 * Deterministic surface maps for NEEDLE ARRAY: brushed armor plate and industrial floor tiles with emissive channels. Generated once
 * per activation. `metal` and `tile` supply a grey variation (sRGB), a tangent-space normal map and a roughness multiplier (both linear);
 * `tile` also supplies the channel mask that the floor lights.
 */
export type NeedleArraySurfaceKind = 'metal' | 'tile'
export interface NeedleArraySurfaceMaps { map: Three.DataTexture; normalMap: Three.DataTexture; roughnessMap: Three.DataTexture; emissiveMap: Three.DataTexture | null }

const SIZE = 128
/** One tile texture holds 2 x 2 tiles. */
export const NA_TILE_METRES = 4

const hash = (x: number, y: number, seed: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
/** Tileable value noise on a `cells` x `cells` lattice. Returns -1..1. */
function noise(u: number, v: number, cellsX: number, cellsY: number, seed: number) {
  const x = u * cellsX, y = v * cellsY, ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const at = (dx: number, dy: number) => hash((ix + dx) % cellsX, (iy + dy) % cellsY, seed)
  const a = at(0, 0) + (at(1, 0) - at(0, 0)) * sx, b = at(0, 1) + (at(1, 1) - at(0, 1)) * sx
  return (a + (b - a) * sy) * 2 - 1
}
const clamp = (value: number, min = 0, max = 1) => value < min ? min : value > max ? max : value

export function createNeedleArraySurface(library: Cinema2ThreeLibrary, kind: NeedleArraySurfaceKind): NeedleArraySurfaceMaps {
  const T = library.THREE, count = SIZE * SIZE
  const gray = new Float32Array(count), rough = new Float32Array(count), height = new Float32Array(count), channel = new Uint8Array(count * 4)
  const half = SIZE / 2
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE, v = y / SIZE, i = y * SIZE + x
    const fine = noise(u, v, 64, 64, 1), mid = noise(u, v, 16, 16, 2), broad = noise(u, v, 5, 5, 3)
    if (kind === 'metal') {
      const brush = noise(u, v, 4, 64, 8), scratch = Math.max(0, noise(u + v * 0.31, v, 3, 48, 9) - 0.62) * 2.4
      const pit = Math.max(0, -noise(u, v, 24, 24, 10) - 0.5) * 2
      gray[i] = clamp(0.8 + 0.09 * broad + 0.04 * brush + 0.05 * fine - 0.3 * pit + 0.18 * scratch, 0.3, 1)
      rough[i] = clamp(0.8 + 0.14 * broad + 0.1 * mid + 0.3 * pit - 0.3 * scratch, 0.35, 1)
      height[i] = 0.08 * brush + 0.14 * fine + 0.3 * mid - 0.7 * pit - 0.6 * scratch
    } else {
      // Two by two tiles: a bevelled plate with a groove at its border, rivets in the corners and a few scuffs.
      const lx = x % half, ly = y % half, edge = Math.min(lx, ly, half - 1 - lx, half - 1 - ly)
      const tile = hash(Math.floor(x / half), Math.floor(y / half), 5)
      const groove = edge < 2 ? 1 : 0, bevel = edge < 5 ? (5 - edge) / 5 : 0
      const rivet = Math.hypot(Math.min(lx, half - 1 - lx) - 9, Math.min(ly, half - 1 - ly) - 9) < 2.2 ? 1 : 0
      const scuff = Math.max(0, noise(u, v, 9, 9, 6) - 0.35) * 0.5
      gray[i] = clamp(0.62 + 0.18 * (tile - 0.5) + 0.08 * broad + 0.06 * fine - 0.4 * groove - 0.1 * bevel + 0.2 * rivet - scuff * 0.3, 0.12, 1)
      rough[i] = clamp(0.78 + 0.18 * broad + 0.12 * scuff + 0.1 * (1 - bevel), 0.45, 1)
      height[i] = 0.08 * fine + 0.06 * mid - 1.2 * groove - 0.5 * bevel + 0.7 * rivet
      // The lit channels run along the outer border of the 2 x 2 block, broken into dashes; the inner joints stay dark.
      const onBorder = x < 3 || y < 3 || x > SIZE - 4 || y > SIZE - 4
      const dash = hash(Math.floor((x + y) / 16), Math.floor(Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y) / 3), 7) > 0.28
      const lit = onBorder && dash ? 255 : 0
      channel.set([lit, lit, lit, 255], i * 4)
    }
  }
  const strength = kind === 'metal' ? 1.1 : 1.2
  const color = new Uint8Array(count * 4), normal = new Uint8Array(count * 4), roughness = new Uint8Array(count * 4)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x
    const dx = (height[y * SIZE + ((x + 1) % SIZE)]! - height[y * SIZE + ((x + SIZE - 1) % SIZE)]!) * strength
    const dy = (height[((y + 1) % SIZE) * SIZE + x]! - height[((y + SIZE - 1) % SIZE) * SIZE + x]!) * strength
    const length = Math.hypot(dx, dy, 1)
    const g = Math.round(gray[i]! * 255), r = Math.round(rough[i]! * 255)
    color.set([g, g, g, 255], i * 4)
    normal.set([Math.round((-dx / length * 0.5 + 0.5) * 255), Math.round((-dy / length * 0.5 + 0.5) * 255), Math.round((1 / length * 0.5 + 0.5) * 255), 255], i * 4)
    roughness.set([r, r, r, 255], i * 4)
  }
  const texture = (data: Uint8Array, srgb: boolean) => {
    const t = new T.DataTexture(data, SIZE, SIZE, T.RGBAFormat)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
    t.needsUpdate = true
    return t
  }
  return { map: texture(color, true), normalMap: texture(normal, false), roughnessMap: texture(roughness, false), emissiveMap: kind === 'tile' ? texture(channel, false) : null }
}
