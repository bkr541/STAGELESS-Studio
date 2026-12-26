import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { hollowkingClamp, hollowkingEase, hollowkingNoise } from '../hollowking/HollowkingDomain'

/**
 * ROOTMAW: a predatory mouth of intertwined root jaws rising over a pit in a forest clearing. World units are metres, Y up, the ground
 * is y = 0, the maw stands on the origin and faces +Z (the establishing camera).
 */
export const CINEMA2_ROOTMAW_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('rootmaw-native')
export const ROOTMAW_PRESET_KEY = 'drmvyz.cinema2.rootmaw'

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** The reference package's swatches. */
export const ROOTMAW_PALETTE = {
  bark: hex('251b13'), forest: hex('233c2a'), char: hex('120a09'), sap: hex('ff2439'), wood: hex('98683a'),
}
export type RootmawPalette = typeof ROOTMAW_PALETTE

export const ROOTMAW_VIEWS = {
  establish: { label: 'Establishing', position: [0, 5.2, 21] as const, target: [0, 3.5, 0] as const, fovDegrees: 33 },
  low: { label: 'Low Bite', position: [0.9, 1.6, 16] as const, target: [0, 3.9, 0] as const, fovDegrees: 43 },
  quarter: { label: 'Three Quarter', position: [-11, 6, 18] as const, target: [0, 3.3, 0] as const, fovDegrees: 40 },
  pit: { label: 'Pit Reveal', position: [3.8, 13, 15] as const, target: [0, 2, -0.3] as const, fovDegrees: 44 },
  fang: { label: 'Fang Line', position: [8.2, 3.4, 10.5] as const, target: [0.9, 3.6, 0.3] as const, fovDegrees: 37 },
} as const
export type RootmawView = keyof typeof ROOTMAW_VIEWS
export const ROOTMAW_VIEW_KEYS = Object.keys(ROOTMAW_VIEWS) as RootmawView[]
export const ROOTMAW_FOV_RANGE = { min: 24, max: 52 } as const
export const ROOTMAW_CAMERA_BOUNDS = { min: [-15, 0.8, 7] as const, max: [15, 16, 30] as const }

export const ROOTMAW_PATTERNS = [
  { value: 'hidden', label: 'Hidden Hunger' }, { value: 'bite', label: 'Main Bite' }, { value: 'alternate', label: 'Alternating Maws' },
  { value: 'stutter', label: 'Fanged Stutter' }, { value: 'teeth', label: 'Ground Teeth' }, { value: 'swallow', label: 'Swallow & Emerge' }, { value: 'recovery', label: 'Root Recovery' },
] as const
export type RootmawPattern = (typeof ROOTMAW_PATTERNS)[number]['value']
export const ROOTMAW_PATTERN_CYCLE: readonly RootmawPattern[] = ['hidden', 'teeth', 'bite', 'alternate', 'stutter', 'swallow', 'recovery']

export const ROOTMAW_PHASES = ['intro', 'build', 'drop', 'peak', 'breakdown', 'groove'] as const
export type RootmawPhase = (typeof ROOTMAW_PHASES)[number]
/** What Auto Performance may choose in each phase of the music. */
export const ROOTMAW_PHASE_PATTERNS: Readonly<Record<RootmawPhase, readonly RootmawPattern[]>> = {
  intro: ['hidden'], groove: ['bite', 'alternate', 'swallow'], build: ['teeth'], drop: ['bite', 'alternate', 'stutter'], peak: ['stutter', 'bite', 'alternate'], breakdown: ['recovery', 'hidden'],
}

/** Highest trigger level the music may reach. */
export const ROOTMAW_LADDER = [
  { value: 'auto', label: 'Auto' }, { value: '1', label: 'L1 Sap and Embers' }, { value: '2', label: 'L2 Partial Bite' },
  { value: '3', label: 'L3 Full Bite' }, { value: '4', label: 'L4 Stutter and Eruption' }, { value: '5', label: 'L5 Swallow' },
] as const

/** Upper right, upper left, lower right, lower left. */
export const ROOTMAW_JAWS = 4
export const ROOTMAW_BANKS = 4
export const ROOTMAW_TENDRILS = 10
export const ROOTMAW_WAVES = 4
/** Splinters thrown by a bite, from one fixed pool. */
export const ROOTMAW_DEBRIS_BURSTS = 4
export const ROOTMAW_DEBRIS_PIECES = 22
export const ROOTMAW_PIT = { z: -0.5, radius: 4.1 } as const

/** How far out from the middle of the pit a spot is. */
export const rootmawPitDistance = (x: number, z: number) => Math.hypot(x, z - ROOTMAW_PIT.z)

/** Distance from the middle of the pit, and how far the floor has to drop there to stay under the basin. */
const UNDER_BASIN: readonly (readonly [number, number])[] = [[1.5, 6], [2.3, 3.2], [3, 2.1], [3.45, 1.1], [4, 0.45], [4.65, 0]]
function underBasin(r: number) {
  if (r >= 4.65) return 0
  const next = UNDER_BASIN.findIndex(([at]) => at >= r)
  if (next <= 0) return UNDER_BASIN[0]![1]
  const [a, deep] = UNDER_BASIN[next - 1]!, [b, shallow] = UNDER_BASIN[next]!
  return deep + (shallow - deep) * (r - a) / (b - a)
}

/** Height of the forest floor: rolling away from the clearing, and dropping away under the pit's basin. */
export function rootmawGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const rolling = (hollowkingNoise(x * 0.15 + 41, z * 0.15 + 7) - 0.5) * 1.7 + (hollowkingNoise(x * 0.5 + 9, z * 0.5) - 0.5) * 0.4
  const floor = rolling * hollowkingEase((r - 7) / 9) + (hollowkingNoise(x * 1.8, z * 1.8) - 0.5) * 0.1
  return floor - underBasin(rootmawPitDistance(x, z))
}
