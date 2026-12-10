import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore } from '../../../../test/support/Cinema2FinalBossHarness'
import type { FinalBossImpactEvent, FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FINAL_BOSS_PALETTE } from '../modules/finalBoss/FinalBossDomain'
import {
  FINAL_BOSS_ACCENT,
  FINAL_BOSS_CAMERA,
  FINAL_BOSS_FLASH,
  FINAL_BOSS_SAFETY_FACTORS,
  FinalBossCameraPunch,
  FinalBossFlashBudget,
  finalBossBackgroundAccent,
  readFinalBossMotionSafety,
} from '../modules/finalBoss/FinalBossEffects'
import { FinalBossEncounter, type FinalBossCommand } from '../modules/finalBoss/FinalBossEncounter'
import { FINAL_BOSS_FLASH_MAX_ALPHA, FinalBossPresentation, type FinalBossPresentationControls, type FinalBossPresentationInput } from '../modules/finalBoss/FinalBossPresentation'
import { FINAL_BOSS_FRAGMENT_SOURCE } from '../modules/finalBoss/FinalBossRenderer'

const layout: FinalBossLayout = { playerScale: 1, bossScale: 1, motion: 1 }
const command = (id: string, kind: FinalBossCommand['kind'], extra: Partial<FinalBossCommand> = {}): FinalBossCommand => ({ id, kind, atSec: 0, strength: 1, ...extra })
let seq = 0
const impact = (kind: FinalBossImpactEvent['kind'], simTime: number, extra: Partial<FinalBossImpactEvent> = {}): FinalBossImpactEvent => (
  { seq: (seq += 1), id: `e${seq}`, kind, x: 1167, y: 440, combo: 1, hp: 80, simTime, ...extra }
)
const controls = (extra: Partial<FinalBossPresentationControls> = {}): FinalBossPresentationControls => ({
  hudVisible: true, hudDetail: 'simple', impactText: true, impactFlash: 1, screenShake: 0.5, motion: 1, motionSafety: 'full', trailAmount: 0.6, backgroundDetail: 0.35, ...extra,
})
const input = (extra: Partial<FinalBossPresentationInput> = {}): FinalBossPresentationInput => ({
  simTime: 0, epoch: 0, bossHp: 100, armorStage: 'full', combo: 0, charge: 0, phase: 'ready', light: 0, impacts: [], dropAgeSec: null, energy: 0.5, rest: false,
  controls: controls(), colors: FINAL_BOSS_PALETTE, width: 1920, height: 1080, ...extra,
})

describe('FINAL BOSS motion safety', () => {
  it('reads Full, Reduced and Lock Off, and falls back to Full for anything else', () => {
    expect(readFinalBossMotionSafety('reduced')).toBe('reduced')
    expect(readFinalBossMotionSafety('lockoff')).toBe('lockoff')
    expect(readFinalBossMotionSafety('full')).toBe('full')
    expect(readFinalBossMotionSafety(undefined)).toBe('full')
    expect(readFinalBossMotionSafety('wild')).toBe('full')
  })

  it('leaves less and less of the movement and of the flash: Full, Reduced, Lock Off', () => {
    const { full, reduced, lockoff } = FINAL_BOSS_SAFETY_FACTORS
    expect(full).toEqual({ motion: 1, flash: 1 })
    expect(reduced.motion).toBeGreaterThan(0); expect(reduced.motion).toBeLessThan(1)
    expect(reduced.flash).toBeGreaterThan(0); expect(reduced.flash).toBeLessThan(1)
    expect(lockoff).toEqual({ motion: 0, flash: 0 })
  })
})

