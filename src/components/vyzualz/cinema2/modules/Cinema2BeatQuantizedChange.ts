import { Cinema2BeatClock, CINEMA2_BEAT_CLOCK_REFERENCE_BPM } from './Cinema2BeatClock'
import type { Cinema2ModuleFrameReadContext } from './Cinema2ModuleContracts'

/**
 * Typed content (text, a model) never changes instantly: the outgoing content leaves so that it is gone exactly ON a beat, the incoming content is
 * swapped in on that beat and arrives over the beats after it. Everything is measured in beats, never wall time, so a change always lands on the grid.
 * The first content and every change made with Animate Text Changes off appear at once.
 */
export interface Cinema2BeatChangeTiming {
  /** The outgoing content needs at least this much run-up before the swap beat, so a change typed just before a beat waits for the next one. */
  readonly minLeadBeats: number
  /** How long the incoming content takes to arrive after the swap. */
  readonly inBeats: number
}
export const CINEMA2_BEAT_CHANGE_DEFAULT_TIMING: Readonly<Cinema2BeatChangeTiming> = Object.freeze({ minLeadBeats: 0.25, inBeats: 0.75 })

export interface Cinema2BeatChangeView<T> {
  /** What is on stage now: the outgoing content until the swap beat, the incoming content from it. */
  readonly value: T
  readonly phase: 'idle' | 'out' | 'in'
  /** 0 → 1 within the phase. */
  readonly progress: number
  /** The beat position the outgoing content is gone on (the swap), while `phase` is `out`. */
  readonly swapBeat: number | null
}

export class Cinema2BeatChangeSequencer<T> {
  private shown: T | null = null
  private phase: 'idle' | 'out' | 'in' = 'idle'
  private start = 0
  private end = 0
  private inStart = 0

  /**
   * `same` says whether two contents are the same content; `immediate` (optional) says that a change between two contents needs no transition
   * (for example one model replacing another).
   */
  constructor(
    private readonly same: (a: T, b: T) => boolean,
    private readonly timing: Readonly<Cinema2BeatChangeTiming> = CINEMA2_BEAT_CHANGE_DEFAULT_TIMING,
    private readonly immediate: (from: T, to: T) => boolean = () => false,
  ) {}

  reset(): void { this.shown = null; this.phase = 'idle' }

  update(desired: T, beat: number, animate: boolean): Cinema2BeatChangeView<T> {
    if (!this.shown || !animate || this.immediate(this.shown, desired)) { this.shown = desired; this.phase = 'idle'; return this.view(1, null) }
    // A backward seek abandons whatever was running rather than waiting for a beat that already passed.
    if ((this.phase === 'out' && beat < this.start - 1e-6) || (this.phase === 'in' && beat < this.inStart - 1e-6)) { this.shown = desired; this.phase = 'idle'; return this.view(1, null) }
    if (this.phase === 'out') {
      if (beat >= this.end) { this.shown = desired; this.phase = 'in'; this.inStart = this.end }
      else return this.view((beat - this.start) / (this.end - this.start), this.end)
    }
    if (this.phase === 'in') {
      const progress = (beat - this.inStart) / this.timing.inBeats
      const same = this.same(desired, this.shown)
      if (same && progress < 1) return this.view(progress, null)
      if (same) { this.phase = 'idle'; return this.view(1, null) }
      // Changed again while the new content is arriving: take it out and change over on the next beat.
    }
    if (this.same(desired, this.shown)) return this.view(1, null)
    this.phase = 'out'
    this.start = beat
    this.end = Math.ceil(beat + this.timing.minLeadBeats - 1e-9)
    return this.view(0, this.end)
  }

  private view(progress: number, swapBeat: number | null): Cinema2BeatChangeView<T> {
    return { value: this.shown!, phase: this.phase, progress: Math.min(1, Math.max(0, progress)), swapBeat }
  }
}

/**
 * The musical position changes are quantised on, in beats. It is the shared beat clock (locked to the track's grid while one plays, free-running at the
 * 120 BPM reference otherwise); where the clock stands still (playback paused or stopped) it keeps counting at the reference tempo from the wall clock, so a
 * change made while the music is stopped still lands on a beat instead of waiting forever. The runtime reports a zero frame delta in exactly that case,
 * which is why the wall clock (`timestampMs`) is used.
 */
export class Cinema2BeatPosition {
  private readonly clock = new Cinema2BeatClock()
  private last: number | null = null
  private lastMs: number | null = null
  private fallback = 0
  private position = 0

  reset(): void { this.clock.reset(); this.last = null; this.lastMs = null }

  update(frame: Readonly<Cinema2ModuleFrameReadContext>, sync: boolean): number {
    const clock = this.clock.update(frame, sync).beats
    const wall = this.lastMs === null || !Number.isFinite(frame.timestampMs) ? 0 : Math.min(Math.max((frame.timestampMs - this.lastMs) / 1000, 0), 0.25)
    this.lastMs = Number.isFinite(frame.timestampMs) ? frame.timestampMs : this.lastMs
    const delta = this.last === null ? null : clock - this.last
    this.last = clock
    if (delta === null || Math.abs(delta) >= 1.5 || delta > 1e-6) { this.position = clock; this.fallback = clock }
    else { this.fallback += (wall * CINEMA2_BEAT_CLOCK_REFERENCE_BPM) / 60; this.position = this.fallback }
    return this.position
  }
}
