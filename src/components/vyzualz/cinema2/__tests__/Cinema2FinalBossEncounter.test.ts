import { describe, expect, it } from 'vitest'
import { FINAL_BOSS_CAPS, FINAL_BOSS_STEP_SEC, type FinalBossLayout } from '../modules/finalBoss/FinalBossCombat'
import { FinalBossEncounter, type FinalBossCommand, type FinalBossSnapshot } from '../modules/finalBoss/FinalBossEncounter'
import { FinalBossPreviewDriver } from '../modules/finalBoss/FinalBossPreview'

const LAYOUT: FinalBossLayout = { playerScale: 1, bossScale: 1, motion: 1 }
const STEP = FINAL_BOSS_STEP_SEC

const cmd = (id: string, kind: FinalBossCommand['kind'], atSec: number, strength?: number): FinalBossCommand => ({ id, kind, atSec, strength })

/** Runs `totalSec` of simulation in frames of `frame(index)` seconds, queueing each scheduled command shortly before it is due. */
function play(encounter: FinalBossEncounter, schedule: readonly FinalBossCommand[], totalSec: number, frame: (index: number) => number, layout = LAYOUT): FinalBossSnapshot {
  let fed = 0
  let elapsed = 0
  let index = 0
  let snapshot = encounter.snapshot(layout)
  const sorted = [...schedule].sort((a, b) => a.atSec - b.atSec)
  while (elapsed < totalSec - 1e-9) {
    const delta = Math.min(frame(index), totalSec - elapsed)
    const due: FinalBossCommand[] = []
    while (fed < sorted.length && sorted[fed]!.atSec <= encounter.simTime + delta + 0.05) due.push(sorted[fed++]!)
    snapshot = encounter.advance(delta, layout, due)
    elapsed += delta
    index += 1
  }
  return snapshot
}
const fps = (rate: number) => () => 1 / rate
const settle = (encounter: FinalBossEncounter, seconds: number, layout = LAYOUT) => play(encounter, [], seconds, fps(120), layout)

/** The Full Cycle script as absolute commands. */
function cycle(volley = 0.5): FinalBossCommand[] {
  const driver = new FinalBossPreviewDriver('cycle')
  driver.volley = volley
  return [...driver.commandsUntil(14)]
}

