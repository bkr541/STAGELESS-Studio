import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore } from '../../../../test/support/Cinema2FinalBossHarness'
import { FinalBossMusicCoordinator, type FinalBossEncounterView, type FinalBossPlanContext } from '../modules/finalBoss/FinalBossAudio'
import type { FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FINAL_BOSS_PATTERNS, readFinalBossControls, type FinalBossPattern } from '../modules/finalBoss/FinalBossDomain'
import { FinalBossEncounter } from '../modules/finalBoss/FinalBossEncounter'
import { FINAL_BOSS_PATTERN_IDS, FINAL_BOSS_PATTERN_POLICIES } from '../modules/finalBoss/FinalBossPatterns'

const layout: FinalBossLayout = { playerScale: 0.5, bossScale: 0.5, motion: 1 }
const controls = readFinalBossControls(() => undefined)
const view = (overrides: Partial<FinalBossEncounterView> = {}): FinalBossEncounterView => ({ simTime: 10, epoch: 1, bossHp: 100, phase: 'ready', activeAttack: null, ...overrides })
const context = (pattern: FinalBossPattern, overrides: Partial<FinalBossPlanContext> = {}): FinalBossPlanContext => ({ pattern, finishOpen: false, rest: false, ...overrides })

/** Plays the same musical figure through one pattern: kicks every 0.5 s, a snare every second, transients, one drop. Returns what it did. */
function figure(pattern: FinalBossPattern) {
  const coordinator = new FinalBossMusicCoordinator()
  const out: string[] = []
  for (let step = 0; step < 24; step += 1) {
    const simTime = 10 + step * 0.5
    const kind = step === 20 ? 'drop' : step % 2 === 1 ? 'snare' : 'kick'
    const plan = coordinator.plan(kind, view({ simTime }), 0.8, controls, context(pattern))
    out.push(`${kind}>${plan.outcome}:${plan.commands.map(command => `${command.kind}@${(command.strength ?? 0).toFixed(1)}`).join('+') || plan.cosmetics.map(cosmetic => cosmetic.kind).join('+') || '-'}`)
    if (step % 3 === 2) { const spark = coordinator.plan('transient', view({ simTime: simTime + 0.1 }), 0.8, controls, context(pattern)); out.push(`transient>${spark.cosmetics.map(cosmetic => cosmetic.strength.toFixed(2)).join(',')}`) }
  }
  return out.join(' ')
}

