import type { FinalBossIntentKind } from './FinalBossAudio'

/**
 * FINAL BOSS pacing (Phase 4). The scene finishes musically, not after an arbitrary number of frames: a damage budget spread across a musical
 * cycle keeps the boss alive until the music has earned the finish, and the K.O. needs a valid gate.
 *
 * - **Budget.** The boss's HP may not fall below a floor for the current stage: 66 early, 26 in the middle, 1 before the finish. Damage that the
 *   floor refuses is visual only (the impact still plays). The stage follows `progress`, 0 to 1 across the cycle.
 * - **Progress.** With a trustworthy beat grid (BPM Sync on and a tempo) it counts musical beats; without one it counts active seconds of music. The
 *   cycle is 32 beats (8 bars) or 16 seconds; once two genuine phrase boundaries have been published it is the measured phrase length instead.
 *   Progress never moves backward within a fight.
 * - **Minimum age.** No K.O. before 8 musical beats with a grid, or 3 active seconds without one.
 * - **Finish gate.** Opens only on real evidence, after the minimum age and the final stage: a published phrase boundary; a bar boundary when no
 *   phrase boundary has ever been seen and the cycle is complete; or, with no grid at all, a fresh strong event (kick, snare, drop) after the cycle.
 *   It stays open for a short window, so a sparse track still gets its finish; it is never invented from time alone.
 * - **Timeout.** A fight that has run 30 active seconds without finish evidence is reset quietly at the next eligible boundary (and at the latest
 *   half a timeout later). It never ends in a fabricated K.O.
 *
 * Active time and beats only accrue while music is playing (not paused, not silent), so a long pause or silence neither earns the finish nor
 * times the fight out. Everything is per instance, runtime only, and reset by any discontinuity.
 */
export const FINAL_BOSS_PROGRESSION = Object.freeze({
  minBeats: 8,
  minSec: 3,
  cycleBeats: 32,
  cycleSec: 16,
  phraseBeatsRange: Object.freeze([16, 128] as const),
  phraseSecRange: Object.freeze([8, 60] as const),
  /** Stage boundaries as a fraction of the cycle. */
  middleAt: 0.35,
  finalAt: 0.75,
  floors: Object.freeze({ early: 66, middle: 26, final: 1 }),
  finishWindowSec: 6,
  timeoutSec: 30,
  hardTimeoutFactor: 1.5,
})

export type FinalBossStage = 'early' | 'middle' | 'final' | 'finish'

export interface FinalBossProgressionView {
  readonly stage: FinalBossStage
  /** The lowest HP damage may leave right now. 0 only while the finish gate is open. */
  readonly floor: number
  readonly progress: number
  readonly ageSec: number
  readonly beats: number
  readonly basis: 'beats' | 'seconds'
  readonly minAge: boolean
  readonly finishOpen: boolean
  readonly phraseTimeline: boolean
  readonly timedOut: boolean
  /** Both the timeout and the hard limit: the fight should be reset at the next boundary / now. */
  readonly hardTimedOut: boolean
}

export interface FinalBossProgressionTick {
  readonly deltaSec: number
  /** Music is playing: not paused, not silent. Nothing accrues otherwise. */
  readonly live: boolean
  /** The shared beat clock's position in beats, and whether it follows a real grid. */
  readonly beatPosition: number
  readonly locked: boolean
}

const STRONG_EVENTS: ReadonlySet<FinalBossIntentKind> = new Set(['kick', 'snare', 'drop'])
const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value)

export class FinalBossProgression {
  private activeSec = 0
  private beats = 0
  private lastBeatPosition: number | null = null
  private locked = false
  private progressValue = 0
  private openUntilSec = -Infinity
  private everOpened = false
  private used = false
  /** The finisher was queued: the floor stays at zero until the fight resets, so the K.O. it was queued for cannot be refused. */
  private committed = false
  private phraseMarks: number[] = []
  private phraseTimeline = false

  reset(): void {
    this.activeSec = 0
    this.beats = 0
    this.lastBeatPosition = null
    this.locked = false
    this.progressValue = 0
    this.openUntilSec = -Infinity
    this.everOpened = false
    this.used = false
    this.committed = false
    this.phraseMarks = []
    this.phraseTimeline = false
  }

