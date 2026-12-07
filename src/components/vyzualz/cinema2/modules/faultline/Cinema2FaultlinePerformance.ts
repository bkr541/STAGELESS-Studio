import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
export const FAULTLINE_PATTERNS = [
  { value: 'rupture', label: 'RUPTURE' }, { value: 'seismic', label: 'SEISMIC' },
  { value: 'collapse', label: 'COLLAPSE' }, { value: 'fragment', label: 'FRAGMENT' },
  { value: 'reconstruction', label: 'RECONSTRUCTION' }, { value: 'aftershock', label: 'AFTERSHOCK' },
  { value: 'shear', label: 'SHEAR' }, { value: 'suspension', label: 'SUSPENSION' },
  { value: 'fault-wave', label: 'FAULT WAVE' }, { value: 'lockstep', label: 'LOCKSTEP' },
] as const
export type FaultlinePattern = typeof FAULTLINE_PATTERNS[number]['value']
const HARD_ZERO = new Set(['masterIntensity', 'reactivity', 'motion', 'seamWidth', 'fractureSpread', 'fragmentRotation', 'debris', 'emission', 'shockwave', 'dust', 'atmosphere', 'reflection', 'shadow', 'lightSpill'])
export class Cinema2FaultlinePerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<FaultlinePattern>
  private identity = ''
  private lastTime: number | null = null
  private revision: number | null = null
  private blendFrom = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  private blendProgress = 1
  readonly weights = [...this.blendFrom]
  pattern: FaultlinePattern = 'rupture'
  phase = .18
  energyTime = 0
  beat = 0
  pressure = 0
  kick = 0
  snare = 0
  high = 0
  mid = 0
  build = 0
  drop = 0
  moving = false
  paused = false
  resetFrame = true
  dt = 0
  safety = 1
  n = (_name: string, fallback: number, _min = 0, _max = 1) => fallback
  value = (_name: string): unknown => undefined
  constructor(sample: (index: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, FAULTLINE_PATTERNS.map(p => p.value)), 'rupture')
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
    if (reset) { this.clock.reset(); this.policy.reset(); this.controller.reset(); this.pressure = this.kick = this.snare = this.drop = 0 }
    this.paused = frame.transport?.paused === true && !reset
    const active = frame.transport?.playing === true && frame.transport.animationActive && !this.paused
    this.moving = active
    const beat = this.clock.update({ ...frame, elapsedTimeSec: time }, parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false).beats
    if (!this.paused) this.energyTime = frame.transport?.sourcePresent ? beat : frame.elapsedTimeSec
    const dt = this.paused ? 0 : Math.min(.25, Math.max(0, frame.deltaTimeSec))
    this.dt = dt
    const auto = parameters.get('autoPerformance') === true && frame.transport?.sourcePresent === true
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true,
      trigger: CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t => t === parameters.get('trigger')) ?? 'bar4' }, mood: frame.mood, autoPerformance: auto && (active || this.paused) })
    const authoredPattern = FAULTLINE_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'rupture'
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    const reselect = this.revision != null && this.revision !== revision
    const selected = this.controller.update({ authoredPattern, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect,
      triggerEventId: resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, this.lastTime) })
    const changed = this.pattern !== selected.activePattern || reselect
    this.pattern = selected.activePattern
    if (changed) { this.blendFrom = [...this.weights]; this.blendProgress = 0 }
    this.blendProgress = reset || (!active && changed) ? 1 : Math.min(1, this.blendProgress + dt / .6)
    const blend = this.blendProgress * this.blendProgress * (3 - 2 * this.blendProgress)
    const target = FAULTLINE_PATTERNS.findIndex(p => p.value === this.pattern)
    for (let i = 0; i < 10; i++) this.weights[i] = this.blendFrom[i]! * (1 - blend) + (target === i ? blend : 0)
    this.safety = parameters.get('motionSafety') === 'lockoff' ? 0 : parameters.get('motionSafety') === 'reduced' ? .3 : 1
    if (!this.paused) this.phase = .18 + (active ? beat * (.04 + this.n('animationRate', .5) * .13) * this.n('motion', .75) * this.safety : 0)
    const reactivity = this.n('reactivity', .7)
    const signal = (name: string) => active ? this.n(name, 0) * reactivity : 0
    if (!this.paused) {
      this.kick = signal('kick') * this.safety
      this.snare = signal('snare') * this.safety
      this.high = parameters.get('flashAccents') === false ? 0 : signal('high') * this.safety
      this.mid = signal('mid')
      this.build = signal('build')
      this.drop = signal('drop') * this.safety
      // Analytic shared envelopes ensure identical seek poses; springs only interpolate ordinary playback.
      this.pressure = Math.min(1, signal('sub') * .3 + signal('energy') * .08 + this.build * .38 + this.kick * .08 + this.drop * .7)
    }
    if (reactivity === 0) this.pressure = this.kick = this.snare = this.high = this.mid = this.build = this.drop = 0
    this.identity = identity; this.lastTime = time; this.revision = revision; this.beat = beat; this.resetFrame = reset
  }
  inspect() { return { ...this.policy.inspect(), activePattern: this.pattern, phase: this.phase, pressure: this.pressure, weights: [...this.weights] } }
  reset() { this.identity = ''; this.lastTime = null; this.clock.reset(); this.policy.reset(); this.controller.reset() }
}
/** Distinct structural routes. Coordinates are glyph-local; x is a coherent word coordinate. */
export function faultlinePose(pattern: number, phase: number, x: number, y: number, nx: number, ny: number, order: number, count: number): readonly [number, number, number, number] {
  const t = phase * Math.PI * 2, sign = y >= 0 ? 1 : -1, pulse = Math.pow(Math.max(0, Math.sin(t)), 6)
  switch (pattern) {
    case 0: return [.08 * nx, sign * (.12 + .07 * Math.sin(t)), sign * .045, sign * .12]
    case 1: { const wave = Math.sin(t - x * 2.1); return [sign * .12 * wave, Math.max(0, wave) * .07, wave * .08, wave * .1] }
    case 2: return [nx * .03, -Math.max(0, y) * (.36 + .12 * Math.sin(t)), Math.max(0, y) * .15, nx * Math.max(0, y) * .28]
    case 3: return [nx * .23, ny * .23, Math.sin(order * 2.3) * .11, nx * .22]
    case 4: { const open = Math.max(0, 1 - ((phase % 1) * 1.5 - order / count * .5)); return [nx * .24 * open, ny * .24 * open, .12 * open, nx * .28 * open] }
    case 5: { const after = Math.pow(Math.max(0, Math.sin(t * 2 - (order % 2) * Math.PI)), 8); return [sign * .09 * after, ny * .09 * after, after * .06, sign * after * .12] }
    case 6: return [sign * (.16 + .035 * Math.sin(t)), ny * .015, sign * .035, sign * .09]
    case 7: return [nx * .17, ny * .17 + .04, .07 * Math.sin(order * 1.8), nx * .13]
    case 8: { const wave = Math.pow(.5 + .5 * Math.sin(t - x * 1.9 - y * 3), 3); return [nx * .2 * wave, ny * .2 * wave, .1 * wave, sign * .18 * wave] }
    default: { const closure = phase % 1 < .2 ? 0 : pulse; return [nx * .2 * closure, ny * .2 * closure, .07 * closure, sign * .13 * closure] }
  }
}
/** Exact critically damped integration for a held target, stable across frame rates. */
export function faultlineSpring(position: number, velocity: number, target: number, omega: number, dt: number): readonly [number, number] {
  const displacement = position - target, c = velocity + omega * displacement, decay = Math.exp(-omega * dt)
  return [target + (displacement + c * dt) * decay, (velocity - omega * c * dt) * decay]
}