describe('FINAL BOSS encounter: one attack at a time', () => {
  it('jumps and travels on music accents without inventing attacks or damage, with sockets attached', () => {
    const encounter = new FinalBossEncounter()
    encounter.cosmetic('downbeat', 1, LAYOUT)
    const { pose, sockets, bossHp, combo } = settle(encounter, 0.2)
    expect(pose.lift).toBeGreaterThan(45)
    expect(pose.playerTravel).toBeGreaterThan(10)
    expect(Math.abs(pose.bossOffsetY)).toBeGreaterThan(5)
    expect(sockets.nozzle.x).toBeCloseTo(433 + pose.playerTravel - pose.recoil * 8)
    expect(sockets.nozzle.y).toBeCloseTo(618 - pose.lift - pose.bob * 0.6)
    expect(sockets.bossCore.x).toBeCloseTo(1167 + pose.bossOffsetX)
    expect(sockets.bossCore.y).toBeCloseTo(440 + pose.bossOffsetY)
    expect(bossHp).toBe(100)
    expect(combo).toBe(0)
    expect(pose.beam).toBe(0)
    const still = encounter.snapshot({ ...LAYOUT, motion: 0 }).pose
    expect([still.lift, still.playerTravel, still.bossOffsetX, still.bossOffsetY].every(value => value === 0)).toBe(true)
  })

  it('keeps player and counter blasts readable after the damage window without another impact', () => {
    for (const kind of ['player-beam', 'boss-counter'] as const) {
      const encounter = new FinalBossEncounter()
      const snapshot = play(encounter, [cmd('blast', kind, 0)], 0.32, fps(120))
      expect(kind === 'player-beam' ? snapshot.pose.beam : snapshot.pose.counter).toBeGreaterThan(0.3)
      expect(snapshot.bossHp).toBe(kind === 'player-beam' ? 92 : 100)
      expect(encounter.drainImpacts()).toHaveLength(1)
      expect(snapshot.pose.lift).toBeGreaterThan(10)
      const settled = settle(encounter, 0.8)
      expect(settled.pose.beam).toBe(0)
      expect(settled.pose.counter).toBe(0)
      expect(encounter.drainImpacts()).toHaveLength(0)
    }
  })

  it('starts ready, at full health, with no combo and nothing in flight', () => {
    const encounter = new FinalBossEncounter()
    const snapshot = encounter.snapshot(LAYOUT)
    expect(snapshot).toMatchObject({ phase: 'ready', bossHp: 100, healthFraction: 1, armorStage: 'full', combo: 0, activeAttack: null, lastImpactId: '', epoch: 0 })
    expect(encounter.combatState()).toMatchObject({ liveProjectiles: 0, liveParticles: 0, liveRings: 0, queued: 0 })
    expect(snapshot.pose.beam).toBe(0); expect(snapshot.pose.ring).toBe(-1); expect(snapshot.pose.armor).toBe(0); expect(snapshot.pose.defeat).toBe(0)
  })

  it('plays beam: ready, charge, impact, recovery, ready, with 8 damage applied once at the impact', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('b1', 'player-beam', 0.1))
    const seen: Array<{ t: number; phase: string; hp: number }> = []
    let last = ''
    for (let index = 0; index < 90; index += 1) {
      const snapshot = encounter.advance(STEP, LAYOUT)
      if (snapshot.phase !== last) { seen.push({ t: snapshot.simTime, phase: snapshot.phase, hp: snapshot.bossHp }); last = snapshot.phase }
    }
    expect(seen.map(entry => entry.phase)).toEqual(['ready', 'charging', 'impact', 'recovery', 'ready'])
    const at = (phase: string) => [...seen].reverse().find(entry => entry.phase === phase)!
    expect(at('charging').t).toBeCloseTo(0.1, 2)
    expect(at('impact').t - at('charging').t).toBeCloseTo(0.12, 1)
    expect(at('recovery').t - at('impact').t).toBeCloseTo(0.1, 1)
    expect(at('ready').t - at('recovery').t).toBeCloseTo(0.25, 1)
    // Health only changes at the impact, once; the combo went up with it.
    expect(at('charging').hp).toBe(100); expect(at('impact').hp).toBe(92); expect(at('ready').hp).toBe(92)
    expect(encounter.snapshot(LAYOUT)).toMatchObject({ combo: 1, lastImpactId: 'b1', bossHp: 92 })
  })

  it('shows the beam, the nozzle charge, the recoil and the impact ring in the pose around the strike', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('b1', 'player-beam', 0))
    const charging = play(encounter, [], 0.1, fps(120))
    expect(charging.pose.charge).toBeGreaterThan(0.5); expect(charging.pose.beam).toBe(0); expect(charging.pose.ring).toBe(-1)
    const striking = play(encounter, [], 0.07, fps(120))
    expect(striking.phase).toBe('impact')
    expect(striking.pose.beam).toBeGreaterThan(0.9); expect(striking.pose.ring).toBeGreaterThanOrEqual(0); expect(striking.pose.plateKick).toBeGreaterThan(0)
    expect(striking.pose.recoil).toBeGreaterThan(0.5); expect(striking.pose.particles.some((value, index) => index % 4 === 3 && value > 0)).toBe(true)
    const done = play(encounter, [], 1, fps(120))
    expect(done.pose.beam).toBe(0); expect(done.pose.ring).toBe(-1); expect(done.pose.plateKick).toBeLessThan(0.5)
  })

  it('applies damage and combo once per attack however long the strike is on screen or how often the command is sent', () => {
    const encounter = new FinalBossEncounter()
    expect(encounter.enqueue(cmd('b1', 'player-beam', 0))).toBe('queued')
    expect(encounter.enqueue(cmd('b1', 'player-beam', 0))).toBe('duplicate')
    play(encounter, [cmd('b1', 'player-beam', 0), cmd('b1', 'player-beam', 0.05)], 0.4, fps(120))
    expect(encounter.combatState()).toMatchObject({ bossHp: 92, combo: 1 })
    expect(encounter.enqueue(cmd('b1', 'player-beam', 5))).toBe('duplicate')
    settle(encounter, 2)
    expect(encounter.combatState().bossHp).toBe(92)
  })

  it('fires a volley of one to three diamonds, 4 damage each and at most 12 per volley, applied as each lands', () => {
    for (const [strength, diamonds] of [[0, 1], [0.5, 2], [1, 3]] as const) {
      const encounter = new FinalBossEncounter()
      const hitsAt: number[] = []
      encounter.enqueue(cmd('v', 'player-projectile', 0, strength))
      let previous = 100
      for (let index = 0; index < 150; index += 1) {
        const snapshot = encounter.advance(STEP, LAYOUT)
        if (snapshot.bossHp < previous) { hitsAt.push(snapshot.simTime); expect(previous - snapshot.bossHp).toBe(4); previous = snapshot.bossHp }
      }
      expect(hitsAt).toHaveLength(diamonds)
      expect(encounter.combatState()).toMatchObject({ bossHp: 100 - 4 * diamonds, combo: diamonds, liveProjectiles: 0, phase: 'ready' })
      expect(encounter.snapshot(LAYOUT).lastImpactId).toBe(`v:${diamonds - 1}`)
    }
  })

  it('shows diamonds travelling in their lanes between 160 and 300 ms', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('v', 'player-projectile', 0, 1))
    let flying = 0
    let travelStart = -1
    let firstArrival = -1
    for (let index = 0; index < 120; index += 1) {
      const pose = encounter.advance(STEP, LAYOUT).pose
      const live = pose.projectiles.filter(progress => progress >= 0)
      flying = Math.max(flying, live.length)
      if (live.length && travelStart < 0) travelStart = encounter.simTime
      if (encounter.combatState().combo > 0 && firstArrival < 0) firstArrival = encounter.simTime
      expect(live.every(progress => progress <= 1)).toBe(true)
    }
    expect(flying).toBe(3)
    expect(firstArrival - travelStart).toBeGreaterThan(0.15); expect(firstArrival - travelStart).toBeLessThan(0.32)
  })

  it('counters on the player shield: the boss is not damaged, the combo is untouched and the robot recoils and hops', () => {
    const encounter = new FinalBossEncounter()
    play(encounter, [cmd('b', 'player-beam', 0)], 0.6, fps(120))
    const before = encounter.combatState()
    encounter.enqueue(cmd('c1', 'boss-counter', encounter.simTime))
    let peak = { counter: 0, counterRing: -1, lift: 0, recoil: 0, ring: -1 }
    for (let index = 0; index < 90; index += 1) {
      const { pose } = encounter.advance(STEP, LAYOUT)
      peak = { counter: Math.max(peak.counter, pose.counter), counterRing: Math.max(peak.counterRing, pose.counterRing), lift: Math.max(peak.lift, pose.lift), recoil: Math.max(peak.recoil, pose.recoil), ring: peak.ring }
    }
    expect(peak.counter).toBeGreaterThan(0.9); expect(peak.counterRing).toBeGreaterThanOrEqual(0); expect(peak.lift).toBeGreaterThan(20); expect(peak.recoil).toBeGreaterThan(0.5)
    const after = encounter.combatState()
    expect(after.bossHp).toBe(before.bossHp); expect(after.combo).toBe(before.combo); expect(after.phase).toBe('ready')
    expect(encounter.snapshot(LAYOUT).lastImpactId).toBe('c1')
  })

  it('deals 16 for a critical and refuses a finisher until the armor is critical', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('f-early', 'finisher', 0))
    settle(encounter, 1)
    expect(encounter.combatState()).toMatchObject({ bossHp: 100, phase: 'ready', combo: 0 })
    encounter.enqueue(cmd('c1', 'critical', encounter.simTime))
    settle(encounter, 1)
    expect(encounter.combatState()).toMatchObject({ bossHp: 84, combo: 1 })
  })

  it('moves through the armor stages at 66 and 25 HP and shows them in the pose', () => {
    const encounter = new FinalBossEncounter()
    const stages: Array<[number, string, number]> = []
    for (let shot = 1; shot <= 5; shot += 1) {
      encounter.enqueue(cmd(`c${shot}`, 'critical', encounter.simTime))
      const snapshot = settle(encounter, 1)
      stages.push([snapshot.bossHp, snapshot.armorStage, snapshot.pose.armor])
    }
    expect(stages).toEqual([[84, 'full', 0], [68, 'full', 0], [52, 'exposed', 1], [36, 'exposed', 1], [20, 'critical', 2]])
  })

  it('collapses on a finisher: HP to zero once, defeat held, attacks disabled until reset', () => {
    const encounter = new FinalBossEncounter()
    for (let shot = 1; shot <= 5; shot += 1) { encounter.enqueue(cmd(`c${shot}`, 'critical', encounter.simTime)); settle(encounter, 1) }
    encounter.enqueue(cmd('fin', 'finisher', encounter.simTime))
    settle(encounter, 0.3)
    expect(encounter.diagnostics.particles).toBeGreaterThan(20); expect(encounter.diagnostics.particles).toBeLessThanOrEqual(FINAL_BOSS_CAPS.particles)
    const hold = settle(encounter, 0.6)
    expect(hold).toMatchObject({ phase: 'defeated', bossHp: 0, armorStage: 'critical', activeAttack: null })
    expect(hold.pose.defeat).toBeCloseTo(1, 2)
    const combo = hold.combo
    for (const [index, kind] of (['player-beam', 'player-projectile', 'critical', 'boss-counter', 'finisher'] as const).entries()) encounter.enqueue(cmd(`late${index}`, kind, encounter.simTime))
    const still = settle(encounter, 1.5)
    expect(still).toMatchObject({ phase: 'defeated', bossHp: 0, combo })
    expect(encounter.diagnostics.projectiles).toBe(0)
  })

  it('breaks the combo on a simulated two-second recovery timeout, not on frames', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('b1', 'player-beam', 0))
    settle(encounter, 0.7)
    expect(encounter.combatState().combo).toBe(1)
    settle(encounter, 1.2)
    expect(encounter.combatState().combo).toBe(1)
    settle(encounter, 0.5)
    expect(encounter.combatState().combo).toBe(0)
    // A second hit inside the window extends the combo.
    encounter.enqueue(cmd('b2', 'player-beam', encounter.simTime)); settle(encounter, 0.7)
    encounter.enqueue(cmd('b3', 'player-beam', encounter.simTime)); settle(encounter, 0.7)
    expect(encounter.combatState().combo).toBe(2)
  })
})

