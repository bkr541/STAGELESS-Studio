import { FINAL_BOSS_MAX_PARTICLES, FINAL_BOSS_MAX_PROJECTILES, finalBossClamp, type FinalBossPose } from './FinalBossDomain'
import { FINAL_BOSS_NEUTRAL_STANCE, type FinalBossStance } from './FinalBossPatterns'
import {
  FINAL_BOSS_ATTACKS,
  FINAL_BOSS_CAPS,
  FINAL_BOSS_COMBO_TIMEOUT_SEC,
  FINAL_BOSS_COMMAND_ATTACK,
  FINAL_BOSS_COMMAND_PRIORITY,
  FINAL_BOSS_BOSS_HIT_RADIUS,
  FINAL_BOSS_ARMOR_INDEX,
  FINAL_BOSS_INTENT_EXPIRY_SEC,
  FINAL_BOSS_MAX_CATCH_UP_SEC,
  FINAL_BOSS_MAX_HP,
  FINAL_BOSS_PARTICLE,
  FINAL_BOSS_PROJECTILE,
  FINAL_BOSS_LANES,
  FINAL_BOSS_VOLLEY_SLOTS,
  FINAL_BOSS_RESET_SETTLE_SEC,
  FINAL_BOSS_RING_SEC,
  FINAL_BOSS_STEP_SEC,
  FinalBossRandom,
  acquireParticle,
  acquireRing,
  createFinalBossParticlePool,
  createFinalBossProjectilePool,
  createFinalBossRingPool,
  createFinalBossSockets,
  finalBossArmorStage,
  finalBossProjectilePosition,
  finalBossSegmentHitsCircle,
  finalBossSockets,
  finalBossVolleyCount,
  stepFinalBossParticle,
  type FinalBossArmorStage,
  type FinalBossAttackKind,
  type FinalBossCommandKind,
  type FinalBossLayout,
  type FinalBossPoint,
  type FinalBossSockets,
  type FinalBossFlashGate,
  type FinalBossImpactEvent,
  type FinalBossImpactKind,
} from './FinalBossCombat'

/**
 * The FINAL BOSS encounter model (Phase 2). It owns every piece of combat state, consumes typed synthetic commands plus elapsed simulation
 * seconds, and exposes a render snapshot. Nothing here reads audio, the transport or the wall clock, and nothing calls `Math.random()`.
 *
 * Time advances in fixed 1/120 s substeps counted as whole integers, so the same commands reach the same state at 30, 60 or 120 FPS or with an
 * irregular delta. Damage and combo are applied by the strike (once per attack or diamond identity), never by a frame or a trigger.
 * The state is transient: it is never written to a preset.
 */

export type FinalBossPhase = 'ready' | 'charging' | 'attacking' | 'impact' | 'recovery' | 'defeated' | 'resetting'

export interface FinalBossCommand {
  /** Identity. A command id that was already accepted is ignored, however often it is sent. */
  readonly id: string
  readonly kind: FinalBossCommandKind
  /** Simulation time the command is due. A time in the past means "now". */
  readonly atSec: number
  /** 0..1 intensity. Scales the diamonds in a volley, the charge accent and the effects; damage is fixed by the attack. */
  readonly strength?: number
  /** Optional authored target and socket names, carried for later phases; the encounter always aims at the real sockets. */
  readonly target?: 'boss' | 'player'
  readonly socket?: string
  /** The epoch this command was authored for. A command from before a reset (a smaller epoch) is rejected as stale. */
  readonly generation?: number
}

export type FinalBossCommandResult = 'queued' | 'duplicate' | 'stale-generation' | 'invalid' | 'dropped'

interface QueueSlot { used: boolean; id: string; kind: FinalBossCommandKind; atSec: number; strength: number; priority: number; seq: number; dueSince: number }
interface AttackState {
  kind: FinalBossAttackKind
  id: string
  stage: 'charging' | 'attacking' | 'impact' | 'recovery'
  stageT: number
  strength: number
  /** Projectile volley: how many diamonds, how many have left, the volley's HP total. */
  volley: number
  launched: number
  volleyDamage: number
  volleyBaseAt: number
}

/** The part of the state a reset must put back exactly (everything except the timeline bookkeeping). */
export interface FinalBossCombatState {
  phase: FinalBossPhase
  bossHp: number
  armorStage: FinalBossArmorStage
  combo: number
  charge: number
  activeAttack: FinalBossAttackKind | null
  liveProjectiles: number
  liveParticles: number
  liveRings: number
  queued: number
  lastImpactId: string
  rngState: number
}

export interface FinalBossSnapshot {
  readonly epoch: number
  readonly simTime: number
  readonly encounterId: string
  readonly phase: FinalBossPhase
  readonly bossHp: number
  /** 0..1 health fraction for a later health bar. */
  readonly healthFraction: number
  readonly armorStage: FinalBossArmorStage
  readonly combo: number
  readonly charge: number
  readonly activeAttack: FinalBossAttackKind | null
  readonly lastImpactId: string
  /** The shared render pose, sockets included. It is the same object every call; copy it if you need to keep it. */
  readonly pose: FinalBossPose
  readonly sockets: FinalBossSockets
}

