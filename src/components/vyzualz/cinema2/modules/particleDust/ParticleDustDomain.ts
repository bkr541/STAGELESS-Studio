import type { BufferGeometry } from 'three'
import { cinema2GrainSeed, cinema2DustCycle } from '../../model/Cinema2UserModelFormDust'
import { PARTICLE_DUST_GLYPH_METRICS } from './ParticleDustGlyphs'
import { resolveCinema2SayItTextLayout, type Cinema2SayItLayoutOptions, type Cinema2SayItTextInput, type Cinema2SayItTextLayout } from '../sayIt/Cinema2SayItTextLayout'

export const PARTICLE_DUST_PATTERNS = [
  { value: 'dispersal', label: 'Dispersal' }, { value: 'updraft', label: 'Updraft' },
  { value: 'dust-globe', label: 'Dust Globe' }, { value: 'split-stream', label: 'Split Stream' },
  { value: 'curl-current', label: 'Curl Current' }, { value: 'gravity-well', label: 'Gravity Well' },
] as const
export const PARTICLE_DUST_EXTENT = 3.4
/** The typed text is drawn at twice the shared typography fit; its dust flow scales with it. A 3D model keeps the base extent. */
export const PARTICLE_DUST_TEXT_SCALE = 2
export function resolveParticleDustLayout(input: Cinema2SayItTextInput, options: Readonly<Cinema2SayItLayoutOptions>): Readonly<Cinema2SayItTextLayout> {
  // The shared layout shrinks text to fit its box, which would cancel Text Scale. Fit at scale 1, then apply the user's scale.
  const layout = resolveCinema2SayItTextLayout(input, { ...options, glyphScale: 1 }, PARTICLE_DUST_GLYPH_METRICS)
  const k = PARTICLE_DUST_TEXT_SCALE * (Number.isFinite(options.glyphScale) ? Math.max(.35, Math.min(1.5, options.glyphScale)) : 1)
  return Object.freeze({ ...layout, width: layout.width * k, height: layout.height * k, glyphs: Object.freeze(layout.glyphs.map(glyph => Object.freeze({
    ...glyph, scale: glyph.scale * k, position: Object.freeze([glyph.position[0] * k, glyph.position[1] * k, glyph.position[2] * k] as const),
  }))) })
}
export function particleDustCycle(beats: number, seconds: number, motion: number, active: boolean) {
  const cycle = cinema2DustCycle(beats, seconds * 2)
  return { ...cycle, dissolve: active && motion > 0 ? cycle.dissolve : 0, spread: active ? cycle.spread * motion : 0 }
}

/** Area-weighted deterministic barycentric samples, including bevels and sides.
 * Computed only when a glyph geometry first appears; never sample triangle vertices alone. */
export function sampleParticleDustSurface(geometry: BufferGeometry, count = 1024): Float32Array {
  const position = geometry.getAttribute('position'), index = geometry.index
  const triangles = Math.floor((index?.count ?? position.count) / 3)
  const areas = new Float64Array(triangles)
  const vertex = (i: number) => index ? index.getX(i) : i
  let total = 0
  for (let t = 0; t < triangles; t++) {
    const a = vertex(t * 3), b = vertex(t * 3 + 1), c = vertex(t * 3 + 2)
    const ab = [position.getX(b) - position.getX(a), position.getY(b) - position.getY(a), position.getZ(b) - position.getZ(a)]
    const ac = [position.getX(c) - position.getX(a), position.getY(c) - position.getY(a), position.getZ(c) - position.getZ(a)]
    total += Math.hypot(ab[1]! * ac[2]! - ab[2]! * ac[1]!, ab[2]! * ac[0]! - ab[0]! * ac[2]!, ab[0]! * ac[1]! - ab[1]! * ac[0]!) / 2
    areas[t] = total
  }
  if (!(total > 0)) return new Float32Array(0)
  const points = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const area = cinema2GrainSeed(i * 3) * total
    let low = 0, high = triangles - 1
    while (low < high) { const mid = (low + high) >>> 1; if (areas[mid]! < area) low = mid + 1; else high = mid }
    const a = vertex(low * 3), b = vertex(low * 3 + 1), c = vertex(low * 3 + 2)
    const u = Math.sqrt(cinema2GrainSeed(i * 3 + 1)), v = cinema2GrainSeed(i * 3 + 2)
    points[i * 3] = position.getX(a) * (1 - u) + position.getX(b) * u * (1 - v) + position.getX(c) * u * v
    points[i * 3 + 1] = position.getY(a) * (1 - u) + position.getY(b) * u * (1 - v) + position.getY(c) * u * v
    points[i * 3 + 2] = position.getZ(a) * (1 - u) + position.getZ(b) * u * (1 - v) + position.getZ(c) * u * v
  }
  return points
}