describe('FINAL BOSS encounter: frame-rate equivalence and determinism', () => {
  const total = 14.004
  const reference = () => play(new FinalBossEncounter(), cycle(), total, fps(120))

  it('reaches the same HP, combo, stage and positions at 30, 60 and 120 FPS and with irregular deltas', () => {
    const base = reference()
    let state = 7
    const irregular = () => { state = (state * 1103515245 + 12345) >>> 0; return 0.002 + (state / 4294967296) * 0.05 }
    for (const frame of [fps(30), fps(60), fps(120), irregular]) {
      const encounter = new FinalBossEncounter()
      const snapshot = play(encounter, cycle(), total, frame)
      expect(snapshot.bossHp).toBe(base.bossHp); expect(snapshot.combo).toBe(base.combo); expect(snapshot.armorStage).toBe(base.armorStage)
      expect(snapshot.phase).toBe(base.phase); expect(snapshot.epoch).toBe(base.epoch); expect(snapshot.lastImpactId).toBe(base.lastImpactId)
      expect(snapshot.simTime).toBeCloseTo(base.simTime, 9)
      expect(snapshot.sockets.nozzle.x).toBeCloseTo(base.sockets.nozzle.x, 6); expect(snapshot.sockets.nozzle.y).toBeCloseTo(base.sockets.nozzle.y, 6)
      for (const key of ['bob', 'lift', 'playerTravel', 'bossOffsetX', 'bossOffsetY', 'recoil', 'charge', 'beam', 'plateKick', 'plateAngle', 'bossGlow', 'defeat'] as const) expect(snapshot.pose[key]).toBeCloseTo(base.pose[key] as number, 6)
    }
  })

  it('agrees at every checkpoint of the cycle, not only at the end', () => {
    const checkpoints = [0.9, 2.2, 3.9, 5.5, 8.5, 11.5, 12.5]
    const history = (frame: (index: number) => number) => {
      const encounter = new FinalBossEncounter()
      const driver = new FinalBossPreviewDriver('cycle')
      driver.volley = 0.5
      let elapsed = 0
      let index = 0
      return checkpoints.map(checkpoint => {
        let snapshot = encounter.snapshot(LAYOUT)
        while (elapsed < checkpoint + 0.002 - 1e-9) {
          const delta = Math.min(frame(index++), checkpoint + 0.002 - elapsed)
          snapshot = encounter.advance(delta, LAYOUT, driver.commandsUntil(encounter.simTime + delta + 0.05))
          elapsed += delta
        }
        return [snapshot.bossHp, snapshot.combo, snapshot.armorStage, snapshot.phase, snapshot.lastImpactId]
      })
    }
    expect(history(fps(30))).toEqual(history(fps(120)))
    expect(history(fps(60))).toEqual(history(fps(120)))
  })

  it('produces identical snapshots for identical seeds and commands, and different projectile timing for another seed', () => {
    const a = play(new FinalBossEncounter({ seed: 3 }), cycle(), 6, fps(60))
    const b = play(new FinalBossEncounter({ seed: 3 }), cycle(), 6, fps(60))
    expect(a.pose.particles).toEqual(b.pose.particles); expect(a.bossHp).toBe(b.bossHp)
    const first = new FinalBossEncounter({ seed: 3 }), second = new FinalBossEncounter({ seed: 4 })
    for (const encounter of [first, second]) encounter.enqueue(cmd('v', 'player-projectile', 0, 1))
    const arrival = (encounter: FinalBossEncounter) => { for (let index = 0; index < 150; index += 1) if (encounter.advance(STEP, LAYOUT).combo >= 3) return encounter.simTime; return -1 }
    expect(arrival(first)).not.toBe(arrival(second))
  })

  it('runs the whole cycle from full armor to a reset with the expected stages, and repeats it exactly in the next loop', () => {
    const encounter = new FinalBossEncounter()
    const driver = new FinalBossPreviewDriver('cycle')
    driver.volley = 0.5
    const stages = new Set<string>()
    let defeatedSeen = false
    let finalHp = -1
    for (let index = 0; index < 28 * 120; index += 1) {
      const snapshot = encounter.advance(STEP, LAYOUT, driver.commandsUntil(encounter.simTime + STEP + 0.05))
      stages.add(snapshot.armorStage)
      if (snapshot.phase === 'defeated') defeatedSeen = true
      if (index === 14 * 120 - 1) finalHp = snapshot.bossHp
    }
    expect([...stages].sort()).toEqual(['critical', 'exposed', 'full'])
    expect(defeatedSeen).toBe(true)
    expect(finalHp).toBe(100)
    expect(encounter.currentEpoch).toBe(2)
  })
})

