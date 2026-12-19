import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { VECTOR_FOUNDRY_MUSICAL_AUTHORING } from './VectorFoundryMusicalAuthoring'
import {
  VECTOR_FOUNDRY_LEADS, VECTOR_FOUNDRY_PALETTE, VECTOR_FOUNDRY_PATTERNS, VF_CELLS, VF_KEEL_TILES, VF_RETRACTED, VF_RIBS, VF_ROWS,
  createVectorFoundryArchitecture, vectorFoundryArchitecture, vectorFoundryCells, vectorFoundryCellState, type VectorFoundryCellState, type VectorFoundryImpulse, type VectorFoundryPalette, type VectorFoundryPattern,
} from './VectorFoundryDomain'

export const VECTOR_FOUNDRY_PRESET_KEY = 'drmvyz.cinema2.vector-foundry'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
const NOTE_FLIGHT_SEC = 1.6

const frac = (value: number) => value - Math.floor(value)
const crest = (cycles: number) => (0.5 + 0.5 * Math.cos(cycles * Math.PI * 2)) ** 2

/** The frame-by-frame state of the machine. The scene only reads these arrays; nothing here allocates per cell. */
export class VectorFoundryPerformance {
  readonly cells = vectorFoundryCells()
  readonly lengths = new Float32Array(VF_CELLS).fill(VF_RETRACTED)
  readonly lights = new Float32Array(VF_CELLS)
  readonly keel = new Float32Array(VF_KEEL_TILES)
  readonly terminus = new Float32Array(3)
  /** Smoothed levels of the rib arches, ceiling, trench and terminus core; the collars trail their own cells. */
  readonly architecture = createVectorFoundryArchitecture()
  private readonly architectureTarget = createVectorFoundryArchitecture()
  readonly collars = new Float32Array(VF_CELLS)
  readonly palette: VectorFoundryPalette = { ...VECTOR_FOUNDRY_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.75
  accentLight = 0.75
  haze = 0.1
  engage = 0
  pattern: VectorFoundryPattern = 'forward-induction'
  musical: MusicalPerformance | null = null
  melodicAvailable = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<VectorFoundryPattern>
  private readonly noteLevels = new Float32Array(VF_ROWS * VF_RIBS)
  private readonly impulses: VectorFoundryImpulse[] = []
  private readonly scratch: VectorFoundryCellState = { length: 0, light: 0 }
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private lastKick = ''
  private lastSnare = ''
  private lastHitBeat: number | null = null
  private manualChapter: string | null = null
  private travel = 0

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<VectorFoundryPattern>(createCinema2MainframePatternCycle(this.sample, VECTOR_FOUNDRY_PATTERNS.map(p => p.value)), 'forward-induction')
  }

