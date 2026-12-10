import type { Cinema2ModuleFrameReadContext } from '../Cinema2ModuleContracts'

/**
 * FINAL BOSS transport guard (Phase 3). It watches the host frame's transport and audio identity and tells the module when the music's timeline
 * has changed under it. It follows the LIL BOY pattern: an identity made of the context generation, the track, the audio source and publisher,
 * the discontinuity generation and the analysis and timeline revisions; a jump back in time, or a jump forward larger than ordinary playback, is
 * a seek.
 *
 * Deliberate MVP behavior: after any such change the battle restarts at the current musical location with a fresh boss. History is never
 * replayed, and an event that was already on screen when playback started or resumed is suppressed, so no ghost attack can follow a seek.
 */
export type FinalBossTransportMode =
  /** No source, or a source without usable analysis: the arena is neutral and nothing attacks. */
  | 'inactive'
  /** Playing with music evidence: events are accepted. */
  | 'live'
  /** Playing with no level (silence, or an audio-only source without a grid): the arena settles, no attacks. */
  | 'silent'
  /** Paused: the pose, HP and effect clocks hold; rendering stays live; events are discarded. */
  | 'paused'

export interface FinalBossTransportView {
  readonly mode: FinalBossTransportMode
  readonly identity: string
  /** True on the first frame, and whenever the timeline or source changed: build a fresh encounter and clear the queue and its memory. */
  readonly reset: boolean
  readonly resumed: boolean
  readonly reason: string | null
  readonly timeSec: number
}

/** A backwards step larger than this is a seek (it matches LIL BOY's tolerance for jitter in a published time). */
export const FINAL_BOSS_BACKWARD_TOLERANCE_SEC = 0.035
export const FINAL_BOSS_MIN_FORWARD_JUMP_SEC = 1
export const FINAL_BOSS_FORWARD_JUMP_FRAMES = 6
/** Silence gate shared with the mood conductor and LIL BOY: at or above this the music is treated as stopped. */
export const FINAL_BOSS_SILENCE_GATE = 0.5

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const hasLevel = (signal: { available: boolean; value: number | null } | undefined): boolean => signal?.available === true && finite(signal.value) && signal.value > 0

/** Identity of the music timeline for a frame. A change in any part means "a different musical moment": reset. */
export function finalBossTransportIdentity(frame: Readonly<Cinema2ModuleFrameReadContext>): string {
  return JSON.stringify([
    frame.contextGeneration,
    frame.transport?.trackId ?? null,
    frame.audio?.upstream.sourceId ?? null,
    frame.audio?.upstream.publisherId ?? null,
    frame.audio?.discontinuity.generation ?? null,
    frame.audio?.upstream.analysisRevision ?? null,
    frame.audio?.upstream.timelineRevision ?? null,
  ])
}

/** The ids of the discrete events the frame carries right now. They are provenance only: the module never spawns an attack from them. */
export function finalBossRawEventIds(frame: Readonly<Cinema2ModuleFrameReadContext>): readonly string[] {
  const rhythm = frame.audio?.rhythm
  const ids: string[] = []
  if (rhythm) {
    for (const event of [rhythm.kick, rhythm.snare, rhythm.transient, rhythm.beat, rhythm.downbeat, rhythm.fixedClocks?.[4]?.boundary]) if (event?.id) ids.push(event.id)
  }
  const transition = frame.director?.context.transition
  if (transition?.eventId) ids.push(transition.eventId)
  return ids
}

export class FinalBossTransportGuard {
  private identity: string | null = null
  private lastMode: FinalBossTransportMode = 'inactive'
  private lastTimeSec: number | null = null
  private suppressed = new Set<string>()
  /** Number of resets seen, for diagnostics. */
  resets = 0

  forget(): void {
    this.identity = null
    this.lastMode = 'inactive'
    this.lastTimeSec = null
    this.suppressed = new Set()
  }

  /** True when an action event id belongs to a raw event that was already present at a reset or resume. */
  isSuppressed(actionEventId: string): boolean {
    for (const raw of this.suppressed) if (actionEventId === raw || actionEventId.startsWith(`${raw}:`)) return true
    return false
  }

  observe(frame: Readonly<Cinema2ModuleFrameReadContext>): FinalBossTransportView {
    const transport = frame.transport
    const identity = finalBossTransportIdentity(frame)
    const timeSec = finite(transport?.timeSec) ? transport.timeSec : (frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec)
    const mode = this.modeOf(frame)

    let reason: string | null = null
    if (this.identity === null) reason = 'first frame'
    else if (identity !== this.identity) reason = 'source, track, revision or discontinuity changed'
    else if (this.lastMode === 'inactive' && mode !== 'inactive') reason = 'source appeared'
    else if (this.lastTimeSec !== null && finite(timeSec)) {
      const step = timeSec - this.lastTimeSec
      if (step < -FINAL_BOSS_BACKWARD_TOLERANCE_SEC) reason = 'seek back'
      else if (step > Math.max(FINAL_BOSS_MIN_FORWARD_JUMP_SEC, frame.deltaTimeSec * FINAL_BOSS_FORWARD_JUMP_FRAMES)) reason = 'seek forward'
    }
    if (mode === 'inactive' && this.lastMode !== 'inactive' && reason === null) reason = 'source removed'

    const reset = reason !== null
    const resumed = !reset && this.lastMode === 'paused' && mode !== 'paused'
    const raw = finalBossRawEventIds(frame)
    if (reset || resumed) this.suppressed = new Set(raw)
    else if (this.suppressed.size > 0) { const present = new Set(raw); for (const id of this.suppressed) if (!present.has(id)) this.suppressed.delete(id) }
    if (reset) this.resets += 1

    this.identity = identity
    this.lastMode = mode
    this.lastTimeSec = finite(timeSec) ? timeSec : this.lastTimeSec
    return Object.freeze({ mode, identity, reset, resumed, reason, timeSec: finite(timeSec) ? timeSec : 0 })
  }

  private modeOf(frame: Readonly<Cinema2ModuleFrameReadContext>): FinalBossTransportMode {
    const transport = frame.transport
    // A host with no transport at all is a controlled test host; production always provides one and the scene renders neutral without it.
    if (!transport || !transport.sourcePresent) return 'inactive'
    if (transport.paused) return 'paused'
    if (!transport.animationActive || !transport.playing) return 'inactive'
    const audio = frame.audio
    const level = audio != null && (hasLevel(audio.features.overallEnergy) || hasLevel(audio.features.rms))
    const silence = frame.mood?.silence ?? 0
    return level && silence < FINAL_BOSS_SILENCE_GATE ? 'live' : 'silent'
  }
}