describe('FINAL BOSS encounter: priority, pending intents and the command queue', () => {
  it('runs simultaneous intents in a deterministic priority order whatever order they arrive in', () => {
    const commands = [cmd('a', 'boss-counter', 0.5), cmd('b', 'player-projectile', 0.5), cmd('c', 'player-beam', 0.5), cmd('d', 'critical', 0.5), cmd('e', 'charge', 0.5)]
    const run = (order: number[]) => {
      const encounter = new FinalBossEncounter()
      for (const index of order) encounter.enqueue(commands[index]!)
      const seen: string[] = []
      for (let index = 0; index < 3 * 120; index += 1) { const s = encounter.advance(STEP, LAYOUT); if (s.lastImpactId && seen[seen.length - 1] !== s.lastImpactId) seen.push(s.lastImpactId) }
      return { seen, state: encounter.combatState() }
    }
    const forward = run([0, 1, 2, 3, 4]), backward = run([4, 3, 2, 1, 0]), shuffled = run([2, 4, 0, 3, 1])
    expect(forward.seen[0]).toBe('d')
    expect(backward).toEqual(forward); expect(shuffled).toEqual(forward)
    // Only one pending intent survives, and the 250 ms expiry removes it before the critical (590 ms long) is over.
    expect(forward.state.bossHp).toBe(84)
  })

  it('keeps one pending major intent: the next attack waits for the first and starts straight after it', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('b1', 'player-beam', 0))
    encounter.enqueue(cmd('b2', 'player-beam', 0.3))
    settle(encounter, 1.2)
    expect(encounter.combatState()).toMatchObject({ bossHp: 84, combo: 2 })
  })

  it('expires a stale intent after 250 ms when the encounter is still busy', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('c1', 'critical', 0))
    encounter.enqueue(cmd('b1', 'player-beam', 0.1))
    settle(encounter, 1.5)
    // The beam was due at 0.1 s and the critical runs until 0.59 s: it expired at 0.35 s and never played.
    expect(encounter.combatState()).toMatchObject({ bossHp: 84, combo: 1 })
  })

  it('keeps only the best of several blocked intents', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('b0', 'player-beam', 0))
    for (const [id, kind] of [['x1', 'boss-counter'], ['x2', 'player-projectile'], ['x3', 'critical']] as const) encounter.enqueue(cmd(id, kind, 0.25))
    settle(encounter, 2)
    // Beam 8, then only the critical (16) from the pending set; the counter and the volley were dropped.
    expect(encounter.combatState()).toMatchObject({ bossHp: 76, combo: 2 })
  })

  it('runs a command whose time is in the past at once and holds a future one', () => {
    const encounter = new FinalBossEncounter()
    settle(encounter, 1)
    encounter.enqueue(cmd('late', 'player-beam', 0.2))
    encounter.enqueue(cmd('future', 'critical', 3))
    settle(encounter, 0.6)
    expect(encounter.combatState()).toMatchObject({ bossHp: 92, queued: 1 })
    settle(encounter, 2.8)
    expect(encounter.combatState()).toMatchObject({ bossHp: 76, queued: 0 })
  })

  it('rejects malformed and out-of-generation commands, and ignores repeats forever', () => {
    const encounter = new FinalBossEncounter()
    expect(encounter.enqueue({ id: '', kind: 'player-beam', atSec: 0 })).toBe('invalid')
    expect(encounter.enqueue({ id: 'n', kind: 'nonsense' as never, atSec: 0 })).toBe('invalid')
    expect(encounter.enqueue({ id: 'n', kind: 'player-beam', atSec: Number.NaN })).toBe('invalid')
    expect(encounter.enqueue({ id: 'g0', kind: 'player-beam', atSec: 9, generation: 0 })).toBe('queued')
    encounter.enqueue(cmd('r', 'reset', 0))
    settle(encounter, 0.3)
    expect(encounter.currentEpoch).toBe(1)
    expect(encounter.enqueue({ id: 'g-old', kind: 'player-beam', atSec: 0, generation: 0 })).toBe('stale-generation')
    expect(encounter.enqueue({ id: 'g-new', kind: 'player-beam', atSec: 9, generation: 1 })).toBe('queued')
    expect(encounter.enqueue(cmd('r', 'reset', 0))).toBe('duplicate')
    settle(encounter, 1)
    expect(encounter.currentEpoch).toBe(1)
  })

  it('bounds the command queue at eight and lets a higher priority replace the lowest', () => {
    const encounter = new FinalBossEncounter()
    for (let index = 0; index < 8; index += 1) expect(encounter.enqueue(cmd(`q${index}`, 'charge', 50 + index))).toBe('queued')
    expect(encounter.diagnostics.queued).toBe(FINAL_BOSS_CAPS.queue)
    expect(encounter.enqueue(cmd('low', 'charge', 60))).toBe('dropped')
    expect(encounter.enqueue(cmd('high', 'critical', 60))).toBe('queued')
    expect(encounter.diagnostics.queued).toBe(FINAL_BOSS_CAPS.queue)
    expect(encounter.diagnostics.droppedCommands).toBe(2)
  })
})

