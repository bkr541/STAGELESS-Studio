import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import { cinema2TextClockSec, cinema2TextTransitionsEnabled } from '../Cinema2TextChangeTransition'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { WORD_SALAD_PALETTE, WORD_SALAD_PATTERNS, wordSaladLines, wordSaladTextError, type WordSaladPattern } from './WordSaladGeometry'

export class WordSaladPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly resolver = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<WordSaladPattern>
  private readonly auto = new Cinema2PatternAutoPerformance<WordSaladPattern>({
    buildPattern: 'halo', dropPattern: 'globe', dropBeats: 4,
    mood: { options: { calm: ['wave', 'halo'], driving: ['ribbons', 'helix'], tense: ['halo', 'vortex'], peak: ['globe', 'ribbons', 'vortex'] } },
  })
  private params: Cinema2ModuleParameterReadFacet | null = null
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastTimestamp: number | null = null
  private lastPattern: WordSaladPattern | null = null
  private lastRevision = -1
  private lastAuthority = ''
  private wasPlaying = false
  private suppressEvent: string | null = null
  phase = 0
  pattern: WordSaladPattern = 'globe'
  basePattern: WordSaladPattern = 'globe'
  previousPattern: WordSaladPattern = 'globe'
  patternBlend = 1
  textClockSec = 0
  animateText = false
  resetGeneration = 0

  constructor(sample: (i: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, WORD_SALAD_PATTERNS.map(p => p.value)), 'globe')
  }
  n(key: string, fallback: number, min = 0, max = 1): number {
    const v = this.params?.get(key)
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback
  }
  text(key: string, fallback: string): string { const v = this.params?.get(key); return typeof v === 'string' ? v : fallback }
  color(key: keyof typeof WORD_SALAD_PALETTE): readonly number[] {
    const v = this.params?.get(key)
    return Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? v : WORD_SALAD_PALETTE[key]
  }
  get lines() { return wordSaladLines(['text', 'line-2', 'line-3'].map(k => this.text(k, '')), this.text('line-mode', 'one')) }
  get textError() { return wordSaladTextError(this.lines.map(l => l.text)) }
  reset(): void {
    this.clock.reset(); this.resolver.reset(); this.controller.reset(); this.auto.reset()
    this.lastBeat = null; this.phase = 0; this.patternBlend = 1; this.suppressEvent = null; this.resetGeneration++
  }
  update({ frame, parameters }: Cinema2ModuleUpdateContext): void {
    this.params = parameters
    this.textClockSec = cinema2TextClockSec(frame); this.animateText = cinema2TextTransitionsEnabled(frame)
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId,
      frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const active = frame.transport ? frame.transport.playing && frame.transport.animationActive && !frame.transport.paused : frame.audio != null
    const idle = !frame.transport?.sourcePresent && !frame.transport?.paused
    const dt = Math.max(0, Math.min(.1, idle && this.lastTimestamp !== null ? (frame.timestampMs - this.lastTimestamp) / 1000 : frame.deltaTimeSec))
    const reset = identity !== this.identity || (this.lastTime !== null && (time < this.lastTime - .035 || time - this.lastTime > Math.max(1, dt * 6)))
    if (reset) this.reset()
    const timingFrame = { ...frame, deltaTimeSec: active || idle ? dt : 0,
      ...(frame.transport ? { transport: { ...frame.transport, animationActive: active || idle } } : {}) }
    const beat = this.clock.update(timingFrame, parameters.get('bpm-sync') !== false && frame.transport?.bpmSync !== false, 90).beats
    const authored = WORD_SALAD_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'globe'
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    const edited = this.lastPattern !== null && (authored !== this.lastPattern || revision !== this.lastRevision)
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t => t === parameters.get('trigger')) ?? 'bar4'
    const savedChange = parameters.get('pattern-change') === true
    const automatic = parameters.get('auto-performance') === true && this.n('reactivity', .75) > 0 && frame.mood != null && (active || frame.transport?.paused === true)
    const controls = this.resolver.update({ saved: { patternChange: savedChange, trigger }, mood: frame.mood, autoPerformance: automatic })
    const authority = JSON.stringify([savedChange, trigger, automatic])
    const authorityChanged = authority !== this.lastAuthority
    const resumed = active && !this.wasPlaying
    const silent = automatic && (frame.mood?.silence ?? 0) > .5
    const rawEvent = active && (!silent || controls.trigger === 'drop') ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset || resumed ? null : this.lastTime) : null
    if (reset || resumed || edited || authorityChanged) this.suppressEvent = rawEvent
    if (rawEvent !== null && rawEvent !== this.suppressEvent) this.suppressEvent = null
    const event = rawEvent === this.suppressEvent ? null : rawEvent
    const drop = active && !reset && !resumed ? resolveCinema2AfterhoursTriggerEventIdentity(frame, 'drop', this.lastTime) : null
    const hold = (silent || frame.transport?.paused === true) && !edited && !authorityChanged && !reset && !drop
    if (!hold) {
      this.basePattern = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange,
        trigger: controls.trigger, absoluteBeat: beat, reset, reselect: edited,
        triggerEventId: reset || resumed || edited || authorityChanged ? null : event }).activePattern
      const override = this.auto.update({ enabled: automatic, absoluteBeat: beat, buildCharge: silent ? 0 : this.n('build', 0),
        dropEventId: drop, patternEdited: edited || authorityChanged, reset, mood: frame.mood, deltaTimeSec: dt,
        basePattern: this.basePattern, patternChange: controls.patternChange, seed: identity })
      const next = override.pattern ?? this.basePattern
      if (next !== this.pattern) {
        this.previousPattern = this.pattern; this.pattern = next; this.patternBlend = edited || reset ? 1 : 0
      }
    }
    if (this.lastBeat !== null && (active || idle)) {
      this.phase += Math.max(0, Math.min(1, beat - this.lastBeat)) * this.n('speed', 1, .15, 2) * this.n('motion', .65) * (active ? 1 : .45)
      this.patternBlend = Math.min(1, this.patternBlend + dt * 2.5)
    }
    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastTimestamp = frame.timestampMs
    this.lastPattern = authored; this.lastRevision = revision; this.lastAuthority = authority; this.wasPlaying = active
  }
  inspect() {
    return { ...this.resolver.inspect(), activePattern: this.pattern, basePattern: this.basePattern, previousPattern: this.previousPattern,
      patternBlend: this.patternBlend, phase: this.phase, timing: this.clock.getState(), resetGeneration: this.resetGeneration,
      textLines: this.lines, textError: this.textError }
  }
}
