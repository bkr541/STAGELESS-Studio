import { FINAL_BOSS_DEFAULT_PATTERN, finalBossClamp, type FinalBossControls, type FinalBossPattern } from './FinalBossDomain'
import { FINAL_BOSS_PATTERN_POLICIES, type FinalBossKickMove } from './FinalBossPatterns'
import { FINAL_BOSS_ARMOR_THRESHOLDS, finalBossVolleyCount, type FinalBossAttackKind } from './FinalBossCombat'
import type { FinalBossCommand, FinalBossPhase } from './FinalBossEncounter'

/**
 * FINAL BOSS music adapter (Phase 3). Nothing here analyzes audio: the shared Audio Intelligence frame is resolved by the engine's choreography,
 * which delivers discrete events to the module as one typed action (the combat intent) and continuous values as hidden module channels. This
 * file sanitizes those channels, queues the intents with their transport epoch, and plans what each intent does to the encounter.
 */
export const FINAL_BOSS_INTENT_KINDS = Object.freeze(['kick', 'snare', 'transient', 'beat', 'downbeat', 'bar', 'phrase', 'section', 'drop'] as const)
export type FinalBossIntentKind = (typeof FINAL_BOSS_INTENT_KINDS)[number]
/** Grid events: they exist only while the track's beat grid is followed (BPM Sync on, global dock sync on). They are never invented. */
export const FINAL_BOSS_GRID_INTENTS: ReadonlySet<FinalBossIntentKind> = new Set(['beat', 'downbeat', 'bar', 'phrase'])

/** Hidden module channels the choreography writes with `replace`. All are 0..1 and default to zero. */
export const FINAL_BOSS_CHANNELS = Object.freeze(['bass', 'mid', 'high', 'energy', 'flux', 'build', 'directorIntensity', 'directorBuild', 'directorImpact'] as const)
export type FinalBossChannel = (typeof FINAL_BOSS_CHANNELS)[number]
export type FinalBossSignals = Readonly<Record<FinalBossChannel, number>>
export const FINAL_BOSS_ZERO_SIGNALS: FinalBossSignals = Object.freeze(Object.fromEntries(FINAL_BOSS_CHANNELS.map(name => [name, 0])) as Record<FinalBossChannel, number>)

/** A payload is accepted only when it is an object naming a known intent. Anything else is dropped. */
export function parseFinalBossIntent(payload: unknown): FinalBossIntentKind | null {
  if (payload == null || typeof payload !== 'object' || Array.isArray(payload)) return null
  const kind = (payload as { kind?: unknown }).kind
  return typeof kind === 'string' && (FINAL_BOSS_INTENT_KINDS as readonly string[]).includes(kind) ? (kind as FinalBossIntentKind) : null
}

/** Reads the channels: finite, 0..1, and zero when the scene is not live or Music Reactivity is zero. */
export function readFinalBossSignals(get: (name: string) => unknown, reactivity: number, live: boolean): FinalBossSignals {
  if (!live || !(reactivity > 0)) return FINAL_BOSS_ZERO_SIGNALS
  return Object.freeze(Object.fromEntries(FINAL_BOSS_CHANNELS.map(name => {
    const value = get(name)
    return [name, typeof value === 'number' && Number.isFinite(value) ? finalBossClamp(value, 0, 1) * reactivity : 0]
  })) as Record<FinalBossChannel, number>)
}

export interface FinalBossLook {
  /** The authored controls with the music's continuous response combined in, each clamped to its own range. */
  readonly controls: FinalBossControls
  readonly buildCharge: number
  readonly shakeBoost: number
}

/**
 * Combines the authored settings with the continuous music. Bass widens the beam, high and mid light more of the background, energy and flux
 * brighten the glow, the director's intensity lifts brightness and its impact adds a little shake. Nothing here can cause damage.
 */
