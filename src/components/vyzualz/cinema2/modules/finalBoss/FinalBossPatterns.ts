import type { FinalBossPattern } from './FinalBossDomain'

/**
 * FINAL BOSS combat programs (Phase 4), as data. A pattern decides what each kind of music event does to the Phase 2 encounter and how the two
 * characters stand while it plays, so choosing a pattern changes the attack mix and the poses, never only the colors or a random rate. The
 * numbers are starting values, tuned on synthetic fixtures; the interpreter is `FinalBossMusicCoordinator` in FinalBossAudio.ts.
 *
 * No pattern can fabricate an attack: every attack still needs a published music event, and every pattern respects the same attack gap, the
 * encounter's own queue and cooldowns, and the damage budget in FinalBossProgression.ts.
 */
export type FinalBossKickMove =
  /** A precision player beam. */
  | 'beam'
  /** A volley of diamonds (the count follows Projectile Amount). */
  | 'volley'
  /** The long white-core beam: exposes the core, displaces armor, leaves a localized impact. Never an instant kill. */
  | 'critical'
  /** Only charges the cannon (an accent): the kick is stored for a later release. */
  | 'charge'
  /** A thin beam, used when there is nothing to answer. */
  | 'weak-beam'
  /** A strong beam when the boss's counter is waiting to be answered, else a weak one. */
  | 'answer'

export type FinalBossSnareMove =
  /** The boss counter (the player blocks it). */
  | 'counter'
  /** The boss counter, and the next kick answers it with a stronger beam. */
  | 'counter-arm'
  /** Only an accent: the snare never starts an exchange. */
  | 'accent'

/** How the characters stand while a pattern is on stage. Blended toward over about a third of a second, in simulation time. */
export interface FinalBossStance {
  /** Armor ring turning speed in radians per second (negative counter-rotates). Scaled by Motion. */
  readonly plateSpin: number
  /** 0..1: how far the armor plates stand open from the hull (a shield held out). Scaled by Motion. */
  readonly guard: number
  /** 0..1: how exposed and bright the boss core burns while idle. */
  readonly core: number
  /** 0..1: the robot's cannon held ready (a resting charge glow). */
  readonly aim: number
  /** 0..1: resting light along the platform edges and pillars. */
  readonly platform: number
}

export interface FinalBossPatternPolicy {
  readonly value: FinalBossPattern
  readonly label: string
  readonly summary: string
  readonly stance: FinalBossStance
  /** Seconds of simulation between two attacks started by this pattern, and between two counters, and between two critical-class attacks. */
  readonly attackGapSec: number
  readonly counterGapSec: number
  readonly criticalGapSec: number
  /** The moves a run of kicks walks through, in order, repeating. */
  readonly kicks: readonly FinalBossKickMove[]
  readonly snare: FinalBossSnareMove
  /** A kick within this many seconds of the boss's counter is a full-strength return fire (0 for none). Call and response. */
  readonly returnFireSec: number
  /** Transient sparks per hit relative to the base count (a barrage throws more). */
  readonly sparkBoost: number
  /** What a downbeat does while idle. */
  readonly downbeat: 'charge' | 'pulse'
}

const policy = (value: FinalBossPatternPolicy): FinalBossPatternPolicy => Object.freeze(value)
const stance = (plateSpin: number, guard: number, core: number, aim: number, platform: number): FinalBossStance => Object.freeze({ plateSpin, guard, core, aim, platform })

export const FINAL_BOSS_PATTERN_POLICIES: Readonly<Record<FinalBossPattern, FinalBossPatternPolicy>> = Object.freeze({
  'lock-on': policy({
    value: 'lock-on', label: 'Lock On',
    summary: 'The player tracks the boss: every eligible kick fires one precision beam. The outer armor ring counter-rotates slowly.',
    stance: stance(-0.35, 0.1, 0.1, 0.12, 0.1),
    attackGapSec: 0.3, counterGapSec: 0.5, criticalGapSec: 1,
    kicks: ['beam'], snare: 'counter', returnFireSec: 0, sparkBoost: 1, downbeat: 'charge',
  }),
  crossfire: policy({
    value: 'crossfire', label: 'Crossfire',
    summary: 'Call and response: a kick is the player beam, a snare is the boss counter on the shield. The armor stands open as a shield.',
    stance: stance(0.12, 0.85, 0.2, 0.2, 0.2),
    attackGapSec: 0.3, counterGapSec: 0.35, criticalGapSec: 1,
    kicks: ['beam'], snare: 'counter', returnFireSec: 2, sparkBoost: 1, downbeat: 'pulse',
  }),
  counterattack: policy({
    value: 'counterattack', label: 'Counterattack',
    summary: 'The boss answers a snare with the counter; the player blocks, and the next kick answers with a stronger beam. A kick with nothing to answer is only a thin beam.',
    stance: stance(0.05, 0.55, 0.3, 0.1, 0.3),
    attackGapSec: 0.5, counterGapSec: 0.5, criticalGapSec: 1,
    kicks: ['answer'], snare: 'counter-arm', returnFireSec: 0, sparkBoost: 1, downbeat: 'charge',
  }),
  barrage: policy({
    value: 'barrage', label: 'Barrage',
    summary: 'Driving fire: kicks alternate the diamond volley and a short beam, close together. Snares and transients are only accents and sparks.',
    stance: stance(1.1, 0.25, 0.15, 0.4, 0.45),
    attackGapSec: 0.22, counterGapSec: 0.6, criticalGapSec: 1,
    kicks: ['volley', 'beam'], snare: 'accent', returnFireSec: 0, sparkBoost: 1.6, downbeat: 'pulse',
  }),
  critical: policy({
    value: 'critical', label: 'Critical',
    summary: 'Build and release: three kicks only charge the cannon, the fourth fires the long white-core beam with the core exposed and the armor displaced. Not an instant kill.',
    stance: stance(0.02, 1, 0.85, 0.45, 0.35),
    attackGapSec: 0.25, counterGapSec: 0.6, criticalGapSec: 1.4,
    kicks: ['charge', 'charge', 'charge', 'critical'], snare: 'accent', returnFireSec: 0, sparkBoost: 1, downbeat: 'charge',
  }),
  knockout: policy({
    value: 'knockout', label: 'Knockout',
    summary: 'The finishing stance: the core is open and the armor spread. Only a valid finish gate executes the K.O.; until then a kick builds toward a strong preview of a near-final attack that cannot take the last HP.',
    stance: stance(0, 0.8, 1, 0.6, 0.55),
    attackGapSec: 0.35, counterGapSec: 0.6, criticalGapSec: 1.4,
    kicks: ['beam', 'beam', 'critical'], snare: 'accent', returnFireSec: 0, sparkBoost: 1.2, downbeat: 'charge',
  }),
})

export const FINAL_BOSS_PATTERN_IDS: readonly FinalBossPattern[] = Object.freeze(Object.keys(FINAL_BOSS_PATTERN_POLICIES) as FinalBossPattern[])

/** Stance of the neutral arena (no pattern is on stage): the Phase 1 composition. */
export const FINAL_BOSS_NEUTRAL_STANCE: FinalBossStance = stance(0, 0, 0, 0, 0)
