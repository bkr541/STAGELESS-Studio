import type { Cinema2ModuleFrameReadContext } from '../Cinema2ModuleContracts'
import type { FinalBossEncounterView, FinalBossSignals } from './FinalBossAudio'
import type { FinalBossCommand } from './FinalBossEncounter'
import type { FinalBossPattern } from './FinalBossDomain'
import { FINAL_BOSS_PATTERN_POLICIES } from './FinalBossPatterns'

/** Authored battle accompaniment on the shared musical clock; these are commands, never fabricated drum detections. */
export class FinalBossBattleDirector {
  private lastBeat: number | null = null
  private bossTurn = false
  private sequence = 0
  private playerStep = 0
  private pattern: FinalBossPattern | null = null
  private buildId: string | null = null
  private release = false

  reset(): void {
    this.lastBeat = null
    this.bossTurn = false
    this.playerStep = 0
    this.pattern = null
    this.buildId = null
    this.release = false
  }

  updateBuild(frame: Readonly<Cinema2ModuleFrameReadContext>, live: boolean): void {
    if (!live) { this.buildId = null; this.release = false; return }
    const section = frame.audio?.structure.section
    const value = section?.available ? section.value : null
    const building = value?.type === 'build' || value?.type === 'preDrop'
    // A genuine transition out of the published build earns one release. A seek resets this history.
    if (this.buildId && value && value.id !== this.buildId && !building) this.release = true
    this.buildId = building ? value!.id : null
  }

  plan(input: { view: FinalBossEncounterView; beat: number; live: boolean; rest: boolean; build: number; pattern: FinalBossPattern; projectileAmount: number; finishOpen: boolean }): FinalBossCommand | null {
    const { view, beat } = input
    if (!input.live) { this.lastBeat = beat; return null }
    this.lastBeat ??= beat
    if (this.pattern !== input.pattern) { this.pattern = input.pattern; this.playerStep = 0 }
    if (view.phase !== 'ready' || view.activeAttack !== null || view.bossHp <= 0) return null
    const gap = input.rest ? 2 : input.build > 0.65 ? 0.5 : 1
    const finish = input.finishOpen && view.bossHp <= 25
    if (!this.release && !finish && beat - this.lastBeat < gap - 1e-6) return null
    let kind: FinalBossCommand['kind']
    let strength = 0.8
    if (finish) { kind = 'finisher'; strength = 1 }
    else if (this.release) { kind = 'critical'; strength = 1; this.release = false }
    else if (this.bossTurn) kind = 'boss-counter'
    else {
      const policy = FINAL_BOSS_PATTERN_POLICIES[input.pattern]
      const move = policy.kicks[this.playerStep++ % policy.kicks.length]!
      kind = move === 'volley' ? 'player-projectile' : move === 'critical' ? 'critical' : move === 'charge' ? 'charge' : 'player-beam'
      if (kind === 'player-projectile') strength = input.projectileAmount
    }
    const command: FinalBossCommand = { id: `score:${view.epoch}:${++this.sequence}:${kind}`, kind, atSec: view.simTime, generation: view.epoch, strength }
    this.note(command, beat)
    return command
  }

  /** Natural attacks restart the accompaniment's spacing; every hero shot reserves the enemy's next turn. */
  note(command: FinalBossCommand, beat: number): void {
    if (command.kind === 'reset') { this.reset(); return }
    if (!this.bossTurn || command.kind === 'boss-counter') this.lastBeat = beat
    this.bossTurn = command.kind !== 'boss-counter'
  }
}

/** Rekordbox UP is already normalized to build by Audio Intelligence. Its section progress is the ramp, not a confidence score. */
export function resolveFinalBossBuild(frame: Readonly<Cinema2ModuleFrameReadContext>, signals: FinalBossSignals, reactivity: number, live: boolean): number {
  if (!live || reactivity <= 0) return 0
  const section = frame.audio?.structure.section
  if (section?.available && section.value && (section.value.type === 'build' || section.value.type === 'preDrop')) {
    const progress = Math.max(0, Math.min(1, section.value.progress))
    return (0.15 + progress * 0.85) * reactivity
  }
  return Math.max(signals.build, signals.directorBuild)
}