describe('FINAL BOSS encounter: sockets, bounds and resources', () => {
  it('tracks moved and scaled characters: the nozzle and the aim follow the layout', () => {
    const small = new FinalBossEncounter(), big = new FinalBossEncounter()
    const a = small.snapshot({ playerScale: 0.75, bossScale: 1, motion: 1 }), b = big.snapshot({ playerScale: 1.25, bossScale: 1, motion: 1 })
    expect(b.sockets.nozzle.x).toBeGreaterThan(a.sockets.nozzle.x); expect(b.sockets.nozzle.y).toBeLessThan(a.sockets.nozzle.y)
    expect(b.pose.nozzleX).toBe(b.sockets.nozzle.x)
    // A diamond launched from the enlarged robot leaves from the enlarged nozzle.
    const encounter = new FinalBossEncounter()
    const grown: FinalBossLayout = { playerScale: 1.25, bossScale: 1.2, motion: 0 }
    encounter.enqueue(cmd('v', 'player-projectile', 0, 0))
    let started = false
    for (let index = 0; index < 120 && !started; index += 1) {
      const snapshot = encounter.advance(STEP, grown)
      const progress = snapshot.pose.projectiles.find(value => value >= 0)
      if (progress !== undefined && progress < 0.1) {
        started = true
        expect(snapshot.sockets.nozzle.x).toBeCloseTo(321 + 112 * 1.25, 6); expect(snapshot.sockets.nozzle.y).toBeCloseTo(680 - 62 * 1.25, 6)
      }
    }
    expect(started).toBe(true)
    settle(encounter, 1, grown)
    expect(encounter.combatState().bossHp).toBe(96)
  })

  it('lands a diamond even when the simulation steps coarsely, because the swept segment is tested', () => {
    const encounter = new FinalBossEncounter({ stepSec: 0.1 })
    encounter.enqueue(cmd('v', 'player-projectile', 0, 1))
    for (let index = 0; index < 20; index += 1) encounter.advance(0.1, LAYOUT)
    expect(encounter.combatState()).toMatchObject({ bossHp: 88, combo: 3 })
  })

  it('never exceeds its pools under a stream of attacks and keeps every value finite and on the artboard', () => {
    const encounter = new FinalBossEncounter()
    const kinds = ['player-beam', 'player-projectile', 'critical', 'boss-counter', 'charge', 'finisher', 'reset'] as const
    let peak = { projectiles: 0, particles: 0, rings: 0, queued: 0 }
    for (let index = 0; index < 4000; index += 1) {
      if (index % 7 === 0) encounter.enqueue(cmd(`s${index}`, kinds[(index / 7 | 0) % kinds.length]!, encounter.simTime, ((index * 37) % 100) / 100))
      const snapshot = encounter.advance(index % 3 === 0 ? 1 / 30 : STEP, { playerScale: 0.75 + (index % 5) * 0.125, bossScale: 0.75 + (index % 4) * 0.15, motion: (index % 3) / 2 })
      const diagnostics = encounter.diagnostics
      peak = { projectiles: Math.max(peak.projectiles, diagnostics.projectiles), particles: Math.max(peak.particles, diagnostics.particles), rings: Math.max(peak.rings, diagnostics.rings), queued: Math.max(peak.queued, diagnostics.queued) }
      for (const [key, value] of Object.entries(snapshot.pose)) {
        if (typeof value === 'number') expect(Number.isFinite(value), key).toBe(true)
      }
      expect(snapshot.bossHp).toBeGreaterThanOrEqual(0); expect(snapshot.bossHp).toBeLessThanOrEqual(100)
      expect(snapshot.pose.projectiles.every(value => value === -1 || (value >= 0 && value <= 1))).toBe(true)
      const packed = snapshot.pose.particles
      for (let slot = 0; slot < 48; slot += 1) {
        if (packed[slot * 4 + 3]! <= 0) continue
        expect(packed[slot * 4]!).toBeGreaterThanOrEqual(0); expect(packed[slot * 4]!).toBeLessThanOrEqual(1600)
        expect(packed[slot * 4 + 1]!).toBeGreaterThanOrEqual(0); expect(packed[slot * 4 + 1]!).toBeLessThanOrEqual(900)
      }
    }
    expect(peak.projectiles).toBeLessThanOrEqual(FINAL_BOSS_CAPS.projectiles); expect(peak.particles).toBeLessThanOrEqual(FINAL_BOSS_CAPS.particles)
    expect(peak.rings).toBeLessThanOrEqual(FINAL_BOSS_CAPS.rings); expect(peak.queued).toBeLessThanOrEqual(FINAL_BOSS_CAPS.queue)
    expect(peak.particles).toBeGreaterThan(0)
  })

  it('does not replay missed attacks after a stall: it clears the transients and holds the clock', () => {
    const encounter = new FinalBossEncounter()
    play(encounter, [cmd('b0', 'player-beam', 0)], 0.7, fps(120))
    encounter.enqueue(cmd('b1', 'player-beam', encounter.simTime)); encounter.enqueue(cmd('b2', 'critical', encounter.simTime + 0.5))
    settle(encounter, 0.15)
    const frozen = encounter.simTime
    const { bossHp: hp, combo } = encounter.combatState()
    expect(encounter.diagnostics.queued).toBeGreaterThan(0)
    const snapshot = encounter.advance(30, LAYOUT)
    expect(encounter.simTime).toBe(frozen)
    expect(snapshot.phase).toBe('ready'); expect(snapshot.bossHp).toBe(hp); expect(snapshot.combo).toBe(combo)
    expect(encounter.diagnostics).toMatchObject({ stalls: 1, queued: 0, projectiles: 0, particles: 0, rings: 0 })
    settle(encounter, 1)
    expect(encounter.combatState().bossHp).toBe(hp)
  })
})

