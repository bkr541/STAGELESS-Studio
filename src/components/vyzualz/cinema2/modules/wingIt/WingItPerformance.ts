import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController } from '../mainframe/Cinema2MainframePatternController'
import {
  WI_DEFAULT_BUTTERFLIES, WI_MAX_BUTTERFLIES, WI_MIN_BUTTERFLIES, WI_POOL, WING_IT_FORMATIONS, WING_IT_FOV, WING_IT_PALETTE,
  WING_IT_PATTERN_CYCLE, WING_IT_PATTERNS, WING_IT_PRESET_KEY, WING_IT_SPECIES, WING_IT_VOICES,
  wingItFormationPlace, wingItHash, wingItPlace, wingItRandom, wingItSpeciesOf, wingItVoiceOf,
  type WingItFormation, type WingItPalette, type WingItPattern, type WingItPlace,
} from './WingItDomain'
import { WING_IT_MUSICAL_AUTHORING } from './WingItMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

export const WI_GONE = 0, WI_ENTERING = 1, WI_ROAMING = 2, WI_LEAVING = 3
const MORPH_SEC = 2.2
const HALF_V = Math.tan(WING_IT_FOV * Math.PI / 360)
const HALF_U = HALF_V * 16 / 9
const DEG = Math.PI / 180
const TAU = Math.PI * 2
/** Per species (space, vocals, melodic, highs): wing cycles per beat, unsynced hertz, stroke and resting lift in degrees. */
const CYCLES_PER_BEAT = [0.5, 0.5, 1, 2]
const HERTZ = [0.9, 0.75, 1.2, 2.1]
const STROKE = [48, 36, 50, 56]
const LIFT = [10, 18, 10, 8]
/** Where each species' motif formations are drawn. */
const FORMATION_CENTRE = [[-0.22, -0.08], [0.22, 0.08], [-0.22, 0.08], [0.22, -0.08]] as const
/** A motif holds its shape this long, then lets its butterflies go until it returns. */
const FORMATION_SEC = 8
/** Wing light patterns. 0 is the resting breath; a motif family picks one of the others and keeps it. */
export const WI_LIGHT_MODES = 4

const clamp = (value: number, min: number, max: number) => value < min ? min : value > max ? max : value
const smooth = (value: number) => { const x = clamp(value, 0, 1); return x * x * (3 - 2 * x) }
const blankPlace = (): WingItPlace => ({ u: 0, v: 0, d: 14, wraps: 0 })

interface Formation { motifId: string; shape: WingItFormation; age: number; live: boolean }

