import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { readCinema2TypedModelContent, type Cinema2TypedModelContentValue } from '../../model/Cinema2TypedModelContent'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import { TYPEPOP_PALETTE, TYPEPOP_PATTERNS, TYPEPOP_PRESET_KEY, typepopPatternWeights, type TypepopColor, type TypepopPattern } from './TypepopDomain'
import { TYPEPOP_MUSICAL_AUTHORING } from './TypepopMusicalAuthoring'

const RESPONSE_KEYS = ['sub', 'bass', 'mid', 'high', 'air', 'energy', 'vocal', 'build', 'impact', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'section', 'drop'] as const

const AUTO_HOLD_BEATS = 16

/** TYPEPOP's music and transport state: what is on stage, the beat clock, the pattern in play and the resolved musical channels. */
export class TypepopPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly resolver = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<TypepopPattern>
  private readonly auto = new Cinema2PatternAutoPerformance<TypepopPattern>({ buildPattern: 'cascade', dropPattern: 'shockwave', dropBeats: 8, mood: { options: { calm: ['breathe', 'typewriter', 'vortex'], driving: ['pistons', 'equalizer', 'shockwave'], tense: ['cascade', 'vortex', 'sparks'], peak: ['shockwave', 'equalizer', 'sparks'] } } })
  private identity = ''; private lastTime: number | null = null; private lastBeat: number | null = null; private lastPattern: TypepopPattern | null = null; private wasPlaying = false
  private switchBeat = 0; private lastTimestamp: number | null = null; private lastRevision: number | null = null; private lastAuto = false; private suppressEvent: string | null = null; private lastSavedChange = false; private lastSavedTrigger: Cinema2AfterhoursTriggerId = 'bar4'
  private fromWeights: readonly number[] | undefined
  private params: Cinema2ModuleParameterReadFacet | null = null
  private manualChapter: string | null = null
  private audioResponse: Record<string, number> = {}
  previousPattern: TypepopPattern = 'pistons'; patternBlend = 1; pattern: TypepopPattern = 'pistons'; basePattern: TypepopPattern = 'pistons'
  phase = 0
  /** Seconds the wall may animate this frame; zero while paused or locked off. */
  delta = 0
  /** True while Auto Performance is choosing; the wall then moves in longer, smoother strokes. */
  automatic = false
  /** True while music drives the wall. Held through pause; false with no source or zero reactivity. */
  listening = false
  musical: MusicalPerformance | null = null
  content: Cinema2TypedModelContentValue = { kind: 'text', lines: ['TYPE', 'POP'], font: 'stageless', key: 'text:stageless:TYPE\nPOP' }

  constructor(sample: (i: number) => number = i => i / TYPEPOP_PATTERNS.length) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, TYPEPOP_PATTERNS.map(p => p.value)), 'pistons')
  }

  n(key: string, fallback: number, min = 0, max = 1) { const v = this.params?.get(key); return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback }
  text(key: string, fallback: string) { const v = this.params?.get(key); return typeof v === 'string' ? v : fallback }
  color(key: TypepopColor): readonly number[] { const v = this.params?.get(`${key}-color`); return Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? v : TYPEPOP_PALETTE[key] }
  get safety() { const value = this.text('motion-safety', 'full'); return value === 'lockoff' ? 0 : value === 'reduced' ? .45 : 1 }
  get weights() { return typepopPatternWeights(this.pattern, this.previousPattern, this.patternBlend, this.fromWeights) }
  /** Musical channels resolved by choreography. At pause the last values are held. */
  get response() { return this.audioResponse }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    this.params = parameters
    this.content = readCinema2TypedModelContent(parameters)
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const active = frame.transport?.playing === true && frame.transport.animationActive && !frame.transport.paused
    const idle = !frame.transport?.sourcePresent && !frame.transport?.paused
    const delta = Math.min(.1, Math.max(0, idle && this.lastTimestamp !== null ? (frame.timestampMs - this.lastTimestamp) / 1000 : frame.deltaTimeSec))
    this.lastTimestamp = frame.timestampMs
    this.delta = (active || idle) && this.safety > 0 ? delta : 0
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - .035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) { this.clock.reset(); this.resolver.reset(); this.controller.reset(); this.auto.reset(); this.lastBeat = null; this.switchBeat = 0; this.phase = 0; this.suppressEvent = null; this.patternBlend = 1; this.fromWeights = undefined; this.manualChapter = null }
    const bpmSync = parameters.get('bpm-sync') !== false && frame.transport?.bpmSync !== false
    const timingFrame = { ...frame, deltaTimeSec: active || idle ? delta : 0, ...(frame.transport ? { transport: { ...frame.transport, animationActive: active || idle } } : {}) }
    const beat = this.clock.update(timingFrame, bpmSync, 100).beats
    const authored = TYPEPOP_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'pistons'
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    const changed = this.lastPattern !== null && (authored !== this.lastPattern || revision !== this.lastRevision)
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t => t === parameters.get('trigger')) ?? 'bar4'
    const savedChange = parameters.get('pattern-change') === true
    const reactivity = this.n('reactivity', .8)
    const automatic = parameters.get('auto-performance') === true && reactivity > 0 && frame.transport?.sourcePresent === true && frame.mood != null && (active || frame.transport.paused)
    this.automatic = automatic
    const controls = this.resolver.update({ saved: { patternChange: savedChange, trigger }, mood: frame.mood, autoPerformance: automatic })
    const silence = automatic && (frame.mood?.silence ?? 0) > .5
    if (active || reset || !frame.transport?.paused || reactivity === 0) {
      for (const key of RESPONSE_KEYS) this.audioResponse[key] = active && reactivity > 0 ? this.n(key, 0) : 0
      this.listening = active && reactivity > 0
    }
    const resume = active && !this.wasPlaying
    const rawEvent = active && (!silence || controls.trigger === 'drop') ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset || resume ? null : this.lastTime) : null
    if (resume) this.suppressEvent = rawEvent
    if (rawEvent !== null && rawEvent !== this.suppressEvent) this.suppressEvent = null
    const event = rawEvent === this.suppressEvent ? null : rawEvent
    const drop = active && !resume ? resolveCinema2AfterhoursTriggerEventIdentity(frame, 'drop', reset ? null : this.lastTime) : null
    const manual = changed || savedChange !== this.lastSavedChange || trigger !== this.lastSavedTrigger || automatic !== this.lastAuto
    const hold = (silence || frame.transport?.paused === true) && !manual && !reset && !drop
    const musical = frame.audio ? resolveMusicalPerformance(frame, TYPEPOP_MUSICAL_AUTHORING, TYPEPOP_PRESET_KEY, automatic, bpmSync) : null
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (changed && this.musical) this.manualChapter = this.musical.chapterId
    if (!hold) {
      this.basePattern = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: changed, triggerEventId: event }).activePattern
      const override = this.auto.update({ enabled: automatic, absoluteBeat: beat, buildCharge: silence ? 0 : this.n('build', 0), dropEventId: drop, patternEdited: changed, reset, mood: frame.mood, deltaTimeSec: delta, basePattern: this.basePattern, patternChange: controls.patternChange, seed: identity })
      const scored = this.musical && this.musical.chapterId !== this.manualChapter ? TYPEPOP_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
      const next = scored ?? override.pattern ?? this.basePattern
      if (changed && next === this.pattern) { this.patternBlend = 1; this.fromWeights = undefined }
      // Auto Performance lets a pattern play out for four bars so its movement completes; only a drop, or the user, cuts in sooner.
      const settling = automatic && !manual && !reset && override.reason !== 'drop' && Math.abs(beat - this.switchBeat) < AUTO_HOLD_BEATS
      if (next !== this.pattern && !settling) {
        this.switchBeat = beat
        this.fromWeights = typepopPatternWeights(this.pattern, this.previousPattern, this.patternBlend, this.fromWeights)
        this.previousPattern = this.pattern; this.pattern = next
        // Automatic changes blend over 400 ms; an explicit selection is immediate, also while paused.
        this.patternBlend = reset || changed || (!active && !idle) || this.safety === 0 ? 1 : 0
      }
    }
    if (this.lastBeat !== null && this.safety > 0 && (active || idle)) {
      this.phase += Math.max(0, Math.min(1, beat - this.lastBeat)) * (active ? 1 : .5)
      this.patternBlend = Math.min(1, this.patternBlend + delta * (automatic ? .8 : 2.5)); if (this.patternBlend === 1) this.fromWeights = undefined
    }
    this.lastRevision = revision; this.lastAuto = automatic; this.lastSavedChange = savedChange; this.lastSavedTrigger = trigger
    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPattern = authored; this.wasPlaying = active
  }

  inspect() { return { ...this.resolver.inspect(), activePattern: this.pattern, basePattern: this.basePattern, patternBlend: this.patternBlend, phase: this.phase, listening: this.listening, contentKind: this.content.kind, musical: this.musical, response: { ...this.audioResponse } } }
}
