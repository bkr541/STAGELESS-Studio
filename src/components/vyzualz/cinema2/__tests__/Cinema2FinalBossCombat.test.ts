import { describe, expect, it } from 'vitest'
import {
  FINAL_BOSS_ANCHORS,
  FINAL_BOSS_ARMOR_INDEX,
  FINAL_BOSS_ATTACKS,
  FINAL_BOSS_BOSS_HIT_RADIUS,
  FINAL_BOSS_CAPS,
  FINAL_BOSS_COMMAND_PRIORITY,
  FINAL_BOSS_LANES,
  FINAL_BOSS_PROJECTILE,
  FINAL_BOSS_VOLLEY_SLOTS,
  FinalBossRandom,
  acquireParticle,
  acquireRing,
  createFinalBossParticlePool,
  createFinalBossRingPool,
  createFinalBossSockets,
  finalBossArmorStage,
  finalBossEase,
  finalBossProjectilePosition,
  finalBossSegmentHitsCircle,
  finalBossSockets,
  finalBossVolleyCount,
  stepFinalBossParticle,
} from '../modules/finalBoss/FinalBossCombat'
import { FINAL_BOSS_FRAGMENT_SOURCE } from '../modules/finalBoss/FinalBossRenderer'

const BODY = { lift: 0, bob: 0, recoil: 0 }
const layout = (patch: Partial<{ playerScale: number; bossScale: number; motion: number }> = {}) => ({ playerScale: 1, bossScale: 1, motion: 1, ...patch })

