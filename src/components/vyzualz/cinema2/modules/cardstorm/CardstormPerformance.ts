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
  CARDSTORM_CARDS, CARDSTORM_PALETTE, CARDSTORM_PATTERN_CYCLE, CARDSTORM_PATTERNS, CARDSTORM_PRESET_KEY, CS_MAX_CARDS, CS_MIN_CARDS,
  cardstormPose, cardstormPoseInput, type CardstormPalette, type CardstormPattern, type CardstormPose,
} from './CardstormDomain'
import { CARDSTORM_MUSICAL_AUTHORING } from './CardstormMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
const FLIP_SEC = 0.5
const MORPH_SEC = 1.1
const smooth = (v: number) => { const x = v < 0 ? 0 : v > 1 ? 1 : v; return x * x * (3 - 2 * x) }

/** The frame-by-frame state of the deck. The scene only reads it; no buffers are allocated per frame. */
export class CardstormPerformance {
  /** Per card: position (3), orientation quaternion (4), scale, edge light and foil light. */
  readonly position = new Float32Array(CS_MAX_CARDS * 3)
  readonly quat = new Float32Array(CS_MAX_CARDS * 4)
  readonly scale = new Float32Array(CS_MAX_CARDS)
  readonly edge = new Float32Array(CS_MAX_CARDS)
  readonly foil = new Float32Array(CS_MAX_CARDS)
  readonly palette: CardstormPalette = { ...CARDSTORM_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  count = CS_MAX_CARDS
  intensity = 0.9
  neon = 1
  holoShift = 0.5
  diffraction = 0.6
  suitSize = 1
  haze = 0.2
  /** Foil hue offset: travels with the music, steps on phrases and sections. */
  foilPhase = 0
  flash = 0
  voidLift = 0
  engage = 0
  pattern: CardstormPattern = 'void-drift'
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  /** Counters for diagnostics and tests. */
  flips = 0
  bursts = 0
  travel = 0
  /** The fog's own clock, in seconds: it owes nothing to the cards' travel or the tempo, holds on pause and is never rewound. */
  fogTime = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<CardstormPattern>(CARDSTORM_PATTERN_CYCLE, 'void-drift')
  private readonly pose: CardstormPose = { x: 0, y: 0, z: 0, q: [0, 0, 0, 1], scale: 1 }
  private readonly input = cardstormPoseInput()
  private readonly fromPosition = new Float32Array(CS_MAX_CARDS * 3)
  private readonly fromQuat = new Float32Array(CS_MAX_CARDS * 4)
  private readonly fromScale = new Float32Array(CS_MAX_CARDS)
  private readonly flipAge = new Float32Array(CS_MAX_CARDS).fill(99)
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastPattern: CardstormPattern | null = null
  private morph = 1
  private lastSnare = 0
  private lastDrop = 0
  private lastPhrase = 0
  private burstAge = 99
  private build = 0

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, count: this.count, flips: this.flips, bursts: this.bursts, travel: this.travel,
      morph: this.morph, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.flipAge.fill(99); this.signals.drop = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastPattern = null; this.morph = 1; this.lastSnare = 0; this.lastDrop = 0; this.lastPhrase = 0; this.burstAge = 99; this.build = 0
    this.travel = 0; this.foilPhase = 0; this.flash = 0; this.voidLift = 0; this.engage = 0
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
    const bpmSync = parameters.get('bpm-sync') !== false
    const beat = this.clock.update(frame, bpmSync).beats

    for (const key of Object.keys(this.palette) as (keyof CardstormPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : CARDSTORM_PALETTE[key]
    }
    const reactivity = number('reactivity', 0.8)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = CARDSTORM_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'void-drift'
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

    const musical = resolveMusicalPerformance(frame, CARDSTORM_MUSICAL_AUTHORING, CARDSTORM_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? CARDSTORM_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected
    if (this.lastPattern !== null && this.lastPattern !== this.pattern) {
      this.fromPosition.set(this.position); this.fromQuat.set(this.quat); this.fromScale.set(this.scale)
      this.morph = 0
    }
    this.lastPattern = this.pattern

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const stepSec = paused ? 0 : idleDelta
    const blend = (speed: number) => reset ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    const { sub, bass, high, energy, vocal, kick, snare, downbeat, bar, phrase, drop, section } = this.signals
    const snareEdge = active && snare - this.lastSnare > 0.12
    const dropEdge = active && drop - this.lastDrop > 0.12
    const structureEdge = active && Math.max(phrase, section) - this.lastPhrase > 0.12
    this.lastSnare = snare; this.lastDrop = drop; this.lastPhrase = Math.max(phrase, section)

    const count = Math.round(number('card-count', CS_MAX_CARDS, CS_MIN_CARDS, CS_MAX_CARDS))
    this.count = count
    if (snareEdge) {
      // The snare flips a different fifth of the deck each time.
      for (let i = this.flips % 5; i < count; i += 5) this.flipAge[i] = 0
      this.flips++
    }
    if (dropEdge) { this.burstAge = 0; this.bursts++ }
    if (structureEdge) this.foilPhase += 0.17
    this.burstAge = Math.min(99, this.burstAge + stepSec)
    const burst = this.burstAge < 0.16 ? this.burstAge / 0.16 : Math.max(0, 1 - (this.burstAge - 0.16) / 1.7) ** 2

    const buildTarget = this.signals.build * this.engage
    this.build += (buildTarget - this.build) * (paused ? 0 : blend(4))

    // Travel: beats while music plays (faster with energy), a slow ambient drift with none, frozen on pause.
    const flow = number('flow-speed', 1, 0.25, 2.5)
    const beatDelta = this.lastBeat == null || reset ? 0 : Math.max(0, Math.min(1, beat - this.lastBeat))
    const rate = active
      ? beatDelta * (0.75 + 0.5 * energy * reactivity + 0.9 * this.build) * (1 - 0.3 * vocal * reactivity)
      : paused ? 0 : idleDelta * 0.3
    this.travel += rate * flow
    this.fogTime += stepSec

    this.intensity = number('intensity', 0.9)
    this.neon = number('edge-glow', 1, 0, 2)
    this.holoShift = number('holo-shift', 0.5)
    this.diffraction = number('diffraction', 0.6)
    this.suitSize = number('suit-size', 1, 0.6, 1.5)
    this.haze = number('haze', 0.2, 0, 0.6)
    this.foilPhase += stepSec * this.holoShift * (0.04 + 0.22 * high * reactivity)
    this.flash = burst * (0.4 + 0.6 * reactivity)

    const input = this.input
    input.pattern = this.pattern
    input.phase = this.travel
    input.motion = number('motion', 0.65)
    input.tumble = number('tumble', 0.45)
    input.spread = number('spread', 1, 0.6, 1.5) * (1 + 0.07 * Math.max(sub, bass) * reactivity)
    input.size = number('card-size', 1, 0.6, 1.3)
    input.punch = kick * number('beat-punch', 0.6)
    input.build = this.build * reactivity
    input.burst = burst * reactivity

    this.morph = Math.min(1, this.morph + (paused ? 0 : idleDelta / MORPH_SEC))
    const ease = smooth(this.morph), blending = this.morph < 1
    for (let i = 0; i < CS_MAX_CARDS; i++) {
      const pose = cardstormPose(i, input, this.pose), card = CARDSTORM_CARDS[i]!
      let [qx, qy, qz, qw] = pose.q
      if (this.flipAge[i]! < FLIP_SEC) {
        this.flipAge[i] = this.flipAge[i]! + stepSec
        const half = Math.PI * smooth(this.flipAge[i]! / FLIP_SEC), s = Math.sin(half), c = Math.cos(half)
        // A full turn about the card's own upright axis.
        ;[qx, qy, qz, qw] = [qx * c - qz * s, qy * c + qw * s, qz * c + qx * s, qw * c - qy * s]
      }
      if (i === 0 && downbeat > 0) {
        const s = Math.sin(downbeat * 0.14), c = Math.cos(downbeat * 0.14)
        ;[qx, qy, qz, qw] = [qx * c - qz * s, qy * c + qw * s, qz * c + qx * s, qw * c - qy * s]
      }
      const p = i * 3, r = i * 4
      let x = pose.x, y = pose.y, z = pose.z, size = pose.scale
      if (blending) {
        const from = this.fromPosition, q = this.fromQuat
        x = from[p]! + (x - from[p]!) * ease; y = from[p + 1]! + (y - from[p + 1]!) * ease; z = from[p + 2]! + (z - from[p + 2]!) * ease
        size = this.fromScale[i]! + (size - this.fromScale[i]!) * ease
        const sign = q[r]! * qx + q[r + 1]! * qy + q[r + 2]! * qz + q[r + 3]! * qw < 0 ? -1 : 1
        qx = q[r]! + (qx * sign - q[r]!) * ease; qy = q[r + 1]! + (qy * sign - q[r + 1]!) * ease
        qz = q[r + 2]! + (qz * sign - q[r + 2]!) * ease; qw = q[r + 3]! + (qw * sign - q[r + 3]!) * ease
      }
      const length = Math.hypot(qx, qy, qz, qw) || 1
      this.position[p] = x; this.position[p + 1] = y; this.position[p + 2] = z
      this.quat[r] = qx / length; this.quat[r + 1] = qy / length; this.quat[r + 2] = qz / length; this.quat[r + 3] = qw / length
      this.scale[i] = i < count ? size : 0

      // Edge and foil light: bass breathes the edges, kicks flash them, bars sweep a light across the columns.
      const sweep = bar * Math.max(0, 1 - Math.abs(card.lane - (1 - bar) * 8) / 2)
      const quiet = i === 0 ? 1 : 1 - 0.3 * vocal * reactivity
      this.edge[i] = (0.85 + 0.45 * bass * reactivity + 0.9 * kick + 0.9 * sweep + 1.2 * this.flash) * quiet
      this.foil[i] = 0.92 + 0.28 * energy * reactivity + 0.35 * high * reactivity + 0.5 * this.flash + (i === 0 ? 0.5 * downbeat : 0)
    }
    this.voidLift = 0.5 * this.flash + 0.25 * sub * reactivity

    this.applyNotes(frame, active || paused)
    this.applyScore()

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** Loaded-file notes, when available: a sounding pitch class holds its cards' edges lit for exactly as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const pc = ((Math.round(note.midi) % 12) + 12) % 12
      const level = Math.max(0.6, Math.min(1, note.strength)) * this.engage
      for (let i = pc; i < CS_MAX_CARDS; i += 12) this.edge[i] = this.edge[i]! + 0.8 * level
    }
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const floor = score.rest ? 0.45 : 0.8
    for (let i = 0; i < CS_MAX_CARDS; i++) {
      const card = CARDSTORM_CARDS[i]!
      this.edge[i] = Math.min(3, this.edge[i]! * floor + 1.1 * level(`lane:${card.lane}`) + 0.7 * level(`edge:${card.color}`) + (i === 0 ? level('hero') : 0))
      this.foil[i] = Math.min(2.2, this.foil[i]! + 0.7 * level(`suit:${card.suit}`))
    }
    this.voidLift = Math.min(1, this.voidLift + 0.5 * level('void'))
  }
}