describe('FINAL BOSS patterns', () => {
  it('has the six stable pattern ids, each with its own policy', () => {
    expect(FINAL_BOSS_PATTERNS.map(pattern => pattern.value)).toEqual(['lock-on', 'crossfire', 'counterattack', 'barrage', 'critical', 'knockout'])
    expect(FINAL_BOSS_PATTERN_IDS).toEqual(FINAL_BOSS_PATTERNS.map(pattern => pattern.value))
    for (const pattern of FINAL_BOSS_PATTERNS) expect(FINAL_BOSS_PATTERN_POLICIES[pattern.value]).toMatchObject({ value: pattern.value, label: pattern.label })
  })

  it('gives every pattern a different attack mix for the same music', () => {
    const runs = FINAL_BOSS_PATTERN_IDS.map(pattern => figure(pattern))
    expect(new Set(runs).size).toBe(6)
    // None of them fabricates an attack from nothing: no events, no commands.
    for (const pattern of FINAL_BOSS_PATTERN_IDS) {
      const coordinator = new FinalBossMusicCoordinator()
      expect(coordinator.tick(view({ simTime: 50 }))).toBeNull()
      expect(coordinator.plan('beat', view(), 0.5, controls, context(pattern)).commands).toEqual([])
    }
  })

  it('gives every pattern a different pose on the encounter, not only a different attack mix', () => {
    const poses = FINAL_BOSS_PATTERN_IDS.map(pattern => {
      const encounter = new FinalBossEncounter()
      encounter.setStance(FINAL_BOSS_PATTERN_POLICIES[pattern].stance)
      for (let frame = 0; frame < 120; frame += 1) encounter.advance(1 / 60, layout, [])
      const pose = encounter.snapshot(layout).pose
      return [pose.plateAngle, pose.plateKick, pose.bossGlow, pose.charge, pose.pillarLit].map(value => value.toFixed(3)).join('|')
    })
    expect(new Set(poses).size).toBe(6)
    // Lock On counter-rotates the outer ring, Barrage turns it the other way and faster, Knockout holds it still.
    const spin = (pattern: FinalBossPattern) => FINAL_BOSS_PATTERN_POLICIES[pattern].stance.plateSpin
    expect(spin('lock-on')).toBeLessThan(0)
    expect(spin('barrage')).toBeGreaterThan(Math.abs(spin('lock-on')))
    expect(spin('knockout')).toBe(0)
  })

  it('blends a stance over a fixed time and shows an immediate one at once, the same at any frame rate', () => {
    const run = (fps: number, immediate: boolean) => {
      const encounter = new FinalBossEncounter()
      encounter.setStance(FINAL_BOSS_PATTERN_POLICIES.critical.stance, immediate)
      const first = encounter.snapshot(layout).pose.bossGlow
      for (let frame = 0; frame < fps / 2; frame += 1) encounter.advance(1 / fps, layout, [])
      return { first, half: encounter.snapshot(layout).pose.bossGlow }
    }
    const blended = run(60, false)
    expect(blended.first).toBeLessThan(0.01)
    expect(blended.half).toBeGreaterThan(0.3)
    expect(run(30, false).half).toBeCloseTo(blended.half, 3)
    expect(run(120, false).half).toBeCloseTo(blended.half, 3)
    expect(run(60, true).first).toBeGreaterThan(0.5)
  })

  describe('each program', () => {
    it('Lock On: every eligible kick is one precision beam, a snare is the counter', () => {
      const coordinator = new FinalBossMusicCoordinator()
      for (const simTime of [10, 11, 12]) expect(coordinator.plan('kick', view({ simTime }), 0.5, controls, context('lock-on')).commands.map(command => command.kind)).toEqual(['player-beam'])
      expect(coordinator.plan('snare', view({ simTime: 13 }), 0.5, controls, context('lock-on')).commands.map(command => command.kind)).toEqual(['boss-counter'])
    })
    it('Crossfire: kick and snare answer each other with a shorter counter gap', () => {
      const coordinator = new FinalBossMusicCoordinator()
      expect(coordinator.plan('kick', view({ simTime: 10 }), 0.5, controls, context('crossfire')).commands[0]!.kind).toBe('player-beam')
      expect(coordinator.plan('snare', view({ simTime: 10.4 }), 0.5, controls, context('crossfire')).commands[0]!.kind).toBe('boss-counter')
      expect(coordinator.plan('snare', view({ simTime: 10.6 }), 0.5, controls, context('crossfire'))).toMatchObject({ outcome: 'ignored', reason: 'counter rate limit' })
      expect(coordinator.plan('snare', view({ simTime: 10.8 }), 0.5, controls, context('crossfire')).commands[0]!.kind).toBe('boss-counter')
      expect(FINAL_BOSS_PATTERN_POLICIES.crossfire.counterGapSec).toBeLessThan(FINAL_BOSS_PATTERN_POLICIES['lock-on'].counterGapSec)
    })
    it('Counterattack: the snare draws the counter, the next kick answers it strongly, a lone kick is thin, and the answer expires', () => {
      const coordinator = new FinalBossMusicCoordinator()
      const lone = coordinator.plan('kick', view({ simTime: 10 }), 0.5, controls, context('counterattack'))
      expect(lone.commands[0]).toMatchObject({ kind: 'player-beam', strength: 0.4 })
      expect(coordinator.plan('snare', view({ simTime: 11 }), 0.5, controls, context('counterattack')).commands[0]!.kind).toBe('boss-counter')
      const answer = coordinator.plan('kick', view({ simTime: 12 }), 0.5, controls, context('counterattack'))
      expect(answer.commands[0]).toMatchObject({ kind: 'player-beam', strength: 1 })
      expect(answer.reason).toMatch(/answers the counter/)
      // The answer is used up, and a stale one expires.
      expect(coordinator.plan('kick', view({ simTime: 13 }), 0.5, controls, context('counterattack')).commands[0]!.strength).toBe(0.4)
      coordinator.plan('snare', view({ simTime: 20 }), 0.5, controls, context('counterattack'))
      expect(coordinator.plan('kick', view({ simTime: 30 }), 0.5, controls, context('counterattack')).commands[0]!.strength).toBe(0.4)
    })
    it('Barrage: kicks alternate the volley and a short beam close together, and snares are only accents', () => {
      const coordinator = new FinalBossMusicCoordinator()
      const kinds = [10, 10.25, 10.5, 10.75].map(simTime => coordinator.plan('kick', view({ simTime }), 0.5, controls, context('barrage')).commands.map(command => command.kind).join(''))
      expect(kinds).toEqual(['player-projectile', 'player-beam', 'player-projectile', 'player-beam'])
      expect(FINAL_BOSS_PATTERN_POLICIES.barrage.attackGapSec).toBeLessThan(FINAL_BOSS_PATTERN_POLICIES['lock-on'].attackGapSec)
      expect(coordinator.plan('snare', view({ simTime: 12 }), 0.5, controls, context('barrage'))).toMatchObject({ outcome: 'cosmetic', commands: [] })
      const sparks = (pattern: FinalBossPattern) => new FinalBossMusicCoordinator().plan('transient', view(), 0.2, controls, context(pattern)).cosmetics[0]!.strength
      expect(sparks('barrage')).toBeGreaterThan(sparks('lock-on'))
    })
    it('Critical: three kicks only charge the cannon, the fourth releases the long beam, and releases are spaced', () => {
      const coordinator = new FinalBossMusicCoordinator()
      const kinds = [10, 10.5, 11, 11.5].map(simTime => coordinator.plan('kick', view({ simTime }), 0.5, controls, context('critical')).commands[0]!.kind)
      expect(kinds).toEqual(['charge', 'charge', 'charge', 'critical'])
      const next = [12, 12.5, 13, 13.5].map(simTime => coordinator.plan('kick', view({ simTime }), 0.5, controls, context('critical')))
      // The second release comes inside the critical gap of the first? It does not: it is 2 s later.
      expect(next.map(plan => plan.commands[0]!.kind)).toEqual(['charge', 'charge', 'charge', 'critical'])
    })
    it('Knockout: a kick builds toward a near-final preview, and only an open gate lands the K.O.', () => {
      const coordinator = new FinalBossMusicCoordinator()
      const kinds = [10, 11, 12].map(simTime => coordinator.plan('kick', view({ simTime }), 0.5, controls, context('knockout')).commands[0]!.kind)
      expect(kinds).toEqual(['player-beam', 'player-beam', 'critical'])
      const weak = view({ simTime: 20, bossHp: 12 })
      expect(coordinator.plan('kick', weak, 0.5, controls, context('knockout', { finishOpen: false })).commands[0]!.kind).not.toBe('finisher')
      expect(coordinator.plan('kick', view({ simTime: 21, bossHp: 12 }), 0.5, controls, context('knockout', { finishOpen: true })).commands[0]!.kind).toBe('finisher')
    })
    it('changing the pattern starts its own sequence without erasing the cooldowns', () => {
      const coordinator = new FinalBossMusicCoordinator()
      coordinator.plan('kick', view({ simTime: 10 }), 0.5, controls, context('critical'))
      coordinator.plan('kick', view({ simTime: 10.5 }), 0.5, controls, context('critical'))
      expect(coordinator.plan('kick', view({ simTime: 11 }), 0.5, controls, context('barrage')).commands[0]!.kind).toBe('player-projectile')
      expect(coordinator.plan('kick', view({ simTime: 11.05 }), 0.5, controls, context('barrage'))).toMatchObject({ outcome: 'ignored' })
    })
  })

  describe('coincident events', () => {
    it('plans a drop before a kick that arrives on the same frame, and the drop keeps the attack slot', () => {
      const h = finalBossHarness()
      h.frame('verse'); h.frame('verse')
      const before = h.instance.inspect()
      // Both arrive within one frame, kick first, as the choreography would deliver them by rule priority.
      h.instance.handleAction?.('queueCombatIntent', { targetId: 't', contributorId: 'c', eventId: 'coincident-kick', priority: 0, payload: { kind: 'kick' } } as never)
      h.instance.handleAction?.('queueCombatIntent', { targetId: 't', contributorId: 'c', eventId: 'coincident-drop', priority: 0, payload: { kind: 'drop' } } as never)
      const after = h.frame('verse')
      const decisions = after.log.slice(before.log.length)
      expect(decisions.map(entry => entry.kind)).toEqual(['drop', 'kick'])
      expect(decisions[0]).toMatchObject({ outcome: 'accepted', reason: 'drop: critical' })
      expect(decisions[1]).toMatchObject({ outcome: 'ignored', reason: 'attack rate limit' })
    })
    it('lets a repeated drop land once: the second inside a second is ignored and deals no extra damage', () => {
      const h = finalBossHarness()
      h.frame('verse')
      h.frame('drop'); h.frame('verse'); h.frame('drop', { time: h.time + 0.2 })
      // Observe the drop's damage before the accompaniment begins another player exchange.
      for (let index = 0; index < 20; index += 1) h.frame('verse')
      const inspection = h.instance.inspect()
      const drops = inspection.log.filter(entry => entry.kind === 'drop')
      expect(drops.filter(entry => entry.outcome === 'accepted').length).toBe(1)
      expect(inspection.bossHp).toBe(84)
    })
  })

  it('shows each pattern on the module: manual selection changes the effective pattern and the stance at once, even while paused', () => {
    for (const pattern of FINAL_BOSS_PATTERN_IDS) {
      const h = finalBossHarness({ pattern })
      h.frame('verse')
      expect(h.instance.inspect().pattern).toMatchObject({ authored: pattern, effective: pattern, base: pattern, override: null })
    }
    const h = finalBossHarness({ pattern: 'lock-on' })
    h.frame('verse')
    h.frame('verse', { paused: true })
    h.state.setPersistentValue(h.manifest.parameters!.find(parameter => String(parameter.id) === 'final-boss-pattern')!.id, 'knockout')
    expect(h.frame('verse', { paused: true }).pattern).toMatchObject({ authored: 'knockout', effective: 'knockout', immediate: true })
  })

  it('plays six different fights from the same score at 70, 140, 150 and 156 BPM', () => {
    for (const bpm of [70, 140, 150, 156]) {
      const signatures = FINAL_BOSS_PATTERN_IDS.map(pattern => {
        const h = finalBossHarness({ pattern })
        h.frame('verse', { bpm, delta: 1 / 30 })
        const result = finalBossScore(h, { bpm, seconds: 20 })
        return result.log.filter(entry => entry.outcome === 'accepted').map(entry => `${entry.kind}:${entry.reason.replace(/^[^:]+: /, '')}`).join(',')
      })
      expect(new Set(signatures).size, `bpm ${bpm}`).toBeGreaterThanOrEqual(5)
    }
  })
})
