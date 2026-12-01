import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * LIL BOY: a chunky, faceted grinning skull mech in a cap, with a six-barrel spinner on one side, a twin cannon on the other, a lit
 * collar and three thrusters holding it in a hover over a lit pad. Original procedural geometry; the reference image only sets the
 * character; the current finish is charcoal metal, brushed silver and recessed red energy.
 */
export const CINEMA2_LIL_BOY_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('lil-boy-native')

export const LIL_BOY_PALETTE = {
  background: [.105, .11, .12, 1],
  body: [.17, .18, .20, 1],
  trim: [.08, .09, .10, 1],
  glow: [1, .008, .025, 1],
  flame: [.72, .73, .74, 1],
} as const
export type LilBoyColor = keyof typeof LIL_BOY_PALETTE

export const LIL_BOY_CAMERA = { position: [0, 0, 7.9], target: [0, -.4, 0], fovDegrees: 40 } as const

export interface LilBoyControls {
  readonly hover: number
  readonly sway: number
  readonly gunSpin: number
  readonly recoil: number
  readonly flameLength: number
  readonly eyeGlow: number
}

/** Musical inputs, 0..1. Resolved shared choreography channels; the idle performance runs without them. */
export interface LilBoyMusic {
  readonly energy: number
  readonly kick: number
  readonly snare: number
  readonly drop: number
}
export const LIL_BOY_SILENCE: LilBoyMusic = Object.freeze({ energy: 0, kick: 0, snare: 0, drop: 0 })

export interface LilBoyPose {
  /** Hover height offset and body tilt (radians). */
  readonly lift: number
  readonly yaw: number
  readonly roll: number
  /** 0..1: how far the grin drops open. */
  readonly chomp: number
  /** Spinner barrel angle (radians). */
  readonly spin: number
  /** 0..1 recoil of the upper and lower cannon barrels. */
  readonly recoilUpper: number
  readonly recoilLower: number
  /** Thruster flame length multiplier (1 = rest). */
  readonly flame: number
  /** Eye glow 0..1+. */
  readonly eyes: number
  /** 0..1 pulse of the hover pad's ring. */
  readonly pad: number
}

export const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
const TAU = Math.PI * 2
const wave = (x: number) => .5 + .5 * Math.sin(x * TAU)
/** Decay since the last whole step of `period` beats (1 on the step, falling toward 0). */
const hit = (phase: number, period: number, offset = 0, rate = 3) => Math.exp(-(((phase - offset) % period + period) % period) * rate)

/** The authored pose at a musical position (beats). Pure, so the choreography can later blend or override any part of it. */
export function lilBoyPose(phase: number, c: Readonly<LilBoyControls>, m: Readonly<LilBoyMusic> = LIL_BOY_SILENCE): LilBoyPose {
  return {
    // A slow 8-beat bob, a 16-beat look around.
    lift: c.hover * (.14 * Math.sin(phase / 8 * TAU) + .06 * m.energy),
    yaw: c.sway * .24 * Math.sin(phase / 16 * TAU),
    roll: c.sway * .05 * Math.sin(phase / 8 * TAU + 1.1),
    // The grin snaps on every other beat; a snare will add a bigger chomp.
    chomp: .45 * hit(phase, 2, 0, 6) + .6 * m.snare,
    // The spinner turns continuously, a sixth of a turn per beat at full Gun Spin.
    spin: phase * TAU / 6 * c.gunSpin,
    // The twin cannon fires the upper barrel on the bar and the lower barrel two beats later; a kick will fire both.
    recoilUpper: c.recoil * Math.max(hit(phase, 4), m.kick),
    recoilLower: c.recoil * Math.max(hit(phase, 4, 2), m.kick),
    flame: c.flameLength * (.85 + .25 * wave(phase / 2) + .35 * m.energy + .8 * m.drop),
    eyes: c.eyeGlow * (.08 + .92 * hit(phase, 1, 0, 4) + 1.5 * m.drop),
    pad: hit(phase, 1, 0, 5),
  }
}
