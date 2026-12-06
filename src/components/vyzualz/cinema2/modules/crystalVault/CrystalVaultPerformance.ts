import { Cinema2PatternEventLatch } from '../../conductor/Cinema2PatternEventLatch'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { CRYSTAL_VAULT_PALETTE, CRYSTAL_VAULT_PATTERNS, crystalVaultPatternWeights, crystalVaultProgram, type CrystalVaultColor, type CrystalVaultPattern } from './CrystalVaultDomain'

const RESPONSE_KEYS = ['sub', 'bass', 'mid', 'high', 'air', 'energy', 'vocal', 'build', 'impact', 'kick', 'snare', 'downbeat', 'phrase', 'drop', 'bar', 'section'] as const

/** CRYSTAL VAULT's music and transport state: the beat clock, the pattern programs and their blends, and the resolved musical channels. */
export class CrystalVaultPerformance {
  private readonly drops = new Cinema2PatternEventLatch<'drop'>()
  private readonly clock = new Cinema2BeatClock()
  private readonly resolver = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<CrystalVaultPattern>
  private readonly auto = new Cinema2PatternAutoPerformance<CrystalVaultPattern>({ buildPattern: 'spiral-charge', dropPattern: 'core-release', dropBeats: 6, mood: { options: { calm: ['resonance', 'containment'], driving: ['circuit-chase', 'spiral-charge', 'containment'], tense: ['spiral-charge', 'core-release'], peak: ['split-poles', 'core-release', 'circuit-chase'] } } })
  private identity = ''; private lastTime: number | null = null; private lastBeat: number | null = null; private lastPattern: CrystalVaultPattern | null = null; private wasPlaying = false
  private lastTimestamp: number | null = null; private lastRevision: number | null = null; private lastAuto = false; private suppressEvent: string | null = null; private lastSavedChange = false; private lastSavedTrigger: Cinema2AfterhoursTriggerId = 'bar4'
  previousPattern: CrystalVaultPattern = 'containment'; patternBlend = 1; private fromWeights: readonly number[] | undefined
  private params: Cinema2ModuleParameterReadFacet | null = null
  phase = 0; routePhase = 0; pattern: CrystalVaultPattern = 'containment'; basePattern: CrystalVaultPattern = 'containment'
  time = 0; epoch = 0
  musicPresent = false
  private idle = false
  private audioResponse: Record<string, number> = {}