export function applyFinalBossLook(controls: FinalBossControls, signals: FinalBossSignals): FinalBossLook {
  const clamp01 = (value: number) => finalBossClamp(value, 0, 1)
  return Object.freeze({
    controls: Object.freeze({
      ...controls,
      intensity: clamp01(controls.intensity + 0.22 * signals.directorIntensity),
      glow: clamp01(controls.glow + 0.3 * Math.max(signals.energy, signals.flux)),
      beamWidth: clamp01(controls.beamWidth + 0.4 * signals.bass),
      backgroundDetail: clamp01(controls.backgroundDetail + 0.5 * Math.max(signals.high, signals.mid * 0.6)),
    }),
    buildCharge: clamp01(Math.max(signals.build, signals.directorBuild) * 0.6),
    shakeBoost: clamp01(signals.directorImpact * 0.5),
  })
}

// ── Intent queue ──────────────────────────────────────────────────────────────────────────────────

export interface FinalBossQueuedIntent { readonly eventId: string; readonly kind: FinalBossIntentKind; readonly epoch: number }
export type FinalBossQueueResult = 'queued' | 'duplicate' | 'overflow'

/**
 * The one ingress for discrete music events. `handleAction` pushes (the runtime delivers actions before the module's update of the same frame,
 * without a frame), and `lifecycle.update` drains with the current transport epoch: an intent that was stamped with an older epoch (a reset,
 * seek or track change happened in between) is dropped. A repeated event id is accepted once, however it is re-published.
 */
export class FinalBossIntentQueue {
  static readonly CAPACITY = 16
  static readonly MEMORY = 128
  private readonly pending: FinalBossQueuedIntent[] = []
  private readonly seen = new Set<string>()
  private readonly seenOrder: string[] = []
  droppedStale = 0
  droppedOverflow = 0

  push(eventId: string, kind: FinalBossIntentKind, epoch: number): FinalBossQueueResult {
    if (this.seen.has(eventId)) return 'duplicate'
    this.seen.add(eventId)
    this.seenOrder.push(eventId)
    if (this.seenOrder.length > FinalBossIntentQueue.MEMORY) this.seen.delete(this.seenOrder.shift()!)
    let result: FinalBossQueueResult = 'queued'
    if (this.pending.length >= FinalBossIntentQueue.CAPACITY) { this.pending.shift(); this.droppedOverflow += 1; result = 'overflow' }
    this.pending.push(Object.freeze({ eventId, kind, epoch }))
    return result
  }

  /** Everything queued for `epoch`, in arrival order; anything stamped with another epoch is discarded. */
  drain(epoch: number): readonly FinalBossQueuedIntent[] {
    if (this.pending.length === 0) return NONE
    const out: FinalBossQueuedIntent[] = []
    for (const entry of this.pending) { if (entry.epoch === epoch) out.push(entry); else this.droppedStale += 1 }
    this.pending.length = 0
    return out
  }

  /** Forgets the queue and the memory of seen ids (a reset or a new track starts a new history). */
  clear(): void { this.pending.length = 0; this.seen.clear(); this.seenOrder.length = 0 }
  /** Discards the queue but remembers the ids (a pause: the same events must not return on resume). */
  discard(): void { this.droppedStale += this.pending.length; this.pending.length = 0 }
  get size(): number { return this.pending.length }
}
const NONE: readonly FinalBossQueuedIntent[] = Object.freeze([])

// ── Attack coordinator ────────────────────────────────────────────────────────────────────────────

export type FinalBossCosmeticKind = 'beat' | 'downbeat' | 'accent' | 'spark'
export interface FinalBossPlan {
  readonly commands: readonly FinalBossCommand[]
  readonly cosmetics: readonly { readonly kind: FinalBossCosmeticKind; readonly strength: number }[]
  readonly outcome: 'accepted' | 'cosmetic' | 'ignored'
  readonly reason: string
}
export interface FinalBossEncounterView {
  readonly simTime: number
  readonly epoch: number
  readonly bossHp: number
  readonly phase: FinalBossPhase
  readonly activeAttack: FinalBossAttackKind | null
}

/** What the coordinator needs besides the encounter: which pattern is on stage, whether the finish gate is open, and whether the music is at rest. */
export interface FinalBossPlanContext {
  readonly pattern: FinalBossPattern
  readonly finishOpen: boolean
  readonly rest: boolean
}
/** The Phase 3 behavior: no gate to wait for. Used by callers that do not run a progression. */
export const FINAL_BOSS_OPEN_CONTEXT: FinalBossPlanContext = Object.freeze({ pattern: 'lock-on', finishOpen: true, rest: false })