describe('FINAL BOSS flash budget', () => {
  it('lets at most three prominent flashes through in any rolling second, however many strikes arrive', () => {
    const budget = new FinalBossFlashBudget()
    const strikes: number[] = []
    for (let index = 0; index < 120; index += 1) strikes.push(index * 0.037)
    const full: number[] = []
    for (const time of strikes) if (budget.request(time, 1) >= 1) full.push(time)
    for (const start of full) expect(full.filter(time => time >= start && time < start + FINAL_BOSS_FLASH.windowSec).length).toBeLessThanOrEqual(FINAL_BOSS_FLASH.maxProminent)
    expect(full.length).toBeGreaterThanOrEqual(3)
    expect(budget.limited + budget.merged).toBeGreaterThan(0)
    for (const time of strikes.slice(-30)) expect(budget.prominentIn(time)).toBeLessThanOrEqual(FINAL_BOSS_FLASH.maxProminent)
  })

  it('merges a clustered strike into a glint, and gives the budget back once the window has passed', () => {
    const budget = new FinalBossFlashBudget()
    expect(budget.request(0, 1)).toBe(1)
    expect(budget.request(0.05, 1)).toBeCloseTo(FINAL_BOSS_FLASH.mergedWeight, 6)
    expect(budget.request(0.3, 1)).toBe(1)
    expect(budget.request(0.6, 1)).toBe(1)
    // Over budget: low opacity, not a flash.
    expect(budget.request(0.8, 1)).toBeCloseTo(FINAL_BOSS_FLASH.overBudgetWeight, 6)
    expect(budget.request(0.95, 1)).toBeCloseTo(FINAL_BOSS_FLASH.overBudgetWeight, 6)
    // The first flash has left the window: a prominent flash is allowed again.
    expect(budget.request(1.05, 1)).toBe(1)
    expect(FINAL_BOSS_FLASH.overBudgetWeight).toBeLessThan(0.5)
    expect(FINAL_BOSS_FLASH.mergedWeight).toBeLessThan(0.5)
  })

  it('scales with the Impact Flash gain and is off at zero', () => {
    const budget = new FinalBossFlashBudget()
    budget.gain = 0.5
    expect(budget.request(0, 1)).toBeCloseTo(0.5, 6)
    budget.gain = 0
    expect(budget.request(2, 1)).toBe(0)
    expect(budget.request(2.001, 1)).toBe(0)
    budget.gain = 5
    expect(budget.request(5, 1)).toBe(1)
    budget.gain = Number.NaN
    expect(Number.isFinite(budget.request(8, 1))).toBe(true)
  })

  it('restarts cleanly when time goes backwards (a reset)', () => {
    const budget = new FinalBossFlashBudget()
    for (const time of [10, 10.3, 10.6]) budget.request(time, 1)
    expect(budget.request(0, 1)).toBe(1)
  })
})

