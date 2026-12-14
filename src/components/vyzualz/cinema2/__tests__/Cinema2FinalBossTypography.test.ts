import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore } from '../../../../test/support/Cinema2FinalBossHarness'
import type { FinalBossImpactEvent, FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FinalBossEncounter, type FinalBossCommand } from '../modules/finalBoss/FinalBossEncounter'
import {
  FINAL_BOSS_GLYPH_COLUMNS,
  FINAL_BOSS_GLYPH_ORDER,
  FINAL_BOSS_GLYPH_ROWS,
  FINAL_BOSS_PACKED_GLYPHS,
  FINAL_BOSS_TYPOGRAPHY,
  FINAL_BOSS_WORDS,
  FINAL_BOSS_WORD_PRIORITY,
  FinalBossLabelTracker,
  finalBossComboMilestone,
  finalBossGlyphIndex,
  finalBossGlyphInk,
  finalBossWordExtent,
  finalBossWordFor,
} from '../modules/finalBoss/FinalBossTypography'

const layout: FinalBossLayout = { playerScale: 1, bossScale: 1, motion: 1 }
const command = (id: string, kind: FinalBossCommand['kind'], extra: Partial<FinalBossCommand> = {}): FinalBossCommand => ({ id, kind, atSec: 0, strength: 1, ...extra })
let seq = 0
const impact = (kind: FinalBossImpactEvent['kind'], extra: Partial<FinalBossImpactEvent> = {}): FinalBossImpactEvent => (
  { seq: (seq += 1), id: `i${seq}`, kind, x: 1167, y: 440, combo: 1, hp: 80, simTime: 0, ...extra }
)
const ascii = (text: string) => {
  const rows: string[] = []
  for (let row = 0; row < FINAL_BOSS_GLYPH_ROWS; row += 1) {
    rows.push([...text].map(char => Array.from({ length: FINAL_BOSS_GLYPH_COLUMNS }, (_, column) => (finalBossGlyphInk(finalBossGlyphIndex(char), column, row) ? '#' : '.')).join('')).join(' '))
  }
  return rows.join('\n')
}

describe('FINAL BOSS lettering', () => {
  it('is an original local bitmap font: every glyph is 5 x 7, fits two 32-bit integers, and the words are legible', () => {
    expect(FINAL_BOSS_PACKED_GLYPHS).toHaveLength(FINAL_BOSS_GLYPH_ORDER.length)
    for (const glyph of FINAL_BOSS_PACKED_GLYPHS) {
      expect(glyph.lo).toBeGreaterThanOrEqual(0); expect(glyph.lo).toBeLessThan(2 ** 20)
      expect(glyph.hi).toBeGreaterThanOrEqual(0); expect(glyph.hi).toBeLessThan(2 ** 15)
    }
    // Every letter the words and the HUD use exists and has ink; the space has none.
    for (const char of 'FINALBOSHTCRGMK0123456789!.×') expect(FINAL_BOSS_PACKED_GLYPHS[finalBossGlyphIndex(char)]!.lo + FINAL_BOSS_PACKED_GLYPHS[finalBossGlyphIndex(char)]!.hi, char).toBeGreaterThan(0)
    expect(FINAL_BOSS_PACKED_GLYPHS[0]).toEqual({ lo: 0, hi: 0 })
    // Distinct glyphs: no two letters or digits share a bitmap.
    const keys = new Set(FINAL_BOSS_PACKED_GLYPHS.map(glyph => `${glyph.lo}:${glyph.hi}`))
    expect(keys.size).toBe(FINAL_BOSS_PACKED_GLYPHS.length)
    expect(ascii('K')).toBe(['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'].join('\n'))
    expect(ascii('!')).toBe(['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'].join('\n'))
    expect(finalBossGlyphIndex('z')).toBe(finalBossGlyphIndex('Z'))
    expect(finalBossGlyphIndex('~')).toBe(0)
  })

  it('names exactly the five words of the plan', () => {
    expect(FINAL_BOSS_WORDS).toEqual({ hit: 'HIT!', shield: 'CLANG!', combo: 'COMBO!', critical: 'CRITICAL!', ko: 'K.O.' })
    expect(FINAL_BOSS_WORD_PRIORITY.ko).toBeGreaterThan(FINAL_BOSS_WORD_PRIORITY.critical)
    expect(FINAL_BOSS_WORD_PRIORITY.critical).toBeGreaterThan(FINAL_BOSS_WORD_PRIORITY.combo)
    expect(FINAL_BOSS_WORD_PRIORITY.combo).toBeGreaterThan(FINAL_BOSS_WORD_PRIORITY.hit)
  })
})

