import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
export const GRAVITON_PATTERNS = [
  {value:'attraction',label:'ATTRACTION'},{value:'repulsion',label:'REPULSION'},
  {value:'orbit',label:'ORBIT'},{value:'singularity',label:'SINGULARITY'},
  {value:'accretion',label:'ACCRETION'},{value:'gravity-well',label:'GRAVITY WELL'},
  {value:'counterorbit',label:'COUNTERORBIT'},{value:'tidal',label:'TIDAL'},
  {value:'ejection',label:'EJECTION'},{value:'equilibrium',label:'EQUILIBRIUM'},
] as const
export type GravitonPattern = typeof GRAVITON_PATTERNS[number]['value']
export const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
const HARD_ZERO = new Set(['masterIntensity','reactivity','motion','fieldGlow','shardTrail','particleDensity','metallicReflection','atmosphere','reflection','shadow','lightSpill'])
export class Cinema2GravitonPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<GravitonPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private revision: number | null = null
  private previousPattern: GravitonPattern = 'attraction'
  private blendFrom = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  private blendProgress = 1
  readonly weights = [...this.blendFrom]
  pattern: GravitonPattern = 'attraction'
  phase = .18
  beat = 0
  pressure = 0
  kick = 0
  snare = 0
  high = 0
  build = 0
  drop = 0
  flash = 0
  mid = 0
  motif = 0
  moving = false
  resetFrame = true
  n = (_name: string, fallback: number, _min = 0, _max = 1) => fallback
  value = (_name: string): unknown => undefined
  constructor(sample: (index: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, GRAVITON_PATTERNS.map(p => p.value)), 'attraction')
  }
  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    this.value = name => parameters.get(name)
    this.n = (name, fallback, min = 0, max = 1) => {
      const freeze = parameters.getAuthored('motion') === 0 || parameters.getAuthored('motionSafety') === 'lockoff'
      const spatial = ['fieldRadius','inclinationSpread','gravityStrength','captureDistance'].includes(name)
      const authored = freeze && spatial || parameters.getAuthored('reactivity') === 0
      const v = authored ? parameters.getAuthored(name) : HARD_ZERO.has(name) && parameters.getAuthored(name) === 0 ? 0 : parameters.get(name)
      return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
    }
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId,
      frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision, frame.transport?.sourcePresent])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - .035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) { this.clock.reset(); this.policy.reset(); this.controller.reset(); this.lastBeat = null; this.pressure = 0; this.phase = .18; this.kick = this.snare = this.drop = this.flash = 0 }
    const paused = frame.transport?.paused === true && !reset
    const active = frame.transport?.playing === true && frame.transport.animationActive && !paused
    this.moving = active
    const beat = this.clock.update(frame, parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false).beats
    const dt = paused ? 0 : Math.min(.25, Math.max(0, frame.deltaTimeSec))
    const auto = parameters.get('autoPerformance') === true && frame.transport?.sourcePresent === true
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true,
      trigger: CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t => t === parameters.get('trigger')) ?? 'bar4' }, mood: frame.mood, autoPerformance: auto && (active || paused) })
    const motifId = frame.mood?.section.id
    if (motifId && auto) this.motif = Array.from(motifId).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 17) % 3
    const authoredPattern = GRAVITON_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'attraction'
    const revision = parameters.getEditRevision?.('pattern') ?? 0
    const reselect = this.revision != null && this.revision !== revision
    const selected = this.controller.update({ authoredPattern, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect,
      triggerEventId: active && !reset ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, this.lastTime) : null })
    this.pattern = selected.activePattern
    if (this.pattern !== this.previousPattern || reselect) {
      this.blendFrom = [...this.weights]; this.blendProgress = 0
    }
    // A manual selection is accepted immediately; its orbital field eases from the actual displayed field.
    this.blendProgress = reset || (!active && (reselect || this.pattern !== this.previousPattern)) ? 1 : Math.min(1, this.blendProgress + (reselect || this.pattern !== this.previousPattern ? .04 : dt / .65))
    const blend = this.blendProgress * this.blendProgress * (3 - 2 * this.blendProgress)
    const target = GRAVITON_PATTERNS.findIndex(p => p.value === this.pattern)
    for (let i = 0; i < 10; i++) this.weights[i] = this.blendFrom[i]! * (1 - blend) + (target === i ? blend : 0)
    const safety = parameters.get('motionSafety') === 'lockoff' ? 0 : parameters.get('motionSafety') === 'reduced' ? .35 : 1
    const motion = this.n('motion', .75) * safety
    if (active && this.lastBeat != null) this.phase += Math.max(0, Math.min(.5, beat - this.lastBeat)) * (.05 + this.n('animationRate', .5) * .16) * (.25 + this.n('orbitalSpeed', .42) * 1.75 + this.mid * .5) * motion
    const reactivity = this.n('reactivity', .7)
    const signal = (name: string) => active ? this.n(name, 0) * reactivity : 0
    if (!paused) {
      this.kick = signal('kick') * motion
      this.snare = signal('snare') * motion
      this.high = signal('high')
      this.mid = signal('mid')
      this.build = auto ? signal('build') : 0
      this.drop = auto ? signal('drop') * motion : 0
      // Light, not movement: Motion Amount does not scale it; Reduced motion halves it.
      this.flash = Math.max(signal('kick'), auto ? signal('drop') : 0) * (parameters.get('motionSafety') === 'reduced' ? .5 : 1)
      const targetPressure = (signal('sub') * .38 + this.build * .35) * motion
      this.pressure += (targetPressure - this.pressure) * (1 - Math.exp(-dt / .45))
    }
    // Explicit zero is authoritative even on pause.
    if (reactivity === 0) this.pressure = this.kick = this.snare = this.high = this.mid = this.build = this.drop = this.flash = 0
    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.previousPattern = this.pattern; this.revision = revision; this.beat = beat; this.resetFrame = reset
  }
  inspect() { return { ...this.policy.inspect(), activePattern: this.pattern, phase: this.phase, radialPressure: this.pressure, flash: this.flash, weights: [...this.weights] } }
  reset() { this.identity = ''; this.lastTime = this.lastBeat = null; this.clock.reset(); this.policy.reset(); this.controller.reset() }
}
