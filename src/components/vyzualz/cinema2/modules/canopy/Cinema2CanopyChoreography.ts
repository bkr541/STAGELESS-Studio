import { clampCanopy, clampCanopy01, type CanopyStructure } from './Cinema2CanopyDomain'
import type { CanopyPatternId } from './Cinema2CanopyDomain'
import type { CanopyLayout, CanopyPanelState } from './Cinema2CanopyLayout'
import { evaluateCanopyPattern, type CanopyPatternSample } from './Cinema2CanopyPatterns'
export interface CanopyDesign {
  readonly masterIntensity: number
  readonly motionAmount: number
  /** Stable serialized Height Range binding, now the bounded lighting contrast. */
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
/** Resolved controls bound all lighting contrast and emissions. Audio comes exclusively from the shared orchestration. */
export function solveCanopyPanels(layout: Readonly<CanopyLayout>, design: Readonly<CanopyDesign>, drive: Readonly<CanopyDrive>, out: CanopyPanelState): void {
  const live = drive.musicActive, s = drive.signals, hit = drive.impulses
  const amount = clampCanopy01(design.motionAmount), range = clampCanopy(design.heightRange, 0, .8) / .8
  const accent = clampCanopy01(design.accentStrength), master = clampCanopy01(design.masterIntensity) / .78
  const significance = .9 + .2 * clampCanopy01(drive.director.impact)
  const blend = clampCanopy01(drive.blend), ease = blend * blend * (3 - 2 * blend)
  context.symmetry = design.symmetry
  context.skew = 0
  for (const f of layout.fixtures) {
    context.phase = live ? drive.phase : 0
    evaluateCanopyPattern(drive.pattern, f, context, sampleA)
    let front = sampleA.rest + sampleA.motion, glow = sampleA.glow
    if (drive.previous && blend < 1) {
      context.phase = live ? drive.previous.phase : 0
      evaluateCanopyPattern(drive.previous.pattern, f, context, sampleB)
      front = sampleB.rest + sampleB.motion + (front - sampleB.rest - sampleB.motion) * ease
      glow = sampleB.glow + (glow - sampleB.glow) * ease
    }
    const restraint = live ? 1 - .45 * s.vocal : 1
    // Shared build accumulates toward the inner collar; drop reverses the light front toward the walls.
    const buildup = live ? s.build * .6 * (1-hit.drop) : 0
    const release = live ? hit.drop * .72 : 0
    out.front[f.index] = clampCanopy01(.5 + amount * (.44 * front + buildup - release))
    out.contrast[f.index] = amount * range * restraint * (live ? .72+.28*s.overall : .65)
    out.inclination[f.index] = design.structure.panelInclination
    const kick = live ? hit.kick * accent * significance : 0
    const snare = live ? hit.snare * accent * significance : 0
    const impact = live ? accent * significance * Math.max(hit.downbeat*.65, hit.drop, hit.phrase*.22, hit.section*.20) : 0
    const patternGlow = amount * range * (.18 * glow)
    const base = design.idleGlow + patternGlow
    const continuous = live ? restraint * (.18*drive.level+.16*s.sub+.16*s.bass+.09*(s.lowMid??0)+.10*s.mid+.08*s.high+.035*(s.air??0)) : 0
    out.emission[f.index] = Math.min(1.5, Math.max(0, (base+continuous+kick*.38+impact*.48)*master))
    out.wallEmission[f.index] = Math.min(1.5, Math.max(0, (base+continuous*.78+snare*.43+impact*.42)*master))
    out.accent[f.index] = master > 0 ? Math.min(accent,Math.max(kick,snare,impact)) : 0
  }
}
