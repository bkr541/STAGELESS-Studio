import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import type { BlackbloomBurst } from '../blackbloom/BlackbloomPerformance'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock, resolveCinema2EffectiveBpm } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { hollowkingClamp, hollowkingEase } from '../hollowking/HollowkingDomain'
import { Cinema2MainframePatternController } from '../mainframe/Cinema2MainframePatternController'
import {
  THORNWAKE_LADDER, THORNWAKE_LANES, THORNWAKE_PALETTE, THORNWAKE_PATTERN_CYCLE, THORNWAKE_PATTERNS, THORNWAKE_PHASE_PATTERNS, THORNWAKE_PRESET_KEY,
  THORNWAKE_QUANTIZE, THORNWAKE_RIBS, THORNWAKE_ROOTS, THORNWAKE_ROOTS_PER_SIDE, THORNWAKE_SEED, THORNWAKE_WAVES,
  type ThornwakePalette, type ThornwakePattern, type ThornwakePhase,
} from './ThornwakeDomain'
import { THORNWAKE_CLAW_TARGETS, THORNWAKE_LANE_TARGETS, THORNWAKE_MUSICAL_AUTHORING } from './ThornwakeMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** Name: default, minimum, maximum. */
export const THORNWAKE_NUMBERS = {
  intensity: [0.65, 0, 1], reactivity: [0.8, 0, 1], 'motion-scale': [1, 0, 1.5], 'kick-sensitivity': [1, 0, 2], 'snare-sensitivity': [1, 0, 2],
  'treble-sensitivity': [0.7, 0, 2], 'onset-threshold': [0.4, 0.15, 0.85], attack: [1, 0.5, 2], release: [1, 0.5, 2],
  'root-reach': [1.15, 0.25, 1.8], 'root-curl': [0.55, 0, 1], 'seed-float': [0.12, 0, 0.2], 'seed-yaw': [10, 0, 15], 'carapace-open': [0.75, 0, 1],
  'sap-speed': [9, 3, 14], 'thorn-height': [0.55, 0, 0.9], 'seed-glow': [2.3, 0, 5],
  'environment-response': [0.75, 0, 1], fog: [0.3, 0, 1], backlight: [0.65, 0, 1], motes: [0.5, 0, 1], 'camera-impact': [0.25, 0, 1],
} as const
export type ThornwakeNumber = keyof typeof THORNWAKE_NUMBERS

/** How the claws, seed and floor are held this frame. */
export interface ThornwakePose {
  /** Right claw's four roots, then the left's: 1 struck in, 0 at rest, below 0 spread. */
  readonly strike: Float32Array
  /** Right and left. */
  readonly curl: Float32Array
  /** Metres a full strike travels. */
  reach: number
  /** Each rib's hinge, 0..1. */
  readonly ribs: Float32Array
  yaw: number
  lift: number
  /** A short swell of the seed on a beat. */
  pulse: number
  /** The seed's emission, in linear light. */
  glow: number
  sap: number
  /** Sap fronts: position along the root and strength, in pairs. */
  readonly waves: Float32Array
  readonly thorns: Float32Array
  thornHeight: number
  /** Light thrown over the forest by the open seed, 0..1. */
  discharge: number
}
interface Snap { start: number; strength: number }
interface Wave { age: number; strength: number; outward: boolean }
/** The seed's rupture: two waves of ribs open, the claws spread and it closes again. */
interface Rupture { start: number; seconds: number; struck: boolean }

const DEG = Math.PI / 180
/** Metres along a root from anchor to tip, roughly: what the sap speed is measured against. */
const ROOT_LENGTH = 12
const REST: Readonly<Record<ThornwakePattern, { strike: number; open: number; glow: number; sap: number; curl: number }>> = {
  dormancy: { strike: -0.1, open: 0, glow: 0.3, sap: 0.22, curl: 0.3 },
  heartbeat: { strike: 0.06, open: 0.04, glow: 0.55, sap: 0.38, curl: 0.75 },
  claws: { strike: 0, open: 0.05, glow: 0.72, sap: 0.55, curl: 0.55 },
  volley: { strike: -0.12, open: 0.12, glow: 0.8, sap: 0.6, curl: 0.9 },
  convergence: { strike: 0.14, open: 0.05, glow: 0.75, sap: 0.7, curl: 0.5 },
  rupture: { strike: -0.45, open: 0.45, glow: 1.05, sap: 0.85, curl: 0.25 },
  constrict: { strike: 0.4, open: 0.02, glow: 0.38, sap: 0.3, curl: 1 },
}

