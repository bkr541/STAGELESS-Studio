import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore } from '../../../../test/support/Cinema2FinalBossHarness'
import { FINAL_BOSS_COMBO_TIMEOUT_SEC, type FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FINAL_BOSS_PALETTE, type FinalBossColor, type FinalBossColorKey } from '../modules/finalBoss/FinalBossDomain'
import { FinalBossEncounter, type FinalBossCommand } from '../modules/finalBoss/FinalBossEncounter'
import { FINAL_BOSS_FRAGMENT_SOURCE } from '../modules/finalBoss/FinalBossRenderer'
import {
  FINAL_BOSS_HUD_DELAY,
  FINAL_BOSS_HUD_LAYOUT,
  FinalBossHudCombo,
  FinalBossHudTrail,
  buildFinalBossHud,
  deriveFinalBossHudColors,
  finalBossContrastRatio,
  finalBossHealthSegments,
  finalBossUiScale,
  formatFinalBossCombo,
} from '../modules/finalBoss/FinalBossHud'

const layout: FinalBossLayout = { playerScale: 1, bossScale: 1, motion: 1 }
const command = (id: string, kind: FinalBossCommand['kind'], extra: Partial<FinalBossCommand> = {}): FinalBossCommand => ({ id, kind, atSec: 0, strength: 1, ...extra })
const palette = (overrides: Partial<Record<FinalBossColorKey, FinalBossColor>> = {}) => ({ ...FINAL_BOSS_PALETTE, ...overrides })
const hudOf = (encounter: FinalBossEncounter, trail = 1, comboCount = 0) => {
  const state = encounter.combatState()
  return buildFinalBossHud({
    visible: true, detail: 'simple', bossHp: state.bossHp, delayedFraction: trail, armorStage: state.armorStage,
    combo: { count: comboCount, alpha: comboCount >= 2 ? 1 : 0, pop: 0 }, charge: state.charge, defeated: state.phase === 'defeated' || state.phase === 'resetting',
  })
}

describe('FINAL BOSS HUD layout', () => {
  it('places the boss information above the enemy, with the combo clear of its plate', () => {
    expect(FINAL_BOSS_HUD_LAYOUT.title).toMatchObject({ x: 462, y: 45, text: 'FINAL BOSS' })
    expect(FINAL_BOSS_HUD_LAYOUT.tag.text).toBe('BOSS 01')
    expect(FINAL_BOSS_HUD_LAYOUT.health).toMatchObject({ x0: 462, x1: 930, y: 90 })
    expect((FINAL_BOSS_HUD_LAYOUT.plate.x0 + FINAL_BOSS_HUD_LAYOUT.plate.x1) / 2).toBeCloseTo(700, -1)
    expect(FINAL_BOSS_HUD_LAYOUT.plate.x1).toBeLessThan(960)
    expect(FINAL_BOSS_HUD_LAYOUT.combo.right + 12).toBeLessThan(FINAL_BOSS_HUD_LAYOUT.plate.x0)
    // No reference artist name or logo anywhere in the HUD text.
    expect(`${FINAL_BOSS_HUD_LAYOUT.title.text} ${FINAL_BOSS_HUD_LAYOUT.tag.text}`).not.toMatch(/street|capcom|sega|mega/i)
  })
})

