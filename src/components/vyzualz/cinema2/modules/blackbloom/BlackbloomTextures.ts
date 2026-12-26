import type * as Three from 'three'
import { hollowkingClamp, hollowkingEase, hollowkingNoise } from '../hollowking/HollowkingDomain'

type T = typeof Three

const WIDTH = 256
const HEIGHT = 512

/** How strongly a sap vein runs through (across -1..1, along 0..1): a midrib and five pairs branching toward the tip. */
function vein(across: number, along: number): number {
  const a = Math.abs(across), wander = (hollowkingNoise(along * 9 + (across < 0 ? 31 : 0), across * 3) - 0.5) * 0.07
  const midrib = Math.max(0, 1 - Math.abs(across + wander * 0.6) / (0.055 * (1 - along * 0.7) + 0.008))
  let side = 0
  for (let k = 0; k < 5; k++) {
    const from = 0.08 + k * 0.155
    const at = along + wander - from - a * (0.2 - a * 0.05)
    const reach = 0.82 - k * 0.07
    if (a < reach) side = Math.max(side, Math.max(0, 1 - Math.abs(at) / (0.011 * (1 - a) + 0.003)) * (1 - a / reach))
    // Finer veins fork off each branch.
    const fork = along + wander - from - 0.06 - a * 0.34
    if (a > 0.25 && a < reach * 0.8) side = Math.max(side, Math.max(0, 1 - Math.abs(fork) / 0.006) * 0.4)
  }
  return Math.min(1, midrib + side * 0.9) * (1 - hollowkingEase((along - 0.86) / 0.14))
}

function texture(THREE: T, data: Uint8Array, color: boolean) {
  const made = new THREE.DataTexture(data, WIDTH, HEIGHT, THREE.RGBAFormat)
  if (color) made.colorSpace = THREE.SRGBColorSpace
  made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter; made.generateMipmaps = true
  made.anisotropy = 8
  made.needsUpdate = true
  return made
}

export interface BlackbloomPetalTextures {
  /** Mottled, veined flesh: tinted by the plum palette colour. */
  skin: Three.DataTexture
  /** Where the sap glows. */
  sap: Three.DataTexture
  /** Pores, ridges and sunken veins. */
  height: Three.DataTexture
}

/** Living petal tissue, painted here so no picture has to ship. x runs across the petal, y from the throat to the tip. */
export function blackbloomPetalTextures(THREE: T): BlackbloomPetalTextures {
  const skin = new Uint8Array(WIDTH * HEIGHT * 4), sap = new Uint8Array(WIDTH * HEIGHT * 4), height = new Uint8Array(WIDTH * HEIGHT * 4)
  const byte = (v: number) => Math.round(hollowkingClamp(v) * 255)
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const i = (y * WIDTH + x) * 4, across = x / (WIDTH - 1) * 2 - 1, along = y / (HEIGHT - 1), a = Math.abs(across)
    const v = vein(across, along)
    const cloud = hollowkingNoise(across * 3.2 + 4, along * 7) - 0.5, grain = hollowkingNoise(across * 22, along * 44) - 0.5
    const pores = hollowkingNoise(across * 60 + 9, along * 120) - 0.5
    // Freckled toward the throat, like a carnivorous bloom.
    const spot = hollowkingEase((hollowkingNoise(across * 17 + 17, along * 30 + 5) - 0.68) * 9) * (1 - hollowkingEase((along - 0.55) / 0.3))
    const margin = hollowkingEase((a - 0.8) / 0.18)
    const shade = 0.74 + cloud * 0.42 + grain * 0.16 + pores * 0.1 - spot * 0.2 - margin * 0.26
    const halo = v * 0.5
    skin[i] = byte(shade + halo * 0.45 + margin * 0.06)
    skin[i + 1] = byte(shade * (0.86 - margin * 0.1) + halo * 0.25)
    skin[i + 2] = byte(shade * (0.95 - margin * 0.18) + halo * 0.3)
    skin[i + 3] = 255
    const glow = Math.pow(v, 1.6) * (0.65 + hollowkingNoise(along * 26, across * 5) * 0.7)
    sap[i] = sap[i + 1] = sap[i + 2] = byte(glow); sap[i + 3] = 255
    const relief = 0.55 + cloud * 0.25 + grain * 0.3 + pores * 0.25 - v * 0.28 + spot * 0.12
    height[i] = height[i + 1] = height[i + 2] = byte(relief); height[i + 3] = 255
  }
  return { skin: texture(THREE, skin, true), sap: texture(THREE, sap, false), height: texture(THREE, height, false) }
}

/** A soft round glow for sprites. */
export function blackbloomGlowTexture(THREE: T, size = 64): Three.DataTexture {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, d = Math.hypot(x / (size - 1) - 0.5, y / (size - 1) - 0.5) * 2
    data[i] = data[i + 1] = data[i + 2] = 255
    data[i + 3] = Math.round(Math.pow(Math.max(0, 1 - d), 2.2) * 255)
  }
  const made = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearFilter
  made.needsUpdate = true
  return made
}
