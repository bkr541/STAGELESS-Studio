import { describe, expect, it } from 'vitest'
import { finalBossHarness } from '../../../../test/support/Cinema2FinalBossHarness'
import type { Cinema2ModuleFrameReadContext } from '../modules/Cinema2ModuleContracts'
import { FINAL_BOSS_BACKWARD_TOLERANCE_SEC, FinalBossTransportGuard, finalBossTransportIdentity } from '../modules/finalBoss/FinalBossTransport'

/** A minimal host frame for the guard on its own; the module tests below use the real choreography. */
function frame(overrides: { time?: number; delta?: number; paused?: boolean; present?: boolean; playing?: boolean; active?: boolean; track?: string | null; generation?: number; level?: number; silence?: number } = {}): Cinema2ModuleFrameReadContext {
  const time = overrides.time ?? 0
  const level = overrides.level ?? 0.6
  return {
    frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: overrides.delta ?? 1 / 60, contextGeneration: overrides.generation ?? 1,
    viewport: { width: 960, height: 540, dpr: 1 },
    audio: { upstream: { sourceId: 's', publisherId: 'p', analysisRevision: 1, timelineRevision: 1, timeSec: time }, discontinuity: { generation: 0 }, features: { overallEnergy: { available: true, value: level }, rms: { available: true, value: level } }, rhythm: {} },
    director: null,
    mood: { silence: overrides.silence ?? 0 },
    transport: {
      sourcePresent: overrides.present ?? true, playing: overrides.playing ?? !overrides.paused, paused: overrides.paused ?? false, animationActive: overrides.active ?? !overrides.paused,
      analysisActive: true, trackId: overrides.track === undefined ? 'track-a' : overrides.track, timeSec: time, bpm: 120, bpmSync: true,
    },
  } as unknown as Cinema2ModuleFrameReadContext
}

describe('FINAL BOSS transport guard', () => {
  it('resets on the first frame and then settles into live play', () => {
    const guard = new FinalBossTransportGuard()
    expect(guard.observe(frame())).toMatchObject({ mode: 'live', reset: true, reason: 'first frame' })
    expect(guard.observe(frame({ time: 1 / 60 }))).toMatchObject({ mode: 'live', reset: false, reason: null })
    expect(guard.resets).toBe(1)
  })

  it('is inactive without a source, without playback or when the host is not animating, and a source appearing later is a fresh start', () => {
    const guard = new FinalBossTransportGuard()
    expect(guard.observe(frame({ present: false })).mode).toBe('inactive')
    expect(guard.observe(frame({ present: false, time: 0.1 })).reset).toBe(false)
    expect(guard.observe(frame({ time: 0.2 }))).toMatchObject({ mode: 'live', reset: true })
    expect(guard.observe(frame({ time: 0.3, playing: false, active: false })).mode).toBe('inactive')
    expect(new FinalBossTransportGuard().observe({ ...frame(), transport: undefined } as unknown as Cinema2ModuleFrameReadContext).mode).toBe('inactive')
  })

  it('treats silence, or no level at all, as silent rather than live and never resets for it', () => {
    const guard = new FinalBossTransportGuard()
    guard.observe(frame())
    expect(guard.observe(frame({ time: 0.1, level: 0 })).mode).toBe('silent')
    expect(guard.observe(frame({ time: 0.2, silence: 0.9 }))).toMatchObject({ mode: 'silent', reset: false })
    expect(guard.observe(frame({ time: 0.3 }))).toMatchObject({ mode: 'live', reset: false })
  })

  it('pauses without a reset, and a resume is flagged so already-present events can be suppressed', () => {
    const guard = new FinalBossTransportGuard()
    guard.observe(frame())
    expect(guard.observe(frame({ time: 0.1, paused: true, delta: 0 }))).toMatchObject({ mode: 'paused', reset: false })
    expect(guard.observe(frame({ time: 0.1, paused: true, delta: 0 })).reset).toBe(false)
    expect(guard.observe(frame({ time: 0.12 }))).toMatchObject({ mode: 'live', reset: false, resumed: true })
    expect(guard.observe(frame({ time: 0.14 })).resumed).toBe(false)
  })

  it('resets on a seek back beyond the jitter tolerance, and on a forward jump beyond ordinary playback', () => {
    const guard = new FinalBossTransportGuard()
    guard.observe(frame({ time: 10 }))
    expect(guard.observe(frame({ time: 10 - FINAL_BOSS_BACKWARD_TOLERANCE_SEC / 2 })).reset).toBe(false)
    expect(guard.observe(frame({ time: 9 }))).toMatchObject({ reset: true, reason: 'seek back' })
    expect(guard.observe(frame({ time: 9.1 })).reset).toBe(false)
    expect(guard.observe(frame({ time: 40 }))).toMatchObject({ reset: true, reason: 'seek forward' })
    // A long host frame (a slow tab) is not a seek as long as it stays inside the delta-scaled window.
    expect(guard.observe(frame({ time: 40.5, delta: 0.1 })).reset).toBe(false)
  })

  it('resets when the context, track, source, discontinuity or revision identity changes', () => {
    const guard = new FinalBossTransportGuard()
    guard.observe(frame())
    expect(guard.observe(frame({ time: 0.1, generation: 2 }))).toMatchObject({ reset: true })
    expect(guard.observe(frame({ time: 0.2, generation: 2, track: 'track-b' }))).toMatchObject({ reset: true })
    const base = frame({ time: 0.3, generation: 2, track: 'track-b' })
    guard.observe(base)
    for (const patch of [
      (value: any) => { value.audio.discontinuity.generation = 1 },
      (value: any) => { value.audio.upstream.analysisRevision = 2 },
      (value: any) => { value.audio.upstream.timelineRevision = 2 },
      (value: any) => { value.audio.upstream.sourceId = 'other' },
      (value: any) => { value.audio.upstream.publisherId = 'other' },
    ]) {
      const next = JSON.parse(JSON.stringify(base)) as Cinema2ModuleFrameReadContext
      patch(next)
      expect(finalBossTransportIdentity(next)).not.toBe(finalBossTransportIdentity(base))
      expect(new FinalBossTransportGuard().observe(base).identity).toBe(finalBossTransportIdentity(base))
    }
  })

  it('resets when the source is removed', () => {
    const guard = new FinalBossTransportGuard()
    guard.observe(frame())
    expect(guard.observe({ ...frame({ time: 0.1, present: false, track: null }), audio: null } as Cinema2ModuleFrameReadContext)).toMatchObject({ mode: 'inactive', reset: true })
  })

  it('forgets everything on dispose', () => {
    const guard = new FinalBossTransportGuard()
    guard.observe(frame()); guard.forget()
    expect(guard.observe(frame({ time: 5 }))).toMatchObject({ reset: true, reason: 'first frame' })
  })
})