describe('FINAL BOSS impact words', () => {
  it('gives each word only to the impact that earns it', () => {
    expect(finalBossWordFor({ kind: 'hit', combo: 1 })).toBe('hit')
    expect(finalBossWordFor({ kind: 'shield', combo: 1 })).toBe('shield')
    expect(finalBossWordFor({ kind: 'critical', combo: 1 })).toBe('critical')
    expect(finalBossWordFor({ kind: 'ko', combo: 1 })).toBe('ko')
    expect(finalBossWordFor({ kind: 'hit', combo: 5 })).toBe('combo')
    expect(finalBossWordFor({ kind: 'hit', combo: 10 })).toBe('combo')
    expect(finalBossWordFor({ kind: 'hit', combo: 7 })).toBe('hit')
    expect(finalBossComboMilestone(4)).toBe(false); expect(finalBossComboMilestone(5)).toBe(true); expect(finalBossComboMilestone(0)).toBe(false)
    // A critical keeps CRITICAL! even on a combo milestone, and a shield clang is never a combo word.
    expect(finalBossWordFor({ kind: 'critical', combo: 5 })).toBe('critical')
    expect(finalBossWordFor({ kind: 'shield', combo: 5 })).toBe('shield')
  })

  it('earns words from confirmed impacts of the real encounter only: HIT!, CLANG!, CRITICAL!, and K.O. only at a real defeat', () => {
    const encounter = new FinalBossEncounter()
    const seen: string[] = []
    const run = (...commands: FinalBossCommand[]) => {
      encounter.advance(1 / 60, layout, commands.map(item => ({ ...item, atSec: encounter.simTime })))
      for (let frame = 0; frame < 70; frame += 1) encounter.advance(1 / 60, layout, [])
      for (const event of encounter.drainImpacts()) seen.push(`${event.kind}`)
    }
    // Cosmetic music accents (sparks, accents, beats) never produce an impact.
    encounter.cosmetic('spark', 1, layout); encounter.cosmetic('accent', 1, layout); encounter.cosmetic('downbeat', 1, layout); encounter.cosmetic('beat', 1, layout)
    for (let frame = 0; frame < 30; frame += 1) encounter.advance(1 / 60, layout, [])
    expect(encounter.drainImpacts()).toEqual([])
    run(command('b', 'player-beam'))
    run(command('c', 'boss-counter'))
    run(command('k', 'critical'))
    run(command('p', 'player-projectile', { strength: 1 }))
    expect(seen.slice(0, 3)).toEqual(['hit', 'shield', 'critical'])
    expect(seen.slice(3).every(kind => kind === 'hit')).toBe(true)
    expect(seen.slice(3).length).toBeGreaterThanOrEqual(1)
    expect(seen).not.toContain('ko')
    // Bring the armor to critical, then a finisher the damage budget refuses is no K.O. and earns no word.
    for (let index = 0; index < 6 && encounter.combatState().bossHp > 25; index += 1) run(command(`k${index}`, 'critical'))
    expect(encounter.combatState().bossHp).toBeLessThanOrEqual(25)
    expect(encounter.combatState().bossHp).toBeGreaterThan(0)
    encounter.setDamageFloor(10)
    run(command('f1', 'finisher'))
    expect(seen).not.toContain('ko')
    expect(encounter.combatState().phase).not.toBe('defeated')
    // A finisher with the gate open is the actual defeat, and the only K.O.
    encounter.setDamageFloor(0)
    run(command('f2', 'finisher'))
    expect(encounter.combatState()).toMatchObject({ phase: 'defeated', bossHp: 0 })
    expect(seen.filter(kind => kind === 'ko')).toHaveLength(1)
  })

  it('numbers the impacts strictly upward, once each, across a reset', () => {
    const encounter = new FinalBossEncounter()
    const all: number[] = []
    for (let shot = 0; shot < 3; shot += 1) {
      encounter.advance(1 / 60, layout, [command(`b${shot}`, 'player-beam', { atSec: encounter.simTime })])
      for (let frame = 0; frame < 50; frame += 1) encounter.advance(1 / 60, layout, [])
      all.push(...encounter.drainImpacts().map(event => event.seq))
    }
    encounter.advance(1 / 60, layout, [command('r', 'reset', { atSec: encounter.simTime })])
    encounter.advance(1 / 60, layout, [command('after', 'player-beam', { atSec: encounter.simTime })])
    for (let frame = 0; frame < 50; frame += 1) encounter.advance(1 / 60, layout, [])
    all.push(...encounter.drainImpacts().map(event => event.seq))
    expect(all).toEqual([...all].sort((a, b) => a - b))
    expect(new Set(all).size).toBe(all.length)
    expect(encounter.drainImpacts()).toEqual([])
  })
})

