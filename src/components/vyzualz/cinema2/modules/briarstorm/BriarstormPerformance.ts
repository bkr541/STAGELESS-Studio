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
  BRIARSTORM_ALTERNATION, BRIARSTORM_BURSTS, BRIARSTORM_GROUPS, BRIARSTORM_LADDER, BRIARSTORM_LANES, BRIARSTORM_PALETTE, BRIARSTORM_PATTERN_CYCLE,
  BRIARSTORM_PATTERNS, BRIARSTORM_PHASE_PATTERNS, BRIARSTORM_PRESET_KEY, BRIARSTORM_QUANTIZE, BRIARSTORM_SPLINTERS, BRIARSTORM_WAVES,
  type BriarstormPalette, type BriarstormPattern, type BriarstormPhase,
} from './BriarstormDomain'
import { BRIARSTORM_GROUP_TARGETS, BRIARSTORM_LANE_TARGETS, BRIARSTORM_MUSICAL_AUTHORING } from './BriarstormMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** Name: default, minimum, maximum. */
export const BRIARSTORM_NUMBERS = {
  intensity: [0.65, 0, 1], reactivity: [0.8, 0, 1], 'motion-scale': [1, 0, 1.5], 'kick-sensitivity': [1, 0, 2], 'snare-sensitivity': [1, 0, 2],
  'treble-sensitivity': [0.7, 0, 2], 'onset-threshold': [0.4, 0.15, 0.85], attack: [1, 0.5, 2], release: [1, 0.5, 2],
  'attack-reach': [1, 0.6, 1.25], 'vine-flex': [1, 0.5, 1.5], 'strike-speed': [7, 2, 12], 'thorn-tilt': [16, 0, 28], 'sap-intensity': [2.4, 0, 5],
  'splinter-count': [28, 0, 64], 'closure-depth': [0.65, 0, 1],
  'environment-response': [0.75, 0, 1], fog: [0.3, 0, 1], backlight: [0.65, 0, 1], motes: [0.55, 0, 1], 'camera-impact': [0.25, 0, 1],
} as const
export type BriarstormNumber = keyof typeof BRIARSTORM_NUMBERS

/** A spray of bark splinters thrown along a vine's line. */
export interface BriarstormSplinters { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; count: number; seed: number }

/** How the tangle is held this frame. */
export interface BriarstormPose {
  time: number
  sporeTime: number
  sporeAmount: number
  /** Per group: 1 is a full slash, a little below 0 is the wind-up. */
  readonly strike: Float32Array
  /** Per group: reaching in toward the lens. */
  readonly close: Float32Array
  /** Per group: pulled upward. */
  readonly lift: Float32Array
  /** Extra sap light on a group that has just struck. */
  readonly flare: Float32Array
  /** 0 spread out, 1 drawn back to its own side. */
  curl: number
  /** How bowed the vines are. */
  flex: number
  /** Radians. */
  twist: number
  reach: number
  /** Radians the hooks rake forward. */
  thornTilt: number
  sap: number
  /** Sap fronts: position along the vine and strength, in pairs. */
  readonly waves: Float32Array
  readonly thorns: Float32Array
  glow: number
  splinters: BriarstormSplinters[]
}
interface Snap { start: number; strength: number }
interface Wave { age: number; strength: number }
/** The forest closing: rear groups first, front last, then back out in reverse. */
interface Closure { start: number; seconds: number; struck: boolean }

