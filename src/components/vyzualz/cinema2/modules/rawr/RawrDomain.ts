import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * RAWR: a T-Rex holding a jungle clearing. It prowls, turns on the lens, and on a drop or major impact lunges in and snaps its jaws shut
 * on the beat. World units; the floor is y = 0, the clearing is centred on the origin and the front view looks toward -Z.
 */
export const CINEMA2_RAWR_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('rawr-clearing')
export const RAWR_PRESET_KEY = 'drmvyz.cinema2.rawr'
export const RAWR_TREX_ASSET_ID = 'cinema2-rawr-trex'
export const RAWR_BANYAN_ASSET_ID = 'cinema2-rawr-banyan'
export const RAWR_FOLIAGE_ASSET_ID = 'cinema2-rawr-foliage'

/** The T-Rex file is about 1.2 units tall; this makes it tower over the camera. */
export const RAWR_TREX_SCALE = 3.4
export const RAWR_GROUPS = 6
export const RAWR_FOV = 40
export const RAWR_FOV_RANGE = { min: 30, max: 55 } as const
/** Height of the point every camera view looks at (the T-Rex's chest and head). */
export const RAWR_LOOK_HEIGHT = 3

export const RAWR_VIEWS = {
  eye: { label: 'Eye to Eye', azimuth: 0, elevation: 3, radius: 14 },
  ground: { label: 'Ground Level', azimuth: -22, elevation: -10, radius: 12 },
  flank: { label: 'Flank', azimuth: 56, elevation: 6, radius: 16 },
  canopy: { label: 'Canopy', azimuth: 26, elevation: 27, radius: 18 },
  jaws: { label: 'Jaws', azimuth: 9, elevation: 1, radius: 10 },
} as const
export type RawrView = keyof typeof RAWR_VIEWS
export const RAWR_VIEW_KEYS = Object.keys(RAWR_VIEWS) as RawrView[]

export const RAWR_PATTERNS = [
  { value: 'prowl', label: 'Prowl' }, { value: 'stare', label: 'Stare Down' }, { value: 'snaps', label: 'Snap Series' },
  { value: 'roar', label: 'Roar' }, { value: 'sweep', label: 'Head Sweep' }, { value: 'hunt', label: 'Low Hunt' },
  { value: 'flank', label: 'Side Glare' }, { value: 'charge', label: 'Charge' },
] as const
export type RawrPattern = (typeof RAWR_PATTERNS)[number]['value']
export const RAWR_PATTERN_CYCLE: readonly RawrPattern[] = ['prowl', 'stare', 'hunt', 'sweep', 'snaps', 'flank', 'roar', 'charge']

/** Which musical moments make it chomp. */
export const RAWR_CHOMP_MODES = [
  { value: 'impacts', label: 'Drops & Major Impacts' }, { value: 'drops', label: 'Drops Only' }, { value: 'phrases', label: 'Every Phrase' },
] as const
export type RawrChompMode = (typeof RAWR_CHOMP_MODES)[number]['value']

export const RAWR_LIGHTS = [{ value: 'dusk', label: 'Dusk' }, { value: 'day', label: 'Day' }] as const
export type RawrLight = (typeof RAWR_LIGHTS)[number]['value']

/**
 * Bites in the T-Rex's one animation clip, in seconds of the clip: where the jaws start to open and where they shut. `big` is the long
 * wind-up used for drops; the three short ones make the Snap Series.
 */
export const RAWR_BITES = {
  big: { from: 0.17, shut: 1.5 },
  snaps: [{ from: 1.66, shut: 2.1 }, { from: 2.26, shut: 2.7 }, { from: 2.93, shut: 3.37 }],
} as const
/** The calm part of the clip (jaws nearly shut); played back and forth so it has no seam. */
export const RAWR_PROWL = { from: 3.8, to: 10.8 } as const
/** Clip times with the jaws wide and closed: the roar is blended from the difference. */
export const RAWR_JAW = { open: 1.93, closed: 10.8 } as const

/** Beats the big chomp winds up over. */
export const RAWR_WINDUP_BEATS = 3
/** Seconds the jaws stay shut at the lens, then take to pull back. */
export const RAWR_HOLD_SEC = 0.16
export const RAWR_RELEASE_SEC = 0.7

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const RAWR_PALETTE = {
  sun: hex('ffc27a'), haze: hex('41604a'), canopy: hex('b9e59a'), ground: hex('d8d2b4'), rim: hex('6fd6c2'), pollen: hex('ffe08a'),
}
export type RawrPalette = typeof RAWR_PALETTE

/** A fixed pseudo-random number in 0..1 for an index: the jungle is laid out the same way every time. */
export function rawrHash(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}
