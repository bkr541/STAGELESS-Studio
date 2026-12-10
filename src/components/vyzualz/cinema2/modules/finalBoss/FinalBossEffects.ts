import type { FinalBossFlashGate, FinalBossImpactEvent } from './FinalBossCombat'

/**
 * FINAL BOSS effects budget (Phase 5): the flash budget, the camera punch and the background accent mapping. Everything is pure and runs on the
 * encounter's simulation seconds, so a pause holds it and the same impacts give the same result at any frame rate. Nothing here reads audio, the
 * transport or the wall clock, and nothing draws: the renderer receives the numbers.
 */

/** Clamps to [min, max]; a value that is not a finite number becomes `min`, so a bad input never reaches the renderer as NaN. */
const clamp = (value: number, min: number, max: number) => (Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min)

// ── Motion safety ─────────────────────────────────────────────────────────────────────────────────

export type FinalBossMotionSafety = 'full' | 'reduced' | 'lockoff'
export const FINAL_BOSS_MOTION_SAFETY_OPTIONS = Object.freeze([
  Object.freeze({ value: 'full', label: 'Full Motion' }),
  Object.freeze({ value: 'reduced', label: 'Reduced Motion' }),
  Object.freeze({ value: 'lockoff', label: 'Lock Off' }),
] as const)
export const readFinalBossMotionSafety = (value: unknown): FinalBossMotionSafety => (value === 'reduced' || value === 'lockoff' ? value : 'full')

/** What each safety mode leaves of the arena's movement (shake, punch, pop travel, ambient drift) and of the localized flashes. */
export const FINAL_BOSS_SAFETY_FACTORS: Readonly<Record<FinalBossMotionSafety, { readonly motion: number; readonly flash: number }>> = Object.freeze({
  full: Object.freeze({ motion: 1, flash: 1 }),
  reduced: Object.freeze({ motion: 0.35, flash: 0.5 }),
  lockoff: Object.freeze({ motion: 0, flash: 0 }),
})

// ── Flash budget ──────────────────────────────────────────────────────────────────────────────────

export const FINAL_BOSS_FLASH = Object.freeze({
  /** The conservative cap: at most this many prominent flashes in any rolling window. */
  maxProminent: 3,
  windowSec: 1,
  /** A strike this close to the last prominent flash is merged into it (a low-opacity glint, not a new flash). */
  mergeSec: 0.12,
  mergedWeight: 0.35,
  overBudgetWeight: 0.25,
})

/**
 * The rolling flash budget. Each strike asks how much light it may throw: a full flash while fewer than three prominent flashes happened in the
 * last second, a low-opacity glint for a strike that is merged into the previous one or arrives over the budget. `gain` is the Impact Flash
 * control times the motion-safety factor; zero turns every flash off while the strike itself (beam, plates, shake) is untouched.
 */
export class FinalBossFlashBudget implements FinalBossFlashGate {
  gain = 1
  private readonly times: number[] = []
  /** Counters for the capture log and the tests. */
  prominent = 0
  merged = 0
  limited = 0

  reset(): void { this.times.length = 0; this.prominent = 0; this.merged = 0; this.limited = 0 }

  request(simTime: number, weight: number): number {
    const gain = clamp(this.gain, 0, 1)
    if (gain <= 0 || weight <= 0) return 0
    if (this.times.length > 0 && simTime < this.times[this.times.length - 1]!) this.times.length = 0
    while (this.times.length > 0 && simTime - this.times[0]! >= FINAL_BOSS_FLASH.windowSec) this.times.shift()
    const last = this.times.length > 0 ? this.times[this.times.length - 1]! : -1e9
    if (simTime - last < FINAL_BOSS_FLASH.mergeSec) { this.merged += 1; return gain * FINAL_BOSS_FLASH.mergedWeight }
    if (this.times.length >= FINAL_BOSS_FLASH.maxProminent) { this.limited += 1; return gain * FINAL_BOSS_FLASH.overBudgetWeight }
    this.times.push(simTime)
    this.prominent += 1
    return gain
  }

  /** Prominent flashes in the rolling window ending at `simTime`. */
  prominentIn(simTime: number): number { return this.times.filter(time => simTime - time < FINAL_BOSS_FLASH.windowSec && time <= simTime).length }
}

// ── Camera illusion ───────────────────────────────────────────────────────────────────────────────

export const FINAL_BOSS_CAMERA = Object.freeze({
  /** Largest translation in art units (1600 x 900 grid): about 4 logical pixels at full strength, as the arcade reference's small punch. */
  maxShiftArt: 6.7,
  maxScale: 0.02,
  shiftRate: 11,
  scaleRate: 8,
  /** How many recent impacts may be summed. */
  memory: 3,
})

