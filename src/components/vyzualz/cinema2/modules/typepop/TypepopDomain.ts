import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_TYPEPOP_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('typepop-native')
export const TYPEPOP_PRESET_KEY = 'drmvyz.cinema2.typepop'
export const TYPEPOP_PATTERNS = [
  { value: 'pistons', label: 'Pistons' },
  { value: 'shockwave', label: 'Shockwave' },
  { value: 'equalizer', label: 'Equalizer' },
  { value: 'cascade', label: 'Cascade' },
  { value: 'vortex', label: 'Vortex' },
  { value: 'typewriter', label: 'Typewriter' },
  { value: 'breathe', label: 'Breathe' },
  { value: 'sparks', label: 'Sparks' },
] as const
export type TypepopPattern = typeof TYPEPOP_PATTERNS[number]['value']
export const TYPEPOP_PALETTE = {
  background: [.008, .006, .03, 1], body: [.1, .1, .17, 1], primary: [.25, .95, 1, 1],
  secondary: [.48, .26, 1, 1], accent: [1, .18, .66, 1], pool: [.2, .38, 1, 1],
} as const
export type TypepopColor = keyof typeof TYPEPOP_PALETTE

/** A wide lens close to the wall, so the long sides of the blocks fan out from the middle. */
export const TYPEPOP_FOV = 55
export const TYPEPOP_DISTANCE = 13
/** How far the hero stands out of the wall, in local units. Its size on screen comes from being nearer the lens. */
export const TYPEPOP_HERO_PUSH = 1.5
/** Gently angled on purpose: a user model is always seen from its front. */
export const TYPEPOP_VIEWS = {
  front: { label: 'Front', position: [0, 0, TYPEPOP_DISTANCE] },
  low: { label: 'Low', position: [0, -3.2, 12.6] },
  high: { label: 'High', position: [0, 3.2, 12.6] },
  left: { label: 'Left', position: [-3.4, .3, 12.6] },
  right: { label: 'Right', position: [3.4, .3, 12.6] },
} as const
export type TypepopView = keyof typeof TYPEPOP_VIEWS
export const TYPEPOP_VIEW_KEYS = Object.keys(TYPEPOP_VIEWS) as TypepopView[]

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
export function typepopPatternWeights(pattern: TypepopPattern, previous: TypepopPattern, blend: number, from?: readonly number[]): number[] {
  const t = clamp01(blend), k = t * t * (3 - 2 * t)
  return TYPEPOP_PATTERNS.map(({ value }, i) => (1 - k) * (from?.[i] ?? (value === previous ? 1 : 0)) + (value === pattern ? k : 0))
}
