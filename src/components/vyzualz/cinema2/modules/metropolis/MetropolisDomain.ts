import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * METROPOLIS: a night city that builds itself floor by floor around a slowly orbiting low camera, with giant screens for the user's
 * media and condensed neon typography running up its towers. Native Y-up, metres: the ground is y 0, the city is centred on the origin
 * and the camera views look toward -Z, so +X is screen right.
 */
export const CINEMA2_METROPOLIS_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('metropolis-native')
export const METROPOLIS_PRESET_KEY = 'drmvyz.cinema2.metropolis'

export type MetroVec = readonly [number, number, number]

/** Storey height: construction lands one floor at a time, and the vertical LED runs are cut to it. */
export const METRO_FLOOR = 3.2
/** A rise this high means "finished": nothing is clipped and no construction front shows. */
export const METRO_BUILT = 999
/** Most towers one city may have (the size of the shaders' per-tower arrays). Slot 0 is the ground, always built. */
export const METRO_MAX_TOWERS = 32
export const METRO_SCREEN_COUNT = 4
export const METRO_SIGN_COUNT = 3
export const METRO_PANEL_COUNT = METRO_SCREEN_COUNT + METRO_SIGN_COUNT

/** The five camera views (position, target, vertical FOV). All sit low and look up except Skyline. */
export const METROPOLIS_VIEWS = {
  poster: { position: [0, 1.8, 36], target: [0, 17.5, 0], fov: 62 },
  street: { position: [-8, 1.3, 27], target: [2.5, 20, -4], fov: 68 },
  corner: { position: [17, 2.4, 29], target: [-5, 19, -3], fov: 58 },
  skyline: { position: [0, 13, 60], target: [0, 24, -8], fov: 48 },
  vertigo: { position: [3, 1.1, 20], target: [-1.5, 30, -5], fov: 74 },
} as const satisfies Record<string, { position: MetroVec; target: MetroVec; fov: number }>
export const METROPOLIS_CAMERA_BOUNDS = { min: [-24, 0.7, 14], max: [24, 20, 66] } as const

export const METROPOLIS_PATTERNS = [
  { value: 'skyline', label: 'Skyline' },
  { value: 'ascend', label: 'Ascend' },
  { value: 'relay', label: 'Relay' },
  { value: 'sweep', label: 'Sweep' },
  { value: 'grid', label: 'Grid' },
  { value: 'spire', label: 'Spire Fall' },
  { value: 'overload', label: 'Overload' },
] as const
export type MetroPattern = (typeof METROPOLIS_PATTERNS)[number]['value']

export const METROPOLIS_BUILD_MODES = [
  { value: 'cycle', label: 'Build and Rebuild' },
  { value: 'built', label: 'Always Built' },
] as const
export const METROPOLIS_BUILD_LENGTHS = [
  { value: '8', label: '8 bars' }, { value: '16', label: '16 bars' }, { value: '32', label: '32 bars' },
] as const

export const METROPOLIS_SCHEMES = [
  { value: 'ember', label: 'Ember' },
  { value: 'cobalt', label: 'Cobalt' },
  { value: 'violet', label: 'Violet' },
  { value: 'acid', label: 'Acid' },
  { value: 'mono', label: 'Mono White' },
  { value: 'custom', label: 'Custom' },
] as const
export type MetroScheme = (typeof METROPOLIS_SCHEMES)[number]['value']

export type MetroRole = 'neon' | 'type'
export type MetroColors = Record<MetroRole, Cinema2Color>
const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** Colours in sRGB: `neon` lights the city, `type` the typography. Ember is the owner's reference poster. */
export const METROPOLIS_SCHEME_COLORS: Readonly<Record<Exclude<MetroScheme, 'custom'>, Readonly<MetroColors>>> = {
  ember: { neon: hex('ff2e0e'), type: hex('ff4d14') },
  cobalt: { neon: hex('1f6bff'), type: hex('46c8ff') },
  violet: { neon: hex('8a2bff'), type: hex('ff3fd0') },
  acid: { neon: hex('2fe06a'), type: hex('c8ff2e') },
  mono: { neon: hex('dfe6ff'), type: hex('ffffff') },
}
export const METROPOLIS_PALETTE = { background: hex('03040a'), ...METROPOLIS_SCHEME_COLORS.ember } as const
export type MetroPalette = { -readonly [K in keyof typeof METROPOLIS_PALETTE]: Cinema2Color }

/** What the three signs read when their text fields are left empty: the city's name, then two fixed lines. */
export const METROPOLIS_SIGN_FALLBACK = ['ASCENSION', 'METROPOLIS', 'AFTER DARK'] as const
export const METROPOLIS_SIGN_MAX = 18
export function metropolisSignText(value: unknown, index: number) {
  const typed = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, METROPOLIS_SIGN_MAX) : ''
  return (typed || METROPOLIS_SIGN_FALLBACK[index]!).toUpperCase()
}
