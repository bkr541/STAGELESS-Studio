import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/**
 * Deterministic surface maps for THUNDER GOD: weathered stone, brushed and pitted steel, and grained leather. Each kind supplies a
 * grey color variation (sRGB), a tangent-space normal map and a roughness multiplier (both linear). Generated once per activation.
 */
export type ThunderGodSurfaceKind = 'stone' | 'metal' | 'leather'
export interface ThunderGodSurfaceMaps { map: Three.DataTexture; normalMap: Three.DataTexture; roughnessMap: Three.DataTexture }

const SIZE = 256

const hash = (x: number, y: number, seed: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
/** Tileable value noise: `cellsX` x `cellsY` lattice across the whole map. Returns -1..1. */
function noise(u: number, v: number, cellsX: number, cellsY: number, seed: number) {
  const x = u * cellsX, y = v * cellsY, ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const at = (dx: number, dy: number) => hash((ix + dx) % cellsX, (iy + dy) % cellsY, seed)
  const a = at(0, 0) + (at(1, 0) - at(0, 0)) * sx, b = at(0, 1) + (at(1, 1) - at(0, 1)) * sx
  return (a + (b - a) * sy) * 2 - 1
}

const clamp = (value: number, min = 0, max = 1) => value < min ? min : value > max ? max : value

export function createThunderGodSurface(library: Cinema2ThreeLibrary, kind: ThunderGodSurfaceKind): ThunderGodSurfaceMaps {
  const T = library.THREE, count = SIZE * SIZE
  const gray = new Float32Array(count), rough = new Float32Array(count), height = new Float32Array(count)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE, v = y / SIZE, i = y * SIZE + x
    const fine = noise(u, v, 128, 128, 1), mid = noise(u, v, 32, 32, 2), broad = noise(u, v, 9, 9, 3), macro = noise(u, v, 3, 3, 4)
    if (kind === 'stone') {
      // Mineral mottling, pits and a few meandering fissures.
      const pit = Math.max(0, -noise(u, v, 48, 48, 5) - 0.45) * 2
      const crack = Math.max(0, 1 - Math.abs(noise(u, v, 6, 6, 6) + 0.35 * noise(u, v, 24, 24, 7)) * 14)
      gray[i] = clamp(0.74 + 0.1 * broad + 0.08 * macro + 0.1 * mid + 0.08 * fine - 0.2 * pit - 0.09 * crack, 0.2, 1)
      rough[i] = clamp(0.92 + 0.08 * broad - 0.1 * Math.max(0, mid), 0.55, 1)
      height[i] = 0.25 * fine + 0.5 * mid + 0.9 * broad - 0.6 * pit - 0.35 * crack
    } else if (kind === 'metal') {
      // Horizontal brushing, long scratches and corrosion pits.
      const brush = noise(u, v, 6, 128, 8), scratch = Math.max(0, noise(u + v * 0.31, v, 4, 96, 9) - 0.62) * 2.4
      const pit = Math.max(0, -noise(u, v, 40, 40, 10) - 0.5) * 2
      gray[i] = clamp(0.78 + 0.1 * broad + 0.07 * macro + 0.035 * brush + 0.06 * fine - 0.3 * pit + 0.2 * scratch, 0.25, 1)
      rough[i] = clamp(0.78 + 0.16 * broad + 0.1 * mid + 0.35 * pit - 0.3 * scratch, 0.35, 1)
      height[i] = 0.08 * brush + 0.14 * fine + 0.3 * mid - 0.7 * pit - 0.6 * scratch
    } else {
      const grain = Math.abs(noise(u, v, 64, 64, 11))
      gray[i] = clamp(0.62 + 0.16 * broad + 0.14 * mid + 0.3 * grain, 0.25, 0.98)
      rough[i] = clamp(0.86 + 0.12 * mid, 0.6, 1)
      height[i] = 1.1 * grain + 0.35 * fine + 0.3 * mid
    }
  }
  const strength = kind === 'stone' ? 1.45 : kind === 'metal' ? 1.1 : 2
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
  return { map: texture(color, true), normalMap: texture(normal, false), roughnessMap: texture(roughness, false) }
}
