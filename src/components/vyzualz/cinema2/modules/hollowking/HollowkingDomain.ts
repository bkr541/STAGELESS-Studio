import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * HOLLOWKING: a possessed ancient tree rooted in an open forest clearing. World units are metres, Y up, the ground under the creature is
 * y = 0, it stands on the origin and faces +Z (the establishing camera).
 */
export const CINEMA2_HOLLOWKING_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('hollowking-native')
export const HOLLOWKING_PRESET_KEY = 'drmvyz.cinema2.hollowking'

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** The reference package's swatches. */
export const HOLLOWKING_PALETTE = {
  bark: hex('8a7560'), forest: hex('3f6b48'), ember: hex('ff7425'), splinter: hex('e0b577'), moon: hex('6fa492'),
}
export type HollowkingPalette = typeof HOLLOWKING_PALETTE

export const HOLLOWKING_VIEWS = {
  establish: { label: 'Establishing', position: [0, 5.6, 26] as const, target: [0, 5.8, 0] as const, fovDegrees: 33 },
  menace: { label: 'Low Menace', position: [1.2, 1.5, 19.5] as const, target: [0, 5.7, 0] as const, fovDegrees: 40 },
  quarter: { label: 'Three Quarter', position: [-12.5, 6.2, 19] as const, target: [0, 6.2, 0.4] as const, fovDegrees: 39 },
  face: { label: 'Face Impact', position: [0.5, 5.9, 14.5] as const, target: [0, 5.9, 0.8] as const, fovDegrees: 26 },
  canopy: { label: 'Canopy Watch', position: [10.5, 14.5, 17] as const, target: [0, 6.1, 1] as const, fovDegrees: 42 },
} as const
export type HollowkingView = keyof typeof HOLLOWKING_VIEWS
export const HOLLOWKING_VIEW_KEYS = Object.keys(HOLLOWKING_VIEWS) as HollowkingView[]
export const HOLLOWKING_FOV_RANGE = { min: 22, max: 48 } as const
export const HOLLOWKING_CAMERA_BOUNDS = { min: [-18, 0.8, 9] as const, max: [16, 18, 34] as const }

export const HOLLOWKING_PATTERNS = [
  { value: 'sentinel', label: 'Sleeping Sentinel' }, { value: 'claw', label: 'Twin Claw' }, { value: 'roar', label: 'Crown Roar' },
  { value: 'frenzy', label: 'Frenzy' }, { value: 'uproot', label: 'Uproot' }, { value: 'lunge', label: 'Lunging King' }, { value: 'replant', label: 'Replant' },
] as const
export type HollowkingPattern = (typeof HOLLOWKING_PATTERNS)[number]['value']
export const HOLLOWKING_PATTERN_CYCLE: readonly HollowkingPattern[] = ['sentinel', 'claw', 'roar', 'uproot', 'frenzy', 'lunge', 'replant']

export const HOLLOWKING_PHASES = ['intro', 'build', 'drop', 'peak', 'breakdown', 'groove'] as const
export type HollowkingPhase = (typeof HOLLOWKING_PHASES)[number]
/** What Auto Performance may choose in each phase of the music. */
export const HOLLOWKING_PHASE_PATTERNS: Readonly<Record<HollowkingPhase, readonly HollowkingPattern[]>> = {
  intro: ['sentinel'], groove: ['claw', 'sentinel', 'roar'], build: ['roar', 'uproot'], drop: ['claw', 'lunge', 'frenzy'],
  peak: ['frenzy', 'lunge', 'claw'], breakdown: ['replant', 'sentinel'],
}

/** Highest trigger level the music may reach. */
export const HOLLOWKING_LADDER = [
  { value: 'auto', label: 'Auto' }, { value: '1', label: 'L1 Eyes and Veins' }, { value: '2', label: 'L2 Jaw and Claws' },
  { value: '3', label: 'L3 Arm Slam' }, { value: '4', label: 'L4 Roar and Impact' }, { value: '5', label: 'L5 Lunge' },
] as const
export type HollowkingLadder = (typeof HOLLOWKING_LADDER)[number]['value']

export const HOLLOWKING_ROOTS = 8
/** Pooled bursts of bark and earth. */
export const HOLLOWKING_BURSTS = 6
export const HOLLOWKING_BURST_SECONDS = 1.6
export const HOLLOWKING_ARM = { upper: 3.1, fore: 3.0 } as const

/** A fixed pseudo-random number in 0..1: the forest and the creature are built the same way every time. */
export function hollowkingHash(i: number, salt = 0): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}

const lattice = (x: number, y: number, z: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return v - Math.floor(v)
}
/** Smooth value noise in 0..1. */
export function hollowkingNoise(x: number, y: number, z = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
  const s = (t: number) => t * t * (3 - 2 * t)
  const fx = s(x - ix), fy = s(y - iy), fz = s(z - iz)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const plane = (k: number) => mix(mix(lattice(ix, iy, k), lattice(ix + 1, iy, k), fx), mix(lattice(ix, iy + 1, k), lattice(ix + 1, iy + 1, k), fx), fy)
  return mix(plane(iz), plane(iz + 1), fz)
}

export const hollowkingClamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
export const hollowkingEase = (v: number) => { const x = hollowkingClamp(v); return x * x * (3 - 2 * x) }

/** Height of the forest floor: flat where the creature stands, rolling further out. */
export function hollowkingGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const rolling = (hollowkingNoise(x * 0.16 + 9, z * 0.16 + 4) - 0.5) * 1.5 + (hollowkingNoise(x * 0.55, z * 0.55) - 0.5) * 0.35
  const mound = 0.45 * Math.exp(-(r * r) / 14)
  return rolling * hollowkingEase((r - 3) / 9) + mound + (hollowkingNoise(x * 1.7, z * 1.7) - 0.5) * 0.09
}
