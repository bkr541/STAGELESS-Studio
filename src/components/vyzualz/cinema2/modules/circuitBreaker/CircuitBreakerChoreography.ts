import { CIRCUIT_CHIPS, circuitBoard, circuitHash, type CircuitBoard } from './CircuitBreakerBoard'

export const CIRCUIT_PATTERNS = Object.freeze([
  { value: 'corner-surge', label: 'Corner Surge' },
  { value: 'chip-relay', label: 'Chip Relay' },
  { value: 'cross-traffic', label: 'Cross Traffic' },
  { value: 'satellite-burst', label: 'Satellite Burst' },
  { value: 'perimeter-loop', label: 'Perimeter Loop' },
  { value: 'core-return', label: 'Core Return' },
  { value: 'short-circuit', label: 'Short Circuit' },
  { value: 'full-breaker', label: 'Full Breaker' },
] as const)
export type CircuitPattern = typeof CIRCUIT_PATTERNS[number]['value']
export const CIRCUIT_PATTERN_IDS = Object.freeze(CIRCUIT_PATTERNS.map(p => p.value)) as readonly CircuitPattern[]

/**
 * One traveling signal on one bus. `+` runs from the bus's `from` end to its `to` end, `-` the other way; `after` delays it (in run
 * lengths) so a signal can continue onto the next bus.
 */
export interface CircuitLeg { bus: string; dir: 1 | -1; after: number; strength: number }
const leg = (code: string, after = 0, strength = 1): CircuitLeg => ({ bus: code.slice(1), dir: code[0] === '+' ? 1 : -1, after, strength })

/**
 * Each program is a list of steps; every musical pulse plays the next one. Legs are listed most important first, because Route Density
 * trims from the end. Origins are deliberately spread over the board: edge ports, satellite chips, pads, and only sometimes the processor.
 */