/** Starting values (seconds of simulation) that do not belong to one pattern. The per-pattern gaps are in FinalBossPatterns.ts. */
export const FINAL_BOSS_COORDINATOR = Object.freeze({
  minAttackGapSec: 0.3,
  minCounterGapSec: 0.5,
  minDropGapSec: 1,
  defeatedHoldSec: 1.2,
  /** After a K.O. the reset waits for a safe boundary (a beat, bar or phrase); with none (no grid, a sparse track) it waits at most this long. */
  defeatedMaxHoldSec: 8,
  /** A snare's counter stays answerable by a Counterattack kick for this long. */
  answerWindowSec: 4,
  /** In a rest (low energy for a while) the gaps between attacks are stretched by this factor: only sparse attacks. */
  restGapFactor: 3,
})

const BOUNDARY_EVENTS: ReadonlySet<FinalBossIntentKind> = new Set(['beat', 'downbeat', 'bar', 'phrase'])

/**
 * Decides what each music intent does, under the pattern on stage (FinalBossPatterns.ts). A kick, a snare and a drop are the only events that
 * can start an attack; rhythm accents never deal damage. Strength scales the look of an effect only; a volley's diamond count follows
 * Projectile Amount. The finisher happens only when the finish gate is open (FinalBossProgression.ts) and the armor is critical. After a K.O.
 * hold the encounter resets at the next safe boundary so the battle goes on for as long as the music does.
 */
export class FinalBossMusicCoordinator {
  private kicks = 0
  private sequence = 0
  private pattern: FinalBossPattern = FINAL_BOSS_DEFAULT_PATTERN
  private armedUntil = -Infinity
  private lastAttackAt = -Infinity
  private lastCounterAt = -Infinity
  private lastDropAt = -Infinity
  private lastCriticalAt = -Infinity
  private defeatedSince: number | null = null
  private boundary = false
  /** Why the last automatic reset was issued, or null. */
  resetReason: string | null = null
  readonly counts = { bars: 0, phrases: 0, sections: 0, rateLimited: 0 }

  reset(): void {
    this.kicks = 0
    this.armedUntil = -Infinity
    this.lastAttackAt = this.lastCounterAt = this.lastDropAt = this.lastCriticalAt = -Infinity
    this.defeatedSince = null
    this.boundary = false
    this.resetReason = null
    this.counts.bars = this.counts.phrases = this.counts.sections = this.counts.rateLimited = 0
  }

  /** A pattern change starts that pattern's own sequence (its first kick move, no stored counter). The cooldowns carry over. */
  setPattern(pattern: FinalBossPattern): void {
    if (pattern === this.pattern) return
    this.pattern = pattern
    this.kicks = 0
    this.armedUntil = -Infinity
  }

  private command(view: FinalBossEncounterView, kind: FinalBossCommand['kind'], strength: number): FinalBossCommand {
    this.sequence += 1
    return { id: `music:${view.epoch}:${this.sequence}:${kind}`, kind, atSec: view.simTime, strength, generation: view.epoch }
  }

  /**
   * The automatic reset, once per update. After a K.O. hold it waits for a safe boundary (or the longest hold); a fight that has timed out
   * without finish evidence is reset quietly at the next boundary, and at once at the hard limit. Never a K.O., never an attack while resetting.
   */
  tick(view: FinalBossEncounterView, status: Readonly<{ timedOut: boolean; hardTimedOut: boolean }> = { timedOut: false, hardTimedOut: false }): FinalBossCommand | null {
    const boundary = this.boundary
    this.boundary = false
    if (view.phase === 'resetting') { this.defeatedSince = null; return null }
    if (view.phase !== 'defeated') {
      this.defeatedSince = null
      if (status.hardTimedOut || (status.timedOut && boundary)) {
        this.resetReason = status.hardTimedOut ? 'timeout without finish evidence (hard limit)' : 'timeout without finish evidence, at a boundary'
        return this.command(view, 'reset', 1)
      }
      return null
    }
    this.defeatedSince ??= view.simTime
    const held = view.simTime - this.defeatedSince
    if (held < FINAL_BOSS_COORDINATOR.defeatedHoldSec) return null
    if (!boundary && held < FINAL_BOSS_COORDINATOR.defeatedMaxHoldSec) return null
    this.defeatedSince = null
    this.resetReason = boundary ? 'K.O. hold ended at a boundary' : 'K.O. hold ended (no boundary arrived)'
    return this.command(view, 'reset', 1)
  }