describe('FINAL BOSS HUD agrees with the authoritative state', () => {
  it('lights the health segments from bossHp / 100, and empties the bar only at an actual defeat', () => {
    const segments = FINAL_BOSS_HUD_LAYOUT.health.segments
    expect(finalBossHealthSegments(100)).toBe(segments)
    expect(finalBossHealthSegments(66)).toBe(Math.ceil(0.66 * segments))
    expect(finalBossHealthSegments(26)).toBe(Math.ceil(0.26 * segments))
    expect(finalBossHealthSegments(25)).toBe(Math.ceil(0.25 * segments))
    expect(finalBossHealthSegments(1)).toBe(1)
    expect(finalBossHealthSegments(0.001)).toBe(1)
    expect(finalBossHealthSegments(0)).toBe(0)
    expect(finalBossHealthSegments(Number.NaN)).toBe(0)
    // Monotonic: more HP never lights fewer segments.
    let last = 0
    for (let hp = 0; hp <= 100; hp += 1) { const lit = finalBossHealthSegments(hp); expect(lit).toBeGreaterThanOrEqual(last); last = lit }
  })

  it('follows a real encounter: every HP threshold, the armor stage, the true K.O. and the reset', () => {
    const encounter = new FinalBossEncounter()
    const seen: { hp: number; lit: number; stage: number }[] = []
    let sequence = 0
    const step = (frames: number) => { for (let frame = 0; frame < frames; frame += 1) encounter.advance(1 / 60, layout, []) }
    expect(hudOf(encounter)).toMatchObject({ litSegments: FINAL_BOSS_HUD_LAYOUT.health.segments, stage: 0, defeated: false })
    for (let shot = 0; shot < 14; shot += 1) {
      encounter.advance(1 / 60, layout, [command(`c${sequence += 1}`, shot % 3 === 2 ? 'critical' : 'player-beam', { atSec: encounter.simTime })])
      step(50)
      const hud = hudOf(encounter)
      seen.push({ hp: encounter.combatState().bossHp, lit: hud.litSegments, stage: hud.stage })
      expect(hud.hp).toBe(encounter.combatState().bossHp)
      expect(hud.litSegments).toBe(finalBossHealthSegments(encounter.combatState().bossHp))
      if (encounter.combatState().bossHp <= 25) break
    }
    // The bar went down through both armor thresholds with the encounter's own stage.
    expect(seen.some(entry => entry.stage === 1)).toBe(true)
    expect(seen.some(entry => entry.stage === 2)).toBe(true)
    expect(seen.every(entry => entry.hp > 0 ? entry.lit > 0 : entry.lit === 0)).toBe(true)
    // The bar is not empty before the real defeat, and is empty (and says defeated) after the finisher.
    expect(hudOf(encounter).litSegments).toBeGreaterThan(0)
    encounter.advance(1 / 60, layout, [command('fin', 'finisher', { atSec: encounter.simTime })])
    step(60)
    expect(encounter.combatState()).toMatchObject({ phase: 'defeated', bossHp: 0 })
    expect(hudOf(encounter)).toMatchObject({ litSegments: 0, defeated: true, critical: false })
    // The reset restores the whole bar.
    encounter.advance(1 / 60, layout, [command('rst', 'reset', { atSec: encounter.simTime })])
    step(30)
    expect(encounter.combatState().bossHp).toBe(100)
    expect(hudOf(encounter)).toMatchObject({ litSegments: FINAL_BOSS_HUD_LAYOUT.health.segments, stage: 0, defeated: false })
  })

  it('never empties the bar while the damage budget holds HP at its floor', () => {
    const encounter = new FinalBossEncounter()
    encounter.setDamageFloor(26)
    for (let shot = 0; shot < 14; shot += 1) {
      encounter.advance(1 / 60, layout, [command(`b${shot}`, 'critical', { atSec: encounter.simTime })])
      for (let frame = 0; frame < 60; frame += 1) encounter.advance(1 / 60, layout, [])
    }
    expect(encounter.combatState().bossHp).toBe(26)
    expect(hudOf(encounter).litSegments).toBe(finalBossHealthSegments(26))
    expect(hudOf(encounter).defeated).toBe(false)
  })

  it('shows the combo from the encounter and clears it at the encounter\'s own timeout', () => {
    const encounter = new FinalBossEncounter()
    const combo = new FinalBossHudCombo()
    let sequence = 0
    for (let shot = 0; shot < 4; shot += 1) {
      encounter.advance(1 / 60, layout, [command(`k${sequence += 1}`, 'player-beam', { atSec: encounter.simTime })])
      for (let frame = 0; frame < 24; frame += 1) { encounter.advance(1 / 60, layout, []); combo.update(encounter.simTime, encounter.combatState().combo) }
    }
    const count = encounter.combatState().combo
    expect(count).toBeGreaterThanOrEqual(3)
    expect(buildFinalBossHud({ ...baseInput(), combo: combo.update(encounter.simTime, count) }).comboText).toBe(`×${count}`)
    // Idle until the timeout: the count fades first, then the encounter clears it, and the HUD clears with it.
    let faded = false
    for (let frame = 0; frame < 60 * (FINAL_BOSS_COMBO_TIMEOUT_SEC + 1); frame += 1) {
      encounter.advance(1 / 60, layout, [])
      const view = combo.update(encounter.simTime, encounter.combatState().combo)
      if (view.count > 0 && view.alpha < 1) faded = true
      if (view.count === 0) break
    }
    expect(faded).toBe(true)
    expect(encounter.combatState().combo).toBe(0)
    expect(buildFinalBossHud({ ...baseInput(), combo: combo.update(encounter.simTime, 0) }).comboText).toBe('')
  })

  it('does not fabricate a combo: below two confirmed impacts nothing is drawn, and the count is capped like the encounter\'s', () => {
    expect(buildFinalBossHud({ ...baseInput(), combo: { count: 0, alpha: 1, pop: 0 } }).comboText).toBe('')
    expect(buildFinalBossHud({ ...baseInput(), combo: { count: 1, alpha: 1, pop: 0 } }).comboText).toBe('')
    expect(buildFinalBossHud({ ...baseInput(), combo: { count: 2, alpha: 1, pop: 0 } }).comboText).toBe('×2')
    expect(formatFinalBossCombo(5000)).toBe('×999')
    expect(formatFinalBossCombo(-3)).toBe('×0')
  })
})