describe('FINAL BOSS encounter: reset', () => {
  const idleAfterReset = (encounter: FinalBossEncounter) => {
    const snapshot = settle(encounter, 0.2)
    return { state: encounter.combatState(), body: [snapshot.pose.bob, snapshot.pose.plateAngle, snapshot.pose.plateWobble, snapshot.pose.lift, snapshot.pose.recoil], pose: [snapshot.pose.beam, snapshot.pose.charge, snapshot.pose.ring, snapshot.pose.armor, snapshot.pose.defeat, snapshot.pose.plateKick, snapshot.pose.bossGlow] }
  }

  it('restores the exact initial state and pose after a full battle, including the random stream', () => {
    const fresh = new FinalBossEncounter()
    fresh.enqueue(cmd('start', 'reset', 0))
    const expected = idleAfterReset(fresh)
    const encounter = new FinalBossEncounter()
    play(encounter, cycle(), 12.5, fps(60))
    expect(encounter.combatState()).toMatchObject({ bossHp: 0, phase: 'defeated' })
    encounter.enqueue(cmd('now', 'reset', encounter.simTime))
    expect(idleAfterReset(encounter)).toEqual(expected)
    expect(encounter.combatState()).toMatchObject({ phase: 'ready', bossHp: 100, combo: 0, armorStage: 'full', liveProjectiles: 0, liveParticles: 0, liveRings: 0, queued: 0, lastImpactId: '' })
  })

  it('clears effects and queued commands mid-attack, blocks attacks for a short settle, and can repeat', () => {
    const encounter = new FinalBossEncounter()
    encounter.enqueue(cmd('v', 'player-projectile', 0, 1))
    encounter.enqueue(cmd('later', 'critical', 2))
    settle(encounter, 0.2)
    expect(encounter.diagnostics.projectiles).toBeGreaterThan(0)
    let snapshot = encounter.snapshot(LAYOUT)
    for (let index = 0; index < 3; index += 1) { encounter.enqueue(cmd(`r${index}`, 'reset', encounter.simTime)); snapshot = encounter.advance(STEP, LAYOUT) }
    expect(snapshot.phase).toBe('resetting')
    expect(encounter.diagnostics).toMatchObject({ projectiles: 0, particles: 0, rings: 0, queued: 0 })
    expect(snapshot.pose.projectiles.every(value => value === -1)).toBe(true)
    expect(encounter.currentEpoch).toBe(3)
    // Resets that arrive together collapse into one: the first clears the queue they were waiting in.
    for (let index = 0; index < 3; index += 1) encounter.enqueue(cmd(`same${index}`, 'reset', encounter.simTime))
    encounter.advance(STEP, LAYOUT)
    expect(encounter.currentEpoch).toBe(4)
    settle(encounter, 0.5)
    expect(encounter.combatState()).toMatchObject({ phase: 'ready', bossHp: 100, combo: 0 })
  })
})
