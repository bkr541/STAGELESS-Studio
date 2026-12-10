import { type FinalBossPreviewMove } from './FinalBossDomain'
import type { FinalBossCommand } from './FinalBossEncounter'
import type { FinalBossCommandKind } from './FinalBossCombat'

/**
 * The manual visual-review adapter. It is a scripted list of synthetic commands behind the Preview Combat toggle: it feeds the same encounter
 * the later phases will feed, and never draws or simulates anything itself. The scripts are not musical: no audio, no beat, no Pattern Change.
 *
 * Every script is a loop of commands at times relative to the loop start. The full cycle takes the boss from full armor through the exposed and
 * critical stages to a finisher, a defeat hold and a reset; each isolated move repeats one mechanic and resets the encounter afterwards so its
 * health never runs out. Times are simulation seconds.
 */
export interface FinalBossPreviewStep { readonly atSec: number; readonly kind: FinalBossCommandKind; readonly strength?: number }
export interface FinalBossPreviewScript { readonly loopSec: number; readonly steps: readonly FinalBossPreviewStep[] }

const step = (atSec: number, kind: FinalBossCommandKind, strength?: number): FinalBossPreviewStep => Object.freeze({ atSec, kind, strength })

/**
 * The script for a move, or null for Idle (the encounter just breathes). Every projectile volley is fired at the driver's `volley` strength
 * (Projectile Amount, 0..1): one diamond at zero, three at full.
 *
 * Full Cycle damage: three beams (24), three criticals (48) and two volleys (8 to 24) leave the boss at 4 to 20 HP, always inside the critical
 * armor stage, so the finisher is authorized whatever the volley size. A counter never changes the boss.
 */
export function finalBossPreviewScript(move: FinalBossPreviewMove): FinalBossPreviewScript | null {
  switch (move) {
    case 'idle': return null
    case 'beam': return Object.freeze({ loopSec: 1.5, steps: Object.freeze([step(0.1, 'player-beam'), step(1.2, 'reset')]) })
    case 'projectile': return Object.freeze({ loopSec: 1.5, steps: Object.freeze([step(0.1, 'player-projectile'), step(1.2, 'reset')]) })
    case 'counter': return Object.freeze({ loopSec: 1.2, steps: Object.freeze([step(0.1, 'boss-counter')]) })
    case 'impact': return Object.freeze({ loopSec: 1.5, steps: Object.freeze([step(0.1, 'critical'), step(1.2, 'reset')]) })
    case 'defeat': return Object.freeze({
      loopSec: 8,
      steps: Object.freeze([
        step(0.4, 'critical'), step(1.4, 'critical'), step(2.4, 'critical'), step(3.4, 'critical'), step(4.4, 'critical'),
        step(5.6, 'finisher'), step(6.9, 'reset'),
      ]),
    })
    default: return Object.freeze({
      loopSec: 14,
      steps: Object.freeze([
        step(0.5, 'player-beam'), step(1.5, 'player-projectile'), step(2.6, 'player-beam'), step(3.6, 'boss-counter'),
        step(4.7, 'critical'), step(5.9, 'player-projectile'), step(7.0, 'player-beam'), step(8.1, 'critical'),
        step(9.3, 'boss-counter'), step(10.4, 'critical'), step(11.8, 'finisher'), step(13.4, 'reset'),
      ]),
    })
  }
}

const NO_COMMANDS: readonly FinalBossCommand[] = Object.freeze([])

/** Walks a script along the encounter's simulation time and hands out each command exactly once, with a stable id. */
export class FinalBossPreviewDriver {
  private emittedUntil = 0
  readonly script: FinalBossPreviewScript | null

  /** 0..1 strength of every projectile volley; it may change while the script runs and applies to the volleys that have not been issued yet. */
  volley = 0.5

  constructor(readonly move: FinalBossPreviewMove) {
    this.script = finalBossPreviewScript(move)
  }

  /** Commands due in the simulation interval (previous call, `untilSec`]. Returns an empty list for Idle. */
  commandsUntil(untilSec: number): readonly FinalBossCommand[] {
    const script = this.script
    if (!script || !(untilSec > this.emittedUntil)) return NO_COMMANDS
    const from = this.emittedUntil
    this.emittedUntil = untilSec
    let out: FinalBossCommand[] | null = null
    for (let loop = Math.floor(from / script.loopSec); loop <= Math.floor(untilSec / script.loopSec); loop += 1) {
      for (let index = 0; index < script.steps.length; index += 1) {
        const entry = script.steps[index]!
        const atSec = loop * script.loopSec + entry.atSec
        if (atSec > from && atSec <= untilSec) (out ??= []).push({ id: `${this.move}:${loop}:${index}`, kind: entry.kind, atSec, strength: entry.kind === 'player-projectile' ? this.volley : entry.strength })
      }
    }
    return out ?? NO_COMMANDS
  }
}
