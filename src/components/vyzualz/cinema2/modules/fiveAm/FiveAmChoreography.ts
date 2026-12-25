import { FIVE_AM_CELL_COUNT, FIVE_AM_ELEMENTS, FIVE_AM_ELEMENT_COUNT, FIVE_AM_ROOM, type FiveAmPattern, type FiveAmType } from './FiveAmDomain'

/**
 * The choreography of 5AM, evaluated for every emissive cell. A cell knows how far down the tunnel it is, so a run of light starts at
 * one end and travels the whole hall through every installation. The overhead bars lead; the side installations answer them.
 * Pure and allocation-free: the performance feeds it the clock, the audio signals and the runs the music has fired.
 */

/** Which part of the show a type belongs to. `back` is the architecture: windows, floor lines and end slits. */
export type FiveAmPart = 'overhead' | 'sides' | 'back'
export const FIVE_AM_PART: Readonly<Record<FiveAmType, FiveAmPart>> = {
  truss: 'overhead', bundle: 'overhead',
  column: 'sides', leaner: 'sides', aframe: 'sides', portal: 'sides', pendant: 'sides', edge: 'sides',
  window: 'back', floor: 'back', door: 'back',
}
/** How strongly a drop lights each type. */
const DROP_WEIGHT: Readonly<Record<FiveAmType, number>> = { column: 0.95, leaner: 0.9, aframe: 0.95, portal: 1, truss: 1, bundle: 1, pendant: 0.95, edge: 0.9, window: 1, floor: 1, door: 1 }

const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
const frac = (v: number) => v - Math.floor(v)
const hash = (a: number, b: number) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/**
 * A run of light going down the tunnel: `phase` 0 to 1 takes its head from one end until its tail has left the other. `dir` 1 runs away
 * from the camera end, -1 toward it. The leading edge is sharp and the tail is `tail` of the hall long.
 */
export function fiveAmRun(t: number, phase: number, dir: 1 | -1, tail: number): number {
  if (phase < 0 || phase > 1) return 0
  const at = phase * (1 + tail), head = dir > 0 ? at : 1 - at, behind = (head - t) * dir
  return behind < 0 ? Math.max(0, 1 + behind / 0.025) : Math.max(0, 1 - behind / tail)
}

/** One run fired by the music. */
export interface FiveAmShot {
  born: number
  /** Beats it takes to travel the hall. */
  span: number
  dir: 1 | -1
  /** 0 marks an unused place. */
  gain: number
  part: 'overhead' | 'sides' | 'all'
  /** The side a `sides` run travels down. */
  side: -1 | 0 | 1
}
export const FIVE_AM_SHOT_COUNT = 10
/** Runs swap direction every two bars, so the show starts from one end and then from the other. */
export const fiveAmDirection = (beat: number): 1 | -1 => (((Math.floor(beat / 8) % 2) + 2) % 2 === 0 ? 1 : -1)

/** Turns the rising edge of each rhythm event into a run: kicks overhead, snares down one side then the other, downbeats everything. */
export class FiveAmShots {
  readonly list: FiveAmShot[] = Array.from({ length: FIVE_AM_SHOT_COUNT }, () => ({ born: 0, span: 1, dir: 1, gain: 0, part: 'overhead', side: 0 }))
  private next = 0
  private snares = 0
  private readonly high = { kick: false, snare: false, downbeat: false }

  reset() {
    for (const shot of this.list) shot.gain = 0
    this.next = 0; this.snares = 0; this.high.kick = this.high.snare = this.high.downbeat = false
  }

  private rose(name: 'kick' | 'snare' | 'downbeat', value: number) {
    const above = value > 0.2, rose = above && !this.high[name]
    this.high[name] = above
    return rose
  }

  private fire(born: number, span: number, dir: 1 | -1, gain: number, part: FiveAmShot['part'], side: -1 | 0 | 1) {
    const shot = this.list[this.next]!
    this.next = (this.next + 1) % FIVE_AM_SHOT_COUNT
    shot.born = born; shot.span = span; shot.dir = dir; shot.gain = gain; shot.part = part; shot.side = side
  }

  update(signals: { kick: number; snare: number; downbeat: number; energy: number; vocal: number }, beat: number) {
    // Quieter passages and vocals send softer runs.
    const weight = (0.7 + 0.3 * clamp01(signals.energy)) * (1 - 0.35 * clamp01(signals.vocal))
    const dir = fiveAmDirection(beat)
    if (this.rose('downbeat', signals.downbeat)) this.fire(beat, 2, dir, weight, 'all', 0)
    if (this.rose('kick', signals.kick)) this.fire(beat, 1.5, dir, 0.95 * weight, 'overhead', 0)
    if (this.rose('snare', signals.snare)) this.fire(beat, 1, dir > 0 ? -1 : 1, 0.85 * weight, 'sides', this.snares++ % 2 === 0 ? -1 : 1)
  }
}

