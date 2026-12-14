import { finalBossClamp, type FinalBossPose } from './FinalBossDomain'

/**
 * FINAL BOSS combat rules (Phase 2): attack descriptors, weapon sockets, projectile trajectories, swept collision, damage and the capped pools.
 * Everything here is pure and deterministic: there is no clock, no audio and no `Math.random()`. Distances are art units (the 1600 x 900 grid);
 * every duration is simulated seconds. All numbers are tuning starting points taken from the Phase 2 plan.
 */

export type FinalBossAttackKind = 'beam' | 'projectile' | 'counter' | 'critical' | 'finisher'
export type FinalBossCommandKind = 'charge' | 'player-beam' | 'player-projectile' | 'boss-counter' | 'critical' | 'finisher' | 'reset'
export type FinalBossArmorStage = 'full' | 'exposed' | 'critical'

/** Hard caps. Slots are reused; nothing is allocated per frame. `labels` is the most impact words drawn at once (4 slots; the presentation uses three); `impacts` bounds the undrained impact events. */
export const FINAL_BOSS_CAPS = Object.freeze({ projectiles: 12, particles: 48, rings: 4, labels: 4, impacts: 16, queue: 8, beams: 1, seenIds: 64 })
/**
 * The renderer draws up to six diamonds at once, one per fixed lane (a lane is a sideways bow of the route). The simulation may hold twelve live
 * diamonds; a lane that is occupied by two shows the newer one. A volley leaves in this slot order: centre, then the two outer lanes.
 */
export const FINAL_BOSS_LANES = Object.freeze([-1, 0, 1, -0.5, 0.5, 1.5])
export const FINAL_BOSS_VOLLEY_SLOTS = Object.freeze([1, 0, 2, 4, 3, 5])
export const FINAL_BOSS_MAX_VOLLEY = 3

export const FINAL_BOSS_STEP_SEC = 1 / 120
/** A single advance longer than this is a stall: transient combat is cleared instead of replaying the missed attacks. */
export const FINAL_BOSS_MAX_CATCH_UP_SEC = 0.25
export const FINAL_BOSS_INTENT_EXPIRY_SEC = 0.25
export const FINAL_BOSS_COMBO_TIMEOUT_SEC = 2
export const FINAL_BOSS_RESET_SETTLE_SEC = 0.15
export const FINAL_BOSS_RING_SEC = 0.5

/** Characters and sockets. The shader is generated from these same anchors, so a socket here is exactly where the picture is drawn. */
export const FINAL_BOSS_ANCHORS = Object.freeze({
  player: Object.freeze({ x: 321, y: 680 }),
  boss: Object.freeze({ x: 1167, y: 440 }),
  /** The cannon tip in the robot's local space, the shield point and the counter beam's origin relative to the boss core. */
  nozzleLocal: Object.freeze({ x: 112, y: -62 }),
  shieldLocal: Object.freeze({ x: 124, y: -70 }),
  counterOrigin: Object.freeze({ x: -30, y: 8 }),
  beamEndOffset: Object.freeze({ x: -4, y: 0 }),
})
export const FINAL_BOSS_BOSS_HIT_RADIUS = 60
export const FINAL_BOSS_ARTBOARD_ART_UNITS = Object.freeze({ width: 1600, height: 900 })

export const FINAL_BOSS_MAX_HP = 100
/** Armor stages: full above 66 HP, exposed from 26 to 66, critical at 25 or below. A finisher is authorized only in the critical stage. */
export const FINAL_BOSS_ARMOR_THRESHOLDS = Object.freeze({ exposed: 66, critical: 25 })

export interface FinalBossAttackSpec {
  /** Seconds of charge before the strike, strike (impact) window and recovery. */
  readonly anticipationSec: number
  readonly impactSec: number
  readonly recoverySec: number
  /** HP removed once at the strike. Projectiles use `damagePerProjectile` instead. */
  readonly damage: number
  /** Beam thickness multiplier and the visual weight of the strike (shake, plate kick). */
  readonly beamAmount: number
  readonly flash: number
  readonly recoil: number
}