describe('FINAL BOSS delayed-damage overlay', () => {
  it('holds the old value for 120 ms and is gone within 250 ms, on simulation time', () => {
    const trail = new FinalBossHudTrail()
    expect(trail.update(1, 1)).toBe(1)
    expect(trail.update(1.01, 0.8)).toBeCloseTo(1, 5)
    expect(trail.update(1.01 + FINAL_BOSS_HUD_DELAY.holdSec - 0.01, 0.8)).toBeCloseTo(1, 5)
    const mid = trail.update(1.01 + FINAL_BOSS_HUD_DELAY.holdSec + FINAL_BOSS_HUD_DELAY.shrinkSec / 2, 0.8)
    expect(mid).toBeGreaterThan(0.8)
    expect(mid).toBeLessThan(1)
    expect(trail.update(1.01 + 0.26, 0.8)).toBeCloseTo(0.8, 5)
    expect(FINAL_BOSS_HUD_DELAY.holdSec + FINAL_BOSS_HUD_DELAY.shrinkSec).toBeLessThanOrEqual(0.25)
    expect(FINAL_BOSS_HUD_DELAY.holdSec).toBeGreaterThanOrEqual(0.12)
  })

  it('snaps up on a reset, never shows a trail above the real HP once done, and holds while paused', () => {
    const trail = new FinalBossHudTrail()
    trail.update(0, 1); trail.update(0.01, 0.1)
    expect(trail.update(0.5, 0.1)).toBeCloseTo(0.1, 5)
    expect(trail.update(0.6, 1)).toBe(1)
    // The same simulation time (a paused battle) returns the same value however often it is read.
    trail.update(0.7, 0.4)
    const held = trail.update(0.76, 0.4)
    expect(trail.update(0.76, 0.4)).toBe(held)
    expect(trail.update(0.76, 0.4)).toBe(held)
    // Empty at the actual defeat: the overlay finishes at zero too.
    trail.update(1, 0)
    expect(trail.update(1.3, 0)).toBe(0)
    expect(buildFinalBossHud({ ...baseInput(), bossHp: 0, delayedFraction: 0 }).delayedSegments).toBe(0)
  })
})