  constructor(sample: (i: number) => number = i => i / CRYSTAL_VAULT_PATTERNS.length) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, CRYSTAL_VAULT_PATTERNS.map(p => p.value)), 'containment')
  }

  n(key: string, fallback: number, min = 0, max = 1) { const v = this.params?.get(key); return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback }
  text(key: string, fallback: string) { const v = this.params?.get(key); return typeof v === 'string' ? v : fallback }
  on(key: string) { return this.params?.get(key) !== false }
  color(key: CrystalVaultColor): readonly number[] { const v = this.params?.get(key); return Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? v : CRYSTAL_VAULT_PALETTE[key] }
  get motion(): 'full' | 'reduced' | 'lockoff' { const value = this.text('motion-safety', 'full'); return value === 'lockoff' ? 'lockoff' : value === 'reduced' ? 'reduced' : 'full' }
  get safety() { return this.motion === 'lockoff' ? 0 : this.motion === 'reduced' ? .5 : 1 }
  get weights() { return crystalVaultPatternWeights(this.pattern, this.previousPattern, this.patternBlend, this.fromWeights) }
  get program() { return crystalVaultProgram(this.weights) }
  get running() { return this.wasPlaying || this.idle }
  get musicActive() { return this.wasPlaying }
  /** Musical channels resolved by choreography. At pause the last values are held. */
  get response() { return this.audioResponse }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    this.params = parameters; this.musicPresent = frame.transport?.sourcePresent === true
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const active = frame.transport?.playing === true && frame.transport.animationActive && !frame.transport.paused
    const idle = !frame.transport?.sourcePresent && !frame.transport?.paused
    this.idle = idle
    const delta = Math.min(.1, Math.max(0, idle && this.lastTimestamp !== null ? (frame.timestampMs - this.lastTimestamp) / 1000 : frame.deltaTimeSec))
    this.lastTimestamp = frame.timestampMs
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - .035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) { this.epoch++; this.clock.reset(); this.resolver.reset(); this.drops.reset(); this.controller.reset(); this.auto.reset(); this.lastBeat = null; this.phase = 0; this.time = 0; this.routePhase = 0; this.suppressEvent = null; this.patternBlend = 1; this.fromWeights = undefined }
    const timingFrame = { ...frame, deltaTimeSec: active || idle ? delta : 0, ...(frame.transport ? { transport: { ...frame.transport, animationActive: active || idle } } : {}) }
    const beat = this.clock.update(timingFrame, parameters.get('bpm-sync') !== false && frame.transport?.bpmSync !== false, 120).beats
    const authored = CRYSTAL_VAULT_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'containment'
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    const changed = this.lastPattern !== null && (authored !== this.lastPattern || revision !== this.lastRevision)
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t => t === parameters.get('trigger')) ?? 'bar4'
    const savedChange = parameters.get('pattern-change') === true
    const reactivity = this.n('reactivity', .75)
    const automatic = parameters.get('auto-performance') === true && reactivity > 0 && frame.transport?.sourcePresent === true && frame.mood != null && (active || frame.transport.paused)
    const controls = this.resolver.update({ saved: { patternChange: savedChange, trigger }, mood: frame.mood, autoPerformance: automatic })
    const silence = automatic && (frame.mood?.silence ?? 0) > .5
    if (active || reset || !frame.transport?.paused || reactivity === 0) for (const key of RESPONSE_KEYS) this.audioResponse[key] = active && reactivity > 0 ? this.n(key, 0) : 0
    if (!frame.transport?.paused || reset) this.audioResponse.silence = reactivity > 0 ? (frame.mood?.silence ?? 0) : 0
    const resume = active && !this.wasPlaying
    const rawEvent = active && (!silence || controls.trigger === 'drop') ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset || resume ? null : this.lastTime) : null
    if (resume) this.suppressEvent = rawEvent
    if (rawEvent !== null && rawEvent !== this.suppressEvent) this.suppressEvent = null
    const event = rawEvent === this.suppressEvent ? null : rawEvent
    const candidateDrop = active && !resume ? resolveCinema2AfterhoursTriggerEventIdentity(frame, 'drop', reset ? null : this.lastTime) : null
    const drop = this.drops.observe('drop', candidateDrop) ? candidateDrop : null
    const manual = changed || savedChange !== this.lastSavedChange || trigger !== this.lastSavedTrigger || automatic !== this.lastAuto
    // Keep the current effective pattern through silence or pause, unless the user changes authority or a fresh drop arrives.
    const hold = this.safety === 0 && !changed && !reset ? true : (silence || frame.transport?.paused === true) && !manual && !reset && !drop
    if (!hold) {
      this.basePattern = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: changed, triggerEventId: event }).activePattern
      const override = this.auto.update({ enabled: automatic, absoluteBeat: beat, buildCharge: silence ? 0 : this.n('build', 0), dropEventId: drop, patternEdited: changed, reset, mood: frame.mood, deltaTimeSec: delta, basePattern: this.basePattern, patternChange: controls.patternChange, seed: identity })
      const next = override.pattern ?? this.basePattern
      if (changed && next === this.pattern) { this.patternBlend = 1; this.fromWeights = undefined }
      if (next !== this.pattern) {
        this.fromWeights = crystalVaultPatternWeights(this.pattern, this.previousPattern, this.patternBlend, this.fromWeights)
        this.previousPattern = this.pattern; this.pattern = next
        // Automatic changes catch up over 400 ms; an explicit selection is immediate (also while paused, where it previews at once).
        this.patternBlend = reset || changed || (!active && !idle) || this.safety === 0 ? 1 : 0
      }
    }
    if (this.lastBeat !== null && this.safety > 0 && (active || idle)) {
      const beatDelta = Math.max(0, Math.min(1, beat - this.lastBeat))
      this.phase += beatDelta * (active ? 1 : .6); this.time += delta; this.routePhase = (this.routePhase + beatDelta * .25) % 1
      this.patternBlend = Math.min(1, this.patternBlend + delta * 2.5); if (this.patternBlend === 1) this.fromWeights = undefined
    }
    this.lastRevision = revision; this.lastAuto = automatic; this.lastSavedChange = savedChange; this.lastSavedTrigger = trigger
    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPattern = authored; this.wasPlaying = active
  }

  inspect() { return { ...this.resolver.inspect(), activePattern: this.pattern, basePattern: this.basePattern, patternBlend: this.patternBlend, phase: this.phase, time: this.time, epoch: this.epoch, response: { ...this.audioResponse }, program: this.program } }
}
