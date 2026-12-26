import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock, resolveCinema2EffectiveBpm } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { hollowkingClamp, hollowkingEase } from '../hollowking/HollowkingDomain'
import { Cinema2MainframePatternController } from '../mainframe/Cinema2MainframePatternController'
import {
  BLACKBLOOM_BURSTS, BLACKBLOOM_BURST_SECONDS, BLACKBLOOM_BURST_SPORES, BLACKBLOOM_LADDER, BLACKBLOOM_PALETTE, BLACKBLOOM_PATTERN_CYCLE,
  BLACKBLOOM_PATTERNS, BLACKBLOOM_PETALS, BLACKBLOOM_PHASE_PATTERNS, BLACKBLOOM_PRESET_KEY, BLACKBLOOM_TENDRILS, BLACKBLOOM_WAVES,
  type BlackbloomPalette, type BlackbloomPattern, type BlackbloomPhase,
} from './BlackbloomDomain'
import { BLACKBLOOM_MUSICAL_AUTHORING } from './BlackbloomMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** Name: default, minimum, maximum. */
export const BLACKBLOOM_NUMBERS = {
  intensity: [0.65, 0, 1], reactivity: [0.8, 0, 1], 'motion-scale': [1, 0, 1.5], 'kick-sensitivity': [1, 0, 2], 'snare-sensitivity': [1, 0, 2],
  'treble-sensitivity': [0.7, 0, 2], 'onset-threshold': [0.4, 0.15, 0.85], attack: [1, 0.5, 2], release: [1, 0.5, 2],
  'petal-close': [32, 0, 45], 'petal-curl': [0.55, 0, 1], 'petal-twist': [12, 0, 18], 'fang-projection': [0.25, 0, 0.45], 'vein-glow': [2.5, 0, 5],
  'tendril-reach': [1, 0.6, 1.25], 'spore-burst': [24, 0, 64], 'bloom-unfurl': [0.85, 0, 1], 'environment-response': [0.75, 0, 1],
  fog: [0.3, 0, 1], backlight: [0.65, 0, 1], motes: [0.5, 0, 1], 'camera-impact': [0.25, 0, 1],
} as const
export type BlackbloomNumber = keyof typeof BLACKBLOOM_NUMBERS

/** How the flower is held this frame: everything the flower reads. */
export interface BlackbloomPose {
  /** Per petal: 0 open, about 1.3 a shut bud, below 0 flung back. */
  readonly closure: Float32Array
  readonly twist: Float32Array
  curl: number
  fang: number
  teethClose: number
  hookTwist: number
  throat: number
  veins: number
  /** Sap fronts running along the veins: position (0 throat, 1 tip) and strength, in pairs. */
  readonly waves: Float32Array
  leanX: number
  leanZ: number
  lift: number
  breathe: number
  reach: number
  /** Per tendril: age and strength of the lash travelling down it. */
  readonly lash: Float32Array
  /** 0..1 while a full bloom erupts. */
  bloom: number
}
/** A burst of spores from the throat (source -1) or a petal tip. */
export interface BlackbloomBurst { source: number; age: number; strength: number; count: number; seed: number }
interface Snap { start: number; strength: number }
interface Wave { age: number; strength: number; inward: boolean }

const DEG = Math.PI / 180
/** How shut the mouth is held in each pattern, and how bright its throat. */
const REST: Readonly<Record<BlackbloomPattern, { closure: number; throat: number; veins: number; lift: number; reach: number }>> = {
  bud: { closure: 1.58, throat: 0.08, veins: 0.06, lift: -0.15, reach: 0.8 },
  bite: { closure: 0, throat: 0.4, veins: 0.22, lift: 0, reach: 1 },
  saw: { closure: 0.06, throat: 0.45, veins: 0.24, lift: 0, reach: 1.05 },
  volley: { closure: 0.2, throat: 0.45, veins: 0.22, lift: 0.05, reach: 1 },
  vortex: { closure: 0.34, throat: 0.55, veins: 0.26, lift: 0.3, reach: 1.05 },
  bloom: { closure: -0.24, throat: 0.75, veins: 0.34, lift: 0.15, reach: 1.1 },
  wilt: { closure: 0.85, throat: 0.14, veins: 0.08, lift: -0.3, reach: 0.78 },
}