export const CIRCUIT_PROGRAMS: Readonly<Record<Exclude<CircuitPattern, 'short-circuit'>, readonly (readonly CircuitLeg[])[]>> = {
  // From opposite board corners inward to the satellite chips.
  'corner-surge': [
    [leg('-nw-top'), leg('-se-right'), leg('-nw-left'), leg('-se-bottom'), leg('+corner-tl'), leg('+corner-br'), leg('-cpu-nw', 0.65, 0.8), leg('-cpu-se', 0.65, 0.8)],
    [leg('-ne-right'), leg('-sw-bottom'), leg('-ne-top'), leg('-sw-left'), leg('+corner-tr'), leg('+corner-bl'), leg('-cpu-ne', 0.65, 0.8), leg('-cpu-sw', 0.65, 0.8)],
    [leg('-nw-left'), leg('-sw-left'), leg('-nw-top'), leg('-sw-bottom'), leg('+corner-tl'), leg('+corner-bl'), leg('+nw-sw', 0.7, 0.8)],
    [leg('-ne-right'), leg('-se-right'), leg('-ne-top'), leg('-se-bottom'), leg('+corner-tr'), leg('+corner-br'), leg('+ne-se', 0.7, 0.8)],
  ],
  // A signal handed from chip to chip around the board.
  'chip-relay': [
    [leg('+nw-ne'), leg('+ne-top', 0.75, 0.8), leg('+ne-right', 0.75, 0.8)],
    [leg('+ne-se'), leg('+se-right', 0.75, 0.8), leg('+se-bottom', 0.75, 0.8)],
    [leg('-sw-se'), leg('+sw-bottom', 0.75, 0.8), leg('+sw-left', 0.75, 0.8)],
    [leg('-nw-sw'), leg('+nw-left', 0.75, 0.8), leg('+nw-top', 0.75, 0.8)],
    [leg('-cpu-nw'), leg('+cpu-se', 0.8), leg('+cpu-top-ring', 0.8, 0.6)],
    [leg('-cpu-sw'), leg('+cpu-ne', 0.8), leg('+cpu-bottom-box', 0.8, 0.6)],
  ],
  // Whole-board lanes: in one side and out the other, then top to bottom, then back.
  'cross-traffic': [
    [leg('-nw-left'), leg('-sw-left'), leg('-cpu-left'), leg('+nw-ne', 0.4), leg('+sw-se', 0.4), leg('+cpu-right', 0.7), leg('+ne-right', 0.9), leg('+se-right', 0.9)],
    [leg('-nw-top'), leg('-ne-top'), leg('-cpu-top'), leg('+nw-sw', 0.4), leg('+ne-se', 0.4), leg('+cpu-bottom', 0.7), leg('+sw-bottom', 0.9), leg('+se-bottom', 0.9)],
    [leg('-ne-right'), leg('-se-right'), leg('-cpu-right'), leg('-nw-ne', 0.4), leg('-sw-se', 0.4), leg('+cpu-left', 0.7), leg('+nw-left', 0.9), leg('+sw-left', 0.9)],
    [leg('-sw-bottom'), leg('-se-bottom'), leg('-cpu-bottom'), leg('-nw-sw', 0.4), leg('-ne-se', 0.4), leg('+cpu-top', 0.7), leg('+nw-top', 0.9), leg('+ne-top', 0.9)],
  ],
  // One chip at a time fires down everything it is wired to.
  'satellite-burst': [
    [leg('+ne-right'), leg('+ne-top'), leg('-cpu-ne'), leg('-nw-ne'), leg('+ne-se')],
    [leg('+sw-left'), leg('+sw-bottom'), leg('-cpu-sw'), leg('+sw-se'), leg('-nw-sw')],
    [leg('+cpu-top'), leg('+cpu-bottom'), leg('+cpu-left'), leg('+cpu-right'), leg('+cpu-top-ring'), leg('+cpu-bottom-box')],
    [leg('+nw-left'), leg('+nw-top'), leg('-cpu-nw'), leg('+nw-ne'), leg('+nw-sw')],
    [leg('+se-right'), leg('+se-bottom'), leg('-cpu-se'), leg('-sw-se'), leg('-ne-se')],
  ],
  // Clockwise around the outside; the processor never takes part.
  'perimeter-loop': [
    [leg('+nw-ne'), leg('+corner-tl'), leg('+ne-top', 0.6), leg('-corner-tr', 0.8)],
    [leg('+ne-se'), leg('+ne-right'), leg('-se-right', 0.6), leg('+corner-br', 0.8)],
    [leg('-sw-se'), leg('+se-bottom'), leg('-sw-bottom', 0.6), leg('-corner-bl', 0.8)],
    [leg('-nw-sw'), leg('+sw-left'), leg('-nw-left', 0.6), leg('-corner-tl', 0.8)],
  ],
  // Signals collected from the outside into the processor.
  'core-return': [
    [leg('-cpu-top'), leg('-cpu-bottom'), leg('-cpu-top-ring', 0.4, 0.8)],
    [leg('-nw-top'), leg('-se-right'), leg('-cpu-nw', 0.7), leg('-cpu-se', 0.7), leg('-nw-left'), leg('-se-bottom')],
    [leg('-cpu-left'), leg('-cpu-right'), leg('-cpu-bottom-box', 0.4), leg('-cpu-top-ring', 0.4)],
    [leg('-ne-right'), leg('-sw-bottom'), leg('-cpu-ne', 0.7), leg('-cpu-sw', 0.7), leg('-ne-top'), leg('-sw-left')],
  ],
  // Everything trips at once, each bus from its own end.
  'full-breaker': [
    [leg('-nw-left'), leg('-ne-right'), leg('-sw-left'), leg('-se-right'), leg('-nw-top'), leg('-ne-top'), leg('-sw-bottom'), leg('-se-bottom'), leg('-cpu-top'), leg('-cpu-bottom'), leg('+corner-tl'), leg('+corner-tr'), leg('+corner-bl'), leg('+corner-br'), leg('-cpu-left'), leg('-cpu-right')],
    [leg('+nw-ne'), leg('-sw-se'), leg('+ne-se'), leg('-nw-sw'), leg('-cpu-nw'), leg('-cpu-ne'), leg('-cpu-sw'), leg('-cpu-se'), leg('+nw-left'), leg('+ne-right'), leg('+sw-left'), leg('+se-right'), leg('-cpu-top-ring'), leg('-cpu-bottom-box')],
    [leg('+nw-top'), leg('+ne-top'), leg('+sw-bottom'), leg('+se-bottom'), leg('+cpu-nw'), leg('+cpu-ne'), leg('+cpu-sw'), leg('+cpu-se'), leg('+cpu-top'), leg('+cpu-bottom'), leg('-corner-tl'), leg('-corner-tr'), leg('-corner-bl'), leg('-corner-br'), leg('+nw-sw'), leg('-ne-se')],
  ],
}

export interface CircuitEvents { kick: boolean; snare: boolean; beat: boolean; downbeat: boolean; bar: boolean; phrase: boolean; section: boolean; drop: boolean }
export const CIRCUIT_NO_EVENTS: Readonly<CircuitEvents> = Object.freeze({ kick: false, snare: false, beat: false, downbeat: false, bar: false, phrase: false, section: false, drop: false })
export interface CircuitSignals { energy: number; bass: number; mid: number; high: number; vocal: number; transient: number; build: number; kickAvailable: boolean }
export const CIRCUIT_SILENT_SIGNALS: Readonly<CircuitSignals> = Object.freeze({ energy: 0, bass: 0, mid: 0, high: 0, vocal: 0, transient: 0, build: 0, kickAvailable: false })
export interface CircuitControls { master: number; speed: number; length: number; density: number; dropIntensity: number; flicker: number }
export const CIRCUIT_DEFAULT_CONTROLS: Readonly<CircuitControls> = Object.freeze({ master: 1, speed: 0.5, length: 0.5, density: 0.65, dropIntensity: 1, flicker: 0.1 })

