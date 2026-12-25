import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { createMetroField, metropolisField, type MetroField } from './MetropolisChoreography'
import { metroRise, type MetroCity } from './MetropolisCity'
import {
  METRO_PANEL_COUNT, METRO_SIGN_COUNT, METROPOLIS_PALETTE, METROPOLIS_PATTERNS, METROPOLIS_PRESET_KEY, METROPOLIS_SCHEMES, METROPOLIS_SCHEME_COLORS,
  metropolisSignText, type MetroColors, type MetroPalette, type MetroPattern, type MetroScheme,
} from './MetropolisDomain'
import { METROPOLIS_MUSICAL_AUTHORING } from './MetropolisMusicalAuthoring'

const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
/** Beats a detected drop holds the spotlighting (eight bars). */
export const METROPOLIS_DROP_BEATS = 32
/** Beats the finished city takes to come down before it is built again. */
export const METROPOLIS_DISMANTLE_BEATS = 8
export type MetroStage = 'standing' | 'building' | 'complete' | 'dismantling'

/** The frame-by-frame state of the city: its construction, orbit and lighting. The scene only reads it. */
export class MetropolisPerformance {
  readonly field: MetroField
  private readonly target: MetroField
  /** How high each tower stands, in metres. */
  readonly rise: Float32Array
  readonly palette: MetroPalette = { ...METROPOLIS_PALETTE }
  readonly colors: MetroColors = { ...METROPOLIS_SCHEME_COLORS.ember }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly signs: string[] = Array.from({ length: METRO_SIGN_COUNT }, (_, i) => metropolisSignText('', i))
  intensity = 0.85
  leds = 1
  screens = 1
  windows = 1
  spotlight = 0.8
  haze = 0.5
  mediaTint = 0.6
  engage = 0
  /** Construction, 0 (bare plaza) to 1 (finished). */
  progress = 1
  stage: MetroStage = 'standing'
  /** The city's turn about its centre, in radians: the orbit as the camera sees it. */
  orbit = 0
  glitch = 0
  /** Counts drops, so the screens can swap which media they show. */
  drops = 0
  pattern: MetroPattern = 'skyline'
  scheme: MetroScheme = 'ember'
  musical: MusicalPerformance | null = null
  beat = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<MetroPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastDrop = 0
  private lastSnare = 0
  private snares = 0
  private snareSide: -1 | 1 = 1
  private dropUntil = -1
  /** The beat construction began, or null while the city simply stands. */
  private origin: number | null = null

  constructor(readonly city: MetroCity, private readonly sample: (index: number) => number) {
    this.field = createMetroField(city); this.target = createMetroField(city)
    this.rise = new Float32Array(city.towers.length).fill(999)
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<MetroPattern>(createCinema2MainframePatternCycle(this.sample, METROPOLIS_PATTERNS.map(p => p.value)), 'skyline')
  }

  inspect() {
    let lit = 0
    for (const v of this.field.strip) if (v > 0.5) lit++
    return {
      ...this.policy.inspect(), city: this.city.name, pattern: this.pattern, engage: this.engage, stage: this.stage, progress: this.progress,
      orbit: this.orbit, litStrips: lit, focus: this.field.focus, panels: [...this.field.panel].map(v => +v.toFixed(3)), dropping: this.dropUntil > this.beat, drops: this.drops, signs: [...this.signs], musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.field.strip.fill(0); this.field.tower.fill(0); this.field.panel.fill(0)
    this.lastTime = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastDrop = 0; this.lastSnare = 0; this.snares = 0; this.dropUntil = -1; this.engage = 0; this.origin = null
    this.progress = 1; this.stage = 'standing'; this.orbit = 0; this.glitch = 0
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

    this.intensity = number('intensity', 0.85)
    this.leds = number('leds', 1, 0, 2)
    this.screens = number('screens', 1, 0, 2)
    this.windows = number('windows', 1, 0, 2)
    this.spotlight = number('spotlight', 0.8)
    this.haze = number('haze', 0.5)
    this.mediaTint = number('media-tint', 0.6)
    for (let i = 0; i < METRO_SIGN_COUNT; i++) this.signs[i] = metropolisSignText(parameters.get(`sign-${i + 1}`), i)
    const colorOf = (key: string, fallback: Cinema2Color): Cinema2Color => {
      const value = parameters.get(key)
      return Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c)) ? [value[0], value[1], value[2], value[3]] as Cinema2Color : fallback
    }
    this.palette.background = colorOf('background-color', METROPOLIS_PALETTE.background)
    this.scheme = METROPOLIS_SCHEMES.find(s => s.value === parameters.get('scheme'))?.value ?? 'ember'
    if (this.scheme === 'custom') {
      this.colors.neon = colorOf('neon-color', METROPOLIS_PALETTE.neon)
      this.colors.type = colorOf('type-color', METROPOLIS_PALETTE.type)
    } else Object.assign(this.colors, METROPOLIS_SCHEME_COLORS[this.scheme])
    const reactivity = number('reactivity', 0.7)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = METROPOLIS_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'skyline'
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

