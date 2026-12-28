import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/** WING IT's fixed data: the four butterfly species, the flight patterns, the camera views and the palette. No runtime state. */
export const WING_IT_PRESET_KEY = 'drmvyz.cinema2.wing-it'
export const CINEMA2_WING_IT_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('wing-it-swarm')

/** Species order matches the built asset. Each one answers to one kind of sound. */
export const WING_IT_SPECIES = ['space', 'vocals', 'melodic', 'highs'] as const
export type WingItSpecies = (typeof WING_IT_SPECIES)[number]
export const WING_IT_ASSET_NODES: Readonly<Record<WingItSpecies, string>> = { space: 'Space', vocals: 'Vocals', melodic: 'Melodic', highs: 'Highs' }

/** Each species is split into this many voices. A recurring motif always belongs to the same voice. */
export const WING_IT_VOICES = 4
/** At least this many butterflies are always in the air. */
export const WI_MIN_BUTTERFLIES = 40
export const WI_DEFAULT_BUTTERFLIES = 52
export const WI_MAX_BUTTERFLIES = 72
/** Extra places for the ones arriving and leaving while the full count stays in the air. */
export const WI_SPARES = 16
export const WI_POOL = WI_MAX_BUTTERFLIES + WI_SPARES

export const WING_IT_FOV = 36
export const WING_IT_FOV_RANGE = { min: 28, max: 50 } as const

export type WingItPattern = 'free-flight' | 'migration' | 'vortex' | 'species-rings' | 'bloom' | 'cascade' | 'murmuration' | 'mandala'
export const WING_IT_PATTERNS: readonly { value: WingItPattern; label: string }[] = [
  { value: 'free-flight', label: 'Free Flight' }, { value: 'migration', label: 'Migration' }, { value: 'vortex', label: 'Vortex' },
  { value: 'species-rings', label: 'Species Rings' }, { value: 'bloom', label: 'Bloom' }, { value: 'cascade', label: 'Cascade' },
  { value: 'murmuration', label: 'Murmuration' }, { value: 'mandala', label: 'Mandala' },
]
export const WING_IT_PATTERN_CYCLE: readonly WingItPattern[] = ['free-flight', 'vortex', 'migration', 'bloom', 'murmuration', 'species-rings', 'cascade', 'mandala']

export type WingItView = 'front' | 'left' | 'high' | 'low' | 'inside'
export const WING_IT_VIEWS: Readonly<Record<WingItView, { position: readonly [number, number, number]; target: readonly [number, number, number] }>> = {
  front: { position: [0, 0, 0], target: [0, 0, -13] },
  left: { position: [-3.2, 0.4, 0], target: [0.3, 0, -13] },
  high: { position: [1.2, 3.2, 0.2], target: [0, -0.4, -13] },
  low: { position: [-1, -3, 0.2], target: [0, 0.4, -13] },
  inside: { position: [0.4, 0.2, -4.5], target: [0, 0, -15] },
}
export const WING_IT_CAMERA_BOUNDS = { min: [-4.5, -4, -6], max: [4.5, 4, 3] } as const

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** The species colours are the source models' own light colours, as displayed. */
export const WING_IT_PALETTE = {
  background: hex('05070d'), space: hex('ff3650'), vocals: hex('36e0ff'), melodic: hex('dd82ff'), highs: hex('ffd878'),
}
export type WingItPalette = typeof WING_IT_PALETTE

/** A stable number in [0, 1) for an index and a salt: the same butterfly always gets the same traits. */
export const wingItRandom = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return value - Math.floor(value)
}
export const wingItHash = (text: string) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export const wingItSpeciesOf = (index: number) => index % WING_IT_SPECIES.length
export const wingItVoiceOf = (index: number) => Math.floor(index / WING_IT_SPECIES.length) % WING_IT_VOICES

/** A place in the frame: u and v run -1..1 across the picture, d is the distance from the front camera. */
export interface WingItPlace { u: number; v: number; d: number; wraps: number }
const TAU = Math.PI * 2
const frac = (value: number) => value - Math.floor(value)
const GOLDEN = 0.618033988749895

/** An even, unclumped spread of homes across the frame and through its depth: a shuffled, jittered grid, so the species mix. */
function scatter(index: number, out: WingItPlace) {
  const cell = (index * 37) % WI_POOL, column = cell % 11, row = Math.floor(cell / 11)
  out.u = ((column + 0.15 + 0.7 * wingItRandom(index, 21)) / 11 * 2 - 1) * 0.94
  out.v = ((row + 0.15 + 0.7 * wingItRandom(index, 22)) / 8 * 2 - 1) * 0.86
  out.d = 9 + wingItRandom(index, 23) ** 0.8 * 14
}

