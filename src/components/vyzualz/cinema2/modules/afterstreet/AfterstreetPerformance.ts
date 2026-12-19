import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { cinema2TextClockSec, cinema2TextTransitionsEnabled } from '../Cinema2TextChangeTransition'
import {
  AFTERSTREET_FORMATIONS, AFTERSTREET_PALETTE, AFTERSTREET_PATTERNS, AFTERSTREET_WINDOWS, AS_COLUMNS, AS_FLOORS, AS_PANELS, AS_ROAD_SEGMENTS, AS_SLATS, AS_STRIPS,
  afterstreetField, createAfterstreetField, type AfterstreetImpulse, type AfterstreetPalette, type AfterstreetPattern,
} from './AfterstreetDomain'
import { AFTERSTREET_MUSICAL_AUTHORING, AFTERSTREET_ZONES } from './AfterstreetMusicalAuthoring'
import { normalizeAfterstreetLine } from './AfterstreetText'

export const AFTERSTREET_PRESET_KEY = 'drmvyz.cinema2.afterstreet'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
const MAX_IMPULSES = 12

/** The frame-by-frame state of the block. The scene only reads it. */
export class AfterstreetPerformance {
  /** Smoothed levels the scene draws. */
  readonly field = createAfterstreetField()
  private readonly target = createAfterstreetField()
  readonly palette: AfterstreetPalette = { ...AFTERSTREET_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.75
  windowLight = 1
  warmWindows = 0.55
  panelLight = 1
  panelTravel = 0.7
  neon = 1
  shutterLift = 0.6
  textSize = 1
  textGlow = 0.8
  sculptureMotion = 0.4
  haze = 0.2
  engage = 0
  beat = 0
  pattern: AfterstreetPattern = 'street-pulse'
  /** Typed lines as they will be drawn. */
  lines: readonly string[] = []
  textClockSec = 0
  textTransitions = false
  musical: MusicalPerformance | null = null
  melodicAvailable = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<AfterstreetPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private readonly impulses: (AfterstreetImpulse & { beat: number })[] = []
  private lastKick: string | null = null
  private lastSnare: string | null = null
  private lastHitBeat: number | null = null
  private sectionLatched = false
  private sections = 0

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<AfterstreetPattern>(createCinema2MainframePatternCycle(this.sample, AFTERSTREET_PATTERNS.map(p => p.value)), 'street-pulse')
  }

  get formation() { return AFTERSTREET_FORMATIONS[this.sections % AFTERSTREET_FORMATIONS.length]! }

