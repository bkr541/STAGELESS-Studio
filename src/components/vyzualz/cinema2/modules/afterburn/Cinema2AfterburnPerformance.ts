import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
export const AFTERBURN_PATTERNS = [
  { value: 'ignition', label: 'IGNITION' }, { value: 'combustion', label: 'COMBUSTION' },
  { value: 'thermal-wave', label: 'THERMAL WAVE' }, { value: 'flashpoint', label: 'FLASHPOINT' },
  { value: 'meltdown', label: 'MELTDOWN' }, { value: 'cooldown', label: 'COOLDOWN' },
  { value: 'forge', label: 'FORGE' }, { value: 'heat-sink', label: 'HEAT SINK' },
  { value: 'temper', label: 'TEMPER' }, { value: 'afterglow', label: 'AFTERGLOW' },
] as const
export type AfterburnPattern = typeof AFTERBURN_PATTERNS[number]['value']
export const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
const HARD_ZERO = new Set(['masterIntensity','reactivity','motion','emission','embers','haze','atmosphere','reflection','shadow','lightSpill','ventAperture'])
export class Cinema2AfterburnPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<AfterburnPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private revision: number | null = null
  private previousPattern: AfterburnPattern = 'ignition'
  private blendFrom = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  private blendProgress = 1
  readonly weights = [...this.blendFrom]
  pattern: AfterburnPattern = 'ignition'
  phase = .18
  beat = 0
  stored = 0
  kick = 0
  snare = 0
  high = 0
  build = 0
  drop = 0
  mid = 0
  moving = false
  resetFrame = true
  n = (_name: string, fallback: number, _min = 0, _max = 1) => fallback
  value = (_name: string): unknown => undefined
  constructor(sample: (index: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, AFTERBURN_PATTERNS.map(p => p.value)), 'ignition')
  }
  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    this.value = name => parameters.get(name)
    this.n = (name, fallback, min = 0, max = 1) => {
      const v = HARD_ZERO.has(name) && parameters.getAuthored(name) === 0 ? 0 : parameters.get(name)
      return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
    }
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId,
      frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision, frame.transport?.sourcePresent])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - .035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) { this.clock.reset(); this.policy.reset(); this.controller.reset(); this.lastBeat = null; this.stored = 0; this.phase = .18; this.kick = this.snare = this.drop = 0 }
    const paused = frame.transport?.paused === true && !reset
    const active = frame.transport?.playing === true && frame.transport.animationActive && !paused
    this.moving = active
    const beat = this.clock.update(frame, parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false).beats
    const dt = paused ? 0 : Math.min(.25, Math.max(0, frame.deltaTimeSec))
    const auto = parameters.get('autoPerformance') === true && frame.transport?.sourcePresent === true
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true,
      trigger: CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t => t === parameters.get('trigger')) ?? 'bar4' }, mood: frame.mood, autoPerformance: auto && (active || paused) })
    const authoredPattern = AFTERBURN_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'ignition'
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    const reselect = this.revision != null && this.revision !== revision
    const selected = this.controller.update({ authoredPattern, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect,
      triggerEventId: active && !reset ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, this.lastTime) : null })
    this.pattern = selected.activePattern
    if (this.pattern !== this.previousPattern || reselect) {
      this.blendFrom = [...this.weights]; this.blendProgress = 0
    }
    // A manual selection is accepted immediately; its thermal field eases from the actual displayed field.
    this.blendProgress = reset || (!active && (reselect || this.pattern !== this.previousPattern)) ? 1 : Math.min(1, this.blendProgress + (reselect || this.pattern !== this.previousPattern ? .04 : dt / .65))
    const blend = this.blendProgress * this.blendProgress * (3 - 2 * this.blendProgress)
    const target = AFTERBURN_PATTERNS.findIndex(p => p.value === this.pattern)
    for (let i = 0; i < 10; i++) this.weights[i] = this.blendFrom[i]! * (1 - blend) + (target === i ? blend : 0)
    const safety = parameters.get('motionSafety') === 'lockoff' ? 0 : parameters.get('motionSafety') === 'reduced' ? .35 : 1
    const motion = this.n('motion', .75) * safety
    if (active && this.lastBeat != null) this.phase += Math.max(0, Math.min(.5, beat - this.lastBeat)) * (.04 + this.n('animationRate', .5) * .18) * motion
    const reactivity = this.n('reactivity', .7)
    const signal = (name: string) => active ? this.n(name, 0) * reactivity : 0
    if (!paused) {
      this.kick = signal('kick') * (parameters.get('flashAccents') === false ? 0 : safety)
      this.snare = signal('snare') * motion
      this.high = signal('high')
      this.mid = signal('mid')
      this.build = auto ? signal('build') : 0
      this.drop = auto && parameters.get('flashAccents') !== false ? signal('drop') * safety : 0
      const capacity = .16 + this.n('heatCapacity', .65) * .72
      const targetHeat = Math.min(capacity, signal('sub') * .6 + signal('energy') * .12 + this.build * .48 + this.kick * .28 + this.drop * .45)
      const tau = targetHeat > this.stored ? 2.4 - this.n('heatingRate', .52) * 2.2 : 7 - this.n('coolingRate', .36) * 6.4
      this.stored += (targetHeat - this.stored) * (1 - Math.exp(-dt / tau))
    }
    // Explicit zero is authoritative even on pause.
    if (reactivity === 0) this.stored = this.kick = this.snare = this.high = this.mid = this.build = this.drop = 0
    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.previousPattern = this.pattern; this.revision = revision; this.beat = beat; this.resetFrame = reset
  }
  inspect() { return { ...this.policy.inspect(), activePattern: this.pattern, phase: this.phase, storedHeat: this.stored, weights: [...this.weights] } }
  reset() { this.identity = ''; this.lastTime = this.lastBeat = null; this.clock.reset(); this.policy.reset(); this.controller.reset() }
}
