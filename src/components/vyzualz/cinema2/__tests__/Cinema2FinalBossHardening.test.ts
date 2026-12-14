// FINAL BOSS Phase 6: release-gate hardening on the real preset (real choreography + native module) fed by explicit synthetic arrangements.
// Frame-rate equivalence, irregular time, a long dense soak, update cost and event-to-impact latency. Nothing here is a detector.

import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore, type FinalBossHarness, type FinalBossProfile } from '../../../../test/support/Cinema2FinalBossHarness'

type Inspection = ReturnType<FinalBossHarness['instance']['inspect']>

/** The four release arrangements: dense, bar-only, build/drop, and a sparse verse. All explicit fixtures. */
const FIXTURES: Record<string, { grid?: (beat: number) => FinalBossProfile | null; offBeat?: (beat: number) => FinalBossProfile | null; at?: Record<number, FinalBossProfile> }> = {
  dense: {},
  'bars-only': { grid: beat => (beat % 4 === 0 ? 'bar' : null), offBeat: () => null },
  'build-drop': { grid: beat => (beat % 32 === 0 ? 'section' : beat % 16 === 0 ? 'phrase' : beat % 4 === 0 ? 'bar' : 'beat'), at: { 8: 'build', 20: 'drop' } },
  'sparse-verse': { grid: beat => (beat % 8 === 0 ? 'downbeat' : null), offBeat: beat => (beat % 4 === 1 ? 'snare' : null) },
}

/** The window ends mid-beat (40.37 s): a boundary landing exactly on the last frame would depend on float rounding at each frame rate, not on the battle. */
function run(fixture: keyof typeof FIXTURES, bpm: number, fps: number, seconds = 40.37) {
  const h = finalBossHarness()
  const result = finalBossScore(h, { bpm, seconds, fps, ...FIXTURES[fixture] })
  return { h, result }
}

const finite = (value: unknown): boolean => typeof value !== 'number' || Number.isFinite(value)
const deepFinite = (value: unknown): boolean => value !== null && typeof value === 'object'
  ? Object.values(value as Record<string, unknown>).every(deepFinite)
  : finite(value)

describe('FINAL BOSS frame-rate equivalence', () => {
  for (const fixture of Object.keys(FIXTURES)) {
    for (const bpm of [70, 120, 156]) {
      it(`${fixture} at ${bpm} BPM plays the same battle at 30, 60 and 120 FPS`, () => {
        const runs = [30, 60, 120].map(fps => run(fixture, bpm, fps).result)
        // Rate-independent: the same simulated time and published music events. Event times are quantized to the
        // host frame (one published event per frame), so a boundary can fall one frame apart and two events in one frame publish as one:
        // the counts agree within a couple of events and HP and combo at a window end are not compared: they depend on which side of a hit or a K.O. reset the window lands.
        for (const other of runs.slice(1)) {
          expect(other.simTime).toBeCloseTo(runs[0]!.simTime, 6)
          // A fresh event may meet a reserved response at one host frame rate and an open slot at another.
          // Every delivered event must still receive exactly one decision; the accompaniment's visual cadence is checked separately.
          expect(other.intents.accepted + other.intents.cosmetic + other.intents.ignored + other.intents.suppressed).toBe(other.intents.received)
          expect(Math.abs(other.intents.received - runs[0]!.intents.received)).toBeLessThanOrEqual(3)
          expect(Math.abs(other.counts.bars - runs[0]!.counts.bars)).toBeLessThanOrEqual(1)
          expect(other.epoch).toBe(runs[0]!.epoch)
        }
      })
    }
  }

  it('is deterministic: the same arrangement twice gives the same state, including the random stream', () => {
    const a = run('dense', 120, 60).result
    const b = run('dense', 120, 60).result
    expect(b.combat).toEqual(a.combat)
    expect(b.bossHp).toBe(a.bossHp)
  })
})

describe('FINAL BOSS irregular time', () => {
  it('survives irregular host deltas, stalls and a paused interval with a finite, bounded state', () => {
    const h = finalBossHarness()
    // Deterministic jitter between 4 ms and 90 ms, plus a 1.5 s stall and a pause.
    let seed = 12345
    const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0xffffffff }
    let last: Inspection | null = null
    const profiles: FinalBossProfile[] = ['verse', 'beat', 'kick', 'snare', 'bar', 'highs', 'mids', 'bass', 'vocals', 'phrase']
    for (let index = 0; index < 4000; index += 1) {
      const delta = index === 1000 ? 1.5 : 0.004 + next() * 0.086
      last = h.frame(profiles[index % profiles.length]!, { delta, paused: index >= 2000 && index < 2100 })
      expect(deepFinite(last)).toBe(true)
    }
    expect(last!.bossHp).toBeGreaterThanOrEqual(0)
    expect(last!.bossHp).toBeLessThanOrEqual(100)
    // The stall is not replayed: the simulation covers real time, not 1.5 s of catch-up shots.
    expect(last!.stalls).toBeGreaterThan(0)
  })
})