describe('FINAL BOSS flashes on the real encounter', () => {
  const fight = (gain: number, shots = 16) => {
    const budget = new FinalBossFlashBudget()
    budget.gain = gain
    const encounter = new FinalBossEncounter()
    encounter.setFlashGate(budget)
    const samples: { t: number; light: number; beam: number; kick: number; glow: number }[] = []
    for (let shot = 0; shot < shots; shot += 1) {
      encounter.advance(1 / 120, layout, [command(`s${shot}`, shot % 4 === 3 ? 'critical' : 'player-beam', { atSec: encounter.simTime })])
      for (let frame = 0; frame < 24; frame += 1) {
        const pose = encounter.advance(1 / 120, layout, []).pose
        samples.push({ t: encounter.simTime, light: pose.light, beam: pose.beam, kick: pose.plateKick, glow: pose.bossGlow })
      }
    }
    return { samples, budget, encounter }
  }

  it('keeps the beam and the armor motion readable with Impact Flash at zero, while the light is off', () => {
    const on = fight(1)
    const off = fight(0)
    expect(Math.max(...off.samples.map(sample => sample.light))).toBe(0)
    expect(Math.max(...on.samples.map(sample => sample.light))).toBeGreaterThan(0.3)
    // The strike itself is identical: same beam, same plate kick, same damage.
    expect(off.samples.map(sample => sample.beam)).toEqual(on.samples.map(sample => sample.beam))
    expect(off.samples.map(sample => sample.kick)).toEqual(on.samples.map(sample => sample.kick))
    expect(off.encounter.combatState().bossHp).toBe(on.encounter.combatState().bossHp)
    expect(Math.max(...off.samples.map(sample => sample.beam))).toBeGreaterThan(0.5)
    expect(Math.max(...off.samples.map(sample => sample.kick))).toBeGreaterThan(5)
    // Without any flash the core is not brightened by the strike.
    expect(Math.max(...off.samples.map(sample => sample.glow))).toBeLessThan(Math.max(...on.samples.map(sample => sample.glow)))
  })

  it('never throws more than three prominent flashes in a rolling second, even in a dense barrage', () => {
    const budget = new FinalBossFlashBudget()
    const encounter = new FinalBossEncounter()
    encounter.setFlashGate(budget)
    for (let shot = 0; shot < 40; shot += 1) {
      encounter.advance(1 / 120, layout, [command(`d${shot}`, 'player-projectile', { atSec: encounter.simTime, strength: 1 })])
      for (let frame = 0; frame < 20; frame += 1) encounter.advance(1 / 120, layout, [])
      expect(budget.prominentIn(encounter.simTime)).toBeLessThanOrEqual(FINAL_BOSS_FLASH.maxProminent)
    }
    expect(budget.prominent + budget.merged + budget.limited).toBeGreaterThan(10)
  })

  it('without a gate every strike throws its full light, as before', () => {
    const encounter = new FinalBossEncounter()
    encounter.advance(1 / 120, layout, [command('x', 'critical', { atSec: 0 })])
    let peak = 0
    for (let frame = 0; frame < 120; frame += 1) peak = Math.max(peak, encounter.advance(1 / 120, layout, []).pose.light)
    expect(peak).toBeGreaterThan(0.8)
  })
})

describe('FINAL BOSS flashes stay localized and low', () => {
  it('draws the flash as a local, capped highlight, never a full-frame or additive wash', () => {
    expect(FINAL_BOSS_FLASH_MAX_ALPHA).toBeLessThanOrEqual(0.35)
    expect(FINAL_BOSS_FRAGMENT_SOURCE).toContain('glowAt(length(a - u_flash.xy), 95.0)')
    expect(FINAL_BOSS_FRAGMENT_SOURCE).toContain(`0.0, ${FINAL_BOSS_FLASH_MAX_ALPHA.toFixed(3)})`)
    // The highlight is a bounded mix toward the impact color, not an added white.
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/col\s*\+=\s*vec3\(1\.0\)/)
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/col\s*=\s*vec3\(1\.0\)/)
  })

  it('never rises above the cap, and a dense run of impacts has no more than three prominent rises in any second', () => {
    const presentation = new FinalBossPresentation()
    const encounter = new FinalBossEncounter()
    encounter.setFlashGate(presentation.budget)
    const amounts: { t: number; amount: number }[] = []
    for (let shot = 0; shot < 60; shot += 1) {
      encounter.advance(1 / 120, layout, [command(`f${shot}`, shot % 3 === 0 ? 'critical' : 'player-projectile', { atSec: encounter.simTime })])
      for (let frame = 0; frame < 18; frame += 1) {
        const snapshot = encounter.advance(1 / 120, layout, [])
        const view = presentation.frame(input({ simTime: snapshot.simTime, epoch: snapshot.epoch, bossHp: Math.max(1, snapshot.bossHp), light: snapshot.pose.light, impacts: encounter.drainImpacts() }))
        amounts.push({ t: snapshot.simTime, amount: view.flash.amount })
      }
    }
    expect(Math.max(...amounts.map(sample => sample.amount))).toBeLessThanOrEqual(FINAL_BOSS_FLASH_MAX_ALPHA + 1e-9)
    // A prominent rise: the highlight climbs through 0.7 of the cap.
    const prominent = FINAL_BOSS_FLASH_MAX_ALPHA * 0.7
    const rises = amounts.filter((sample, index) => index > 0 && sample.amount >= prominent && amounts[index - 1]!.amount < prominent).map(sample => sample.t)
    for (const start of rises) expect(rises.filter(time => time >= start && time < start + 1).length).toBeLessThanOrEqual(FINAL_BOSS_FLASH.maxProminent)
    expect(rises.length).toBeGreaterThan(0)
  })
})