describe('FINAL BOSS HUD colors and toggles', () => {
  const palettes: readonly [string, Partial<Record<FinalBossColorKey, FinalBossColor>>][] = [
    ['the authored palette', {}],
    ['an all-white palette', { background: [1, 1, 1, 1], panel: [1, 1, 1, 1], player: [1, 1, 1, 1], boss: [1, 1, 1, 1], platform: [1, 1, 1, 1], impact: [1, 1, 1, 1] }],
    ['an all-black palette', { background: [0, 0, 0, 1], panel: [0, 0, 0, 1], player: [0, 0, 0, 1], boss: [0, 0, 0, 1], platform: [0, 0, 0, 1], impact: [0, 0, 0, 1] }],
    ['a pale background with dark roles', { background: [0.95, 0.95, 0.85, 1], player: [0.1, 0.1, 0.4, 1], boss: [0.3, 0.05, 0.05, 1], impact: [0.2, 0.2, 0.05, 1] }],
  ]
  for (const [label, overrides] of palettes) {
    it(`keeps text, health, charge and the words readable on the HUD plate for ${label}`, () => {
      const colors = deriveFinalBossHudColors(palette(overrides))
      expect(finalBossContrastRatio(colors.text, colors.plate)).toBeGreaterThanOrEqual(7)
      for (const word of [colors.hit, colors.shield, colors.comboWord, colors.combo]) expect(finalBossContrastRatio(word, colors.plate)).toBeGreaterThanOrEqual(4.5)
      for (const word of [colors.critical, colors.ko]) expect(finalBossContrastRatio(word, colors.plate)).toBeGreaterThanOrEqual(6)
      for (const meter of [colors.fill, colors.delayed, colors.charge]) expect(finalBossContrastRatio(meter, colors.plate)).toBeGreaterThanOrEqual(3.2)
    })
  }

  it('keeps the palette roles separate: health from Boss, charge and CLANG from Player, hit and combo from Impact', () => {
    const base = deriveFinalBossHudColors(palette())
    const bossRed = deriveFinalBossHudColors(palette({ boss: [0.2, 0.9, 0.2, 1] }))
    const playerPink = deriveFinalBossHudColors(palette({ player: [1, 0.3, 0.8, 1] }))
    const impactBlue = deriveFinalBossHudColors(palette({ impact: [0.2, 0.4, 1, 1] }))
    expect(bossRed.fill).not.toEqual(base.fill); expect(bossRed.charge).toEqual(base.charge); expect(bossRed.hit).toEqual(base.hit)
    expect(playerPink.charge).not.toEqual(base.charge); expect(playerPink.shield).not.toEqual(base.shield); expect(playerPink.fill).toEqual(base.fill)
    expect(impactBlue.hit).not.toEqual(base.hit); expect(impactBlue.fill).toEqual(base.fill); expect(impactBlue.charge).toEqual(base.charge)
    // Health and charge are told apart on the authored palette.
    expect(base.fill).not.toEqual(base.charge)
  })

  it('hides the HUD with its toggle and adds the stage and charge only in Expanded detail', () => {
    expect(buildFinalBossHud({ ...baseInput(), visible: false }).visible).toBe(false)
    expect(buildFinalBossHud({ ...baseInput(), detail: 'simple' }).expanded).toBe(false)
    expect(buildFinalBossHud({ ...baseInput(), detail: 'expanded', charge: 0.5 })).toMatchObject({ expanded: true, chargeSegments: FINAL_BOSS_HUD_LAYOUT.detail.chargeSegments / 2 })
    expect(buildFinalBossHud({ ...baseInput(), armorStage: 'critical', bossHp: 20 })).toMatchObject({ stage: 2, critical: true })
  })

  it('boosts the HUD in small or narrow outputs so a font cell stays readable, and never at 1080p', () => {
    expect(finalBossUiScale(1920, 1080)).toBe(1)
    expect(finalBossUiScale(1280, 720)).toBe(1)
    expect(finalBossUiScale(640, 360)).toBeGreaterThan(1)
    expect(finalBossUiScale(360, 640)).toBeGreaterThan(finalBossUiScale(640, 360))
    expect(finalBossUiScale(100, 100)).toBeLessThanOrEqual(2)
  })
})

