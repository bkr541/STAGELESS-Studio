import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { hollowkingEase, hollowkingNoise } from '../hollowking/HollowkingDomain'

/**
 * THORNWAKE: eight living root claws curving round a suspended organic seed in a forest clearing. World units are metres, Y up, the ground
 * is y = 0, the seed floats over the origin and the scene faces +Z (the establishing camera).
 */
export const CINEMA2_THORNWAKE_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('thornwake-native')
export const THORNWAKE_PRESET_KEY = 'drmvyz.cinema2.thornwake'

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** The reference package's swatches. */
export const THORNWAKE_PALETTE = {
  bark: hex('151e16'), moss: hex('3b5840'), earth: hex('453021'), sap: hex('e72c61'), pale: hex('ff91ba'),
}
export type ThornwakePalette = typeof THORNWAKE_PALETTE

export const THORNWAKE_VIEWS = {
  establish: { label: 'Establishing', position: [0, 5.3, 21] as const, target: [0, 3.9, 0] as const, fovDegrees: 33 },
  low: { label: 'Low Root', position: [-2.8, 1.3, 16] as const, target: [0, 4.2, 0] as const, fovDegrees: 46 },
  side: { label: 'Side Draw', position: [12.5, 6, 17] as const, target: [0, 3.8, 0] as const, fovDegrees: 40 },
  seed: { label: 'Seed Reveal', position: [0.9, 4.6, 11] as const, target: [0, 4, 0] as const, fovDegrees: 34 },
  canopy: { label: 'Canopy Claw', position: [-8, 13, 14.5] as const, target: [0, 3.4, 0] as const, fovDegrees: 42 },
} as const
export type ThornwakeView = keyof typeof THORNWAKE_VIEWS
export const THORNWAKE_VIEW_KEYS = Object.keys(THORNWAKE_VIEWS) as ThornwakeView[]
export const THORNWAKE_FOV_RANGE = { min: 24, max: 52 } as const
export const THORNWAKE_CAMERA_BOUNDS = { min: [-15, 0.8, 7.5] as const, max: [16, 16, 30] as const }

export const THORNWAKE_PATTERNS = [
  { value: 'dormancy', label: 'Seed Dormancy' }, { value: 'heartbeat', label: 'Heartbeat' }, { value: 'claws', label: 'Alternating Claws' },
  { value: 'volley', label: 'Thorn Volley' }, { value: 'convergence', label: 'Sap Convergence' }, { value: 'rupture', label: 'Seed Rupture' },
  { value: 'constrict', label: 'Constrict & Reset' },
] as const
export type ThornwakePattern = (typeof THORNWAKE_PATTERNS)[number]['value']
export const THORNWAKE_PATTERN_CYCLE: readonly ThornwakePattern[] = ['dormancy', 'heartbeat', 'claws', 'volley', 'convergence', 'rupture', 'constrict']

export const THORNWAKE_PHASES = ['intro', 'build', 'drop', 'peak', 'breakdown', 'groove'] as const
export type ThornwakePhase = (typeof THORNWAKE_PHASES)[number]
/** What Auto Performance may choose in each phase of the music. */
export const THORNWAKE_PHASE_PATTERNS: Readonly<Record<ThornwakePhase, readonly ThornwakePattern[]>> = {
  intro: ['dormancy'], groove: ['claws', 'heartbeat'], build: ['heartbeat', 'convergence'], drop: ['claws', 'volley'], peak: ['volley', 'claws'], breakdown: ['constrict', 'dormancy'],
}

/** Highest trigger level the music may reach. */
export const THORNWAKE_LADDER = [
  { value: 'auto', label: 'Auto' }, { value: '1', label: 'L1 Breath and Sap' }, { value: '2', label: 'L2 Single Root' },
  { value: '3', label: 'L3 Claw Strike' }, { value: '4', label: 'L4 Volley' }, { value: '5', label: 'L5 Rupture' },
] as const

/** The musical grid a strike may wait for, when the next line is close enough. */
export const THORNWAKE_QUANTIZE = [
  { value: 'off', label: 'Off' }, { value: 'beat', label: 'Beat' }, { value: 'eighth', label: 'Eighth' }, { value: 'sixteenth', label: 'Sixteenth' }, { value: 'auto', label: 'Auto' },
] as const

export const THORNWAKE_ROOTS_PER_SIDE = 4
export const THORNWAKE_ROOTS = THORNWAKE_ROOTS_PER_SIDE * 2
export const THORNWAKE_RIBS = 9
export const THORNWAKE_LANES = 5
export const THORNWAKE_WAVES = 4
/** The suspended seed: its centre height, the carapace's radii and how far a rib can hinge. */
export const THORNWAKE_SEED = { y: 3.9, rx: 1.5, ry: 1.75, rz: 1.45, hingeDegrees: 38 } as const

/** Radii of the space the seed needs, for a given opening (0..1): what the roots stay out of. */
export const thornwakeSeedSpace = (open: number) => [THORNWAKE_SEED.rx + 0.22 + open * 1.5, THORNWAKE_SEED.ry + 0.42 + open * 0.35, THORNWAKE_SEED.rz + 0.22 + open * 1.5] as const

/** Height of the forest floor: nearly flat in the clearing, rolling away from it. */
export function thornwakeGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const rolling = (hollowkingNoise(x * 0.15 + 63, z * 0.15 + 11) - 0.5) * 1.7 + (hollowkingNoise(x * 0.5 + 3, z * 0.5) - 0.5) * 0.4
  return rolling * hollowkingEase((r - 7) / 9) + (hollowkingNoise(x * 0.7 + 5, z * 0.7) - 0.5) * 0.18
}
