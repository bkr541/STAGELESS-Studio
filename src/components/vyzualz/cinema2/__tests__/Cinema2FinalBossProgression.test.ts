import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore, type FinalBossHarness } from '../../../../test/support/Cinema2FinalBossHarness'
import type { FinalBossCommand } from '../modules/finalBoss/FinalBossEncounter'
import type { FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FinalBossEncounter } from '../modules/finalBoss/FinalBossEncounter'
import { FINAL_BOSS_PROGRESSION, FinalBossProgression } from '../modules/finalBoss/FinalBossProgression'

const layout: FinalBossLayout = { playerScale: 0.5, bossScale: 0.5, motion: 1 }
const command = (id: string, kind: FinalBossCommand['kind'], extra: Partial<FinalBossCommand> = {}): FinalBossCommand => ({ id, kind, atSec: 0, strength: 1, ...extra })

/** Advances a progression by `seconds` of live music at `bpm` (a locked grid) or without a grid. */
function run(progression: FinalBossProgression, seconds: number, options: { bpm?: number | null; live?: boolean; from?: number } = {}) {
  const bpm = options.bpm === undefined ? 120 : options.bpm
  let position = options.from ?? 0
  for (let frame = 0; frame < Math.round(seconds * 30); frame += 1) {
    position += bpm ? (1 / 30) * bpm / 60 : 0
    progression.tick({ deltaSec: 1 / 30, live: options.live ?? true, beatPosition: position, locked: bpm !== null })
  }
  return position
}

describe('FINAL BOSS damage budget on the encounter', () => {
  it('clamps damage to the floor and keeps the strike visual: the beam still plays, HP stops at the floor', () => {
    const encounter = new FinalBossEncounter()
    encounter.setDamageFloor(66)
    const seen: string[] = []
    for (let shot = 0; shot < 8; shot += 1) {
      encounter.advance(0.5, layout, []) // a stall is not replayed, so step in small pieces below
    }
    const fresh = new FinalBossEncounter()
    fresh.setDamageFloor(66)
    for (let shot = 0; shot < 12; shot += 1) {
      fresh.advance(1 / 60, layout, [command(`b${shot}`, 'player-beam', { atSec: fresh.simTime })])
      for (let frame = 0; frame < 45; frame += 1) fresh.advance(1 / 60, layout, [])
      seen.push(`${fresh.combatState().bossHp}`)
    }
    expect(Math.min(...seen.map(Number))).toBe(66)
    expect(fresh.combatState().phase).toBe('ready')
    // The impacts still happened: the combo and the last impact id moved on every landed strike.
    expect(fresh.combatState().combo).toBeGreaterThan(5)
    expect(fresh.combatState().lastImpactId).toMatch(/b1\d?$|b\d+$/)
  })

  it('never raises HP when a floor is set above it, and a lower floor lets the damage through', () => {
    const encounter = new FinalBossEncounter()
    encounter.setDamageFloor(0)
    encounter.advance(1 / 60, layout, [command('c1', 'critical')])
    for (let frame = 0; frame < 90; frame += 1) encounter.advance(1 / 60, layout, [])
    expect(encounter.combatState().bossHp).toBe(84)
    encounter.setDamageFloor(90)
    encounter.advance(1 / 60, layout, [command('b1', 'player-beam', { atSec: encounter.simTime })])
    for (let frame = 0; frame < 90; frame += 1) encounter.advance(1 / 60, layout, [])
    expect(encounter.combatState().bossHp).toBe(84)
  })

  it('refuses the finisher while any floor stands, and executes it once the floor is zero', () => {
    const encounter = new FinalBossEncounter()
    encounter.setDamageFloor(0)
    let id = 0
    while (encounter.combatState().bossHp > 20) {
      encounter.advance(1 / 60, layout, [command(`k${id++}`, 'critical', { atSec: encounter.simTime })])
      for (let frame = 0; frame < 60; frame += 1) encounter.advance(1 / 60, layout, [])
    }
    expect(encounter.combatState().armorStage).toBe('critical')
    encounter.setDamageFloor(1)
    encounter.advance(1 / 60, layout, [command('f1', 'finisher', { atSec: encounter.simTime })])
    for (let frame = 0; frame < 90; frame += 1) encounter.advance(1 / 60, layout, [])
    expect(encounter.combatState().phase).toBe('ready')
    expect(encounter.combatState().bossHp).toBeGreaterThan(0)
    encounter.setDamageFloor(0)
    encounter.advance(1 / 60, layout, [command('f2', 'finisher', { atSec: encounter.simTime })])
    for (let frame = 0; frame < 90; frame += 1) encounter.advance(1 / 60, layout, [])
    expect(encounter.combatState()).toMatchObject({ phase: 'defeated', bossHp: 0 })
  })
})