/** The frame-by-frame state of the claws, the seed and the clearing. */
export class ThornwakePerformance {
  pattern: ThornwakePattern = 'dormancy'
  phase: ThornwakePhase = 'intro'
  level = 0
  /** Motion clock: runs with the music (slowly in silence), holds on pause. */
  time = 0
  strikes = 0
  volleys = 0
  ruptures = 0
  reducedFlash = false
  readonly pose: ThornwakePose = {
    strike: new Float32Array(THORNWAKE_ROOTS), curl: new Float32Array(2), reach: 1.15, ribs: new Float32Array(THORNWAKE_RIBS), yaw: 0, lift: 0, pulse: 0,
    glow: 1, sap: 0.5, waves: new Float32Array(THORNWAKE_WAVES * 2), thorns: new Float32Array(THORNWAKE_LANES), thornHeight: 0.55, discharge: 0,
  }
  sparks: BlackbloomBurst[] = []
  readonly palette: ThornwakePalette = { ...THORNWAKE_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly values = Object.fromEntries(Object.entries(THORNWAKE_NUMBERS).map(([key, [value]]) => [key, value])) as Record<ThornwakeNumber, number>
  musical: MusicalPerformance | null = null
  running = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<ThornwakePattern>(THORNWAKE_PATTERN_CYCLE, 'dormancy')
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private held: ThornwakePhase | null = null
  private directed: ThornwakePattern = 'dormancy'
  private directedAt = 0
  private rotation = 0
  private recent: ThornwakePattern[] = []
  private previousPattern: ThornwakePattern | null = null
  private energyShort = 0
  private energyLong = 0
  private quiet = 0
  private dropBeat = -Infinity
  private phaseBeat = 0
  private patternBeat = 0
  private last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0 }
  private snaps: (Snap | null)[] = Array.from({ length: THORNWAKE_ROOTS }, () => null)
  private lastHit = [-Infinity, -Infinity]
  private beatStrikes = { beat: -1, count: 0 }
  private laneRaised = new Array<number>(THORNWAKE_LANES).fill(-Infinity)
  private laneStrength = new Array<number>(THORNWAKE_LANES).fill(0)
  private nextLane = 0
  private nextSide = 0
  private flexRoot = 0
  private beatIndex = -1
  private lastHeavy = -Infinity
  private rupture: Rupture | null = null
  private lastRupture = -Infinity
  private waves: Wave[] = []
  private pulse = 0
  private twitch = 0
  private sapPulse = 0
  private glowPulse = 0
  private recoil = 0
  private thrown = 0
  private beatSec = 0.5
  /** Seconds a strike waits so that it lands on the chosen grid. */
  private wait = 0
  /** The Trigger Ladder override: the highest level allowed. */
  private ladder = 'auto'
  private quantize = 'auto'

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, phase: this.phase, level: this.level, strikes: this.strikes, volleys: this.volleys, ruptures: this.ruptures,
      strike: Array.from(this.pose.strike, n => +n.toFixed(3)), ribs: Array.from(this.pose.ribs, n => +n.toFixed(3)), thorns: Array.from(this.pose.thorns, n => +n.toFixed(2)),
      glow: +this.pose.glow.toFixed(3), sparks: this.sparks.length, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.time = 0; this.level = 0; this.phase = 'intro'; this.strikes = 0; this.volleys = 0; this.ruptures = 0
    this.snaps.fill(null); this.lastHit = [-Infinity, -Infinity]; this.beatStrikes = { beat: -1, count: 0 }
    this.laneRaised.fill(-Infinity); this.laneStrength.fill(0); this.nextLane = 0; this.nextSide = 0; this.flexRoot = 0
    this.beatIndex = -1; this.lastHeavy = -Infinity; this.rupture = null; this.lastRupture = -Infinity; this.waves = []; this.sparks = []
    this.pulse = 0; this.twitch = 0; this.sapPulse = 0; this.glowPulse = 0; this.recoil = 0; this.thrown = 0; this.wait = 0
    this.energyShort = 0; this.energyLong = 0; this.quiet = 0; this.dropBeat = -Infinity; this.phaseBeat = 0; this.patternBeat = 0
    this.held = null; this.directed = 'dormancy'; this.directedAt = 0; this.rotation = 0; this.recent = []; this.previousPattern = null
    this.last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0 }
    this.pose.thorns.fill(0); this.pose.waves.fill(0); this.pose.discharge = 0
    this.lastTime = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const transport = frame.transport
    const time = transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - 0.035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()

    const present = transport?.sourcePresent === true
    const paused = transport?.paused === true
    const active = transport?.playing === true && transport.animationActive && !paused
    const bpmSync = parameters.get('bpm-sync') !== false && transport?.bpmSync !== false
    const beat = this.clock.update(frame, bpmSync).beats

    for (const key of Object.keys(this.palette) as (keyof ThornwakePalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : THORNWAKE_PALETTE[key]
    }
    for (const [key, [fallback, min, max]] of Object.entries(THORNWAKE_NUMBERS) as [ThornwakeNumber, readonly [number, number, number]][]) {
      const value = parameters.get(key)
      this.values[key] = typeof value === 'number' && Number.isFinite(value) ? hollowkingClamp(value, min, max) : fallback
    }
    this.beatSec = 60 / ((bpmSync ? resolveCinema2EffectiveBpm(frame) : null) ?? 120)
    this.ladder = THORNWAKE_LADDER.find(l => l.value === parameters.get('trigger-ladder'))?.value ?? 'auto'
    this.quantize = THORNWAKE_QUANTIZE.find(q => q.value === parameters.get('quantize'))?.value ?? 'auto'
    const safety = parameters.get('motion-safety')
    this.reducedFlash = parameters.get('reduced-flash') === true || safety === 'reduced' || safety === 'lockoff'
    if (active) for (const key of SIGNALS) { const v = parameters.get(key); this.signals[key] = typeof v === 'number' && Number.isFinite(v) ? hollowkingClamp(v) : 0 }
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = THORNWAKE_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'dormancy'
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

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0)) || 1 / 60
    this.running = active || (!present && !paused)
    const reactivity = this.values.reactivity

    const { kick, snare, drop, phrase, high, energy } = this.signals
    const edge = (name: keyof typeof this.last, value: number) => { const fired = active && value - this.last[name] > 0.12; this.last[name] = value; return fired }
    const events = { kick: edge('kick', kick), snare: edge('snare', snare), drop: edge('drop', drop), phrase: edge('phrase', phrase), high: edge('high', high) }

    if (active) this.direct(beat, delta, energy, events.drop)

    const musical = resolveMusicalPerformance(frame, THORNWAKE_MUSICAL_AUTHORING, THORNWAKE_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited) { if (this.musical) this.manualChapter = this.musical.chapterId; if (auto) this.held = this.phase }
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? THORNWAKE_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    if (this.held && this.held !== this.phase) this.held = null
    this.pattern = scored ?? (auto && !this.held ? this.directed : selected)

    if (!paused) {
      const seconds = this.running ? delta : 0
      this.time += seconds * (active ? 1 + 0.25 * energy * reactivity : 0.7)
      if (this.pattern !== this.previousPattern) {
        this.patternBeat = beat
        if (active && this.pattern === 'rupture') this.open(true)
      }
      if (active && reactivity > 0) this.react(beat, events)
      this.advance(seconds)
      this.hold(beat, delta, active, reset || this.previousPattern === null, reactivity)
      this.previousPattern = this.pattern
    }

    this.identity = identity; this.lastTime = time; this.lastPlaying = active; this.lastEdit = edit
  }

  /** The Auto Performance director: names the phase of the music (with hysteresis) and picks from what that phase allows. */
  private direct(beat: number, delta: number, energy: number, dropEdge: boolean) {
    this.energyShort += (energy - this.energyShort) * (1 - Math.exp(-delta / 0.35))
    this.energyLong += (energy - this.energyLong) * (1 - Math.exp(-delta / 3))
    this.quiet = this.energyShort < 0.06 ? this.quiet + delta : 0
    if (dropEdge) this.dropBeat = beat
    const build = this.signals.build
    let next: ThornwakePhase
    if (this.quiet > 1.5) next = 'intro'
    else if (beat - this.dropBeat < 32 && this.energyShort > 0.35) next = 'drop'
    else if (build > (this.phase === 'build' ? 0.36 : 0.45)) next = 'build'
    else if (this.energyLong > (this.phase === 'peak' ? 0.65 : 0.76)) next = 'peak'
    else if (this.energyLong < (this.phase === 'breakdown' ? 0.38 : 0.3) && this.phase !== 'intro') next = 'breakdown'
    else if (this.energyShort > 0.2 || this.phase !== 'intro') next = 'groove'
    else next = 'intro'
    const changed = next !== this.phase && (dropEdge || next === 'intro' || beat - this.phaseBeat >= 4)
    if (changed) { this.phase = next; this.phaseBeat = beat }
    // A new phase chooses at once; inside one, a choice holds for at least two bars and changes on a bar line.
    if (changed || (beat - this.directedAt >= 8 && Math.floor(beat / 4) !== Math.floor(this.directedAt / 4))) {
      const allowed = THORNWAKE_PHASE_PATTERNS[this.phase]
      const fresh = allowed.filter(p => !this.recent.includes(p))
      const pool = changed || !fresh.length ? allowed : fresh
      this.directed = changed ? pool[0]! : pool[this.rotation++ % pool.length]!
      this.recent = [...this.recent, this.directed].slice(-2)
      this.directedAt = beat
    }
  }

  /** Splits the carapace. One at a time, four bars apart unless forced. */
  private open(force = false) {
    if (this.rupture) return
    if (!force && this.time - this.lastRupture < this.beatSec * 16) return
    this.rupture = { start: this.time, seconds: this.beatSec * 16, struck: false }
    this.lastRupture = this.time
    this.ruptures++
  }

  private spark(strength: number) {
    const count = Math.round((8 + 30 * strength * this.values['environment-response']) * (this.reducedFlash ? 0.5 : 1))
    this.sparks = [{ source: ++this.thrown % 4, age: 0, strength, count, seed: this.thrown }, ...this.sparks].slice(0, 4)
  }

  private wave(strength: number, outward = false) {
    this.waves = [{ age: 0, strength, outward }, ...this.waves].slice(0, THORNWAKE_WAVES)
  }

  private raise(lane: number, strength: number) {
    const i = lane % THORNWAKE_LANES
    this.laneRaised[i] = this.time + this.wait
    this.laneStrength[i] = strength
    this.volleys++
  }

  /** 80 ms to reach, a short hold, 200 ms back. */
  private envelope(snap: Snap) {
    const age = this.time - snap.start
    const attack = 0.08 / this.values.attack, release = 0.2 / this.values.release
    if (age <= 0) return 0
    if (age < attack) return hollowkingEase(age / attack)
    return 1 - hollowkingEase((age - attack - 0.04) / release)
  }

  /** Seconds to the next grid line, when it is close enough to wait for. */
  private toGrid(beat: number) {
    const mode = this.quantize === 'auto' ? (this.signals.energy > 0.8 ? 'sixteenth' : 'eighth') : this.quantize
    if (mode === 'off') return 0
    const step = mode === 'beat' ? 1 : mode === 'eighth' ? 0.5 : 0.25
    const delay = (Math.ceil(beat / step - 1e-6) * step - beat) * this.beatSec
    return delay <= 0.045 ? Math.max(0, delay) : 0
  }

  /**
   * A claw strikes. `roots` picks which of its four reach; they land 30 to 90 ms apart, closer when the mid-bass drives harder.
   * A beat allows three strikes and a claw cannot be struck again within 85 ms.
   */
  private strike(side: number, beat: number, strength: number, roots: readonly number[] = [0, 1, 2, 3]) {
    const index = Math.floor(beat)
    if (this.beatStrikes.beat !== index) this.beatStrikes = { beat: index, count: 0 }
    if (this.beatStrikes.count >= 3 || this.time - this.lastHit[side]! < 0.085) return
    const stagger = 0.09 - 0.06 * hollowkingClamp(this.signals.mid)
    roots.forEach((k, order) => {
      const i = side * THORNWAKE_ROOTS_PER_SIDE + k
      const running = this.snaps[i], now = running ? this.envelope(running) : 0
      // A hit mid-recoil carries on from where the root is rather than snapping back first.
      this.snaps[i] = { start: this.time + this.wait + order * stagger * (1 - now) - now * 0.08 / this.values.attack, strength: running ? Math.max(strength, running.strength * now) : strength }
    })
    this.lastHit[side] = this.time
    this.beatStrikes.count++
    this.strikes++
  }

  private react(beat: number, events: { kick: boolean; snare: boolean; drop: boolean; phrase: boolean; high: boolean }) {
    const v = this.values, s = this.signals, pattern = this.pattern
    // The signals already arrive scaled by Music Reactivity, through the preset's rules.
    const cap = v['onset-threshold']
    const top = this.ladder === 'auto' ? 5 : Number(this.ladder)
    const levelOf = (strength: number) => Math.min(top, strength < 0.32 ? 1 : strength < 0.5 ? 2 : strength < 0.7 ? 3 : 4)
    let kickStrength = events.kick ? hollowkingClamp((0.32 + 0.3 * s.energy + 0.26 * s.bass) * v['kick-sensitivity']) : 0
    let snareStrength = events.snare ? hollowkingClamp((0.3 + 0.3 * s.energy + 0.22 * s.mid) * v['snare-sensitivity']) : 0
    const still = pattern === 'dormancy' || pattern === 'constrict'
    this.wait = this.toGrid(beat)

    if (events.high) { const t = hollowkingClamp(s.high * v['treble-sensitivity']); this.wave(t, pattern === 'rupture'); if (!still && t > 0.45) this.spark(t * 0.35) }
    // A kick and a snare together: the stronger takes the claws and floor, the other only the detail.
    if (kickStrength >= cap && snareStrength >= cap) {
      if (kickStrength >= snareStrength) { this.twitch = Math.max(this.twitch, snareStrength); snareStrength = 0 }
      else { this.pulse = Math.max(this.pulse, kickStrength); kickStrength = 0 }
    }
    if (kickStrength > 0) {
      this.sapPulse = Math.max(this.sapPulse, kickStrength)
      this.wave(kickStrength, pattern === 'rupture')
      if (kickStrength >= cap) {
        const level = still ? 1 : levelOf(kickStrength)
        this.level = level
        this.pulse = Math.max(this.pulse, kickStrength)
        this.glowPulse = Math.max(this.glowPulse, kickStrength * 0.8)
        const side = this.nextSide
        if (level === 2) { this.strike(side, beat, 0.6, [this.flexRoot++ % THORNWAKE_ROOTS_PER_SIDE]); this.nextSide = 1 - side }
        else if (level >= 3 && (pattern === 'claws' || pattern === 'volley')) {
          if (pattern === 'claws') {
            this.strike(side, beat, level >= 4 ? 1 : 0.85)
            this.raise(this.nextLane++, 0.55)
          } else {
            this.recoil = Math.max(this.recoil, kickStrength)
            this.raise(this.nextLane++, 1)
          }
          this.nextSide = 1 - side
        }
        if (level >= 4 && this.time - this.lastHeavy > 0.18) {
          this.lastHeavy = this.time
          if (pattern === 'claws') this.strike(this.nextSide, beat, 0.7)
          this.raise(this.nextLane++, 1)
          this.spark(kickStrength * 0.6)
        }
      }
    }
    if (snareStrength >= cap) {
      const level = still ? 1 : levelOf(snareStrength)
      this.level = level
      this.glowPulse = Math.max(this.glowPulse, snareStrength * 0.6)
      if (level >= 2) this.twitch = Math.max(this.twitch, snareStrength)
      if (level >= 3) {
        // Thorn Volley runs the lanes two at a time.
        this.raise(this.nextLane++, snareStrength)
        if (pattern === 'volley') { this.raise(this.nextLane++, snareStrength); this.recoil = Math.max(this.recoil, snareStrength) }
      }
    }
    // Structure only: a drop or a phrase, never loudness alone, unlocks the fifth level.
    if (top >= 5 && !still && (events.drop || (events.phrase && s.energy > 0.7))) {
      this.level = 5
      this.open(events.drop)
    }

    const whole = Math.floor(beat)
    if (whole !== this.beatIndex && this.beatIndex >= 0) {
      if (pattern === 'volley' && top >= 3 && s.energy > 0.3) this.raise(this.nextLane++, 0.8)
      // Sap Convergence sends a front inward on every beat.
      if (pattern === 'convergence') this.wave(0.7 + 0.3 * s.energy)
      if (pattern === 'rupture' && whole % 16 === 0) this.open(true)
    }
    this.beatIndex = whole
  }

  private advance(seconds: number) {
    for (const burst of this.sparks) burst.age += seconds
    this.sparks = this.sparks.filter(burst => burst.age < 1.6)
    for (const wave of this.waves) wave.age += seconds
    this.waves = this.waves.filter(wave => wave.age * this.values['sap-speed'] / ROOT_LENGTH < 1.15)
  }

  /** Turns the pattern and whatever is mid-strike into this frame's pose. */
  private hold(beat: number, delta: number, active: boolean, reset: boolean, reactivity: number) {
    const v = this.values, s = this.signals, pose = this.pose
    const motion = v['motion-scale'] * (this.reducedFlash ? 0.65 : 1)
    const clockBeat = active ? beat : this.time * 1.2
    const follow = (rate: number) => reset ? 1 : 1 - Math.exp(-delta * rate)
    const rest = REST[this.pattern]
    const score = this.musical

    // The rupture: ribs gather, open in two waves, hold while the light pours out, and close.
    let gather = 0, first = 0, second = 0, split = 0
    if (this.rupture) {
      const p = (this.time - this.rupture.start) / this.rupture.seconds
      if (p >= 1) this.rupture = null
      else {
        const close = 1 - hollowkingEase((p - 0.72) / 0.28)
        gather = hollowkingEase(p / 0.1) * (1 - hollowkingEase((p - 0.1) / 0.04))
        first = hollowkingEase((p - 0.11) / 0.06) * close
        second = hollowkingEase((p - 0.19) / 0.07) * close
        split = hollowkingEase((p - 0.11) / 0.1) * close
        if (!this.rupture.struck && p >= 0.12) {
          this.rupture.struck = true
          this.spark(1); this.spark(1); this.wave(1, true)
          this.glowPulse = 1
          for (let lane = 0; lane < THORNWAKE_LANES; lane++) this.raise(lane, 1)
        }
      }
    }

    const mid = s.mid * reactivity
    const heartbeat = this.pattern === 'heartbeat' ? this.pulse : 0
    const constrict = this.pattern === 'constrict' ? Math.sin(clockBeat * Math.PI / 8) * 0.28 : 0
    // Sustained energy sets how far the claws reach.
    const strength = 0.65 + 0.5 * (active ? s.energy : 0.5)
    pose.reach = v['root-reach'] * Math.min(1.15, strength)
    for (let side = 0; side < 2; side++) {
      const motif = score?.targetLevels[THORNWAKE_CLAW_TARGETS[side]!] ?? 0
      for (let k = 0; k < THORNWAKE_ROOTS_PER_SIDE; k++) {
        const i = side * THORNWAKE_ROOTS_PER_SIDE + k
        const snap = this.snaps[i]
        let reach = 0
        if (snap) {
          reach = this.envelope(snap) * snap.strength
          if (reach <= 0 && this.time - snap.start > 0.2) this.snaps[i] = null
        }
        // A motif returns to its own claw.
        reach = Math.max(reach, motif * 0.75)
        const flex = Math.sin(this.time * 0.8 + k * 1.1 + side * 2.3) * 0.05 + Math.sin(clockBeat * Math.PI / 2 + k * 0.7 + side * Math.PI) * 0.08 * mid
        const base = rest.strike + (reach + heartbeat * 0.25 - this.recoil * 0.25 + constrict + flex) * motion
        // A rupture draws the claws in, then spreads them clear of the opening.
        pose.strike[i] = hollowkingClamp(base * (1 - split) + gather * 0.5 - split * 0.9, -1, 1)
      }
      const curl = hollowkingClamp(v['root-curl'] * (rest.curl * 1.3) + 0.2 * mid * Math.sin(clockBeat * Math.PI / 4 + side * Math.PI))
      pose.curl[side] = pose.curl[side]! + (curl - pose.curl[side]!) * follow(4)
    }

    // Convergence opens the seed over two bars, then draws shut and begins again.
    let opening = rest.open
    if (this.pattern === 'convergence') {
      const p = ((active ? beat - this.patternBeat : this.time * 1.2) % 10) / 8
      opening = p <= 1 ? 0.05 + 0.8 * hollowkingEase(p) : 0.85 * (1 - hollowkingEase((p - 1) * 4))
    }
    const hinge = (8 + 17 * this.twitch) / THORNWAKE_SEED.hingeDegrees * (this.twitch > 0.02 ? Math.min(1, this.twitch * 2) : 0)
    for (let k = 0; k < THORNWAKE_RIBS; k++) {
      const wave = k % 2 ? second : first
      const breathe = 0.035 * (0.5 + 0.5 * Math.sin(this.time * 1.1 + k * 0.7))
      const target = hollowkingClamp((Math.max(opening * (1 - gather), wave) + breathe + hinge * (k % 2 ? 0.7 : 1) * motion) * v['carapace-open'])
      pose.ribs[k] = hollowkingClamp(pose.ribs[k]! + (target - pose.ribs[k]!) * follow(target > pose.ribs[k]! ? 22 : 6))
    }

    pose.yaw = Math.sin(this.time * 0.37 + mid * Math.sin(clockBeat * Math.PI / 4)) * v['seed-yaw'] * DEG * motion * (0.5 + 0.5 * Math.min(1, mid + 0.4))
    pose.lift = Math.sin(this.time * 0.9) * v['seed-float'] * motion * (1 + 0.6 * mid)
    pose.pulse = (this.pulse * (this.pattern === 'heartbeat' ? 1.3 : 0.7) + 0.25 * Math.max(0, Math.sin(this.time * 1.4)) * (this.pattern === 'dormancy' ? 1 : 0)) * (this.reducedFlash ? 0.5 : 1)

    // A lane shoots up in 45 ms and sinks back in 160.
    pose.thornHeight = v['thorn-height']
    for (let lane = 0; lane < THORNWAKE_LANES; lane++) {
      const age = this.time - this.laneRaised[lane]!
      const attack = 0.045 / v.attack
      const up = age < 0 ? 0 : age < attack ? age / attack : Math.exp(-Math.max(0, age - attack - 0.12) / 0.16 * v.release)
      pose.thorns[lane] = hollowkingClamp(Math.max(up * this.laneStrength[lane]!, score?.targetLevels[THORNWAKE_LANE_TARGETS[lane]!] ?? 0))
    }

    const flare = this.reducedFlash ? 0.4 : 1
    const treble = hollowkingClamp(s.high * v['treble-sensitivity']) * reactivity
    const quiet = score?.rest ? 0.55 : 1
    const dim = 0.4 + 0.6 * v.intensity
    // Seed emission runs from 0.35 at rest to 1.8 at full, scaled by the Seed Glow control.
    const light = rest.glow + (active ? s.energy * 0.35 * reactivity : 0) + (this.glowPulse * 0.5 + split * 0.6) * flare + (score?.targetLevels.seed ?? 0) * 0.4
    const glow = hollowkingClamp(light, 0.2, 1.8) * v['seed-glow'] / 2.3 * dim * quiet
    pose.glow += (glow - pose.glow) * follow(this.reducedFlash ? 6 : 24)
    pose.sap = hollowkingClamp(rest.sap + 0.14 * s.sub * reactivity + 0.12 * treble + (this.sapPulse * 0.3 + split * 0.3) * flare + (score?.targetLevels.sap ?? 0) * 0.35, 0, 1.4) * dim * quiet
    pose.discharge += (split * flare - pose.discharge) * follow(14)
    pose.waves.fill(0)
    this.waves.forEach((wave, i) => {
      // Fronts run from the root toward the seed, or back out on a discharge.
      const travel = wave.age * v['sap-speed'] / ROOT_LENGTH
      pose.waves[i * 2] = wave.outward ? 1 - travel : travel
      pose.waves[i * 2 + 1] = wave.strength * 2.2 * flare * (0.4 + 0.6 * v.intensity)
    })

    const decay = (value: number, rate: number) => value * Math.exp(-delta * rate * v.release)
    this.pulse = decay(this.pulse, 6)
    this.twitch = decay(this.twitch, 6.25)
    this.sapPulse = decay(this.sapPulse, 5)
    this.glowPulse = decay(this.glowPulse, 4.5)
    this.recoil = decay(this.recoil, 5.5)
  }
}
