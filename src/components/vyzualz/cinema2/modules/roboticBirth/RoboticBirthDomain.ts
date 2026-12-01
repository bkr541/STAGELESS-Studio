import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * ROBOTIC BIRTH: two articulated robotic hands, one reaching down and one reaching up, cradling a newborn core of light.
 * Original procedural geometry; the reference image only sets the mood (silver armour, warm amber joint lights, a dark studio).
 */
export const CINEMA2_ROBOTIC_BIRTH_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('robotic-birth-native')

export const ROBOTIC_BIRTH_PALETTE = {
  background: [.035, .042, .05, 1],
  metal: [.74, .77, .8, 1],
  joints: [1, .64, .24, 1],
  core: [1, .78, .45, 1],
} as const
export type RoboticBirthColor = keyof typeof ROBOTIC_BIRTH_PALETTE

export const ROBOTIC_BIRTH_CAMERA = { position: [.9, -.45, 4.6], target: [0, 0, 0], fovDegrees: 40 } as const

/** Finger order: index, middle, ring, little. Lengths are relative to the middle finger. */
export const ROBOTIC_BIRTH_FINGERS = [
  { x: -.34, length: .92 }, { x: -.11, length: 1 }, { x: .12, length: .95 }, { x: .34, length: .78 },
] as const
/** Share of a finger's curl taken by each joint (knuckle, middle, tip). */
export const ROBOTIC_BIRTH_JOINT_SHARE = [.55, .85, .7] as const

export interface RoboticBirthControls {
  readonly reach: number
  readonly fingerCurl: number
  readonly fingerMotion: number
  readonly wristMotion: number
  readonly corePulse: number
}

/** Musical inputs, 0..1. Zero until the Audio Intelligence choreography is wired to them; the idle performance runs without them. */
export interface RoboticBirthMusic {
  readonly energy: number
  readonly kick: number
  readonly build: number
  readonly drop: number
}
export const ROBOTIC_BIRTH_SILENCE: RoboticBirthMusic = Object.freeze({ energy: 0, kick: 0, build: 0, drop: 0 })

export interface RoboticBirthHandPose {
  /** How far the hand has advanced toward the core, in world units (negative pulls back). */
  readonly advance: number
  /** Curl per finger (radians at full share), index → little, then the thumb. */
  readonly curls: readonly number[]
  readonly wristRoll: number
  readonly wristBend: number
}

export interface RoboticBirthPose {
  readonly upper: RoboticBirthHandPose
  readonly lower: RoboticBirthHandPose
  /** Core brightness multiplier (1 = rest). */
  readonly coreGlow: number
  /** Core scale multiplier (1 = rest). */
  readonly coreScale: number
  /** Joint light level, about 0.55..1 at rest (the two hands breathe in opposite phase). */
  readonly jointGlow: number
}

export const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
const TAU = Math.PI * 2
/** 0..1 sine wave with a period of one unit. */
const wave = (x: number) => .5 + .5 * Math.sin(x * TAU)

function handPose(phase: number, c: Readonly<RoboticBirthControls>, m: Readonly<RoboticBirthMusic>, offset: number): RoboticBirthHandPose {
  // A slow 16-beat breath: the hands close in on the core, then ease back.
  const breath = wave(phase / 16 + offset)
  const advance = (c.reach - .5) * .5 + .14 * c.reach * (breath - .5) + .22 * m.build + .3 * m.drop
  const base = .35 + .75 * c.fingerCurl + .2 * m.energy
  const curls = [0, 1, 2, 3, 4].map(finger => {
    // Fingers move one after another (a ripple across the hand every 8 beats); the thumb lags behind.
    const ripple = wave(phase / 8 - finger * .07 - offset)
    return Math.max(0, base + c.fingerMotion * .45 * (ripple - .5) - .5 * m.drop)
  })
  return {
    advance,
    curls,
    wristRoll: c.wristMotion * .14 * Math.sin((phase / 16 + offset) * TAU),
    wristBend: c.wristMotion * .1 * Math.sin((phase / 8 + offset + .25) * TAU),
  }
}

/** The authored pose at a musical position (beats). Pure, so the choreography can later blend or override any part of it. */
export function roboticBirthPose(phase: number, controls: Readonly<RoboticBirthControls>, music: Readonly<RoboticBirthMusic> = ROBOTIC_BIRTH_SILENCE): RoboticBirthPose {
  // The core throbs once per beat, like a heartbeat, a little stronger on each bar's downbeat.
  const beat = phase - Math.floor(phase), bar = Math.floor(phase) % 4 === 0 ? 1.35 : 1
  const throb = Math.exp(-beat * 5) * bar * controls.corePulse
  return {
    upper: handPose(phase, controls, music, 0),
    lower: handPose(phase, controls, music, .5),
    coreGlow: 1 + .9 * throb + 1.2 * music.kick + 2 * music.drop,
    coreScale: 1 + .07 * throb + .1 * music.drop,
    jointGlow: .55 + .45 * wave(phase / 4) + .5 * music.energy,
  }
}