  inspect() {
    let windows = 0
    for (let i = 0; i < this.field.windows.length; i++) if (this.field.windows[i]! > 0.3) windows++
    return {
      ...this.policy.inspect(), pattern: this.pattern, formation: this.formation, engage: this.engage, litWindows: windows, impulses: this.impulses.length,
      shutter: this.field.shutter, lines: [...this.lines], melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    const fresh = createAfterstreetField()
    for (const [key, value] of Object.entries(this.field)) if (value instanceof Float32Array) value.set(fresh[key as 'windows'])
    Object.assign(this.field, { lamps: 0, shutter: 0, letters: 0, left: 0, right: 0 })
    this.impulses.length = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastKick = null; this.lastSnare = null; this.lastHitBeat = null; this.sectionLatched = false; this.sections = 0; this.engage = 0
  }

  private strike(side: 0 | 1 | 2, beat: number, strength: number) {
    this.impulses.push({ side, beat, age: 0, strength })
    if (this.impulses.length > MAX_IMPULSES) this.impulses.shift()
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const transport = frame.transport
    const number = (key: string, fallback: number, min = 0, max = 1) => {
      const value = parameters.get(key)
      return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
    }
    const time = transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - 0.035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()

    const present = transport?.sourcePresent === true
    const paused = transport?.paused === true
    const active = transport?.playing === true && transport.animationActive && !paused
    const bpmSync = parameters.get('bpm-sync') !== false && transport?.bpmSync !== false
    const beat = this.clock.update(frame, bpmSync).beats
    this.beat = beat

    for (const key of Object.keys(this.palette) as (keyof AfterstreetPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : AFTERSTREET_PALETTE[key]
    }
    this.intensity = number('intensity', 0.75)
    this.windowLight = number('window-light', 1)
    this.warmWindows = number('warm-windows', 0.55)
    this.panelLight = number('panel-light', 1)
    this.panelTravel = number('panel-travel', 0.7)
    this.neon = number('neon', 1)
    this.shutterLift = number('shutter-lift', 0.6)
    this.textSize = number('text-size', 1, 0.5, 1.15)
    this.textGlow = number('text-glow', 0.8)
    this.sculptureMotion = number('sculpture-motion', 0.4)
    this.haze = number('haze', 0.2)
    const two = parameters.get('line-mode') === 'two'
    this.lines = [normalizeAfterstreetLine(parameters.get('line-1')), two ? normalizeAfterstreetLine(parameters.get('line-2')) : ''].filter(Boolean)
    this.textClockSec = cinema2TextClockSec(frame)
    this.textTransitions = cinema2TextTransitionsEnabled(frame)

    const reactivity = number('reactivity', 0.65)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = AFTERSTREET_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'street-pulse'
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(value => value === parameters.get('trigger')) ?? 'bar4'
    const controls = this.policy.update({ saved: { patternChange: parameters.get('pattern-change') === true, trigger }, mood: frame.mood, autoPerformance: auto })
    const edit = parameters.getEditRevision?.('pattern')
    const edited = this.lastEdit !== undefined && edit !== this.lastEdit
    const event = active ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset || !this.lastPlaying ? null : this.lastTime) : null
    if (active && !this.lastPlaying) this.suppressedEvent = event
    if (event !== this.suppressedEvent) this.suppressedEvent = null
    const selected = this.controller.update({
      authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: edited,
      triggerEventId: event === this.suppressedEvent ? null : event,
    }).activePattern

    const musical = resolveMusicalPerformance(frame, AFTERSTREET_MUSICAL_AUTHORING, AFTERSTREET_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? AFTERSTREET_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    // Each new section moves the panels into the next formation.
    if (active && this.signals.section > 0.35 && !this.sectionLatched) { this.sections++; this.sectionLatched = true }
    else if (this.signals.section < 0.1) this.sectionLatched = false

    // Percussive hits launch fronts that travel down the street. Without rhythm facts the beat clock strikes instead.
    if (active) {
      const kick = frame.audio?.rhythm.kick ?? null, snare = frame.audio?.rhythm.snare ?? null
      const split = this.pattern === 'call-response'
      if (kick && kick.id !== this.lastKick) { this.strike(split ? 0 : 2, beat, reactivity); this.lastHitBeat = beat }
      if (snare && snare.id !== this.lastSnare) { this.strike(split ? 1 : 2, beat, reactivity * 0.75); this.lastHitBeat = beat }
      this.lastKick = kick?.id ?? this.lastKick; this.lastSnare = snare?.id ?? this.lastSnare
      const silentGrid = this.lastHitBeat == null || beat - this.lastHitBeat > 4
      if (silentGrid && this.lastBeat != null && Math.floor(beat) !== Math.floor(this.lastBeat)) {
        this.strike(split ? (Math.floor(beat) % 2 ? 1 : 0) : 2, Math.floor(beat), reactivity * 0.8)
      }
    }
    for (let i = this.impulses.length - 1; i >= 0; i--) {
      const impulse = this.impulses[i]!
      impulse.age = beat - impulse.beat
      if (impulse.age > 3 || impulse.age < 0 || (!active && !paused)) this.impulses.splice(i, 1)
    }

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0)) || 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-delta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    const target = afterstreetField({
      pattern: this.pattern, beat, ...this.signals, impulses: this.impulses, waveSpeed: number('wave-speed', 1, 0.25, 2) * 0.72,
      formation: this.formation, engage: this.engage,
    }, this.target)

    this.applyNotes(frame, active || paused)
    this.applyScore()

    // Lamps snap on; panels and the shutter are heavy and move more slowly.
    const fast = blend(28), soft = blend(12), heavy = blend(4.5)
    const ease = (current: Float32Array, next: Float32Array, amount: number) => { for (let i = 0; i < current.length; i++) current[i] = current[i]! + (next[i]! - current[i]!) * amount }
    ease(this.field.windows, target.windows, fast); ease(this.field.strips, target.strips, fast); ease(this.field.road, target.road, fast)
    ease(this.field.ledges, target.ledges, soft); ease(this.field.slats, target.slats, soft); ease(this.field.plinth, target.plinth, fast)
    ease(this.field.panelY, target.panelY, heavy); ease(this.field.panelTilt, target.panelTilt, heavy)
    this.field.shutter += (target.shutter - this.field.shutter) * heavy
    for (const key of ['lamps', 'letters', 'left', 'right'] as const) this.field[key] += (target[key] - this.field[key]) * soft

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** Loaded-file notes, when available: register picks the floor, pitch class the column, held for the length of the note. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const midi = Math.round(note.midi), floor = Math.max(0, Math.min(AS_FLOORS - 1, Math.floor((midi - 36) / 9)))
      const column = (((midi % 12) + 12) % 12)
      const level = Math.max(0.55, Math.min(1, note.strength)) * this.engage
      for (let side = 0; side < 2; side++) {
        const index = side * AS_COLUMNS * AS_FLOORS + (AS_COLUMNS - 1 - column) * AS_FLOORS + floor
        this.target.windows[index] = Math.max(this.target.windows[index]!, level)
      }
    }
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const floor = score.rest ? 0.15 : 0.5
    for (const w of AFTERSTREET_WINDOWS) {
      const zone = Math.min(AFTERSTREET_ZONES - 1, Math.floor(w.depth * AFTERSTREET_ZONES))
      this.target.windows[w.index] = Math.min(1, this.target.windows[w.index]! * floor + level(`${w.side < 0 ? 'left' : 'right'}:${zone}`))
    }
    for (let i = 0; i < AS_PANELS * AS_STRIPS; i++) this.target.strips[i] = Math.min(1, this.target.strips[i]! * floor + level(`panel:${Math.floor(i / AS_STRIPS)}`))
    for (let i = 0; i < AS_ROAD_SEGMENTS * 2; i++) this.target.road[i] = Math.min(1, this.target.road[i]! * floor + level(i < AS_ROAD_SEGMENTS ? 'road:left' : 'road:right'))
    const shutter = level('shutter')
    for (let i = 0; i < AS_SLATS; i++) this.target.slats[i] = Math.min(1, this.target.slats[i]! + shutter)
    this.target.shutter = Math.max(this.target.shutter, shutter > 0.6 ? shutter : 0)
  }
}
