import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore } from '../../../../test/support/Cinema2FinalBossHarness'
import { FINAL_BOSS_PATTERN_IDS } from '../modules/finalBoss/FinalBossPatterns'

describe('FINAL BOSS musical battle accompaniment', () => {
  it('keeps the same alternating exchange cadence at 30, 60 and 120 FPS', () => {
    const runs = [30, 60, 120].map(fps => {
      const h = finalBossHarness()
      h.frame('verse', { bpm: 120, rhythmEvents: false, delta: 1 / fps })
      finalBossScore(h, { bpm: 120, seconds: 12, fps, grid: () => null, offBeat: () => null, frameOptions: { rhythmEvents: false } })
      return h.instance.inspect().log.filter(entry => entry.kind === 'battle-score').map(entry => entry.commands[0]!.split('#')[0])
    })
    expect(runs[0]).toEqual(runs[1])
    expect(runs[1]).toEqual(runs[2])
  })
  it('keeps both sides fighting without drum detections in every pattern at slow and fast tempos', () => {
    for (const bpm of [70, 156]) for (const pattern of FINAL_BOSS_PATTERN_IDS) {
      const h = finalBossHarness({ pattern })
      h.frame('verse', { bpm, rhythmEvents: false })
      let lastImpact = '', lastAt = 0, maximumGap = 0, shields = 0, hits = 0
      finalBossScore(h, { bpm, seconds: 20, grid: () => null, offBeat: () => null, frameOptions: { rhythmEvents: false }, each: state => {
        const id = state.combat!.lastImpactId
        if (id && id !== lastImpact) {
          maximumGap = Math.max(maximumGap, state.simTime - lastAt)
          lastAt = state.simTime
          lastImpact = id
          if (id.endsWith('boss-counter')) shields++
          else hits++
        }
      } })
      expect(shields, `${pattern} at ${bpm}: enemy fire`).toBeGreaterThan(3)
      expect(hits, `${pattern} at ${bpm}: hero fire`).toBeGreaterThan(0)
      expect(maximumGap, `${pattern} at ${bpm}: gap`).toBeLessThan(3)
    }
  })

  it('reserves enemy responses under dense kick traffic instead of starving them behind player attacks', () => {
    const h = finalBossHarness({ pattern: 'barrage' })
    h.frame('verse')
    let counterImpacts = 0, previous = ''
    finalBossScore(h, { bpm: 120, seconds: 12, grid: () => 'kick', offBeat: () => 'kick', each: state => {
      const id = state.combat!.lastImpactId
      if (id !== previous && id.endsWith('boss-counter')) counterImpacts++
      previous = id
    } })
    expect(counterImpacts).toBeGreaterThan(3)
  })

  it('ramps an imported UP section by its position, holds on pause, then releases once at its end', () => {
    const h = finalBossHarness()
    const section = { type: 'build' as const, label: 'UP 8', startSec: 0, endSec: 8 }
    h.frame('verse', { section, rhythmEvents: false })
    const charges: number[] = []
    for (let index = 0; index < 240; index++) {
      const state = h.frame('verse', { section, rhythmEvents: false, delta: 1 / 30 })
      if (index % 60 === 0) charges.push(state.buildCharge)
    }
    expect(charges[0]).toBeGreaterThan(0)
    expect(charges[3]).toBeGreaterThan(charges[0]! + 0.4)
    const held = h.instance.inspect().buildCharge
    expect(h.frame('verse', { paused: true, section, rhythmEvents: false }).buildCharge).toBe(held)
    // Resume in the build, then cross its real boundary; no synthetic drop event is supplied.
    h.frame('verse', { section, rhythmEvents: false })
    const next = { type: 'verse' as const, label: 'VERSE', startSec: 8, endSec: 24 }
    for (let index = 0; index < 120; index++) h.frame('verse', { section: next, rhythmEvents: false, delta: 1 / 30 })
    const releases = h.instance.inspect().log.filter(entry => entry.kind === 'battle-score' && entry.commands.some(command => command.startsWith('critical#')))
    expect(releases).toHaveLength(1)
  })

  it('does not schedule battle actions in silence, on pause, without a source, or at zero Music Reactivity', () => {
    for (const mode of ['silence', 'pause', 'absent', 'zero'] as const) {
      const h = finalBossHarness(mode === 'zero' ? { musicReactivity: 0 } : {})
      for (let frame = 0; frame < 240; frame++) h.frame(mode === 'silence' ? 'silence' : 'verse', { delta: 1 / 30, paused: mode === 'pause', noSource: mode === 'absent', rhythmEvents: false })
      expect(h.instance.inspect().log.filter(entry => entry.kind === 'battle-score'), mode).toHaveLength(0)
    }
  })
})
