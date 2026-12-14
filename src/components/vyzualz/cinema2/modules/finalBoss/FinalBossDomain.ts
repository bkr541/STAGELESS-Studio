import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * FINAL BOSS: an original 2D arcade encounter drawn natively in the Cinema 2.0 screen-space path. A small cyan robot on a platform faces a
 * hexagonal red boss with six armor plates. Phase 2 drives the picture from a deterministic encounter model (FinalBossEncounter); the combat is
 * still a visual story with synthetic commands only: nothing reads audio, the music or the transport.
 */
export const CINEMA2_FINAL_BOSS_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('final-boss-native')

/** The logical artboard. It is fitted into the output with its aspect preserved, and the rest of the output is dark extension. */
export const FINAL_BOSS_ARTBOARD = Object.freeze({ width: 960, height: 540 })

/**
 * The renderer authors its shapes on the 1600 x 900 grid of the approved reference renderings and converts the artboard to that grid once, so a
 * coordinate in the shader can be compared directly with the reference picture. 1600 / 960 art units per logical unit.
 */
export const FINAL_BOSS_ART_UNITS_PER_LOGICAL = 1600 / FINAL_BOSS_ARTBOARD.width

export type FinalBossColorKey = 'background' | 'panel' | 'player' | 'boss' | 'platform' | 'impact'
export type FinalBossColor = readonly [number, number, number, number]

/** Authored sRGB swatches. Shades of each are derived in the renderer, so recoloring a role recolors its whole shape family. */
export const FINAL_BOSS_PALETTE: Readonly<Record<FinalBossColorKey, FinalBossColor>> = Object.freeze({
  background: [0.055, 0.075, 0.125, 1],
  panel: [0.106, 0.149, 0.251, 1],
  player: [0.271, 0.824, 1, 1],
  boss: [0.941, 0.224, 0.314, 1],
  platform: [0.486, 0.549, 0.639, 1],
  impact: [1, 0.69, 0.125, 1],
})

export const FINAL_BOSS_PREVIEW_MOVES = Object.freeze([
  Object.freeze({ value: 'cycle', label: 'Full Cycle' }),
  Object.freeze({ value: 'idle', label: 'Idle' }),
  Object.freeze({ value: 'beam', label: 'Beam' }),
  Object.freeze({ value: 'projectile', label: 'Projectile' }),
  Object.freeze({ value: 'counter', label: 'Counter' }),
  Object.freeze({ value: 'impact', label: 'Critical Impact' }),
  Object.freeze({ value: 'defeat', label: 'Defeat' }),
])
/** Manual patterns. Only `lock-on` exists in Phase 3: the other choices arrive with the musical patterns of Phase 4. */
/** The six combat programs. The ids are stable (`lock-on` has been the only value since Phase 3); the policy for each lives in FinalBossPatterns.ts. */
export const FINAL_BOSS_PATTERNS = Object.freeze([
  Object.freeze({ value: 'lock-on', label: 'Lock On' }),
  Object.freeze({ value: 'crossfire', label: 'Crossfire' }),
  Object.freeze({ value: 'counterattack', label: 'Counterattack' }),
  Object.freeze({ value: 'barrage', label: 'Barrage' }),
  Object.freeze({ value: 'critical', label: 'Critical' }),
  Object.freeze({ value: 'knockout', label: 'Knockout' }),
] as const)
export type FinalBossPattern = (typeof FINAL_BOSS_PATTERNS)[number]['value']
export const FINAL_BOSS_DEFAULT_PATTERN: FinalBossPattern = 'lock-on'

export type FinalBossPreviewMove = 'cycle' | 'idle' | 'beam' | 'projectile' | 'counter' | 'impact' | 'defeat'

/** Maximum particles and projectile lanes the renderer draws; the simulation caps are in FinalBossCombat. */
export const FINAL_BOSS_MAX_PROJECTILES = 6
export const FINAL_BOSS_MAX_PARTICLES = 48