describe('FINAL BOSS module with transport', () => {
  const play = (h: ReturnType<typeof finalBossHarness>, frames: number, profile: Parameters<ReturnType<typeof finalBossHarness>['frame']>[0] = 'verse') => {
    let last = h.instance.inspect()
    for (let index = 0; index < frames; index++) last = h.frame(profile)
    return last
  }
  /** Drives a kick, then lets the exchange play out far enough that the boss has taken damage. */
  const damage = (h: ReturnType<typeof finalBossHarness>) => {
    h.frame('kick')
    return play(h, 90)
  }

  it('renders a neutral arena with no source: no encounter, no attacks, no intents', () => {
    const h = finalBossHarness()
    let last = h.frame('kick', { noSource: true })
    for (let index = 0; index < 30; index++) last = h.frame('kick', { noSource: true })
    expect(last).toMatchObject({ source: 'neutral', mode: 'inactive', phase: null, bossHp: null, intents: { received: 0 } })
  })

  it('starts a fresh fight when music begins, and moves HP only through accepted attacks', () => {
    const h = finalBossHarness()
    h.frame('verse')
    expect(h.instance.inspect()).toMatchObject({ source: 'music', mode: 'live', bossHp: 100, phase: 'ready' })
    const hit = damage(h)
    expect(hit.bossHp).toBeLessThan(100)
    expect(hit.intents.accepted).toBe(1)
  })

  it('holds the pose and HP through a pause, discards events that arrive meanwhile and never replays them on resume', () => {
    const h = finalBossHarness()
    h.frame('verse')
    h.frame('kick'); play(h, 8)
    const before = h.instance.inspect()
    const paused = h.frame('kick', { paused: true })
    expect(paused.mode).toBe('paused')
    for (let index = 0; index < 20; index++) h.frame('kick', { paused: true })
    const held = h.instance.inspect()
    expect(held.simTime).toBe(before.simTime)
    expect(held.bossHp).toBe(before.bossHp)
    expect(held.intents.accepted).toBe(before.intents.accepted)
    // Resume on the very kick that was on screen when the pause began: it is not a new attack.
    const resumed = h.frame('kick', { repeat: true })
    expect(resumed.mode).toBe('live')
    expect(resumed.epoch).toBe(before.epoch)
    expect(resumed.intents.accepted).toBe(before.intents.accepted)
    play(h, 60)
    expect(h.instance.inspect().intents.accepted).toBe(before.intents.accepted)
    // A genuinely new kick after the resume is accepted normally.
    h.frame('kick')
    expect(h.instance.inspect().intents.accepted).toBe(before.intents.accepted + 1)
  })

  it('starts a fresh boss on a seek, suppressing the event that was on screen at the new position', () => {
    const h = finalBossHarness()
    h.frame('verse')
    const hurt = damage(h)
    expect(hurt.bossHp).toBeLessThan(100)
    const seeked = h.frame('kick', { time: 4 })
    expect(seeked).toMatchObject({ bossHp: 100, phase: 'ready', epoch: hurt.epoch + 1, resets: hurt.resets + 1 })
    expect(seeked.intents.accepted).toBe(hurt.intents.accepted)
    // The shared publication also changes its discontinuity identity on a jump, so the guard may name either cause; the reset is what matters.
    expect(seeked.log.at(-1)).toMatchObject({ kind: 'reset', outcome: 'accepted' })
    expect(seeked.log.at(-1)!.reason).toMatch(/seek|changed/)
    // The kick that was on screen at the new position is not an attack: nothing was queued for it and HP is untouched.
    expect(seeked.log.filter(entry => entry.kind === 'kick')).toHaveLength(hurt.log.filter(entry => entry.kind === 'kick').length)
    // Verify suppression before the new score is due, rather than expecting a live battle to stay idle indefinitely.
    for (let index = 0; index < 12; index++) h.frame('verse')
    expect(h.instance.inspect()).toMatchObject({ bossHp: 100, intents: { accepted: hurt.intents.accepted } })
    // The next distinct kick is a real one.
    h.frame('kick'); expect(h.instance.inspect().log.at(-1)).toMatchObject({ kind: 'kick', outcome: 'accepted' })
  })

  it('starts a fresh boss on a seek back as well', () => {
    const h = finalBossHarness()
    h.frame('verse', { time: 30 })
    damage(h)
    const back = h.frame('verse', { time: 10 })
    expect(back).toMatchObject({ bossHp: 100, phase: 'ready' })
    expect(back.log.some(entry => entry.kind === 'reset' && /seek|changed/.test(entry.reason))).toBe(true)
  })

  it('starts a fresh boss on a track change, with the previous track\'s events dropped', () => {
    const h = finalBossHarness()
    h.frame('verse')
    const hurt = damage(h)
    const next = h.frame('verse', { track: 'another-track' })
    expect(next).toMatchObject({ bossHp: 100, epoch: hurt.epoch + 1 })
    expect(next.log.some(entry => entry.reason === 'source, track, revision or discontinuity changed')).toBe(true)
  })

  it('starts a fresh boss on a context restore', () => {
    const h = finalBossHarness()
    h.frame('verse')
    const hurt = damage(h)
    const restored = h.frame('verse', { contextGeneration: 2 })
    expect(restored).toMatchObject({ bossHp: 100, epoch: hurt.epoch + 1 })
  })

  it('settles on silence: no attacks are accepted, the arena keeps running and the fight resumes with the music', () => {
    const h = finalBossHarness()
    h.frame('verse'); h.frame('kick'); play(h, 4)
    const settled = h.frame('silence')
    expect(settled.mode).toBe('silent')
    for (let index = 0; index < 5; index++) h.frame('silence')
    const before = h.instance.inspect()
    const ignored = h.frame('kick', { level: 0 })
    expect(ignored.log.at(-1)).toMatchObject({ kind: 'kick', outcome: 'ignored', reason: 'silence' })
    expect(ignored.intents.accepted).toBe(before.intents.accepted)
    expect(ignored.simTime).toBeGreaterThan(before.simTime)
    expect(ignored.epoch).toBe(before.epoch)
    play(h, 20)
    expect(h.frame('kick').log.at(-1)).toMatchObject({ kind: 'kick', outcome: 'accepted' })
  })

  it('returns to the neutral arena when the source is removed, and a new source gets a new fight', () => {
    const h = finalBossHarness()
    h.frame('verse'); damage(h)
    const gone = h.frame('verse', { noSource: true })
    expect(gone).toMatchObject({ source: 'neutral', mode: 'inactive', phase: null })
    const back = h.frame('verse')
    expect(back).toMatchObject({ source: 'music', bossHp: 100, phase: 'ready' })
    expect(back.epoch).toBeGreaterThanOrEqual(gone.epoch)
  })

  it('does not run the development preview while music plays, even with the hidden switch on', () => {
    const h = finalBossHarness({ previewCombat: true })
    expect(h.frame('verse', { noSource: true }).source).toBe('preview')
    expect(h.frame('verse').source).toBe('music')
    // With no source the explicit fixture is allowed again; with the switch off (the default) the arena stays neutral.
    expect(h.frame('verse', { noSource: true }).source).toBe('preview')
    expect(finalBossHarness().frame('verse', { noSource: true }).source).toBe('neutral')
  })

  it('discards its state on dispose and never throws on a late action', () => {
    const h = finalBossHarness()
    h.frame('verse'); damage(h)
    h.instance.lifecycle.dispose()
    expect(h.instance.inspect()).toMatchObject({ source: 'neutral', phase: null, log: [] })
    expect(() => h.instance.handleAction?.('queueCombatIntent', { targetId: 'x', contributorId: 'y', eventId: 'late', priority: 0, payload: { kind: 'kick' } } as never)).not.toThrow()
    expect(() => h.instance.handleAction?.('queueCombatIntent', { targetId: 'x', contributorId: 'y', eventId: 'bad', priority: 0, payload: 'nonsense' } as never)).not.toThrow()
    expect(h.instance.inspect().intents.invalid).toBeGreaterThanOrEqual(1)
  })
})
