import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { DeadlockWaves, DEADLOCK_WAVE_COUNT, createDeadlockField, deadlockField, type DeadlockField } from './DeadlockChoreography'
import {
  DEADLOCK_CELL_COUNT, DEADLOCK_FAN_COUNT, DEADLOCK_LEVELS, DEADLOCK_PALETTE, DEADLOCK_PATTERNS, DEADLOCK_SCHEMES, DEADLOCK_SCHEME_COLORS,
  type DeadlockColors, type DeadlockPalette, type DeadlockPattern, type DeadlockScheme,
} from './DeadlockDomain'
import { DEADLOCK_MUSICAL_AUTHORING } from './DeadlockMusicalAuthoring'

export const DEADLOCK_PRESET_KEY = 'drmvyz.cinema2.deadlock'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
/** Beats a detected drop keeps Full Lock on when Auto Performance is running (four bars). */
export const DEADLOCK_LOCK_BEATS = 16

/** The frame-by-frame state of the chamber. The scene only reads it; nothing is allocated per frame. */
export class DeadlockPerformance {
  /** The smoothed pose of every light: what the scene draws. */
  readonly field: DeadlockField = createDeadlockField()
  private readonly target = createDeadlockField()
  readonly waves = new DeadlockWaves()
  readonly waveZ = new Float32Array(DEADLOCK_WAVE_COUNT)
  readonly waveGain = new Float32Array(DEADLOCK_WAVE_COUNT)
  /** Level of the rear lights and of the X, in the study's units. */
  light: number = DEADLOCK_LEVELS.idle.light
  emission: number = DEADLOCK_LEVELS.idle.emission
  readonly palette: DeadlockPalette = { ...DEADLOCK_PALETTE }
  readonly colors: DeadlockColors = { ...DEADLOCK_SCHEME_COLORS.deadlock }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.85
  rearLights = 1
  barStrength = 1
  pulse = 1
  wallLeds = 1
  fanSpeed = 0.35
  /** How far the fans have turned, in radians. It only ever advances, so a change of speed never makes them jump. */
  fanAngle = 0
  haze = 0.5
  engage = 0
  pattern: DeadlockPattern = 'standoff'
  scheme: DeadlockScheme = 'deadlock'
  musical: MusicalPerformance | null = null
  beat = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<DeadlockPattern>
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastDrop = 0
  private lockUntil = -1
  private drops = 0

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<DeadlockPattern>(createCinema2MainframePatternCycle(this.sample, DEADLOCK_PATTERNS.map(p => p.value)), 'standoff')
  }

  inspect() {
    let lit = 0, sum = 0
    for (const v of this.field.cell) { if (v > 0.5) lit++; sum += v }
    return { ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, litCells: lit, meanCell: sum / DEADLOCK_CELL_COUNT, light: this.light, emission: this.emission, core: this.field.core, left: this.field.left, right: this.field.right, waves: this.waveGain.filter(g => g > 0).length, drops: this.drops, lock: this.lockUntil > this.beat, musical: this.musical }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset(); this.waves.reset()
    this.field.cell.fill(0); this.field.ring.fill(0); this.field.bulb.fill(0); this.field.trim.fill(0); this.waveGain.fill(0)
    this.field.core = this.field.left = this.field.right = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastDrop = 0; this.lockUntil = -1; this.engage = 0
    this.light = DEADLOCK_LEVELS.idle.light; this.emission = DEADLOCK_LEVELS.idle.emission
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
    this.rearLights = number('rear-lights', 1, 0, 2)
    this.barStrength = number('bar-strength', 1, 0, 2)
    this.pulse = number('pulse', 1, 0, 2)
    this.wallLeds = number('wall-leds', 1, 0, 2)
    this.fanSpeed = number('fan-speed', 0.35)
    this.haze = number('haze', 0.5)
    const colorOf = (key: string, fallback: Cinema2Color): Cinema2Color => {
      const value = parameters.get(key)
      return Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c)) ? [value[0], value[1], value[2], value[3]] as Cinema2Color : fallback
    }
    this.palette.background = colorOf('background-color', DEADLOCK_PALETTE.background)
    this.scheme = DEADLOCK_SCHEMES.find(s => s.value === parameters.get('scheme'))?.value ?? 'deadlock'
    if (this.scheme === 'custom') {
      this.colors.bar = colorOf('bar-color', DEADLOCK_PALETTE.bar)
      this.colors.core = colorOf('core-color', DEADLOCK_PALETTE.core)
      this.colors.side = colorOf('side-color', DEADLOCK_PALETTE.side)
    } else Object.assign(this.colors, DEADLOCK_SCHEME_COLORS[this.scheme])
    const reactivity = number('reactivity', 0.7)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = DEADLOCK_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'standoff'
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

    const musical = resolveMusicalPerformance(frame, DEADLOCK_MUSICAL_AUTHORING, DEADLOCK_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter ? DEADLOCK_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    // With Auto Performance on, a detected drop holds Full Lock for four bars, then the chosen pattern returns.
    const drop = this.signals.drop
    if (active && drop > 0.6 && this.lastDrop <= 0.6) { this.drops++; if (auto) this.lockUntil = beat + DEADLOCK_LOCK_BEATS }
    this.lastDrop = drop
    const locked = auto && beat < this.lockUntil
    if (locked) this.pattern = 'lock'

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)
    if (this.engage < 0.001) this.engage = 0

    if (active) this.waves.update(this.signals, beat)
    // The fans turn with the beat: at the default speed about one turn every twelve beats, faster through a build.
    if (active && this.lastPlaying && this.lastBeat !== null) this.fanAngle = (this.fanAngle + Math.max(0, Math.min(1, beat - this.lastBeat)) * this.fanSpeed * 1.5 * (1 + 2 * this.signals.build + this.signals.drop)) % (Math.PI * 2)
    this.waves.sample(beat, this.waveZ, this.waveGain)
    if (this.engage === 0) this.waveGain.fill(0)

    // The music's level picks between the study's lighting states: quiet, driving, and the drop.
    const { idle, quiet, driving, drop: full } = DEADLOCK_LEVELS
    const energy = Math.max(0, Math.min(1, (this.signals.energy - 0.25) / 0.6))
    const lift = Math.max(drop, locked ? 0.5 : 0, 0.3 * this.signals.build)
    const playingLevel = (from: number, to: number, top: number) => { const base = from + (to - from) * energy; return base + (top - base) * lift }
    const light = idle.light + (playingLevel(quiet.light, driving.light, full.light) - idle.light) * this.engage
    const emission = idle.emission + (playingLevel(quiet.emission, driving.emission, full.emission) - idle.emission) * this.engage
    this.light += (light - this.light) * (light > this.light ? blend(30) : blend(2.5))
    this.emission += (emission - this.emission) * (emission > this.emission ? blend(30) : blend(2.5))

    const target = deadlockField({ pattern: this.pattern, beat, ...this.signals, engage: this.engage, snareSide: this.waves.snareSide }, this.target)
    this.applyScore(target)
    // Light snaps on and falls away over a tenth of a second or so, which leaves a short trail behind every packet.
    const attack = blend(45), release = blend(11)
    const move = (current: number, wanted: number) => current + (wanted - current) * (wanted > current ? attack : release)
    for (let i = 0; i < DEADLOCK_CELL_COUNT; i++) this.field.cell[i] = move(this.field.cell[i]!, target.cell[i]!)
    for (let i = 0; i < DEADLOCK_FAN_COUNT; i++) { this.field.ring[i] = move(this.field.ring[i]!, target.ring[i]!); this.field.bulb[i] = move(this.field.bulb[i]!, target.bulb[i]!) }
    for (let i = 0; i < target.trim.length; i++) this.field.trim[i] = move(this.field.trim[i]!, target.trim[i]!)
    this.field.core = move(this.field.core, target.core)
    this.field.left = move(this.field.left, target.left)
    this.field.right = move(this.field.right, target.right)
    for (const key of ['leftLift', 'rightLift', 'leftPush', 'rightPush'] as const) this.field[key] += (target[key] - this.field[key]) * blend(6)

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** The arrangement score lifts or rests the fixtures it addresses, without flattening the pattern travelling on them. */
  private applyScore(target: DeadlockField) {
    const score = this.musical
    if (!score) return
    const scored = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const gain = (id: string) => score.rest ? 0.35 : 0.75 + 0.4 * scored(id)
    for (let i = 0; i < DEADLOCK_CELL_COUNT; i++) target.cell[i] = Math.min(1, target.cell[i]! * gain('bars') + 0.1 * scored('bars'))
    for (let i = 0; i < DEADLOCK_FAN_COUNT; i++) {
      target.ring[i] = Math.min(1, target.ring[i]! * gain('wall-leds') + 0.1 * scored('wall-leds'))
      target.bulb[i] = Math.min(1, target.bulb[i]! * gain('wall-leds') + 0.1 * scored('wall-leds'))
    }
    for (let i = 0; i < target.trim.length; i++) target.trim[i] = Math.min(1, target.trim[i]! * gain('wall-leds') + 0.1 * scored('wall-leds'))
    target.core *= gain('core-light'); target.left *= gain('left-light'); target.right *= gain('right-light')
  }
}