/** The frame-by-frame state of the swarm. The scene only reads it; no buffers are allocated per frame. */
export class WingItPerformance {
  readonly status = new Uint8Array(WI_POOL)
  readonly position = new Float32Array(WI_POOL * 3)
  readonly quat = new Float32Array(WI_POOL * 4)
  readonly scale = new Float32Array(WI_POOL)
  /** Fore and hind wing angle in radians; positive raises the wings. */
  readonly flap = new Float32Array(WI_POOL * 2)
  /** Per butterfly: wing light level, light pattern, pattern travel and hue turn. */
  readonly light = new Float32Array(WI_POOL * 4)
  readonly palette: WingItPalette = { ...WING_IT_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  count = WI_DEFAULT_BUTTERFLIES
  intensity = 0.9
  wingGlow = 1
  depthHaze = 0.5
  pattern: WingItPattern = 'free-flight'
  musical: MusicalPerformance | null = null
  motifDriven = false
  melodicAvailable = false
  /** Counters for diagnostics and tests. */
  arrivals = 0
  departures = 0
  motifEvents = 0
  bursts = 0
  travel = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<WingItPattern>(WING_IT_PATTERN_CYCLE, 'free-flight')
  private readonly age = new Float32Array(WI_POOL)
  private readonly span = new Float32Array(WI_POOL)
  private readonly generation = new Uint16Array(WI_POOL)
  private readonly doorway = new Float32Array(WI_POOL * 3)
  private readonly flapPhase = new Float32Array(WI_POOL)
  private readonly flare = new Float32Array(WI_POOL)
  private readonly gesture = new Float32Array(WI_POOL)
  private readonly mode = new Uint8Array(WI_POOL)
  private readonly hue = new Float32Array(WI_POOL)
  private readonly gather = new Float32Array(WI_POOL)
  private readonly heading = new Float32Array(WI_POOL * 3)
  private readonly previous = new Float32Array(WI_POOL * 3)
  private readonly wraps = new Int32Array(WI_POOL)
  private readonly shown = new Float32Array(WI_POOL * 3)
  private readonly from = new Float32Array(WI_POOL * 3)
  private readonly formations: (Formation | null)[] = WING_IT_SPECIES.map(() => null)
  private readonly shapes: WingItPlace[] = WING_IT_SPECIES.map(blankPlace)
  private readonly place = blankPlace()
  private readonly target = blankPlace()
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastPattern: WingItPattern | null = null
  private morph = 1
  private soundClock = -1
  private air = 0
  private burstAge = 99
  private build = 0
  private kicks = 0
  private snares = 0
  private lastKick = 0
  private lastSnare = 0
  private lastDrop = 0
  private lastPhrase = 0
  private lastNote = -1
  private populated = false

  inspect() {
    let roaming = 0, entering = 0, leaving = 0
    for (let i = 0; i < WI_POOL; i++) { if (this.status[i] === WI_ROAMING) roaming++; else if (this.status[i] === WI_ENTERING) entering++; else if (this.status[i] === WI_LEAVING) leaving++ }
    return {
      ...this.policy.inspect(), pattern: this.pattern, count: this.count, roaming, entering, leaving, arrivals: this.arrivals, departures: this.departures,
      motifDriven: this.motifDriven, motifEvents: this.motifEvents, formations: this.formations.map(f => f?.shape ?? null), bursts: this.bursts,
      travel: this.travel, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.status.fill(WI_GONE); this.flare.fill(0); this.gesture.fill(0); this.mode.fill(0); this.hue.fill(0); this.gather.fill(0); this.heading.fill(0)
    this.formations.fill(null); for (const key of SIGNALS) this.signals[key] = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastPattern = null; this.morph = 1; this.soundClock = -1; this.air = 0; this.burstAge = 99; this.build = 0; this.travel = 0
    this.kicks = 0; this.snares = 0; this.lastKick = 0; this.lastSnare = 0; this.lastDrop = 0; this.lastPhrase = 0; this.lastNote = -1
    this.populated = false
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const transport = frame.transport
    const number = (key: string, fallback: number, min = 0, max = 1) => {
      const value = parameters.get(key)
      return typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback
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

    for (const key of Object.keys(this.palette) as (keyof WingItPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : WING_IT_PALETTE[key]
    }
    const reactivity = number('reactivity', 0.8)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = WING_IT_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'free-flight'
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

    const musical = resolveMusicalPerformance(frame, WING_IT_MUSICAL_AUTHORING, WING_IT_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? WING_IT_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected
    if (this.lastPattern !== null && this.lastPattern !== this.pattern) { this.from.set(this.shown); this.morph = 0 }
    this.lastPattern = this.pattern

    const delta = clamp(frame.deltaTimeSec || 0, 0, 0.1)
    const step = paused ? 0 : delta > 0 ? delta : 1 / 60
    const blend = (speed: number) => reset ? 1 : 1 - Math.exp(-step * speed)

    const { sub, bass, mid, high, energy, vocal, kick, snare, downbeat, phrase, drop, section, build } = this.signals
    const kickEdge = active && kick - this.lastKick > 0.12
    const snareEdge = active && snare - this.lastSnare > 0.12
    const dropEdge = active && drop - this.lastDrop > 0.12
    const structureEdge = active && Math.max(phrase, section) - this.lastPhrase > 0.12
    this.lastKick = kick; this.lastSnare = snare; this.lastDrop = drop; this.lastPhrase = Math.max(phrase, section)
    if (dropEdge) { this.burstAge = 0; this.bursts++ }
    this.burstAge = Math.min(99, this.burstAge + step)
    const burst = (this.burstAge < 0.22 ? this.burstAge / 0.22 : Math.max(0, 1 - (this.burstAge - 0.22) / 1.9) ** 2) * reactivity
    this.build += (build * reactivity - this.build) * blend(3)

    // Flight time: in beats while music plays (faster with energy), a slow ambient drift with none, frozen on pause.
    const flow = number('flow-speed', 1, 0.25, 2.5)
    const beatDelta = this.lastBeat == null || reset ? 0 : clamp(beat - this.lastBeat, 0, 1)
    const rate = active ? beatDelta * (0.75 + 0.5 * energy * reactivity + 0.8 * this.build) : paused ? 0 : step * 0.45
    this.travel += rate * flow
    this.air += step * flow * (active ? 0.8 + 0.5 * energy * reactivity : 0.6)

    this.count = Math.round(number('butterfly-count', WI_DEFAULT_BUTTERFLIES, WI_MIN_BUTTERFLIES, WI_MAX_BUTTERFLIES))
    this.intensity = number('intensity', 0.9)
    this.wingGlow = number('wing-glow', 1, 0, 2)
    this.depthHaze = number('haze', 0.5)

    this.populate(step, structureEdge)

    // Motif Intelligence: every recurring sound family and motif keeps its own butterflies, colour turn and light pattern.
    const arrangement = present && (active || paused) ? frame.audio?.arrangement ?? null : null
    this.motifDriven = !!arrangement
    const decay = Math.exp(-step * 3.2), settle = Math.exp(-step * 4.5)
    for (let i = 0; i < WI_POOL; i++) { this.flare[i] = this.flare[i]! * decay; this.gesture[i] = this.gesture[i]! * settle }
    if (arrangement && active) {
      let newest = this.soundClock
      for (const sound of arrangement.activeSoundEvents) {
        // Only attacks that have just happened; a seek or a late analysis never replays old ones.
        if (sound.startSec <= this.soundClock || sound.startSec > time + 0.001 || time - sound.startSec > 0.25) continue
        newest = Math.max(newest, sound.startSec)
        const hash = wingItHash(sound.familyId ?? sound.lane)
        const species = sound.lane === 'low' ? 0 : sound.lane === 'percussion' ? 3 : vocal > 0.45 ? 1 : 2
        this.fire(species, hash % WING_IT_VOICES, (0.45 + 0.55 * clamp(sound.normalizedPeakLevel, 0, 1)) * reactivity, ((hash >>> 3) % 101 / 100 - 0.5) * 0.16, 1 + (hash >>> 11) % (WI_LIGHT_MODES - 1))
        this.motifEvents++
      }
      this.soundClock = newest
    }
    if (active && !arrangement) {
      // No analysed motifs (live input, or analysis still running): the same species answer the live hits, voice by voice.
      if (kickEdge) this.fire(0, this.kicks % WING_IT_VOICES, kick * reactivity, 0, 1)
      if (snareEdge) this.fire(3, this.snares % WING_IT_VOICES, snare * reactivity, 0, 2)
    }
    if (kickEdge) this.kicks++
    if (snareEdge) this.snares++
    this.applyNotes(frame, active && !arrangement, reactivity)
    this.formUp(active ? arrangement?.activeMotifIds ?? [] : [], step, paused)
    this.applyScore()

    const resting = (arrangement?.activeRestIds.length ?? 0) > 0 || this.musical?.rest === true
    const motion = number('motion', 0.7)
    const formation = number('formations', 0.75)
    const size = number('butterfly-size', 1, 0.6, 1.5)
    const wingbeat = number('wingbeat', 1, 0.4, 2)
    const punch = kick * number('beat-punch', 0.6) * reactivity
    const levels = [Math.max(sub, bass), vocal, mid, high]
    const glide = resting ? 1 : 0

    this.morph = Math.min(1, this.morph + step / MORPH_SEC)
    const ease = smooth(this.morph)
    const counts = [0, 0, 0, 0], seen = [0, 0, 0, 0]
    for (let i = 0; i < WI_POOL; i++) if (this.status[i] === WI_ROAMING) counts[wingItSpeciesOf(i)]!++

    for (let i = 0; i < WI_POOL; i++) {
      const state = this.status[i]!, p = i * 3
      const species = wingItSpeciesOf(i)
      wingItPlace(this.pattern, i, this.travel, this.place)
      let { u, v, d } = this.place
      if (ease < 1) { u = this.from[p]! + (u - this.from[p]!) * ease; v = this.from[p + 1]! + (v - this.from[p + 1]!) * ease; d = this.from[p + 2]! + (d - this.from[p + 2]!) * ease }
      this.shown[p] = u; this.shown[p + 1] = v; this.shown[p + 2] = d
      if (state === WI_GONE) { this.scale[i] = 0; this.gather[i] = 0; continue }

      // A motif pulls its species into the shape it draws.
      const figure = this.formations[species]
      const joining = state === WI_ROAMING && figure?.live ? formation : 0
      this.gather[i] = this.gather[i]! + (joining - this.gather[i]!) * blend(figure?.live ? 2.2 : 1.4)
      if (figure && state === WI_ROAMING) {
        const centre = FORMATION_CENTRE[species]!
        const at = wingItFormationPlace(figure.shape, seen[species]!++, counts[species]!, centre[0], centre[1], this.travel, this.shapes[species]!)
        const pull = smooth(this.gather[i]!)
        u += (at.u - u) * pull; v += (at.v - v) * pull; d += (at.d - d) * pull
      }

      // Personal wandering around the home, so no two fly alike.
      const a = wingItRandom(i, 3), b = wingItRandom(i, 4), free = motion * (1 - 0.7 * this.gather[i]!)
      u += free * (0.075 * Math.sin(this.air * (0.35 + 0.5 * a) + b * TAU) + 0.03 * Math.sin(this.air * (1.3 + b) + a * TAU))
      v += free * (0.085 * Math.sin(this.air * (0.42 + 0.45 * b) + a * TAU) + 0.04 * Math.sin(this.air * (1.7 + a) + b * TAU))
      d += free * 0.8 * Math.sin(this.air * (0.25 + 0.3 * a) + a * 9)

      // The build draws the swarm in; the drop throws it outward and toward the lens.
      u *= 1 - 0.34 * this.build + 0.5 * burst
      v *= 1 - 0.34 * this.build + 0.5 * burst
      d -= 3.2 * burst + 0.6 * punch

      const gesture = this.gesture[i]!
      if (species === 0) d -= 1.8 * gesture
      else if (species === 1) v += 0.1 * gesture
      else if (species === 3) u += 0.075 * gesture * (a > 0.5 ? 1 : -1)

      let arrived = 1
      if (state !== WI_ROAMING) {
        const t = clamp(this.age[i]! / this.span[i]!, 0, 1)
        const k = state === WI_ENTERING ? 1 - (1 - t) ** 3 : 1 - t * t
        const du = this.doorway[p]!, dv = this.doorway[p + 1]!, dd = this.doorway[p + 2]!
        const arc = Math.sin(t * Math.PI) * 0.22 * (b > 0.5 ? 1 : -1)
        u = du + (u - du) * k + arc * (Math.abs(dv) > 1 ? 1 : 0)
        v = dv + (v - dv) * k + arc * (Math.abs(dv) > 1 ? 0 : 1)
        d = dd + (d - dd) * k
        arrived = dd > 30 ? smooth((state === WI_ENTERING ? t : 1 - t) * 2.5) : 1
      }

      d = Math.max(6, d)
      const x = u * d * HALF_U, y = v * d * HALF_V, z = -d
      const jumped = reset || this.wraps[i] !== this.place.wraps || this.scale[i] === 0
      this.wraps[i] = this.place.wraps
      if (jumped) { this.previous[p] = x; this.previous[p + 1] = y; this.previous[p + 2] = z }
      const inv = step > 0 ? 1 / step : 0
      const vx = (x - this.previous[p]!) * inv, vy = (y - this.previous[p + 1]!) * inv, vz = (z - this.previous[p + 2]!) * inv
      this.position[p] = x; this.position[p + 1] = y; this.position[p + 2] = z
      this.previous[p] = x; this.previous[p + 1] = y; this.previous[p + 2] = z
      this.scale[i] = (0.25 + 0.12 * a) * size * arrived * (1 + 0.07 * this.flare[i]!) * (1 - 0.3 * smooth(this.gather[i]!))
      if (!paused) this.orient(i, vx, vy, vz, gesture, jumped ? 1 : blend(3.5))

      // Wing beat: locked to the beat with BPM Sync, to seconds without it.
      const cycles = active && bpmSync ? beatDelta * CYCLES_PER_BEAT[species]! : step * HERTZ[species]!
      this.flapPhase[i] = (this.flapPhase[i]! + cycles * wingbeat * (1 + 0.7 * this.build) * (jumped ? 0 : 1)) % 1
      const phase = (this.flapPhase[i]! + b * 0.16) * TAU
      const stroke = STROKE[species]! * (1 - 0.65 * glide) * (1 + 0.22 * this.flare[i]! + (state === WI_ROAMING ? 0 : 0.15))
      const lift = LIFT[species]! + 14 * glide
      this.flap[i * 2] = (lift + stroke * Math.sin(phase)) * DEG
      this.flap[i * 2 + 1] = (lift * 0.75 + stroke * 0.76 * Math.sin(phase - 0.7)) * DEG

      // Light: a resting glow, the species' own band, then the attacks its voice has claimed.
      const level = (0.75 + 0.75 * levels[species]! * reactivity + 1.5 * this.flare[i]! + 0.22 * downbeat * reactivity + 0.9 * burst) * (resting ? 0.55 : 1)
      this.light[i * 4] = Math.min(3, level * this.wingGlow * (0.35 + 0.65 * this.intensity))
      this.light[i * 4 + 1] = this.mode[i]!
      this.light[i * 4 + 2] = (this.travel * (0.25 + 0.25 * species) + b) % 1
      this.light[i * 4 + 3] = this.hue[i]!
    }

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** One voice of one species answers: it lights, turns its colour, takes on the light pattern and makes its move. */
  private fire(species: number, voice: number, strength: number, hue: number, mode: number) {
    if (strength <= 0) return
    for (let i = species; i < WI_POOL; i += WING_IT_SPECIES.length) {
      if (wingItVoiceOf(i) !== voice || this.status[i] === WI_GONE) continue
      this.flare[i] = Math.max(this.flare[i]!, strength)
      this.gesture[i] = Math.max(this.gesture[i]!, strength)
      this.hue[i] = hue
      this.mode[i] = mode
    }
  }

  /** Loaded-file notes, when available and no motifs are: each pitch class belongs to one Melodic voice. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean, reactivity: number) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    if (!melodic || !engaged) return
    let newest = -1
    for (const note of melodic.active) {
      const midi = Math.round(note.midi), pc = ((midi % 12) + 12) % 12
      newest = midi
      if (midi !== this.lastNote) this.fire(2, pc % WING_IT_VOICES, clamp(note.strength, 0.5, 1) * reactivity, (pc / 11 - 0.5) * 0.14, 3)
    }
    this.lastNote = newest
  }

  /** A recurring motif draws the same shape, with the same species, every time it returns. */
  private formUp(motifs: readonly string[], step: number, paused: boolean) {
    if (paused) return
    for (const figure of this.formations) if (figure) { figure.age += step; figure.live = figure.age < 3 || (figure.age < FORMATION_SEC && motifs.includes(figure.motifId)) }
    for (const motifId of motifs) {
      if (this.formations.some(figure => figure?.motifId === motifId)) continue
      // One shape at a time, so it reads against the free flyers.
      if (this.formations.some(figure => figure?.live)) break
      const hash = wingItHash(motifId), species = hash % WING_IT_SPECIES.length
      this.formations[species] = { motifId, shape: WING_IT_FORMATIONS[(hash >>> 5) % WING_IT_FORMATIONS.length]!, age: 0, live: true }
    }
    for (let s = 0; s < this.formations.length; s++) {
      const figure = this.formations[s]
      if (figure && !figure.live && figure.age > 6 && !motifs.includes(figure.motifId)) this.formations[s] = null
    }
  }

  /** The arrangement score addresses the four species and their sixteen voices. */
  private applyScore() {
    const score = this.musical
    if (!score) return
    for (let i = 0; i < WI_POOL; i++) {
      if (this.status[i] === WI_GONE) continue
      const species = wingItSpeciesOf(i)
      const level = Math.max(score.targetLevels[`species:${species}`] ?? 0, score.targetLevels[`voice:${species}:${wingItVoiceOf(i)}`] ?? 0, (score.targetLevels.swarm ?? 0) * 0.8)
      if (level > this.flare[i]!) { this.flare[i] = level; this.gesture[i] = Math.max(this.gesture[i]!, level * 0.6) }
    }
  }

  /**
   * Who is in the air. The full count is always flying: a butterfly whose visit is over leaves only after its replacement has arrived, so
   * arrivals and departures are extra to the count.
   */
  private populate(step: number, turnover: boolean) {
    if (!this.populated) {
      this.populated = true
      for (let i = 0; i < this.count; i++) { this.status[i] = WI_ROAMING; this.span[i] = this.stay(i); this.age[i] = this.span[i]! * wingItRandom(i, 7) * 0.85 }
      return
    }
    let roaming = 0, entering = 0, leaving = 0, due = 0
    for (let i = 0; i < WI_POOL; i++) {
      if (this.status[i] === WI_GONE) continue
      this.age[i] = this.age[i]! + step
      if (this.status[i] === WI_ENTERING && this.age[i]! >= this.span[i]!) { this.status[i] = WI_ROAMING; this.age[i] = 0; this.span[i] = this.stay(i) }
      else if (this.status[i] === WI_LEAVING && this.age[i]! >= this.span[i]!) { this.status[i] = WI_GONE; continue }
      if (this.status[i] === WI_ROAMING) {
        roaming++
        // A new phrase or section sends some of them on their way early.
        if (turnover && wingItRandom(i + Math.floor(this.travel), 9) < 0.14) this.age[i] = Math.max(this.age[i]!, this.span[i]!)
        if (this.age[i]! >= this.span[i]!) due++
      } else if (this.status[i] === WI_ENTERING) entering++
      else leaving++
    }
    if (step <= 0) return
    const wanted = Math.max(this.count - roaming, 0) + Math.min(due, 5)
    for (; entering < wanted && entering < 12; entering++) if (!this.arrive()) break
    while (roaming > this.count && leaving < 10) {
      let oldest = -1, most = -Infinity
      for (let i = 0; i < WI_POOL; i++) if (this.status[i] === WI_ROAMING && this.age[i]! - this.span[i]! > most) { most = this.age[i]! - this.span[i]!; oldest = i }
      if (oldest < 0) break
      this.depart(oldest); roaming--; leaving++
    }
  }

  private stay(i: number) { return 9 + wingItRandom(i, 11 + this.generation[i]!) * 17 }

  /** A way in or out: past one edge of the frame, or far back in the dark. */
  private door(i: number) {
    const roll = wingItRandom(i, 13 + this.generation[i]!), along = wingItRandom(i, 14 + this.generation[i]!) * 1.6 - 0.8
    const side = Math.floor(roll * 5), p = i * 3
    this.doorway[p] = side === 0 ? -1.5 : side === 1 ? 1.5 : along * (side === 4 ? 0.35 : 1)
    this.doorway[p + 1] = side === 2 ? 1.6 : side === 3 ? -1.6 : along * (side === 4 ? 0.35 : 0.7)
    this.doorway[p + 2] = side === 4 ? 42 : 10 + roll * 8
  }

  /** Sends in a butterfly of whichever species has the fewest in the air. */
  private arrive(): boolean {
    const present = [0, 0, 0, 0]
    for (let i = 0; i < WI_POOL; i++) if (this.status[i] === WI_ROAMING || this.status[i] === WI_ENTERING) present[wingItSpeciesOf(i)]!++
    let pick = -1
    for (let i = 0; i < WI_POOL; i++) if (this.status[i] === WI_GONE && (pick < 0 || present[wingItSpeciesOf(i)]! < present[wingItSpeciesOf(pick)]!)) pick = i
    if (pick < 0) return false
    this.generation[pick] = this.generation[pick]! + 1
    this.door(pick)
    this.status[pick] = WI_ENTERING; this.age[pick] = 0; this.span[pick] = 3 + wingItRandom(pick, 15) * 1.6
    this.scale[pick] = 0
    this.arrivals++
    return true
  }

  private depart(i: number) {
    this.door(i)
    this.status[i] = WI_LEAVING; this.age[i] = 0; this.span[i] = 3 + wingItRandom(i, 16) * 1.4
    this.departures++
  }

  /**
   * The body leans into its travel while keeping its patterned back toward the audience. Model axes: x across the wings, y to the head,
   * z out of the back.
   */
  private orient(i: number, vx: number, vy: number, vz: number, gesture: number, follow: number) {
    const h = i * 3, p = i * 3
    const tx = clamp(vx, -3, 3) * 0.75, ty = clamp(vy, -3, 3) * 0.6 + 0.95, tz = clamp(vz, -3, 3) * 0.2
    this.heading[h] = this.heading[h]! + (tx - this.heading[h]!) * follow
    this.heading[h + 1] = this.heading[h + 1]! + (ty - this.heading[h + 1]!) * follow
    this.heading[h + 2] = this.heading[h + 2]! + (tz - this.heading[h + 2]!) * follow
    let fx = this.heading[h]!, fy = this.heading[h + 1]!, fz = this.heading[h + 2]!
    const f = Math.hypot(fx, fy, fz) || 1
    fx /= f; fy /= f; fz /= f
    const a = wingItRandom(i, 5), b = wingItRandom(i, 6)
    // Back toward the lens at the front camera, tipped a little so the wings read as flying, not pinned.
    const cx = -this.position[p]!, cy = -this.position[p + 1]!, cz = -this.position[p + 2]!
    const c = Math.hypot(cx, cy, cz) || 1
    let ux = cx / c + (a - 0.5) * 0.9, uy = cy / c + 0.45 + 0.35 * Math.sin(this.air * 0.6 + b * TAU), uz = cz / c
    const along = ux * fx + uy * fy + uz * fz
    ux -= fx * along; uy -= fy * along; uz -= fz * along
    const u = Math.hypot(ux, uy, uz) || 1
    ux /= u; uy /= u; uz /= u
    let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux
    // Bank into the turn; a Melodic motif rolls its butterflies.
    const roll = clamp(vx * 0.22, -0.7, 0.7) + (wingItSpeciesOf(i) === 2 ? gesture * 1.1 * (b > 0.5 ? 1 : -1) : 0)
    const cos = Math.cos(roll), sin = Math.sin(roll)
    const nx = rx * cos + ux * sin, ny = ry * cos + uy * sin, nz = rz * cos + uz * sin
    ux = ux * cos - rx * sin; uy = uy * cos - ry * sin; uz = uz * cos - rz * sin
    rx = nx; ry = ny; rz = nz
    // Rotation matrix with columns (right, head, back) to a quaternion.
    const q = i * 4, trace = rx + fy + uz
    let x: number, y: number, z: number, w: number
    if (trace > 0) {
      const s = 0.5 / Math.sqrt(trace + 1)
      w = 0.25 / s; x = (fz - uy) * s; y = (ux - rz) * s; z = (ry - fx) * s
    } else if (rx > fy && rx > uz) {
      const s = 2 * Math.sqrt(1 + rx - fy - uz)
      w = (fz - uy) / s; x = 0.25 * s; y = (fx + ry) / s; z = (ux + rz) / s
    } else if (fy > uz) {
      const s = 2 * Math.sqrt(1 + fy - rx - uz)
      w = (ux - rz) / s; x = (fx + ry) / s; y = 0.25 * s; z = (uy + fz) / s
    } else {
      const s = 2 * Math.sqrt(1 + uz - rx - fy)
      w = (ry - fx) / s; x = (ux + rz) / s; y = (uy + fz) / s; z = 0.25 * s
    }
    const length = Math.hypot(x, y, z, w) || 1
    this.quat[q] = x / length; this.quat[q + 1] = y / length; this.quat[q + 2] = z / length; this.quat[q + 3] = w / length
  }
}
