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
  BC_JAW_BITE_PHASE, BC_PYLONS, BC_RAILS, BC_ROWS, BC_WAVES, BC_WINDOWS, BITCRUSH_PALETTE, BITCRUSH_PATTERNS, BITCRUSH_PATTERN_CYCLE,
  bcHash, bitcrushDefaultInput, bitcrushField, bitcrushJawCycle, createBitcrushField,
  type BitcrushField, type BitcrushInput, type BitcrushPalette, type BitcrushPattern,
} from './BitcrushDomain'
import { BITCRUSH_MUSICAL_AUTHORING } from './BitcrushMusicalAuthoring'

export const BITCRUSH_PRESET_KEY = 'drmvyz.cinema2.bitcrush'
const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
export type BitcrushState = 'dormant' | 'assembled' | 'charge' | 'attack' | 'break' | 'respawn'
/** A small bounded curve: it rises from where it is, holds, then falls. Used for every transient channel. */
class Envelope {
  value = 0
  private age = 1e9
  private from = 0
  private peak = 0
  private attack = 0.05
  private hold = 0
  private release = 0.3
  trigger(peak: number, attack: number, hold: number, release: number) {
    this.age = 0; this.from = this.value; this.peak = Math.max(peak, this.value); this.attack = Math.max(1e-3, attack); this.hold = hold; this.release = Math.max(1e-3, release)
  }
  step(dt: number) {
    this.age += dt
    if (this.age < this.attack) this.value = this.from + (this.peak - this.from) * (this.age / this.attack)
    else if (this.age < this.attack + this.hold) this.value = this.peak
    else { const k = Math.min(1, (this.age - this.attack - this.hold) / this.release); this.value = this.peak * (1 - k) * (1 - k) }
    return this.value
  }
  clear() { this.value = 0; this.age = 1e9; this.from = 0; this.peak = 0 }
}
const smooth = (v: number) => { const x = v < 0 ? 0 : v > 1 ? 1 : v; return x * x * (3 - 2 * x) }
const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v

/** Seconds a minor attack waits for the next one (120 to 220 ms, shorter at higher Attack Force). */
export const bitcrushMinorGap = (force: number) => 0.22 - 0.1 * clamp01(force)
/** Seconds between full ruptures: eight bars with a beat grid, ten seconds without. */
export const bitcrushRuptureGap = (bpm: number | null) => bpm ? Math.max(10, 32 * 60 / bpm) : 10
const BREAK_RISE = 0.28
const BREAK_HOLD = 0.55
/** How far the shell goes in a full rupture: the middle of the face leaves entirely, the rim only partly, so the idol never vanishes. */
const BURST_LEVEL = 0.72
/** One lasting 'no event yet' time. */
const LONG_AGO = -1e9

