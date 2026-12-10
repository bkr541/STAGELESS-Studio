import { describe, expect, it } from 'vitest'
import {
  FINAL_BOSS_ARTBOARD,
  FINAL_BOSS_CONTROL_RANGES,
  FINAL_BOSS_PREVIEW_MOVES,
  fitFinalBossArtboard,
  readFinalBossColor,
  readFinalBossControls,
  type FinalBossControls,
  type FinalBossPreviewMove,
} from '../modules/finalBoss/FinalBossDomain'
import {
  FINAL_BOSS_MAX_PROJECTILES,
  FINAL_BOSS_NEUTRAL_POSE,
  FINAL_BOSS_PREVIEW_LOOP_SEC,
  finalBossProjectileCount,
  sampleFinalBossPreview,
} from '../modules/finalBoss/FinalBossPreview'

const controls = (patch: Partial<FinalBossControls> = {}): FinalBossControls => readFinalBossControls(name => ({ ...patch } as Record<string, unknown>)[name]) && ({
  ...readFinalBossControls(() => undefined), ...patch,
})
const at = (time: number, patch: Partial<FinalBossControls> = {}) => sampleFinalBossPreview(time, controls(patch))

describe('FINAL BOSS placeholder combat loop', () => {
  it('follows the four-second timeline: idle, charge, beam, impact ring, settle, diamonds', () => {
    expect(FINAL_BOSS_PREVIEW_LOOP_SEC).toBe(4)
    const idle = at(0.4)
    expect(idle.beam).toBe(0); expect(idle.charge).toBe(0); expect(idle.ring).toBe(-1)
    expect(at(1.1).charge).toBeGreaterThan(0.6)
    expect(at(1.1).beam).toBe(0)
    expect(at(1.3).beam).toBeGreaterThan(0.9)
    expect(at(1.3).ring).toBe(-1)
    const ring = at(1.7)
    expect(ring.ring).toBeGreaterThan(0); expect(ring.ring).toBeLessThan(1)
    expect(ring.beam).toBe(0)
    expect(at(2.3).ring).toBe(-1); expect(at(2.3).beam).toBe(0)
    expect(at(2.9).projectiles.filter(value => value >= 0).length).toBeGreaterThan(0)
    expect(at(3.7).projectiles.every(value => value === -1)).toBe(true)
  })

  it('repeats exactly every loop and is a pure function of time and controls', () => {
    const numbers = (pose: ReturnType<typeof at>) => [pose.bob, pose.lift, pose.charge, pose.recoil, pose.beam, pose.counter, pose.ring, pose.counterRing, pose.bossGlow, pose.plateGlow, pose.plateKick, pose.plateAngle, pose.plateWobble, pose.pillarLit, pose.impact, ...pose.projectiles]
    for (const time of [0.2, 1.3, 1.7, 2.9, 3.4]) {
      numbers(at(time + FINAL_BOSS_PREVIEW_LOOP_SEC)).forEach((value, index) => expect(value).toBeCloseTo(numbers(at(time))[index]!, 9))
    }
    expect(at(1.3)).toEqual(at(1.3))
  })

  it('shows the neutral, static composition with Preview Combat off', () => {
    for (const time of [0, 1.3, 1.7, 2.9]) expect(at(time, { previewCombat: false })).toBe(FINAL_BOSS_NEUTRAL_POSE)
  })

  it('holds the baseline body pose at Motion zero while the effects keep their timing', () => {
    for (const time of [0.4, 1.3, 1.7, 3.2]) {
      const pose = at(time, { motion: 0 })
      expect(pose.bob).toBe(0); expect(pose.plateAngle).toBe(0); expect(pose.plateWobble).toBe(0)
      expect(pose.recoil).toBe(0); expect(pose.plateKick).toBe(0); expect(pose.lift).toBe(0)
    }
    expect(at(1.3, { motion: 0 }).beam).toBeGreaterThan(0.9)
    expect(Math.abs(at(0.6, { motion: 1 }).bob)).toBeGreaterThan(0)
  })

  it('isolates each Preview Move and repeats it', () => {
    const idle = (time: number) => at(time, { previewMove: 'idle' })
    for (const time of [0.2, 1.3, 2.9]) { const pose = idle(time); expect(pose.beam + pose.charge + pose.counter).toBe(0); expect(pose.ring).toBe(-1) }
    expect(at(0.5, { previewMove: 'beam' }).beam).toBeGreaterThan(0.9)
    const move = (time: number) => { const { beam, charge, ring, recoil, plateKick } = at(time, { previewMove: 'beam' }); return { beam, charge, ring, recoil, plateKick } }
    expect(move(0.5 + 1.5)).toEqual(move(0.5))
    expect(at(0.2, { previewMove: 'projectile' }).projectiles.some(value => value >= 0)).toBe(true)
    expect(at(0.45, { previewMove: 'counter' }).counter).toBeGreaterThan(0.9)
    expect(at(0.45, { previewMove: 'counter' }).beam).toBe(0)
    expect(at(0.6, { previewMove: 'counter' }).counterRing).toBeGreaterThanOrEqual(0)
    const impact = at(0.4, { previewMove: 'impact' })
    expect(impact.ring).toBeGreaterThan(0); expect(impact.beam).toBe(0); expect(impact.plateKick).toBeGreaterThan(0)
  })

  it('sizes the diamond volley from Projectile Amount: one at zero, three by default, six at full', () => {
    expect(finalBossProjectileCount(0)).toBe(1)
    expect(finalBossProjectileCount(FINAL_BOSS_CONTROL_RANGES.projectileAmount.default)).toBe(3)
    expect(finalBossProjectileCount(1)).toBe(FINAL_BOSS_MAX_PROJECTILES)
    const inFlight = (amount: number) => at(0.3, { previewMove: 'projectile', projectileAmount: amount }).projectiles.filter(value => value >= 0).length
    expect(inFlight(0)).toBeLessThanOrEqual(1)
    expect(inFlight(1)).toBeGreaterThan(inFlight(0))
  })

  it('stays finite and inside its bounds for every move across a long sweep, including bad time values', () => {
    const moves = FINAL_BOSS_PREVIEW_MOVES.map(move => move.value as FinalBossPreviewMove)
    for (const previewMove of moves) for (let step = 0; step < 4800; step += 7) {
      const pose = at(step / 100, { previewMove, motion: 1, projectileAmount: 1 })
      for (const value of [pose.bob, pose.lift, pose.charge, pose.recoil, pose.beam, pose.counter, pose.ring, pose.counterRing, pose.bossGlow, pose.plateGlow, pose.plateKick, pose.plateAngle, pose.plateWobble, pose.pillarLit, pose.impact, ...pose.projectiles]) {
        expect(Number.isFinite(value)).toBe(true)
      }
      for (const value of [pose.charge, pose.recoil, pose.beam, pose.counter, pose.bossGlow, pose.plateGlow, pose.pillarLit, pose.impact]) { expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThanOrEqual(1.0001) }
    }
    for (const bad of [Number.NaN, -3, Number.POSITIVE_INFINITY]) expect(Number.isFinite(at(bad).bob)).toBe(true)
  })
})

