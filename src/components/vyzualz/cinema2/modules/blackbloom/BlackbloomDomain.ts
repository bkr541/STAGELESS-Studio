import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { hollowkingEase, hollowkingNoise } from '../hollowking/HollowkingDomain'

/**
 * BLACKBLOOM: a towering carnivorous flower in a corrupted forest. World units are metres, Y up, the ground under the flower is y = 0,
 * the stem rises from the origin and the mouth faces +Z (the establishing camera).
 */
export const CINEMA2_BLACKBLOOM_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('blackbloom-native')
export const BLACKBLOOM_PRESET_KEY = 'drmvyz.cinema2.blackbloom'

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** The reference package's swatches, plus a pale tone for the fangs. */
export const BLACKBLOOM_PALETTE = {
  plum: hex('45112e'), bark: hex('261b13'), moss: hex('213a28'), venom: hex('ff277b'), violet: hex('463154'), fang: hex('ddd0bc'),
}
export type BlackbloomPalette = typeof BLACKBLOOM_PALETTE

export const BLACKBLOOM_VIEWS = {
  establish: { label: 'Establishing', position: [-2, 5.4, 20.5] as const, target: [0, 4.9, 0] as const, fovDegrees: 35 },
  under: { label: 'Under Bloom', position: [1.6, 1.3, 17] as const, target: [0, 5.0, 0] as const, fovDegrees: 45 },
  oblique: { label: 'Oblique Lashing', position: [11.5, 6.6, 17.5] as const, target: [0, 4.7, 0] as const, fovDegrees: 39 },
  throat: { label: 'Throat Close', position: [-1.1, 5.2, 10.8] as const, target: [0, 5.2, 0] as const, fovDegrees: 33 },
  overlook: { label: 'Canopy Overlook', position: [-10.5, 11.8, 16] as const, target: [0, 4.3, 0] as const, fovDegrees: 40 },
} as const
export type BlackbloomView = keyof typeof BLACKBLOOM_VIEWS
export const BLACKBLOOM_VIEW_KEYS = Object.keys(BLACKBLOOM_VIEWS) as BlackbloomView[]
export const BLACKBLOOM_FOV_RANGE = { min: 24, max: 52 } as const
export const BLACKBLOOM_CAMERA_BOUNDS = { min: [-15, 0.8, 8] as const, max: [15, 16, 30] as const }

export const BLACKBLOOM_PATTERNS = [
  { value: 'bud', label: 'Closed Bud' }, { value: 'bite', label: 'Bite Bloom' }, { value: 'saw', label: 'Alternating Saw' },
  { value: 'volley', label: 'Thorn Volley' }, { value: 'vortex', label: 'Venom Vortex' }, { value: 'bloom', label: 'Full Bloom' }, { value: 'wilt', label: 'Wilt & Reset' },
] as const
export type BlackbloomPattern = (typeof BLACKBLOOM_PATTERNS)[number]['value']
export const BLACKBLOOM_PATTERN_CYCLE: readonly BlackbloomPattern[] = ['bud', 'vortex', 'bloom', 'bite', 'saw', 'volley', 'wilt']

export const BLACKBLOOM_PHASES = ['intro', 'build', 'drop', 'peak', 'breakdown', 'groove'] as const
export type BlackbloomPhase = (typeof BLACKBLOOM_PHASES)[number]
/** What Auto Performance may choose in each phase of the music. */
export const BLACKBLOOM_PHASE_PATTERNS: Readonly<Record<BlackbloomPhase, readonly BlackbloomPattern[]>> = {
  intro: ['bud'], groove: ['bite', 'volley', 'bloom'], build: ['vortex'], drop: ['bite', 'saw', 'volley'], peak: ['saw', 'volley', 'bite'], breakdown: ['wilt', 'bud'],
}

/** Highest trigger level the music may reach. */
export const BLACKBLOOM_LADDER = [
  { value: 'auto', label: 'Auto' }, { value: '1', label: 'L1 Sap and Flex' }, { value: '2', label: 'L2 Petal Bite' },
  { value: '3', label: 'L3 Alternating Bite' }, { value: '4', label: 'L4 Thorn Volley' }, { value: '5', label: 'L5 Full Bloom' },
] as const

export const BLACKBLOOM_PETALS = 8
export const BLACKBLOOM_TENDRILS = 6
export const BLACKBLOOM_WAVES = 4
/** Spore bursts from one fixed pool. */
export const BLACKBLOOM_BURSTS = 4
export const BLACKBLOOM_BURST_SPORES = 64
export const BLACKBLOOM_BURST_SECONDS = 1.6
/** Where the mouth sits above the ground. */
export const BLACKBLOOM_HEAD_HEIGHT = 5.2

/** The angle round the mouth of petal i: petal 0 points straight up and they run clockwise seen from the front. */
export const blackbloomPetalAngle = (i: number) => i / BLACKBLOOM_PETALS * Math.PI * 2

/** Height of the forest floor: a low mound where the stem goes in, rolling further out. */
export function blackbloomGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const rolling = (hollowkingNoise(x * 0.15 + 21, z * 0.15 + 13) - 0.5) * 1.7 + (hollowkingNoise(x * 0.5 + 3, z * 0.5) - 0.5) * 0.4
  const mound = 0.24 * Math.exp(-(r * r) / 10)
  return rolling * hollowkingEase((r - 3.5) / 9) + mound + (hollowkingNoise(x * 1.8, z * 1.8) - 0.5) * 0.1
}