  inspect() {
    let lit = 0, longest = 0
    for (let i = 0; i < VF_CELLS; i++) { if (this.lights[i]! > 0.3) lit++; longest = Math.max(longest, this.lengths[i]!) }
    return {
      ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, travel: this.travel,
      litCells: lit, longestCell: longest, litArches: this.architecture.arches.filter(v => v > 0.3).length, core: this.architecture.core, impulses: this.impulses.length, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.lengths.fill(VF_RETRACTED); this.lights.fill(0); this.keel.fill(0); this.terminus.fill(0); this.noteLevels.fill(0)
    this.architecture.arches.fill(0); this.architecture.ceiling.fill(0); this.architecture.trench.fill(0); this.architecture.core = 0; this.architecture.collars = 0; this.collars.fill(0)
    this.impulses.length = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.lastKick = ''; this.lastSnare = ''
    this.lastHitBeat = null; this.manualChapter = null; this.travel = 0; this.engage = 0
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

    for (const key of Object.keys(this.palette) as (keyof VectorFoundryPalette)[]) {
      const value = parameters.get(key)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : VECTOR_FOUNDRY_PALETTE[key]
    }
    this.intensity = number('intensity', 0.75)
    this.accentLight = number('accent-light', 0.75)
    this.haze = number('haze', 0.1, 0, 0.35)
    const reactivity = number('reactivity', 0.65)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = VECTOR_FOUNDRY_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'forward-induction'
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

    const musical = resolveMusicalPerformance(frame, VECTOR_FOUNDRY_MUSICAL_AUTHORING, VECTOR_FOUNDRY_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? VECTOR_FOUNDRY_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    const rate = number('propagation-rate', 1, 0.25, 2)
    if (reset || this.lastBeat == null) this.travel = beat * rate / 4
    else this.travel += Math.max(0, Math.min(2, beat - this.lastBeat)) * rate / 4 * (1 + this.signals.drop)

    this.updateImpulses(frame, beat, active, reactivity)
    this.updateNotes(frame, active || paused)

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    const signal = this.signals
    const input = {
      pattern: this.pattern, travel: this.travel, beat,
      waveLength: number('wave-length', 0.55, 0.1, 1), phaseOffset: number('phase-offset', 0.5), stroke: number('cell-stroke', 1, 0, 1.75),
      bass: signal.bass, mid: signal.mid, high: signal.high, vocal: signal.vocal, build: signal.build,
      kick: signal.kick, snare: signal.snare, downbeat: signal.downbeat, drop: signal.drop, section: signal.section,
      hasRhythm: this.lastHitBeat != null && beat - this.lastHitBeat < 4,
      impulses: this.impulses, engage: this.engage,
    }
    const score = this.musical
    const lengthBlend = blend(14), lightBlend = blend(24)
    for (let i = 0; i < VF_CELLS; i++) {
      const cell = this.cells[i]!
      const state = vectorFoundryCellState(cell, input, this.scratch)
      let { length, light } = state
      const note = this.noteLevels[cell.row * VF_RIBS + cell.rib]! * this.engage
      if (note > 0) {
        light = Math.max(light, note)
        length = Math.max(length, Math.min(cell.maxLength, VF_RETRACTED + note * input.stroke * cell.variation))
      }
      if (score) {
        const level = Math.max(score.targetLevels[`rib-${cell.side < 0 ? 'l' : 'r'}:${cell.rib}`] ?? 0, score.targetLevels[`row:${cell.row}`] ?? 0) * this.engage
        light = Math.min(1, light * (score.rest ? 0.15 : 0.45) + level)
        length = Math.max(length, Math.min(cell.maxLength, VF_RETRACTED + level * input.stroke * cell.variation))
      }
      this.lengths[i] = this.lengths[i]! + (length - this.lengths[i]!) * lengthBlend
      this.lights[i] = this.lights[i]! + (light - this.lights[i]!) * lightBlend
    }

    const next = vectorFoundryArchitecture(input, this.architectureTarget), now = this.architecture
    if (score) {
      const arches = VECTOR_FOUNDRY_LEADS[this.pattern].includes('arches')
      for (let k = 0; k < next.arches.length; k++) {
        const level = arches ? (score.targetLevels[`rib-${k < VF_RIBS ? 'l' : 'r'}:${k % VF_RIBS}`] ?? 0) * this.engage : 0
        next.arches[k] = Math.min(1, next.arches[k]! * (score.rest ? 0.15 : 0.45) + level)
      }
      next.core = Math.max(next.core, (score.targetLevels.terminus ?? 0) * 0.8 * this.engage)
    }
    const ease = (current: Float32Array, goal: Float32Array, amount: number) => { for (let k = 0; k < current.length; k++) current[k] = current[k]! + (goal[k]! - current[k]!) * amount }
    ease(now.arches, next.arches, lightBlend); ease(now.ceiling, next.ceiling, lightBlend); ease(now.trench, next.trench, blend(10))
    now.core += (next.core - now.core) * blend(8)
    now.collars += (next.collars - now.collars) * blend(8)
    // Collars light and fade behind their cell.
    const trail = blend(5)
    for (let i = 0; i < VF_CELLS; i++) this.collars[i] = this.collars[i]! + (this.lights[i]! * now.collars - this.collars[i]!) * trail

    for (let j = 0; j < VF_KEEL_TILES; j++) {
      const chase = crest(j / 6 - this.travel * 2)
      this.keel[j] = this.engage * Math.min(1, 0.25 + 0.55 * chase + 0.4 * signal.kick + 0.3 * signal.downbeat + signal.drop)
    }
    for (let ring = 0; ring < 3; ring++) {
      const sweep = crest(ring / 3 - this.travel)
      const level = 0.3 + 0.35 * sweep * signal.energy + 0.5 * signal.phrase * crest(ring / 3 - frac(beat / 4)) + 0.4 * signal.bar + signal.drop + (score?.targetLevels.terminus ?? 0)
      this.terminus[ring] = 0.12 + this.engage * Math.min(1, level)
    }

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** Kick drives the left bank and snare the right, each as its own travelling impulse. */
  private updateImpulses(frame: Cinema2ModuleUpdateContext['frame'], beat: number, active: boolean, reactivity: number) {
    for (let i = this.impulses.length - 1; i >= 0; i--) {
      const age = beat - this.impulses[i]!.beat
      if (age < 0 || age > 2) this.impulses.splice(i, 1)
    }
    if (!active || reactivity <= 0) return
    for (const [hit, side] of [[frame.audio?.rhythm.kick, -1], [frame.audio?.rhythm.snare, 1]] as const) {
      if (!hit || hit.id === (side < 0 ? this.lastKick : this.lastSnare)) continue
      if (side < 0) this.lastKick = hit.id
      else this.lastSnare = hit.id
      this.lastHitBeat = beat
      this.impulses.push({ side, beat, strength: Math.min(1, reactivity * 1.3) })
      if (this.impulses.length > 8) this.impulses.shift()
    }
  }

  /** Loaded-file notes, when available: register picks the row and the note travels down the tunnel. Position comes from file time. */
  private updateNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    this.noteLevels.fill(0)
    if (!melodic || !engaged) return
    for (const list of [melodic.active, melodic.recent]) for (const note of list) {
      const age = melodic.timeSec - note.startSec
      if (age < 0 || age > NOTE_FLIGHT_SEC) continue
      const row = Math.max(0, Math.min(VF_ROWS - 1, Math.floor((note.midi - 36) / 12)))
      const front = age / NOTE_FLIGHT_SEC * (VF_RIBS - 1)
      const gain = Math.max(0.35, Math.min(1, note.strength))
      for (let rib = Math.max(0, Math.floor(front) - 1); rib <= Math.min(VF_RIBS - 1, Math.ceil(front) + 1); rib++) {
        const index = row * VF_RIBS + rib
        this.noteLevels[index] = Math.max(this.noteLevels[index]!, gain * Math.max(0, 1 - Math.abs(rib - front) / 1.5))
      }
    }
  }
}
