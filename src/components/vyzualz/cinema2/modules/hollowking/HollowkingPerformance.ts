import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock, resolveCinema2EffectiveBpm } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController } from '../mainframe/Cinema2MainframePatternController'
import {
  HOLLOWKING_BURSTS, HOLLOWKING_BURST_SECONDS, HOLLOWKING_LADDER, HOLLOWKING_PALETTE, HOLLOWKING_PATTERN_CYCLE, HOLLOWKING_PATTERNS,
  HOLLOWKING_PHASE_PATTERNS, HOLLOWKING_PRESET_KEY, HOLLOWKING_ROOTS, hollowkingClamp, hollowkingEase, hollowkingHash,
  type HollowkingPalette, type HollowkingPattern, type HollowkingPhase,
} from './HollowkingDomain'
import { HOLLOWKING_MUSICAL_AUTHORING } from './HollowkingMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** Name: default, minimum, maximum. */
export const HOLLOWKING_NUMBERS = {
  intensity: [0.8, 0, 1], reactivity: [0.8, 0, 1], 'motion-scale': [1, 0, 1.5], 'kick-sensitivity': [1, 0, 2], 'snare-sensitivity': [1, 0, 2],
  'treble-sensitivity': [0.7, 0, 2], 'onset-threshold': [0.4, 0.15, 0.85], attack: [1, 0.5, 2], release: [1, 0.5, 2],
  'arm-reach': [1.6, 0.4, 2.7], 'jaw-open': [20, 0, 28], 'torso-lean': [8, 0, 12], 'eye-glow': [2.8, 0, 5], 'root-lift': [0.45, 0, 0.65],
  'lunge-distance': [2.4, 0, 3.5], 'crown-inertia': [0.16, 0.08, 0.3], 'root-speed': [0.4, 0, 0.75], 'environment-response': [0.75, 0, 1],
  fog: [0.3, 0, 1], moonlight: [0.65, 0, 1], embers: [0.5, 0, 1], 'camera-impact': [0.25, 0, 1],
} as const
export type HollowkingNumber = keyof typeof HOLLOWKING_NUMBERS

export interface HollowkingArmPose { x: number; y: number; z: number; curl: number }
/** How the creature is held this frame: everything the entity reads. */
export interface HollowkingPose {
  lean: number; twist: number; roll: number; breathe: number; advance: number; rise: number
  readonly arms: [HollowkingArmPose, HollowkingArmPose]
  jaw: number; eyes: number; veins: number
  crownSpread: number; crownPitch: number; crownLag: number; crownLagPitch: number
  readonly rootLift: Float32Array
  readonly rootAnchor: Float32Array
}
export interface HollowkingImpact { x: number; z: number; age: number; strength: number }
interface Strike { kind: 'slam' | 'swipe'; start: number; strength: number; hit: boolean }

type Point = readonly [number, number, number]
/** Wrist targets for the arm on the +x side; the other mirrors x. `reach` is the Arm Reach control in metres. */
const WRIST = {
  sleep: (): Point => [3.2, 2.0, 2.4],
  rest: (): Point => [3.95, 3.0, 3.1],
  raised: (): Point => [4.4, 7.1, 2.0],
  slam: (reach: number): Point => [2.75, 1.25, 2.5 + reach * 1.15],
  roar: (): Point => [5.3, 7.0, 1.1],
  lunge: (reach: number): Point => [2.9, 3.7, 3.2 + reach * 1.4],
  wide: (): Point => [4.7, 4.9, 2.6],
  across: (reach: number): Point => [-0.6, 3.1, 3.6 + reach * 0.7],
  uproot: (): Point => [4.7, 3.8, 2.3],
}
const DEG = Math.PI / 180
/** Rear pair first, then forward. */
const GAIT = [6, 7, 4, 5, 2, 3, 0, 1]