/** The frame-by-frame state of the flower and its clearing. */
export class BlackbloomPerformance {
  pattern: BlackbloomPattern = 'bud'
  phase: BlackbloomPhase = 'intro'
  level = 0
  /** Motion clock: runs with the music (slowly in silence), holds on pause. */
  time = 0
  attacks = 0
  volleys = 0
  blooms = 0
  reducedFlash = false
  readonly pose: BlackbloomPose = {
    closure: new Float32Array(BLACKBLOOM_PETALS), twist: new Float32Array(BLACKBLOOM_PETALS), curl: 0.55, fang: 0, teethClose: 0, hookTwist: 0,
    throat: 0.4, veins: 0.5, waves: new Float32Array(BLACKBLOOM_WAVES * 2), leanX: 0, leanZ: 0, lift: 0, breathe: 0, reach: 1,
    lash: new Float32Array(BLACKBLOOM_TENDRILS * 2), bloom: 0,
  }
  bursts: BlackbloomBurst[] = []
  readonly palette: BlackbloomPalette = { ...BLACKBLOOM_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly values = Object.fromEntries(Object.entries(BLACKBLOOM_NUMBERS).map(([key, [value]]) => [key, value])) as Record<BlackbloomNumber, number>
  musical: MusicalPerformance | null = null
  running = false

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<BlackbloomPattern>(BLACKBLOOM_PATTERN_CYCLE, 'bud')
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private held: BlackbloomPhase | null = null
  private directed: BlackbloomPattern = 'bud'
  private directedAt = 0
  private rotation = 0
  private recent: BlackbloomPattern[] = []
  private previousPattern: BlackbloomPattern | null = null
  private energyShort = 0
  private energyLong = 0
  private quiet = 0
  private dropBeat = -Infinity
  private phaseBeat = 0
  private last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0 }
  private snaps: (Snap | null)[] = Array.from({ length: BLACKBLOOM_PETALS }, () => null)
  private hitsInBeat = new Array<number>(BLACKBLOOM_PETALS).fill(0)
  private lastHit = new Array<number>(BLACKBLOOM_PETALS).fill(-Infinity)
  private beatAttacks = { beat: -1, count: 0 }
  private readonly rest = new Float32Array(BLACKBLOOM_PETALS)
  private waves: Wave[] = []
  private group = 0
  private cursor = 0
  private tendril = 0
  private tick = -1
  private lastHeavy = -Infinity
  private eruption: { start: number; seconds: number; strength: number; spilled: boolean } | null = null
  private lastEruption = -Infinity
  private throatPulse = 0
  private veinPulse = 0
  private fangPulse = 0
  private flex = 0
  private twistKick = 0
  private lastBar = -1
  private enteredAt = 0
  private bursted = 0
  private beatSec = 0.5
  /** The Trigger Ladder override: the highest level allowed. */
  private ladder = 'auto'

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, phase: this.phase, level: this.level, attacks: this.attacks, volleys: this.volleys, blooms: this.blooms,
      closure: Array.from(this.pose.closure, n => +n.toFixed(3)), fang: this.pose.fang, throat: this.pose.throat, veins: this.pose.veins,
      lift: this.pose.lift, bursts: this.bursts.length, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.time = 0; this.level = 0; this.phase = 'intro'; this.attacks = 0; this.volleys = 0; this.blooms = 0
    this.bursts = []; this.waves = []; this.snaps.fill(null); this.hitsInBeat.fill(0); this.lastHit.fill(-Infinity); this.beatAttacks = { beat: -1, count: 0 }
    this.group = 0; this.cursor = 0; this.tendril = 0; this.tick = -1; this.lastHeavy = -Infinity; this.eruption = null; this.lastEruption = -Infinity
    this.throatPulse = 0; this.veinPulse = 0; this.fangPulse = 0; this.flex = 0; this.twistKick = 0; this.lastBar = -1; this.enteredAt = 0; this.bursted = 0
    this.energyShort = 0; this.energyLong = 0; this.quiet = 0; this.dropBeat = -Infinity; this.phaseBeat = 0
    this.held = null; this.directed = 'bud'; this.directedAt = 0; this.rotation = 0; this.recent = []; this.previousPattern = null
    this.last = { kick: 0, snare: 0, drop: 0, phrase: 0, high: 0 }
    this.pose.lash.fill(0); this.pose.waves.fill(0); this.pose.bloom = 0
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

