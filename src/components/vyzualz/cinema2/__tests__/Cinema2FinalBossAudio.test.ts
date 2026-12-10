import { describe, expect, it } from 'vitest'
import { finalBossHarness } from '../../../../test/support/Cinema2FinalBossHarness'
import { FINAL_BOSS_ARMOR_THRESHOLDS } from '../modules/finalBoss/FinalBossCombat'
import {
  applyFinalBossLook, FINAL_BOSS_CHANNELS, FINAL_BOSS_COORDINATOR, FINAL_BOSS_GRID_INTENTS, FINAL_BOSS_INTENT_KINDS, FINAL_BOSS_ZERO_SIGNALS,
  FinalBossIntentQueue, FinalBossMusicCoordinator, parseFinalBossIntent, readFinalBossSignals, type FinalBossEncounterView,
} from '../modules/finalBoss/FinalBossAudio'
import { FINAL_BOSS_CONTROL_RANGES, readFinalBossControls } from '../modules/finalBoss/FinalBossDomain'
import { FinalBossEncounter } from '../modules/finalBoss/FinalBossEncounter'
import { FINAL_BOSS_STEP_SEC, type FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'

const layout: FinalBossLayout = { playerScale: 0.5, bossScale: 0.5, motion: 1 }
const controls = readFinalBossControls(() => undefined)
const view = (overrides: Partial<FinalBossEncounterView> = {}): FinalBossEncounterView => ({ simTime: 10, epoch: 1, bossHp: 100, phase: 'ready', activeAttack: null, ...overrides })

describe('FINAL BOSS audio adapter', () => {
  describe('intent payloads', () => {
    it('accepts only a known kind inside an object', () => {
      for (const kind of FINAL_BOSS_INTENT_KINDS) expect(parseFinalBossIntent({ kind })).toBe(kind)
      for (const bad of [null, undefined, 'kick', 3, [], { kind: 'explode' }, { kind: 7 }, {}, { type: 'kick' }]) expect(parseFinalBossIntent(bad)).toBeNull()
    })
    it('marks exactly beat, downbeat, bar and phrase as grid events', () => {
      expect([...FINAL_BOSS_GRID_INTENTS].sort()).toEqual(['bar', 'beat', 'downbeat', 'phrase'])
    })
  })

  describe('continuous signals', () => {
    const all = (value: unknown) => () => value
    it('are zero when the scene is not live or Music Reactivity is zero', () => {
      expect(readFinalBossSignals(all(1), 1, false)).toBe(FINAL_BOSS_ZERO_SIGNALS)
      expect(readFinalBossSignals(all(1), 0, true)).toBe(FINAL_BOSS_ZERO_SIGNALS)
    })
    it('clamp to 0..1, scale by Music Reactivity and drop non-finite or non-numeric values', () => {
      const full = readFinalBossSignals(all(5), 1, true)
      for (const name of FINAL_BOSS_CHANNELS) expect(full[name]).toBe(1)
      expect(readFinalBossSignals(all(0.8), 0.5, true).bass).toBeCloseTo(0.4)
      for (const bad of [NaN, Infinity, -Infinity, '0.9', null, undefined, {}]) expect(readFinalBossSignals(all(bad), 1, true).energy).toBe(0)
      expect(readFinalBossSignals(all(-3), 1, true).energy).toBe(0)
    })
    it('only restyle the controls, within range, and never touch the fight state', () => {
      const none = applyFinalBossLook(controls, FINAL_BOSS_ZERO_SIGNALS)
      expect(none.controls).toEqual(controls)
      expect(none.buildCharge).toBe(0)
      expect(none.shakeBoost).toBe(0)
      const loud = applyFinalBossLook({ ...controls, intensity: 1, glow: 1, beamWidth: 1, backgroundDetail: 1 }, readFinalBossSignals(all(1), 1, true))
      for (const key of ['intensity', 'glow', 'beamWidth', 'backgroundDetail'] as const) expect(loud.controls[key]).toBeLessThanOrEqual(FINAL_BOSS_CONTROL_RANGES[key].max)
      expect(loud.buildCharge).toBeLessThanOrEqual(1)
      expect(applyFinalBossLook(controls, { ...FINAL_BOSS_ZERO_SIGNALS, bass: 1 }).controls.beamWidth).toBeGreaterThan(controls.beamWidth)
      expect(applyFinalBossLook(controls, { ...FINAL_BOSS_ZERO_SIGNALS, directorBuild: 1 }).buildCharge).toBeGreaterThan(0)
      // Hard rule: looks carry no combat fields at all.
      expect(Object.keys(loud).sort()).toEqual(['buildCharge', 'controls', 'shakeBoost'])
    })
  })

  describe('intent queue', () => {
    it('accepts a repeated event id once, however it is re-published', () => {
      const queue = new FinalBossIntentQueue()
      expect(queue.push('a', 'kick', 1)).toBe('queued')
      expect(queue.push('a', 'kick', 1)).toBe('duplicate')
      expect(queue.drain(1).map(entry => entry.eventId)).toEqual(['a'])
      expect(queue.push('a', 'kick', 1)).toBe('duplicate')
    })
    it('drains in arrival order and drops intents stamped with an older epoch', () => {
      const queue = new FinalBossIntentQueue()
      queue.push('old', 'kick', 1); queue.push('new1', 'snare', 2); queue.push('new2', 'drop', 2)
      expect(queue.drain(2).map(entry => entry.eventId)).toEqual(['new1', 'new2'])
      expect(queue.droppedStale).toBe(1)
      expect(queue.drain(2)).toEqual([])
    })
    it('is bounded: an overflow drops the oldest entry and counts it', () => {
      const queue = new FinalBossIntentQueue()
      for (let index = 0; index < FinalBossIntentQueue.CAPACITY + 4; index++) queue.push(`e${index}`, 'beat', 1)
      expect(queue.size).toBe(FinalBossIntentQueue.CAPACITY)
      expect(queue.droppedOverflow).toBe(4)
      expect(queue.drain(1)[0]!.eventId).toBe('e4')
    })
    it('remembers ids across a discard (pause) but not across a clear (reset)', () => {
      const queue = new FinalBossIntentQueue()
      queue.push('a', 'kick', 1); queue.discard()
      expect(queue.size).toBe(0)
      expect(queue.push('a', 'kick', 1)).toBe('duplicate')
      queue.clear()
      expect(queue.push('a', 'kick', 1)).toBe('queued')
    })
  })

  describe('attack coordinator (Pattern: Lock-On)', () => {
    it('fires one precision beam per kick under Lock On and respects the attack gap', () => {
      const coordinator = new FinalBossMusicCoordinator()
      const first = coordinator.plan('kick', view({ simTime: 10 }), 0.5, controls)
      expect(first.commands.map(command => command.kind)).toEqual(['player-beam'])
      expect(coordinator.plan('kick', view({ simTime: 10 + FINAL_BOSS_COORDINATOR.minAttackGapSec / 2 }), 0.5, controls)).toMatchObject({ outcome: 'ignored', reason: 'attack rate limit' })
      for (const simTime of [11, 12, 13]) expect(coordinator.plan('kick', view({ simTime }), 0.5, controls).commands.map(command => command.kind)).toEqual(['player-beam'])
      expect(coordinator.counts.rateLimited).toBe(1)
    })
    it('plays the finisher instead of a plain attack once the armor is critical, and never on a boss already at zero', () => {
      const coordinator = new FinalBossMusicCoordinator()
      expect(coordinator.plan('kick', view({ bossHp: FINAL_BOSS_ARMOR_THRESHOLDS.critical }), 0.5, controls).commands[0]!.kind).toBe('finisher')
      expect(coordinator.plan('drop', view({ simTime: 20, bossHp: FINAL_BOSS_ARMOR_THRESHOLDS.critical }), 0.5, controls).commands[0]!.kind).toBe('finisher')
      expect(coordinator.plan('drop', view({ simTime: 30, bossHp: 90 }), 0.5, controls).commands[0]!.kind).toBe('critical')
      expect(coordinator.plan('drop', view({ simTime: 40, bossHp: 0 }), 0.5, controls).commands[0]!.kind).toBe('critical')
    })
    it('answers a snare with the counter only when nothing is in flight, otherwise a cosmetic accent', () => {
      const coordinator = new FinalBossMusicCoordinator()
      expect(coordinator.plan('snare', view(), 0.5, controls).commands.map(command => command.kind)).toEqual(['boss-counter'])
      expect(coordinator.plan('snare', view({ simTime: 11, activeAttack: 'beam', phase: 'attacking' }), 0.5, controls)).toMatchObject({ outcome: 'cosmetic', commands: [] })
      expect(coordinator.plan('snare', view({ simTime: 10.1 }), 0.5, controls)).toMatchObject({ outcome: 'ignored', reason: 'counter rate limit' })
    })
    it('never lets rhythm accents or transients deal damage', () => {
      const coordinator = new FinalBossMusicCoordinator()
      for (const kind of ['transient', 'beat', 'bar', 'phrase'] as const) {
        const plan = coordinator.plan(kind, view(), 1, controls)
        expect(plan.commands, kind).toEqual([])
        expect(plan.outcome, kind).toBe('cosmetic')
      }
      expect(coordinator.plan('downbeat', view(), 1, controls).commands.map(command => command.kind)).toEqual(['charge'])
      expect(coordinator.plan('downbeat', view({ activeAttack: 'beam', phase: 'attacking' }), 1, controls).commands).toEqual([])
      expect(coordinator.counts).toMatchObject({ bars: 1, phrases: 1 })
    })
    it('rate-limits drops and ignores everything but cosmetics on a defeated boss', () => {
      const coordinator = new FinalBossMusicCoordinator()
      expect(coordinator.plan('drop', view({ simTime: 10 }), 1, controls).outcome).toBe('accepted')
      expect(coordinator.plan('drop', view({ simTime: 10.5 }), 1, controls)).toMatchObject({ outcome: 'ignored', reason: 'drop rate limit' })
      for (const kind of ['kick', 'snare', 'drop', 'section', 'transient'] as const) expect(coordinator.plan(kind, view({ simTime: 50, phase: 'defeated', bossHp: 0 }), 1, controls).outcome, kind).toBe('ignored')
    })
    it('resets the fight by itself after the defeat hold, once', () => {
      const coordinator = new FinalBossMusicCoordinator()
      expect(coordinator.tick(view({ simTime: 5, phase: 'defeated' }))).toBeNull()
      expect(coordinator.tick(view({ simTime: 5 + FINAL_BOSS_COORDINATOR.defeatedHoldSec - 0.01, phase: 'defeated' }))).toBeNull()
      // After the hold it waits for a safe boundary (a beat, bar or phrase), or for the longest hold when none arrives.
      expect(coordinator.tick(view({ simTime: 5 + FINAL_BOSS_COORDINATOR.defeatedHoldSec, phase: 'defeated' }))).toBeNull()
      coordinator.plan('beat', view({ simTime: 6.3, phase: 'defeated', bossHp: 0 }), 0.5, controls)
      expect(coordinator.tick(view({ simTime: 6.3, phase: 'defeated', bossHp: 0 }))?.kind).toBe('reset')
      expect(coordinator.resetReason).toMatch(/boundary/)
      expect(coordinator.tick(view({ simTime: 7, phase: 'ready' }))).toBeNull()
    })
    it('drives a complete, deterministic fight on a real encounter: the same kicks give the same result, and the boss is eventually defeated', () => {
      const fight = () => {
        const coordinator = new FinalBossMusicCoordinator()
        const encounter = new FinalBossEncounter()
        const trace: string[] = []
        for (let beat = 0; beat < 220; beat++) {
          const state = encounter.combatState()
          const plan = coordinator.plan(beat % 5 === 4 ? 'drop' : 'kick', { simTime: encounter.simTime, epoch: encounter.currentEpoch, bossHp: state.bossHp, phase: state.phase, activeAttack: state.activeAttack }, 0.8, controls)
          trace.push(`${plan.outcome}:${plan.commands.map(command => command.kind).join('+')}`)
          const reset = coordinator.tick({ simTime: encounter.simTime, epoch: encounter.currentEpoch, bossHp: state.bossHp, phase: state.phase, activeAttack: null })
          // Half a second of 60 FPS host frames; the commands arrive on the first of them, like an event published for one frame.
          for (let frame = 0; frame < 30; frame++) {
            encounter.advance(1 / 60, layout, frame === 0 ? (reset ? [...plan.commands, reset] : plan.commands) : [])
            if (encounter.combatState().phase === 'defeated' && trace.at(-1) !== 'defeated') trace.push('defeated')
          }
        }
        return trace
      }
      const a = fight(), b = fight()
      expect(a).toEqual(b)
      expect(a).toContain('defeated')
      expect(FINAL_BOSS_STEP_SEC).toBeCloseTo(1 / 120)
    })
  })

  describe('cosmetic accents on the encounter', () => {
    it('move the look only: HP, phase and combo never change, and the effect decays on its own', () => {
      const encounter = new FinalBossEncounter()
      encounter.advance(0.05, layout, [])
      // The pose is refreshed in place, so read numbers rather than keeping a reference.
      const idlePulse = encounter.snapshot(layout).pose.platformPulse
      const fight = () => { const state = encounter.combatState(); return { phase: state.phase, hp: state.bossHp, combo: state.combo, armor: state.armorStage, attack: state.activeAttack, queued: state.queued } }
      const before = fight()
      for (const kind of ['beat', 'downbeat', 'accent', 'spark'] as const) encounter.cosmetic(kind, 1, layout)
      const hitPulse = encounter.snapshot(layout).pose.platformPulse
      expect(hitPulse).toBeGreaterThan(idlePulse)
      expect(fight()).toEqual(before)
      for (let frame = 0; frame < 120; frame++) encounter.advance(1 / 60, layout, [])
      expect(encounter.snapshot(layout).pose.platformPulse).toBeLessThan(hitPulse)
      expect(fight()).toEqual(before)
    })
  })

  describe('through the real shared choreography', () => {
    it('delivers each event to the encounter exactly once as a typed intent, with the kick doing damage and nothing else', () => {
      const h = finalBossHarness()
      h.frame('verse')
      let last = h.frame('kick')
      expect(last.mode).toBe('live')
      expect(last.intents).toMatchObject({ received: 1, accepted: 1, invalid: 0 })
      expect(last.log.at(-1)).toMatchObject({ kind: 'kick', outcome: 'accepted', reason: 'Lock On: kick fires the beam' })
      expect(last.log.at(-1)!.eventId).toMatch(/kick/)
      // The same published kick, re-presented for several host frames, is not a second hit.
      for (let frame = 0; frame < 4; frame++) last = h.frame('kick', { repeat: true })
      expect(last.intents.received).toBe(1)
      expect(last.intents.duplicate).toBe(0)
    })
    it('lets continuous channels restyle the scene without ever delivering a combat intent', () => {
      const h = finalBossHarness()
      h.frame('verse')
      let last = h.frame('bass')
      for (let frame = 0; frame < 20; frame++) last = h.frame('bass')
      expect(last.signals.bass).toBeGreaterThan(0.5)
      expect(last.signals.energy).toBeGreaterThan(0.4)
      expect(last.intents.received).toBe(0)
      expect(last.phase).toBe('ready')
      expect(last.bossHp).toBe(100)
    })
    it('ignores every event, and logs why, when Music Reactivity is zero, but keeps the arena running', () => {
      const h = finalBossHarness({ musicReactivity: 0 })
      h.frame('verse')
      const last = h.frame('kick')
      expect(last.intents).toMatchObject({ accepted: 0, ignored: 1 })
      expect(last.log.at(-1)).toMatchObject({ outcome: 'ignored', reason: 'Music Reactivity is zero' })
      expect(last.signals).toEqual(FINAL_BOSS_ZERO_SIGNALS)
      expect(last.bossHp).toBe(100)
    })
    it('uses grid events only while BPM Sync is on, and never invents them without a grid', () => {
      const on = finalBossHarness(); on.frame('verse')
      expect(on.frame('beat').log.at(-1)).toMatchObject({ kind: 'beat', outcome: 'cosmetic' })
      const off = finalBossHarness({ bpmSync: false }); off.frame('verse')
      const result = off.frame('beat')
      expect(result.log.at(-1)).toMatchObject({ kind: 'beat', outcome: 'ignored', reason: 'BPM Sync is off: grid events are not used' })
      // Rhythm that does not depend on the grid is unaffected.
      expect(off.frame('kick').log.at(-1)).toMatchObject({ kind: 'kick', outcome: 'accepted' })
    })
    it('records identifiers, outcomes and simulation timestamps for each decision, newest last and bounded', () => {
      const h = finalBossHarness(); h.frame('verse')
      let last = h.frame('kick')
      for (let index = 0; index < 90; index++) last = h.frame(index % 2 ? 'beat' : 'verse')
      expect(last.log.length).toBeLessThanOrEqual(64)
      for (const entry of last.log) {
        expect(entry.eventId).toEqual(expect.any(String))
        expect(entry.simTime).toBeGreaterThanOrEqual(0)
        expect(['accepted', 'cosmetic', 'ignored']).toContain(entry.outcome)
      }
      expect(last.log.map(entry => entry.simTime)).toEqual([...last.log.map(entry => entry.simTime)].sort((a, b) => a - b))
    })
    it('reaches the same fight at 30, 60 and 120 FPS', () => {
      const run = (fps: number) => {
        const h = finalBossHarness(); h.frame('verse', { delta: 1 / fps })
        let last = h.frame('verse', { delta: 1 / fps })
        const frames = Math.round(fps * 0.5)
        for (let beat = 0; beat < 6; beat++) {
          last = h.frame('kick', { delta: 1 / fps })
          for (let frame = 0; frame < frames; frame++) last = h.frame('verse', { delta: 1 / fps })
        }
        return { hp: last.bossHp, kicks: last.log.filter(entry => entry.kind === 'kick' && entry.outcome === 'accepted').length }
      }
      const slow = run(30), normal = run(60), fast = run(120)
      expect(normal.kicks).toBe(6)
      expect(slow).toEqual(normal)
      expect(fast).toEqual(normal)
    })
    it('keeps the defaults honest: Music Reactivity 0.75 and Pattern lock-on', () => {
      expect(controls.musicReactivity).toBe(0.75)
      expect(controls.pattern).toBe('lock-on')
    })
  })
})
