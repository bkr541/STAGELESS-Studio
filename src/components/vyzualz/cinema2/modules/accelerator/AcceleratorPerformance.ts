import { getMelodicArtifact, queryMelodicRange } from '../../../../../features/musicIntelligence/melodic/runtime'
import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { ACCELERATOR_FLIGHT_SEC, ACCELERATOR_RELEASE_SEC, ACCELERATOR_NOTE_LIMIT, projectAcceleratorNotes, type AcceleratorCartridge } from './AcceleratorNotes'

export const ACCELERATOR_PATTERNS = [
  { value: 'throughput', label: 'Throughput' }, { value: 'sequential-ignition', label: 'Sequential Ignition' },
  { value: 'convergence', label: 'Convergence' }, { value: 'reverse-surge', label: 'Reverse Surge' },
  { value: 'split-bank', label: 'Split Bank' }, { value: 'aperture-lock', label: 'Aperture Lock' },
] as const
export const ACCELERATOR_COLORS = {
  metal: [0.29, 0.35, 0.42, 1], panel: [0.075, 0.105, 0.15, 1],
  cyan: [0.08, 0.80, 1, 1], amber: [1, 0.52, 0.06, 1], ice: [0.74, 0.91, 1, 1],
} as const satisfies Record<string, Cinema2Color>
export type AcceleratorPalette = { -readonly [K in keyof typeof ACCELERATOR_COLORS]: Cinema2Color }
export class AcceleratorPerformance {
  readonly notes: AcceleratorCartridge[] = []
  private readonly notePool: AcceleratorCartridge[] = []
  private readonly noteSlots = new Map<string, number>()
  readonly portal = new Float32Array(12)
  readonly palette: AcceleratorPalette = { ...ACCELERATOR_COLORS }
  aperture = 0
  master = 1
  private clock = new Cinema2BeatClock()
  private policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<string>
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying=false
  private suppressedEvent:string|null=null
  melodicAvailable=false
  pattern = 'throughput'
  constructor(sample: (i: number) => number) {
    this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, ACCELERATOR_PATTERNS.map(p => p.value)), 'throughput')
  }
  inspect() { return { ...this.policy.inspect(), pattern: this.pattern, cartridges: this.notes.length, melodicAvailable:this.melodicAvailable, noteStates:this.notes.map(n=>({...n})), portal:Array.from(this.portal), aperture:this.aperture } }
  reset() { this.clock.reset(); this.policy.reset(); this.controller.reset(); this.notes.length = 0; this.noteSlots.clear(); this.portal.fill(0); this.aperture = 0; this.lastTime = null; this.lastPlaying=false; this.suppressedEvent=null }
  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const transport = frame.transport
    const selected = transport ? selectCinema2MelodicAudio(frame.audio,transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable=!!melodic
    const time = melodic?.timeSec ?? transport?.timeSec ?? frame.audio?.upstream.timeSec ?? 0
    const identity = JSON.stringify([frame.contextGeneration, transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.discontinuity.generation, melodic?.revision, melodic?.epoch])
    const reset = identity !== this.identity || (this.lastTime != null && time < this.lastTime)
    if (reset) this.reset()
    const active = transport?.playing === true && transport.animationActive && !transport.paused
    const paused = transport?.paused === true
    const auto = parameters.get('autoPerformance') === true && transport?.sourcePresent === true
    const read = (key: string, fallback: number) => { const v = parameters.get(key); return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback }
    this.master = read('masterIntensity', 1)
    for (const key of Object.keys(this.palette) as (keyof AcceleratorPalette)[]) {
      const v = parameters.get(key)
      this.palette[key] = Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? [v[0], v[1], v[2], v[3]] : ACCELERATOR_COLORS[key]
    }
    // Stop/source absence clears all cartridges; pause reconstructs the same snapshot without advancing it.
    const artifact=melodic?getMelodicArtifact(melodic.trackId,melodic.sourceId):null
    const history=melodic&&artifact?.revision===melodic.revision?queryMelodicRange(melodic.trackId,melodic.sourceId,Math.max(0,melodic.timeSec-ACCELERATOR_FLIGHT_SEC-ACCELERATOR_RELEASE_SEC),melodic.timeSec,ACCELERATOR_NOTE_LIMIT*2):[]
    projectAcceleratorNotes((active || paused) && transport?.sourcePresent ? melodic : null, this.notes, this.notePool, this.noteSlots,history)
    const beat = this.clock.update(frame, parameters.get('bpmSync') !== false && transport?.bpmSync !== false).beats
    const authored = ACCELERATOR_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'throughput'
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(v => v === parameters.get('trigger')) ?? 'bar4'
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true, trigger }, mood: frame.mood, autoPerformance: auto && (active || paused) })
    const edit = parameters.getEditRevision?.('pattern')
    const event=active?resolveCinema2AfterhoursTriggerEventIdentity(frame,controls.trigger,reset||!this.lastPlaying?null:this.lastTime):null
    if(active&&!this.lastPlaying)this.suppressedEvent=event
    if(event!==this.suppressedEvent)this.suppressedEvent=null
    this.pattern = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: this.lastEdit !== undefined && edit !== this.lastEdit,
      triggerEventId:event===this.suppressedEvent?null:event }).activePattern
    this.lastPlaying=active
    this.lastEdit = edit
    const power = active || paused ? this.master : 0
    const build = auto ? read('build', 0) : 0
    const accent = read('accent', 0)
    const mood = read('reach', 0.3)
    const phase = ((beat % 12) + 12) % 12
    const dt = reset ? 1 : Math.max(0, Math.min(0.25, frame.deltaTimeSec || 0))
    const blend = paused && !reset ? 0 : 1 - Math.exp(-dt * 9)
    let aperture = 0
    for (let i = 0; i < this.portal.length; i++) {
      const z = 12 - i * 6
      let local = 0
      for (const n of this.notes) if (n.state!=='upcoming') local = Math.max(local, n.gain * Math.max(0, 1 - Math.abs(z - n.z) / (5 + mood * 8 + n.length / 2)))
      let architectural = 0
      if (this.pattern === 'sequential-ignition') architectural = Math.max(0, 1 - Math.abs(i - phase) / 2)
      if (this.pattern === 'reverse-surge') architectural = Math.max(0, 1 - Math.abs(11 - i - phase) / 2)
      if (this.pattern === 'convergence') architectural = Math.pow(i / 11, 2) * (0.2 + build * 0.8)
      if (this.pattern === 'split-bank') architectural = (i % 2 === Math.floor(beat / 2) % 2 ? 0.75 : 0.05)
      if (this.pattern === 'aperture-lock') architectural = i >= 8 ? 0.85 : 0.03
      const target = power * Math.min(1, local * 0.85 + architectural * 0.6 + accent * (i >= 9 ? 0.65 : 0.12))
      this.portal[i] += (target - this.portal[i]) * blend
      if (i >= 9) aperture = Math.max(aperture, target)
    }
    const arrival=this.notes.reduce((level,n)=>n.arriving?Math.max(level,n.gain):level,0)
    this.aperture += (Math.max(aperture, power * accent,power*arrival) - this.aperture) * blend
    this.identity = identity; this.lastTime = time
  }
}