export const FINAL_BOSS_ATTACKS: Readonly<Record<FinalBossAttackKind, FinalBossAttackSpec>> = Object.freeze({
  beam: Object.freeze({ anticipationSec: 0.12, impactSec: 0.1, recoverySec: 0.25, damage: 8, beamAmount: 1, flash: 1, recoil: 1 }),
  projectile: Object.freeze({ anticipationSec: 0.06, impactSec: 0.08, recoverySec: 0.2, damage: 0, beamAmount: 0, flash: 0.45, recoil: 0.4 }),
  counter: Object.freeze({ anticipationSec: 0.16, impactSec: 0.1, recoverySec: 0.2, damage: 0, beamAmount: 1, flash: 0.7, recoil: 0.9 }),
  critical: Object.freeze({ anticipationSec: 0.1, impactSec: 0.14, recoverySec: 0.35, damage: 16, beamAmount: 1.6, flash: 1.5, recoil: 1.3 }),
  finisher: Object.freeze({ anticipationSec: 0.15, impactSec: 0.2, recoverySec: 0, damage: FINAL_BOSS_MAX_HP, beamAmount: 1.6, flash: 1.6, recoil: 1.2 }),
})

export const FINAL_BOSS_PROJECTILE = Object.freeze({
  damage: 4,
  maxVolleyDamage: 12,
  minTravelSec: 0.16,
  maxTravelSec: 0.3,
  /** Seconds between two diamonds of one volley leaving the nozzle. */
  staggerSec: 0.06,
  laneOffset: 34,
})

/** reset > finisher > critical > beam > projectile > counter > cosmetic accent. A bigger number wins. */
export const FINAL_BOSS_COMMAND_PRIORITY: Readonly<Record<FinalBossCommandKind, number>> = Object.freeze({
  reset: 6, finisher: 5, critical: 4, 'player-beam': 3, 'player-projectile': 2, 'boss-counter': 1, charge: 0,
})
export const FINAL_BOSS_COMMAND_ATTACK: Readonly<Partial<Record<FinalBossCommandKind, FinalBossAttackKind>>> = Object.freeze({
  'player-beam': 'beam', 'player-projectile': 'projectile', 'boss-counter': 'counter', critical: 'critical', finisher: 'finisher',
})

export interface FinalBossLayout {
  readonly playerScale: number
  readonly bossScale: number
  /** 0..1 scale of every bodily movement; sockets follow the body, so this is part of the layout. */
  readonly motion: number
}
/** A confirmed impact for the 2D presentation (Phase 5): where and what struck, once per attack or diamond. Never a damage input. */
export type FinalBossImpactKind = 'hit' | 'shield' | 'critical' | 'ko'
export interface FinalBossImpactEvent {
  /** Strictly increasing within an encounter and across its resets. */
  readonly seq: number
  readonly id: string
  readonly kind: FinalBossImpactKind
  /** Art units (the 1600 x 900 grid). */
  readonly x: number
  readonly y: number
  /** Combo and HP after the strike, as the encounter holds them. */
  readonly combo: number
  readonly hp: number
  readonly simTime: number
}
/** Decides how much light a strike may throw (the rolling flash budget). It sees simulation time only, so it is as deterministic as the encounter. */
export interface FinalBossFlashGate { request(simTime: number, weight: number): number }

export const FINAL_BOSS_DEFAULT_LAYOUT: FinalBossLayout = Object.freeze({ playerScale: 1, bossScale: 1, motion: 1 })

export interface FinalBossPoint { x: number; y: number }
export interface FinalBossSockets { nozzle: FinalBossPoint; bossCore: FinalBossPoint; beamEnd: FinalBossPoint; counterOrigin: FinalBossPoint; shield: FinalBossPoint }
export const createFinalBossSockets = (): FinalBossSockets => ({
  nozzle: { x: 0, y: 0 }, bossCore: { x: 0, y: 0 }, beamEnd: { x: 0, y: 0 }, counterOrigin: { x: 0, y: 0 }, shield: { x: 0, y: 0 },
})