export interface FiveAmInput {
  pattern: FiveAmPattern
  /** Absolute beat position of the shared clock. */
  beat: number
  /** Beats as the choreography has travelled them: the same clock, running faster through a build. */
  travel: number
  bass: number; mid: number; high: number; energy: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; bar: number; phrase: number; drop: number
  /** 0 with no music source, 1 with one. */
  engage: number
  shots?: readonly FiveAmShot[]
}

export interface FiveAmField {
  /** Brightness of every emissive cell, 0 to 1, element after element. */
  cell: Float32Array
  /** Brightness of each element as a whole (its panel, light pool and share of the room light). */
  level: Float32Array
  /** Whole-room flash for a drop. */
  flash: number
  /** The blinders that open into the haze on a drop and, more softly, at a new phrase. */
  blinder: number
}

export function createFiveAmField(): FiveAmField {
  return { cell: new Float32Array(FIVE_AM_CELL_COUNT), level: new Float32Array(FIVE_AM_ELEMENT_COUNT), flash: 0, blinder: 0 }
}

/** Where each element's cells start in the cell arrays. */
export const FIVE_AM_CELL_START: readonly number[] = (() => {
  let at = 0
  return FIVE_AM_ELEMENTS.map(e => { const start = at; at += e.cells.length; return start })
})()

const along = (x: number) => clamp01((x - FIVE_AM_ROOM.xMin) / (FIVE_AM_ROOM.xMax - FIVE_AM_ROOM.xMin))
/** How far down the tunnel each cell is, 0 at the camera end. */
export const FIVE_AM_CELL_T: Float32Array = Float32Array.from(FIVE_AM_ELEMENTS.flatMap(e => e.cells.map(c => along(c.position[0]))))

/** `u` and `k` are the cell's place along its element: as a fraction, and counted from the first cell. */
interface Point { readonly t: number; readonly slot: number; readonly type: FiveAmType; readonly part: FiveAmPart; readonly side: -1 | 1; readonly id: number; readonly u: number; readonly k: number }

/** Every other square of a gate, swapping twice a beat. */
const gateChecker = (input: FiveAmInput, p: Point) => (p.k + Math.floor(input.beat * 2)) % 2 === 0

/**
 * The squares of the portal gates. `u` runs round the frame from one foot to the other and `climb` from either foot (0) to the middle
 * of the top (1). Every pattern moves the squares its own way, so a gate never lights as one bar.
 */
function gate(input: FiveAmInput, p: Point): number {
  const { beat } = input, { t, u, k } = p
  const climb = 1 - Math.abs(2 * u - 1)
  const bass = clamp01(input.bass), energy = clamp01(input.energy), high = clamp01(input.high), kick = clamp01(input.kick), snare = clamp01(input.snare)
  const dir = fiveAmDirection(beat), barPos = frac(beat / 4)
  switch (input.pattern) {
    case 'breath': {
      // A slow ripple climbing both sides to the top, deeper with the bass.
      const ripple = 0.5 + 0.5 * Math.sin((climb * 1.5 - input.travel / 4) * Math.PI * 2)
      return 0.04 + (0.16 + 0.34 * bass) * ripple * ripple + 0.3 * fiveAmRun(t, frac(input.travel / 8), dir, 0.55)
    }
    case 'chase': {
      // A head of light laps the frame, further round in each gate down the hall. The bass fills the sides like a level meter,
      // and the tunnel's run lights alternate squares hard as it passes.
      const behind = frac(input.travel / 2 - t - (dir > 0 ? u : 1 - u)), head = Math.max(0, 1 - behind * 3.5)
      const passing = fiveAmRun(t, frac(input.travel / 2 - 0.125), dir, 0.2)
      const meter = climb <= bass * 0.8 ? 0.35 + 0.45 * passing : 0
      return Math.max(0.04 + 0.9 * head * (0.5 + 0.5 * energy), meter, passing * (k % 2 === 0 ? 0.85 : 0.3))
    }
    case 'converge': {
      // Both sides fill from the floor and meet in the middle of the top on the last beat of the bar.
      const above = climb - barPos * 1.15
      return above > 0 ? 0.03 : above > -0.14 ? 0.95 : 0.14 + 0.25 * kick
    }
    case 'split': {
      // One half of the frame at a time, changing over on the beat.
      const active = (u < 0.5) === (Math.floor(beat) % 2 === 0), even = gateChecker(input, p)
      if (active) return even ? 0.55 + 0.4 * energy : 0.22
      return even ? 0.03 + 0.4 * snare : 0.03
    }
    case 'rehit': {
      // The one hit of the bar breaks up square by square as it dies.
      const since = barPos - (dir > 0 ? t : 1 - t) * 0.07
      if (since < 0 || since >= 0.3) return 0
      return Math.exp(-since * 9) * (hash(k, Math.floor(beat / 4)) < 1 - since * 2.5 ? 0.95 : 0.15)
    }
    case 'starfield':
      return hash(p.id, Math.floor(input.travel * 4)) < 0.08 + 0.32 * energy + 0.25 * high ? 0.9 : 0.03
    case 'flood':
      return (gateChecker(input, p) ? 1 : 0.45) * (1 - 0.2 * frac(beat))
  }
}

