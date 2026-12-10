import { finalBossClamp, type FinalBossControls } from './FinalBossDomain'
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

/** Starting values (seconds of simulation). The Phase 4 policy replaces them; they exist so the battle is predictable under manual Pattern. */
export const FINAL_BOSS_COORDINATOR = Object.freeze({
  minAttackGapSec: 0.3,
  minCounterGapSec: 0.5,
  minDropGapSec: 1,
  defeatedHoldSec: 1.2,
})

/**
 * Decides what each music intent does. Pattern `lock-on` (the only one): a kick fires the beam and the volley in turn (a finisher once the armor
 * is critical), a snare answers with the boss counter, a drop is a critical (or the finisher). Rhythm accents never deal damage. Strength scales
 * the look of an effect only; a volley's diamond count follows Projectile Amount. After the defeat hold the encounter resets by itself, so the
 * battle goes on for as long as the music does.
 */
export class FinalBossMusicCoordinator {
  private kicks = 0
  private sequence = 0
  private lastAttackAt = -Infinity
  private lastCounterAt = -Infinity
  private lastDropAt = -Infinity
  private defeatedSince: number | null = null
  readonly counts = { bars: 0, phrases: 0, sections: 0, rateLimited: 0 }

  reset(): void {
    this.kicks = 0
    this.lastAttackAt = this.lastCounterAt = this.lastDropAt = -Infinity
    this.defeatedSince = null
    this.counts.bars = this.counts.phrases = this.counts.sections = this.counts.rateLimited = 0
  }

  private command(view: FinalBossEncounterView, kind: FinalBossCommand['kind'], strength: number): FinalBossCommand {
    this.sequence += 1
    return { id: `music:${view.epoch}:${this.sequence}:${kind}`, kind, atSec: view.simTime, strength, generation: view.epoch }
  }

  /** The automatic reset after a defeat hold. Call once per update with the encounter's current state. */
  tick(view: FinalBossEncounterView): FinalBossCommand | null {
    if (view.phase !== 'defeated') { this.defeatedSince = null; return null }
    this.defeatedSince ??= view.simTime
    if (view.simTime - this.defeatedSince < FINAL_BOSS_COORDINATOR.defeatedHoldSec) return null
    this.defeatedSince = null
    return this.command(view, 'reset', 1)
  }

  plan(kind: FinalBossIntentKind, view: FinalBossEncounterView, energy: number, controls: Pick<FinalBossControls, 'projectileAmount'>): FinalBossPlan {
    const strength = finalBossClamp(0.5 + 0.5 * energy, 0, 1)
    const none: readonly FinalBossCommand[] = []
    const ignored = (reason: string): FinalBossPlan => ({ commands: none, cosmetics: NO_COSMETICS, outcome: 'ignored', reason })
    const cosmetic = (kind: FinalBossCosmeticKind, amount: number, reason: string): FinalBossPlan => ({ commands: none, cosmetics: [{ kind, strength: amount }], outcome: 'cosmetic', reason })
    const accepted = (commands: readonly FinalBossCommand[], reason: string, cosmetics = NO_COSMETICS): FinalBossPlan => ({ commands, cosmetics, outcome: 'accepted', reason })
    const defeated = view.phase === 'defeated' || view.phase === 'resetting'
    const busy = view.activeAttack !== null || view.phase !== 'ready'
    const critical = view.bossHp <= FINAL_BOSS_ARMOR_THRESHOLDS.critical

    switch (kind) {
      case 'kick': {
        if (defeated) return ignored('boss defeated')
        if (view.simTime - this.lastAttackAt < FINAL_BOSS_COORDINATOR.minAttackGapSec) { this.counts.rateLimited += 1; return ignored('attack rate limit') }
        this.lastAttackAt = view.simTime
        if (critical && view.bossHp > 0) return accepted([this.command(view, 'finisher', strength)], 'finisher on a kick (armor critical)')
        const volley = this.kicks % 2 === 1
        this.kicks += 1
        return accepted([this.command(view, volley ? 'player-projectile' : 'player-beam', volley ? controls.projectileAmount : strength)], volley ? 'kick: volley' : 'kick: beam')
      }
      case 'snare': {
        if (defeated) return ignored('boss defeated')
        // A snare that lands on an active hit is only an accent: it must not start a second damaging exchange.
        if (busy) return cosmetic('accent', strength, 'snare coincident with an active attack')
        if (view.simTime - this.lastCounterAt < FINAL_BOSS_COORDINATOR.minCounterGapSec) { this.counts.rateLimited += 1; return ignored('counter rate limit') }
        this.lastCounterAt = view.simTime
        return accepted([this.command(view, 'boss-counter', strength)], 'snare: counter')
      }
      case 'transient': return defeated ? ignored('boss defeated') : cosmetic('spark', strength, 'transient: sparks only')
      case 'beat': return cosmetic('beat', strength, 'beat: idle bob')
      case 'downbeat': {
        const commands = defeated || busy ? none : [this.command(view, 'charge', 0.6)]
        return { commands, cosmetics: [{ kind: 'downbeat', strength }], outcome: commands.length ? 'accepted' : 'cosmetic', reason: 'downbeat: platform pulse and charge preparation' }
      }
      case 'bar': this.counts.bars += 1; return cosmetic('accent', 0.35, 'bar boundary noted')
      case 'phrase': this.counts.phrases += 1; return cosmetic('accent', 0.55, 'phrase boundary noted')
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
        // A critical on a boss with 16 HP or less would leave it standing at zero; the finisher is the move that ends the fight.
        const finisher = critical && view.bossHp > 0
        return accepted([this.command(view, finisher ? 'finisher' : 'critical', 1)], finisher ? 'drop: finisher (armor critical)' : 'drop: critical')
      }
    }
  }

  /** How many diamonds a Projectile Amount gives, for the diagnostic log. */
  static volleyDiamonds(projectileAmount: number): number { return finalBossVolleyCount(projectileAmount) }
}
const NO_COSMETICS: FinalBossPlan['cosmetics'] = Object.freeze([])