describe('FINAL BOSS HUD is static: the arena\'s punch never moves it', () => {
  it('draws the HUD and the words in screen coordinates, and applies the shake and the scale to the arena only', () => {
    expect(FINAL_BOSS_FRAGMENT_SOURCE).toContain('hudAndWords(col, lp);')
    // The arena transform is the only user of the shake and the punch scale.
    expect((FINAL_BOSS_FRAGMENT_SOURCE.match(/u_shake/g) ?? []).length).toBe(2)
    expect((FINAL_BOSS_FRAGMENT_SOURCE.match(/u_arenaScale/g) ?? []).length).toBe(2)
    const hud = FINAL_BOSS_FRAGMENT_SOURCE.slice(FINAL_BOSS_FRAGMENT_SOURCE.indexOf('void hudAndWords'), FINAL_BOSS_FRAGMENT_SOURCE.indexOf('void main()'))
    expect(hud).not.toMatch(/u_shake|u_arenaScale|\ba\b\s*[-+*]/)
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/audio|Math\.random/i)
  })
})

describe('FINAL BOSS HUD in the real module', () => {
  it('agrees with the module\'s own state through a whole fight: HP, stage, K.O. and the reset', () => {
    const h = finalBossHarness({ pattern: 'lock-on' })
    h.frame('verse', { bpm: 140, delta: 1 / 30 })
    const disagreements: string[] = []
    let defeated = false
    let restored = false
    let sawFull = false
    finalBossScore(h, {
      bpm: 140, seconds: 150,
      each: inspection => {
        const hud = inspection.presentation.hud
        if (inspection.bossHp !== null && hud.hp !== inspection.bossHp) disagreements.push(`hp ${hud.hp} != ${inspection.bossHp}`)
        if (inspection.bossHp !== null && hud.litSegments !== finalBossHealthSegments(inspection.bossHp)) disagreements.push(`segments at hp ${inspection.bossHp}`)
        if (inspection.phase === 'defeated') { defeated = true; if (hud.litSegments !== 0) disagreements.push('bar not empty at the K.O.') }
        if (defeated && inspection.bossHp === 100) { restored = true; return false }
        if (inspection.bossHp === 100) sawFull = true
        return true
      },
    })
    expect(disagreements).toEqual([])
    expect(sawFull).toBe(true)
    expect(defeated, 'the fixture must reach an actual K.O.').toBe(true)
    expect(restored, 'and the controller must reset it').toBe(true)
  })

  it('hides only the HUD with HUD Visibility off: the battle and the impact words carry on', () => {
    const h = finalBossHarness({ pattern: 'lock-on', hudVisibility: false })
    h.frame('verse', { bpm: 120, delta: 1 / 30 })
    let words = 0
    let hp = 100
    finalBossScore(h, { bpm: 120, seconds: 12, each: inspection => { words = Math.max(words, inspection.presentation.words.length); hp = Math.min(hp, inspection.bossHp ?? 100); expect(inspection.presentation.hud.visible).toBe(false) } })
    expect(words).toBeGreaterThan(0)
    expect(hp).toBeLessThan(100)
  })
})

function baseInput() {
  return {
    visible: true, detail: 'simple' as const, bossHp: 100, delayedFraction: 1, armorStage: 'full' as const,
    combo: { count: 0, alpha: 0, pop: 0 }, charge: 0, defeated: false,
  }
}
