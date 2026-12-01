import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { ROBOTIC_BIRTH_PALETTE, ROBOTIC_BIRTH_SILENCE, roboticBirthPose, type RoboticBirthColor, type RoboticBirthPose } from './RoboticBirthDomain'

/**
 * Timing and control reads for ROBOTIC BIRTH. Motion runs on the shared beat clock (locked to the track's tempo with BPM Sync), keeps
 * a slow idle performance when nothing is playing, and holds its pose while paused.
 */
export class RoboticBirthPerformance {
  private readonly clock = new Cinema2BeatClock()
  private params: Cinema2ModuleParameterReadFacet | null = null
  private lastBeat: number | null = null
  private lastTimestamp: number | null = null
  /** Musical position of the performance, in beats (scaled by Animation Rate). */
  phase = 0
  /** Seconds of animation (for continuous spin that should not stop with the beat grid). */
  time = 0

  n(key: string, fallback: number, min = 0, max = 1): number {
    const value = this.params?.get(key)
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
  }

  color(key: RoboticBirthColor): readonly number[] {
    const value = this.params?.get(key)
    return Array.isArray(value) && value.length >= 3 && value.slice(0, 3).every(c => typeof c === 'number' && Number.isFinite(c)) ? value as number[] : ROBOTIC_BIRTH_PALETTE[key]
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext): void {
    this.params = parameters
    const transport = frame.transport
    const active = transport?.playing === true && transport.animationActive && !transport.paused
    // With no track loaded the figure keeps a slow idle performance; with a paused track it holds still.
    const idle = !transport?.sourcePresent && !transport?.paused
    const delta = Math.min(.1, Math.max(0, idle && this.lastTimestamp !== null ? (frame.timestampMs - this.lastTimestamp) / 1000 : frame.deltaTimeSec))
    this.lastTimestamp = frame.timestampMs
    const timing = { ...frame, deltaTimeSec: active || idle ? delta : 0, ...(transport ? { transport: { ...transport, animationActive: active || idle } } : {}) }
    const beat = this.clock.update(timing, parameters.get('bpm-sync') !== false && transport?.bpmSync !== false, 90).beats
    if (this.lastBeat !== null && (active || idle)) {
      this.phase += Math.max(0, Math.min(1, beat - this.lastBeat)) * this.n('animation-rate', 1, .25, 2) * (active ? 1 : .6)
      this.time += delta
    }
    this.lastBeat = beat
  }

  pose(): RoboticBirthPose {
    return roboticBirthPose(this.phase, {
      reach: this.n('reach', .6), fingerCurl: this.n('finger-curl', .55), fingerMotion: this.n('finger-motion', .6),
      wristMotion: this.n('wrist-motion', .5), corePulse: this.n('core-pulse', .7),
    }, ROBOTIC_BIRTH_SILENCE)
  }

  inspect() { return { phase: this.phase, time: this.time } }
}