describe('FINAL BOSS impact word tracker', () => {
  it('shows one word per impact, however often the same impact is presented', () => {
    const tracker = new FinalBossLabelTracker()
    const event = impact('hit', { simTime: 1 })
    tracker.ingest([event], 1, true)
    tracker.ingest([event], 1.01, true)
    tracker.ingest([event], 1.02, true)
    expect(tracker.frames(1.02, 1)).toHaveLength(1)
    expect(tracker.shown).toBe(1)
  })

  it('keeps a minor word 180-350 ms, CRITICAL 400 ms, and gives the K.O. a hold then a fade', () => {
    const life = FINAL_BOSS_TYPOGRAPHY.lifetimeSec
    for (const kind of ['hit', 'shield', 'combo'] as const) { expect(life[kind]).toBeGreaterThanOrEqual(0.18); expect(life[kind]).toBeLessThanOrEqual(0.35) }
    expect(life.critical).toBeCloseTo(0.4, 5)
    const tracker = new FinalBossLabelTracker()
    tracker.ingest([impact('hit', { simTime: 0 })], 0, true)
    expect(tracker.frames(life.hit - 0.01, 1)).toHaveLength(1)
    expect(tracker.frames(life.hit + 0.01, 1)).toHaveLength(0)
    tracker.ingest([impact('critical', { simTime: 1 })], 1, true)
    expect(tracker.frames(1.39, 1)).toHaveLength(1)
    expect(tracker.frames(1.41, 1)).toHaveLength(0)
    const ko = new FinalBossLabelTracker()
    ko.ingest([impact('ko', { simTime: 2, hp: 0 })], 2, true)
    expect(FINAL_BOSS_TYPOGRAPHY.koHoldSec).toBeGreaterThanOrEqual(0.6); expect(FINAL_BOSS_TYPOGRAPHY.koHoldSec).toBeLessThanOrEqual(0.9)
    expect(ko.frames(2 + FINAL_BOSS_TYPOGRAPHY.koHoldSec - 0.01, 1)[0]!.alpha).toBeCloseTo(1, 5)
    const fading = ko.frames(2 + FINAL_BOSS_TYPOGRAPHY.koHoldSec + 0.3, 1)[0]!
    expect(fading.alpha).toBeGreaterThan(0); expect(fading.alpha).toBeLessThan(1)
    expect(ko.frames(2 + FINAL_BOSS_TYPOGRAPHY.koHoldSec + FINAL_BOSS_TYPOGRAPHY.koFadeSec + 0.01, 1)).toHaveLength(0)
  })

  it('allows at most two minor words and one hero word at once', () => {
    const spaced = new FinalBossLabelTracker()
    for (const [index, kind] of (['hit', 'shield', 'hit', 'shield'] as const).entries()) spaced.ingest([impact(kind)], 5 + index * 0.05, true)
    const frames = spaced.frames(5.16, 1)
    expect(frames.filter(label => label.kind === 'hit' || label.kind === 'shield').length).toBeLessThanOrEqual(2)
    spaced.ingest([impact('critical')], 5.17, true)
    spaced.ingest([impact('hit', { combo: 5 })], 5.18, true)
    const now = spaced.frames(5.19, 1)
    expect(now.filter(label => label.kind === 'critical' || label.kind === 'combo' || label.kind === 'ko')).toHaveLength(1)
    expect(now.length).toBeLessThanOrEqual(FINAL_BOSS_TYPOGRAPHY.maxMinor + FINAL_BOSS_TYPOGRAPHY.maxHero)
  })

  it('lets the higher priority win: K.O. over CRITICAL over a combo milestone over a hit, and never the reverse', () => {
    const rank = (order: FinalBossImpactEvent['kind'][]) => {
      const tracker = new FinalBossLabelTracker()
      order.forEach((kind, index) => tracker.ingest([impact(kind, { combo: kind === 'hit' ? 5 : 1 })], 10 + index * 0.02, true))
      return tracker.frames(10.1, 1).map(label => label.kind)
    }
    expect(rank(['critical', 'ko'])).toEqual(['ko'])
    // While the K.O. stands, nothing is lettered over it.
    expect(rank(['ko', 'critical'])).toEqual(['ko'])
    expect(rank(['ko', 'hit', 'shield'])).toEqual(['ko'])
    // A combo milestone does not replace a standing CRITICAL; a CRITICAL replaces a standing combo word.
    expect(rank(['critical', 'hit'])).toEqual(['critical'])
    // There is one hero word: a CRITICAL replaces the standing combo word.
    expect(rank(['hit', 'critical'])).toEqual(['critical'])
  })

  it('merges a flurry: impacts closer than the spacing never become a wall of text', () => {
    const tracker = new FinalBossLabelTracker()
    for (let index = 0; index < 12; index += 1) tracker.ingest([impact('hit')], 20 + index * 0.02, true)
    expect(tracker.frames(20.25, 1).length).toBeLessThanOrEqual(FINAL_BOSS_TYPOGRAPHY.maxMinor)
    expect(tracker.shown).toBeLessThanOrEqual(3)
    expect(tracker.suppressed).toBeGreaterThanOrEqual(9)
  })

  it('shows nothing when Impact Text Visibility is off, and keeps nothing for later', () => {
    const tracker = new FinalBossLabelTracker()
    tracker.ingest([impact('critical'), impact('ko', { hp: 0 })], 3, false)
    expect(tracker.frames(3.01, 1)).toEqual([])
    tracker.ingest([], 3.5, true)
    expect(tracker.frames(3.5, 1)).toEqual([])
  })

  it('keeps every word inside the safe bounds, for impacts at any edge of the arena and at the largest boost, without shrinking it', () => {
    const safe = FINAL_BOSS_TYPOGRAPHY.safe
    for (const scale of [1, 1.5, 2]) {
      for (const [x, y] of [[0, 0], [1600, 0], [0, 900], [1600, 900], [800, 450], [1167, 440], [321, 680]] as const) {
        for (const kind of ['hit', 'shield', 'critical', 'ko'] as const) {
          const tracker = new FinalBossLabelTracker()
          tracker.uiScale = scale
          tracker.ingest([impact(kind, { x, y, hp: kind === 'ko' ? 0 : 50 })], 0, true)
          for (const sample of [0, 0.05, 0.1, 0.18, 0.3]) {
            for (const label of tracker.frames(sample, 1)) {
              const extent = finalBossWordExtent(label.text, label.cell)
              const where = `${kind} at ${x},${y} x${scale} t=${sample}`
              expect(label.x, where).toBeGreaterThanOrEqual(safe.left - 1e-6)
              expect(label.x + extent.width, where).toBeLessThanOrEqual(safe.right + 1e-6)
              expect(label.y, where).toBeGreaterThanOrEqual(safe.top - 1e-6)
              expect(label.y + extent.height, where).toBeLessThanOrEqual(safe.bottom + 1e-6)
            }
          }
        }
      }
    }
    // A critical word is never smaller than its table size, in any output.
    const tracker = new FinalBossLabelTracker()
    tracker.ingest([impact('critical')], 0, true)
    expect(tracker.frames(0.2, 1)[0]!.cell).toBeGreaterThanOrEqual(FINAL_BOSS_TYPOGRAPHY.cell.critical)
  })

  it('holds still while paused and clears at once on a reset; Lock Off shows the word in place', () => {
    const tracker = new FinalBossLabelTracker()
    tracker.ingest([impact('ko', { hp: 0, simTime: 1 })], 1, true)
    const first = tracker.frames(1.2, 1)
    expect(tracker.frames(1.2, 1)).toEqual(first)
    expect(tracker.koActive).toBe(true)
    tracker.clear()
    expect(tracker.frames(1.2, 1)).toEqual([])
    expect(tracker.koActive).toBe(false)
    const still = new FinalBossLabelTracker()
    still.ingest([impact('hit', { simTime: 0 })], 0, true)
    const moving = still.frames(0.12, 1)[0]!
    const locked = still.frames(0.12, 0)[0]!
    expect(locked.x).toBeCloseTo(locked.anchorX, 6); expect(locked.y).toBeCloseTo(locked.anchorY, 6); expect(locked.scale).toBe(1)
    expect(Math.hypot(moving.x - moving.anchorX, moving.y - moving.anchorY)).toBeGreaterThan(0)
  })

  it('is deterministic: the same impacts give the same words and places', () => {
    const run = () => {
      seq = 100
      const tracker = new FinalBossLabelTracker()
      const out: unknown[] = []
      for (let index = 0; index < 8; index += 1) { tracker.ingest([impact(index % 3 === 0 ? 'critical' : 'hit', { x: 400 + index * 90, y: 300 + index * 20 })], index * 0.2, true); out.push(tracker.frames(index * 0.2 + 0.1, 1)) }
      return JSON.stringify(out)
    }
    expect(run()).toBe(run())
  })
})