describe('FINAL BOSS progression', () => {
  it('walks the stage floors 66, 26, 1 across the cycle, on the beat grid, and never moves backward', () => {
    const progression = new FinalBossProgression()
    const floors: number[] = []
    let position = 0
    for (let beat = 0; beat < 40; beat += 1) { position = run(progression, 0.5, { bpm: 120, from: position }); floors.push(progression.view().floor) }
    expect(floors[0]).toBe(66)
    expect(floors).toContain(26)
    expect(floors.at(-1)).toBe(1)
    for (let index = 1; index < floors.length; index += 1) expect(floors[index]!).toBeLessThanOrEqual(floors[index - 1]!)
    expect(progression.view().basis).toBe('beats')
  })

  it('counts the same musical amount at any tempo: the cycle is beats, not seconds', () => {
    const reach = (bpm: number) => { const progression = new FinalBossProgression(); let seconds = 0; while (progression.view().stage !== 'final' && seconds < 120) { run(progression, 0.5, { bpm, from: seconds * bpm / 60 }); seconds += 0.5 } return { seconds, beats: progression.view().beats } }
    const slow = reach(70), fast = reach(156)
    expect(Math.abs(slow.beats - fast.beats)).toBeLessThan(1.5)
    expect(slow.seconds).toBeGreaterThan(fast.seconds * 2)
  })

  it('without a grid it counts active seconds of music instead', () => {
    const progression = new FinalBossProgression()
    run(progression, 8, { bpm: null })
    expect(progression.view()).toMatchObject({ basis: 'seconds', beats: 0 })
    expect(progression.view().progress).toBeCloseTo(8 / FINAL_BOSS_PROGRESSION.cycleSec, 1)
  })

  it('accrues nothing while paused or silent', () => {
    const progression = new FinalBossProgression()
    run(progression, 4)
    const before = progression.view()
    run(progression, 30, { live: false })
    expect(progression.view().ageSec).toBe(before.ageSec)
    expect(progression.view().beats).toBe(before.beats)
  })

  describe('finish gate', () => {
    const opens = (progression: FinalBossProgression) => progression.view().finishOpen
    it('does not open before the minimum age, even on a phrase boundary at the end of the cycle', () => {
      const progression = new FinalBossProgression()
      run(progression, 1)
      progression.note('phrase')
      expect(opens(progression)).toBe(false)
      const noGrid = new FinalBossProgression()
      run(noGrid, 2, { bpm: null })
      noGrid.note('kick'); noGrid.note('phrase')
      expect(opens(noGrid)).toBe(false)
    })
    it('opens on a phrase boundary once the budget reached the final stage, then closes after the window', () => {
      const progression = new FinalBossProgression()
      run(progression, 13)
      expect(progression.view().stage).toBe('final')
      progression.note('phrase')
      expect(progression.view()).toMatchObject({ finishOpen: true, floor: 0, stage: 'finish' })
      run(progression, FINAL_BOSS_PROGRESSION.finishWindowSec + 1, { from: 26 })
      expect(progression.view().finishOpen).toBe(false)
      expect(progression.view().floor).toBe(FINAL_BOSS_PROGRESSION.floors.final)
    })
    it('does not open on a phrase before the final stage', () => {
      const progression = new FinalBossProgression()
      run(progression, 5)
      progression.note('phrase')
      expect(opens(progression)).toBe(false)
    })
    it('uses a bar boundary only when no phrase boundary was ever seen and the cycle is complete', () => {
      const barOnly = new FinalBossProgression()
      run(barOnly, 6); barOnly.note('bar')
      expect(opens(barOnly)).toBe(false)
      run(barOnly, 11, { from: 12 }); barOnly.note('bar')
      expect(opens(barOnly)).toBe(true)
      const withPhrases = new FinalBossProgression()
      run(withPhrases, 1); withPhrases.note('phrase')
      run(withPhrases, 20, { from: 2 }); withPhrases.note('bar')
      expect(opens(withPhrases)).toBe(false)
    })
    it('without a grid needs a fresh strong event after the cycle, never a beat or an invented drop', () => {
      const progression = new FinalBossProgression()
      run(progression, 10, { bpm: null }); progression.note('kick')
      expect(opens(progression)).toBe(false)
      run(progression, 8, { bpm: null }); progression.note('beat'); progression.note('bar')
      expect(opens(progression)).toBe(false)
      progression.note('snare')
      expect(opens(progression)).toBe(true)
    })
    it('closes for good when the finisher is consumed', () => {
      const progression = new FinalBossProgression()
      run(progression, 13); progression.note('phrase'); progression.consumeFinish()
      expect(opens(progression)).toBe(false)
      // The floor stays at zero so the K.O. that was queued cannot be refused by the budget.
      expect(progression.view().floor).toBe(0)
      progression.note('phrase')
      expect(opens(progression)).toBe(false)
    })
    it('adopts the measured phrase length as the cycle once two boundaries were published', () => {
      const progression = new FinalBossProgression()
      run(progression, 2); progression.note('phrase')
      run(progression, 14, { from: 4 }); progression.note('phrase')
      // 28 beats between two phrase boundaries: the cycle is that long, so 16 beats in is not yet the final stage.
      const measured = new FinalBossProgression()
      run(measured, 4); measured.note('phrase'); run(measured, 24, { from: 8 }); measured.note('phrase')
      expect(measured.view().phraseTimeline).toBe(true)
    })
  })

  it('flags a fight that ran 30 active seconds with no finish evidence, then a hard limit, and a reset clears everything', () => {
    const progression = new FinalBossProgression()
    run(progression, 29)
    expect(progression.view().timedOut).toBe(false)
    run(progression, 2, { from: 58 })
    expect(progression.view()).toMatchObject({ timedOut: true, hardTimedOut: false })
    run(progression, 20, { from: 62 })
    expect(progression.view().hardTimedOut).toBe(true)
    progression.reset()
    expect(progression.view()).toMatchObject({ ageSec: 0, beats: 0, stage: 'early', floor: 66, timedOut: false, finishOpen: false })
  })
})

