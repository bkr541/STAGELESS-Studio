import { evaluateCinema2MarqueeCrowdFlash, CINEMA2_MARQUEE_ZERO_IMPULSES, type Cinema2MarqueeFixtureAddress, type Cinema2MarqueeImpulses, type Cinema2MarqueePerformanceFrame } from './Cinema2MarqueeDomain'

export interface MarqueeFlashCue {
  readonly epoch: number
  readonly serial: number
  readonly timeSec: number
  readonly active: boolean
  readonly events: Readonly<Cinema2MarqueeImpulses>
}

/** Shared musical cues select spatial groups; this bank only authors optical timing, never detects music. */
export class Cinema2MarqueeFlashBank {
  private epoch = -1
  private serial = -1
  private nextAllowed = 0
  private lastCueTime = 0
  private pending: { frame: Cinema2MarqueePerformanceFrame; serial: number; time: number } | null = null
  private reduced: boolean | null = null
  private readonly starts: Float64Array
  private readonly peaks: Float32Array
  private readonly gains: Float32Array

  constructor(private readonly addresses: readonly Cinema2MarqueeFixtureAddress[]) {
    this.starts = new Float64Array(addresses.length).fill(-Infinity)
    this.peaks = new Float32Array(addresses.length)
    this.gains = new Float32Array(addresses.length)
  }

  update(cue: MarqueeFlashCue, performance: Cinema2MarqueePerformanceFrame, reduced: boolean): Float32Array {
    const now = cue.timeSec
    if (cue.epoch !== this.epoch || this.reduced !== reduced || !cue.active) {
      this.epoch = cue.epoch; this.reduced = reduced; this.serial = -1
      this.nextAllowed = now; this.lastCueTime = now; this.pending = null
      this.starts.fill(-Infinity); this.peaks.fill(0); this.gains.fill(0)
    }
    if (!cue.active) { this.serial = cue.serial; return this.gains }
    if (cue.serial !== this.serial) {
      this.serial = cue.serial
      if (Object.values(cue.events).some(value => value > 0)) {
        this.lastCueTime = now
        // A waiting drop outranks a subsequent ordinary cue during the refractory interval.
        if (!this.pending || cue.events.drop >= this.pending.frame.impulses.drop) {
          this.pending = { frame: { ...performance, impulses: cue.events }, serial: cue.serial, time: now }
        }
      }
    }
    if (this.pending && now - this.pending.time > .5) this.pending = null
    if (now >= this.nextAllowed) {
      const idle = !this.pending && now - this.lastCueTime >= 1.3 && performance.signals.overall < .15
      if (this.pending || idle) {
        const event = this.pending ?? { frame: { ...performance, impulses: CINEMA2_MARQUEE_ZERO_IMPULSES }, serial: Math.floor(now / 1.3), time: now }
        const drop = event.frame.impulses.drop > .5
        const limit = reduced ? (drop ? 8 : 4) : idle ? 3 : drop ? 32 : performance.pattern === 'premiere-burst' ? 23 : 15
        const candidates = this.addresses.map((address, index) => ({ index, gain: evaluateCinema2MarqueeCrowdFlash(address, event.frame, event.serial) }))
          .filter(({ index, gain }) => gain > .22 && now - this.starts[index]! >= (reduced ? 1.2 : .65))
          .sort((a, b) => b.gain - a.gain || ((a.index * 37 + event.serial * 19) % 101) - ((b.index * 37 + event.serial * 19) % 101))
        for (const [rank, candidate] of candidates.slice(0, limit).entries()) {
          this.starts[candidate.index] = now + (rank % 4) * (reduced ? .018 : .024)
          this.peaks[candidate.index] = candidate.gain
        }
        this.nextAllowed = now + (reduced ? .85 : .38)
        this.pending = null
        if (idle) this.lastCueTime = now
      }
    }
    for (let index = 0; index < this.gains.length; index += 1) {
      const age = now - this.starts[index]!
      // Instantaneous photographic exposure with a soft optical tail; no sustained flash.
      this.gains[index] = age < 0 || age > .28 ? 0 : this.peaks[index]! * Math.exp(-age / (reduced ? .045 : .075)) * (reduced ? .18 : 1)
    }
    return this.gains
  }
}
