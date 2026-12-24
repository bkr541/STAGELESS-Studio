import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import {
  FIVE_AM_CELL_COUNT, FIVE_AM_ELEMENTS, FIVE_AM_ELEMENT_COUNT, FIVE_AM_PALETTE, FIVE_AM_PATTERNS, FIVE_AM_SCHEMES, FIVE_AM_SCHEME_COLORS, FIVE_AM_TYPES,
  FIVE_AM_TUNNEL_DROP, FIVE_AM_TUNNEL_STATES, type FiveAmColors, type FiveAmPalette, type FiveAmPattern, type FiveAmScheme, type FiveAmType,
} from './FiveAmDomain'
import { FIVE_AM_CELL_START, FiveAmShots, createFiveAmField, fiveAmField, fiveAmLevels, type FiveAmField } from './FiveAmChoreography'
import { FIVE_AM_MUSICAL_AUTHORING } from './FiveAmMusicalAuthoring'

export const FIVE_AM_PRESET_KEY = 'drmvyz.cinema2.five-am'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
/** Beats a detected drop keeps Drop Flood on when Auto Performance is running (four bars). */
export const FIVE_AM_FLOOD_BEATS = 16

/** The frame-by-frame state of the hall. The scene only reads it; nothing is allocated per frame. */
export class FiveAmPerformance {
  /** Smoothed brightness of every cell and element: what the scene draws. */
  readonly field: FiveAmField = createFiveAmField()
  private readonly target = createFiveAmField()
  private readonly shots = new FiveAmShots()
  /** The clock the runs travel on: beats, running faster through a build. */
  private travel = 0
  readonly palette: FiveAmPalette = { ...FIVE_AM_PALETTE }
  /** Element colors after the scheme (or the custom colors) are applied. */
  readonly colors: FiveAmColors = { ...FIVE_AM_SCHEME_COLORS.tunnel }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly enabled = Object.fromEntries(FIVE_AM_TYPES.map(type => [type, true])) as Record<FiveAmType, boolean>
  intensity = 0.85
  spill = 1
  visibility = 0.1
  haze = 0.35
  engage = 0
  pattern: FiveAmPattern = 'chase'
  scheme: FiveAmScheme = 'tunnel'
  musical: MusicalPerformance | null = null
  /** Beat clock value, for the sparkle ticks and the scene. */
  beat = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<FiveAmPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastDrop = 0
  private floodUntil = -1
  private drops = 0

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<FiveAmPattern>(createCinema2MainframePatternCycle(this.sample, FIVE_AM_PATTERNS.map(p => p.value)), 'chase')
  }

  inspect() {
    let lit = 0, sum = 0
    for (let i = 0; i < FIVE_AM_ELEMENT_COUNT; i++) { const v = this.field.level[i]!; if (v > 0.05) lit++; sum += v }
    return { ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, litElements: lit, meanLevel: sum / FIVE_AM_ELEMENT_COUNT, elements: FIVE_AM_ELEMENT_COUNT, drops: this.drops, runs: this.shots.list.filter(shot => shot.gain > 0 && this.beat - shot.born <= shot.span).length, flood: this.floodUntil > this.beat, musical: this.musical }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.field.cell.fill(0); this.field.level.fill(0); this.field.flash = 0; this.field.blinder = 0
    this.shots.reset(); this.travel = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastDrop = 0; this.floodUntil = -1; this.engage = 0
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
    this.spill = number('spill', 1, 0, 2)
    this.visibility = number('visibility', 0.1, 0, 0.35)
    this.haze = number('haze', 0.35)
    for (const type of FIVE_AM_TYPES) this.enabled[type] = parameters.get(`show-${type}`) !== false
    const colorOf = (key: string, fallback: Cinema2Color): Cinema2Color => {
      const value = parameters.get(key)
      return Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c)) ? [value[0], value[1], value[2], value[3]] as Cinema2Color : fallback
    }
    this.palette.background = colorOf('background-color', FIVE_AM_PALETTE.background)
    this.scheme = FIVE_AM_SCHEMES.find(s => s.value === parameters.get('scheme'))?.value ?? 'tunnel'
    if (this.scheme === 'custom') {
      this.colors.primary = colorOf('primary-color', FIVE_AM_PALETTE.primary)
      this.colors.secondary = colorOf('secondary-color', FIVE_AM_PALETTE.secondary)
      this.colors.accent = colorOf('accent-color', FIVE_AM_PALETTE.accent)
    } else if (this.scheme !== 'tunnel') Object.assign(this.colors, FIVE_AM_SCHEME_COLORS[this.scheme])
    const reactivity = number('reactivity', 0.7)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = FIVE_AM_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'chase'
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

    const musical = resolveMusicalPerformance(frame, FIVE_AM_MUSICAL_AUTHORING, FIVE_AM_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter ? FIVE_AM_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    // With Auto Performance on, a detected drop holds Drop Flood for four bars, then the chosen pattern returns.
    const drop = this.signals.drop
    if (active && drop > 0.6 && this.lastDrop <= 0.6) { this.drops++; if (auto) this.floodUntil = beat + FIVE_AM_FLOOD_BEATS }
    this.lastDrop = drop
    if (auto && beat < this.floodUntil) this.pattern = 'flood'

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    // The Tunnel scheme changes colour every four bars and opens pale on the drop hit.
    if (this.scheme === 'tunnel') this.fade(this.signals.drop > 0.3 ? FIVE_AM_TUNNEL_DROP : FIVE_AM_TUNNEL_STATES[Math.max(0, Math.floor(beat / 16)) % FIVE_AM_TUNNEL_STATES.length]!, blend(4))

    if (active) {
      this.travel += this.lastBeat === null || !this.lastPlaying ? 0 : Math.max(0, beat - this.lastBeat) * (1 + 3 * this.signals.build)
      this.shots.update(this.signals, beat)
    }
    const target = fiveAmField({ pattern: this.pattern, beat, travel: this.travel, ...this.signals, engage: this.engage, shots: this.shots.list }, this.target)
    this.applyScore()
    for (const e of FIVE_AM_ELEMENTS) {
      if (this.enabled[e.type]) continue
      target.level[e.slot] = 0
      target.cell.fill(0, FIVE_AM_CELL_START[e.slot]!, FIVE_AM_CELL_START[e.slot]! + e.cells.length)
    }

    // Light snaps on and falls away over a tenth of a second or so, which leaves a short trail behind every run.
    const attack = blend(45), release = blend(10)
    const follow = (current: Float32Array, wanted: Float32Array, count: number) => {
      for (let i = 0; i < count; i++) { const t = wanted[i]!, c = current[i]!; current[i] = c + (t - c) * (t > c ? attack : release) }
    }
    follow(this.field.cell, target.cell, FIVE_AM_CELL_COUNT)
    follow(this.field.level, target.level, FIVE_AM_ELEMENT_COUNT)
    fiveAmLevels(this.field)
    this.field.flash += (target.flash - this.field.flash) * (target.flash > this.field.flash ? attack : blend(5))
    this.field.blinder += (target.blinder - this.field.blinder) * (target.blinder > this.field.blinder ? attack : blend(3))

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  private fade(to: Readonly<FiveAmColors>, amount: number) {
    for (const role of ['primary', 'secondary', 'accent'] as const) {
      const from = this.colors[role]
      this.colors[role] = [from[0] + (to[role][0] - from[0]) * amount, from[1] + (to[role][1] - from[1]) * amount, from[2] + (to[role][2] - from[2]) * amount, 1]
    }
  }

  /** The arrangement score lifts the elements it addresses without flattening the runs travelling across them. */
  private applyScore() {
    const score = this.musical
    if (!score) return
    for (const e of FIVE_AM_ELEMENTS) {
      const scored = (score.targetLevels[e.id] ?? 0) * this.engage
      const gain = score.rest ? 0.3 : 0.7 + 0.5 * scored, lift = scored * 0.12
      this.target.level[e.slot] = Math.min(1, this.target.level[e.slot]! * gain + lift)
      const start = FIVE_AM_CELL_START[e.slot]!
      for (let i = start; i < start + e.cells.length; i++) this.target.cell[i] = Math.min(1, this.target.cell[i]! * gain + lift)
    }
  }
}
