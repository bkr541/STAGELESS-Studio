import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import {
  NA_ARC_TOWERS, NA_ARCS, NA_BANKS, NA_LEGS, NEEDLE_ARRAY_PALETTE, NEEDLE_ARRAY_PATTERNS, NEEDLE_ARRAY_TOWERS, NA_TOWERS, createNeedleArrayField, needleArrayField,
  type NeedleArrayPalette, type NeedleArrayPattern,
} from './NeedleArrayDomain'
import { NEEDLE_ARRAY_MUSICAL_AUTHORING } from './NeedleArrayMusicalAuthoring'

export const NEEDLE_ARRAY_PRESET_KEY = 'drmvyz.cinema2.needle-array'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
/** No shock has happened yet. */
const NO_EVENT = 999

/** The frame-by-frame state of the array. The scene only reads it; nothing is allocated per frame. */
export class NeedleArrayPerformance {
  /** Smoothed field the scene draws. */
  readonly field = createNeedleArrayField()
  private readonly target = createNeedleArrayField()
  readonly palette: NeedleArrayPalette = { ...NEEDLE_ARRAY_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.75
  arcPower = 1
  shockPower = 1
  floorGlow = 1
  sway = 0.8
  legMotion = 1
  finSpread = 1
  haze = 0.35
  engage = 0
  /** Advances several times per beat; each step re-forks every arc. */
  strike = 0
  pattern: NeedleArrayPattern = 'bend'
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  /** Banks (and their legs) currently held by a sounding note. */
  readonly held = new Float32Array(NA_BANKS)

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<NeedleArrayPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private lastHitBeat: number | null = null
  private manualChapter: string | null = null
  private strikeClock = 0
  private eventAge = NO_EVENT
  private lastDrop = 0
  private lastKick = 0

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<NeedleArrayPattern>(createCinema2MainframePatternCycle(this.sample, NEEDLE_ARRAY_PATTERNS.map(p => p.value)), 'bend')
  }

