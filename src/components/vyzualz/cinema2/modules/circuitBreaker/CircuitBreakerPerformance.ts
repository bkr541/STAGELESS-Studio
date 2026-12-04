import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import {
  CIRCUIT_DEFAULT_CONTROLS, CIRCUIT_NO_EVENTS, CIRCUIT_PATTERN_IDS, CircuitBreakerChoreography,
  type CircuitControls, type CircuitEvents, type CircuitPattern, type CircuitSignals,
} from './CircuitBreakerChoreography'

const hex = (value: number): Cinema2Color => Object.freeze([(value >> 16 & 255) / 255, (value >> 8 & 255) / 255, (value & 255) / 255, 1]) as unknown as Cinema2Color
/** Authored palette, sampled by eye from the reference: one saturated red, a deeper chip red, pale pink metal on black. */
export const CIRCUIT_DEFAULT_COLORS = Object.freeze({ signal: hex(0xff0712), chip: hex(0xb00512), metal: hex(0xd9aab6), background: hex(0x000000) })

export interface CircuitLook {
  light: Float32Array
  chips: Float32Array
  colors: { signal: Cinema2Color; chip: Cinema2Color; metal: Cinema2Color; background: Cinema2Color }
  glow: number
  sheen: number
  bass: number
  bars: number
  pattern: CircuitPattern
}

const EVENT_KEYS = ['kick', 'snare', 'beat', 'downbeat', 'bar', 'phrase', 'drop'] as const satisfies readonly (keyof CircuitEvents & Cinema2AfterhoursTriggerId)[]
const DEFAULT_PATTERN: CircuitPattern = 'corner-surge'

/**
 * Per-frame adapter between the shared runtime and the board. It owns no audio analysis: events are the shared trigger identities, signals
 * come from the manifest's choreography rules, time from the shared beat clock, and Pattern Change, Auto Performance and mood from the
 * shared pattern authority.
 */