    for (const key of Object.keys(this.palette) as (keyof BlackbloomPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : BLACKBLOOM_PALETTE[key]
    }
    for (const [key, [fallback, min, max]] of Object.entries(BLACKBLOOM_NUMBERS) as [BlackbloomNumber, readonly [number, number, number]][]) {
      const value = parameters.get(key)
      this.values[key] = typeof value === 'number' && Number.isFinite(value) ? hollowkingClamp(value, min, max) : fallback
    }
    this.beatSec = 60 / ((bpmSync ? resolveCinema2EffectiveBpm(frame) : null) ?? 120)
    this.ladder = BLACKBLOOM_LADDER.find(l => l.value === parameters.get('trigger-ladder'))?.value ?? 'auto'
    const safety = parameters.get('motion-safety')
    this.reducedFlash = parameters.get('reduced-flash') === true || safety === 'reduced' || safety === 'lockoff'
    if (active) for (const key of SIGNALS) { const v = parameters.get(key); this.signals[key] = typeof v === 'number' && Number.isFinite(v) ? hollowkingClamp(v) : 0 }
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = BLACKBLOOM_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'bud'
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

    const musical = resolveMusicalPerformance(frame, BLACKBLOOM_MUSICAL_AUTHORING, BLACKBLOOM_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited) { if (this.musical) this.manualChapter = this.musical.chapterId; if (auto) this.held = this.phase }
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? BLACKBLOOM_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    if (this.held && this.held !== this.phase) this.held = null
    this.pattern = scored ?? (auto && !this.held ? this.directed : selected)

    if (!paused) {
      const seconds = this.running ? delta : 0
      this.time += seconds * (active ? 1 + 0.3 * energy * reactivity : 0.7)
      if (this.pattern !== this.previousPattern) this.enter(this.pattern, active)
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
    let next: BlackbloomPhase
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
      const allowed = BLACKBLOOM_PHASE_PATTERNS[this.phase]
      const fresh = allowed.filter(p => !this.recent.includes(p))
      const pool = changed || !fresh.length ? allowed : fresh
      this.directed = changed ? pool[0]! : pool[this.rotation++ % pool.length]!
      this.recent = [...this.recent, this.directed].slice(-2)
      this.directedAt = beat
    }
  }

  /** What a pattern does the moment it takes over. */
  private enter(pattern: BlackbloomPattern, active: boolean) {
    this.enteredAt = this.time
    if (active && pattern === 'bloom') this.erupt(0.85, true)
  }

  /** A full bloom: gather, unfurl in two stages, the throat ignites and spores pour out. */
  private erupt(strength: number, force = false) {
    if (this.eruption || (!force && this.time - this.lastEruption < this.beatSec * 16)) return
    this.eruption = { start: this.time, seconds: this.beatSec * 8, strength, spilled: false }
    this.lastEruption = this.time
    this.blooms++
  }

  private spores(source: number, strength: number) {
    const count = Math.min(BLACKBLOOM_BURST_SPORES, Math.round(this.values['spore-burst'] * strength * (this.reducedFlash ? 0.5 : 1)))
    if (count < 1) return
    this.bursts = [{ source, age: 0, strength, count, seed: ++this.bursted }, ...this.bursts].slice(0, BLACKBLOOM_BURSTS)
  }

  private wave(strength: number, inward = false) {
    this.waves = [{ age: 0, strength, inward }, ...this.waves].slice(0, BLACKBLOOM_WAVES)
  }

  private lash(strength: number) {
    // Uneven steps round the six, so no two neighbours whip together.
    const i = this.tendril % BLACKBLOOM_TENDRILS
    this.tendril += this.tendril % 2 ? 3 : 2
    this.pose.lash[i * 2] = 0; this.pose.lash[i * 2 + 1] = strength
  }

  /** One petal closes. A petal takes at most two hits a beat; a hit mid-recovery carries on from where it is. */
  private snap(i: number, strength: number) {
    if (this.hitsInBeat[i]! >= 2 || this.time - this.lastHit[i]! < 0.085) return false
    const running = this.snaps[i], now = running ? this.envelope(running) : 0
    this.snaps[i] = { start: this.time - now * 0.07 / this.values.attack, strength: running ? Math.max(strength, running.strength * now) : strength }
    this.hitsInBeat[i] = this.hitsInBeat[i]! + 1
    this.lastHit[i] = this.time
    return true
  }