/** Brightness of one point of the rig in the chosen pattern, before the music's runs, the build and the drop. */
function programme(input: FiveAmInput, p: Point): number {
  const { beat } = input, { t, type, part, side } = p
  if (type === 'portal') return gate(input, p)
  const bass = clamp01(input.bass), energy = clamp01(input.energy), high = clamp01(input.high), kick = clamp01(input.kick), snare = clamp01(input.snare)
  const dir = fiveAmDirection(beat), barPos = frac(beat / 4)
  // Breakdowns leave the overhead lines leading and pull the sides back.
  const sides = 0.4 + 0.6 * energy
  switch (input.pattern) {
    case 'breath': {
      const swell = fiveAmRun(t, frac(input.travel / 8), dir, 0.55)
      if (type === 'truss') return 0.07 + 0.6 * swell + 0.12 * bass
      if (type === 'bundle') return 0.28 * swell
      if (type === 'pendant') return 0.08 + 0.12 * (0.5 + 0.5 * Math.sin(input.travel * Math.PI * 0.5 + t * 9))
      if (type === 'window') return 0.06 + 0.1 * swell
      return 0.2 * swell
    }
    case 'chase': {
      const phase = frac(input.travel / 2)
      if (part === 'overhead') return 0.16 + 0.12 * high + fiveAmRun(t, phase, dir, 0.26) * (0.72 + 0.28 * kick)
      // The sides answer the overhead front a quarter beat behind it.
      const answer = fiveAmRun(t, frac(input.travel / 2 - 0.125), dir, 0.2)
      if (type === 'pendant') return 0.14 + 0.5 * bass * sides + 0.4 * answer
      if (type === 'window') return 0.05 + 0.6 * snare + 0.2 * answer
      if (type === 'floor') return 0.04 + 0.6 * answer
      if (type === 'door') return 0.12 + 0.75 * answer
      return 0.02 + 0.85 * answer * sides
    }
    case 'converge': {
      // Two fronts leave both ends together and meet in the middle on the last beat of the bar.
      const meet = (lag: number, tail: number) => {
        const reach = Math.max(0, barPos - lag) * 0.5 * (1 + tail) / (1 - lag)
        return Math.max(fiveAmRun(t, reach / (1 + tail), 1, tail), fiveAmRun(t, reach / (1 + tail), -1, tail))
      }
      if (part === 'overhead') return 0.08 + meet(0, 0.3) * (0.75 + 0.25 * kick)
      if (type === 'door' || type === 'window') return 0.1 + 0.6 * barPos * barPos + 0.3 * snare
      return 0.02 + 0.85 * meet(0.1, 0.18) * sides
    }
    case 'split': {
      const active = side === (Math.floor(beat) % 2 === 0 ? -1 : 1), run = fiveAmRun(t, frac(input.travel), dir, 0.5)
      if (part === 'overhead') return active ? 0.3 + 0.7 * run : 0.05
      if (type === 'pendant') return 0.12 + 0.6 * bass
      if (type === 'window') return active ? 0.4 * snare + 0.15 : 0
      return active ? (0.14 + 0.75 * run) * sides : 0.03
    }
    case 'rehit': {
      // One hit a bar that sweeps the hall in a fraction of a beat, then darkness with a few embers overhead.
      const since = barPos - (dir > 0 ? t : 1 - t) * 0.07
      if (since >= 0 && since < 0.3) return (part === 'overhead' ? 1 : 0.85) * Math.exp(-since * 9)
      const embers = hash(p.slot, Math.floor(beat)) < 0.03 + 0.15 * clamp01(input.build)
      return embers && part === 'overhead' ? 0.35 : 0
    }
    case 'starfield': {
      const density = (0.1 + 0.3 * energy + 0.15 * high) * (0.6 + fiveAmRun(t, frac(input.travel / 4), dir, 0.45))
      if (type === 'window') return snare > 0.4 ? 0.4 : 0
      if (type === 'door') return 0
      return hash(p.id, Math.floor(input.travel * 4)) < density ? (part === 'overhead' ? 0.95 : 0.6) : (part === 'overhead' ? 0.08 : 0.02)
    }
    case 'flood': {
      const pulse = 1 - 0.3 * frac(beat)
      const run = fiveAmRun(t, frac(input.travel), dir, 0.3)
      if (part === 'overhead') return 0.6 * pulse + 0.4 * Math.max(run, 0.4)
      if (type === 'window') return 0.85 + 0.15 * snare
      if (type === 'floor' || type === 'door') return 0.7 + 0.3 * run
      return 0.45 * pulse + 0.2 + 0.35 * fiveAmRun(t, frac(input.travel - 0.25), dir, 0.25)
    }
  }
}