  plan(kind: FinalBossIntentKind, view: FinalBossEncounterView, energy: number, controls: Pick<FinalBossControls, 'projectileAmount'>, context: FinalBossPlanContext = FINAL_BOSS_OPEN_CONTEXT): FinalBossPlan {
    const policy = FINAL_BOSS_PATTERN_POLICIES[context.pattern]
    const gapScale = context.rest ? FINAL_BOSS_COORDINATOR.restGapFactor : 1
    const strength = finalBossClamp(0.5 + 0.5 * energy, 0, 1)
    const none: readonly FinalBossCommand[] = []
    const ignored = (reason: string): FinalBossPlan => ({ commands: none, cosmetics: NO_COSMETICS, outcome: 'ignored', reason })
    const cosmetic = (cosmeticKind: FinalBossCosmeticKind, amount: number, reason: string): FinalBossPlan => ({ commands: none, cosmetics: [{ kind: cosmeticKind, strength: amount }], outcome: 'cosmetic', reason })
    const accepted = (commands: readonly FinalBossCommand[], reason: string, cosmetics = NO_COSMETICS): FinalBossPlan => ({ commands, cosmetics, outcome: 'accepted', reason })
    const defeated = view.phase === 'defeated' || view.phase === 'resetting'
    const busy = view.activeAttack !== null || view.phase !== 'ready'
    const critical = view.bossHp <= FINAL_BOSS_ARMOR_THRESHOLDS.critical && view.bossHp > 0
    if (BOUNDARY_EVENTS.has(kind) || kind === 'section' || kind === 'drop') this.boundary = true
    this.setPattern(context.pattern)

    switch (kind) {
      case 'kick': {
        if (defeated) return ignored('boss defeated')
        if (view.simTime - this.lastAttackAt < policy.attackGapSec * gapScale) { this.counts.rateLimited += 1; return ignored('attack rate limit') }
        this.lastAttackAt = view.simTime
        if (critical && context.finishOpen) return accepted([this.command(view, 'finisher', strength)], 'finisher on a kick (armor critical, finish gate open)')
        const move = policy.kicks[this.kicks % policy.kicks.length]!
        this.kicks += 1
        return this.kickMove(move, view, strength, controls, accepted, cosmetic)
      }
      case 'snare': {
        if (defeated) return ignored('boss defeated')
        // A snare that lands on an active hit is only an accent: it must not start a second damaging exchange.
        if (busy) return cosmetic('accent', strength, 'snare coincident with an active attack')
        if (policy.snare === 'accent') return cosmetic('accent', strength, `${policy.label}: snare is an accent`)
        if (view.simTime - this.lastCounterAt < policy.counterGapSec * gapScale) { this.counts.rateLimited += 1; return ignored('counter rate limit') }
        this.lastCounterAt = view.simTime
        if (policy.snare === 'counter-arm') this.armedUntil = view.simTime + FINAL_BOSS_COORDINATOR.answerWindowSec
        return accepted([this.command(view, 'boss-counter', strength)], policy.snare === 'counter-arm' ? 'snare: counter (a kick answers it)' : 'snare: counter')
      }
      case 'transient': return defeated ? ignored('boss defeated') : cosmetic('spark', finalBossClamp(strength * policy.sparkBoost, 0, 1), 'transient: sparks only')
      case 'beat': return cosmetic('beat', strength, 'beat: idle bob')
      case 'downbeat': {
        const commands = defeated || busy || policy.downbeat === 'pulse' ? none : [this.command(view, 'charge', 0.6)]
        return { commands, cosmetics: [{ kind: 'downbeat', strength }], outcome: commands.length ? 'accepted' : 'cosmetic', reason: policy.downbeat === 'pulse' ? 'downbeat: platform pulse' : 'downbeat: platform pulse and charge preparation' }
      }
      case 'bar':
      case 'phrase': {
        if (kind === 'bar') this.counts.bars += 1; else this.counts.phrases += 1
        if (!defeated && critical && context.finishOpen) return accepted([this.command(view, 'finisher', 1)], `finisher at the ${kind} boundary (armor critical, finish gate open)`)
        return cosmetic('accent', kind === 'bar' ? 0.35 : 0.55, `${kind} boundary noted`)
      }
      case 'section': {
        this.counts.sections += 1
        if (defeated) return ignored('boss defeated')
        return accepted(busy ? none : [this.command(view, 'charge', 1)], 'section change: build charge', [{ kind: 'accent', strength: 0.8 }])
      }
      case 'drop': {
        if (defeated) return ignored('boss defeated')
        if (view.simTime - this.lastDropAt < FINAL_BOSS_COORDINATOR.minDropGapSec) { this.counts.rateLimited += 1; return ignored('drop rate limit') }
        this.lastDropAt = view.simTime
        this.lastAttackAt = view.simTime
        // A critical on a boss with 16 HP or less would leave it standing at zero; the finisher is the move that ends the fight, and only with the gate.
        const finisher = critical && context.finishOpen
        if (!finisher) this.lastCriticalAt = view.simTime
        return accepted([this.command(view, finisher ? 'finisher' : 'critical', 1)], finisher ? 'drop: finisher (armor critical, finish gate open)' : 'drop: critical')
      }
    }
  }