const DEG = Math.PI / 180
/** Metres along a vine from anchor to tip, roughly: what the sap speed is measured against. */
const VINE_LENGTH = 15
/** Where a group's splinters leave from and which way they fly: along the slash. */
const THROW: readonly (readonly [number, number, number, number, number, number])[] = [
  [2.5, 5, 4.5, 0.8, 0.1, 0.5], [-1.5, 2.6, 5.4, -0.8, 0.1, 0.5], [2, 5.2, 1.4, 0.7, 0.3, 0.3], [-2, 5.4, 1.2, -0.7, 0.3, 0.3], [2.5, 6.8, -2, 0.6, 0.4, 0.2], [-2.5, 6.6, -2.4, -0.6, 0.4, 0.2],
]
const REST: Readonly<Record<BriarstormPattern, { curl: number; lift: number; sap: number; glow: number }>> = {
  dormant: { curl: 0.82, lift: 0, sap: 0.2, glow: 0.18 },
  cross: { curl: 0.14, lift: 0, sap: 0.55, glow: 0.5 },
  volley: { curl: 0.24, lift: 0.1, sap: 0.6, glow: 0.55 },
  lash: { curl: 0.02, lift: 0, sap: 0.68, glow: 0.65 },
  uprising: { curl: 0.3, lift: 0.3, sap: 0.55, glow: 0.55 },
  closure: { curl: 0, lift: 0, sap: 0.82, glow: 0.85 },
  drift: { curl: 0.62, lift: 0, sap: 0.26, glow: 0.24 },
}

