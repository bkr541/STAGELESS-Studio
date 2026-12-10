import { describe, expect, it } from 'vitest'
import {
  FINAL_BOSS_ARTBOARD,
  FINAL_BOSS_CONTROL_RANGES,
  FINAL_BOSS_NEUTRAL_POSE,
  FINAL_BOSS_PREVIEW_MOVES,
  fitFinalBossArtboard,
  readFinalBossColor,
  readFinalBossControls,
  type FinalBossPreviewMove,
} from '../modules/finalBoss/FinalBossDomain'
import { FINAL_BOSS_STEP_SEC, type FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FinalBossEncounter } from '../modules/finalBoss/FinalBossEncounter'
import { FinalBossPreviewDriver, finalBossPreviewScript } from '../modules/finalBoss/FinalBossPreview'

const LAYOUT: FinalBossLayout = { playerScale: 1, bossScale: 1, motion: 1 }
const MOVES = FINAL_BOSS_PREVIEW_MOVES.map(move => move.value) as FinalBossPreviewMove[]

/** Plays a preview move through a real encounter for `seconds` and records what it did. */
function run(move: FinalBossPreviewMove, seconds: number, volley = 0.5) {
  const encounter = new FinalBossEncounter()
  const driver = new FinalBossPreviewDriver(move)
  driver.volley = volley
  const stages = new Set<string>()
  const phases = new Set<string>()
  let minHp = 100
  let epochs = 0
  for (let index = 0; index < seconds / FINAL_BOSS_STEP_SEC; index += 1) {
    const snapshot = encounter.advance(FINAL_BOSS_STEP_SEC, LAYOUT, driver.commandsUntil(encounter.simTime + FINAL_BOSS_STEP_SEC + 0.05))
    stages.add(snapshot.armorStage)
    phases.add(snapshot.phase)
    minHp = Math.min(minHp, snapshot.bossHp)
    epochs = snapshot.epoch
  }
  return { encounter, stages, phases, minHp, epochs }
}

describe('FINAL BOSS scripted preview (synthetic commands, no music)', () => {
  it('offers every move as a script except Idle, and every script ends in a loop the encounter can repeat', () => {
    expect(MOVES).toEqual(['cycle', 'idle', 'beam', 'projectile', 'counter', 'impact', 'defeat'])
    expect(finalBossPreviewScript('idle')).toBeNull()
    for (const move of MOVES.filter(value => value !== 'idle')) {
      const script = finalBossPreviewScript(move)!
      expect(script.loopSec).toBeGreaterThan(0)
      expect(script.steps.length).toBeGreaterThan(0)
      expect(script.steps.every(entry => entry.atSec > 0 && entry.atSec < script.loopSec)).toBe(true)
      expect([...script.steps].sort((a, b) => a.atSec - b.atSec)).toEqual(script.steps)
    }
  })

  it('hands out each command exactly once, in order, with stable ids, however the time window is cut', () => {
    const whole = new FinalBossPreviewDriver('cycle').commandsUntil(30)
    const pieces = new FinalBossPreviewDriver('cycle')
    const collected = [] as typeof whole[number][]
    for (let time = 0.03; time < 30.03; time += 0.03) collected.push(...pieces.commandsUntil(time))
    expect(collected).toEqual(whole)
    expect(new Set(whole.map(command => command.id)).size).toBe(whole.length)
    expect(whole.map(command => command.atSec)).toEqual([...whole.map(command => command.atSec)].sort((a, b) => a - b))
    expect(whole[0]).toMatchObject({ id: 'cycle:0:0', kind: 'player-beam', atSec: 0.5 })
    expect(new FinalBossPreviewDriver('cycle').commandsUntil(0)).toEqual([])
    expect(new FinalBossPreviewDriver('idle').commandsUntil(99)).toEqual([])
  })

  it('applies Projectile Amount to the volleys that have not been issued yet', () => {
    const driver = new FinalBossPreviewDriver('projectile')
    driver.volley = 0
    expect(driver.commandsUntil(0.2).find(command => command.kind === 'player-projectile')?.strength).toBe(0)
    driver.volley = 1
    expect(driver.commandsUntil(1.7).find(command => command.kind === 'player-projectile')?.strength).toBe(1)
  })

  it('walks the full cycle through every armor stage to a defeat and a reset, for the smallest and the largest volley', () => {
    for (const volley of [0, 0.5, 1]) {
      const result = run('cycle', 28, volley)
      expect([...result.stages].sort()).toEqual(['critical', 'exposed', 'full'])
      expect(result.phases.has('defeated')).toBe(true)
      expect(result.phases.has('resetting')).toBe(true)
      expect(result.minHp).toBe(0)
      expect(result.epochs).toBe(2)
    }
  })

  it('repeats each isolated move without ever running the boss out of health', () => {
    for (const move of ['beam', 'projectile', 'counter', 'impact'] as const) {
      const result = run(move, 12)
      expect(result.minHp, move).toBeGreaterThanOrEqual(76)
      expect(result.phases.has('defeated'), move).toBe(false)
    }
    const defeat = run('defeat', 17)
    expect(defeat.phases.has('defeated')).toBe(true); expect(defeat.stages.has('exposed')).toBe(true); expect(defeat.epochs).toBe(2)
  })

  it('keeps Idle breathing with no attacks, and Motion zero holds the body still', () => {
    const encounter = new FinalBossEncounter()
    const bobs = new Set<number>()
    for (let index = 0; index < 240; index += 1) {
      const snapshot = encounter.advance(FINAL_BOSS_STEP_SEC, LAYOUT, new FinalBossPreviewDriver('idle').commandsUntil(1))
      bobs.add(snapshot.pose.bob)
      expect(snapshot).toMatchObject({ bossHp: 100, phase: 'ready' })
    }
    expect(bobs.size).toBeGreaterThan(10)
    const still = new FinalBossEncounter()
    for (let index = 0; index < 240; index += 1) {
      const { pose } = still.advance(FINAL_BOSS_STEP_SEC, { ...LAYOUT, motion: 0 })
      expect([pose.bob, pose.plateAngle, pose.plateWobble, pose.lift, pose.recoil, pose.plateKick]).toEqual([0, 0, 0, 0, 0, 0])
    }
  })

  it('has a neutral, static pose for Preview Combat off', () => {
    expect(FINAL_BOSS_NEUTRAL_POSE).toMatchObject({ beam: 0, counter: 0, ring: -1, counterRing: -1, armor: 0, defeat: 0, bob: 0, lift: 0, plateKick: 0 })
    expect(FINAL_BOSS_NEUTRAL_POSE.projectiles.every(value => value === -1)).toBe(true)
    expect(FINAL_BOSS_NEUTRAL_POSE.particles.every(value => value === 0)).toBe(true)
    expect([FINAL_BOSS_NEUTRAL_POSE.nozzleX, FINAL_BOSS_NEUTRAL_POSE.nozzleY]).toEqual([433, 618])
  })
})

describe('FINAL BOSS controls and artboard', () => {
  it('falls back to the authored defaults and clamps hostile values', () => {
    const defaults = readFinalBossControls(() => undefined)
    expect(defaults.intensity).toBe(0.75); expect(defaults.motion).toBe(0.65); expect(defaults.previewCombat).toBe(false); expect(defaults.musicReactivity).toBe(0.75); expect(defaults.pattern).toBe('lock-on'); expect(defaults.previewMove).toBe('cycle')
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
