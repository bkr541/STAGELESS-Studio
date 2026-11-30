import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import {
  SUBSTATION_NO_EVENTS, SUBSTATION_PATTERN_IDS, SubstationChoreography,
  type SubstationControls, type SubstationEvents, type SubstationPattern, type SubstationSignals,
} from './SubstationChoreography'
import { substationNetwork } from './SubstationNetwork'

/** Default Energy Color #65DDF6. Color parameters are sRGB components (the Inspector shows them as hex); the scene linearizes them. */
export const SUBSTATION_DEFAULT_ENERGY_COLOR: Cinema2Color = Object.freeze([0x65 / 255, 0xdd / 255, 0xf6 / 255, 1]) as unknown as Cinema2Color

export interface SubstationLook {
  glow: Float32Array
  sectorLight: Float32Array
  energyColor: Cinema2Color
  master: number
  pattern: SubstationPattern
  energy: number
  drop: number
  beat?: number
  active?: boolean
  high?: number
  transient?: number
}

const EVENT_KEYS = ['kick', 'snare', 'beat', 'downbeat', 'bar', 'phrase', 'drop'] as const satisfies readonly (keyof SubstationEvents & Cinema2AfterhoursTriggerId)[]

/**
 * Per-frame adapter between the shared runtime and SUBSTATION's choreography. It owns no audio analysis: canonical events come from the
 * shared trigger-identity resolver (deduplicated by identity, so a frame that repeats an event never re-fires it), continuous signals come
 * from the manifest's choreography rules, and time comes from the shared beat clock (track beats with BPM Sync, a steady 120 BPM without).
 */
export class SubstationPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<SubstationPattern>
  readonly choreography = new SubstationChoreography(substationNetwork())
  private identity = ''
  private lastTime: number | null = null
  /** Recently seen canonical event identities per kind: a repeated or re-latched identity is never a new event. */
  private seen: Record<string, string[]> = {}
  private lastPattern: SubstationPattern = 'sector-relay'
  private lastKickBeat: number | null = null
  private dropUntilBeat = -Infinity
  private basePattern: SubstationPattern = 'sector-relay'
  look: SubstationLook

  constructor(sample: (index: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, [...SUBSTATION_PATTERN_IDS]), 'sector-relay')
    this.look = { glow: this.choreography.glow, sectorLight: this.choreography.sectorLight, energyColor: SUBSTATION_DEFAULT_ENERGY_COLOR, master: 1, pattern: 'sector-relay', energy: 0, drop: 0 }
  }

  reset(): void {
    this.clock.reset(); this.policy.reset(); this.controller.reset(); this.choreography.reset()
    this.lastTime = null; this.seen = {}; this.lastKickBeat = null; this.dropUntilBeat = -Infinity
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext): void {
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    // A new source, analysis, seek backward or a jump forward resets queues, history and the seeded order.
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - 0.035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()
    const n = (key: string, fallback: number) => { const v = parameters.get(key); return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback }
    const color = (): Cinema2Color => { const v = parameters.get('energyColor'); return Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? [v[0], v[1], v[2], v[3]] as unknown as Cinema2Color : SUBSTATION_DEFAULT_ENERGY_COLOR }

    const beat = this.clock.update(frame, parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false).beats
    const active = frame.transport?.playing === true && frame.transport.animationActive && !frame.transport.paused
    const paused = frame.transport?.paused === true && !reset
    const auto = parameters.get('autoPerformance') === true && frame.transport?.sourcePresent === true
    const silence = auto && (frame.mood?.silence ?? 0) > 0.5
    const authored = SUBSTATION_PATTERN_IDS.find(p => p === parameters.get('pattern')) ?? 'sector-relay'
    const manual = !reset && authored !== this.lastPattern
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(v => v === parameters.get('trigger')) ?? 'bar4'
    // Shared pattern authority: Auto Performance resolves effective Pattern Change/Trigger without persisting them; one advance per event.
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true, trigger }, mood: frame.mood, autoPerformance: auto && (active || paused) })
    this.basePattern = this.controller.update({
      authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: manual,
      triggerEventId: active && !silence ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset ? null : this.lastTime) : null,
    }).activePattern

    // Canonical events this frame: an identity seen last frame is the same event, not a new one.
    const events: SubstationEvents = { ...SUBSTATION_NO_EVENTS }
    const fresh = (key: keyof SubstationEvents, id: string | null) => {
      if (!id) return
      const seen = this.seen[key] ??= []
      if (seen.includes(id)) return
      seen.push(id); if (seen.length > 8) seen.shift()
      events[key] = true
    }
    if (active && !silence) for (const key of EVENT_KEYS) fresh(key, resolveCinema2AfterhoursTriggerEventIdentity(frame, key, reset ? null : this.lastTime))
    // A section change is the director's canonical transition event.
    const transition = frame.director?.context.transition
    if (active && !silence && transition?.occurred && transition.eventId) fresh('section', transition.eventId)
    if (events.kick) this.lastKickBeat = beat

    const signal = (key: string) => active && !silence ? n(key, 0) : 0
    const signals: SubstationSignals = {
      energy: signal('energy'), bass: signal('bass'), mid: signal('mid'), high: signal('high'), vocal: signal('vocal'), transient: signal('transient'), build: signal('build'),
      kickAvailable: this.lastKickBeat != null && beat - this.lastKickBeat < 8,
    }
    const controlValues: SubstationControls = {
      master: n('masterIntensity', 1), routeDensity: n('routeDensity', 0.55), pulseWidth: n('pulseWidth', 0.45), dropIntensity: n('dropIntensity', 1),
      flicker: n('flicker', 0.15), sectorActivity: n('sectorActivity', 0.65), distributionDensity: n('distributionDensity', 0.55),
    }
    if (events.drop) this.dropUntilBeat = beat + 16
    // Auto Performance chooses for the passage: a drop surges, a build sweeps, a quiet or vocal passage balances the load, a breakdown after a
    // drop recovers sector by sector; otherwise the shared rotation (Pattern Change on the mood's trigger) moves through the programs.
    let pattern = this.basePattern
    if (auto && !manual) {
      if (beat < this.dropUntilBeat) pattern = 'power-surge'
      else if (signals.build > 0.55) pattern = 'grid-sweep'
      else if (this.dropUntilBeat > -Infinity && beat < this.dropUntilBeat + 16 && signals.energy < 0.3) pattern = 'blackout-recovery'
      else if (signals.vocal > 0.6 || (signals.energy < 0.2 && active)) pattern = 'load-balance'
    }
    this.choreography.step({ beat, dtSec: paused ? 0 : frame.deltaTimeSec, pattern, active, events, signals, controls: controlValues })
    this.look = { glow: this.choreography.glow, sectorLight: this.choreography.sectorLight, energyColor: color(), master: controlValues.master, pattern, energy: signals.energy, drop: beat < this.dropUntilBeat ? 1 : 0, beat: paused ? this.look.beat ?? beat : beat, active: (active || paused) && !silence, high: paused ? this.look.high : signals.high, transient: paused ? this.look.transient : signals.transient }
    this.identity = identity; this.lastTime = time; this.lastPattern = authored
  }

  inspect() {
    return { ...this.policy.inspect(), activePattern: this.look.pattern, basePattern: this.basePattern, ...this.choreography.inspect() }
  }
}