/** The frame-by-frame state of the vines and their clearing. */
export class BriarstormPerformance {
  pattern: BriarstormPattern = 'dormant'
  phase: BriarstormPhase = 'intro'
  level = 0
  /** Motion clock: runs with the music (slowly in silence), holds on pause. */
  time = 0
  strikes = 0
  volleys = 0
  closures = 0
  reducedFlash = false
  readonly pose: BriarstormPose = {
    time: 0, sporeTime: 0, sporeAmount: 0.55, strike: new Float32Array(BRIARSTORM_GROUPS), close: new Float32Array(BRIARSTORM_GROUPS),
    lift: new Float32Array(BRIARSTORM_GROUPS), flare: new Float32Array(BRIARSTORM_GROUPS), curl: 0.5, flex: 1, twist: 0, reach: 1, thornTilt: 16 * DEG,
    sap: 0.5, waves: new Float32Array(BRIARSTORM_WAVES * 2), thorns: new Float32Array(BRIARSTORM_LANES), glow: 0.4, splinters: [],
  }
  sparks: BlackbloomBurst[] = []
  readonly palette: BriarstormPalette = { ...BRIARSTORM_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly values = Object.fromEntries(Object.entries(BRIARSTORM_NUMBERS).map(([key, [value]]) => [key, value])) as Record<BriarstormNumber, number>
  musical: MusicalPerformance | null = null
  running = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<BriarstormPattern>(BRIARSTORM_PATTERN_CYCLE, 'dormant')
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private held: BriarstormPhase | null = null
  private directed: BriarstormPattern = 'dormant'
  private directedAt = 0
  private rotation = 0
  private recent: BriarstormPattern[] = []
  private previousPattern: BriarstormPattern | null = null
  private energyShort = 0
  private energyLong = 0
  private quiet = 0
  private dropBeat = -Infinity
  private phaseBeat = 0
  private last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0, downbeat: 0 }
  private snaps: (Snap | null)[] = Array.from({ length: BRIARSTORM_GROUPS }, () => null)
  private lastHit = new Array<number>(BRIARSTORM_GROUPS).fill(-Infinity)
  private beatStrikes = { beat: -1, count: 0 }
  private laneRaised = new Array<number>(BRIARSTORM_LANES).fill(-Infinity)
  private nextLane = 0
  private turn = 0
  private tick = -1
  private lashStep = 0
  private beatIndex = -1
  private lastHeavy = -Infinity
  private closure: Closure | null = null
  private lastClosure = -Infinity
  private waves: Wave[] = []
  private tilt = 0
  private sapPulse = 0
  private glowPulse = 0
  private thrown = 0
  private beatSec = 0.5
  private wait = 0
  private ladder = 'auto'
  private quantize = 'auto'
  private alternation = 'sequence'

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, phase: this.phase, level: this.level, strikes: this.strikes, volleys: this.volleys, closures: this.closures,
      strike: Array.from(this.pose.strike, n => +n.toFixed(3)), close: Array.from(this.pose.close, n => +n.toFixed(3)), thorns: Array.from(this.pose.thorns, n => +n.toFixed(2)),
      curl: +this.pose.curl.toFixed(3), splinters: this.pose.splinters.length, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.time = 0; this.level = 0; this.phase = 'intro'; this.strikes = 0; this.volleys = 0; this.closures = 0
    this.snaps.fill(null); this.lastHit.fill(-Infinity); this.beatStrikes = { beat: -1, count: 0 }
    this.laneRaised.fill(-Infinity); this.nextLane = 0; this.turn = 0; this.tick = -1; this.lashStep = 0
    this.beatIndex = -1; this.lastHeavy = -Infinity; this.closure = null; this.lastClosure = -Infinity; this.waves = []; this.sparks = []; this.pose.splinters = []
    this.tilt = 0; this.sapPulse = 0; this.glowPulse = 0; this.thrown = 0; this.wait = 0
    this.energyShort = 0; this.energyLong = 0; this.quiet = 0; this.dropBeat = -Infinity; this.phaseBeat = 0
    this.held = null; this.directed = 'dormant'; this.directedAt = 0; this.rotation = 0; this.recent = []; this.previousPattern = null
    this.last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0, downbeat: 0 }
    this.pose.strike.fill(0); this.pose.close.fill(0); this.pose.thorns.fill(0); this.pose.waves.fill(0); this.pose.flare.fill(0)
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

    for (const key of Object.keys(this.palette) as (keyof BriarstormPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : BRIARSTORM_PALETTE[key]
    }
    for (const [key, [fallback, min, max]] of Object.entries(BRIARSTORM_NUMBERS) as [BriarstormNumber, readonly [number, number, number]][]) {
      const value = parameters.get(key)
      this.values[key] = typeof value === 'number' && Number.isFinite(value) ? hollowkingClamp(value, min, max) : fallback
    }
    this.beatSec = 60 / ((bpmSync ? resolveCinema2EffectiveBpm(frame) : null) ?? 120)
    this.ladder = BRIARSTORM_LADDER.find(l => l.value === parameters.get('trigger-ladder'))?.value ?? 'auto'
    this.quantize = BRIARSTORM_QUANTIZE.find(q => q.value === parameters.get('quantize'))?.value ?? 'auto'
    this.alternation = BRIARSTORM_ALTERNATION.find(a => a.value === parameters.get('alternation'))?.value ?? 'sequence'
    const safety = parameters.get('motion-safety')
    this.reducedFlash = parameters.get('reduced-flash') === true || safety === 'reduced' || safety === 'lockoff'
    if (active) for (const key of SIGNALS) { const v = parameters.get(key); this.signals[key] = typeof v === 'number' && Number.isFinite(v) ? hollowkingClamp(v) : 0 }
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = BRIARSTORM_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'dormant'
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

    const musical = resolveMusicalPerformance(frame, BRIARSTORM_MUSICAL_AUTHORING, BRIARSTORM_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited) { if (this.musical) this.manualChapter = this.musical.chapterId; if (auto) this.held = this.phase }
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? BRIARSTORM_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    if (this.held && this.held !== this.phase) this.held = null
    this.pattern = scored ?? (auto && !this.held ? this.directed : selected)

    if (!paused) {
      const seconds = this.running ? delta : 0
      this.time += seconds * (active ? 1 + 0.3 * energy * reactivity : 0.7)
      // Spores hang longer in the aftershock.
      this.pose.sporeTime += seconds * (this.pattern === 'drift' ? 0.6 : 1 + 0.8 * energy * reactivity)
      if (this.pattern !== this.previousPattern && active && this.pattern === 'closure') this.close(true)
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
    let next: BriarstormPhase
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
      const allowed = BRIARSTORM_PHASE_PATTERNS[this.phase]
      const fresh = allowed.filter(p => !this.recent.includes(p))
      const pool = changed || !fresh.length ? allowed : fresh
      this.directed = changed ? pool[0]! : pool[this.rotation++ % pool.length]!
      this.recent = [...this.recent, this.directed].slice(-2)
      this.directedAt = beat
    }
  }

  /** The forest closes over. One at a time, four bars apart unless forced. */
  private close(force = false) {
    if (this.closure) return
    if (!force && this.time - this.lastClosure < this.beatSec * 16) return
    this.closure = { start: this.time, seconds: this.beatSec * 16, struck: false }
    this.lastClosure = this.time
    this.closures++
  }

  private splinter(group: number, strength: number) {
    const count = Math.min(BRIARSTORM_SPLINTERS, Math.round(this.values['splinter-count'] / BRIARSTORM_BURSTS * (0.55 + strength) * (this.reducedFlash ? 0.6 : 1)))
    if (count < 1) return
    const [x, y, z, dx, dy, dz] = THROW[group]!
    this.pose.splinters = [{ x, y, z, dx, dy, dz, age: 0, count, seed: ++this.thrown }, ...this.pose.splinters].slice(0, BRIARSTORM_BURSTS)
  }

  private spark(strength: number) {
    const count = Math.round(16 * strength * this.values['environment-response'] * (this.reducedFlash ? 0.5 : 1))
    if (count < 1) return
    this.sparks = [{ source: ++this.thrown % BRIARSTORM_GROUPS, age: 0, strength, count, seed: this.thrown }, ...this.sparks].slice(0, 4)
  }

  private wave(strength: number) {
    this.waves = [{ age: 0, strength }, ...this.waves].slice(0, BRIARSTORM_WAVES)
  }

  private raise(lane: number) {
    this.laneRaised[lane % BRIARSTORM_LANES] = this.time + this.wait
    this.volleys++
  }

  /** A wind-up, the slash, a short hold, and the recoil. Strike Speed sets how long the slash takes: 80 ms at 7 m/s. */
  private envelope(snap: Snap, group: number) {
    const age = this.time - snap.start
    const attack = hollowkingClamp(0.56 / this.values['strike-speed'], 0.045, 0.2) / this.values.attack
    // The rear vines are heavier and come back slower.
    const release = (0.17 + Math.floor(group / 2) * 0.045) / this.values.release
    if (age <= 0) return 0
    if (age < attack) {
      const p = age / attack
      return p < 0.3 ? -0.14 * Math.sin(p / 0.3 * Math.PI / 2) : -0.14 + 1.14 * hollowkingEase((p - 0.3) / 0.7)
    }
    return 1 - hollowkingEase((age - attack - 0.045) / release)
  }

  private toGrid(beat: number) {
    const mode = this.quantize === 'auto' ? (this.signals.energy > 0.8 ? 'sixteenth' : 'eighth') : this.quantize
    if (mode === 'off') return 0
    const step = mode === 'beat' ? 1 : mode === 'eighth' ? 0.5 : 0.25
    const delay = (Math.ceil(beat / step - 1e-6) * step - beat) * this.beatSec
    return delay <= 0.045 ? Math.max(0, delay) : 0
  }

  /** Groups slash together. A beat allows three attacks; a group cannot be struck again within 85 ms. */
  private slash(groups: readonly number[], beat: number, strength: number) {
    const index = Math.floor(beat)
    if (this.beatStrikes.beat !== index) this.beatStrikes = { beat: index, count: 0 }
    if (this.beatStrikes.count >= 3) return
    let landed = false
    for (const g of groups) {
      if (this.time - this.lastHit[g]! < 0.085) continue
      const running = this.snaps[g], now = running ? Math.max(0, this.envelope(running, g)) : 0
      // A hit mid-recoil carries on from where the vine is rather than snapping back first.
      this.snaps[g] = { start: this.time + this.wait - now * 0.06, strength: running ? Math.max(strength, running.strength * now) : strength }
      this.lastHit[g] = this.time
      landed = true
    }
    if (!landed) return
    this.beatStrikes.count++
    this.strikes++
  }

  /** How many groups the music's energy makes eligible: two when quiet, all six at full. */
  private eligible() {
    return 2 + Math.round(4 * Math.max(this.signals.energy, this.signals.build))
  }

  /** The groups that answer the next hit, in the chosen Group Alternation. */
  private next(): number[] {
    const count = this.eligible(), turn = this.turn++
    if (this.alternation === 'opposing') { const pair = (turn % Math.max(1, Math.floor(count / 2))) * 2; return [pair, pair + 1] }
    if (this.alternation === 'sides') { const pair = Math.floor(turn / 2) % Math.max(1, Math.floor(count / 2)) * 2; return [pair + turn % 2] }
    return [turn % count]
  }

  private react(beat: number, events: { kick: boolean; snare: boolean; drop: boolean; phrase: boolean; high: boolean; downbeat: boolean }) {
    const v = this.values, s = this.signals, pattern = this.pattern
    // The signals already arrive scaled by Music Reactivity, through the preset's rules.
    const cap = v['onset-threshold']
    const top = this.ladder === 'auto' ? 5 : Number(this.ladder)
    const levelOf = (strength: number) => Math.min(top, strength < 0.32 ? 1 : strength < 0.5 ? 2 : strength < 0.7 ? 3 : 4)
    let kickStrength = events.kick ? hollowkingClamp((0.32 + 0.3 * s.energy + 0.26 * s.bass) * v['kick-sensitivity']) : 0
    let snareStrength = events.snare ? hollowkingClamp((0.3 + 0.3 * s.energy + 0.22 * s.mid) * v['snare-sensitivity']) : 0
    const still = pattern === 'dormant' || pattern === 'drift'
    this.wait = this.toGrid(beat)

    if (events.high) { const t = hollowkingClamp(s.high * v['treble-sensitivity']); this.wave(t); if (!still && t > 0.45) this.spark(t * 0.6) }
    // A kick and a snare together: the stronger moves the vines, the other only the hooks.
    if (kickStrength >= cap && snareStrength >= cap) {
      if (kickStrength >= snareStrength) { this.tilt = Math.max(this.tilt, snareStrength); snareStrength = 0 }
      else { this.glowPulse = Math.max(this.glowPulse, kickStrength); kickStrength = 0 }
    }
    if (kickStrength > 0) {
      this.sapPulse = Math.max(this.sapPulse, kickStrength)
      this.wave(kickStrength)
      if (kickStrength >= cap) {
        const level = still ? 1 : levelOf(kickStrength)
        this.level = level
        this.glowPulse = Math.max(this.glowPulse, kickStrength * 0.8)
        const amplitude = 0.35 + 0.65 * kickStrength
        if (level === 2) this.slash(this.next(), beat, amplitude * 0.6)
        else if (level >= 3) {
          // Cross Slash trades the two front vines; Thorn Volley flexes the rear pair; Uprising lifts the floor.
          if (pattern === 'cross') this.slash([this.turn++ % 2, ...(level >= 4 ? [2 + this.turn % 4] : [])], beat, amplitude)
          else if (pattern === 'volley') this.slash([4, 5], beat, amplitude * 0.6)
          else if (pattern === 'uprising') { this.raise(this.nextLane++); this.slash([0, 1], beat, amplitude * 0.35) }
          else if (pattern !== 'closure') this.slash(this.next(), beat, amplitude)
        }
        if (level >= 4 && this.time - this.lastHeavy > 0.18) {
          this.lastHeavy = this.time
          if (pattern !== 'closure') this.slash(this.next(), beat, amplitude * 0.75)
          this.splinter(this.thrown % 2, kickStrength)
          this.spark(kickStrength)
        }
      }
    }
    if (snareStrength >= cap) {
      const level = still ? 1 : levelOf(snareStrength)
      this.level = level
      this.glowPulse = Math.max(this.glowPulse, snareStrength * 0.6)
      if (level >= 2) this.tilt = Math.max(this.tilt, snareStrength)
      if (level >= 3) {
        const side = this.thrown % 2
        this.splinter(pattern === 'volley' ? 2 + side : side, snareStrength)
        if (pattern === 'volley') { this.slash([2 + side], beat, 0.35 + 0.65 * snareStrength); this.raise(this.nextLane++) }
        this.spark(snareStrength * 0.5)
      }
    }
    if (events.downbeat && pattern === 'uprising' && top >= 3) { this.raise(this.nextLane++); this.raise(this.nextLane++) }

    // Triple Lash runs on eighth notes, and sixteenths at full energy: left front, right middle, left rear.
    const tick = Math.floor(beat * (s.energy > 0.82 ? 4 : 2))
    if (pattern === 'lash' && top >= 3 && tick !== this.tick && this.tick >= 0 && s.energy > 0.3 && tick % 8 !== 6) this.slash([[0, 3, 4][this.lashStep++ % 3]!], beat, 0.55 + 0.35 * s.energy)
    this.tick = tick

    // Structure only: a drop or a phrase, never loudness alone, unlocks the fifth level.
    if (top >= 5 && !still && (events.drop || (events.phrase && s.energy > 0.7))) {
      this.level = 5
      if (pattern === 'uprising') for (let lane = 0; lane < BRIARSTORM_LANES; lane++) this.raise(lane)
      else this.close(events.drop)
    }

    const whole = Math.floor(beat)
    if (whole !== this.beatIndex && this.beatIndex >= 0) {
      if (pattern === 'uprising' && s.energy > 0.3) this.raise(this.nextLane++)
      if (pattern === 'closure' && whole % 16 === 0) this.close(true)
    }
    this.beatIndex = whole
  }

  private advance(seconds: number) {
    for (const burst of this.sparks) burst.age += seconds
    this.sparks = this.sparks.filter(burst => burst.age < 1.6)
    for (const burst of this.pose.splinters) burst.age += seconds
    this.pose.splinters = this.pose.splinters.filter(burst => burst.age < 1.2)
    for (const wave of this.waves) wave.age += seconds
    // 6 to 14 metres a second.
    this.waves = this.waves.filter(wave => wave.age * 10 / VINE_LENGTH < 1.15)
  }

  /** Turns the pattern and whatever is mid-slash into this frame's pose. */
  private hold(beat: number, delta: number, active: boolean, reset: boolean, reactivity: number) {
    const v = this.values, s = this.signals, pose = this.pose
    const motion = v['motion-scale'] * (this.reducedFlash ? 0.65 : 1)
    const clockBeat = active ? beat : this.time * 1.2
    const follow = (rate: number) => reset ? 1 : 1 - Math.exp(-delta * rate)
    const rest = REST[this.pattern]
    const score = this.musical

    // The closure: rear, then middle, then front reach in; they leave in reverse order.
    let span = -1
    if (this.closure) {
      span = (this.time - this.closure.start) / this.closure.seconds
      if (span >= 1) { this.closure = null; span = -1 }
      else if (!this.closure.struck && span >= 0.26) {
        this.closure.struck = true
        this.splinter(0, 1); this.splinter(1, 1); this.spark(1); this.wave(1)
        this.glowPulse = 1
      }
    }

    // Sustained energy sets how far the vines reach: 0.7 to 1.2.
    pose.reach = v['attack-reach'] * (0.7 + 0.5 * (active ? s.energy : 0.5))
    let closing = 0
    for (let g = 0; g < BRIARSTORM_GROUPS; g++) {
      const snap = this.snaps[g]
      let slash = 0
      if (snap) {
        slash = this.envelope(snap, g) * snap.strength
        if (this.time - snap.start > 0.6) this.snaps[g] = null
      }
      // A motif returns to its own group.
      const motif = score?.targetLevels[BRIARSTORM_GROUP_TARGETS[g]!] ?? 0
      slash = Math.abs(slash) > motif * 0.75 ? slash : motif * 0.75
      let close = 0
      if (span >= 0) {
        const row = 2 - Math.floor(g / 2)
        close = hollowkingEase((span - row * 0.08) / 0.12) * (1 - hollowkingEase((span - 0.68 - (2 - row) * 0.06) / 0.12))
      }
      closing = Math.max(closing, close)
      pose.strike[g] = slash * motion
      pose.close[g] = close * v['closure-depth'] * 1.5 * motion
      // In an uprising the front slashes pull up out of the way of the floor.
      const lift = rest.lift * (g < 2 ? 1 : 0.3) + (this.pattern === 'uprising' && g < 2 ? this.glowPulse * 0.25 : 0)
      pose.lift[g] = pose.lift[g]! + (lift * motion - pose.lift[g]!) * follow(5)
      pose.flare[g] = (Math.max(0, slash) * 0.9 + close * 0.5 + motif * 0.4) * (this.reducedFlash ? 0.4 : 1)
    }

    // A build progressively uncurls; silence draws everything back.
    const curl = rest.curl * (1 - 0.75 * s.build * reactivity) * (1 - closing)
    pose.curl += (curl * motion - pose.curl) * follow(this.pattern === 'drift' ? 0.9 : 3)
    const mid = s.mid * reactivity
    // Mid bass bows and twists the vines: 0.75 to 1.45 times, and up to 22 degrees.
    const bow = hollowkingClamp(v['vine-flex'] * (0.9 + mid * (0.3 + 0.22 * Math.sin(clockBeat * Math.PI / 2))), 0.6, 1.6)
    pose.flex += (1 + (bow - 1) * motion - pose.flex) * follow(10)
    pose.twist += (Math.sin(clockBeat * Math.PI / 8) * 22 * DEG * (0.15 + mid) * motion - pose.twist) * follow(10)
    pose.time = this.time
    pose.thornTilt = (v['thorn-tilt'] + 24 * this.tilt * motion) * DEG * 0.7

    for (let lane = 0; lane < BRIARSTORM_LANES; lane++) {
      const age = this.time - this.laneRaised[lane]!
      const attack = 0.05 / v.attack, hold = this.beatSec * 1.2
      const up = age < 0 ? 0 : age < attack ? age / attack : Math.max(0, 1 - Math.max(0, age - hold) / (this.beatSec * 0.9 / v.release))
      const target = Math.max(up, score?.targetLevels[BRIARSTORM_LANE_TARGETS[lane]!] ?? 0)
      pose.thorns[lane] = hollowkingClamp(pose.thorns[lane]! + (target - pose.thorns[lane]!) * follow(target > pose.thorns[lane]! ? 30 : 8))
    }

    const flash = this.reducedFlash ? 0.4 : 1
    const treble = hollowkingClamp(s.high * v['treble-sensitivity']) * reactivity
    const quiet = score?.rest ? 0.55 : 1
    const dim = 0.4 + 0.6 * v.intensity
    const sap = rest.sap + 0.14 * s.sub * reactivity + 0.12 * treble + (this.sapPulse * 0.32 + closing * 0.25) * flash + (score?.targetLevels.sap ?? 0) * 0.35
    pose.sap = hollowkingClamp(sap, 0, 1.35) * v['sap-intensity'] / 2.4 * dim * quiet
    const glow = rest.glow + (active ? s.energy * 0.25 * reactivity : 0) + (this.glowPulse * 0.45 + closing * 0.3) * flash
    pose.glow += (hollowkingClamp(glow, 0, 1.4) * dim - pose.glow) * follow(this.reducedFlash ? 6 : 22)
    pose.sporeAmount = v.motes * (0.7 + 0.3 * Math.min(1, s.energy + s.high * 0.5))
    pose.waves.fill(0)
    this.waves.forEach((wave, i) => {
      pose.waves[i * 2] = wave.age * 10 / VINE_LENGTH
      pose.waves[i * 2 + 1] = wave.strength * 2.2 * flash * v['sap-intensity'] / 2.4 * dim
    })

    const decay = (value: number, rate: number) => value * Math.exp(-delta * rate * v.release)
    // Thorn flex: 35 ms in, 180 ms out.
    this.tilt = decay(this.tilt, 5.5)
    this.sapPulse = decay(this.sapPulse, 7.7)
    this.glowPulse = decay(this.glowPulse, 4.5)
  }
}