  /** 70 ms to close, a short hold, 180 ms to open. */
  private envelope(snap: Snap) {
    const age = this.time - snap.start, attack = 0.07 / this.values.attack, release = 0.18 / this.values.release
    if (age < attack) return hollowkingEase(age / attack)
    return 1 - hollowkingEase((age - attack - 0.04) / release)
  }

  /** A group of petals bites together. A beat allows three such attacks. */
  private bite(petals: readonly number[], beat: number, strength: number) {
    const index = Math.floor(beat)
    if (this.beatAttacks.beat !== index) { this.beatAttacks = { beat: index, count: 0 }; this.hitsInBeat.fill(0) }
    if (this.beatAttacks.count >= 3) return
    let landed = false
    for (const i of petals) landed = this.snap(i, strength) || landed
    if (!landed) return
    this.beatAttacks.count++
    this.attacks++
  }

  private react(beat: number, events: { kick: boolean; snare: boolean; drop: boolean; phrase: boolean; high: boolean }) {
    const v = this.values, s = this.signals
    // The signals already arrive scaled by Music Reactivity, through the preset's rules.
    const cap = v['onset-threshold']
    const top = this.ladder === 'auto' ? 5 : Number(this.ladder)
    const levelOf = (strength: number) => Math.min(top, strength < 0.32 ? 1 : strength < 0.5 ? 2 : strength < 0.7 ? 3 : 4)
    const kickStrength = events.kick ? hollowkingClamp((0.32 + 0.3 * s.energy + 0.26 * s.bass) * v['kick-sensitivity']) : 0
    const snareStrength = events.snare ? hollowkingClamp((0.3 + 0.3 * s.energy + 0.22 * s.mid) * v['snare-sensitivity']) : 0
    const still = this.pattern === 'bud' || this.pattern === 'wilt'
    const pattern = this.pattern
    const evens = [0, 2, 4, 6], odds = [1, 3, 5, 7]

    if (events.high) this.wave(hollowkingClamp(s.high * v['treble-sensitivity']), this.pattern === 'wilt')
    if (kickStrength > 0) {
      this.veinPulse = Math.max(this.veinPulse, kickStrength)
      this.wave(kickStrength)
      if (kickStrength >= cap) {
        const level = still ? 1 : levelOf(kickStrength)
        this.level = level
        this.throatPulse = Math.max(this.throatPulse, 0.6 * kickStrength)
        if (level >= 2) {
          const group = this.group ? odds : evens
          if (pattern === 'bite') { this.bite(group, beat, level >= 3 ? 1 : 0.6); this.group = 1 - this.group }
          else if (pattern === 'saw') { this.bite([this.cursor % 8, (this.cursor + 4) % 8], beat, level >= 3 ? 1 : 0.7); this.cursor++ }
          else { this.bite(group, beat, pattern === 'bloom' ? 0.35 : 0.55); this.group = 1 - this.group }
          this.lash(kickStrength)
        }
        if (level >= 3 && pattern === 'bite') this.spores(this.cursor++ % 8, 0.6)
        if (level >= 4 && this.time - this.lastHeavy > 0.18) {
          this.lastHeavy = this.time
          this.fangPulse = Math.max(this.fangPulse, kickStrength * 0.8)
          this.twistKick = (this.group ? 1 : -1) * kickStrength
          this.spores(-1, kickStrength)
        }
      }
    }
    if (snareStrength >= cap) {
      const level = still ? 1 : levelOf(snareStrength)
      this.level = level
      this.throatPulse = Math.max(this.throatPulse, 0.8 * snareStrength)
      if (level >= 2) { this.fangPulse = Math.max(this.fangPulse, snareStrength); this.flex = Math.max(this.flex, snareStrength) }
      if (level >= 3) {
        this.lash(snareStrength)
        if (pattern === 'volley' || pattern === 'vortex') {
          this.volleys++
          this.twistKick = (this.volleys % 2 ? 1 : -1) * snareStrength
          this.spores(-1, snareStrength * 0.8)
          this.wave(snareStrength)
        }
        if (pattern === 'saw') { this.bite([(this.cursor + 2) % 8, (this.cursor + 6) % 8], beat, 0.8); this.cursor++ }
      }
    }
    // Structure only: a drop or a phrase, never loudness alone, unlocks the fifth level.
    if (!still && top >= 5 && (events.drop || (events.phrase && s.energy > 0.7))) {
      this.level = 5
      this.erupt(events.drop ? 1 : 0.8)
    }
    // Alternating Saw runs round the mouth on eighth notes while the music has energy.
    const tick = Math.floor(beat * 2)
    if (pattern === 'saw' && top >= 3 && tick !== this.tick && this.tick >= 0 && s.energy > 0.25 && tick % 8 !== 3) this.bite([this.cursor++ % 8], beat, 0.45 + 0.4 * s.energy)
    this.tick = tick

    const bar = Math.floor(beat / 4)
    // The first bar seen is where it starts, not a bar line that was crossed.
    if (this.lastBar < 0) this.lastBar = bar
    if (bar !== this.lastBar) {
      if (pattern === 'bloom' && bar % 4 === 0) this.erupt(0.85)
      if (pattern === 'vortex') this.wave(0.7)
      this.lastBar = bar
    }
  }