/** The frame-by-frame state of the creature and its clearing. Nothing here allocates per frame beyond bursts. */
export class HollowkingPerformance {
  pattern: HollowkingPattern = 'sentinel'
  phase: HollowkingPhase = 'intro'
  level = 0
  /** Motion clock: runs with the music (slowly in silence), holds on pause. */
  time = 0
  emberRise = 0
  attacks = 0
  lunges = 0
  roars = 0
  reducedFlash = false
  readonly pose: HollowkingPose = {
    lean: 0, twist: 0, roll: 0, breathe: 0, advance: 0, rise: 0, arms: [{ x: -3.95, y: 3, z: 3.1, curl: 0.2 }, { x: 3.95, y: 3, z: 3.1, curl: 0.2 }],
    jaw: 0.04, eyes: 1, veins: 0.15, crownSpread: 0, crownPitch: 0, crownLag: 0, crownLagPitch: 0,
    rootLift: new Float32Array(HOLLOWKING_ROOTS), rootAnchor: new Float32Array(HOLLOWKING_ROOTS),
  }
  impacts: HollowkingImpact[] = []
  readonly palette: HollowkingPalette = { ...HOLLOWKING_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly values = Object.fromEntries(Object.entries(HOLLOWKING_NUMBERS).map(([key, [value]]) => [key, value])) as Record<HollowkingNumber, number>
  musical: MusicalPerformance | null = null
  running = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<HollowkingPattern>(HOLLOWKING_PATTERN_CYCLE, 'sentinel')
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private held: HollowkingPhase | null = null
  private directed: HollowkingPattern = 'sentinel'
  private directedAt = 0
  private rotation = 0
  private recent: HollowkingPattern[] = []
  private previousPattern: HollowkingPattern | null = null
  private energyShort = 0
  private energyLong = 0
  private quiet = 0
  private dropBeat = -Infinity
  private phaseBeat = 0
  private last = { kick: 0, snare: 0, drop: 0, phrase: 0 }
  private strikes: [Strike | null, Strike | null] = [null, null]
  private nextArm = 0
  private lastAttack = [-Infinity, -Infinity]
  private lastHigh = -Infinity
  private beatAttacks = { beat: -1, count: 0 }
  private roar: { start: number; seconds: number; strength: number } | null = null
  private lunge: { start: number; seconds: number; strength: number; hit: boolean } | null = null
  private lastLunge = -Infinity
  private jawPulse = 0
  private eyePulse = 0
  private veinPulse = 0
  private flex = 0
  private twistKick = 0
  private lastBar = -1
  private lastRoarBeat = -1
  private creep = 0
  private gait = 0
  private crownFollow = 0
  private leanFollow = 0
  /** Ground gained by walking; a lunge rides on top of it. */
  private stride = 0
  private lungeOffset = 0
  private beatSec = 0.5
  /** The Trigger Ladder override: the highest level allowed. */
  private ladder = 'auto'

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, phase: this.phase, level: this.level, attacks: this.attacks, lunges: this.lunges, roars: this.roars,
      advance: this.pose.advance, rise: this.pose.rise, jaw: this.pose.jaw, eyes: this.pose.eyes, impacts: this.impacts.length,
      arms: this.pose.arms.map(a => [a.x, a.y, a.z].map(n => +n.toFixed(2))), musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.time = 0; this.emberRise = 0; this.attacks = 0; this.lunges = 0; this.roars = 0; this.level = 0; this.phase = 'intro'
    this.impacts = []; this.strikes = [null, null]; this.nextArm = 0; this.lastAttack = [-Infinity, -Infinity]; this.lastHigh = -Infinity
    this.beatAttacks = { beat: -1, count: 0 }; this.roar = null; this.lunge = null; this.lastLunge = -Infinity
    this.jawPulse = 0; this.eyePulse = 0; this.veinPulse = 0; this.flex = 0; this.twistKick = 0; this.lastBar = -1; this.lastRoarBeat = -1
    this.creep = 0; this.gait = 0; this.crownFollow = 0; this.leanFollow = 0; this.stride = 0; this.lungeOffset = 0
    this.energyShort = 0; this.energyLong = 0; this.quiet = 0; this.dropBeat = -Infinity; this.phaseBeat = 0
    this.held = null; this.directed = 'sentinel'; this.directedAt = 0; this.rotation = 0; this.recent = []; this.previousPattern = null
    this.last = { kick: 0, snare: 0, drop: 0, phrase: 0 }
    this.pose.rootLift.fill(0); this.pose.rootAnchor.fill(0); this.pose.advance = 0; this.pose.rise = 0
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

    for (const key of Object.keys(this.palette) as (keyof HollowkingPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : HOLLOWKING_PALETTE[key]
    }
    for (const [key, [fallback, min, max]] of Object.entries(HOLLOWKING_NUMBERS) as [HollowkingNumber, readonly [number, number, number]][]) {
      const value = parameters.get(key)
      this.values[key] = typeof value === 'number' && Number.isFinite(value) ? hollowkingClamp(value, min, max) : fallback
    }
    this.beatSec = 60 / ((bpmSync ? resolveCinema2EffectiveBpm(frame) : null) ?? 120)
    this.ladder = HOLLOWKING_LADDER.find(l => l.value === parameters.get('trigger-ladder'))?.value ?? 'auto'
    const safety = parameters.get('motion-safety')
    this.reducedFlash = parameters.get('reduced-flash') === true || safety === 'reduced' || safety === 'lockoff'
    if (active) for (const key of SIGNALS) { const v = parameters.get(key); this.signals[key] = typeof v === 'number' && Number.isFinite(v) ? hollowkingClamp(v) : 0 }
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = HOLLOWKING_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'sentinel'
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

    const { kick, snare, drop, phrase, energy } = this.signals
    const edge = (name: keyof typeof this.last, value: number) => { const fired = active && value - this.last[name] > 0.12; this.last[name] = value; return fired }
    const kickEdge = edge('kick', kick), snareEdge = edge('snare', snare), dropEdge = edge('drop', drop), phraseEdge = edge('phrase', phrase)

    if (active) this.direct(beat, delta, energy, dropEdge)

    const musical = resolveMusicalPerformance(frame, HOLLOWKING_MUSICAL_AUTHORING, HOLLOWKING_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited) { if (this.musical) this.manualChapter = this.musical.chapterId; if (auto) this.held = this.phase }
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? HOLLOWKING_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    if (this.held && this.held !== this.phase) this.held = null
    this.pattern = scored ?? (auto && !this.held ? this.directed : selected)

    if (!paused) {
      const seconds = this.running ? delta : 0
      this.time += seconds * (active ? 1 + 0.3 * energy * reactivity : 0.7)
      this.emberRise += seconds * (active ? 0.7 + 1.4 * energy * reactivity : 0.55)
      if (this.pattern !== this.previousPattern) this.enter(this.pattern, active)
      this.previousPattern = this.pattern
      if (active && reactivity > 0) this.react(beat, { kickEdge, snareEdge, dropEdge, phraseEdge })
      this.advanceImpacts(seconds)
      this.hold(beat, delta, active, reset, reactivity)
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
    let next: HollowkingPhase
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
      const allowed = HOLLOWKING_PHASE_PATTERNS[this.phase]
      const fresh = allowed.filter(p => !this.recent.includes(p))
      const pool = changed || !fresh.length ? allowed : fresh
      this.directed = changed ? pool[0]! : pool[this.rotation++ % pool.length]!
      this.recent = [...this.recent, this.directed].slice(-2)
      this.directedAt = beat
    }
  }

  /** What a pattern does the moment it takes over. */
  private enter(pattern: HollowkingPattern, active: boolean) {
    if (!active) return
    if (pattern === 'roar') this.startRoar(0.8)
    if (pattern === 'lunge') this.startLunge(0.9, true)
  }

  private startRoar(strength: number) {
    if (this.roar && this.time - this.roar.start < this.roar.seconds * 0.8) return
    this.roar = { start: this.time, seconds: this.beatSec * 3, strength }
    this.roars++
  }

  private startLunge(strength: number, force = false) {
    if (this.lunge || (!force && this.time - this.lastLunge < this.beatSec * 8)) return
    this.lunge = { start: this.time, seconds: this.beatSec * 5, strength, hit: false }
    this.lastLunge = this.time
    this.lunges++
  }

  private strike(kind: Strike['kind'], beat: number, strength: number) {
    const index = Math.floor(beat)
    if (this.beatAttacks.beat !== index) this.beatAttacks = { beat: index, count: 0 }
    const arm = this.nextArm
    const running = this.strikes[arm]
    if (this.beatAttacks.count >= 3 || this.time - this.lastAttack[arm]! < 0.12) return
    // A hit that lands mid-recovery blends a smaller swing instead of snapping back to the start.
    if (running && this.time - running.start < 0.22) return
    this.strikes[arm] = { kind, start: this.time, strength: running ? strength * 0.8 : strength, hit: false }
    this.lastAttack[arm] = this.time
    this.beatAttacks.count++
    this.attacks++
    this.twistKick = (arm ? -1 : 1) * strength
    this.nextArm = 1 - arm
  }

  private react(beat: number, events: { kickEdge: boolean; snareEdge: boolean; dropEdge: boolean; phraseEdge: boolean }) {
    const v = this.values, s = this.signals
    // The signals already arrive scaled by Music Reactivity, through the preset's rules.
    const cap = v['onset-threshold']
    const top = this.ladder === 'auto' ? 5 : Number(this.ladder)
    const levelOf = (strength: number) => Math.min(top, strength < 0.32 ? 1 : strength < 0.5 ? 2 : strength < 0.7 ? 3 : 4)
    const kickStrength = events.kickEdge ? hollowkingClamp((0.32 + 0.3 * s.energy + 0.26 * s.bass) * v['kick-sensitivity']) : 0
    const snareStrength = events.snareEdge ? hollowkingClamp((0.3 + 0.3 * s.energy + 0.22 * s.mid) * v['snare-sensitivity']) : 0
    const attacking = this.pattern !== 'sentinel' && this.pattern !== 'replant'

    if (kickStrength > 0) {
      this.veinPulse = Math.max(this.veinPulse, Math.min(1, kickStrength))
      if (kickStrength >= cap) {
        const level = attacking ? levelOf(kickStrength) : 1
        this.level = level
        this.eyePulse = Math.max(this.eyePulse, 0.45 * kickStrength)
        if (level === 2) this.flex = Math.max(this.flex, kickStrength)
        if (level >= 3) this.strike(this.pattern === 'frenzy' ? 'swipe' : 'slam', beat, Math.min(1, kickStrength * (level >= 4 ? 1.15 : 1)))
        if (level >= 4 && this.time - this.lastHigh > 0.18) {
          this.lastHigh = this.time
          if (this.pattern === 'roar') this.startRoar(kickStrength)
        }
      }
    }
    if (snareStrength >= cap) {
      const level = attacking ? levelOf(snareStrength) : 1
      this.level = level
      this.eyePulse = Math.max(this.eyePulse, 0.7 * snareStrength)
      if (level >= 2) { this.jawPulse = Math.max(this.jawPulse, snareStrength); this.flex = Math.max(this.flex, snareStrength) }
      if (level >= 3 && this.pattern === 'frenzy') this.strike('swipe', beat, snareStrength)
      if (level >= 4 && this.pattern === 'roar') this.startRoar(snareStrength)
    }
    // Structure only: a drop or a phrase, never loudness alone, unlocks the fifth level.
    if (events.dropEdge && top >= 4) {
      if (top >= 5 && attacking) { this.level = 5; this.startLunge(1) }
      this.startRoar(1)
    } else if (events.phraseEdge && top >= 5 && s.energy > 0.7 && (this.pattern === 'claw' || this.pattern === 'frenzy')) this.startLunge(0.8)
    const bar = Math.floor(beat / 4)
    // The first bar seen is where it starts, not a bar line that was crossed.
    if (this.lastBar < 0) this.lastBar = bar
    if (bar !== this.lastBar) {
      if (this.pattern === 'roar' && bar % 2 === 0 && this.lastRoarBeat !== bar) { this.lastRoarBeat = bar; this.startRoar(0.9) }
      if (this.pattern === 'lunge' && bar % 2 === 0) this.startLunge(0.9)
      if (this.pattern === 'uproot') this.creep = Math.min(1.3, this.creep + 0.45)
      // Bark sifting down off the crown.
      if (this.pattern === 'replant') this.impact((hollowkingHash(bar, 501) - 0.5) * 6, hollowkingHash(bar, 502) * 2, 0.25)
      this.lastBar = bar
    }
  }

  private impact(x: number, z: number, strength: number) {
    this.impacts = [{ x, z, age: 0, strength }, ...this.impacts].slice(0, HOLLOWKING_BURSTS)
  }

  private advanceImpacts(seconds: number) {
    for (const impact of this.impacts) impact.age += seconds
    this.impacts = this.impacts.filter(impact => impact.age < HOLLOWKING_BURST_SECONDS)
  }

  /** Turns the pattern and whatever is mid-swing into this frame's pose. */
  private hold(beat: number, delta: number, active: boolean, reset: boolean, reactivity: number) {
    const v = this.values, s = this.signals, pose = this.pose
    const motion = v['motion-scale'] * (this.reducedFlash ? 0.6 : 1)
    const reach = v['arm-reach'], lean = v['torso-lean'] * DEG, jawMax = v['jaw-open'] * DEG, glow = v['eye-glow'] * (0.35 + 0.65 * v.intensity)
    const clockBeat = active ? beat : this.time * 1.2
    const follow = (rate: number) => reset ? 1 : 1 - Math.exp(-delta * rate)

    let base: Point = WRIST.rest(), leanTo = 0, riseTo = 0, jawTo = 0.04, eyeTo = 0.5, spreadTo = 0, pitchTo = 0, curlTo = 0.2
    switch (this.pattern) {
      case 'sentinel': base = WRIST.sleep(); leanTo = lean * 0.35; eyeTo = 0.22; riseTo = -0.12; curlTo = 0.45; pitchTo = -0.04; break
      case 'claw': leanTo = lean * 0.15; break
      case 'roar': base = WRIST.wide(); leanTo = -lean * 0.25; eyeTo = 0.6; break
      case 'frenzy': base = WRIST.wide(); leanTo = lean * 0.4; jawTo = jawMax * 0.35; eyeTo = 0.75; curlTo = 0.05; break
      case 'uproot': base = WRIST.uproot(); riseTo = 0.6 * motion; eyeTo = 0.65; break
      case 'lunge': leanTo = lean * 0.3; jawTo = jawMax * 0.25; eyeTo = 0.75; break
      case 'replant': base = WRIST.sleep(); leanTo = lean * 0.2; eyeTo = 0.28; curlTo = 0.4; break
    }
    if (!active) eyeTo = Math.max(eyeTo, 0.45)

    // Roar: the torso draws back, the crown opens, the jaws gape.
    let roarWeight = 0
    if (this.roar) {
      const p = (this.time - this.roar.start) / this.roar.seconds
      if (p >= 1) this.roar = null
      else roarWeight = hollowkingEase(p / 0.14) * (1 - hollowkingEase((p - 0.6) / 0.4)) * this.roar.strength
    }
    // Lunge: draw back, drive forward with both arms, hold, recoil.
    let lungeWeight = 0, windup = 0
    if (this.lunge) {
      const p = (this.time - this.lunge.start) / this.lunge.seconds
      if (p >= 1) this.lunge = null
      else {
        windup = hollowkingEase(p / 0.14) * (1 - hollowkingEase((p - 0.14) / 0.1))
        lungeWeight = hollowkingEase((p - 0.14) / 0.14) * (1 - hollowkingEase((p - 0.55) / 0.45)) * this.lunge.strength
        if (p >= 0.28 && !this.lunge.hit) {
          this.lunge.hit = true
          const z = 4.4 + v['lunge-distance'] * this.lunge.strength * motion
          this.impact(-2.8, z, this.lunge.strength); this.impact(2.8, z, this.lunge.strength)
        }
      }
    }

    const attack = v.attack, release = v.release
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, arm = pose.arms[i]!
      const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
      let target = base, curl = curlTo, snap = 9
      target = mix(target, WRIST.roar(), roarWeight)
      curl -= roarWeight * 0.3
      target = mix(target, WRIST.raised(), windup * 0.8)
      target = mix(target, WRIST.lunge(reach), lungeWeight)
      const strike = this.strikes[i]
      if (strike) {
        // 80 ms lift, 70 ms drive, a short hold, then the recoil.
        const raw = this.time - strike.start, age = Math.min(raw, 0.23 / attack) * attack + Math.max(0, raw - 0.23 / attack) / release
        const windupTo = strike.kind === 'slam' ? mix(base, WRIST.raised(), strike.strength) : mix(base, [WRIST.wide()[0], 4.6 + i * 0.6, WRIST.wide()[2]], 1)
        const blowTo = strike.kind === 'slam' ? mix(base, WRIST.slam(reach), 0.55 + 0.45 * strike.strength) : mix(base, WRIST.across(reach), 0.6 + 0.4 * strike.strength)
        if (age < 0.08) target = mix(target, windupTo, hollowkingEase(age / 0.08))
        else if (age < 0.15) target = mix(windupTo, blowTo, ((age - 0.08) / 0.07) ** 2)
        else if (age < 0.23) target = blowTo
        else if (age < 0.55) target = mix(blowTo, target, hollowkingEase((age - 0.23) / 0.32))
        else this.strikes[i] = null
        if (age >= 0.15 && !strike.hit) {
          strike.hit = true
          if (strike.kind === 'slam') this.impact(side * WRIST.slam(reach)[0], WRIST.slam(reach)[2] + 1.2 + this.stride, strike.strength)
        }
        curl = strike.kind === 'slam' ? -0.15 : 0.1
        snap = 40
      }
      const k = follow(snap), idle = Math.sin(this.time * 0.9 + i * 2.6) * 0.09 * motion
      arm.x += (side * target[0] - arm.x) * k
      arm.y += (target[1] + idle - arm.y) * k
      arm.z += (target[2] - arm.z) * k
      arm.curl += (curl + this.flex * 0.6 - arm.curl) * follow(14)
    }

    const bend = leanTo + (this.strikes[0] || this.strikes[1] ? lean * 0.55 : 0) - roarWeight * lean * 1.1 - windup * lean * 0.7 + lungeWeight * lean * 1.4
    this.leanFollow += (bend * motion - this.leanFollow) * follow(11)
    pose.lean = this.leanFollow + Math.sin(this.time * 0.7) * 0.012 * motion
    // Mid-bass wrings the trunk, alternating with the arm that leads.
    const wring = Math.sin(clockBeat * Math.PI / 2) * 6 * DEG * s.mid * reactivity
    pose.twist += ((wring + this.twistKick * 9 * DEG) * motion - pose.twist) * follow(11)
    pose.roll = (Math.sin(clockBeat * Math.PI / 4) * 2.6 * DEG * (0.3 + s.bass * reactivity) + this.twistKick * 2.5 * DEG) * motion
    pose.breathe = Math.sin(this.time * 1.5) * motion + s.sub * reactivity * 1.6

    const advanceTo = this.pattern === 'uproot' ? this.creep : 0
    if (this.pattern !== 'uproot') this.creep = 0
    const structural = follow(3)
    this.stride += (advanceTo - this.stride) * structural
    pose.rise += (riseTo - pose.rise) * structural
    // The lunge rides on top, so its timing stays crisp.
    this.lungeOffset = lungeWeight * v['lunge-distance'] * motion - windup * 0.35 * motion

    pose.jaw += (hollowkingClamp(jawTo + this.jawPulse * jawMax * 0.75 + roarWeight * jawMax * 1.25 + lungeWeight * jawMax * 0.9, 0, 30 * DEG) - pose.jaw) * follow(20)
    const flare = this.reducedFlash ? 0.4 : 1
    pose.eyes += (hollowkingClamp(glow * (eyeTo + (this.eyePulse * 0.7 + roarWeight * 0.6) * flare + lungeWeight * 0.3), 0, 5) - pose.eyes) * follow(this.reducedFlash ? 6 : 24)
    const treble = hollowkingClamp(s.high * v['treble-sensitivity']) * reactivity
    pose.veins = hollowkingClamp(0.12 + 0.22 * s.sub * reactivity + 0.3 * treble + this.veinPulse * 0.55 * flare + roarWeight * 0.45)

    const spread = spreadTo + roarWeight * 0.2 + lungeWeight * 0.1 + this.jawPulse * 0.015
    pose.crownSpread = spread * motion + Math.sin(this.time * 0.8) * 0.014 * motion
    pose.crownPitch = (pitchTo + roarWeight * 0.09 - lungeWeight * 0.07) * motion
    // The tines trail what the crown does by the inertia time.
    const lag = 1 - Math.exp(-delta / v['crown-inertia'])
    this.crownFollow += (pose.crownSpread + pose.roll + pose.twist * 0.4 - this.crownFollow) * (reset ? 1 : lag)
    pose.crownLag = pose.crownSpread + pose.roll + pose.twist * 0.4 - this.crownFollow
    pose.crownLagPitch = pose.lean - this.leanFollow * (1 - lag)

    this.walk(delta, active)
    pose.advance = this.stride + this.lungeOffset

    const decay = (value: number, rate: number) => value * Math.exp(-delta * rate * release)
    this.jawPulse = decay(this.jawPulse, 7)
    this.eyePulse = decay(this.eyePulse, 5)
    this.veinPulse = decay(this.veinPulse, 3.5)
    this.flex = decay(this.flex, 7)
    this.twistKick = decay(this.twistKick, 4.5)
    this.applyScore()
  }

