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
  THUNDER_GOD_PALETTE, THUNDER_GOD_PATTERNS, TG_HAMMER_MIN_LIFT, TG_PILLARS, TG_RING_SEGMENTS, createThunderGodStorm, thunderGodStorm,
  type ThunderGodPalette, type ThunderGodPattern,
} from './ThunderGodDomain'
import { THUNDER_GOD_MUSICAL_AUTHORING } from './ThunderGodMusicalAuthoring'

export const THUNDER_GOD_PRESET_KEY = 'drmvyz.cinema2.thunder-god'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** The frame-by-frame state of the storm. The scene only reads it; nothing is allocated per frame. */
export class ThunderGodPerformance {
  /** Smoothed levels the scene draws. */
  readonly storm = createThunderGodStorm()
  private readonly target = createThunderGodStorm()
  readonly palette: ThunderGodPalette = { ...THUNDER_GOD_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.75
  lightning = 1
  channels = 1
  skyFlashes = 1
  haze = 0.35
  turn = 0
  engage = 0
  /** Advances several times per beat; each step re-forks every bolt. */
  strike = 0
  pattern: ThunderGodPattern = 'stormheart'
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  /** Monoliths currently held by a sounding note. */
  readonly held = new Float32Array(TG_PILLARS)

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<ThunderGodPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private lastHitBeat: number | null = null
  private manualChapter: string | null = null
  private strikeClock = 0
  private turnClock = 0

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<ThunderGodPattern>(createCinema2MainframePatternCycle(this.sample, THUNDER_GOD_PATTERNS.map(p => p.value)), 'stormheart')
  }

  inspect() {
    let arcs = 0, lit = 0
    for (let i = 0; i < TG_PILLARS; i++) { if (this.storm.arc[i]! > 0.3) arcs++; if (this.storm.pillar[i]! > 0.3) lit++ }
    return {
      ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, strike: this.strike, activeArcs: arcs, litPillars: lit,
      hammerLift: this.storm.hammerLift, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    for (const value of Object.values(this.storm)) if (value instanceof Float32Array) value.fill(0)
    Object.assign(this.storm, { circuit: 0, skyArc: 0, headArc: 0, altarArc: 0, skyFlash: 0, hammerLift: 0 })
    this.held.fill(0)
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.lastHitBeat = null
    this.manualChapter = null; this.strikeClock = 0; this.strike = 0; this.turnClock = 0; this.turn = 0; this.engage = 0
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

    for (const key of Object.keys(this.palette) as (keyof ThunderGodPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : THUNDER_GOD_PALETTE[key]
    }
    this.intensity = number('intensity', 0.75)
    this.lightning = number('bolt-power', 1)
    this.channels = number('energy-channels', 1)
    this.skyFlashes = number('sky-flashes', 1)
    this.haze = number('haze', 0.35)
    const reactivity = number('reactivity', 0.65)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = THUNDER_GOD_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'stormheart'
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

    const musical = resolveMusicalPerformance(frame, THUNDER_GOD_MUSICAL_AUTHORING, THUNDER_GOD_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? THUNDER_GOD_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const stepped = reset || this.lastBeat == null ? 0 : Math.max(0, Math.min(2, beat - this.lastBeat))
    const rate = number('strike-rate', 1, 0.25, 2)
    if (reset || this.lastBeat == null) this.strikeClock = beat * 4 * rate
    else this.strikeClock += stepped * 4 * rate
    this.strike = Math.floor(this.strikeClock)
    this.turnClock += stepped
    // Slow sway, not a spin: the knot always stays readable from the front.
    this.turn = Math.sin(this.turnClock * Math.PI / 16) * number('hammer-turn', 0.25) * 0.55

    if (active && (frame.audio?.rhythm.kick || frame.audio?.rhythm.snare)) this.lastHitBeat = beat
    const idleDelta = delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    const target = thunderGodStorm({
      pattern: this.pattern, beat, ...this.signals,
      hasRhythm: this.lastHitBeat != null && beat - this.lastHitBeat < 4,
      engage: this.engage,
    }, this.target)

    this.applyNotes(frame, active || paused)
    this.applyScore()
    const lift = number('levitation', 0.5)
    target.hammerLift *= 0.5 + lift
    target.hammerLift += (lift * 0.14 * Math.sin(beat * Math.PI / 4)) * this.engage
    target.hammerLift = Math.max(TG_HAMMER_MIN_LIFT, target.hammerLift)

    // Bolts snap on and linger briefly; channels and the hammer move more heavily.
    const fast = blend(30), slow = blend(12), drift = blend(7)
    const ease = (current: Float32Array, next: Float32Array, amount: number) => { for (let i = 0; i < current.length; i++) current[i] = current[i]! + (next[i]! - current[i]!) * amount }
    ease(this.storm.arc, target.arc, fast); ease(this.storm.pillar, target.pillar, slow); ease(this.storm.fill, target.fill, slow)
    ease(this.storm.ring, target.ring, fast); ease(this.storm.lobes, target.lobes, slow)
    for (const key of ['circuit', 'skyArc', 'headArc', 'altarArc', 'skyFlash'] as const) this.storm[key] += (target[key] - this.storm[key]) * fast
    this.storm.hammerLift += (target.hammerLift - this.storm.hammerLift) * drift

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** Loaded-file notes, when available: a sounding pitch class holds its monolith and bolt for exactly as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    this.held.fill(0)
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const index = Math.floor((((Math.round(note.midi) % 12) + 12) % 12) / 2)
      this.held[index] = Math.max(this.held[index]!, Math.max(0.6, Math.min(1, note.strength)))
    }
    for (let i = 0; i < TG_PILLARS; i++) {
      const level = this.held[i]! * this.engage
      this.target.pillar[i] = Math.max(this.target.pillar[i]!, level)
      this.target.arc[i] = Math.max(this.target.arc[i]!, level * 0.85)
    }
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const floor = score.rest ? 0.15 : 0.45
    for (let i = 0; i < TG_PILLARS; i++) {
      this.target.pillar[i] = Math.min(1, this.target.pillar[i]! * floor + level(`pillar:${i}`))
      this.target.arc[i] = Math.min(1, this.target.arc[i]! * floor + level(`arc:${i}`))
    }
    for (let i = 0; i < TG_RING_SEGMENTS; i++) this.target.ring[i] = Math.min(1, this.target.ring[i]! * floor + level(`ring:${Math.floor(i / 3)}`))
    this.target.skyFlash = Math.min(1, this.target.skyFlash + level('sky'))
    this.target.hammerLift -= level('hammer') * 0.22
  }
}