export interface FinalBossEncounterOptions {
  readonly encounterId?: string
  readonly seed?: number
  /** Substep length. Production uses the default; a test may use a coarse step to prove the swept collision. */
  readonly stepSec?: number
}

type MutablePose = { -readonly [K in keyof FinalBossPose]: FinalBossPose[K] }

const clamp01 = (value: number) => finalBossClamp(value, 0, 1)
const smooth = (value: number, a: number, b: number) => { const t = clamp01((value - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Exponential tail that starts at the event; zero before it. */
const tail = (since: number, rate: number) => (since < 0 ? 0 : Math.exp(-since * rate))
const hop = (age: number, duration: number) => age >= 0 && age < duration ? Math.sin(Math.PI * age / duration) : 0

const NO_IMPACTS: readonly FinalBossImpactEvent[] = Object.freeze([])
const OFF = -1e9
/** Time constant of the pattern stance blend, in simulation seconds. */
const FINAL_BOSS_STANCE_TAU_SEC = 0.35

export class FinalBossEncounter {
  readonly encounterId: string
  private readonly seed: number
  private readonly step: number
  private readonly random: FinalBossRandom

  private epoch = 0
  private stepCount = 0
  private carry = 0
  private epochStartStep = 0
  private phase: FinalBossPhase = 'ready'
  private resetSettleT = 0
  private hp = FINAL_BOSS_MAX_HP
  /** The lowest HP a strike may leave (Phase 4 damage budget). Zero while the finish gate is open. Damage the floor refuses is visual only. */
  private damageFloor = 0
  private readonly stance: { -readonly [K in keyof FinalBossStance]: FinalBossStance[K] } = { ...FINAL_BOSS_NEUTRAL_STANCE }
  private stanceTarget: FinalBossStance = FINAL_BOSS_NEUTRAL_STANCE
  private spinAngle = 0
  private combo = 0
  private lastHitAt = OFF
  private lastImpactId = ''
  private attack: AttackState | null = null
  private accentStartAt = OFF
  private accentStrength = 0
  private fireAt = OFF
  private fireAmount = 0
  private strikeAt = OFF
  private strikeFlash = 0
  /** How much of the strike's light the flash budget allowed (0..1). The strike's motion (shake, plate kick) is never scaled by it. */
  private strikeLight = 1
  private flashGate: FinalBossFlashGate | null = null
  private impactSeq = 0
  private readonly impacts: FinalBossImpactEvent[] = []
  private strikeBeam = 0
  private strikeOnPlayer = false
  private defeatAt = OFF
  private beatAt = OFF
  private beatAmp = 0
  private downbeatAt = OFF
  private downbeatAmp = 0
  private accentAt = OFF
  private accentAmp = 0
  private sequence = 0
  private stalls = 0
  private droppedCommands = 0

  private readonly queue: QueueSlot[]
  private readonly projectiles = createFinalBossProjectilePool()
  private readonly particles = createFinalBossParticlePool()
  private readonly rings = createFinalBossRingPool()
  private readonly seen = new Set<string>()
  private readonly seenOrder: string[] = []

  private readonly pose: MutablePose
  private readonly poseProjectiles: number[]
  private readonly sockets = createFinalBossSockets()
  private readonly scratch: FinalBossPoint = { x: 0, y: 0 }
  private readonly previous: FinalBossPoint = { x: 0, y: 0 }
  private readonly packed = new Float32Array(FINAL_BOSS_MAX_PARTICLES * 4)

  constructor(options: FinalBossEncounterOptions = {}) {
    this.encounterId = options.encounterId ?? 'final-boss'
    this.seed = options.seed ?? 0x5eed
    this.step = options.stepSec ?? FINAL_BOSS_STEP_SEC
    this.random = new FinalBossRandom(this.seed)
    this.queue = Array.from({ length: FINAL_BOSS_CAPS.queue }, () => ({ used: false, id: '', kind: 'charge' as FinalBossCommandKind, atSec: 0, strength: 1, priority: 0, seq: 0, dueSince: -1 }))
    this.poseProjectiles = new Array<number>(FINAL_BOSS_MAX_PROJECTILES).fill(-1)
    this.pose = {
      bob: 0, lift: 0, playerTravel: 0, bossOffsetX: 0, bossOffsetY: 0, charge: 0, recoil: 0, beam: 0, counter: 0, ring: -1, counterRing: -1, bossGlow: 0, plateGlow: 0, plateKick: 0, plateAngle: 0,
      plateWobble: 0, pillarLit: 0, platformPulse: 0, projectiles: this.poseProjectiles, impact: 0, light: 0, armor: 0, defeat: 0, nozzleX: 0, nozzleY: 0, shieldX: 0, shieldY: 0, particles: this.packed,
      projectilePositions: new Float32Array(FINAL_BOSS_MAX_PROJECTILES * 2),
    }
  }

  /** Simulation time in seconds: whole substeps only. */
  get simTime(): number { return this.stepCount * this.step }
  get currentEpoch(): number { return this.epoch }
  get diagnostics() { return { stalls: this.stalls, droppedCommands: this.droppedCommands, queued: this.queuedCount(), projectiles: this.liveProjectiles(), particles: this.liveParticles(), rings: this.liveRings() } }

  /** Accepts a command. It runs when `atSec` is reached and the encounter is free for it. */
  enqueue(command: FinalBossCommand): FinalBossCommandResult {
    if (!command || typeof command.id !== 'string' || command.id === '' || !(command.kind in FINAL_BOSS_COMMAND_PRIORITY) || !Number.isFinite(command.atSec)) return 'invalid'
    if (this.seen.has(command.id)) return 'duplicate'
    if (command.generation !== undefined && command.generation !== this.epoch) return 'stale-generation'
    const priority = FINAL_BOSS_COMMAND_PRIORITY[command.kind]
    let slot = this.queue.find(entry => !entry.used)
    if (!slot) {
      // Full: the lowest-priority entry (the oldest among equals) makes room, unless the new command is itself the lowest.
      let victim = this.queue[0]!
      for (const entry of this.queue) if (entry.priority < victim.priority || (entry.priority === victim.priority && entry.seq < victim.seq)) victim = entry
      if (victim.priority >= priority) { this.droppedCommands += 1; return 'dropped' }
      this.droppedCommands += 1
      slot = victim
    }
    this.remember(command.id)
    slot.used = true
    slot.id = command.id
    slot.kind = command.kind
    slot.atSec = command.atSec
    slot.strength = clamp01(command.strength ?? 1)
    slot.priority = priority
    slot.seq = this.sequence += 1
    slot.dueSince = -1
    return 'queued'
  }

  /**
   * Feeds the commands, advances `deltaSec` of simulation time and returns the snapshot. A delta above the stall limit is not replayed: the
   * transient combat is cleared and the clock holds, so a hidden tab cannot unleash a burst of missed attacks.
   */
  advance(deltaSec: number, layout: FinalBossLayout, commands?: readonly FinalBossCommand[]): FinalBossSnapshot {
    if (commands) for (const command of commands) this.enqueue(command)
    const delta = Number.isFinite(deltaSec) ? Math.max(0, deltaSec) : 0
    if (delta > FINAL_BOSS_MAX_CATCH_UP_SEC) {
      this.stalls += 1
      this.clearTransients()
    } else {
      this.carry += delta / this.step
      const steps = Math.floor(this.carry + 1e-6)
      this.carry -= steps
      for (let index = 0; index < steps; index += 1) this.substep(layout)
    }
    return this.snapshot(layout)
  }

  /**
   * A non-combat musical accent: it never touches HP, combo, the attack slot or the command queue. `beat` nudges the body, `downbeat` pulses the
   * platform edge lights, `accent` brightens the plates and pillars, `spark` throws a few shards from the cannon. Ignored while defeated or
   * resetting (except the beat nudge), and deterministic like everything else here.
   */
  cosmetic(kind: 'beat' | 'downbeat' | 'accent' | 'spark', strength: number, layout: FinalBossLayout): void {
    const amount = clamp01(strength)
    const now = this.simTime
    if (kind === 'beat') { this.beatAt = now; this.beatAmp = amount; return }
    if (this.phase === 'defeated' || this.phase === 'resetting') return
    if (kind === 'downbeat') { this.downbeatAt = now; this.downbeatAmp = amount; return }
    if (kind === 'accent') { this.accentAt = now; this.accentAmp = amount; return }
    this.composeBody(layout)
    finalBossSockets(layout, this.pose, this.sockets)
    const count = 2 + Math.round(amount * 3)
    for (let index = 0; index < count; index += 1) this.spawnParticle(this.sockets.nozzle.x, this.sockets.nozzle.y, -0.6 + this.random.range(-0.5, 0.5) - index * 0.15, this.random.range(FINAL_BOSS_PARTICLE.speedMin, FINAL_BOSS_PARTICLE.speedMax) * 0.5)
  }

  /** The rolling flash budget (Phase 5). Without one every strike throws its full light. */
  setFlashGate(gate: FinalBossFlashGate | null): void { this.flashGate = gate }

  /** The confirmed impacts since the last call, oldest first. Presentation only: it cannot change HP, combo or any command. */
  drainImpacts(): readonly FinalBossImpactEvent[] {
    if (this.impacts.length === 0) return NO_IMPACTS
    return this.impacts.splice(0, this.impacts.length)
  }

  /** The pose the characters take while a pattern is on stage. `immediate` skips the blend (a manual selection, a reset, a pause preview). */
  setStance(target: FinalBossStance, immediate = false): void {
    this.stanceTarget = target
    if (immediate) { Object.assign(this.stance, target) }
  }

  /**
   * The damage budget: a strike cannot take HP below `floor` (0 to 100); the excess is visual only and the strike still plays. A floor above
   * zero also refuses a finisher, so no K.O. happens without the finish gate. HP that is already below a newly set floor is never raised.
   */
  setDamageFloor(floor: number): void { this.damageFloor = finalBossClamp(floor, 0, FINAL_BOSS_MAX_HP) }
  get currentDamageFloor(): number { return this.damageFloor }

  /** The combat state as plain values, for equality checks. Timeline bookkeeping (epoch, clock, seen ids) is not part of it. */
  combatState(): FinalBossCombatState {
    return {
      phase: this.phase, bossHp: this.hp, armorStage: finalBossArmorStage(this.hp), combo: this.combo, charge: this.pose.charge,
      activeAttack: this.attack?.kind ?? null, liveProjectiles: this.liveProjectiles(), liveParticles: this.liveParticles(), liveRings: this.liveRings(),
      queued: this.queuedCount(), lastImpactId: this.lastImpactId, rngState: this.random.state,
    }
  }

  /** Builds the pose and sockets for the current state. Allocation-free: the same pose object is refreshed in place. */
  snapshot(layout: FinalBossLayout): FinalBossSnapshot {
    this.composePose(layout)
    return {
      epoch: this.epoch,
      simTime: this.simTime,
      encounterId: this.encounterId,
      phase: this.phase,
      bossHp: this.hp,
      healthFraction: this.hp / FINAL_BOSS_MAX_HP,
      armorStage: finalBossArmorStage(this.hp),
      combo: this.combo,
      charge: this.pose.charge,
      activeAttack: this.attack?.kind ?? null,
      lastImpactId: this.lastImpactId,
      pose: this.pose,
      sockets: this.sockets,
    }
  }

  // ── Simulation ──────────────────────────────────────────────────────────────────────────────────

  private substep(layout: FinalBossLayout): void {
    const dt = this.step
    this.stepCount += 1
    const now = this.simTime

    this.stepEffects(dt)
    this.stepStance(dt)
    if (this.phase === 'resetting') {
      this.resetSettleT += dt
      if (this.resetSettleT >= FINAL_BOSS_RESET_SETTLE_SEC - 1e-9) this.phase = 'ready'
    }
    if (this.attack) this.stepAttack(dt, layout)
    if (this.hp > 0 && this.combo > 0 && now - this.lastHitAt >= FINAL_BOSS_COMBO_TIMEOUT_SEC) this.combo = 0
    this.dispatch(now)
  }

  /** Moves the stance toward its target with a fixed time constant, in whole substeps, so it is the same at any frame rate. */
  private stepStance(dt: number): void {
    const k = 1 - Math.exp(-dt / FINAL_BOSS_STANCE_TAU_SEC)
    const target = this.stanceTarget
    this.stance.plateSpin += (target.plateSpin - this.stance.plateSpin) * k
    this.stance.guard += (target.guard - this.stance.guard) * k
    this.stance.core += (target.core - this.stance.core) * k
    this.stance.aim += (target.aim - this.stance.aim) * k
    this.stance.platform += (target.platform - this.stance.platform) * k
    this.spinAngle = (this.spinAngle + this.stance.plateSpin * dt) % (Math.PI * 2)
  }

  private stepEffects(dt: number): void {
    for (const ring of this.rings) if (ring.active) { ring.age += dt; if (ring.age >= FINAL_BOSS_RING_SEC) ring.active = false }
    for (const particle of this.particles) stepFinalBossParticle(particle, dt)
  }

  /** Takes due commands in priority order. Reset acts at once; an attack starts when the encounter is free or waits as the one pending intent. */
  private dispatch(now: number): void {
    for (;;) {
      let best: QueueSlot | null = null
      for (const entry of this.queue) {
        if (!entry.used || entry.atSec > now + 1e-9) continue
        if (!best || entry.priority > best.priority || (entry.priority === best.priority && (entry.atSec < best.atSec || (entry.atSec === best.atSec && entry.seq < best.seq)))) best = entry
      }
      if (!best) return
      const kind = best.kind
      if (kind === 'reset') { best.used = false; this.reset(); continue }
      if (kind === 'charge') {
        best.used = false
        if (!this.attack && this.phase !== 'defeated' && this.phase !== 'resetting') { this.accentStartAt = now; this.accentStrength = best.strength }
        continue
      }
      const attackKind = FINAL_BOSS_COMMAND_ATTACK[kind]!
      if (this.phase === 'defeated') { best.used = false; continue }
      // A finisher is authorized only once the armor is critical; before that it is refused, not queued.
      if (attackKind === 'finisher' && (finalBossArmorStage(this.hp) !== 'critical' || this.damageFloor > 0)) { best.used = false; continue }
      if (this.attack || this.phase === 'resetting') {
        if (best.dueSince < 0) best.dueSince = now
        if (now - best.dueSince > FINAL_BOSS_INTENT_EXPIRY_SEC + 1e-9) { best.used = false; continue }
        this.keepOnlyBestPending(best)
        return
      }
      best.used = false
      this.beginAttack(attackKind, best.id, best.strength, now)
    }
  }

  /** At most one pending major intent: any other due, blocked attack is dropped (the higher priority, earlier, first-queued one stays). */
  private keepOnlyBestPending(keep: QueueSlot): void {
    const now = this.simTime
    for (const entry of this.queue) {
      if (!entry.used || entry === keep || entry.atSec > now + 1e-9) continue
      if (FINAL_BOSS_COMMAND_ATTACK[entry.kind] !== undefined) entry.used = false
    }
  }

  private beginAttack(kind: FinalBossAttackKind, id: string, strength: number, now: number): void {
    this.attack = { kind, id, stage: 'charging', stageT: 0, strength, volley: kind === 'projectile' ? finalBossVolleyCount(strength) : 0, launched: 0, volleyDamage: 0, volleyBaseAt: now }
    this.phase = 'charging'
    this.accentStartAt = OFF
  }

  private stepAttack(dt: number, layout: FinalBossLayout): void {
    const attack = this.attack!
    const spec = FINAL_BOSS_ATTACKS[attack.kind]
    attack.stageT += dt
    const eps = 1e-9
    if (attack.stage === 'charging' && attack.stageT >= spec.anticipationSec - eps) {
      attack.stageT -= spec.anticipationSec
      if (attack.kind === 'projectile') { attack.stage = 'attacking'; this.phase = 'attacking'; attack.volleyBaseAt = this.simTime - attack.stageT }
      else { attack.stage = 'impact'; this.phase = 'impact'; this.strike(attack, layout) }
    }
    if (attack.kind === 'projectile' && attack.stage === 'attacking') this.stepVolley(attack, layout)
    if (attack.stage === 'impact' && attack.stageT >= spec.impactSec - eps) {
      attack.stageT -= spec.impactSec
      if (attack.kind === 'finisher') { this.phase = 'defeated'; this.attack = null; return }
      attack.stage = 'recovery'
      this.phase = 'recovery'
    }
    if (attack.stage === 'recovery' && attack.stageT >= spec.recoverySec - eps) { this.attack = null; this.phase = this.hp <= 0 ? 'defeated' : 'ready' }
  }

  /** The strike of a beam, counter, critical or finisher. Damage and combo are applied here, exactly once for the attack. */
  private strike(attack: AttackState, layout: FinalBossLayout): void {
    const spec = FINAL_BOSS_ATTACKS[attack.kind]
    const now = this.simTime
    const onPlayer = attack.kind === 'counter'
    this.strikeAt = now
    this.strikeFlash = spec.flash * (0.6 + 0.4 * attack.strength)
    this.strikeLight = this.flashGate ? finalBossClamp(this.flashGate.request(now, spec.flash), 0, 1) : 1
    this.strikeOnPlayer = onPlayer
    this.strikeBeam = spec.beamAmount
    this.fireAt = now
    this.fireAmount = spec.recoil
    this.lastImpactId = attack.id
    this.spawnRing(onPlayer, attack.strength)
    this.burst(attack.kind, onPlayer, layout)
    if (onPlayer) { this.recordImpact(attack.id, 'shield', this.sockets.shield.x, this.sockets.shield.y); return }
    this.applyDamage(spec.damage, now)
    if (attack.kind === 'finisher') this.defeatAt = now
    const kind: FinalBossImpactKind = attack.kind === 'finisher' && this.hp <= 0 ? 'ko' : attack.kind === 'critical' || attack.kind === 'finisher' ? 'critical' : 'hit'
    this.recordImpact(attack.id, kind, this.sockets.bossCore.x, this.sockets.bossCore.y)
  }

  /** Queues a confirmed impact for the presentation. Bounded: when nobody drains it the oldest entries make room. */
  private recordImpact(id: string, kind: FinalBossImpactKind, x: number, y: number): void {
    this.impactSeq += 1
    this.impacts.push(Object.freeze({ seq: this.impactSeq, id, kind, x, y, combo: this.combo, hp: this.hp, simTime: this.simTime }))
    if (this.impacts.length > FINAL_BOSS_CAPS.impacts) this.impacts.shift()
  }

  private stepVolley(attack: AttackState, layout: FinalBossLayout): void {
    const now = this.simTime
    this.composeBody(layout)
    finalBossSockets(layout, this.pose, this.sockets)
    // Launch each diamond when its stagger time has passed.
    while (attack.launched < attack.volley && now - attack.volleyBaseAt >= attack.launched * FINAL_BOSS_PROJECTILE.staggerSec - 1e-9) {
      const slot = this.projectiles.find(entry => !entry.active) ?? null
      if (slot) {
        slot.active = true
        slot.resolved = false
        slot.id = `${attack.id}:${attack.launched}`
        slot.slot = FINAL_BOSS_VOLLEY_SLOTS[attack.launched % FINAL_BOSS_VOLLEY_SLOTS.length]!
        slot.lane = FINAL_BOSS_LANES[slot.slot]!
        slot.progress = 0
        slot.travelSec = this.random.range(FINAL_BOSS_PROJECTILE.minTravelSec, FINAL_BOSS_PROJECTILE.maxTravelSec)
        slot.launchAt = attack.volleyBaseAt + attack.launched * FINAL_BOSS_PROJECTILE.staggerSec
        slot.fromX = this.sockets.nozzle.x
        slot.fromY = this.sockets.nozzle.y
        slot.x = slot.fromX
        slot.y = slot.fromY
        this.fireAt = now
        this.fireAmount = FINAL_BOSS_ATTACKS.projectile.recoil
      }
      attack.launched += 1
    }
    const core = this.sockets.bossCore
    const radius = FINAL_BOSS_BOSS_HIT_RADIUS * layout.bossScale
    let live = 0
    for (const shot of this.projectiles) {
      if (!shot.active) continue
      this.previous.x = shot.x
      this.previous.y = shot.y
      shot.progress = Math.min(1, shot.progress + this.step / shot.travelSec)
      finalBossProjectilePosition(shot.fromX, shot.fromY, core.x, core.y, shot.lane, shot.progress, this.scratch)
      shot.x = this.scratch.x
      shot.y = this.scratch.y
      // The whole segment travelled this step is tested against the boss, so no step length can carry a diamond through it.
      if (finalBossSegmentHitsCircle(this.previous.x, this.previous.y, shot.x, shot.y, core.x, core.y, radius)) {
        shot.active = false
        shot.resolved = true
        this.land(shot, attack)
      } else if (shot.progress >= 1) {
        shot.active = false
      } else live += 1
    }
    if (attack.launched >= attack.volley && live === 0) {
      attack.stage = 'impact'
      attack.stageT = 0
      this.phase = 'impact'
    }
  }

  private land(shot: { id: string; x: number; y: number }, attack: AttackState): void {
    const now = this.simTime
    // Max 12 HP per volley, 4 per diamond, applied once because a resolved diamond never tests again.
    const damage = Math.min(FINAL_BOSS_PROJECTILE.damage, FINAL_BOSS_PROJECTILE.maxVolleyDamage - attack.volleyDamage)
    attack.volleyDamage += damage
    this.lastImpactId = shot.id
    this.strikeAt = now
    this.strikeFlash = FINAL_BOSS_ATTACKS.projectile.flash
    this.strikeLight = this.flashGate ? finalBossClamp(this.flashGate.request(now, FINAL_BOSS_ATTACKS.projectile.flash), 0, 1) : 1
    this.strikeOnPlayer = false
    this.strikeBeam = 0
    this.applyDamage(damage, now)
    this.recordImpact(shot.id, 'hit', shot.x, shot.y)
    const sparks = FINAL_BOSS_PARTICLE.perStrike.projectile
    for (let index = 0; index < sparks; index += 1) this.spawnParticle(shot.x, shot.y, this.random.range(0, Math.PI * 2), this.random.range(FINAL_BOSS_PARTICLE.speedMin, FINAL_BOSS_PARTICLE.speedMax) * 0.6)
    this.spawnRing(false, 0.5)
  }

  private applyDamage(damage: number, now: number): void {
    if (this.phase === 'defeated') return
    // The budget floor refuses the excess (it stays visual); HP is never raised by it.
    this.hp = Math.min(this.hp, finalBossClamp(this.hp - damage, this.damageFloor, FINAL_BOSS_MAX_HP))
    this.combo = finalBossClamp(this.combo + 1, 0, 999)
    this.lastHitAt = now
  }

  private spawnRing(onPlayer: boolean, strength: number): void {
    const ring = acquireRing(this.rings)
    ring.active = true
    ring.onPlayer = onPlayer
    ring.age = 0
    ring.strength = strength
  }

  private spawnParticle(x: number, y: number, angle: number, speed: number): void {
    const particle = acquireParticle(this.particles)
    particle.active = true
    particle.x = x
    particle.y = y
    particle.angle = angle
    particle.vx = Math.cos(angle) * speed
    particle.vy = Math.sin(angle) * speed
    particle.age = 0
    particle.ttl = this.random.range(FINAL_BOSS_PARTICLE.ttlMin, FINAL_BOSS_PARTICLE.ttlMax)
  }

  /** A burst of sparks at the strike point; the finisher scatters the core into shards. */
  private burst(kind: FinalBossAttackKind, onPlayer: boolean, layout: FinalBossLayout): void {
    this.composeBody(layout)
    finalBossSockets(layout, this.pose, this.sockets)
    const origin = onPlayer ? this.sockets.shield : this.sockets.bossCore
    const count = FINAL_BOSS_PARTICLE.perStrike[kind]
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + this.random.range(-0.25, 0.25)
      this.spawnParticle(origin.x, origin.y, angle, this.random.range(FINAL_BOSS_PARTICLE.speedMin, FINAL_BOSS_PARTICLE.speedMax) * (kind === 'finisher' ? 1.3 : 1))
    }
  }

  /** Clears everything transient (attacks in flight, effects, queued and pending commands) and keeps HP and combo. The clock holds. */
  private clearTransients(): void {
    this.attack = null
    if (this.phase !== 'defeated') this.phase = this.phase === 'resetting' ? 'resetting' : 'ready'
    for (const shot of this.projectiles) shot.active = false
    for (const particle of this.particles) particle.active = false
    for (const ring of this.rings) ring.active = false
    for (const entry of this.queue) entry.used = false
    this.carry = 0
    this.accentStartAt = OFF
    this.fireAt = OFF
    this.strikeAt = OFF
    this.lastHitAt = this.simTime
  }

  /** Puts the encounter back exactly as a new one: full HP, no combo, no effects, no queue, a restarted random stream. */
  private reset(): void {
    this.attack = null
    this.hp = FINAL_BOSS_MAX_HP
    this.combo = 0
    this.lastHitAt = OFF
    this.lastImpactId = ''
    this.accentStartAt = OFF
    this.fireAt = OFF
    this.strikeAt = OFF
    this.defeatAt = OFF
    this.beatAt = OFF
    this.downbeatAt = OFF
    this.accentAt = OFF
    this.strikeFlash = 0
    this.strikeLight = 1
    this.impacts.length = 0
    this.strikeBeam = 0
    this.strikeOnPlayer = false
    for (const shot of this.projectiles) shot.active = false
    for (const particle of this.particles) particle.active = false
    for (const ring of this.rings) ring.active = false
    for (const entry of this.queue) entry.used = false
    this.random.restart()
    this.epoch += 1
    this.epochStartStep = this.stepCount
    this.phase = 'resetting'
    this.resetSettleT = 0
    this.carry = 0
  }

  private remember(id: string): void {
    this.seen.add(id)
    this.seenOrder.push(id)
    if (this.seenOrder.length > FINAL_BOSS_CAPS.seenIds) this.seen.delete(this.seenOrder.shift()!)
  }

  private queuedCount(): number { let count = 0; for (const entry of this.queue) if (entry.used) count += 1; return count }
  private liveProjectiles(): number { let count = 0; for (const shot of this.projectiles) if (shot.active) count += 1; return count }
  private liveParticles(): number { let count = 0; for (const particle of this.particles) if (particle.active) count += 1; return count }
  private liveRings(): number { let count = 0; for (const ring of this.rings) if (ring.active) count += 1; return count }

  // ── Pose ────────────────────────────────────────────────────────────────────────────────────────

  /** Bodily movement only: bob, hop, recoil and the idle plate sway, all as pure functions of the state and scaled by Motion. */
  private composeBody(layout: FinalBossLayout): void {
    const pose = this.pose
    const motion = layout.motion
    const now = this.simTime
    const idle = (this.stepCount - this.epochStartStep) * this.step
    // Idle breathing plus a small nudge on each musical beat; the nudge belongs to the body, so the sockets follow it.
    pose.bob = (Math.sin((idle / 2) * Math.PI * 2) * 3.5 + tail(now - this.beatAt, 9) * 2.4 * this.beatAmp) * motion + 0
    pose.plateAngle = (Math.sin((idle / 4) * Math.PI * 2) * 0.16 + this.spinAngle) * motion + 0
    pose.plateWobble = Math.sin((idle / 2) * Math.PI * 2 + 1) * 0.07 * motion + 0
    pose.recoil = this.fireAmount * tail(now - this.fireAt, 5) * smooth(now - this.fireAt, 0, 0.005) * motion + 0
    // Each published beat can launch a hop; firing adds a leap and a counter throws the robot back.
    // These are visual envelopes only: they never enqueue attacks or affect the damage budget.
    const alive = this.hp > 0 && this.phase !== 'resetting' ? 1 : 0
    const beatHop = hop(now - this.beatAt, 0.36) * 34 * this.beatAmp
    const downbeatHop = hop(now - this.downbeatAt, 0.48) * 58 * this.downbeatAmp
    const firingHop = hop(now - this.fireAt, 0.44) * 44 * this.fireAmount
    const sinceHit = this.strikeOnPlayer ? now - this.strikeAt : -1
    const hitHop = sinceHit >= 0 ? smooth(sinceHit, 0, 0.06) * Math.exp(-(((sinceHit - 0.08) / 0.16) ** 2)) * 78 : 0
    pose.lift = Math.max(beatHop, downbeatHop, firingHop, hitHop) * motion * alive
    pose.playerTravel = (Math.sin(idle * Math.PI / 2) * (52 + this.stance.aim * 36) * motion - pose.recoil * 24) * alive
    const hit = !this.strikeOnPlayer ? tail(now - this.strikeAt, 7) * this.strikeFlash : 0
    pose.bossOffsetX = (Math.sin(idle * Math.PI / 3) * 26 + hit * 22) * motion * alive
    pose.bossOffsetY = (Math.sin(idle * Math.PI) * 20 - Math.max(beatHop, downbeatHop) * 0.4 - hit * 12) * motion * alive
  }

  private composePose(layout: FinalBossLayout): void {
    const pose = this.pose
    const now = this.simTime
    const attack = this.attack
    this.composeBody(layout)
    const motion = layout.motion
    const spec = attack ? FINAL_BOSS_ATTACKS[attack.kind] : null

    // Nozzle charge: the charging stage of a player attack, the cosmetic charge accent, and a short fade after the strike.
    let charge = 0
    let bossGlow = 0
    let exchange = 0
    let beam = 0
    let counter = 0
    if (attack && spec) {
      const playerCharge = attack.kind !== 'counter'
      if (attack.stage === 'charging') {
        const ramp = smooth(attack.stageT, 0, Math.max(spec.anticipationSec, 1e-6))
        if (playerCharge) charge = ramp
        else bossGlow = ramp * 0.6
        exchange = ramp * 0.6
      } else if (attack.stage === 'impact') {
        const u = attack.stageT / Math.max(spec.impactSec, 1e-6)
        if (attack.kind === 'counter') counter = spec.beamAmount * (1 - smooth(u, 0.7, 1))
        else if (attack.kind !== 'projectile') { beam = spec.beamAmount * (1 - smooth(u, 0.7, 1)); charge = 1 - smooth(u, 0, 0.6) }
        exchange = 0.6
      } else if (attack.stage === 'recovery') {
        exchange = 0.6 * (1 - smooth(attack.stageT, 0, Math.max(spec.recoverySec, 1e-6)))
      } else exchange = 0.45
    }
    const accent = this.accentStartAt > OFF / 2 ? now - this.accentStartAt : -1
    if (accent >= 0 && accent <= 0.3) charge = Math.max(charge, Math.sin((accent / 0.3) * Math.PI) * this.accentStrength)
    pose.charge = clamp01(Math.max(charge, this.stance.aim))
    // Keep the energy discharge readable after the short damage window, without applying another hit.
    const blastAge = now - this.strikeAt
    const blast = blastAge >= 0 && blastAge < 0.28 ? this.strikeBeam * (1 - smooth(blastAge, 0.08, 0.28)) : 0
    pose.beam = Math.max(beam, this.strikeOnPlayer ? 0 : blast)
    pose.counter = Math.max(counter, this.strikeOnPlayer ? blast : 0)

    const flash = this.strikeAt > OFF / 2 ? this.strikeFlash * tail(now - this.strikeAt, 4) : 0
    const bossFlash = this.strikeOnPlayer ? 0 : flash
    // The strike's light is what the flash budget and Impact Flash allow; the strike's motion (plate kick, shake) keeps the full value.
    const bossLight = bossFlash * this.strikeLight
    pose.bossGlow = clamp01(Math.max(bossGlow, bossLight, this.stance.core * 0.75))
    const glowAccent = this.accentAt > OFF / 2 ? this.accentAmp * tail(now - this.accentAt, 4) : 0
    pose.plateGlow = clamp01(Math.max(exchange, bossLight, glowAccent * 0.7))
    pose.pillarLit = clamp01(Math.max(exchange * 0.8, bossLight, glowAccent * 0.6, this.stance.platform * 0.7))
    pose.light = clamp01(flash * this.strikeLight)
    pose.platformPulse = this.downbeatAt > OFF / 2 ? clamp01(this.downbeatAmp * tail(now - this.downbeatAt, 5)) : 0
    pose.plateKick = (Math.min(bossFlash, 1.6) * 16 + this.stance.guard * 22) * motion
    pose.impact = clamp01(flash)

    // Rings: the newest one on each target, as 0..1 progress.
    let ring = -1
    let counterRing = -1
    let ringAge = Infinity
    let counterAge = Infinity
    for (const entry of this.rings) {
      if (!entry.active) continue
      if (entry.onPlayer) { if (entry.age < counterAge) { counterAge = entry.age; counterRing = entry.age / FINAL_BOSS_RING_SEC } }
      else if (entry.age < ringAge) { ringAge = entry.age; ring = entry.age / FINAL_BOSS_RING_SEC }
    }
    pose.ring = ring
    pose.counterRing = counterRing

    // Diamonds: each fills the lane it flies in (a later one overwrites a lane that is still occupied).
    for (let lane = 0; lane < FINAL_BOSS_MAX_PROJECTILES; lane += 1) this.poseProjectiles[lane] = -1
    pose.projectilePositions.fill(0)
    for (const shot of this.projectiles) {
      if (!shot.active) continue
      this.poseProjectiles[shot.slot] = shot.progress
      pose.projectilePositions[shot.slot * 2] = shot.x
      pose.projectilePositions[shot.slot * 2 + 1] = shot.y
    }

    pose.armor = FINAL_BOSS_ARMOR_INDEX[finalBossArmorStage(this.hp)]
    pose.defeat = this.defeatAt > OFF / 2 ? smooth(now - this.defeatAt, 0, 0.35) : 0

    finalBossSockets(layout, pose, this.sockets)
    pose.nozzleX = this.sockets.nozzle.x
    pose.nozzleY = this.sockets.nozzle.y
    pose.shieldX = this.sockets.shield.x
    pose.shieldY = this.sockets.shield.y

    this.packed.fill(0)
    let slot = 0
    for (const particle of this.particles) {
      if (!particle.active || slot >= FINAL_BOSS_MAX_PARTICLES) continue
      const life = clamp01(1 - particle.age / particle.ttl)
      const base = slot * 4
      this.packed[base] = particle.x
      this.packed[base + 1] = particle.y
      this.packed[base + 2] = particle.angle
      this.packed[base + 3] = Math.max(life, 0.001)
      slot += 1
    }
  }
}

export { FINAL_BOSS_MAX_HP }