export interface CircuitStepInput {
  beat: number
  dtSec: number
  pattern: CircuitPattern
  /** A track is playing and audible. When false the board idles. */
  active: boolean
  /** A silent stop: nothing new starts. */
  silent?: boolean
  events: Readonly<CircuitEvents>
  signals: Readonly<CircuitSignals>
  controls: Readonly<CircuitControls>
}

interface Run { path: number; dir: 1 | -1; start: number; fill: number; hold: number; drain: number; strength: number }

/** Floats per path in `light`: two lit intervals as (lo, hi, intensity), padded to two RGBA texels. */
export const CIRCUIT_LIGHT_STRIDE = 8
/** Floats per chip in `chips`: frame, micro traces, dot grid, die fill. */
export const CIRCUIT_CHIP_STRIDE = 4
const MAX_RUNS = 600
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) * 0.4 + t * 0.6 }

/** Beats one signal takes to fill, hold and drain at the given controls. */
export function circuitRunShape(controls: Pick<CircuitControls, 'speed' | 'length'>): { fill: number; hold: number; drain: number } {
  const pace = 1 / (0.5 + controls.speed)
  return { fill: 0.4 * pace, hold: (0.02 + 0.4 * controls.length) * pace, drain: 0.36 * pace }
}

export class CircuitBreakerChoreography {
  readonly light: Float32Array
  readonly chips = new Float32Array(CIRCUIT_CHIPS.length * CIRCUIT_CHIP_STRIDE)
  private runs: Run[] = []
  private readonly flare = new Float32Array(CIRCUIT_CHIPS.length)
  private step_ = 0
  private reverse = false
  private pattern: CircuitPattern | null = null
  private accent = 0
  private bars = 0
  private idleSlot: number | null = null
  private halfBeat: number | null = null

  constructor(private readonly board: CircuitBoard = circuitBoard(), private readonly seed = 7) {
    this.light = new Float32Array(board.paths.length * CIRCUIT_LIGHT_STRIDE)
  }

  reset(): void {
    this.runs = []; this.light.fill(0); this.chips.fill(0); this.flare.fill(0)
    this.step_ = 0; this.reverse = false; this.pattern = null; this.accent = 0; this.bars = 0; this.idleSlot = null; this.halfBeat = null
  }

  /** The legs a program plays on its n-th pulse. */
  legs(pattern: CircuitPattern, step: number): readonly CircuitLeg[] {
    if (pattern !== 'short-circuit') {
      const program = CIRCUIT_PROGRAMS[pattern]
      return program[((step % program.length) + program.length) % program.length]!
    }
    // Scattered faults: a different seeded handful of buses, directions and offsets every pulse.
    const buses = this.board.buses
    return Array.from({ length: 9 }, (_, i) => {
      const at = Math.floor(circuitHash(this.seed + step * 31, i) * buses.length)
      return { bus: buses[at]!.id, dir: circuitHash(step, i + 101) < 0.5 ? 1 : -1, after: circuitHash(step, i + 211) * 0.7, strength: 0.9 }
    })
  }

  private launch(legs: readonly CircuitLeg[], beat: number, input: CircuitStepInput, strength: number, keep: number, speed = 1): void {
    const shape = circuitRunShape(input.controls)
    const fill = shape.fill / speed, hold = shape.hold / speed, drain = shape.drain / speed
    for (const item of legs.slice(0, Math.max(1, Math.round(legs.length * keep)))) {
      const bus = this.board.busIndex[item.bus]
      if (bus == null) continue
      const start = beat + item.after * fill
      for (const path of this.board.busPaths[bus]!) {
        // Neighbouring lanes trail each other very slightly, so a bundle reads as separate wires.
        this.runs.push({ path, dir: item.dir, start: start + circuitHash(path, 3) * 0.05, fill, hold, drain, strength: strength * item.strength })
      }
    }
    if (this.runs.length > MAX_RUNS) this.runs.splice(0, this.runs.length - MAX_RUNS)
  }

