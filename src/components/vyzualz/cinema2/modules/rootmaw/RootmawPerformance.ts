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
  ROOTMAW_BANKS, ROOTMAW_DEBRIS_BURSTS, ROOTMAW_DEBRIS_PIECES, ROOTMAW_JAWS, ROOTMAW_LADDER, ROOTMAW_PALETTE, ROOTMAW_PATTERN_CYCLE,
  ROOTMAW_PATTERNS, ROOTMAW_PHASE_PATTERNS, ROOTMAW_PRESET_KEY, ROOTMAW_WAVES,
  type RootmawPalette, type RootmawPattern, type RootmawPhase,
} from './RootmawDomain'
import { ROOTMAW_BANK_TARGETS, ROOTMAW_JAW_TARGETS, ROOTMAW_MUSICAL_AUTHORING } from './RootmawMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** Name: default, minimum, maximum. */
export const ROOTMAW_NUMBERS = {
  intensity: [0.65, 0, 1], reactivity: [0.8, 0, 1], 'motion-scale': [1, 0, 1.5], 'kick-sensitivity': [1, 0, 2], 'snare-sensitivity': [1, 0, 2],
  'treble-sensitivity': [0.7, 0, 2], 'onset-threshold': [0.4, 0.15, 0.85], attack: [1, 0.5, 2], release: [1, 0.5, 2],
  'bite-amount': [0.72, 0, 0.85], 'bite-attack': [65, 40, 120], 'bite-recovery': [180, 120, 360], 'jaw-offset': [30, 0, 60],
  'fang-extension': [0.27, 0, 0.45], 'tendril-bend': [18, 0, 30], 'thorn-height': [1.25, 0, 1.8], 'sap-intensity': [2.6, 0, 5],
  'environment-response': [0.75, 0, 1], fog: [0.3, 0, 1], backlight: [0.65, 0, 1], motes: [0.5, 0, 1], 'camera-impact': [0.25, 0, 1],
} as const
export type RootmawNumber = keyof typeof ROOTMAW_NUMBERS

/** A spray of bark splinters thrown from a point. */
export interface RootmawDebris { x: number; y: number; z: number; age: number; strength: number; count: number; seed: number }

/** How the maw is held this frame: everything the maw and its lights read. */
export interface RootmawPose {
  /** Upper right, upper left, lower right, lower left: 0 open, 1 bitten shut, below 0 gaping. */
  readonly closure: Float32Array
  readonly fang: Float32Array
  /** Metres the mouth has subsided into the pit. */
  sink: number
  /** How far up each thorn bank is, 0 (resting) to 1. */
  readonly banks: Float32Array
  thornHeight: number
  /** Right and left flanking roots. */
  readonly bend: Float32Array
  sap: number
  /** Sap fronts: position along the root and strength, in pairs. */
  readonly waves: Float32Array
  glow: number
  debris: RootmawDebris[]
}
interface Snap { start: number; strength: number }
interface Wave { age: number; strength: number; inward: boolean }
/** A drop's gape-and-slam, or a phrase's swallow and re-emergence. */
interface Feat { kind: 'slam' | 'swallow'; start: number; seconds: number; strength: number; struck: boolean; returned: boolean }

const DEG = Math.PI / 180
const REST: Readonly<Record<RootmawPattern, { closure: number; sink: number; sap: number; glow: number }>> = {
  hidden: { closure: 0.4, sink: 2.7, sap: 0.1, glow: 0.12 },
  bite: { closure: 0, sink: 0, sap: 0.26, glow: 0.38 },
  alternate: { closure: 0.04, sink: 0, sap: 0.28, glow: 0.4 },
  stutter: { closure: 0.16, sink: 0, sap: 0.34, glow: 0.48 },
  teeth: { closure: -0.2, sink: 0, sap: 0.26, glow: 0.62 },
  swallow: { closure: -0.1, sink: 0, sap: 0.34, glow: 0.62 },
  recovery: { closure: 0.3, sink: 0.7, sap: 0.09, glow: 0.18 },
}