export interface FinalBossPose {
  /** Body bob and whole-robot hop, in art units (negative is up). Already scaled by Motion. */
  readonly bob: number
  readonly lift: number
  /** Platform travel and boss hover/recoil in art units, already scaled by Motion. */
  readonly playerTravel: number
  readonly bossOffsetX: number
  readonly bossOffsetY: number
  /** 0..1 nozzle charge, cannon recoil and the strength of the player beam (up to 1.6 for a critical) and the boss counter beam. */
  readonly charge: number
  readonly recoil: number
  readonly beam: number
  readonly counter: number
  /** Expanding ring progress at the boss core / at the counter's hit point, or -1 when there is none. */
  readonly ring: number
  readonly counterRing: number
  /** 0..1 boss core brightness and armor-plate brightness, and how far the plates are kicked outward (art units). */
  readonly bossGlow: number
  readonly plateGlow: number
  readonly plateKick: number
  /** Armor ring rotation and the alternating per-plate wobble, in radians. */
  readonly plateAngle: number
  readonly plateWobble: number
  /** 0..1 how brightly the pillar light bars burn. */
  readonly pillarLit: number
  /** 0..1 pulse along both platforms' edge lights (the downbeat). */
  readonly platformPulse: number
  /** Progress 0..1 of each diamond lane along its path, or -1 when the lane is empty. */
  readonly projectiles: readonly number[]
  /** Actual simulated diamond positions (x/y per lane), so moving characters cannot drag an airborne shot. */
  readonly projectilePositions: Float32Array
  /** Decaying impact energy 0..1, used for the bounded screen shake. */
  readonly impact: number
  /** Decaying 0..1 strike light after the flash budget and the Impact Flash control: it drives the glow of the core, the plates and the pillars only, never a motion. */
  readonly light: number
  /** Armor stage 0 (full), 1 (exposed), 2 (critical), and the 0..1 defeat collapse. These show the encounter state, so Motion does not scale them. */
  readonly armor: number
  readonly defeat: number
  /** Where the muzzle, the shield and the boss core are, in art units. The renderer draws beams and diamonds between these. */
  readonly nozzleX: number
  readonly nozzleY: number
  readonly shieldX: number
  readonly shieldY: number
  /** Live shards packed four floats each: x, y, angle, life (0..1). A life of zero is an empty slot. */
  readonly particles: Float32Array
}

export const FINAL_BOSS_NEUTRAL_POSE: FinalBossPose = {
  bob: 0, lift: 0, playerTravel: 0, bossOffsetX: 0, bossOffsetY: 0, charge: 0, recoil: 0, beam: 0, counter: 0, ring: -1, counterRing: -1,
  bossGlow: 0, plateGlow: 0, plateKick: 0, plateAngle: 0, plateWobble: 0, pillarLit: 0, platformPulse: 0,
  projectiles: Object.freeze(new Array<number>(FINAL_BOSS_MAX_PROJECTILES).fill(-1)), impact: 0, light: 0, armor: 0, defeat: 0,
  projectilePositions: new Float32Array(FINAL_BOSS_MAX_PROJECTILES * 2),
  nozzleX: 433, nozzleY: 618, shieldX: 445, shieldY: 610,
  particles: new Float32Array(FINAL_BOSS_MAX_PARTICLES * 4),
}

export interface FinalBossControls {
  readonly intensity: number
  readonly motion: number
  /** Development preview only: the scripted Phase 2 battle, used when no music source is present. Never a live-music behavior. */
  readonly previewCombat: boolean
  readonly previewMove: FinalBossPreviewMove
  /** 0..1 how strongly music drives the scene. Zero makes the arena ignore the music completely (no attacks, no accents, no continuous response). */
  readonly musicReactivity: number
  readonly pattern: FinalBossPattern
  readonly playerScale: number
  readonly bossScale: number
  readonly platformDetail: number
  readonly backgroundDetail: number
  readonly beamWidth: number
  readonly projectileAmount: number
  readonly glow: number
  readonly impactStrength: number
  readonly screenShake: number
  readonly scanlines: number
  /** Phase 5 presentation: the HUD and the impact words (hiding either never touches the battle), the localized flash and the diamond trails. */
  readonly hudVisible: boolean
  readonly hudDetail: 'simple' | 'expanded'
  readonly impactText: boolean
  readonly impactFlash: number
  readonly trailAmount: number
  readonly motionSafety: 'full' | 'reduced' | 'lockoff'
}