  /** Call once per update. Time and beats accrue only while the music is live. */
  tick(input: Readonly<FinalBossProgressionTick>): void {
    this.locked = input.locked
    if (input.locked && Number.isFinite(input.beatPosition)) {
      if (this.lastBeatPosition !== null && input.live) this.beats += Math.min(2, Math.max(0, input.beatPosition - this.lastBeatPosition))
      this.lastBeatPosition = input.beatPosition
    } else this.lastBeatPosition = null
    if (input.live && Number.isFinite(input.deltaSec)) this.activeSec += Math.min(0.1, Math.max(0, input.deltaSec))
    this.progressValue = Math.max(this.progressValue, this.rawProgress())
  }

  private position(): number { return this.locked ? this.beats : this.activeSec }

  private cycle(): number {
    const [lo, hi] = this.locked ? FINAL_BOSS_PROGRESSION.phraseBeatsRange : FINAL_BOSS_PROGRESSION.phraseSecRange
    if (this.phraseMarks.length >= 2) {
      // The measured phrase: the last interval between two boundaries counted in the same basis. Marks are stored in that basis at the time.
      const length = this.phraseMarks[this.phraseMarks.length - 1]! - this.phraseMarks[this.phraseMarks.length - 2]!
      if (length >= lo && length <= hi) return length
    }
    return this.locked ? FINAL_BOSS_PROGRESSION.cycleBeats : FINAL_BOSS_PROGRESSION.cycleSec
  }

  private rawProgress(): number { return clamp01(this.position() / this.cycle()) }

  private minAge(): boolean {
    return this.locked ? this.beats >= FINAL_BOSS_PROGRESSION.minBeats : this.activeSec >= FINAL_BOSS_PROGRESSION.minSec
  }

  /**
   * A published event, for the finish gate and the phrase timeline. Call before the event is planned, so an opening gate can finish on the very
   * event that opened it.
   */
  note(kind: FinalBossIntentKind): void {
    if (this.used) return
    if (kind === 'phrase') {
      this.phraseTimeline = true
      this.phraseMarks.push(this.position())
      if (this.phraseMarks.length > 4) this.phraseMarks.shift()
      if (this.minAge() && this.progressValue >= FINAL_BOSS_PROGRESSION.finalAt) this.openGate()
      return
    }
    const cycleDone = this.progressValue >= 1
    if (kind === 'bar' && this.locked && !this.phraseTimeline && cycleDone && this.minAge()) this.openGate()
    else if (STRONG_EVENTS.has(kind) && !this.locked && cycleDone && this.minAge()) this.openGate()
  }

  private openGate(): void {
    if (this.gateOpen()) return
    this.openUntilSec = this.activeSec + FINAL_BOSS_PROGRESSION.finishWindowSec
    this.everOpened = true
  }

  private gateOpen(): boolean { return !this.used && this.activeSec <= this.openUntilSec }

  /** The finisher ran: the gate closes for good this fight. */
  consumeFinish(): void { this.used = true; this.committed = true; this.openUntilSec = -Infinity }

  view(): FinalBossProgressionView {
    const open = this.gateOpen()
    const progress = this.progressValue
    const stage: FinalBossStage = open || this.committed ? 'finish' : progress >= FINAL_BOSS_PROGRESSION.finalAt ? 'final' : progress >= FINAL_BOSS_PROGRESSION.middleAt ? 'middle' : 'early'
    const floors = FINAL_BOSS_PROGRESSION.floors
    const floor = stage === 'finish' ? 0 : stage === 'final' ? floors.final : stage === 'middle' ? floors.middle : floors.early
    const timedOut = this.activeSec >= FINAL_BOSS_PROGRESSION.timeoutSec && !open && !this.used
    return Object.freeze({
      stage, floor, progress,
      ageSec: this.activeSec, beats: this.beats, basis: this.locked ? 'beats' as const : 'seconds' as const,
      minAge: this.minAge(), finishOpen: open, phraseTimeline: this.phraseTimeline, timedOut,
      hardTimedOut: this.activeSec >= FINAL_BOSS_PROGRESSION.timeoutSec * FINAL_BOSS_PROGRESSION.hardTimeoutFactor && !this.used,
    })
  }

  /** Whether the gate ever opened this fight (for diagnostics). */
  get opened(): boolean { return this.everOpened }
}