describe('FINAL BOSS combat rules', () => {
  it('uses the planned timings, damage values and caps', () => {
    expect(FINAL_BOSS_ATTACKS.beam).toMatchObject({ anticipationSec: 0.12, impactSec: 0.1, recoverySec: 0.25, damage: 8 })
    expect(FINAL_BOSS_ATTACKS.counter).toMatchObject({ anticipationSec: 0.16, impactSec: 0.1, recoverySec: 0.2, damage: 0 })
    expect(FINAL_BOSS_ATTACKS.critical).toMatchObject({ anticipationSec: 0.1, impactSec: 0.14, recoverySec: 0.35, damage: 16 })
    expect(FINAL_BOSS_ATTACKS.finisher).toMatchObject({ anticipationSec: 0.15, impactSec: 0.2, damage: 100 })
    expect(FINAL_BOSS_PROJECTILE).toMatchObject({ damage: 4, maxVolleyDamage: 12, minTravelSec: 0.16, maxTravelSec: 0.3 })
    expect(FINAL_BOSS_CAPS).toMatchObject({ projectiles: 12, particles: 48, rings: 4, labels: 4, queue: 8, beams: 1 })
  })

  it('orders command priority reset > finisher > critical > beam > projectile > counter > cosmetic', () => {
    const order = ['reset', 'finisher', 'critical', 'player-beam', 'player-projectile', 'boss-counter', 'charge'] as const
    for (let index = 0; index < order.length - 1; index += 1) expect(FINAL_BOSS_COMMAND_PRIORITY[order[index]!]).toBeGreaterThan(FINAL_BOSS_COMMAND_PRIORITY[order[index + 1]!])
  })

  it('maps HP to the armor stage at the planned thresholds', () => {
    expect(finalBossArmorStage(100)).toBe('full'); expect(finalBossArmorStage(67)).toBe('full'); expect(finalBossArmorStage(66)).toBe('exposed')
    expect(finalBossArmorStage(26)).toBe('exposed'); expect(finalBossArmorStage(25)).toBe('critical'); expect(finalBossArmorStage(0)).toBe('critical')
    expect([0, 1, 2]).toEqual([FINAL_BOSS_ARMOR_INDEX.full, FINAL_BOSS_ARMOR_INDEX.exposed, FINAL_BOSS_ARMOR_INDEX.critical])
  })

  it('sizes a volley from one to three diamonds', () => {
    expect([0, 0.25, 0.5, 0.75, 1].map(finalBossVolleyCount)).toEqual([1, 2, 2, 3, 3])
    expect(finalBossVolleyCount(Number.NaN)).toBe(1); expect(finalBossVolleyCount(9)).toBe(3); expect(finalBossVolleyCount(-3)).toBe(1)
  })

  it('places the sockets from the characters: they follow scale, hop, bob and recoil', () => {
    const base = finalBossSockets(layout(), BODY, createFinalBossSockets())
    expect(base.nozzle).toEqual({ x: 433, y: 618 })
    expect(base.shield).toEqual({ x: 445, y: 610 })
    expect(base.bossCore).toEqual({ x: 1167, y: 440 })
    // Scaling the robot scales the nozzle's offset from its platform contact point.
    const big = finalBossSockets(layout({ playerScale: 1.25 }), BODY, createFinalBossSockets())
    expect(big.nozzle.x - FINAL_BOSS_ANCHORS.player.x).toBeCloseTo(112 * 1.25)
    expect(FINAL_BOSS_ANCHORS.player.y - big.nozzle.y).toBeCloseTo(62 * 1.25)
    // A hop lifts the nozzle and shield, recoil pulls the nozzle back, bob moves it by 0.6 of its amount.
    const hop = finalBossSockets(layout(), { lift: 40, bob: 0, recoil: 0 }, createFinalBossSockets())
    expect(hop.nozzle.y).toBeCloseTo(base.nozzle.y - 40); expect(hop.shield.y).toBeCloseTo(base.shield.y - 40)
    expect(finalBossSockets(layout(), { lift: 0, bob: 0, recoil: 1 }, createFinalBossSockets()).nozzle.x).toBeCloseTo(base.nozzle.x - 8)
    expect(finalBossSockets(layout(), { lift: 0, bob: 10, recoil: 0 }, createFinalBossSockets()).nozzle.y).toBeCloseTo(base.nozzle.y - 6)
  })

  it('draws the sockets at the anchors the shader is generated from', () => {
    expect(FINAL_BOSS_FRAGMENT_SOURCE).toContain(`vec2(${FINAL_BOSS_ANCHORS.player.x}.0, ${FINAL_BOSS_ANCHORS.player.y}.0)`)
    expect(FINAL_BOSS_FRAGMENT_SOURCE).toContain(`vec2(${FINAL_BOSS_ANCHORS.boss.x}.0, ${FINAL_BOSS_ANCHORS.boss.y}.0)`)
    expect(FINAL_BOSS_FRAGMENT_SOURCE).toContain('uniform vec2 u_nozzle;')
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toContain('playerSocket')
  })

  it('flies a diamond from the nozzle to the core with a lane bow that is zero at both ends', () => {
    const from = { x: 433, y: 618 }, to = { x: 1167, y: 440 }
    const out = { x: 0, y: 0 }
    for (const lane of [-1, 0, 1.5]) {
      expect(finalBossProjectilePosition(from.x, from.y, to.x, to.y, lane, 0, out)).toEqual({ x: from.x, y: from.y })
      const end = finalBossProjectilePosition(from.x, from.y, to.x, to.y, lane, 1, out)
      expect(end.x).toBeCloseTo(to.x, 6); expect(end.y).toBeCloseTo(to.y, 6)
    }
    // The centre lane stays on the straight route; the outer lanes bow away from it, in opposite directions.
    const mid = (lane: number) => ({ ...finalBossProjectilePosition(from.x, from.y, to.x, to.y, lane, 0.5, { x: 0, y: 0 }) })
    expect(mid(0).x).toBeCloseTo((from.x + to.x) / 2); expect(mid(0).y).toBeCloseTo((from.y + to.y) / 2)
    expect(mid(-1).y).not.toBeCloseTo(mid(1).y)
    expect(finalBossEase(0)).toBe(0); expect(finalBossEase(1)).toBe(1); expect(finalBossEase(0.5)).toBe(0.5)
    expect(FINAL_BOSS_LANES).toHaveLength(6); expect(new Set(FINAL_BOSS_VOLLEY_SLOTS).size).toBe(6)
  })

  it('tests the whole swept segment against the boss, so a long step cannot tunnel through it', () => {
    const [cx, cy, r] = [1167, 440, FINAL_BOSS_BOSS_HIT_RADIUS]
    // Both end points are far outside the circle, but the segment passes through its middle.
    expect(Math.hypot(900 - cx, 440 - cy)).toBeGreaterThan(r); expect(Math.hypot(1500 - cx, 440 - cy)).toBeGreaterThan(r)
    expect(finalBossSegmentHitsCircle(900, 440, 1500, 440, cx, cy, r)).toBe(true)
    expect(finalBossSegmentHitsCircle(900, 440 + r + 5, 1500, 440 + r + 5, cx, cy, r)).toBe(false)
    expect(finalBossSegmentHitsCircle(900, 440, 1000, 440, cx, cy, r)).toBe(false)
    expect(finalBossSegmentHitsCircle(cx, cy, cx, cy, cx, cy, r)).toBe(true)
  })

  it('generates the same random stream for a seed and restarts it exactly', () => {
    const a = new FinalBossRandom(7), b = new FinalBossRandom(7), c = new FinalBossRandom(8)
    const first = Array.from({ length: 8 }, () => a.next())
    expect(Array.from({ length: 8 }, () => b.next())).toEqual(first)
    expect(Array.from({ length: 8 }, () => c.next())).not.toEqual(first)
    expect(first.every(value => value >= 0 && value < 1)).toBe(true)
    a.restart()
    expect(Array.from({ length: 8 }, () => a.next())).toEqual(first)
    expect(a.range(5, 6)).toBeGreaterThanOrEqual(5)
  })

  it('reuses the oldest cosmetic when a pool is full instead of growing', () => {
    const particles = createFinalBossParticlePool()
    expect(particles).toHaveLength(FINAL_BOSS_CAPS.particles)
    particles.forEach((particle, index) => { particle.active = true; particle.age = 0; particle.ttl = 1 + index * 0.01 })
    particles[10]!.ttl = 0.2
    expect(acquireParticle(particles)).toBe(particles[10])
    particles[3]!.active = false
    expect(acquireParticle(particles)).toBe(particles[3])
    const rings = createFinalBossRingPool()
    expect(rings).toHaveLength(FINAL_BOSS_CAPS.rings)
    rings.forEach((ring, index) => { ring.active = true; ring.age = index * 0.1 })
    expect(acquireRing(rings)).toBe(rings[3])
  })

  it('moves a particle on a damped path and retires it at its end of life or the artboard edge', () => {
    const particle = { active: true, x: 800, y: 450, vx: 400, vy: 0, age: 0, ttl: 0.5, angle: 0 }
    stepFinalBossParticle(particle, 0.1)
    expect(particle.x).toBeGreaterThan(800); expect(particle.vx).toBeLessThan(400); expect(particle.active).toBe(true)
    for (let index = 0; index < 5; index += 1) stepFinalBossParticle(particle, 0.1)
    expect(particle.active).toBe(false)
    const edge = { active: true, x: 1595, y: 450, vx: 900, vy: 0, age: 0, ttl: 5, angle: 0 }
    stepFinalBossParticle(edge, 0.1)
    expect(edge.active).toBe(false)
  })
})