export interface FinalBossCameraSample { readonly x: number; readonly y: number; readonly scale: number }
const NO_PUNCH: FinalBossCameraSample = Object.freeze({ x: 0, y: 0, scale: 1 })

/**
 * The arena's 2D camera illusion: a bounded translation and scale punch, one deterministic decaying offset per impact (the direction comes from
 * the impact's sequence number, never a random draw). It moves the arena only; the HUD is drawn in static screen coordinates.
 */
export class FinalBossCameraPunch {
  private readonly recent: { seq: number; at: number; strength: number }[] = []

  reset(): void { this.recent.length = 0 }

  note(event: Pick<FinalBossImpactEvent, 'seq' | 'kind'>, simTime: number): void {
    const strength = event.kind === 'ko' ? 1 : event.kind === 'critical' ? 0.85 : event.kind === 'shield' ? 0.55 : 0.4
    this.recent.push({ seq: event.seq, at: simTime, strength })
    if (this.recent.length > FINAL_BOSS_CAMERA.memory) this.recent.shift()
  }

  /** `amount` is Screen Shake, `motion` the Motion control times the safety factor. Both zero hold the arena still. */
  sample(simTime: number, amount: number, motion: number): FinalBossCameraSample {
    const gain = clamp(amount, 0, 1) * clamp(motion, 0, 1)
    if (gain <= 0 || this.recent.length === 0) return NO_PUNCH
    let x = 0
    let y = 0
    let scale = 0
    for (const hit of this.recent) {
      const age = simTime - hit.at
      if (age < 0) continue
      // Golden-angle direction per impact: alternating, never repeating, never random.
      const angle = hit.seq * 2.399963
      const decay = Math.exp(-age * FINAL_BOSS_CAMERA.shiftRate)
      x += Math.cos(angle) * hit.strength * decay
      y += Math.sin(angle) * hit.strength * decay
      scale += hit.strength * Math.exp(-age * FINAL_BOSS_CAMERA.scaleRate)
    }
    const shift = FINAL_BOSS_CAMERA.maxShiftArt * gain
    const length = Math.hypot(x, y)
    const limit = length > 1 ? 1 / length : 1
    return { x: x * limit * shift, y: y * limit * shift, scale: 1 + Math.min(1, scale) * FINAL_BOSS_CAMERA.maxScale * gain }
  }
}

// ── Background accents ────────────────────────────────────────────────────────────────────────────

export interface FinalBossAccentInput {
  /** The resolved 0..1 energy the scene already reads (never a frequency readout). */
  readonly energy: number
  /** Music at rest: the energy has been low for a while. */
  readonly rest: boolean
  /** Seconds since the last drop the battle accepted, or null. */
  readonly dropAgeSec: number | null
  readonly simTime: number
  /** Motion times the safety factor. */
  readonly motion: number
  readonly backgroundDetail: number
}

export interface FinalBossAccent {
  /** 0..1 height of the decorative waveform-like trace; it is ornament, drawn from the resolved energy, and labelled as nothing. */
  readonly trace: number
  /** Slow horizontal translation of the faint tower outlines, in art units. */
  readonly drift: number
  /** Ordered pulse along the platform edges after a drop: 0..1 left to right, or -1 when idle. */
  readonly sweep: number
}

export const FINAL_BOSS_ACCENT = Object.freeze({ sweepSec: 0.9, driftArt: 14, driftPeriodSec: 40, restFactor: 0.2 })

export function finalBossBackgroundAccent(input: FinalBossAccentInput): FinalBossAccent {
  const energy = clamp(input.energy, 0, 1)
  const rest = input.rest ? FINAL_BOSS_ACCENT.restFactor : 1
  const detail = 0.35 + 0.65 * clamp(input.backgroundDetail, 0, 1)
  const motion = clamp(input.motion, 0, 1)
  const sweep = input.dropAgeSec !== null && input.dropAgeSec >= 0 && input.dropAgeSec < FINAL_BOSS_ACCENT.sweepSec && motion > 0
    ? input.dropAgeSec / FINAL_BOSS_ACCENT.sweepSec : -1
  return Object.freeze({
    trace: clamp(energy * rest * detail, 0, 1),
    drift: Math.sin((input.simTime / FINAL_BOSS_ACCENT.driftPeriodSec) * Math.PI * 2) * FINAL_BOSS_ACCENT.driftArt * motion * (input.rest ? 0.3 : 1),
    sweep,
  })
}