  private advance(seconds: number) {
    for (const burst of this.bursts) burst.age += seconds
    this.bursts = this.bursts.filter(burst => burst.age < BLACKBLOOM_BURST_SECONDS)
    for (const wave of this.waves) wave.age += seconds
    this.waves = this.waves.filter(wave => wave.age < 0.42)
    for (let i = 0; i < BLACKBLOOM_TENDRILS; i++) {
      this.pose.lash[i * 2] = this.pose.lash[i * 2]! + seconds
      if (this.pose.lash[i * 2]! > 1.6) this.pose.lash[i * 2 + 1] = 0
    }
  }

  /** Turns the pattern and whatever is mid-swing into this frame's pose. */
  private hold(beat: number, delta: number, active: boolean, reset: boolean, reactivity: number) {
    const v = this.values, s = this.signals, pose = this.pose
    const motion = v['motion-scale'] * (this.reducedFlash ? 0.6 : 1)
    const clockBeat = active ? beat : this.time * 1.2
    const follow = (rate: number) => reset ? 1 : 1 - Math.exp(-delta * rate)
    const rest = REST[this.pattern]
    const score = this.musical

    // Full bloom: draw in, unfurl in two stages, hold, settle.
    let weight = 0, gather = 0
    if (this.eruption) {
      const p = (this.time - this.eruption.start) / this.eruption.seconds
      if (p >= 1) this.eruption = null
      else {
        gather = hollowkingEase(p / 0.07) * (1 - hollowkingEase((p - 0.07) / 0.07)) * this.eruption.strength
        weight = (0.55 * hollowkingEase((p - 0.1) / 0.1) + 0.45 * hollowkingEase((p - 0.26) / 0.1)) * (1 - hollowkingEase((p - 0.62) / 0.38)) * this.eruption.strength
        if (p >= 0.12 && !this.eruption.spilled) {
          this.eruption.spilled = true
          this.spores(-1, 2.6 * this.eruption.strength)
          for (let i = 0; i < 4; i++) this.lash(this.eruption.strength)
          this.wave(1)
        }
      }
    }
    pose.bloom = weight

    const wringing = this.pattern === 'vortex' ? 1 : 0
    const mid = s.mid * reactivity
    for (let i = 0; i < BLACKBLOOM_PETALS; i++) {
      let shut = rest.closure
      // Wilt folds them one after another, in reverse order round the mouth.
      if (this.pattern === 'wilt') shut = this.time - this.enteredAt > (BLACKBLOOM_PETALS - 1 - i) * this.beatSec * 0.5 || !active ? rest.closure + (i % 3) * 0.08 : 0.1
      this.rest[i] = this.rest[i]! + (shut - this.rest[i]!) * follow(this.reducedFlash ? 2.5 : 4)
      const snap = this.snaps[i]
      let bite = 0
      if (snap) {
        bite = this.envelope(snap) * snap.strength
        if (bite <= 0 && this.time - snap.start > 0.1) this.snaps[i] = null
      }
      // A motif returns to its own petals.
      bite = Math.max(bite, (score?.targetLevels[`petal-${i}`] ?? 0) * 0.85)
      const alternate = i % 2 ? -1 : 1
      const flex = Math.sin(clockBeat * Math.PI / 2) * alternate * 0.09 * mid + Math.sin(this.time * 1.3 + i * 0.8) * 0.018
      pose.closure[i] = this.rest[i]!
        + (bite * v['petal-close'] * DEG + flex + gather * 0.45) * motion
        - weight * v['bloom-unfurl'] * 0.45 * motion
      const amount = v['petal-twist'] * DEG
      const wring = wringing ? Math.sin(clockBeat * Math.PI / 2 + i * Math.PI / 4) : Math.sin(clockBeat * Math.PI / 4) * alternate * mid * 0.6
      pose.twist[i] = pose.twist[i]! + ((wring * amount + this.twistKick * amount * 0.8 * alternate) * motion - pose.twist[i]!) * follow(12)
    }
    pose.curl = hollowkingClamp(v['petal-curl'] + (mid - 0.3 * reactivity) * 0.25)

    const flare = this.reducedFlash ? 0.4 : 1
    const fang = v['fang-projection']
    pose.fang += (this.fangPulse * fang * motion - pose.fang) * follow(22)
    pose.teethClose += ((this.flex * 0.7 + gather * 0.6 - weight * 0.3) - pose.teethClose) * follow(18)
    pose.hookTwist += (this.twistKick * 0.55 * motion - pose.hookTwist) * follow(16)

    const throat = rest.throat * (active ? 1 : 0.85) + (this.throatPulse * 0.55 + weight * 0.9) * flare + s.sub * reactivity * 0.25 + (score?.targetLevels.throat ?? 0) * 0.5
    pose.throat += (hollowkingClamp(throat, 0, 1.6) * (0.4 + 0.6 * v.intensity) - pose.throat) * follow(this.reducedFlash ? 6 : 24)
    const treble = hollowkingClamp(s.high * v['treble-sensitivity']) * reactivity
    const sap = rest.veins + 0.16 * s.sub * reactivity + 0.12 * treble + (this.veinPulse * 0.4 + weight * 0.55) * flare + (score?.targetLevels.sap ?? 0) * 0.35
    pose.veins = hollowkingClamp(sap, 0, 1.4) * v['vein-glow'] * (0.4 + 0.6 * v.intensity) * (score?.rest ? 0.55 : 1)
    pose.waves.fill(0)
    this.waves.forEach((wave, i) => {
      const travel = wave.age * 2.8
      pose.waves[i * 2] = wave.inward ? 1 - travel : travel
      pose.waves[i * 2 + 1] = wave.strength * v['vein-glow'] * 0.6 * flare * (1 - wave.age / 0.42)
    })

    // The stem answers more slowly than the petals.
    const sway = Math.sin(clockBeat * Math.PI / 4) * 2.4 * DEG * (0.3 + s.bass * reactivity) + this.twistKick * 2.5 * DEG
    pose.leanZ += (hollowkingClamp(sway * motion, -7 * DEG, 7 * DEG) - pose.leanZ) * follow(6)
    const nod = (this.flex * 2.5 - gather * 4 + weight * 3) * DEG + Math.sin(this.time * 0.6) * 0.8 * DEG
    pose.leanX += (hollowkingClamp(nod * motion, -7 * DEG, 7 * DEG) - pose.leanX) * follow(7)
    pose.lift += (rest.lift * motion - pose.lift) * follow(2.5)
    pose.breathe = Math.sin(this.time * 1.4) * motion + s.sub * reactivity * 1.5
    pose.reach += (v['tendril-reach'] * rest.reach * (0.94 + 0.14 * s.energy * reactivity) - pose.reach) * follow(3)

    const decay = (value: number, rate: number) => value * Math.exp(-delta * rate * v.release)
    this.throatPulse = decay(this.throatPulse, 5)
    this.veinPulse = decay(this.veinPulse, 3.5)
    this.fangPulse = decay(this.fangPulse, 6.5)
    this.flex = decay(this.flex, 6.5)
    this.twistKick = decay(this.twistKick, 4.5)
  }
}
