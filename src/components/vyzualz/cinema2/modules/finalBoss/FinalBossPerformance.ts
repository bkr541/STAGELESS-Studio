import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleParameterReadFacet } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import { FINAL_BOSS_DEFAULT_PATTERN, FINAL_BOSS_PATTERNS, type FinalBossPattern } from './FinalBossDomain'

/**
 * FINAL BOSS pattern authority (Phase 4): the scene-local integration of the shared pattern helpers, following LIL BOY. It owns no analysis, clock or
 * trigger of its own. Three things are kept apart and never written back to the saved settings:
 *
 *   1. the **authored** Pattern, Pattern Change and Trigger (what the user saved),
 *   2. the **base** pattern: the authored one, advanced through a seeded cycle by the Trigger while Pattern Change is on (`Cinema2MainframePatternController`),
 *   3. the **effective** pattern: the base, or the temporary override Auto Performance puts on stage for a build, a drop or the passage's feel
 *      (`Cinema2PatternAutoPerformance`), released back to the base afterwards.
 *
 * With Auto Performance on, `Cinema2PatternControlResolver` also chooses the effective Pattern Change and Trigger from the shared mood; without a
 * mood, a grid or a source it is exactly the saved values. A manual edit of the Pattern (even to the same value, by its edit revision) reselects at
 * once and cancels any override. The selection is held through a pause and through silence; an event that was already on screen at a resume,
 * a reselection or a reset is suppressed, so nothing replays.
 */
export interface FinalBossPerformanceInput {
  readonly frame: Readonly<Cinema2ModuleFrameReadContext>
  readonly parameters: Cinema2ModuleParameterReadFacet
  /** The shared beat clock's position. */
  readonly beat: number
  /** Transport verdicts from the guard. */
  readonly live: boolean
  readonly paused: boolean
  readonly silent: boolean
  readonly reset: boolean
  /** The build charge, 0..1 (the shared build progress, before Music Reactivity scaling). */
  readonly buildCharge: number
  readonly deltaSec: number
  /** Music Reactivity, 0..1: zero keeps Auto Performance from choosing anything. */
  readonly reactivity: number
  /** The identity of the music timeline, so a mood choice is repeatable per track. */
  readonly identity: string
}

export interface FinalBossPatternState {
  /** What is saved. */
  readonly authored: FinalBossPattern
  readonly savedPatternChange: boolean
  readonly savedTrigger: Cinema2AfterhoursTriggerId
  /** What the music or the user's trigger chose for Pattern Change and Trigger. */
  readonly effectivePatternChange: boolean
  readonly effectiveTrigger: Cinema2AfterhoursTriggerId
  readonly automatic: boolean
  /** The base pattern, and the pattern on stage. */
  readonly base: FinalBossPattern
  readonly effective: FinalBossPattern
  readonly override: 'build' | 'drop' | 'mood' | null
  /** True on the frame the effective pattern changed because of an explicit edit, a reset or a pause: show it at once. */
  readonly immediate: boolean
  /** True on the frame a Trigger event advanced the base pattern. */
  readonly advanced: boolean
  readonly triggerEventId: string | null
}

const PATTERN_VALUES = FINAL_BOSS_PATTERNS.map(pattern => pattern.value)
const isPattern = (value: unknown): value is FinalBossPattern => PATTERN_VALUES.some(entry => entry === value)

export class FinalBossPerformance {
  private readonly resolver = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<FinalBossPattern>
  private readonly auto = new Cinema2PatternAutoPerformance<FinalBossPattern>({
    buildPattern: 'critical',
    dropPattern: 'barrage',
    dropBeats: 8,
    mood: { options: { calm: ['lock-on', 'counterattack'], driving: ['crossfire', 'barrage', 'lock-on'], tense: ['counterattack', 'critical', 'knockout'], peak: ['barrage', 'critical', 'crossfire'] } },
  })
  private lastAuthored: FinalBossPattern | null = null
  private lastRevision: number | null = null
  private lastAutomatic = false
  private lastSavedChange = false
  private lastSavedTrigger: Cinema2AfterhoursTriggerId = 'bar4'
  private lastTimeSec: number | null = null
  private wasLive = false
  private suppressEvent: string | null = null
  private current: FinalBossPatternState