/** The frame-by-frame state of the idol and its world. The scene only reads it; nothing is allocated per frame. */
export class BitcrushPerformance {
  /** Smoothed field the scene draws. */
  readonly field: BitcrushField = createBitcrushField()
  private readonly target: BitcrushField = createBitcrushField()
  private readonly input: BitcrushInput = bitcrushDefaultInput()
  readonly palette: BitcrushPalette = { ...BITCRUSH_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.85
  haze = 0.2
  engage = 0
  /** Shared beat position, wall seconds and Raster Speed, for the scene's own steady motion (rail spin, strip drift, window travel). */
  beat = 0
  seconds = 0
  rasterSpeed = 1
  pattern: BitcrushPattern = 'raster-ascent'
  state: BitcrushState = 'dormant'
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  /** Pitch classes held by a sounding note (0 to 1 each). */
  readonly held = new Float32Array(12)
  /** Pressure windows: age in seconds (large when free), their life, centre, size, color role and strength. */
  readonly winAge = new Float32Array(BC_WINDOWS).fill(99)
  readonly winLife = new Float32Array(BC_WINDOWS).fill(1)
  readonly winX = new Float32Array(BC_WINDOWS)
  readonly winY = new Float32Array(BC_WINDOWS)
  readonly winW = new Float32Array(BC_WINDOWS)
  readonly winH = new Float32Array(BC_WINDOWS)
  readonly winRole = new Uint8Array(BC_WINDOWS)
  readonly winStrength = new Float32Array(BC_WINDOWS)
  /** Counters for diagnostics and tests. */
  minorAttacks = 0
  ruptures = 0
  lastRuptureAt = LONG_AGO

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<BitcrushPattern>(BITCRUSH_PATTERN_CYCLE, 'raster-ascent')
  private readonly jawEnv = new Envelope()
  private readonly thrustEnv = new Envelope()
  private readonly rowEnv = new Envelope()
  private readonly hitEnv = new Envelope()
  private readonly flashEnv = new Envelope()
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastPattern: BitcrushPattern | null = null
  private morph = 0
  private clockSec = 0
  private lastMinorAt = LONG_AGO
  private lastJawPhase = 0
  private lastKick = 0
  private lastSnare = 0
  private lastDrop = 0
  private charge = 0
  private stateT = 0
  private fractureValue = 0
  private assembleValue = 1
  private waveCount = 0
  private windowCount = 0

    inspect() {
    let windows = 0
    for (let i = 0; i < BC_WINDOWS; i++) if (this.winAge[i]! < this.winLife[i]!) windows++
    return {
      ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, state: this.state, windows, waves: this.waveCount, minorAttacks: this.minorAttacks, ruptures: this.ruptures,
      broken: this.field.broken, jaw: this.field.jawAngle, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    for (const env of [this.jawEnv, this.thrustEnv, this.rowEnv, this.hitEnv, this.flashEnv]) env.clear()
    this.winAge.fill(99); this.input.waveAge.fill(99); this.input.waveStrength.fill(0); this.held.fill(0)
    this.settle(this.field)
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastPattern = null; this.morph = 0; this.clockSec = 0; this.lastMinorAt = LONG_AGO; this.lastJawPhase = 0
    this.lastKick = 0; this.lastSnare = 0; this.lastDrop = 0; this.charge = 0; this.stateT = 0; this.fractureValue = 0; this.assembleValue = 1
    this.state = 'dormant'; this.engage = 0
  }

  /** The idol at rest: assembled, dark-eyed, nothing moving. */
  private settle(f: BitcrushField) {
    f.off.fill(0); f.rot.fill(0); f.scale.fill(1); f.elong.fill(1); f.glow.fill(0); f.tint.fill(0)
    f.rowShift.fill(0); f.rowScan.fill(0); f.rowPush.fill(0); f.fragScale.fill(0); f.waveLevel.fill(0)
    Object.assign(f, { jawAngle: 0, jawThrust: 0, eyes: 0.16, core: 0.1, lattice: 0.1, mouthHot: 0, mouthOpen: 0, floor: 0.1, flash: 0, stripGain: 0.2, broken: 0 })
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const transport = frame.transport
    const number = (key: string, fallback: number, min = 0, max = 1) => {
      const value = parameters.get(key)
      return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
    }
    const toggle = (key: string) => parameters.get(key) !== false
    const time = transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - 0.035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()

    const present = transport?.sourcePresent === true
    const paused = transport?.paused === true
    const active = transport?.playing === true && transport.animationActive && !paused
    const bpmSync = parameters.get('bpm-sync') !== false && transport?.bpmSync !== false
    const beatState = this.clock.update(frame, bpmSync)
    const beat = beatState.beats

    for (const key of Object.keys(this.palette) as (keyof BitcrushPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : BITCRUSH_PALETTE[key]
    }
    this.intensity = number('intensity', 0.85)
    this.haze = number('haze', 0.2, 0, 0.45)
    const reactivity = number('reactivity', 0.8)
    const force = number('attack-force', 0.65), waveExtent = number('wave-extent', 0.65)
    const jawAttacks = toggle('jaw-attacks'), pressureWaves = toggle('pressure-waves'), totalCorruption = toggle('total-corruption')
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = BITCRUSH_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'raster-ascent'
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

    const musical = resolveMusicalPerformance(frame, BITCRUSH_MUSICAL_AUTHORING, BITCRUSH_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? BITCRUSH_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected
    if (this.lastPattern !== null && this.lastPattern !== this.pattern) this.morph = 1
    this.lastPattern = this.pattern

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const stepSec = active ? idleDelta : 0
    const blend = (speed: number) => reset || paused ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)
    this.clockSec += stepSec
    this.beat = beat; this.seconds = this.clockSec; this.rasterSpeed = number('raster-speed', 1, 0.25, 2)
    this.morph = Math.max(0, this.morph - stepSec * 2.2)
    if (this.state === 'dormant' && this.engage > 0.02) this.state = 'assembled'

    // ── Events: one identity each, rate limited, never queued ───────────────────────────────────
    const { kick, snare, drop } = this.signals
    const kickEdge = active && kick > 0.6 && this.lastKick <= 0.6
    const snareEdge = active && snare > 0.6 && this.lastSnare <= 0.6
    const dropEdge = active && drop > 0.6 && this.lastDrop <= 0.6
    this.lastKick = kick; this.lastSnare = snare; this.lastDrop = drop
    const sinceMinor = this.clockSec - this.lastMinorAt
    const calm = this.state === 'break' || this.state === 'respawn'
    const strength = reactivity * (0.35 + 0.65 * force)
    const low = Math.max(this.signals.sub, this.signals.bass)
    if (kickEdge && !calm && low > 0.12 && sinceMinor >= bitcrushMinorGap(force)) {
      this.lastMinorAt = this.clockSec; this.minorAttacks++
      const scale = strength * (0.55 + 0.45 * low)
      if (jawAttacks) { this.jawEnv.trigger(Math.min(1, 0.4 + 0.6 * scale), 0.045, 0.02, 0.22); this.thrustEnv.trigger(Math.min(1, 0.3 + 0.7 * scale), 0.04, 0, 0.3) }
      this.rowEnv.trigger(Math.min(1, scale * (jawAttacks ? 0.45 : 0.9)), 0.03, 0.01, 0.2)
      this.hitEnv.trigger(Math.min(1, 0.5 + 0.5 * scale), 0.02, 0.02, 0.2)
      if (pressureWaves) { this.triggerWave(0.4 + 0.6 * clamp01(scale)); this.openWindow(waveExtent, 0.45 + 0.4 * scale, 1) }
    } else if (snareEdge && !calm && sinceMinor >= bitcrushMinorGap(force) * 0.6) {
      // The snare answers smaller and differently: the raster rows jolt sideways and a cyan window opens, the jaw stays shut.
      this.lastMinorAt = this.clockSec; this.minorAttacks++
      this.rowEnv.trigger(Math.min(1, 0.35 + 0.55 * strength), 0.02, 0.02, 0.18)
      this.hitEnv.trigger(0.45 * Math.min(1, strength + 0.3), 0.02, 0.01, 0.16)
      if (pressureWaves) this.openWindow(waveExtent * 0.7, 0.3 + 0.3 * strength, 2)
    }
    if (dropEdge) {
      this.flashEnv.trigger(Math.min(1, 0.5 + 0.5 * reactivity), 0.03, 0.08, 0.9)
      this.hitEnv.trigger(1, 0.02, 0.05, 0.4)
      if (!calm) {
        if (jawAttacks) { this.jawEnv.trigger(Math.min(1, 0.55 + 0.45 * strength), 0.06, 0.12, 0.55); this.thrustEnv.trigger(Math.min(1, 0.5 + 0.5 * strength), 0.05, 0.04, 0.6) }
        this.rowEnv.trigger(Math.min(1, 0.6 + 0.4 * strength), 0.03, 0.05, 0.5)
        if (pressureWaves) { this.triggerWave(1); for (let n = 0; n < 3; n++) this.openWindow(waveExtent, 0.7 + 0.3 * strength, n) }
        const gap = bitcrushRuptureGap(beatState.bpm)
        if (totalCorruption && reactivity > 0 && this.clockSec - this.lastRuptureAt >= gap) this.rupture()
      }
    }
    // Jaw Snap bites on its own schedule, rate limited like any other attack.
    if (this.pattern === 'jaw-snap' && active && !calm && jawAttacks && this.lastBeat != null) {
      const cycle = bitcrushJawCycle(beat, Math.max(0.1, number('raster-speed', 1, 0.25, 2)))
      if (this.lastJawPhase < BC_JAW_BITE_PHASE && cycle.phase >= BC_JAW_BITE_PHASE && sinceMinor >= bitcrushMinorGap(force) && reactivity > 0) {
        this.lastMinorAt = this.clockSec; this.minorAttacks++
        if (pressureWaves) { this.triggerWave(0.55 * (0.4 + 0.6 * force)); this.openWindow(waveExtent, 0.5 + 0.4 * force, (this.minorAttacks & 1) ? 0 : 2) }
      }
      this.lastJawPhase = cycle.phase
    } else this.lastJawPhase = 0

    // ── Charge and the break / respawn timeline ─────────────────────────────────────────────────
    const chargeIntensity = number('charge-intensity', 0.55)
    const chargeTarget = clamp01(this.signals.build * (0.35 + 1.2 * chargeIntensity)) * this.engage * reactivity
    this.charge += (chargeTarget - this.charge) * blend(4)
    const respawnSpeed = number('respawn-speed', 1, 0.5, 1.75)
    this.stateT += stepSec
    if (this.state === 'break' && this.stateT >= BREAK_RISE + BREAK_HOLD) { this.state = 'respawn'; this.stateT = 0 }
    if (this.state === 'respawn' && this.stateT >= 2.4 / respawnSpeed) { this.state = 'assembled'; this.stateT = 0 }
    if (this.state === 'break') { this.fractureValue = BURST_LEVEL * smooth(this.stateT / BREAK_RISE); this.assembleValue = 1 }
    else if (this.state === 'respawn') {
      const duration = 2.4 / respawnSpeed
      this.fractureValue = BURST_LEVEL * (1 - smooth(this.stateT / (duration * 0.55))); this.assembleValue = smooth((this.stateT - 0.1 * duration) / (0.9 * duration))
    } else { this.fractureValue = 0; this.assembleValue = 1 }

    const jaw = this.jawEnv.step(stepSec), thrust = this.thrustEnv.step(stepSec), rowKick = this.rowEnv.step(stepSec), hit = this.hitEnv.step(stepSec), flash = this.flashEnv.step(stepSec)
    if (this.state === 'assembled' || this.state === 'charge' || this.state === 'attack') {
      this.state = jaw + rowKick > 0.08 ? 'attack' : this.charge > 0.25 ? 'charge' : 'assembled'
    }
    if (this.engage < 0.02 && this.state !== 'break' && this.state !== 'respawn') this.state = 'dormant'
    for (let i = 0; i < BC_WINDOWS; i++) if (this.winAge[i]! < 90) this.winAge[i] = Math.min(99, this.winAge[i]! + stepSec)
    for (let i = 0; i < BC_WAVES; i++) if (this.input.waveAge[i]! < 90) this.input.waveAge[i] = Math.min(99, this.input.waveAge[i]! + stepSec)

    // ── The field ──────────────────────────────────────────────────────────────────────────────
    const input = this.input
    Object.assign(input, {
      pattern: this.pattern, beat, seconds: this.clockSec, engage: this.engage,
      rowDisplacement: number('row-displacement', 0.45), rasterSpeed: number('raster-speed', 1, 0.25, 2), motion: number('motion', 0.65),
      fractureExtent: number('fracture-extent', 0.65), coreGlow: number('core-glow', 0.62), groundResponse: number('ground-response', 0.55),
      worldSignal: number('world-signal', 0.55), packetDensity: number('packet-density', 0.55), chargeIntensity, jawAttacks, totalCorruption, pressureWaves,
      sub: this.signals.sub, bass: this.signals.bass, mid: this.signals.mid, high: this.signals.high, energy: this.signals.energy, build: this.signals.build,
      charge: this.charge, jaw, thrust, rowKick, fracture: this.fractureValue, assemble: this.assembleValue, flash, hit,
    })
    const target = bitcrushField(input, this.target)
    this.applyNotes(frame, active || paused)
    this.applyScore(jawAttacks)

    const fast = blend(30), pose = blend(18 - 11 * this.morph), slow = blend(10 - 4 * this.morph), field = this.field
    const ease = (current: Float32Array, next: Float32Array, amount: number) => { for (let i = 0; i < current.length; i++) current[i] = current[i]! + (next[i]! - current[i]!) * amount }
    ease(field.off, target.off, pose); ease(field.rot, target.rot, pose); ease(field.scale, target.scale, pose); ease(field.elong, target.elong, pose)
    ease(field.glow, target.glow, fast); ease(field.tint, target.tint, fast)
    ease(field.rowShift, target.rowShift, pose); ease(field.rowScan, target.rowScan, fast); ease(field.rowPush, target.rowPush, pose)
    // Fragments follow closed curves and wrap; easing their position would drag them across the scene, so only their size eases.
    field.fragPos.set(target.fragPos); field.fragRot.set(target.fragRot); ease(field.fragScale, target.fragScale, fast); field.fragGlow.set(target.fragGlow)
    ease(field.railLevel, target.railLevel, fast); ease(field.pylon, target.pylon, fast)
    field.waveRadius.set(target.waveRadius); field.waveLevel.set(target.waveLevel)
    for (const key of ['eyes', 'core', 'lattice', 'mouthHot', 'floor', 'stripGain', 'packets'] as const) field[key] += (target[key] - field[key]) * (key === 'eyes' ? fast : slow)
    field.flash += (target.flash - field.flash) * fast
    for (const key of ['jawAngle', 'jawThrust', 'mouthOpen'] as const) field[key] += (target[key] - field[key]) * fast
    field.broken = target.broken

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** A full rupture: the shell leaves, then the idol respawns. At most one per qualifying drop. */
  private rupture() {
    this.ruptures++; this.lastRuptureAt = this.clockSec
    this.state = 'break'; this.stateT = 0
    this.jawEnv.trigger(1, 0.05, BREAK_HOLD, 0.8)
  }

  private triggerWave(strength: number) {
    let slot = 0
    for (let i = 1; i < BC_WAVES; i++) if (this.input.waveAge[i]! > this.input.waveAge[slot]!) slot = i
    this.input.waveAge[slot] = 0; this.input.waveStrength[slot] = strength; this.waveCount++
  }

  /** Opens a pressure window in front of the jaw, if fewer than the cap are already open (no queue). */
  private openWindow(extent: number, strength: number, role: number) {
    const cap = Math.min(BC_WINDOWS, 1 + Math.round(clamp01(extent) * 5))
    let open = 0, free = -1
    for (let i = 0; i < BC_WINDOWS; i++) { if (this.winAge[i]! < this.winLife[i]!) open++; else if (free < 0) free = i }
    if (open >= cap || free < 0) return
    const n = this.windowCount++
    this.winAge[free] = 0; this.winLife[free] = 0.9 + 0.6 * bcHash(n, 71)
    this.winX[free] = (bcHash(n, 72) - 0.5) * 7; this.winY[free] = 1.9 + bcHash(n, 73) * 3.4
    this.winW[free] = (2.8 + bcHash(n, 74) * 2.2) * (0.75 + 0.5 * clamp01(extent)); this.winH[free] = 2.2 + bcHash(n, 75) * 1.8
    this.winRole[free] = role % 3; this.winStrength[free] = clamp01(strength)
  }

  /** Loaded-file notes, when available: a sounding pitch class holds its raster rows and a pylon for exactly as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    this.held.fill(0)
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const pc = ((Math.round(note.midi) % 12) + 12) % 12
      this.held[pc] = Math.max(this.held[pc]!, Math.max(0.6, Math.min(1, note.strength)))
    }
    const t = this.target
    for (let pc = 0; pc < 12; pc++) {
      const level = this.held[pc]! * this.engage
      if (level <= 0) continue
      const row = Math.min(BC_ROWS - 1, Math.floor(pc * BC_ROWS / 12))
      t.rowScan[row] = Math.max(t.rowScan[row]!, level)
      if (row + 1 < BC_ROWS) t.rowScan[row + 1] = Math.max(t.rowScan[row + 1]!, level * 0.6)
      const pylon = Math.min(BC_PYLONS - 1, Math.floor(pc * BC_PYLONS / 12))
      t.pylon[pylon] = Math.max(t.pylon[pylon]!, level)
    }
  }

  private applyScore(jawAttacks: boolean) {
    const score = this.musical
    if (!score) return
    const t = this.target, level = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const floor = score.rest ? 0.15 : 0.45
    for (let r = 0; r < BC_ROWS; r++) t.rowScan[r] = Math.min(1.6, t.rowScan[r]! * floor + level(`row:${r}`))
    for (let k = 0; k < BC_RAILS; k++) t.railLevel[k] = Math.min(1.6, t.railLevel[k]! * floor + level(`rail:${k}`))
    for (let k = 0; k < BC_PYLONS; k++) t.pylon[k] = Math.min(1.6, t.pylon[k]! * floor + level(`pylon:${k}`))
    t.eyes = Math.min(1.6, t.eyes + level('eyes') * 0.5)
    t.core = Math.min(1.6, t.core + level('core') * 0.6)
    t.floor = Math.min(1, t.floor + level('floor'))
    if (jawAttacks) t.jawAngle = Math.max(t.jawAngle, level('jaw') * 0.3)
  }
}