/** Everything that acts on a point: the pattern, the runs the music fired, the build's charge and the drop. */
function point(input: FiveAmInput, p: Point): number {
  let v = programme(input, p)
  const { t, type, part, side, u, k } = p
  const gates = type === 'portal', climb = 1 - Math.abs(2 * u - 1), even = gates && gateChecker(input, p)
  if (input.shots && input.pattern !== 'rehit') {
    const strength = input.pattern === 'breath' ? 0.5 : 1
    for (const shot of input.shots) {
      if (shot.gain <= 0) continue
      if (shot.part === 'overhead' && part !== 'overhead') continue
      if (shot.part === 'sides' && (part !== 'sides' || (side !== shot.side && !gates))) continue
      if (shot.part === 'all' && (type === 'window' || type === 'pendant')) continue
      // A run through a gate lights every other square fully, so it does not flatten the frame into one bar.
      v = Math.max(v, shot.gain * strength * fiveAmRun(t, (input.beat - shot.born) / shot.span, shot.dir, 0.14) * (gates && !even ? 0.35 : 1))
    }
  }
  // The drums land on the gates' squares too: the kick across the top, the snare on every other square up the sides.
  if (gates && input.pattern !== 'rehit' && input.pattern !== 'breath') {
    if (climb > 0.7) v = Math.max(v, 0.85 * clamp01(input.kick) * (even ? 1 : 0.5))
    else if (k % 2 === 0) v = Math.max(v, 0.65 * clamp01(input.snare))
  }
  // A build charges the tunnel from the far end toward the camera, in stripes that speed up as it rises; the gates fill from the floor.
  const build = clamp01(input.build)
  if (build > 0.02) {
    if (gates) { if (climb <= build) v = Math.max(v, build * (frac(k * 0.5 + input.travel * 2) < 0.5 ? 0.85 : 0.15)) }
    else if (t >= 1 - build * 1.05 && (part === 'overhead' || type === 'column' || type === 'floor'))
      v = Math.max(v, build * (frac(t * 11 + input.travel) < 0.5 ? 0.8 : 0.12))
  }
  // Vocals bring up the soft architecture.
  if (type === 'window' || type === 'edge') v = Math.max(v, 0.35 * clamp01(input.vocal))
  // A drop lights every type, whatever the pattern; on the gates it strobes in a checkerboard.
  return clamp01(Math.max(v, clamp01(input.drop) * DROP_WEIGHT[type] * (gates && !even ? 0.55 : 1)))
}

/** Element brightness from its cells: mostly the average, partly the brightest, so a run crossing a long bar still lights the room. */
export function fiveAmLevels(field: FiveAmField) {
  for (const e of FIVE_AM_ELEMENTS) {
    if (!e.cells.length) continue
    const start = FIVE_AM_CELL_START[e.slot]!
    let sum = 0, peak = 0
    for (let i = start; i < start + e.cells.length; i++) { const v = field.cell[i]!; sum += v; if (v > peak) peak = v }
    field.level[e.slot] = sum / e.cells.length * 0.6 + peak * 0.4
  }
}

/**
 * The pure field: what every cell wants to be at this instant. With no music (`engage` 0) every value is exactly zero, so the hall
 * rests at its ambient visibility. Allocation-free when given `out`.
 */
export function fiveAmField(input: FiveAmInput, out: FiveAmField = createFiveAmField()): FiveAmField {
  const engage = clamp01(input.engage)
  const p = { t: 0, slot: 0, type: 'truss' as FiveAmType, part: 'overhead' as FiveAmPart, side: 1 as -1 | 1, id: 0, u: 0, k: 0 }
  let i = 0
  for (const e of FIVE_AM_ELEMENTS) {
    p.slot = e.slot; p.type = e.type; p.part = FIVE_AM_PART[e.type]; p.side = e.side
    if (!e.cells.length) { p.t = e.t; p.id = FIVE_AM_CELL_COUNT + e.slot; out.level[e.slot] = point(input, p) * engage; continue }
    for (let c = 0; c < e.cells.length; c++, i++) { p.t = FIVE_AM_CELL_T[i]!; p.id = i; p.u = e.cells[c]!.u; p.k = c; out.cell[i] = point(input, p) * engage }
  }
  fiveAmLevels(out)
  out.flash = clamp01(input.drop) * engage
  out.blinder = Math.max(clamp01(input.drop), clamp01(input.phrase) * 0.5) * engage
  return out
}