    const musical = resolveMusicalPerformance(frame, METROPOLIS_MUSICAL_AUTHORING, METROPOLIS_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter ? METROPOLIS_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    // Construction: a build of so many bars, as long again standing finished, then down and up again.
    const cycle = parameters.get('build-mode') !== 'built'
    const buildBeats = (Number(parameters.get('build-length')) || 16) * 4, holdEnd = buildBeats * 2, end = holdEnd + METROPOLIS_DISMANTLE_BEATS
    if (active) {
      if (this.origin === null) this.origin = beat
      if (beat - this.origin >= end) this.origin += end
    } else if (!paused) this.origin = null
    // A drop finishes the city at once and holds it for the spotlighting.
    const drop = this.signals.drop
    if (active && drop > 0.6 && this.lastDrop <= 0.6) {
      this.drops++; this.dropUntil = beat + METROPOLIS_DROP_BEATS
      this.origin = beat - buildBeats
    }
    this.lastDrop = drop
    if (this.signals.snare > 0.2 && this.lastSnare <= 0.2) this.snareSide = this.snares++ % 2 === 0 ? 1 : -1
    this.lastSnare = this.signals.snare

    const elapsed = this.origin === null ? null : beat - this.origin
    if (!cycle || elapsed === null) { this.progress = 1; this.stage = 'standing' }
    else if (elapsed < buildBeats) { this.progress = Math.max(0, elapsed / buildBeats); this.stage = 'building' }
    else if (elapsed < holdEnd) { this.progress = 1; this.stage = 'complete' }
    else { this.progress = Math.max(0, 1 - (elapsed - holdEnd) / METROPOLIS_DISMANTLE_BEATS); this.stage = 'dismantling' }
    for (let i = 0; i < this.city.towers.length; i++) this.rise[i] = i === 0 ? 999 : metroRise(this.city.towers[i]!, this.progress)

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)
    if (this.engage < 0.001) this.engage = 0

    // The orbit: one slow pass across the front while the city rises and stands, swinging back while it comes down.
    const range = number('orbit', 16, 0, 30) * Math.PI / 180
    const ease = (t: number) => t * t * (3 - 2 * t)
    let turn: number
    if (elapsed !== null && cycle) turn = range * (elapsed < holdEnd ? ease(elapsed / holdEnd) * 2 - 1 : 1 - 2 * ease(Math.min(1, (elapsed - holdEnd) / METROPOLIS_DISMANTLE_BEATS)))
    else if (elapsed !== null) turn = range * Math.sin(beat * Math.PI / 64)
    else turn = range * 0.5 * Math.sin(frame.elapsedTimeSec * 0.06)
    if (!paused) this.orbit += (turn - this.orbit) * blend(2)

    const dropping = active && this.dropUntil > beat
    this.glitch = dropping ? Math.max(0, 1 - (beat - (this.dropUntil - METROPOLIS_DROP_BEATS)) / 4) : 0

    const target = metropolisField(this.city, {
      pattern: dropping && auto ? 'overload' : this.pattern, beat, ...this.signals, engage: this.engage, snareSide: this.snareSide,
      complete: this.stage === 'complete', dropping, spotlight: this.spotlight,
    }, this.target)
    if (dropping && auto) this.pattern = 'overload'
    this.applyScore(target)
    const attack = blend(40), release = blend(10)
    const move = (current: number, wanted: number) => current + (wanted - current) * (wanted > current ? attack : release)
    for (let i = 0; i < target.strip.length; i++) this.field.strip[i] = move(this.field.strip[i]!, target.strip[i]!)
    for (let i = 0; i < target.tower.length; i++) this.field.tower[i] = move(this.field.tower[i]!, target.tower[i]!)
    for (let i = 0; i < METRO_PANEL_COUNT; i++) this.field.panel[i] = move(this.field.panel[i]!, target.panel[i]!)
    this.field.windows = move(this.field.windows, target.windows)
    this.field.focus = target.focus

    this.identity = identity; this.lastTime = time; this.lastPlaying = active; this.lastEdit = edit
  }

  /** The arrangement score lifts or rests the fixtures it addresses, without flattening the pattern travelling on them. */
  private applyScore(target: MetroField) {
    const score = this.musical
    if (!score) return
    const scored = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const gain = (id: string) => score.rest ? 0.4 : 0.78 + 0.4 * scored(id)
    for (let i = 0; i < target.strip.length; i++) target.strip[i] = Math.min(1, target.strip[i]! * gain('leds') + 0.1 * scored('leds'))
    for (let i = 0; i < target.tower.length; i++) target.tower[i] = Math.min(1.4, target.tower[i]! * gain('towers'))
    for (let i = 0; i < METRO_PANEL_COUNT; i++) target.panel[i] = Math.min(1.5, target.panel[i]! * Math.max(0.7, gain('screens')))
  }
}
