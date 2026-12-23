import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * TYPEFAULT: typed words as heavy extruded letters that have fallen into a basalt fault and come to rest against things. World units; the
 * floor is y = 0. Each camera view is its own arrangement of the same word, authored facing its camera and then turned by the view's azimuth.
 */
export const CINEMA2_TYPEFAULT_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('typefault-stage')
export const TYPEFAULT_PRESET_KEY = 'drmvyz.cinema2.typefault'

/** Cap height, extrusion depth and edge bevel of a letter at size 1. */
export const TF_CAP = 5
export const TF_DEPTH = 1
export const TF_BEVEL = 0.09
export const TF_MAX_LETTERS = 12
/** Light bars along the floor, and the left-to-right groups the background blocks light in (also the twelve pitch classes). */
export const TF_FLOOR_BARS = 11
export const TF_BLOCK_GROUPS = 12
export const TF_DEFAULT_TEXT = 'TYPEFAULT'
export const TF_FOV = 32
export const TF_FOV_RANGE = { min: 24, max: 46 } as const

export type TypefaultView = 'rupture' | 'impact' | 'aftershock' | 'faultline' | 'undercut' | 'overlook'
export interface TypefaultViewSpec { label: string; azimuth: number; elevation: number; distance: number; targetY: number }
export const TYPEFAULT_VIEWS: Readonly<Record<TypefaultView, TypefaultViewSpec>> = {
  rupture: { label: 'Rupture', azimuth: -32, elevation: 9, distance: 28, targetY: 4.4 },
  impact: { label: 'Impact', azimuth: 34, elevation: 3, distance: 27, targetY: 4.8 },
  aftershock: { label: 'Aftershock', azimuth: 142, elevation: 34, distance: 32, targetY: 2.8 },
  faultline: { label: 'Faultline', azimuth: 0, elevation: 14, distance: 28, targetY: 4.2 },
  undercut: { label: 'Undercut', azimuth: 78, elevation: 1, distance: 26, targetY: 5 },
  overlook: { label: 'Overlook', azimuth: -112, elevation: 46, distance: 33, targetY: 2 },
}
export const TYPEFAULT_VIEW_KEYS = Object.keys(TYPEFAULT_VIEWS) as TypefaultView[]

export function typefaultViewPose(view: TypefaultView): { position: [number, number, number]; target: [number, number, number] } {
  const { azimuth, elevation, distance, targetY } = TYPEFAULT_VIEWS[view]
  const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180
  return { position: [Math.sin(a) * Math.cos(e) * distance, targetY + Math.sin(e) * distance, Math.cos(a) * Math.cos(e) * distance], target: [0, targetY, 0] }
}
/** Which authored view a live camera is at (the camera drifts and eases, so the nearest wins). */
export function typefaultNearestView(position: readonly number[]): TypefaultView {
  let best: TypefaultView = 'rupture', distance = Infinity
  for (const view of TYPEFAULT_VIEW_KEYS) {
    const p = typefaultViewPose(view).position
    const d = (p[0] - position[0]!) ** 2 + (p[1] - position[1]!) ** 2 + (p[2] - position[2]!) ** 2
    if (d < distance) { distance = d; best = view }
  }
  return best
}

export const TYPEFAULT_PATTERNS = [
  { value: 'faultline', label: 'Faultline' }, { value: 'relay', label: 'Relay' }, { value: 'spell', label: 'Spell Out' },
  { value: 'counter', label: 'Counter Strike' }, { value: 'surge', label: 'Center Surge' }, { value: 'shatter', label: 'Shatter' },
  { value: 'ignition', label: 'Ignition' }, { value: 'spectrum', label: 'Spectrum Stack' },
] as const
export type TypefaultPattern = (typeof TYPEFAULT_PATTERNS)[number]['value']
export const TYPEFAULT_PATTERN_CYCLE: readonly TypefaultPattern[] = ['faultline', 'relay', 'counter', 'spell', 'surge', 'spectrum', 'shatter', 'ignition']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const TYPEFAULT_PALETTE = {
  background: hex('04060b'), basalt: hex('2a2f36'), support: hex('3b414a'), face: hex('64717b'), light: hex('eef5ff'),
  steel: hex('8795a1'), bronze: hex('b68c58'), fault: hex('ffac5c'), key: hex('e6efff'), rim: hex('7e9dff'),
}
export type TypefaultPalette = typeof TYPEFAULT_PALETTE

export function typefaultHash(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}
