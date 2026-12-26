import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { hollowkingEase, hollowkingNoise } from '../hollowking/HollowkingDomain'

/**
 * BRIARSTORM: a woodland clearing occupied by immense thorned vines that slash across it. There is no central object. World units are
 * metres, Y up, the ground is y = 0, the tangle stands round the origin and faces +Z (the establishing camera).
 */
export const CINEMA2_BRIARSTORM_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('briarstorm-native')
export const BRIARSTORM_PRESET_KEY = 'drmvyz.cinema2.briarstorm'

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** The reference package's swatches. */
export const BRIARSTORM_PALETTE = {
  bark: hex('15141b'), forest: hex('172c24'), violet: hex('9747ff'), magenta: hex('f52391'), spore: hex('d4acff'),
}
export type BriarstormPalette = typeof BRIARSTORM_PALETTE

export const BRIARSTORM_VIEWS = {
  establish: { label: 'Establishing', position: [-2.3, 5.5, 22] as const, target: [0, 4.1, 0] as const, fovDegrees: 33 },
  low: { label: 'Low Rake', position: [2.2, 1.5, 17.5] as const, target: [0, 4.2, 0] as const, fovDegrees: 47 },
  oblique: { label: 'Oblique Attack', position: [14, 6.4, 17] as const, target: [-0.5, 3.6, 0] as const, fovDegrees: 38 },
  overhead: { label: 'Overhead Reveal', position: [-4.5, 15.5, 14] as const, target: [0, 2.2, 0] as const, fovDegrees: 44 },
  thorn: { label: 'Thorn Line', position: [-10.5, 3.6, 12] as const, target: [-1.2, 3.9, 2.4] as const, fovDegrees: 40 },
} as const
export type BriarstormView = keyof typeof BRIARSTORM_VIEWS
export const BRIARSTORM_VIEW_KEYS = Object.keys(BRIARSTORM_VIEWS) as BriarstormView[]
export const BRIARSTORM_FOV_RANGE = { min: 24, max: 54 } as const
export const BRIARSTORM_CAMERA_BOUNDS = { min: [-16, 0.8, 9.5] as const, max: [18, 18, 32] as const }

export const BRIARSTORM_PATTERNS = [
  { value: 'dormant', label: 'Dormant Forest' }, { value: 'cross', label: 'Cross Slash' }, { value: 'volley', label: 'Thorn Volley' },
  { value: 'lash', label: 'Triple Lash' }, { value: 'uprising', label: 'Ground Uprising' }, { value: 'closure', label: 'Forest Closure' },
  { value: 'drift', label: 'Aftershock Drift' },
] as const
export type BriarstormPattern = (typeof BRIARSTORM_PATTERNS)[number]['value']
export const BRIARSTORM_PATTERN_CYCLE: readonly BriarstormPattern[] = ['dormant', 'cross', 'volley', 'lash', 'uprising', 'closure', 'drift']

export const BRIARSTORM_PHASES = ['intro', 'build', 'drop', 'peak', 'breakdown', 'groove'] as const
export type BriarstormPhase = (typeof BRIARSTORM_PHASES)[number]
/** What Auto Performance may choose in each phase of the music. */
export const BRIARSTORM_PHASE_PATTERNS: Readonly<Record<BriarstormPhase, readonly BriarstormPattern[]>> = {
  intro: ['dormant'], groove: ['cross', 'volley'], build: ['uprising', 'volley'], drop: ['cross', 'lash'], peak: ['lash', 'volley', 'cross'], breakdown: ['drift', 'dormant'],
}

/** Highest trigger level the music may reach. */
export const BRIARSTORM_LADDER = [
  { value: 'auto', label: 'Auto' }, { value: '1', label: 'L1 Sap and Spores' }, { value: '2', label: 'L2 Single Sweep' },
  { value: '3', label: 'L3 Paired Slash' }, { value: '4', label: 'L4 Multi Slash' }, { value: '5', label: 'L5 Closure' },
] as const

export const BRIARSTORM_QUANTIZE = [
  { value: 'off', label: 'Off' }, { value: 'beat', label: 'Beat' }, { value: 'eighth', label: 'Eighth' }, { value: 'sixteenth', label: 'Sixteenth' }, { value: 'auto', label: 'Auto' },
] as const

/** Which vine groups answer successive hits. */
export const BRIARSTORM_ALTERNATION = [{ value: 'sequence', label: 'Sequence' }, { value: 'sides', label: 'Left / Right' }, { value: 'opposing', label: 'Opposing' }] as const

/** Left front, right front, left middle, right middle, left rear, right rear. */
export const BRIARSTORM_GROUPS = 6
export const BRIARSTORM_VINES = 12
export const BRIARSTORM_LANES = 5
export const BRIARSTORM_WAVES = 4
/** Splinters thrown by a strike, from one fixed pool of 64. */
export const BRIARSTORM_BURSTS = 4
export const BRIARSTORM_SPLINTERS = 16

/** Height of the forest floor: nearly flat in the clearing, rolling away from it. */
export function briarstormGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const rolling = (hollowkingNoise(x * 0.15 + 27, z * 0.15 + 53) - 0.5) * 1.8 + (hollowkingNoise(x * 0.5 + 17, z * 0.5) - 0.5) * 0.45
  return rolling * hollowkingEase((r - 8) / 9) + (hollowkingNoise(x * 0.6 + 2, z * 0.6) - 0.5) * 0.24
}