/** Authored defaults and safe bounds. The same table feeds the preset manifest, the clamps and the tests, so they cannot drift apart. */
export const FINAL_BOSS_CONTROL_RANGES = Object.freeze({
  intensity: Object.freeze({ min: 0, max: 1, default: 0.75 }),
  musicReactivity: Object.freeze({ min: 0, max: 1, default: 0.75 }),
  motion: Object.freeze({ min: 0, max: 1, default: 0.65 }),
  playerScale: Object.freeze({ min: 0.75, max: 1.25, default: 1 }),
  bossScale: Object.freeze({ min: 0.75, max: 1.2, default: 1 }),
  platformDetail: Object.freeze({ min: 0, max: 1, default: 0.65 }),
  backgroundDetail: Object.freeze({ min: 0, max: 1, default: 0.35 }),
  beamWidth: Object.freeze({ min: 0, max: 1, default: 0.45 }),
  projectileAmount: Object.freeze({ min: 0, max: 1, default: 0.4 }),
  glow: Object.freeze({ min: 0, max: 1, default: 0.25 }),
  impactStrength: Object.freeze({ min: 0, max: 1, default: 0.35 }),
  screenShake: Object.freeze({ min: 0, max: 1, default: 0.1 }),
  scanlines: Object.freeze({ min: 0, max: 1, default: 0.08 }),
  impactFlash: Object.freeze({ min: 0, max: 1, default: 1 }),
  trailAmount: Object.freeze({ min: 0, max: 1, default: 0.6 }),
})

export const FINAL_BOSS_DEFAULT_PREVIEW_MOVE: FinalBossPreviewMove = 'cycle'

export const finalBossClamp = (value: number, min: number, max: number): number => (
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min
)

const isPreviewMove = (value: unknown): value is FinalBossPreviewMove => FINAL_BOSS_PREVIEW_MOVES.some(move => move.value === value)

/** Reads the module's resolved parameters into a clamped control set. A missing or invalid value falls back to its authored default. */
export function readFinalBossControls(get: (name: string) => unknown): FinalBossControls {
  const number = (name: keyof typeof FINAL_BOSS_CONTROL_RANGES): number => {
    const range = FINAL_BOSS_CONTROL_RANGES[name]
    const value = get(name)
    return typeof value === 'number' && Number.isFinite(value) ? finalBossClamp(value, range.min, range.max) : range.default
  }
  const move = get('previewMove')
  return Object.freeze({
    intensity: number('intensity'),
    motion: number('motion'),
    // The development preview is opt-in: only an explicit `true` plays it.
    previewCombat: get('previewCombat') === true,
    musicReactivity: number('musicReactivity'),
    pattern: FINAL_BOSS_PATTERNS.some(entry => entry.value === get('pattern')) ? (get('pattern') as FinalBossPattern) : FINAL_BOSS_DEFAULT_PATTERN,
    previewMove: isPreviewMove(move) ? move : FINAL_BOSS_DEFAULT_PREVIEW_MOVE,
    playerScale: number('playerScale'),
    bossScale: number('bossScale'),
    platformDetail: number('platformDetail'),
    backgroundDetail: number('backgroundDetail'),
    beamWidth: number('beamWidth'),
    projectileAmount: number('projectileAmount'),
    glow: number('glow'),
    impactStrength: number('impactStrength'),
    screenShake: number('screenShake'),
    scanlines: number('scanlines'),
    // The HUD and the words are on unless a stored value says otherwise; a missing or invalid value falls back to the authored default.
    hudVisible: get('hudVisibility') !== false,
    hudDetail: get('hudDetail') === 'expanded' ? 'expanded' : 'simple',
    impactText: get('impactTextVisibility') !== false,
    impactFlash: number('impactFlash'),
    trailAmount: number('trailAmount'),
    motionSafety: get('motionSafety') === 'reduced' || get('motionSafety') === 'lockoff' ? (get('motionSafety') as 'reduced' | 'lockoff') : 'full',
  })
}

/** Reads a palette role, falling back to the authored swatch when the stored value is not a finite RGBA color. */
export function readFinalBossColor(value: unknown, fallback: FinalBossColor): FinalBossColor {
  if (Array.isArray(value) && value.length === 4 && value.every(component => typeof component === 'number' && Number.isFinite(component))) {
    return Object.freeze([
      finalBossClamp(value[0], 0, 1), finalBossClamp(value[1], 0, 1), finalBossClamp(value[2], 0, 1), 1,
    ] as const)
  }
  return fallback
}

/** Where the artboard sits inside an output of the given size: uniform scale, centered, never stretched or clipped. */
export function fitFinalBossArtboard(width: number, height: number): { readonly scale: number; readonly x: number; readonly y: number } {
  const safeWidth = Math.max(1, width), safeHeight = Math.max(1, height)
  const scale = Math.min(safeWidth / FINAL_BOSS_ARTBOARD.width, safeHeight / FINAL_BOSS_ARTBOARD.height)
  return { scale, x: (safeWidth - FINAL_BOSS_ARTBOARD.width * scale) / 2, y: (safeHeight - FINAL_BOSS_ARTBOARD.height * scale) / 2 }
}