  private kickMove(
    move: FinalBossKickMove,
    view: FinalBossEncounterView,
    strength: number,
    controls: Pick<FinalBossControls, 'projectileAmount'>,
    accepted: (commands: readonly FinalBossCommand[], reason: string) => FinalBossPlan,
    cosmetic: (kind: FinalBossCosmeticKind, amount: number, reason: string) => FinalBossPlan,
  ): FinalBossPlan {
    const policy = FINAL_BOSS_PATTERN_POLICIES[this.pattern]
    switch (move) {
      case 'beam': {
        const returnFire = policy.returnFireSec > 0 && view.simTime - this.lastCounterAt <= policy.returnFireSec
        return accepted([this.command(view, 'player-beam', returnFire ? 1 : strength)], returnFire ? `${policy.label}: kick returns fire on the counter` : `${policy.label}: kick fires the beam`)
      }
      case 'volley': return accepted([this.command(view, 'player-projectile', controls.projectileAmount)], `${policy.label}: kick fires the volley`)
      case 'weak-beam': return accepted([this.command(view, 'player-beam', 0.4)], `${policy.label}: thin beam (nothing to answer)`)
      case 'answer': {
        const answered = view.simTime <= this.armedUntil
        this.armedUntil = -Infinity
        return answered ? accepted([this.command(view, 'player-beam', 1)], `${policy.label}: kick answers the counter with a strong beam`) : accepted([this.command(view, 'player-beam', 0.4)], `${policy.label}: thin beam (nothing to answer)`)
      }
      case 'charge': return accepted([this.command(view, 'charge', 0.5 + 0.1 * (this.kicks % policy.kicks.length))], `${policy.label}: kick charges the cannon`)
      case 'critical': {
        if (view.simTime - this.lastCriticalAt < policy.criticalGapSec) { this.counts.rateLimited += 1; return cosmetic('accent', strength, `${policy.label}: critical rate limit (accent only)`) }
        this.lastCriticalAt = view.simTime
        return accepted([this.command(view, 'critical', 1)], `${policy.label}: kick releases the critical`)
      }
    }
  }

  /** How many diamonds a Projectile Amount gives, for the diagnostic log. */
  static volleyDiamonds(projectileAmount: number): number { return finalBossVolleyCount(projectileAmount) }
}
const NO_COSMETICS: FinalBossPlan['cosmetics'] = Object.freeze([])