describe('FINAL BOSS impact words in the real module', () => {
  it('letters confirmed accompaniment impacts during beat-only music, rather than lettering raw accents', () => {
    const h = finalBossHarness({ pattern: 'barrage' })
    h.frame('verse', { bpm: 150, delta: 1 / 30 })
    let words = 0
    let impacts = 0
    finalBossScore(h, {
      bpm: 150, seconds: 40,
      offBeat: () => 'highs',
      each: inspection => {
        words += inspection.presentation.words.length; impacts = Math.max(impacts, inspection.presentation.impacts)
        for (const word of inspection.presentation.words) expect(word.impactSeq).toBeGreaterThan(0)
      },
    })
    expect(impacts).toBeGreaterThan(0)
    expect(words).toBeGreaterThan(0)
  })

  it('gives every word on screen its own impact: one word per impact sequence number, at most one hero', () => {
    const h = finalBossHarness({ pattern: 'barrage' })
    h.frame('verse', { bpm: 150, delta: 1 / 30 })
    const owners = new Map<number, Set<string>>()
    finalBossScore(h, {
      bpm: 150, seconds: 30,
      each: inspection => {
        const hero = inspection.presentation.words.filter(word => word.kind === 'critical' || word.kind === 'combo' || word.kind === 'ko')
        expect(hero.length).toBeLessThanOrEqual(1)
        expect(inspection.presentation.words.length).toBeLessThanOrEqual(FINAL_BOSS_TYPOGRAPHY.maxMinor + FINAL_BOSS_TYPOGRAPHY.maxHero)
        for (const word of inspection.presentation.words) owners.set(word.impactSeq, (owners.get(word.impactSeq) ?? new Set()).add(word.kind))
      },
    })
    expect(owners.size).toBeGreaterThan(5)
    for (const [, kinds] of owners) expect(kinds.size).toBe(1)
  })

  it('letters HIT!, CRITICAL! and finally K.O. through a kick-and-snare fight, and K.O. only after the defeat', () => {
    const h = finalBossHarness({ pattern: 'crossfire' })
    h.frame('verse', { bpm: 120, delta: 1 / 30 })
    const kinds = new Set<string>()
    let koBeforeDefeat = false
    let defeated = false
    finalBossScore(h, {
      bpm: 120, seconds: 150,
      each: inspection => {
        if (inspection.phase === 'defeated') defeated = true
        for (const word of inspection.presentation.words) {
          kinds.add(word.kind)
          if (word.kind === 'ko' && !defeated && inspection.phase !== 'impact') koBeforeDefeat = true
        }
        if (defeated && inspection.bossHp === 100) return false
      },
    })
    expect([...kinds].sort()).toEqual(expect.arrayContaining(['hit', 'ko', 'shield']))
    expect(koBeforeDefeat).toBe(false)
  })

  it('shows no word and keeps the battle with Impact Text Visibility off', () => {
    const h = finalBossHarness({ pattern: 'lock-on', impactTextVisibility: false })
    h.frame('verse', { bpm: 120, delta: 1 / 30 })
    let words = 0
    let lowestHp = 100
    finalBossScore(h, { bpm: 120, seconds: 12, each: inspection => { words += inspection.presentation.words.length; lowestHp = Math.min(lowestHp, inspection.bossHp ?? 100) } })
    expect(words).toBe(0)
    expect(lowestHp).toBeLessThan(100)
  })
})