  step(input: Readonly<CircuitStepInput>): Float32Array {
    const { beat, events, signals, controls, active } = input
    const silent = input.silent === true
    const changed = this.pattern != null && this.pattern !== input.pattern
    if (changed) { this.runs = []; this.step_ = 0 }
    this.pattern = input.pattern
    const density = clamp(controls.density)
    const keep = (0.35 + 0.65 * density) * (1 - 0.3 * signals.vocal)
    const play = (strength: number, speed = 1) => {
      this.launch(this.legs(input.pattern, this.reverse ? -this.step_ - 1 : this.step_), beat, input, strength, keep, speed)
      this.step_++
    }
    if (active && !silent) {
      this.idleSlot = null
      if (events.phrase || events.section) this.reverse = !this.reverse
      if (events.bar) this.bars++
      if (events.downbeat) this.flare.fill(1)
      const pulse = signals.kickAvailable ? events.kick : events.beat
      // A new program shows at once, without waiting for the next hit.
      if (pulse || changed) play(0.78 + 0.22 * signals.energy)
      // A snare answers with a few short runs somewhere else on the board.
      if (events.snare && density > 0.05) {
        this.accent++
        this.launch(this.legs('short-circuit', 1000 + this.accent), beat, input, 0.55, 0.15 + 0.3 * density, 1.6)
      }
      // A climbing build adds off-beat runs.
      const half = Math.floor(beat * 2)
      if (signals.build > 0.55 && this.halfBeat != null && half !== this.halfBeat && half % 2 === 1) play(0.4 + 0.5 * signals.build, 1.5)
      this.halfBeat = half
      if (events.drop && controls.dropIntensity > 0) {
        CIRCUIT_PROGRAMS['full-breaker'].forEach((legs, i) => this.launch(legs, beat + i * 0.9, input, controls.dropIntensity, 1))
        this.flare.fill(1)
      }
    } else if (!silent) {
      // No track: the board mostly rests, with one dim signal now and then.
      const slot = Math.floor(beat / 4)
      if (slot !== this.idleSlot || changed) { this.idleSlot = slot; this.launch(this.legs(input.pattern, this.step_++), beat, input, 0.45, 0.3) }
      this.halfBeat = null
    }
    this.resolve(input)
    return this.light
  }

  private resolve({ beat, dtSec, controls, signals, active }: Readonly<CircuitStepInput>): void {
    const light = this.light
    light.fill(0)
    const master = clamp(controls.master)
    const arrive = new Float32Array(CIRCUIT_CHIPS.length)
    const tick = Math.floor(beat * 8)
    this.runs = this.runs.filter(run => beat < run.start + run.fill + run.hold + run.drain && beat > run.start - 8)
    for (const run of this.runs) {
      const age = beat - run.start
      if (age < 0) continue
      const head = ease(age / run.fill), tail = ease((age - run.fill - run.hold) / run.drain)
      if (head - tail < 0.002) continue
      const bus = this.board.buses[this.board.paths[run.path]!.bus]!
      let strength = run.strength * master
      const source = run.dir === 1 ? bus.from : bus.to, destination = run.dir === 1 ? bus.to : bus.from
      if (source) { const i = CIRCUIT_CHIPS.findIndex(c => c.id === source); arrive[i] = Math.max(arrive[i]!, strength * (1 - tail)) }
      if (destination && head > 0.97) { const i = CIRCUIT_CHIPS.findIndex(c => c.id === destination); arrive[i] = Math.max(arrive[i]!, strength * (1 - tail)) }
      if (controls.flicker > 0 && circuitHash(run.path + 17, tick) < controls.flicker * 0.45) strength *= 0.25
      const lo = run.dir === 1 ? tail : 1 - head, hi = run.dir === 1 ? head : 1 - tail
      // Keep the two strongest intervals on each wire.
      const base = run.path * CIRCUIT_LIGHT_STRIDE
      const slot = light[base + 2]! <= light[base + 5]! ? base : base + 3
      if (strength > light[slot + 2]!) { light[slot] = lo; light[slot + 1] = hi; light[slot + 2] = strength }
    }
    const decay = Math.exp(-Math.max(0, dtSec) * 5)
    const live = active ? master : 0
    for (let i = 0; i < CIRCUIT_CHIPS.length; i++) {
      this.flare[i] = this.flare[i]! * decay
      const flare = this.flare[i]! * live, hit = arrive[i]!
      const main = i === 0
      const at = i * CIRCUIT_CHIP_STRIDE
      // The processor always glows dimly, like the reference; satellites mostly wake when a signal leaves or reaches them.
      this.chips[at] = (main ? 0.5 : 0.1) + 0.5 * hit + 0.4 * flare
      // Micro traces change which group is lit on each bar.
      this.chips[at + 1] = (main ? 0.45 : 0.12) + 0.35 * hit + 0.35 * signals.transient * live
      this.chips[at + 2] = (main ? 0.25 : 0.06) + 0.3 * hit + 0.45 * signals.high * live + 0.3 * flare
      this.chips[at + 3] = (main ? 0.3 : 0.04) + 0.25 * signals.mid * live + 0.2 * hit + 0.25 * flare
    }
  }

  inspect() { return { activeRuns: this.runs.length, sequenceStep: this.step_, reversed: this.reverse, bars: this.bars } }
}
