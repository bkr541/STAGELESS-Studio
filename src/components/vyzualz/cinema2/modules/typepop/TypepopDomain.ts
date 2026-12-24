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
  front: { label: 'Head On', position: [0, 0, TYPEPOP_DISTANCE], target: [0, 0, 0] },
  low: { label: 'From the Floor', position: [0, -7, 10.6], target: [0, .6, .5] },
  high: { label: 'Overhead', position: [0, 8.6, 13.4], target: [0, -.6, 0] },
  left: { label: 'Left Side', position: [-8.4, .8, 10.8], target: [.4, 0, .8] },
  right: { label: 'Right Close-Up', position: [5.4, -1.8, 9.4], target: [.4, 0, 1.6] },
} as const
export type TypepopView = keyof typeof TYPEPOP_VIEWS
export const TYPEPOP_VIEW_KEYS = Object.keys(TYPEPOP_VIEWS) as TypepopView[]

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
export function typepopPatternWeights(pattern: TypepopPattern, previous: TypepopPattern, blend: number, from?: readonly number[]): number[] {
  const t = clamp01(blend), k = t * t * (3 - 2 * t)
  return TYPEPOP_PATTERNS.map(({ value }, i) => (1 - k) * (from?.[i] ?? (value === previous ? 1 : 0)) + (value === pattern ? k : 0))
}