  /** Root feet lift in turn (rear pair first) and are set down where the body now stands. */
  private walk(delta: number, active: boolean) {
    const pose = this.pose, height = this.values['root-lift'] * this.values['motion-scale']
    const home = this.pattern === 'uproot' ? Math.max(0, this.stride) : 0
    const walking = this.pattern === 'uproot' || pose.rootAnchor.some(a => Math.abs(a - home) > 0.05)
    if (walking) this.gait = active ? this.gait + delta * 2 * Math.max(0.1, this.values['root-speed']) : this.gait + delta * 0.5
    for (let order = 0; order < HOLLOWKING_ROOTS; order++) {
      const i = GAIT[order]!
      const phase = ((this.gait - order / HOLLOWKING_ROOTS) % 1 + 1) % 1
      const lifted = walking && this.values['root-speed'] > 0 && phase < 0.34 && this.gait > order / HOLLOWKING_ROOTS
      pose.rootLift[i] = lifted ? Math.sin(Math.PI * phase / 0.34) * height : pose.rootLift[i]! * Math.exp(-delta * 12)
      // Only a lifted foot moves; a planted one stays exactly where it was set.
      if (lifted) pose.rootAnchor[i] = pose.rootAnchor[i]! + (home - pose.rootAnchor[i]!) * (1 - Math.exp(-delta * 10))
    }
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => score.targetLevels[id] ?? 0
    const floor = score.rest ? 0.55 : 1
    this.pose.eyes = hollowkingClamp(this.pose.eyes * floor + level('eyes') * this.values['eye-glow'] * 0.3, 0, 5)
    this.pose.veins = hollowkingClamp(this.pose.veins * floor + level('veins') * 0.45)
    this.pose.crownSpread += level('crown') * 0.05 * this.values['motion-scale']
  }
}