describe('FINAL BOSS controls and artboard', () => {
  it('falls back to the authored defaults and clamps hostile values', () => {
    const defaults = readFinalBossControls(() => undefined)
    expect(defaults.intensity).toBe(0.75); expect(defaults.motion).toBe(0.65); expect(defaults.previewCombat).toBe(true); expect(defaults.previewMove).toBe('cycle')
    const hostile = readFinalBossControls(name => (name === 'previewMove' ? 'nonsense' : name === 'playerScale' ? 9 : name === 'bossScale' ? -4 : name === 'glow' ? Number.NaN : 'x'))
    expect(hostile.previewMove).toBe('cycle')
    expect(hostile.playerScale).toBe(FINAL_BOSS_CONTROL_RANGES.playerScale.max)
    expect(hostile.bossScale).toBe(FINAL_BOSS_CONTROL_RANGES.bossScale.min)
    expect(hostile.glow).toBe(FINAL_BOSS_CONTROL_RANGES.glow.default)
    expect(readFinalBossColor([2, -1, 0.5, 0], [0, 0, 0, 1])).toEqual([1, 0, 0.5, 1])
    expect(readFinalBossColor('red', [0.1, 0.2, 0.3, 1])).toEqual([0.1, 0.2, 0.3, 1])
  })

  it('fits the 16:9 artboard with its aspect preserved at 16:9, wide, 4:3 and portrait sizes', () => {
    expect(fitFinalBossArtboard(1920, 1080)).toEqual({ scale: 2, x: 0, y: 0 })
    for (const [width, height] of [[1280, 720], [2560, 1080], [1024, 768], [720, 1280], [1, 1]] as const) {
      const fit = fitFinalBossArtboard(width, height)
      const fittedWidth = FINAL_BOSS_ARTBOARD.width * fit.scale, fittedHeight = FINAL_BOSS_ARTBOARD.height * fit.scale
      expect(fittedWidth).toBeLessThanOrEqual(width + 1e-6); expect(fittedHeight).toBeLessThanOrEqual(height + 1e-6)
      expect(fit.x).toBeCloseTo((width - fittedWidth) / 2); expect(fit.y).toBeCloseTo((height - fittedHeight) / 2)
      expect(Math.abs(fittedWidth / fittedHeight - 16 / 9)).toBeLessThan(1e-9)
    }
  })
})