/** The frame-by-frame state of the maw and its clearing. */
export class RootmawPerformance {
  pattern: RootmawPattern = 'hidden'
  phase: RootmawPhase = 'intro'
  level = 0
  /** Motion clock: runs with the music (slowly in silence), holds on pause. */
  time = 0
  attacks = 0
  eruptions = 0
  swallows = 0
  reducedFlash = false
  readonly pose: RootmawPose = {
    closure: new Float32Array(ROOTMAW_JAWS), fang: new Float32Array(ROOTMAW_JAWS), sink: 0, banks: new Float32Array(ROOTMAW_BANKS), thornHeight: 1.25,
    bend: new Float32Array(2), sap: 0.7, waves: new Float32Array(ROOTMAW_WAVES * 2), glow: 0.4, debris: [],
  }
  sparks: BlackbloomBurst[] = []
  readonly palette: RootmawPalette = { ...ROOTMAW_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly values = Object.fromEntries(Object.entries(ROOTMAW_NUMBERS).map(([key, [value]]) => [key, value])) as Record<RootmawNumber, number>
  musical: MusicalPerformance | null = null
  running = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<RootmawPattern>(ROOTMAW_PATTERN_CYCLE, 'hidden')
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private held: RootmawPhase | null = null
  private directed: RootmawPattern = 'hidden'
  private directedAt = 0
  private rotation = 0
  private recent: RootmawPattern[] = []
  private previousPattern: RootmawPattern | null = null
  private energyShort = 0
  private energyLong = 0
  private quiet = 0
  private dropBeat = -Infinity
  private phaseBeat = 0
  private last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0, downbeat: 0 }
  private snaps: (Snap | null)[] = Array.from({ length: ROOTMAW_JAWS }, () => null)
  private lastHit = new Array<number>(ROOTMAW_JAWS).fill(-Infinity)
  private beatAttacks = { beat: -1, count: 0 }
  private bankRaised = new Array<number>(ROOTMAW_BANKS).fill(-Infinity)
  private nextBank = 0
  private nextSide = 0
  private tick = -1
  private beatIndex = -1
  private lastHeavy = -Infinity
  private feat: Feat | null = null
  private lastFeat = -Infinity
  private waves: Wave[] = []
  private fangPulse = 0
  private fangStart = -Infinity
  private sapPulse = 0
  private glowPulse = 0
  private flick = 0
  private lastBar = -1
  private thrown = 0
  private beatSec = 0.5
  /** The Trigger Ladder override: the highest level allowed. */
  private ladder = 'auto'

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, phase: this.phase, level: this.level, attacks: this.attacks, eruptions: this.eruptions, swallows: this.swallows,
      closure: Array.from(this.pose.closure, n => +n.toFixed(3)), fang: Array.from(this.pose.fang, n => +n.toFixed(3)), banks: Array.from(this.pose.banks, n => +n.toFixed(2)),
      sink: +this.pose.sink.toFixed(3), sparks: this.sparks.length, debris: this.pose.debris.length, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.time = 0; this.level = 0; this.phase = 'intro'; this.attacks = 0; this.eruptions = 0; this.swallows = 0
    this.snaps.fill(null); this.lastHit.fill(-Infinity); this.beatAttacks = { beat: -1, count: 0 }; this.bankRaised.fill(-Infinity); this.nextBank = 0; this.nextSide = 0
    this.tick = -1; this.beatIndex = -1; this.lastHeavy = -Infinity; this.feat = null; this.lastFeat = -Infinity; this.waves = []; this.sparks = []; this.pose.debris = []
    this.fangPulse = 0; this.fangStart = -Infinity; this.sapPulse = 0; this.glowPulse = 0; this.flick = 0; this.lastBar = -1; this.thrown = 0
    this.energyShort = 0; this.energyLong = 0; this.quiet = 0; this.dropBeat = -Infinity; this.phaseBeat = 0
    this.held = null; this.directed = 'hidden'; this.directedAt = 0; this.rotation = 0; this.recent = []; this.previousPattern = null
    this.last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0, downbeat: 0 }
    this.pose.banks.fill(0); this.pose.fang.fill(0); this.pose.waves.fill(0)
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

    for (const key of Object.keys(this.palette) as (keyof RootmawPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : ROOTMAW_PALETTE[key]
    }
    for (const [key, [fallback, min, max]] of Object.entries(ROOTMAW_NUMBERS) as [RootmawNumber, readonly [number, number, number]][]) {
      const value = parameters.get(key)
      this.values[key] = typeof value === 'number' && Number.isFinite(value) ? hollowkingClamp(value, min, max) : fallback
    }
    this.beatSec = 60 / ((bpmSync ? resolveCinema2EffectiveBpm(frame) : null) ?? 120)
    this.ladder = ROOTMAW_LADDER.find(l => l.value === parameters.get('trigger-ladder'))?.value ?? 'auto'
    const safety = parameters.get('motion-safety')
    this.reducedFlash = parameters.get('reduced-flash') === true || safety === 'reduced' || safety === 'lockoff'
    if (active) for (const key of SIGNALS) { const v = parameters.get(key); this.signals[key] = typeof v === 'number' && Number.isFinite(v) ? hollowkingClamp(v) : 0 }
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = ROOTMAW_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'hidden'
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

    const { kick, snare, drop, phrase, high, downbeat, energy } = this.signals
    const edge = (name: keyof typeof this.last, value: number) => { const fired = active && value - this.last[name] > 0.12; this.last[name] = value; return fired }
    const events = { kick: edge('kick', kick), snare: edge('snare', snare), drop: edge('drop', drop), phrase: edge('phrase', phrase), high: edge('high', high), downbeat: edge('downbeat', downbeat) }

    if (active) this.direct(beat, delta, energy, events.drop)

    const musical = resolveMusicalPerformance(frame, ROOTMAW_MUSICAL_AUTHORING, ROOTMAW_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited) { if (this.musical) this.manualChapter = this.musical.chapterId; if (auto) this.held = this.phase }
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? ROOTMAW_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    if (this.held && this.held !== this.phase) this.held = null
    this.pattern = scored ?? (auto && !this.held ? this.directed : selected)

    if (!paused) {
      const seconds = this.running ? delta : 0
      this.time += seconds * (active ? 1 + 0.3 * energy * reactivity : 0.7)
      if (this.pattern !== this.previousPattern && active && this.pattern === 'swallow') this.perform('swallow', 0.85, true)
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
    let next: RootmawPhase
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
      const allowed = ROOTMAW_PHASE_PATTERNS[this.phase]
      const fresh = allowed.filter(p => !this.recent.includes(p))
      const pool = changed || !fresh.length ? allowed : fresh
      this.directed = changed ? pool[0]! : pool[this.rotation++ % pool.length]!
      this.recent = [...this.recent, this.directed].slice(-2)
      this.directedAt = beat
    }
  }

  private perform(kind: Feat['kind'], strength: number, force = false) {
    // A drop may cut into a swallow; otherwise one at a time, four bars apart.
    if (this.feat && !(kind === 'slam' && this.feat.kind === 'swallow')) return
    if (!force && this.time - this.lastFeat < this.beatSec * 16) return
    this.feat = { kind, start: this.time, seconds: this.beatSec * (kind === 'swallow' ? 8 : 4), strength, struck: false, returned: false }
    this.lastFeat = this.time
    if (kind === 'swallow') this.swallows++
  }

  private splinter(x: number, y: number, z: number, strength: number) {
    const count = Math.round(ROOTMAW_DEBRIS_PIECES * hollowkingClamp(this.values['environment-response'] * (0.35 + strength * 0.65)) * (this.reducedFlash ? 0.6 : 1))
    if (count < 1) return
    this.pose.debris = [{ x, y, z, age: 0, strength, count, seed: ++this.thrown }, ...this.pose.debris].slice(0, ROOTMAW_DEBRIS_BURSTS)
  }

  /** Sparks climb out of the pit. */
  private spark(strength: number) {
    const count = Math.round((5 + 10 * strength) * (this.reducedFlash ? 0.5 : 1))
    this.sparks = [{ source: ++this.thrown % 3, age: 0, strength, count, seed: this.thrown }, ...this.sparks].slice(0, 4)
  }

  private wave(strength: number, inward = false) {
    this.waves = [{ age: 0, strength, inward }, ...this.waves].slice(0, ROOTMAW_WAVES)
  }

  private raise(bank: number) {
    this.bankRaised[bank % ROOTMAW_BANKS] = this.time
    this.eruptions++
  }

  /** 65 ms to bite, a short hold, 180 ms to open: the Bite Attack and Bite Recovery controls. */
  private envelope(snap: Snap) {
    const age = this.time - snap.start
    const attack = this.values['bite-attack'] / 1000 / this.values.attack, release = this.values['bite-recovery'] / 1000 / this.values.release
    if (age <= 0) return 0
    if (age < attack) return hollowkingEase(age / attack)
    return 1 - hollowkingEase((age - attack - 0.04) / release)
  }

  /** A set of jaws bites. The lower pair follows the upper by the jaw offset. A beat allows three attacks. */
  private bite(jaws: readonly number[], beat: number, strength: number) {
    const index = Math.floor(beat)
    if (this.beatAttacks.beat !== index) this.beatAttacks = { beat: index, count: 0 }
    if (this.beatAttacks.count >= 3) return
    let landed = false
    for (const j of jaws) {
      if (this.time - this.lastHit[j]! < 0.085) continue
      const running = this.snaps[j], now = running ? this.envelope(running) : 0
      const lag = j >= 2 ? this.values['jaw-offset'] / 1000 : 0
      // A hit mid-recovery carries on from where the jaw is rather than snapping open first.
      this.snaps[j] = { start: this.time + lag * (1 - now) - now * this.values['bite-attack'] / 1000 / this.values.attack, strength: running ? Math.max(strength, running.strength * now) : strength }
      this.lastHit[j] = this.time
      landed = true
    }
    if (!landed) return
    this.beatAttacks.count++
    this.attacks++
  }

  private react(beat: number, events: { kick: boolean; snare: boolean; drop: boolean; phrase: boolean; high: boolean; downbeat: boolean }) {
    const v = this.values, s = this.signals, pattern = this.pattern
    // The signals already arrive scaled by Music Reactivity, through the preset's rules.
    const cap = v['onset-threshold']
    const top = this.ladder === 'auto' ? 5 : Number(this.ladder)
    const levelOf = (strength: number) => Math.min(top, strength < 0.32 ? 1 : strength < 0.5 ? 2 : strength < 0.7 ? 3 : 4)
    const kickStrength = events.kick ? hollowkingClamp((0.32 + 0.3 * s.energy + 0.26 * s.bass) * v['kick-sensitivity']) : 0
    const snareStrength = events.snare ? hollowkingClamp((0.3 + 0.3 * s.energy + 0.22 * s.mid) * v['snare-sensitivity']) : 0
    const still = pattern === 'hidden' || pattern === 'recovery'
    const all = [0, 1, 2, 3], side = this.nextSide ? [1, 3] : [0, 2]

    if (events.high) { this.wave(hollowkingClamp(s.high * v['treble-sensitivity'])); if (!still) this.spark(s.high * 0.5) }
    if (kickStrength > 0) {
      this.sapPulse = Math.max(this.sapPulse, kickStrength)
      this.wave(kickStrength, still)
      if (kickStrength >= cap) {
        const level = still ? 1 : levelOf(kickStrength)
        this.level = level
        this.glowPulse = Math.max(this.glowPulse, kickStrength)
        if (level >= 2) {
          const partial = level === 2 ? 0.5 : 1
          if (pattern === 'alternate') { this.bite(side, beat, partial); this.nextSide = 1 - this.nextSide }
          else if (pattern === 'stutter') this.bite(all, beat, Math.min(0.62, partial * 0.62))
          // While the thorns are up the mouth stays wide: it only flinches.
          else if (pattern === 'teeth') { this.bite(all, beat, 0.22); this.raise(this.nextBank++) }
          else this.bite(all, beat, partial)
        }
        if (level >= 3) this.spark(kickStrength)
        if (level >= 4 && this.time - this.lastHeavy > 0.18) {
          this.lastHeavy = this.time
          if (pattern !== 'teeth') this.raise(this.nextBank++)
          this.splinter(-2.6, 3.4, 1, kickStrength); this.splinter(2.6, 3.4, 1, kickStrength)
        }
      }
    }
    if (snareStrength >= cap) {
      const level = still ? 1 : levelOf(snareStrength)
      this.level = level
      this.glowPulse = Math.max(this.glowPulse, snareStrength * 0.8)
      if (level >= 2) { this.fangPulse = Math.max(this.fangPulse, snareStrength); this.fangStart = this.time; this.flick = Math.max(this.flick, snareStrength) }
      if (level >= 3) { this.splinter(this.thrown % 2 ? 3.4 : -3.4, 4.2, 0.9, snareStrength * 0.7); this.spark(snareStrength * 0.7) }
      if (level >= 3 && pattern === 'stutter') this.bite(side, beat, 0.55), this.nextSide = 1 - this.nextSide
    }
    // Alternating Maws pair up on the downbeat.
    if (events.downbeat && pattern === 'alternate' && top >= 3) this.bite(all, beat, 0.85)
    // Structure only: a drop or a phrase, never loudness alone, unlocks the fifth level.
    if (top >= 5 && events.drop) {
      this.level = 5
      this.perform('slam', 1, true)
    } else if (top >= 5 && !still && events.phrase && s.energy > 0.7) {
      this.level = 5
      this.perform('swallow', 0.85)
    }
    // Fanged Stutter runs on eighth notes, and on sixteenths at full energy.
    const tick = Math.floor(beat * (s.energy > 0.82 ? 4 : 2))
    if (pattern === 'stutter' && top >= 3 && tick !== this.tick && this.tick >= 0 && s.energy > 0.3 && tick % 8 !== 5) this.bite(tick % 2 ? [0, 2] : [1, 3], beat, 0.36 + 0.24 * s.energy)
    this.tick = tick

    // Ground Teeth raises a bank on every beat, back to front.
    const whole = Math.floor(beat)
    if (pattern === 'teeth' && whole !== this.beatIndex && this.beatIndex >= 0) this.raise(this.nextBank++)
    this.beatIndex = whole

    const bar = Math.floor(beat / 4)
    // The first bar seen is where it starts, not a bar line that was crossed.
    if (this.lastBar < 0) this.lastBar = bar
    if (bar !== this.lastBar) {
      if (pattern === 'swallow' && bar % 4 === 0) this.perform('swallow', 0.85)
      this.lastBar = bar
    }
  }

  private advance(seconds: number) {
    for (const burst of this.sparks) burst.age += seconds
    this.sparks = this.sparks.filter(burst => burst.age < 1.6)
    for (const burst of this.pose.debris) burst.age += seconds
    this.pose.debris = this.pose.debris.filter(burst => burst.age < 1.2)
    for (const wave of this.waves) wave.age += seconds
    this.waves = this.waves.filter(wave => wave.age < 0.5)
  }

  /** Turns the pattern and whatever is mid-bite into this frame's pose. */
  private hold(beat: number, delta: number, active: boolean, reset: boolean, reactivity: number) {
    const v = this.values, s = this.signals, pose = this.pose
    const motion = v['motion-scale'] * (this.reducedFlash ? 0.65 : 1)
    const clockBeat = active ? beat : this.time * 1.2
    const follow = (rate: number) => reset ? 1 : 1 - Math.exp(-delta * rate)
    const rest = REST[this.pattern]
    const score = this.musical

    // The feats: a drop gapes and slams; a swallow closes over and goes under, then comes back.
    let gape = 0, clamp = 0, sunk = 0
    if (this.feat) {
      const p = (this.time - this.feat.start) / this.feat.seconds, strength = this.feat.strength
      if (p >= 1) this.feat = null
      else if (this.feat.kind === 'slam') {
        gape = hollowkingEase(p / 0.1) * (1 - hollowkingEase((p - 0.14) / 0.06)) * strength
        clamp = hollowkingEase((p - 0.14) / 0.08) * (1 - hollowkingEase((p - 0.34) / 0.3)) * strength
      } else {
        gape = hollowkingEase(p / 0.16) * (1 - hollowkingEase((p - 0.18) / 0.07)) * strength
        clamp = hollowkingEase((p - 0.18) / 0.08) * (1 - hollowkingEase((p - 0.8) / 0.2))
        sunk = hollowkingEase((p - 0.36) / 0.2) * (1 - hollowkingEase((p - 0.7) / 0.24))
      }
      if (this.feat && !this.feat.struck && p >= (this.feat.kind === 'slam' ? 0.2 : 0.25)) {
        this.feat.struck = true
        this.splinter(0, 3.4, 1.2, strength); this.splinter(-3, 4.4, 0.8, strength); this.splinter(3, 4.4, 0.8, strength)
        this.spark(1); this.wave(1)
        this.glowPulse = 1
        if (this.feat.kind === 'slam') for (let b = 0; b < ROOTMAW_BANKS; b++) this.raise(b)
      }
      if (this.feat?.kind === 'swallow' && !this.feat.returned && p >= 0.72) {
        this.feat.returned = true
        this.spark(1); this.splinter(0, 0.4, 1, strength)
      }
    }

    const amplitude = Math.min(v['bite-amount'], 0.35 + 0.5 * (active ? s.energy : 0.6)) / 0.85
    const mid = s.mid * reactivity
    // Fangs: 40 ms out, 150 ms back.
    const fangAge = this.time - this.fangStart
    const fangOut = fangAge < 0.04 ? hollowkingClamp(fangAge / 0.04) : Math.exp(-(fangAge - 0.04) / 0.15 * v.release)
    for (let j = 0; j < ROOTMAW_JAWS; j++) {
      const snap = this.snaps[j]
      let bite = 0
      if (snap) {
        bite = this.envelope(snap) * snap.strength
        if (bite <= 0 && this.time - snap.start > 0.2) this.snaps[j] = null
      }
      // A motif returns to its own jaw.
      bite = Math.max(bite, (score?.targetLevels[ROOTMAW_JAW_TARGETS[j]!] ?? 0) * 0.8)
      const right = j % 2 ? -1 : 1
      const flex = Math.sin(clockBeat * Math.PI / 2 + right * 0.9) * 0.07 * mid + Math.sin(this.time * 0.9 + j * 1.3) * 0.025
      const base = rest.closure + (bite * amplitude + flex) * motion
      const feat = base * (1 - Math.max(gape, clamp)) - 0.34 * gape * motion + 1 * clamp
      pose.closure[j] = hollowkingClamp(feat, -0.4, 1)
      pose.fang[j] = fangOut * this.fangPulse * v['fang-extension'] * motion
    }

    const sinkTo = rest.sink + sunk * 6.2
    pose.sink += (sinkTo - pose.sink) * follow(this.feat ? 14 : this.reducedFlash ? 1.8 : 2.6)

    // A bank shoots up and settles back over a beat and a half; only one is eligible at a time outside a slam.
    pose.thornHeight = v['thorn-height']
    for (let b = 0; b < ROOTMAW_BANKS; b++) {
      const age = this.time - this.bankRaised[b]!
      const hold = this.beatSec * (this.pattern === 'teeth' ? 2.4 : 1)
      const target = Math.max(age < hold ? 1 : Math.max(0, 1 - (age - hold) / this.beatSec), score?.targetLevels[ROOTMAW_BANK_TARGETS[b]!] ?? 0)
      const up = target > pose.banks[b]!
      pose.banks[b] = hollowkingClamp(pose.banks[b]! + (target - pose.banks[b]!) * follow(up ? 22 : 7))
    }

    for (let side = 0; side < 2; side++) {
      const phase = side ? Math.PI : 0
      const to = v['tendril-bend'] * DEG * (Math.sin(this.time * 0.5 + phase) * 0.25 + mid * Math.sin(clockBeat * Math.PI / 2 + phase) * 0.75 - this.flick * 0.8) * motion
      // Slower than the jaws: they answer as a recoil.
      pose.bend[side] = pose.bend[side]! + (to - pose.bend[side]!) * follow(5)
    }

    const flare = this.reducedFlash ? 0.4 : 1
    const treble = hollowkingClamp(s.high * v['treble-sensitivity']) * reactivity
    const sap = rest.sap + 0.14 * s.sub * reactivity + 0.12 * treble + (this.sapPulse * 0.36 + clamp * 0.4) * flare + (score?.targetLevels.sap ?? 0) * 0.35
    pose.sap = hollowkingClamp(sap, 0, 1.35) * v['sap-intensity'] * (0.4 + 0.6 * v.intensity) * (score?.rest ? 0.55 : 1)
    const glow = rest.glow + s.sub * reactivity * 0.25 + (this.glowPulse * 0.55 + gape * 0.6) * flare + (score?.targetLevels.pit ?? 0) * 0.4
    pose.glow += (hollowkingClamp(glow, 0, 1.5) * (0.4 + 0.6 * v.intensity) - pose.glow) * follow(this.reducedFlash ? 6 : 24)
    pose.waves.fill(0)
    this.waves.forEach((wave, i) => {
      const travel = wave.age * 2.2
      pose.waves[i * 2] = wave.inward ? 1 - travel : travel
      pose.waves[i * 2 + 1] = wave.strength * v['sap-intensity'] * 0.8 * flare * (1 - wave.age / 0.5)
    })

    const decay = (value: number, rate: number) => value * Math.exp(-delta * rate * v.release)
    this.sapPulse = decay(this.sapPulse, 5)
    this.glowPulse = decay(this.glowPulse, 4.5)
    this.flick = decay(this.flick, 5)
  }
}