describe('FINAL BOSS camera illusion', () => {
  const hits = (punch: FinalBossCameraPunch, count: number, start = 0) => { for (let index = 0; index < count; index += 1) punch.note({ seq: index + 1, kind: index % 3 === 0 ? 'critical' : 'hit' }, start + index * 0.05) }

  it('stays inside the small bound, whatever the impacts', () => {
    const punch = new FinalBossCameraPunch()
    hits(punch, 40)
    for (let time = 0; time < 3; time += 1 / 120) {
      const sample = punch.sample(time, 1, 1)
      expect(Math.hypot(sample.x, sample.y)).toBeLessThanOrEqual(FINAL_BOSS_CAMERA.maxShiftArt + 1e-9)
      expect(sample.scale).toBeGreaterThanOrEqual(1)
      expect(sample.scale).toBeLessThanOrEqual(1 + FINAL_BOSS_CAMERA.maxScale + 1e-9)
    }
    // About 4 logical pixels and 1.02 x, as the plan's defaults.
    expect(FINAL_BOSS_CAMERA.maxShiftArt * 0.6).toBeCloseTo(4, 0)
    expect(FINAL_BOSS_CAMERA.maxScale).toBeCloseTo(0.02, 5)
  })

  it('is a deterministic decaying offset per impact, never a random draw', () => {
    const run = () => { const punch = new FinalBossCameraPunch(); punch.note({ seq: 7, kind: 'critical' }, 1); return [1, 1.05, 1.2, 1.6, 3].map(time => punch.sample(time, 1, 1)) }
    expect(run()).toEqual(run())
    const samples = run()
    expect(Math.hypot(samples[0]!.x, samples[0]!.y)).toBeGreaterThan(Math.hypot(samples[2]!.x, samples[2]!.y))
    expect(Math.hypot(samples[4]!.x, samples[4]!.y)).toBeLessThan(0.01)
    expect(samples[4]!.scale).toBeCloseTo(1, 4)
    // Different impacts lean different ways.
    const a = new FinalBossCameraPunch(); a.note({ seq: 1, kind: 'hit' }, 0)
    const b = new FinalBossCameraPunch(); b.note({ seq: 2, kind: 'hit' }, 0)
    expect(a.sample(0, 1, 1)).not.toEqual(b.sample(0, 1, 1))
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/Math\.random/)
  })

  it('holds the arena still at Screen Shake zero, at Lock Off, and with nothing to punch; Reduced leaves a fraction', () => {
    const punch = new FinalBossCameraPunch()
    hits(punch, 5)
    const still = { x: 0, y: 0, scale: 1 }
    expect(punch.sample(0.1, 0, 1)).toEqual(still)
    expect(punch.sample(0.1, 1, 0)).toEqual(still)
    expect(new FinalBossCameraPunch().sample(0.1, 1, 1)).toEqual(still)
    const full = punch.sample(0.1, 1, FINAL_BOSS_SAFETY_FACTORS.full.motion)
    const reduced = punch.sample(0.1, 1, FINAL_BOSS_SAFETY_FACTORS.reduced.motion)
    expect(Math.hypot(reduced.x, reduced.y)).toBeLessThan(Math.hypot(full.x, full.y))
    expect(reduced.scale - 1).toBeLessThan(full.scale - 1)
  })

  it('moves the arena only: the HUD model is identical with and without a punch', () => {
    const quiet = new FinalBossPresentation().frame(input({ controls: controls({ screenShake: 0 }), impacts: [impact('critical', 0)], light: 1 }))
    const punched = new FinalBossPresentation().frame(input({ controls: controls({ screenShake: 1 }), impacts: [impact('critical', 0)], light: 1 }))
    expect(quiet.arena).toEqual({ shiftX: 0, shiftY: 0, scale: 1 })
    expect(Math.hypot(punched.arena.shiftX, punched.arena.shiftY)).toBeGreaterThan(1)
    expect(punched.arena.scale).toBeGreaterThan(1)
    expect(punched.hud).toEqual(quiet.hud)
    expect(punched.hudColors).toEqual(quiet.hudColors)
    expect(punched.uiScale).toBe(quiet.uiScale)
  })
})

