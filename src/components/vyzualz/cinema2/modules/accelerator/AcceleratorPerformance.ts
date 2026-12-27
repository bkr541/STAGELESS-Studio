import { getMelodicArtifact, queryMelodicRange } from '../../../../../features/musicIntelligence/melodic/runtime'
import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { ACCELERATOR_FLIGHT_SEC, ACCELERATOR_RELEASE_SEC, ACCELERATOR_NOTE_LIMIT, ACCELERATOR_SIDES, projectAcceleratorNotes, type AcceleratorCartridge } from './AcceleratorNotes'
import { ACCELERATOR_MUSICAL_AUTHORING } from './AcceleratorMusicalAuthoring'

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
export const ACCELERATOR_SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof ACCELERATOR_SIGNALS)[number]
const PRESET_KEY = 'drmvyz.cinema2.accelerator'
const NEAR_Z = 17, FAR_Z = -53.25
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const band = (distance: number, width: number) => Math.max(0, 1 - Math.abs(distance) / width)

/** How a pattern lights a note object at its place along the chamber (0 = behind the viewer, 1 = terminal). Positions never change. */
export function acceleratorPatternLevel(pattern: string, progress: number, side: number, beat: number): number {
  const cycle = ((beat / 2) % 1 + 1) % 1
  if (pattern === 'sequential-ignition') return 0.35 + 1.1 * band(progress - cycle, 0.18)
  if (pattern === 'reverse-surge') return 0.35 + 1.1 * band(progress - (1 - cycle), 0.18)
  if (pattern === 'convergence') return 0.3 + 1.2 * progress * progress
  if (pattern === 'split-bank') return side === ((Math.floor(beat / 2) % 2) + 2) % 2 ? 1.2 : 0.28
  if (pattern === 'aperture-lock') return progress > 0.55 ? 1.4 : 0.38
  return 0.8 + 0.3 * (1 - (((beat % 1) + 1) % 1))
}
export class AcceleratorPerformance {
  readonly notes: AcceleratorCartridge[] = []
  private readonly notePool: AcceleratorCartridge[] = []
  private readonly noteSlots = new Map<string, number>()
  readonly portal = new Float32Array(12)
  readonly palette: AcceleratorPalette = { ...ACCELERATOR_COLORS }
  /** Per note and side: how brightly it burns and lights its surroundings, and how large it swells. */
  readonly level = new Float32Array(ACCELERATOR_NOTE_LIMIT * ACCELERATOR_SIDES.length)
  readonly size = new Float32Array(ACCELERATOR_NOTE_LIMIT)
  readonly signals = Object.fromEntries(ACCELERATOR_SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  aperture = 0
  master = 1
  /** Floor strips and utility tubes: near dark at rest, lit by the bass and the highs. */
  strips = 0
  tubes = 0
  selective = 0.8
  spin = 0
  musical: MusicalPerformance | null = null
  private snares = 0
  private lastSnare = 0
  private lastEditSeen = false
  private manualChapter: string | null = null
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
  inspect() { return { ...this.policy.inspect(), pattern: this.pattern, cartridges: this.notes.length, melodicAvailable:this.melodicAvailable, signals:{...this.signals}, levels:Array.from(this.level.slice(0,this.notes.length*ACCELERATOR_SIDES.length)), strips:this.strips, musical:this.musical, noteStates:this.notes.map(n=>({...n})), portal:Array.from(this.portal), aperture:this.aperture } }
  reset() { this.clock.reset(); this.policy.reset(); this.controller.reset(); this.notes.length = 0; this.noteSlots.clear(); this.portal.fill(0); this.level.fill(0); this.aperture = 0; this.strips = 0; this.tubes = 0; this.spin = 0; this.musical = null; this.snares = 0; this.lastSnare = 0; this.lastEditSeen = false; this.manualChapter = null
    for (const key of ACCELERATOR_SIGNALS) this.signals[key] = 0
    this.lastTime = null; this.lastPlaying=false; this.suppressedEvent=null }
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
    const bpmSync = parameters.get('bpmSync') !== false && transport?.bpmSync !== false
    const beat = this.clock.update(frame, bpmSync).beats
    const reactivity = read('reactivity', 0.8)
    this.selective = read('selective', 0.8)
    // A pause holds the last musical light; a stop or a missing source clears it.
    if (active) for (const key of ACCELERATOR_SIGNALS) this.signals[key] = read(key, 0)
    else if (!paused) for (const key of ACCELERATOR_SIGNALS) this.signals[key] = 0
    const { sub, bass, high, energy, vocal, build, kick, snare, downbeat, bar, phrase, drop, section } = this.signals
    if (active && snare - this.lastSnare > 0.12) this.snares++
    this.lastSnare = snare
    const authored = ACCELERATOR_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'throughput'
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(v => v === parameters.get('trigger')) ?? 'bar4'
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true, trigger }, mood: frame.mood, autoPerformance: auto && (active || paused) })
    const edit = parameters.getEditRevision?.('pattern')
    const event=active?resolveCinema2AfterhoursTriggerEventIdentity(frame,controls.trigger,reset||!this.lastPlaying?null:this.lastTime):null
    if(active&&!this.lastPlaying)this.suppressedEvent=event
    if(event!==this.suppressedEvent)this.suppressedEvent=null
    const edited = this.lastEdit !== undefined && edit !== this.lastEdit
    const selectedPattern = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: edited,
      triggerEventId:event===this.suppressedEvent?null:event }).activePattern
    const musical = resolveMusicalPerformance(frame, ACCELERATOR_MUSICAL_AUTHORING, PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    this.lastEditSeen ||= edited
    if (this.lastEditSeen && this.musical) { this.manualChapter = this.musical.chapterId; this.lastEditSeen = false }
    const scored = this.musical && this.musical.chapterId !== this.manualChapter ? ACCELERATOR_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selectedPattern
    this.lastPlaying=active
    this.lastEdit = edit
    const power = active || paused ? this.master : 0
    const autoBuild = auto ? build : 0
    const mood = read('reach', 0.3)
    const phase = ((beat % 12) + 12) % 12
    const dt = reset ? 1 : Math.max(0, Math.min(0.25, frame.deltaTimeSec || 0))
    const blend = paused && !reset ? 0 : 1 - Math.exp(-dt * 14)
    const score = (id: string) => this.musical?.targetLevels[id] ?? 0
    const low = Math.max(sub, bass)
    let aperture = 0
    for (let i = 0; i < this.portal.length; i++) {
      const z = 12 - i * 6
      let local = 0
      for (const n of this.notes) if (n.state!=='upcoming') local = Math.max(local, n.gain * Math.max(0, 1 - Math.abs(z - n.z) / (3 + mood * 6 + n.length / 2)))
      let architectural = 0
      if (this.pattern === 'sequential-ignition') architectural = band(i - phase, 2)
      if (this.pattern === 'reverse-surge') architectural = band(11 - i - phase, 2)
      if (this.pattern === 'convergence') architectural = Math.pow(i / 11, 2) * (0.2 + autoBuild * 0.8)
      if (this.pattern === 'split-bank') architectural = (i % 2 === Math.floor(beat / 2) % 2 ? 0.75 : 0.05)
      if (this.pattern === 'aperture-lock') architectural = i >= 8 ? 0.85 : 0.03
      const audio = reactivity * (0.2 * low + 0.45 * kick * (i % 2 === 0 ? 1 : 0.4) + 0.4 * snare * (i % 2 === 1 ? 1 : 0.2) + 0.7 * drop + 0.3 * downbeat * (i >= 9 ? 1 : 0.3) + 0.35 * bar * band(i - (1 - bar) * 11, 2))
      const target = power * Math.min(1, local * 0.9 + architectural * (0.35 + 0.35 * energy * reactivity) + audio + score(`portal:${i}`) * 0.8)
      this.portal[i] += (target - this.portal[i]) * blend
      if (i >= 9) aperture = Math.max(aperture, target)
    }
    const arrival=this.notes.reduce((level,n)=>n.arriving?Math.max(level,n.gain):level,0)
    this.aperture += (Math.max(aperture, power*arrival, power * Math.min(1, reactivity * (0.4 * kick + drop) + score('aperture'))) - this.aperture) * blend
    this.strips = power * Math.min(1, reactivity * (0.55 * low + 0.45 * kick + 0.8 * drop + 0.3 * autoBuild) + score('strips') * 0.7)
    this.tubes = power * Math.min(1, reactivity * (0.6 * high + 0.5 * snare + 0.3 * vocal + 0.6 * phrase + 0.6 * section) + score('strips') * 0.4)
    this.spin = beat * Math.PI / 4

    this.size.fill(0); this.level.fill(0)
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i]!
      // A struck note flashes, then settles while it is held.
      const strike = n.active ? Math.exp(-n.age * 4.5) : 0
      const drive = 1 + reactivity * (0.7 * kick + 0.45 * bass + 0.3 * energy + 0.3 * high)
      const accent = reactivity * (0.7 * snare * (n.lane % 2 === this.snares % 2 ? 1 : 0.15) + 0.3 * downbeat + 1.1 * drop) + score(`lane:${n.lane}`)
      const progress = clamp01((NEAR_Z - n.z) / (NEAR_Z - FAR_Z))
      for (let s = 0; s < ACCELERATOR_SIDES.length; s++) {
        const lit = n.gain * acceleratorPatternLevel(this.pattern, progress, s, beat) * drive + (n.state === 'upcoming' ? 0.3 : 1) * accent + 1.1 * strike + (n.arriving ? 0.6 : 0)
        this.level[i * ACCELERATOR_SIDES.length + s] = this.master * Math.min(2.6, lit)
      }
      this.size[i] = (n.state === 'upcoming' ? 0.85 : 1) * (1 + 0.35 * strike + reactivity * (0.22 * kick + 0.1 * bass + 0.2 * drop))
    }
    this.identity = identity; this.lastTime = time
  }
}
