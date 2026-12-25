import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * Layout, views, lights, patterns and colours of DEADLOCK: a steel chamber with two diamond truss gates in front of a four-arm
 * energy X, lit only from the back. The numbers are those of the camera study the scene was built from. Native Y-up, metres:
 * the floor is at y 0 and +Z runs toward the rear wall, so a camera looking down the chamber has +X on screen left.
 */
export const CINEMA2_DEADLOCK_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('deadlock-native')

export type DeadlockVec = readonly [number, number, number]

export const DEADLOCK_ROOM = { halfWidth: 8, height: 11, zMin: -15, zMax: 25 } as const
/** Where the arms of the X meet, on the camera side of the rear wall. */
export const DEADLOCK_CORE: DeadlockVec = [0, 5.3, 22.8]

/** The four arms, as screen quadrants seen from the camera end (screen left is +X). */
export const DEADLOCK_ARMS: readonly { readonly id: 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right'; readonly x: 1 | -1; readonly y: 1 | -1 }[] = [
  { id: 'upper-left', x: 1, y: 1 }, { id: 'upper-right', x: -1, y: 1 }, { id: 'lower-left', x: 1, y: -1 }, { id: 'lower-right', x: -1, y: -1 },
]
/** The turbine walls: seven bays along each side, each with a lower and an upper fan and an amber LED section between them. */
export const DEADLOCK_BAY_Z: readonly number[] = Array.from({ length: 7 }, (_, i) => -12.5 + i * 5.6)
export const DEADLOCK_FAN_Y = [3, 7.9] as const
export const DEADLOCK_TRIM_Y = 5.45
/** The two walls as seen from the camera end: screen left is +X. */
export const DEADLOCK_WALLS = [1, -1] as const
/** Fans are numbered wall, then bay from the front, then lower and upper; LED sections wall, then bay. */
export const DEADLOCK_FAN_COUNT = DEADLOCK_WALLS.length * DEADLOCK_BAY_Z.length * DEADLOCK_FAN_Y.length
export const DEADLOCK_TRIM_COUNT = DEADLOCK_WALLS.length * DEADLOCK_BAY_Z.length
export const DEADLOCK_ARM_CELLS = 20
export const DEADLOCK_CELL_COUNT = DEADLOCK_ARMS.length * DEADLOCK_ARM_CELLS
/** The glowing bar of each arm runs between these distances from the core. */
export const DEADLOCK_EMITTER = { from: 1.05, to: 5.55, radius: 0.23, offsetZ: -0.43 } as const

/** The three rear spotlights: the only light in the chamber. `cone` is the half angle in degrees. */
export const DEADLOCK_LIGHTS = [
  { id: 'core', position: [0, 5.3, 21.6] as DeadlockVec, target: [0, 3, -5] as DeadlockVec, power: 8, cone: 75 },
  { id: 'left', position: [4.1, 7.9, 23] as DeadlockVec, target: [5, 3, 0] as DeadlockVec, power: 5, cone: 65 },
  { id: 'right', position: [-4.1, 7.9, 23] as DeadlockVec, target: [-5, 3, 0] as DeadlockVec, power: 5, cone: 65 },
] as const

/** The four camera studies (position, target, vertical FOV). */
export const DEADLOCK_VIEWS = {
  anchor: { position: [-5.45, 0.92, -3.7], target: [-0.5, 4.55, 11.5], fov: 49 },
  overwatch: { position: [5.65, 8.5, -5.8], target: [-0.35, 4.9, 13.4], fov: 48 },
  interlock: { position: [-2.9, 3.8, 1.8], target: [0.35, 5.3, 19.7], fov: 53 },
  drop: { position: [0, 1.65, -11.9], target: [0, 5.2, 18], fov: 43 },
} as const satisfies Record<string, { position: DeadlockVec; target: DeadlockVec; fov: number }>
export const DEADLOCK_CAMERA_BOUNDS = { min: [-6.6, 0.5, -13.5], max: [6.6, 9.6, 5] } as const

/** The light and X levels of the camera studies, used here as the levels of the music. */
export const DEADLOCK_LEVELS = {
  idle: { light: 0.3, emission: 0.19 },
  quiet: { light: 1.25, emission: 0.65 },
  driving: { light: 2, emission: 1.05 },
  // The study's drop was 5.8 on the bare chamber; with the fan walls that washes them out.
  drop: { light: 4, emission: 2.2 },
} as const

export const DEADLOCK_PATTERNS = [
  { value: 'standoff', label: 'Standoff' },
  { value: 'crossfire', label: 'Crossfire' },
  { value: 'charge', label: 'Charge' },
  { value: 'breakout', label: 'Breakout' },
  { value: 'rotor', label: 'Rotor' },
  { value: 'scissor', label: 'Scissor' },
  { value: 'lock', label: 'Full Lock' },
] as const
export type DeadlockPattern = (typeof DEADLOCK_PATTERNS)[number]['value']

export const DEADLOCK_SCHEMES = [
  { value: 'deadlock', label: 'Deadlock' },
  { value: 'glacier', label: 'Glacier' },
  { value: 'hazard', label: 'Hazard' },
  { value: 'toxic', label: 'Toxic' },
  { value: 'mono', label: 'Mono White' },
  { value: 'custom', label: 'Custom' },
] as const
export type DeadlockScheme = (typeof DEADLOCK_SCHEMES)[number]['value']

export type DeadlockRole = 'bar' | 'core' | 'side'
export type DeadlockColors = Record<DeadlockRole, Cinema2Color>
const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
/** Colours in sRGB. `deadlock` is the study's amber X, red-orange core light and violet side lights. */
export const DEADLOCK_SCHEME_COLORS: Readonly<Record<Exclude<DeadlockScheme, 'custom'>, Readonly<DeadlockColors>>> = {
  deadlock: { bar: hex('ff5f32'), core: hex('ff7950'), side: hex('8161ff') },
  glacier: { bar: hex('6fe6ff'), core: hex('3fb4ff'), side: hex('3f62ff') },
  hazard: { bar: hex('ffb02e'), core: hex('ff3b24'), side: hex('ff6a1a') },
  toxic: { bar: hex('a8ff4a'), core: hex('35ff9a'), side: hex('9a3cff') },
  mono: { bar: hex('f2f6ff'), core: hex('dfe8ff'), side: hex('aab8d8') },
}
export const DEADLOCK_PALETTE = { background: hex('020104'), ...DEADLOCK_SCHEME_COLORS.deadlock } as const
export type DeadlockPalette = { -readonly [K in keyof typeof DEADLOCK_PALETTE]: Cinema2Color }