export class CircuitBreakerPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<CircuitPattern>
  private readonly auto = new Cinema2PatternAutoPerformance<CircuitPattern>({
    buildPattern: 'core-return', dropPattern: 'full-breaker',
    mood: {
      options: {
        calm: ['chip-relay', 'core-return'],
        driving: ['corner-surge', 'cross-traffic', 'perimeter-loop'],
        tense: ['short-circuit', 'core-return'],
        peak: ['satellite-burst', 'corner-surge', 'cross-traffic'],
      },
    },
  })
  readonly choreography = new CircuitBreakerChoreography()
  private identity = ''
  private lastTime: number | null = null
  private seen: Record<string, string[]> = {}
  private lastAuthored: CircuitPattern | null = null
  private lastKickBeat: number | null = null
  private basePattern: CircuitPattern = DEFAULT_PATTERN
  private performing: string | null = null
  look: CircuitLook

  constructor(sample: (index: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, [...CIRCUIT_PATTERN_IDS]), DEFAULT_PATTERN)
    this.look = { light: this.choreography.light, chips: this.choreography.chips, colors: { ...CIRCUIT_DEFAULT_COLORS }, glow: 0.55, sheen: 0.4, bass: 0, bars: 0, pattern: DEFAULT_PATTERN }
  }

  reset(): void {
    this.clock.reset(); this.policy.reset(); this.controller.reset(); this.auto.reset(); this.choreography.reset()
    this.lastTime = null; this.seen = {}; this.lastKickBeat = null; this.lastAuthored = null; this.performing = null
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext): void {
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    // A new source or analysis, a seek backward or a jump forward clears queued signals and history.
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - 0.035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()
    const n = (key: string, fallback: number) => { const v = parameters.get(key); return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback }
    const color = (key: string, fallback: Cinema2Color): Cinema2Color => { const v = parameters.get(key); return Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? [v[0], v[1], v[2], v[3]] as unknown as Cinema2Color : fallback }

    const beat = this.clock.update(frame, parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false).beats
    const active = frame.transport?.playing === true && frame.transport.animationActive && !frame.transport.paused
    const paused = frame.transport?.paused === true && !reset
    const autoOn = parameters.get('autoPerformance') === true && frame.transport?.sourcePresent === true
    const silent = autoOn && (frame.mood?.silence ?? 0) > 0.5
    const authored = CIRCUIT_PATTERN_IDS.find(p => p === parameters.get('pattern')) ?? DEFAULT_PATTERN
    const edited = this.lastAuthored != null && authored !== this.lastAuthored
    this.lastAuthored = authored
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(v => v === parameters.get('trigger')) ?? 'bar4'
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true, trigger }, mood: frame.mood, autoPerformance: autoOn && (active || paused) })

    // Canonical events: an identity already seen is the same event, not a new one.
    const events: CircuitEvents = { ...CIRCUIT_NO_EVENTS }
    let dropId: string | null = null
    const fresh = (key: keyof CircuitEvents, id: string | null) => {
      if (!id) return
      const seen = this.seen[key] ??= []
      if (seen.includes(id)) return
      seen.push(id); if (seen.length > 8) seen.shift()
      events[key] = true
      if (key === 'drop') dropId = id
    }
    if (active) for (const key of EVENT_KEYS) fresh(key, resolveCinema2AfterhoursTriggerEventIdentity(frame, key, reset ? null : this.lastTime))
    const transition = frame.director?.context.transition
    if (active && transition?.occurred && transition.eventId) fresh('section', transition.eventId)
    if (events.kick) this.lastKickBeat = beat

    const selection = this.controller.update({
      authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: edited,
      triggerEventId: active && !silent ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset ? null : this.lastTime) : null,
    })
    this.basePattern = selection.activePattern
    const signal = (key: string) => active && !silent ? n(key, 0) : 0
    const signals: CircuitSignals = {
      energy: signal('energy'), bass: signal('bass'), mid: signal('mid'), high: signal('high'), vocal: signal('vocal'), transient: signal('transient'), build: signal('build'),
      kickAvailable: this.lastKickBeat != null && beat - this.lastKickBeat < 8,
    }
    const performance = this.auto.update({
      enabled: autoOn && (active || paused), absoluteBeat: beat, buildCharge: signals.build, dropEventId: dropId, patternEdited: edited, reset,
      mood: frame.mood ?? null, deltaTimeSec: frame.deltaTimeSec, basePattern: this.basePattern, patternChange: controls.patternChange, seed: frame.transport?.trackId ?? '',
    })
    this.performing = performance.reason
    const pattern = performance.pattern ?? this.basePattern

    const values: CircuitControls = {
      master: n('masterIntensity', CIRCUIT_DEFAULT_CONTROLS.master), speed: n('signalSpeed', CIRCUIT_DEFAULT_CONTROLS.speed), length: n('signalLength', CIRCUIT_DEFAULT_CONTROLS.length),
      density: n('routeDensity', CIRCUIT_DEFAULT_CONTROLS.density), dropIntensity: n('dropIntensity', CIRCUIT_DEFAULT_CONTROLS.dropIntensity), flicker: n('flicker', CIRCUIT_DEFAULT_CONTROLS.flicker),
    }
    // Paused: the picture holds. Palette and glow still follow the controls.
    if (!paused) this.choreography.step({ beat, dtSec: frame.deltaTimeSec, pattern, active, silent, events, signals, controls: values })
    this.look = {
      light: this.choreography.light, chips: this.choreography.chips,
      colors: {
        signal: color('signalColor', CIRCUIT_DEFAULT_COLORS.signal), chip: color('chipColor', CIRCUIT_DEFAULT_COLORS.chip),
        metal: color('metalColor', CIRCUIT_DEFAULT_COLORS.metal), background: color('backgroundColor', CIRCUIT_DEFAULT_COLORS.background),
      },
      glow: n('glow', 0.55), sheen: n('boardVisibility', 0.4), bass: paused ? this.look.bass : signals.bass, bars: this.choreography.inspect().bars, pattern,
    }
    this.identity = identity; this.lastTime = time
  }

  inspect() {
    return { ...this.policy.inspect(), activePattern: this.look.pattern, basePattern: this.basePattern, performanceReason: this.performing, ...this.choreography.inspect() }
  }
}