describe('FINAL BOSS background accents', () => {
  const accent = (extra: Partial<Parameters<typeof finalBossBackgroundAccent>[0]> = {}) => finalBossBackgroundAccent({ energy: 0.8, rest: false, dropAgeSec: null, simTime: 5, motion: 1, backgroundDetail: 0.35, ...extra })

  it('draws the decorative trace from the resolved energy, and nothing from silence', () => {
    expect(accent({ energy: 0 }).trace).toBe(0)
    expect(accent({ energy: 0.9 }).trace).toBeGreaterThan(accent({ energy: 0.3 }).trace)
    expect(accent({ energy: 5 }).trace).toBeLessThanOrEqual(1)
    expect(accent({ energy: Number.NaN }).trace).toBe(0)
  })

  it('reduces the ornament at a rest and holds it still at Motion zero', () => {
    const live = accent(); const rest = accent({ rest: true })
    expect(rest.trace).toBeLessThanOrEqual(live.trace * FINAL_BOSS_ACCENT.restFactor + 1e-9)
    const moving = accent({ simTime: FINAL_BOSS_ACCENT.driftPeriodSec / 4 })
    expect(Math.abs(moving.drift)).toBeGreaterThan(5)
    expect(Math.abs(accent({ simTime: FINAL_BOSS_ACCENT.driftPeriodSec / 4, rest: true }).drift)).toBeLessThan(Math.abs(moving.drift))
    expect(accent({ motion: 0, simTime: FINAL_BOSS_ACCENT.driftPeriodSec / 4 }).drift).toBe(0)
    expect(accent({ motion: 0, dropAgeSec: 0.3 }).sweep).toBe(-1)
  })

  it('pulses the platform edges in order after a drop, left to right, and is idle otherwise', () => {
    expect(accent().sweep).toBe(-1)
    const sweep = [0, 0.2, 0.4, 0.6, 0.8].map(age => accent({ dropAgeSec: age }).sweep)
    expect(sweep).toEqual([...sweep].sort((a, b) => a - b))
    expect(sweep[0]).toBe(0)
    expect(sweep[4]).toBeLessThan(1)
    expect(accent({ dropAgeSec: FINAL_BOSS_ACCENT.sweepSec + 0.01 }).sweep).toBe(-1)
    expect(accent({ dropAgeSec: -1 }).sweep).toBe(-1)
  })

  it('labels nothing as telemetry: the trace is ornament and the shader carries no readout of it', () => {
    const accentKeys = Object.keys(accent())
    expect(accentKeys.sort()).toEqual(['drift', 'sweep', 'trace'])
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/\bHZ\b|BPM|SPECTRUM/i)
  })
})