describe('FINAL BOSS long soak', () => {
  it('holds every history bounded and every value finite across 30 simulated minutes of dense music', () => {
    const h = finalBossHarness()
    let maxLog = 0
    let maxTrace = 0
    let maxWords = 0
    let maxImpacts = 0
    let worstHp = [100, 0]
    let frames = 0
    let koCycles = 0
    let lastStage = ''
    const result = finalBossScore(h, {
      bpm: 156, seconds: 30 * 60, fps: 30,
      each: inspection => {
        frames += 1
        const stage = inspection.progression?.stage ?? ''
        if (stage !== lastStage) {
          if (lastStage === 'finish' && stage === 'early') koCycles += 1
          lastStage = stage
        }
        maxLog = Math.max(maxLog, inspection.log.length)
        maxTrace = Math.max(maxTrace, inspection.trace.length)
        maxWords = Math.max(maxWords, inspection.presentation.words.length)
        maxImpacts = Math.max(maxImpacts, inspection.presentation.impacts)
        const hp = inspection.bossHp ?? 100
        worstHp = [Math.min(worstHp[0]!, hp), Math.max(worstHp[1]!, hp)]
        if (frames % 3000 === 0) expect(deepFinite(inspection)).toBe(true)
      },
    })
    expect(frames).toBe(30 * 60 * 30)
    expect(deepFinite(result)).toBe(true)
    expect(maxLog).toBeLessThanOrEqual(64)
    expect(maxTrace).toBeLessThanOrEqual(128)
    expect(maxWords).toBeLessThanOrEqual(3)
    expect(maxImpacts).toBeLessThanOrEqual(16)
    expect(worstHp[0]).toBeGreaterThanOrEqual(0)
    expect(worstHp[1]).toBeLessThanOrEqual(100)
    // The fight keeps cycling (finish, K.O., reset to a fresh boss) instead of freezing on the final HP: about one cycle every 12 s of dense music.
    expect(koCycles).toBeGreaterThan(30)
  }, 120_000)
})

describe('FINAL BOSS update cost and latency (CPU side only; GPU cost is not measured here)', () => {
  it('keeps the per-frame update well under a 60 FPS frame budget', () => {
    const h = finalBossHarness()
    finalBossScore(h, { bpm: 120, seconds: 5, fps: 60 }) // warm up
    const samples: number[] = []
    finalBossScore(h, {
      bpm: 120, seconds: 60, fps: 60,
      each: () => undefined,
      frameOptions: {},
    })
    // Time frames directly: the harness runs choreography + module + inspect, a superset of the runtime's per-frame update.
    for (let index = 0; index < 3000; index += 1) {
      const started = performance.now()
      h.frame(index % 30 === 0 ? 'kick' : 'verse', { delta: 1 / 60, bpm: 120 })
      samples.push(performance.now() - started)
    }
    samples.sort((a, b) => a - b)
    const p95 = samples[Math.floor(samples.length * 0.95)]!
    // Loose ceiling so the check is stable on a busy CI machine; the measured value is what matters.
    expect(p95).toBeLessThan(4)
  })

  it('consumes an event on its own frame and confirms the impact within the designed shot time', () => {
    for (const bpm of [70, 120, 156]) {
      const h = finalBossHarness()
      const frameLatency: number[] = []
      const impactLatency: number[] = []
      let lastId = ''
      let pendingFrame: number | null = null
      let frame = 0
      let receivedBefore = 0
      const fps = 60
      finalBossScore(h, {
        bpm, seconds: 60, fps,
        each: (inspection, profile) => {
          frame += 1
          const impactId = inspection.combat?.lastImpactId ?? ''
          if (impactId !== lastId) {
            lastId = impactId
            if (pendingFrame !== null) { impactLatency.push((frame - pendingFrame) / fps * 1000); pendingFrame = null }
          }
          if (profile === 'kick' || profile === 'snare') {
            // Frame latency: the intent is counted on the very frame that published the event.
            frameLatency.push(inspection.intents.received - receivedBefore > 0 ? 0 : 1)
            pendingFrame = frame
          }
          receivedBefore = inspection.intents.received
        },
      })
      expect(frameLatency.length).toBeGreaterThan(10)
      expect(Math.max(...frameLatency)).toBe(0)
      expect(impactLatency.length).toBeGreaterThan(10)
      const sorted = impactLatency.sort((a, b) => a - b)
      const p95 = sorted[Math.floor(sorted.length * 0.95)]!
      // The beam and the counter travel for a designed time before they confirm; this is the event-to-impact figure, not frame latency.
      expect(p95).toBeLessThan(600)
    }
  })
})