  inspect() {
    let arcs = 0, charged = 0
    for (let i = 0; i < NA_ARCS; i++) if (this.field.arc[i]! > 0.3) arcs++
    for (let i = 0; i < NA_TOWERS; i++) if (this.field.charge[i]! > 0.3) charged++
    return {
      ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, strike: this.strike, activeArcs: arcs, chargedTowers: charged,
      shockAge: this.eventAge, bodyLift: this.field.bodyLift, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    for (const value of Object.values(this.field)) if (value instanceof Float32Array) value.fill(0)
    this.field.legReach.fill(3.3)
    Object.assign(this.field, { bodyLift: 0, bodyForward: 0, bodyPitch: 0, fin: 0.2, eyes: 0.12, core: 0.1, floor: 0, flash: 0, spin: 0 })
    this.held.fill(0)
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.lastHitBeat = null
    this.manualChapter = null; this.strikeClock = 0; this.strike = 0; this.engage = 0; this.eventAge = NO_EVENT; this.lastDrop = 0; this.lastKick = 0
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

    for (const key of Object.keys(this.palette) as (keyof NeedleArrayPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : NEEDLE_ARRAY_PALETTE[key]
    }
    this.intensity = number('intensity', 0.75)
    this.arcPower = number('arc-power', 1)
    this.shockPower = number('shock-power', 1)
    this.floorGlow = number('floor-glow', 1)
    this.sway = number('needle-sway', 0.8)
    this.legMotion = number('leg-motion', 1)
    this.finSpread = number('fin-spread', 1)
    this.haze = number('haze', 0.35)
    const reactivity = number('reactivity', 0.65)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = NEEDLE_ARRAY_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'bend'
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

    const musical = resolveMusicalPerformance(frame, NEEDLE_ARRAY_MUSICAL_AUTHORING, NEEDLE_ARRAY_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? NEEDLE_ARRAY_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const stepped = reset || this.lastBeat == null ? 0 : Math.max(0, Math.min(2, beat - this.lastBeat))
    const rate = number('strike-rate', 1, 0.25, 2)
    if (reset || this.lastBeat == null) this.strikeClock = beat * 4 * rate
    else this.strikeClock += stepped * 4 * rate
    this.strike = Math.floor(this.strikeClock)

    // A drop always throws a shock ring; Shockwave also throws one on every kick.
    const drop = this.signals.drop, kick = this.signals.kick
    this.eventAge = Math.min(NO_EVENT, this.eventAge + stepped)
    if (active && ((drop > 0.6 && this.lastDrop <= 0.6) || (this.pattern === 'shockwave' && kick > 0.6 && this.lastKick <= 0.6))) this.eventAge = 0
    this.lastDrop = drop; this.lastKick = kick

    if (active && (frame.audio?.rhythm.kick || frame.audio?.rhythm.snare)) this.lastHitBeat = beat
    const idleDelta = delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    const target = needleArrayField({
      pattern: this.pattern, beat, ...this.signals,
      hasRhythm: this.lastHitBeat != null && beat - this.lastHitBeat < 4,
      engage: this.engage, eventAge: this.eventAge,
    }, this.target)

    this.applyNotes(frame, active || paused)
    this.applyScore()

    // Arcs snap on and linger briefly; towers, legs and the body move more heavily.
    const fast = blend(30), slow = blend(12), drift = blend(7)
    const field = this.field
    const ease = (current: Float32Array, next: Float32Array, amount: number) => { for (let i = 0; i < current.length; i++) current[i] = current[i]! + (next[i]! - current[i]!) * amount }
    ease(field.arc, target.arc, fast); ease(field.charge, target.charge, slow); ease(field.bank, target.bank, slow)
    ease(field.bend, target.bend, drift); ease(field.sway, target.sway, drift)
    ease(field.legReach, target.legReach, drift); ease(field.legLift, target.legLift, slow); ease(field.legSwing, target.legSwing, drift)
    ease(field.charging, target.charging, slow)
    field.ring.set(target.ring); field.ringLevel.set(target.ringLevel)
    for (const key of ['fin', 'eyes', 'core', 'floor', 'flash'] as const) field[key] += (target[key] - field[key]) * (key === 'flash' ? fast : slow)
    for (const key of ['bodyLift', 'bodyForward', 'bodyPitch'] as const) field[key] += (target[key] - field[key]) * drift
    field.spin = target.spin

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** Loaded-file notes, when available: a sounding pitch class holds its tower bank and leg for exactly as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    this.held.fill(0)
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const bank = Math.floor((((Math.round(note.midi) % 12) + 12) % 12) * NA_BANKS / 12)
      this.held[bank] = Math.max(this.held[bank]!, Math.max(0.6, Math.min(1, note.strength)))
    }
    for (let bank = 0; bank < NA_BANKS; bank++) {
      const level = this.held[bank]! * this.engage
      if (level <= 0) continue
      this.target.bank[bank] = Math.max(this.target.bank[bank]!, level)
      this.target.legLift[bank] = Math.max(this.target.legLift[bank]!, level * 0.9)
    }
    for (let i = 0; i < NA_TOWERS; i++) {
      const level = this.held[NEEDLE_ARRAY_TOWERS[i]!.bank]! * this.engage * (NEEDLE_ARRAY_TOWERS[i]!.layer === 0 ? 1 : 0.55)
      this.target.charge[i] = Math.max(this.target.charge[i]!, level)
    }
    for (let j = 0; j < NA_ARCS; j++) this.target.arc[j] = Math.max(this.target.arc[j]!, this.held[NEEDLE_ARRAY_TOWERS[NA_ARC_TOWERS[j]!]!.bank]! * this.engage * 0.85)
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const floor = score.rest ? 0.15 : 0.45
    for (let i = 0; i < NA_TOWERS; i++) this.target.charge[i] = Math.min(1, this.target.charge[i]! * floor + level(`bank:${NEEDLE_ARRAY_TOWERS[i]!.bank}`) * (NEEDLE_ARRAY_TOWERS[i]!.layer === 0 ? 1 : 0.6))
    for (let j = 0; j < NA_ARCS; j++) this.target.arc[j] = Math.min(1, this.target.arc[j]! * floor + level(`arc:${j}`))
    for (let k = 0; k < NA_LEGS; k++) this.target.legLift[k] = Math.min(1.6, this.target.legLift[k]! * floor + level(`leg:${k}`) * 0.8)
    this.target.core = Math.min(1, this.target.core + level('core') * 0.6)
    this.target.fin = Math.min(1, this.target.fin + level('fins') * 0.5)
    this.target.floor = Math.min(1, this.target.floor + level('floor'))
  }
}