describe('FINAL BOSS presentation toggles and restoration', () => {
  it('hides only the HUD with HUD Visibility off, only the words with Impact Text off, only the flash with Impact Flash zero', () => {
    const events = [impact('critical', 0)]
    const base = new FinalBossPresentation().frame(input({ impacts: events, light: 1 }))
    expect(base.hud.visible).toBe(true); expect(base.labels).toHaveLength(1); expect(base.flash.amount).toBeGreaterThan(0.1)
    const noHud = new FinalBossPresentation().frame(input({ impacts: events, light: 1, controls: controls({ hudVisible: false }) }))
    expect(noHud.hud.visible).toBe(false); expect(noHud.labels).toHaveLength(1); expect(noHud.flash.amount).toBeGreaterThan(0.1)
    const noText = new FinalBossPresentation().frame(input({ impacts: events, light: 1, controls: controls({ impactText: false }) }))
    expect(noText.labels).toHaveLength(0); expect(noText.hud.visible).toBe(true); expect(noText.flash.amount).toBeGreaterThan(0.1)
    // Impact Flash zero: the budget gives no light, so the encounter hands the presentation none.
    const presentation = new FinalBossPresentation()
    presentation.frame(input({ controls: controls({ impactFlash: 0 }) }))
    expect(presentation.budget.request(0, 1)).toBe(0)
    const noFlash = presentation.frame(input({ impacts: events, light: 0, controls: controls({ impactFlash: 0 }) }))
    expect(noFlash.flash.amount).toBe(0); expect(noFlash.labels).toHaveLength(1); expect(noFlash.hud.visible).toBe(true)
  })

  it('turns the localized flash off at Lock Off and halves it at Reduced; the encounter\'s light is untouched', () => {
    const presentation = new FinalBossPresentation()
    presentation.frame(input({ controls: controls({ motionSafety: 'lockoff' }) }))
    expect(presentation.budget.gain).toBe(0)
    presentation.frame(input({ controls: controls({ motionSafety: 'reduced' }) }))
    expect(presentation.budget.gain).toBeCloseTo(FINAL_BOSS_SAFETY_FACTORS.reduced.flash, 6)
    presentation.frame(input({ controls: controls({ impactFlash: 0.6 }) }))
    expect(presentation.budget.gain).toBeCloseTo(0.6, 6)
    const locked = new FinalBossPresentation().frame(input({ impacts: [impact('hit', 0)], light: 1, controls: controls({ motionSafety: 'lockoff' }) }))
    expect(locked.arena).toEqual({ shiftX: 0, shiftY: 0, scale: 1 })
    expect(locked.labels[0]!.x).toBeCloseTo(locked.labels[0]!.anchorX, 6)
  })

  it('clears every word and restores the HUD when the controller resets, and holds everything while paused', () => {
    const presentation = new FinalBossPresentation()
    const ko = impact('ko', 4, { hp: 0 })
    const standing = presentation.frame(input({ simTime: 4.2, epoch: 1, bossHp: 0, phase: 'defeated', impacts: [ko], combo: 6 }))
    expect(standing.labels.map(label => label.kind)).toEqual(['ko'])
    expect(standing.hud).toMatchObject({ litSegments: 0, defeated: true })
    // Paused: the same simulation time returns the same frame, however often it is asked.
    const again = presentation.frame(input({ simTime: 4.2, epoch: 1, bossHp: 0, phase: 'defeated', impacts: [ko], combo: 6 }))
    expect(again.labels).toEqual(standing.labels)
    expect(again.hud).toEqual(standing.hud)
    // The reset: a new epoch and full HP. Nothing of the K.O. remains, and the bar is whole.
    const restored = presentation.frame(input({ simTime: 5, epoch: 2, bossHp: 100, phase: 'ready', impacts: [ko] }))
    expect(restored.labels).toEqual([])
    expect(restored.hud).toMatchObject({ litSegments: 24, defeated: false, comboText: '' })
    expect(restored.arena).toEqual({ shiftX: 0, shiftY: 0, scale: 1 })
  })

  it('notes an impact once however many outputs build the frame', () => {
    const presentation = new FinalBossPresentation()
    const events = [impact('critical', 1)]
    const a = presentation.frame(input({ simTime: 1, impacts: events, light: 1 }))
    const b = presentation.frame(input({ simTime: 1, impacts: events, light: 1 }))
    expect(b.arena).toEqual(a.arena)
    expect(b.labels).toEqual(a.labels)
    expect(presentation.labelStats.shown).toBe(1)
  })
})