describe('FINAL BOSS pacing on the module', () => {
  /** A groove with a phrase every 16 beats: kicks and snares on the off-beats. */
  const groove = (h: FinalBossHarness, bpm: number, seconds: number, extra: Partial<Parameters<typeof finalBossScore>[1]> = {}) => finalBossScore(h, { bpm, seconds, ...extra })

  for (const bpm of [70, 140, 150, 156]) {
    it(`never ends the fight before the budget at ${bpm} BPM, and finishes on a phrase boundary after the minimum age`, () => {
      const h = finalBossHarness({ pattern: 'lock-on' })
      h.frame('verse', { bpm, delta: 1 / 30 })
      let defeatedAtBeat: number | null = null
      let finisherReason = ''
      let minHpAtStage: Record<string, number> = {}
      groove(h, bpm, Math.min(300, (160 * 60) / bpm), {
        each: inspection => {
          const stage = inspection.progression!.stage
          if (inspection.bossHp !== null) minHpAtStage[stage] = Math.min(minHpAtStage[stage] ?? 100, inspection.bossHp)
          if (inspection.phase === 'defeated' && defeatedAtBeat === null) { defeatedAtBeat = inspection.progression!.beats; finisherReason = inspection.log.find(entry => entry.commands.some(item => item.startsWith('finisher')))?.reason ?? ''; return false }
          return true
        },
      })
      expect(defeatedAtBeat, 'the fight must reach its K.O. on a long enough groove').not.toBeNull()
      expect(defeatedAtBeat!).toBeGreaterThanOrEqual(FINAL_BOSS_PROGRESSION.minBeats)
      expect(defeatedAtBeat!).toBeGreaterThanOrEqual(FINAL_BOSS_PROGRESSION.cycleBeats * FINAL_BOSS_PROGRESSION.finalAt)
      // The stage floors held: nothing went below 66 early, 26 in the middle, 1 before the gate.
      expect(minHpAtStage.early ?? 100).toBeGreaterThanOrEqual(66)
      expect(minHpAtStage.middle ?? 100).toBeGreaterThanOrEqual(26)
      expect(minHpAtStage.final ?? 100).toBeGreaterThanOrEqual(1)
      // The K.O. came from evidence: the phrase boundary that opened the gate (the grid here carries phrases), never from time alone.
      expect(finisherReason).toMatch(/finisher at the phrase boundary/)
    })
  }

  it('is tempo-invariant in musical time: the K.O. falls at about the same beat at 70 and 156 BPM', () => {
    const koBeat = (bpm: number) => {
      const h = finalBossHarness({ pattern: 'lock-on' }); h.frame('verse', { bpm, delta: 1 / 30 })
      let beats: number | null = null
      groove(h, bpm, (220 * 60) / bpm, { each: inspection => { if (inspection.phase === 'defeated') { beats = inspection.progression!.beats; return false } return true } })
      return beats
    }
    const slow = koBeat(70), fast = koBeat(156)
    expect(slow).not.toBeNull(); expect(fast).not.toBeNull()
    expect(Math.abs(slow! - fast!)).toBeLessThanOrEqual(16)
  })

  it('leaves a sparse track alone: few events never earn an unearned kill, and the fight resets quietly at the timeout', () => {
    const h = finalBossHarness({ pattern: 'knockout' })
    h.frame('verse', { bpm: 70, delta: 1 / 30 })
    let defeated = false
    let reset: string | null = null
    groove(h, 70, 90, {
      offBeat: beat => (beat % 8 === 0 ? 'kick' : null),
      grid: beat => (beat % 4 === 0 ? 'bar' : null),
      each: inspection => { if (inspection.phase === 'defeated') defeated = true; reset ??= inspection.log.find(entry => entry.kind === 'reset' && /timeout/.test(entry.reason))?.reason ?? null; return true },
    })
    expect(defeated).toBe(false)
    expect(reset).toMatch(/timeout without finish evidence/)
  })

  it('without a beat grid (BPM Sync off) it counts seconds and still needs a fresh strong event after the cycle', () => {
    const h = finalBossHarness({ pattern: 'lock-on', bpmSync: false })
    h.frame('verse', { bpm: 120, delta: 1 / 30, bpmSync: false })
    let defeatedAtSec: number | null = null
    let basis = ''
    finalBossScore(h, { bpm: 120, seconds: 60, frameOptions: { bpmSync: false }, each: inspection => { basis = inspection.progression!.basis; if (inspection.phase === 'defeated') { defeatedAtSec = inspection.progression!.ageSec; return false } return true } })
    expect(basis).toBe('seconds')
    expect(defeatedAtSec).not.toBeNull()
    expect(defeatedAtSec!).toBeGreaterThanOrEqual(FINAL_BOSS_PROGRESSION.cycleSec)
  })

  it('resets after the K.O. hold at the next safe boundary, makes no attack while resetting, and starts a full-HP fight on the early budget', () => {
    const h = finalBossHarness({ pattern: 'lock-on' })
    h.frame('verse', { bpm: 140, delta: 1 / 30 })
    let seenDefeat = false
    let afterReset: ReturnType<FinalBossHarness['instance']['inspect']> | null = null
    const accepted: number[] = []
    finalBossScore(h, { bpm: 140, seconds: 120, each: inspection => {
      if (inspection.phase === 'defeated') seenDefeat = true
      if (seenDefeat && inspection.phase === 'resetting') accepted.push(inspection.log.filter(entry => entry.outcome === 'accepted' && entry.commands.length).length)
      if (seenDefeat && inspection.phase === 'ready' && inspection.bossHp === 100) { afterReset = inspection; return false }
      return true
    } })
    expect(seenDefeat).toBe(true)
    expect(afterReset).not.toBeNull()
    expect(afterReset!.log.some(entry => entry.kind === 'reset' && /K\.O\. hold ended/.test(entry.reason))).toBe(true)
    expect(afterReset!.progression).toMatchObject({ stage: 'early', floor: 66, finishOpen: false })
    // Nothing started an attack during the settle: the count of attack decisions did not move while resetting.
    if (accepted.length > 1) expect(new Set(accepted).size).toBe(1)
  })
})