/**
 * Writes the sockets for the given characters. `body` carries the already Motion-scaled hop, bob and recoil, so the nozzle sits on the cannon the
 * renderer draws. The cannon is scaled with the robot; the hop is part of the scaled offset for the nozzle and the shield alike.
 */
export function finalBossSockets(layout: FinalBossLayout, body: Pick<FinalBossPose, 'lift' | 'bob' | 'recoil'> & Partial<Pick<FinalBossPose, 'playerTravel' | 'bossOffsetX' | 'bossOffsetY'>>, out: FinalBossSockets): FinalBossSockets {
  const { player, boss, nozzleLocal, shieldLocal, counterOrigin, beamEndOffset } = FINAL_BOSS_ANCHORS
  const s = layout.playerScale
  const playerX = player.x + (body.playerTravel ?? 0) * s
  const bossX = boss.x + (body.bossOffsetX ?? 0) * layout.bossScale
  const bossY = boss.y + (body.bossOffsetY ?? 0) * layout.bossScale
  out.nozzle.x = playerX + (nozzleLocal.x - body.recoil * 8) * s
  out.nozzle.y = player.y - body.lift * s + (nozzleLocal.y - body.bob * 0.6) * s
  out.shield.x = playerX + shieldLocal.x * s
  out.shield.y = player.y + (shieldLocal.y - body.lift) * s
  out.bossCore.x = bossX
  out.bossCore.y = bossY
  out.beamEnd.x = bossX + beamEndOffset.x
  out.beamEnd.y = bossY + beamEndOffset.y
  out.counterOrigin.x = bossX + counterOrigin.x
  out.counterOrigin.y = bossY + counterOrigin.y
  return out
}

/** The same ease the renderer uses for a diamond's travel. */
export const finalBossEase = (progress: number): number => progress * progress * (3 - 2 * progress)

/**
 * Where a diamond is at `progress` (0..1) on its way from `from` to `to`: a smooth-stepped straight route bowed sideways by its lane. A lane is
 * -1..1.5; the bow is zero at both ends so the diamond always leaves the nozzle and arrives at the core.
 */
export function finalBossProjectilePosition(fromX: number, fromY: number, toX: number, toY: number, lane: number, progress: number, out: FinalBossPoint): FinalBossPoint {
  const dx = toX - fromX, dy = toY - fromY
  const length = Math.hypot(dx, dy) || 1
  const e = finalBossEase(finalBossClamp(progress, 0, 1))
  const bow = lane * Math.sin(finalBossClamp(progress, 0, 1) * Math.PI) * FINAL_BOSS_PROJECTILE.laneOffset
  out.x = fromX + dx * e + (-dy / length) * bow
  out.y = fromY + dy * e + (dx / length) * bow
  return out
}

/** True when the segment a-b touches the circle. Testing the whole segment, not only its end, is what keeps a long step from tunneling. */
export function finalBossSegmentHitsCircle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, radius: number): boolean {
  const dx = bx - ax, dy = by - ay
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq > 1e-9 ? finalBossClamp(((cx - ax) * dx + (cy - ay) * dy) / lengthSq, 0, 1) : 0
  const px = ax + dx * t - cx, py = ay + dy * t - cy
  return px * px + py * py <= radius * radius
}

export function finalBossArmorStage(hp: number): FinalBossArmorStage {
  if (hp > FINAL_BOSS_ARMOR_THRESHOLDS.exposed) return 'full'
  if (hp > FINAL_BOSS_ARMOR_THRESHOLDS.critical) return 'exposed'
  return 'critical'
}
export const FINAL_BOSS_ARMOR_INDEX: Readonly<Record<FinalBossArmorStage, 0 | 1 | 2>> = Object.freeze({ full: 0, exposed: 1, critical: 2 })