describe('FINAL BOSS effects in the real module', () => {
  it('keeps the budget through a barrage: no more than three prominent flashes in any second, and the punch stays bounded', () => {
    const h = finalBossHarness({ pattern: 'barrage', screenShake: 1 })
    h.frame('verse', { bpm: 156, delta: 1 / 30 })
    const flashes: { t: number; flash: number }[] = []
    let maxShift = 0
    let maxScale = 1
    finalBossScore(h, {
      bpm: 156, seconds: 25,
      each: inspection => {
        flashes.push({ t: inspection.simTime, flash: inspection.presentation.flash })
        maxShift = Math.max(maxShift, Math.hypot(inspection.presentation.arena.shiftX, inspection.presentation.arena.shiftY))
        maxScale = Math.max(maxScale, inspection.presentation.arena.scale)
        expect(inspection.presentation.flash).toBeLessThanOrEqual(FINAL_BOSS_FLASH_MAX_ALPHA + 1e-9)
      },
    })
    const prominent = FINAL_BOSS_FLASH_MAX_ALPHA * 0.7
    const rises = flashes.filter((sample, index) => index > 0 && sample.flash >= prominent && flashes[index - 1]!.flash < prominent).map(sample => sample.t)
    for (const start of rises) expect(rises.filter(time => time >= start && time < start + 1).length).toBeLessThanOrEqual(FINAL_BOSS_FLASH.maxProminent)
    expect(rises.length).toBeGreaterThan(0)
    expect(maxShift).toBeGreaterThan(0)
    expect(maxShift).toBeLessThanOrEqual(FINAL_BOSS_CAMERA.maxShiftArt + 1e-9)
    expect(maxScale).toBeLessThanOrEqual(1 + FINAL_BOSS_CAMERA.maxScale + 1e-9)
  })

  it('Lock Off holds the arena still and turns the flashes off while the fight goes on; Impact Flash zero does the same for flashes only', () => {
    const run = (initial: Record<string, number | string | boolean>) => {
      const h = finalBossHarness({ pattern: 'barrage', screenShake: 1, ...initial })
      h.frame('verse', { bpm: 140, delta: 1 / 30 })
      let shift = 0; let flash = 0; let lowestHp = 100; let words = 0
      finalBossScore(h, { bpm: 140, seconds: 12, each: inspection => { shift = Math.max(shift, Math.hypot(inspection.presentation.arena.shiftX, inspection.presentation.arena.shiftY)); flash = Math.max(flash, inspection.presentation.flash); lowestHp = Math.min(lowestHp, inspection.bossHp ?? 100); words += inspection.presentation.words.length } })
      return { shift, flash, lowestHp, words }
    }
    const full = run({})
    const locked = run({ motionSafety: 'lockoff' })
    const noFlash = run({ impactFlash: 0 })
    expect(full.shift).toBeGreaterThan(0.5); expect(full.flash).toBeGreaterThan(0.05)
    expect(locked.shift).toBe(0); expect(locked.flash).toBe(0)
    expect(locked.lowestHp).toBe(full.lowestHp)
    expect(locked.words).toBeGreaterThan(0)
    expect(noFlash.flash).toBe(0); expect(noFlash.shift).toBeGreaterThan(0.5)
    expect(noFlash.lowestHp).toBe(full.lowestHp)
  })

  it('draws the background ornament from the music at a groove and quiets it at a rest', () => {
    const h = finalBossHarness({ pattern: 'lock-on', backgroundDetail: 1 })
    h.frame('verse', { bpm: 120, delta: 1 / 30 })
    let groove = 0
    finalBossScore(h, { bpm: 120, seconds: 6, each: inspection => { groove = Math.max(groove, inspection.presentation.accent.trace) } })
    expect(groove).toBeGreaterThan(0)
    let quiet = 1
    for (let frame = 0; frame < 120; frame += 1) quiet = Math.min(quiet, h.frame('silence', { bpm: 120, delta: 1 / 30 }).presentation.accent.trace)
    expect(quiet).toBeLessThan(groove)
  })
})
