import { CANOPY_MIN_INCLINATION, CANOPY_MAX_INCLINATION, clampCanopy, clampCanopy01, type CanopyStructure } from './Cinema2CanopyDomain'
import type { CanopyPatternId } from './Cinema2CanopyDomain'
import type { CanopyLayout, CanopyPanelState } from './Cinema2CanopyLayout'
import { evaluateCanopyPattern, type CanopyPatternSample } from './Cinema2CanopyPatterns'
export interface CanopyDesign {
  readonly masterIntensity: number
  readonly motionAmount: number
  /** Stable serialized Height Range binding, now the bounded articulation amplitude. */
  readonly heightRange: number
  readonly symmetry: boolean
  readonly idleGlow: number
  readonly accentStrength: number
  readonly autoPerformance: boolean
  readonly structure: Readonly<CanopyStructure>
}
export interface CanopyDriveSignals {
  readonly sub: number
  readonly bass: number
  readonly lowMid?: number
  readonly air?: number
  readonly mid: number
  readonly high: number
  readonly vocal: number
  readonly overall: number
  readonly build: number
}

export interface CanopyDriveImpulses {
  readonly kick: number
  readonly snare: number
  readonly downbeat: number
  readonly phrase: number
  readonly section: number
  readonly drop: number
}

/** The musical and timing state of one frame, produced by the orchestration and consumed here. */
export interface CanopyDrive {
  readonly pattern: CanopyPatternId
  /** Beats since the pattern took the stage, scaled by Motion Speed. */
  readonly phase: number
  /** The pattern being left, while it fades into `pattern`. */
  readonly previous: Readonly<{ pattern: CanopyPatternId; phase: number }> | null
  /** 0 (all previous) to 1 (all pattern). */
  readonly blend: number
  /** True while a track is playing. Otherwise the array stands in its rest shape and nothing reacts to music. */
  readonly musicActive: boolean
  /** Live energy that lifts the light between hits, 0..1. */
  readonly level: number
  readonly signals: Readonly<CanopyDriveSignals>
  readonly impulses: Readonly<CanopyDriveImpulses>
  /** Visual Director significance, 0..1 each. */
  readonly director: Readonly<{ impact: number; intensity: number }>
  /** A slow phase that only advances while time runs, for high-frequency shimmer. */
  readonly shimmerPhase: number
}

export const CANOPY_NEUTRAL_DRIVE: Readonly<CanopyDrive> = Object.freeze({
  pattern: 'waterfall', phase: 0, previous: null, blend: 1, musicActive: false, level: 0,
  signals: Object.freeze({ sub: 0, bass: 0, mid: 0, high: 0, vocal: 0, overall: 0, build: 0 }),
  impulses: Object.freeze({ kick: 0, snare: 0, downbeat: 0, phrase: 0, section: 0, drop: 0 }),
  director: Object.freeze({ impact: 0.5, intensity: 0.5 }),
  shimmerPhase: 0,
})


const sampleA: CanopyPatternSample = { rest: 0, motion: 0, glow: 0 }
const sampleB: CanopyPatternSample = { rest: 0, motion: 0, glow: 0 }
const context = { phase: 0, symmetry: true, skew: 0 }
/** Resolved controls bound all articulation and emissions. Audio comes exclusively from the shared orchestration. */
export function solveCanopyPanels(layout: Readonly<CanopyLayout>, design: Readonly<CanopyDesign>, drive: Readonly<CanopyDrive>, out: CanopyPanelState): void {
  const live = drive.musicActive, s = drive.signals, hit = drive.impulses
  const amount = clampCanopy01(design.motionAmount), range = clampCanopy(design.heightRange, 0, .8) * .20
  const accent = clampCanopy01(design.accentStrength)
  const significance = .9 + .2 * clampCanopy01(drive.director.impact)
  const blend = clampCanopy01(drive.blend), ease = blend * blend * (3 - 2 * blend)
  context.symmetry = design.symmetry
  context.skew = 0 // Phrase activity is applied below and cannot move a zero-motion formation.
  for (const f of layout.fixtures) {
    context.phase = drive.phase
    evaluateCanopyPattern(drive.pattern, f, context, sampleA)
    let rest = sampleA.rest, motion = sampleA.motion, glow = sampleA.glow
    if (drive.previous && blend < 1) {
      context.phase = drive.previous.phase
      evaluateCanopyPattern(drive.previous.pattern, f, context, sampleB)
      rest = sampleB.rest + (rest - sampleB.rest) * ease
      motion = sampleB.motion + (motion - sampleB.motion) * ease
      glow = sampleB.glow + (glow - sampleB.glow) * ease
    }
    let displacement = amount * (rest + motion) * (live ? .85 + .3 * s.overall : 1)
    if (live) {
      const restraint = 1 - .45 * s.vocal
      displacement += amount * restraint * (.18 * s.sub + .18 * s.bass * Math.sin(f.angle - drive.phase * Math.PI / 4) + .09 * (s.lowMid ?? 0) * Math.cos(f.angle * 2) + .04 * s.mid * Math.sin(f.angle * 2))
      // Collective build tension, then a synchronized outward release. Section changes soften secondary motion.
      displacement = amount * rest + (displacement - amount * rest) * (1 - .4 * hit.section)
      displacement += amount * (.72 * s.build - 1.15 * hit.drop * significance + .16 * hit.kick * accent * significance + .08 * hit.downbeat * accent)
      if (!design.symmetry) displacement += amount * .08 * hit.phrase * Math.sin(f.angle)
    }
    out.inclination[f.index] = clampCanopy(design.structure.panelInclination + range * displacement, CANOPY_MIN_INCLINATION, CANOPY_MAX_INCLINATION)
    const primaryHit = f.bank === 0 ? hit.snare : hit.kick
    const pulse = live ? accent * significance * Math.max(primaryHit, hit.downbeat * .6, hit.drop) : 0
    let emission = design.idleGlow + .10 * glow + (live ? .24 * drive.level + .08 * s.mid + .06 * s.high + .035 * (s.air ?? 0) : 0)
    if (f.bank === 1 && live) emission *= 1 + .45 * s.build - .20 * s.vocal
    emission += pulse * .46
    out.emission[f.index] = Math.min(2.4, Math.max(0, emission) * clampCanopy01(design.masterIntensity) / .78)
    out.accent[f.index] = Math.min(accent, pulse)
  }
}