/** Where butterfly `index` belongs in a pattern after `phase` beats of flight. Pure: the same inputs give the same place. */
export function wingItPlace(pattern: WingItPattern, index: number, phase: number, out: WingItPlace): WingItPlace {
  const species = wingItSpeciesOf(index), a = wingItRandom(index, 1), b = wingItRandom(index, 2)
  out.wraps = 0
  scatter(index, out)
  switch (pattern) {
    case 'free-flight': return out
    case 'migration': {
      const travel = frac(0.13 + index * GOLDEN) + phase * (0.018 + 0.012 * a)
      out.wraps = Math.floor(travel)
      out.u = frac(travel) * 2.9 - 1.45
      out.v = out.v * 0.8 + 0.16 * Math.sin(out.u * 2.6 + species * 1.7)
      return out
    }
    case 'vortex': {
      const radius = 0.16 + 0.86 * Math.sqrt(frac(index * GOLDEN))
      const angle = index * 2.39996 + phase * (0.05 + 0.09 * (1.1 - radius))
      out.u = Math.cos(angle) * radius * 0.82
      out.v = Math.sin(angle) * radius * 0.86
      out.d = 9 + radius * 7 + 3 * b
      return out
    }
    case 'species-rings': {
      const radius = 0.3 + species * 0.21
      const angle = Math.floor(index / 4) * 2.39996 + phase * 0.055 * (species % 2 ? -1 : 1)
      out.u = Math.cos(angle) * radius * 0.92
      out.v = Math.sin(angle) * radius
      out.d = 12 + species * 0.9 + b
      return out
    }
    case 'bloom': {
      const angle = index * 2.39996 + phase * 0.02
      const petal = 0.62 + 0.45 * Math.abs(Math.cos(angle * 2.5 - phase * 0.04))
      const radius = petal * (0.42 + 0.58 * frac(index * 0.754877666246693))
      out.u = Math.cos(angle) * radius * 0.85
      out.v = Math.sin(angle) * radius * 0.96
      out.d = 11 + (1 - radius) * 3 + b
      return out
    }
    case 'cascade': {
      const column = index % 9
      const travel = frac(index * GOLDEN) + phase * (0.02 + 0.01 * ((column % 3) / 2))
      out.wraps = Math.floor(travel)
      out.u = (column / 8) * 1.8 - 0.9 + 0.05 * Math.sin(phase * 0.21 + index)
      out.v = frac(travel) * 2.8 - 1.4
      return out
    }
    case 'murmuration': {
      const lag = phase * 0.075 - a * 1.4
      out.u = 0.42 * Math.sin(lag) + (a - 0.5) * 0.9 + 0.12 * Math.sin(lag * 2.3 + index)
      out.v = 0.34 * Math.sin(lag * 1.7 + 1) + (b - 0.5) * 0.85
      out.d = 11 + 4 * Math.sin(lag * 0.6 + b * TAU) + 3 * b
      return out
    }
    case 'mandala': {
      const arm = index % 8, ring = Math.floor(index / 8)
      const angle = (arm / 8) * TAU + (ring % 2 ? TAU / 16 : 0) + phase * 0.018
      const radius = 0.18 + ring * 0.105
      out.u = Math.cos(angle) * radius * 0.86
      out.v = Math.sin(angle) * radius
      out.d = 13 + (ring % 3) * 0.5
      return out
    }
  }
}

export type WingItFormation = 'ring' | 'chevron' | 'spiral' | 'wave'
export const WING_IT_FORMATIONS: readonly WingItFormation[] = ['ring', 'chevron', 'spiral', 'wave']

/** The shape a motif draws with its butterflies: member `n` of `count`, around the centre (cu, cv). */
export function wingItFormationPlace(shape: WingItFormation, n: number, count: number, cu: number, cv: number, phase: number, out: WingItPlace): WingItPlace {
  const t = count > 1 ? n / (count - 1) : 0.5
  out.wraps = 0
  if (shape === 'ring') {
    const angle = (n / Math.max(1, count)) * TAU + phase * 0.22
    out.u = cu + Math.cos(angle) * 0.4; out.v = cv + Math.sin(angle) * 0.66; out.d = 13
  } else if (shape === 'chevron') {
    const side = t - 0.5
    out.u = cu + side * 1.2; out.v = cv + 0.45 - Math.abs(side) * 1.7; out.d = 12.5 + Math.abs(side) * 2
  } else if (shape === 'spiral') {
    const angle = t * TAU * 1.6 + phase * 0.18
    out.u = cu + Math.cos(angle) * (0.1 + 0.42 * t); out.v = cv + Math.sin(angle) * (0.18 + 0.66 * t); out.d = 11.5 + t * 3
  } else {
    out.u = cu + (t - 0.5) * 1.45; out.v = cv + 0.36 * Math.sin(t * TAU * 1.5 + phase * 0.5); out.d = 13
  }
  return out
}