/** Diamonds in one volley for a command strength: one at zero, three at full. */
export const finalBossVolleyCount = (strength: number): number => finalBossClamp(Math.round(1 + finalBossClamp(strength, 0, 1) * (FINAL_BOSS_MAX_VOLLEY - 1)), 1, FINAL_BOSS_MAX_VOLLEY)

/** Small deterministic generator (mulberry32). Its state is a single integer, so a reset can restore it exactly. */
export class FinalBossRandom {
  private value: number
  constructor(private readonly seed: number) { this.value = seed >>> 0 }
  next(): number {
    this.value = (this.value + 0x6d2b79f5) >>> 0
    let t = this.value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(min: number, max: number): number { return min + (max - min) * this.next() }
  restart(): void { this.value = this.seed >>> 0 }
  get state(): number { return this.value }
}

export interface FinalBossProjectile {
  active: boolean
  /** Identity used for the once-only damage rule: `<attack id>:<lane>`. */
  id: string
  slot: number
  lane: number
  progress: number
  travelSec: number
  launchAt: number
  fromX: number
  fromY: number
  x: number
  y: number
  /** The diamond landed: its damage is applied and it is retired, so it can never hit again. */
  resolved: boolean
}
export interface FinalBossParticle { active: boolean; x: number; y: number; vx: number; vy: number; age: number; ttl: number; angle: number }
export interface FinalBossRing { active: boolean; onPlayer: boolean; age: number; strength: number }

export const createFinalBossProjectilePool = (): FinalBossProjectile[] => Array.from({ length: FINAL_BOSS_CAPS.projectiles }, () => ({
  active: false, id: '', slot: 0, lane: 0, progress: 0, travelSec: 0, launchAt: 0, fromX: 0, fromY: 0, x: 0, y: 0, resolved: false,
}))
export const createFinalBossParticlePool = (): FinalBossParticle[] => Array.from({ length: FINAL_BOSS_CAPS.particles }, () => ({
  active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, ttl: 1, angle: 0,
}))
export const createFinalBossRingPool = (): FinalBossRing[] => Array.from({ length: FINAL_BOSS_CAPS.rings }, () => ({ active: false, onPlayer: false, age: 0, strength: 0 }))

/** A free slot, or the slot closest to its end of life when the pool is full: the oldest cosmetic is the one dropped. */
export function acquireParticle(pool: FinalBossParticle[]): FinalBossParticle {
  let victim = pool[0]!
  let victimRemaining = Infinity
  for (const slot of pool) {
    if (!slot.active) return slot
    const remaining = slot.ttl - slot.age
    if (remaining < victimRemaining) { victim = slot; victimRemaining = remaining }
  }
  return victim
}
export function acquireRing(pool: FinalBossRing[]): FinalBossRing {
  let victim = pool[0]!
  let victimAge = -1
  for (const slot of pool) {
    if (!slot.active) return slot
    if (slot.age > victimAge) { victim = slot; victimAge = slot.age }
  }
  return victim
}

export const FINAL_BOSS_PARTICLE = Object.freeze({
  /** Burst sizes per strike; the finisher fills most of the pool. */
  perStrike: Object.freeze({ beam: 8, projectile: 4, critical: 14, counter: 6, finisher: 40 }),
  speedMin: 120, speedMax: 420, drag: 2.2, ttlMin: 0.35, ttlMax: 0.7,
})

/** Advances one particle by `dt`: bounded ballistic motion that dies at the artboard edge instead of drawing outside it. */
export function stepFinalBossParticle(particle: FinalBossParticle, dt: number): void {
  if (!particle.active) return
  particle.age += dt
  const damping = Math.exp(-FINAL_BOSS_PARTICLE.drag * dt)
  particle.vx *= damping
  particle.vy *= damping
  particle.x += particle.vx * dt
  particle.y += particle.vy * dt
  if (particle.age >= particle.ttl || particle.x < 0 || particle.y < 0 || particle.x > FINAL_BOSS_ARTBOARD_ART_UNITS.width || particle.y > FINAL_BOSS_ARTBOARD_ART_UNITS.height) particle.active = false
}