  constructor(sample: (index: number) => number = index => (index + 0.5) / PATTERN_VALUES.length) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, PATTERN_VALUES), FINAL_BOSS_DEFAULT_PATTERN)
    this.current = Object.freeze({
      authored: FINAL_BOSS_DEFAULT_PATTERN, savedPatternChange: false, savedTrigger: 'bar4', effectivePatternChange: false, effectiveTrigger: 'bar4', automatic: false,
      base: FINAL_BOSS_DEFAULT_PATTERN, effective: FINAL_BOSS_DEFAULT_PATTERN, override: null, immediate: true, advanced: false, triggerEventId: null,
    })
  }

  get state(): Readonly<FinalBossPatternState> { return this.current }

  reset(): void {
    this.resolver.reset()
    this.controller.reset()
    this.auto.reset()
    this.suppressEvent = null
    this.lastTimeSec = null
    this.wasLive = false
  }

  update(input: Readonly<FinalBossPerformanceInput>): Readonly<FinalBossPatternState> {
    const { frame, parameters, reset } = input
    const authored = isPattern(parameters.get('pattern')) ? (parameters.get('pattern') as FinalBossPattern) : FINAL_BOSS_DEFAULT_PATTERN
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    // An explicit edit, including the same value chosen again (its revision moves), reselects at once.
    const changed = this.lastAuthored !== null && (authored !== this.lastAuthored || revision !== this.lastRevision)
    const savedTrigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(trigger => trigger === parameters.get('trigger')) ?? 'bar4'
    const savedChange = parameters.get('patternChange') === true
    const automatic = parameters.get('autoPerformance') === true && input.reactivity > 0 && frame.transport?.sourcePresent === true && frame.mood != null && (input.live || input.paused)
    const controls = this.resolver.update({ saved: { patternChange: savedChange, trigger: savedTrigger }, mood: frame.mood, autoPerformance: automatic })

    const timeSec = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const resume = input.live && !this.wasLive
    const previousTime = reset || resume ? null : this.lastTimeSec
    const rawEvent = input.live || (input.silent && controls.trigger === 'drop') ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, previousTime) : null
    if (resume || changed) this.suppressEvent = rawEvent
    if (rawEvent !== null && rawEvent !== this.suppressEvent) this.suppressEvent = null
    const event = rawEvent === this.suppressEvent ? null : rawEvent
    const drop = input.live && !resume ? resolveCinema2AfterhoursTriggerEventIdentity(frame, 'drop', reset ? null : previousTime) : null
    const manual = changed || savedChange !== this.lastSavedChange || savedTrigger !== this.lastSavedTrigger || automatic !== this.lastAutomatic

    let base = this.current.base
    let effective = this.current.effective
    let override = this.current.override
    let immediate = false
    let advanced = false
    // The effective pattern is held through silence and a pause unless the user changes authority or a fresh drop arrives.
    const hold = (input.silent || input.paused) && !manual && !reset && drop === null
    if (!hold) {
      const selection = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: input.beat, reset, reselect: changed, triggerEventId: event })
      base = selection.activePattern
      advanced = selection.changed && !changed && !reset && event !== null && controls.patternChange
      const performance = this.auto.update({
        enabled: automatic, absoluteBeat: input.beat, buildCharge: input.silent ? 0 : input.buildCharge, dropEventId: drop, patternEdited: changed, reset,
        mood: frame.mood, deltaTimeSec: input.deltaSec, basePattern: base, patternChange: controls.patternChange, seed: input.identity,
      })
      effective = performance.pattern ?? base
      override = performance.pattern ? performance.reason : null
      // A manual edit, a reset, or any change made while paused shows at once; automatic changes are blended by the encounter's stance.
      immediate = reset || changed || input.paused
    }

    this.lastAuthored = authored
    this.lastRevision = revision
    this.lastAutomatic = automatic
    this.lastSavedChange = savedChange
    this.lastSavedTrigger = savedTrigger
    this.lastTimeSec = Number.isFinite(timeSec) ? timeSec : this.lastTimeSec
    this.wasLive = input.live
    this.current = Object.freeze({
      authored, savedPatternChange: savedChange, savedTrigger, effectivePatternChange: controls.patternChange, effectiveTrigger: controls.trigger, automatic,
      base, effective, override, immediate, advanced, triggerEventId: event,
    })
    return this.current
  }

  inspect() {
    return { ...this.resolver.inspect(), pattern: this.current }
  }
}
