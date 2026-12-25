import {
  DEADLOCK_ARMS, DEADLOCK_ARM_CELLS, DEADLOCK_BAY_Z, DEADLOCK_CELL_COUNT, DEADLOCK_FAN_COUNT, DEADLOCK_FAN_Y, DEADLOCK_ROOM, DEADLOCK_TRIM_COUNT, DEADLOCK_WALLS,
  type DeadlockPattern,
} from './DeadlockDomain'

/**
 * DEADLOCK's choreography: what each light does at a moment of the music. The fixtures are the four bars of the X, the LED ring of
 * each of the 28 wall fans and the bulb on its hub, the 14 amber LED sections between them and three rear spotlights. The patterns work with position along
 * each bar, the bays from front to back, the two rows and walls, where the side lights aim, and pulses of light down the chamber.
 */
export const DEADLOCK_WAVE_COUNT = 4

/** A pulse of light travelling along the chamber: `dir` 1 runs from the rear wall toward the camera, -1 runs back to the wall. */
export interface DeadlockWave { born: number; span: number; dir: 1 | -1; gain: number }

export interface DeadlockInput {
  pattern: DeadlockPattern
  /** Absolute beat position of the shared clock. */
  beat: number
  bass: number; high: number; energy: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; drop: number
  /** 0 with no music source, 1 with one. */
  engage: number
  /** Which side the latest snare belongs to: 1 is screen left, -1 screen right. */
  snareSide: 1 | -1
}

export interface DeadlockField {
  /** Brightness of each segment of the X, arm after arm, from the core outward. */
  cell: Float32Array
  /** Brightness of each fan's LED ring, hub bulb and of each LED section, numbered as the fans and sections are (`DeadlockDomain`). */
  ring: Float32Array
  bulb: Float32Array
  trim: Float32Array
  /** Strength of the three rear lights relative to the level of the music: core, screen left, screen right. */
  core: number; left: number; right: number
  /** How far the side lights' aim is raised and pushed back, in metres. */
  leftLift: number; rightLift: number; leftPush: number; rightPush: number
}

export function createDeadlockField(): DeadlockField {
  return { cell: new Float32Array(DEADLOCK_CELL_COUNT), ring: new Float32Array(DEADLOCK_FAN_COUNT), bulb: new Float32Array(DEADLOCK_FAN_COUNT), trim: new Float32Array(DEADLOCK_TRIM_COUNT), core: 1, left: 1, right: 1, leftLift: 0, rightLift: 0, leftPush: 0, rightPush: 0 }
}

const clamp01 = (v: number) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0
const frac = (v: number) => v - Math.floor(v)
const bell = (distance: number, width: number) => Math.exp(-((distance / width) ** 2))
/** Screen-clockwise order of the arms: upper left, upper right, lower right, lower left. */
export const DEADLOCK_ROTOR_ORDER = [0, 1, 3, 2] as const

/** Fills `out` with the pattern's pose, before the travelling pulses. */
export function deadlockField(input: DeadlockInput, out: DeadlockField): DeadlockField {
  const { beat, pattern } = input
  const bass = clamp01(input.bass), high = clamp01(input.high), kick = clamp01(input.kick), snare = clamp01(input.snare)
  const downbeat = clamp01(input.downbeat), build = clamp01(input.build), drop = clamp01(input.drop), engage = clamp01(input.engage)
  out.leftLift = out.rightLift = out.leftPush = out.rightPush = 0

  // At rest the chamber holds still: the study's idle state.
  if (engage <= 0) {
    out.cell.fill(1); out.ring.fill(1); out.bulb.fill(1); out.trim.fill(1); out.core = out.left = out.right = 1
    return out
  }

  let core = 1, left = 1, right = 1
  let segment: (arm: number, r: number, k: number) => number
  // `wall` is 1 for screen left, -1 for screen right; `depth` runs 0 at the front bay to 1 at the rear one; `row` is 0 low, 1 high.
  let fan: (wall: number, depth: number, row: number, bay: number) => number
  let section: (wall: number, depth: number, bay: number) => number
  // The hub bulbs answer the rings: opposite them, a step behind them or in the gaps they leave.
  let hub: (wall: number, depth: number, row: number, bay: number) => number

  switch (pattern) {
    case 'standoff': {
      // Two sides hold each other: they breathe against one another while a slow swell walks out from the core.
      const swing = 0.5 + 0.5 * Math.sin(beat * Math.PI / 4), head = frac(beat / 8) * 1.4 - 0.2
      left = 0.25 + 0.85 * swing; right = 0.25 + 0.85 * (1 - swing)
      core = 0.45 + 0.4 * bass
      segment = (_, r) => 0.28 + 0.6 * bell(r - head, 0.18) + 0.12 * bass
      fan = wall => 0.2 + 0.7 * (wall === 1 ? swing : 1 - swing)
      section = () => 0.35 + 0.25 * bass
      hub = wall => 0.15 + 0.75 * (wall === 1 ? 1 - swing : swing)
      break
    }
    case 'crossfire': {
      // The two diagonals and the two walls trade every beat.
      const even = Math.floor(beat) % 2 === 0, decay = 1 - 0.35 * frac(beat)
      left = (even ? 1.25 : 0.15) * decay + 0.3 * snare; right = (even ? 0.15 : 1.25) * decay + 0.3 * snare
      core = 0.3 + 0.7 * kick
      segment = arm => {
        const rising = arm === 1 || arm === 2
        return (rising !== even ? 0.1 : decay) + 0.25 * snare
      }
      // The walls trade with the beat, and their two rows run crossed.
      fan = (wall, _, row) => ((wall === 1) === even) === (row === 1) ? decay : (wall === 1) === even ? 0.55 * decay : 0.08
      section = wall => (wall === 1) === even ? decay : 0.1
      // A checkerboard of bulbs that inverts on the beat.
      hub = (_, __, row, bay) => ((bay + row) % 2 === 0) === even ? decay : 0.08
      break
    }
    case 'charge': {
      // Packets stream from the tips into the core, which flares as each one lands.
      const head = 1 - frac(beat)
      const arrive = bell(frac(beat) - 0.92, 0.12)
      core = 0.25 + 1.2 * arrive; left = right = 0.35 + 0.25 * bass
      segment = (_, r) => {
        const behind = r - head
        return 0.08 + (behind >= 0 ? Math.exp(-behind * 5) : bell(behind, 0.05))
      }
      // The same packet runs down both walls toward the core, a bay at a time.
      fan = (_, depth) => 0.1 + 0.9 * bell(depth - frac(beat), 0.16)
      section = (_, depth) => 0.1 + 0.9 * bell(depth - frac(beat - 0.12), 0.16)
      hub = (_, depth) => 0.06 + 0.94 * bell(depth - frac(beat - 0.22), 0.13)
      break
    }
    case 'breakout': {
      // The core fires outward once a beat; the walls open as the pulse reaches the tips.
      const phase = frac(beat), head = phase * 1.25
      core = 0.35 + 1.15 * Math.exp(-phase * 5)
      left = right = 0.2 + 1.1 * bell(phase - 0.75, 0.2)
      segment = (_, r) => {
        const behind = head - r
        return 0.08 + (behind >= 0 ? Math.exp(-behind * 4.5) : bell(behind, 0.05))
      }
      // Out of the core and back down the walls toward the camera.
      fan = (_, depth) => 0.1 + 0.9 * bell(1 - depth - phase, 0.18)
      section = (_, depth) => 0.1 + 0.9 * bell(1 - depth - frac(phase - 0.15), 0.18)
      hub = (_, depth) => 0.06 + 0.94 * bell(1 - depth - frac(phase - 0.3), 0.14)
      break
    }
    case 'rotor': {
      // One arm per half beat, clockwise, with an afterglow; the wall on that side follows.
      const step = beat * 2, at = Math.floor(step), tail = frac(step)
      const current = DEADLOCK_ROTOR_ORDER[((at % 4) + 4) % 4]!, previous = DEADLOCK_ROTOR_ORDER[(((at - 1) % 4) + 4) % 4]!
      const onLeft = current === 0 || current === 2
      left = onLeft ? 1.2 : 0.2; right = onLeft ? 0.2 : 1.2
      core = 0.4 + 0.5 * kick
      segment = arm => arm === current ? 1 : arm === previous ? 0.55 * (1 - tail) : 0.07
      // Each arm owns a quarter of the walls: its wall and its row.
      const quarter = (wall: number, row: number) => row === 1 ? (wall === 1 ? 0 : 1) : (wall === 1 ? 2 : 3)
      fan = (wall, _, row) => quarter(wall, row) === current ? 1 : quarter(wall, row) === previous ? 0.55 * (1 - tail) : 0.08
      section = wall => (wall === 1) === onLeft ? 0.85 : 0.15
      // A spot runs from front to back along the lit wall and row.
      hub = (wall, depth, row) => quarter(wall, row) === current ? 0.15 + 0.85 * bell(depth - tail, 0.2) : 0.06
      break
    }
    case 'scissor': {
      // The side lights sweep in opposite directions, so the gates' shadows shear across the walls; the X steps in dashes.
      const sweep = Math.sin(beat * Math.PI / 4), turn = Math.cos(beat * Math.PI / 4)
      out.leftLift = 5 * sweep; out.rightLift = -5 * sweep; out.leftPush = 6 * turn; out.rightPush = -6 * turn
      left = right = 0.95 + 0.25 * bass
      core = 0.35
      const offset = Math.floor(beat * 2)
      segment = (arm, _, k) => ((k + (arm % 2 === 0 ? offset : -offset)) % 5 + 5) % 5 < 2 ? 0.95 : 0.1
      // Every third bay lit, stepping one way on the low row and the other way on the high row.
      fan = (wall, _, row, bay) => ((bay + (row === 0 ? offset : -offset) + (wall === 1 ? 0 : 1)) % 3 + 3) % 3 === 0 ? 0.95 : 0.1
      section = (_, __, bay) => ((bay + offset) % 2 + 2) % 2 === 0 ? 0.8 : 0.15
      hub = (wall, _, row, bay) => ((bay + (row === 0 ? offset : -offset) + (wall === 1 ? 1 : 2)) % 3 + 3) % 3 === 0 ? 1 : 0.06
      break
    }
    case 'lock': {
      // Everything on, hit by every beat.
      const hit = Math.exp(-frac(beat) * 4)
      core = 0.85 + 0.3 * hit; left = right = 1 + 0.2 * hit
      segment = (_, r) => 0.82 + 0.18 * bell(r - frac(beat), 0.2)
      fan = () => 0.75 + 0.25 * hit
      section = () => 0.75 + 0.25 * hit
      hub = () => 0.6 + 0.4 * hit
      break
    }
  }

  // The build fills the bars from their tips toward the core, the last gap closing at its peak.
  const front = 1 - build
  for (let arm = 0; arm < DEADLOCK_ARMS.length; arm++) for (let k = 0; k < DEADLOCK_ARM_CELLS; k++) {
    const r = (k + 0.5) / DEADLOCK_ARM_CELLS
    let value = segment(arm, r, k)
    if (build > 0.05 && r >= front) value = Math.max(value, 0.45 + 0.55 * build)
    // Downbeats flash the whole X, hats sparkle its tips, snares flash the tips of the side they belong to.
    value = Math.max(value, 0.7 * downbeat)
    if (r > 0.75) value += 0.18 * high + 0.6 * snare * (DEADLOCK_ARMS[arm]!.x === input.snareSide ? 1 : 0)
    out.cell[arm * DEADLOCK_ARM_CELLS + k] = clamp01(Math.max(value, drop) * engage + (1 - engage))
  }
  // On the walls a build fills bay by bay from the front toward the core, downbeats flash every ring and a snare its own side.
  const lamp = (value: number, depth: number, extra: number) => {
    const filled = build > 0.05 && depth <= build ? Math.max(value, 0.45 + 0.55 * build) : value
    return clamp01(Math.max(filled, 0.65 * downbeat, drop) * engage + extra * engage + (1 - engage))
  }
  DEADLOCK_WALLS.forEach((wall, w) => {
    for (let bay = 0; bay < DEADLOCK_BAY_Z.length; bay++) {
      const depth = bay / (DEADLOCK_BAY_Z.length - 1), at = w * DEADLOCK_BAY_Z.length + bay
      const answer = wall === input.snareSide ? 0.6 * snare : 0
      for (let row = 0; row < DEADLOCK_FAN_Y.length; row++) {
        const i = at * DEADLOCK_FAN_Y.length + row
        out.ring[i] = lamp(fan(wall, depth, row, bay), depth, 0)
        // The bulbs swell with the bass and flare on every kick, whatever the pattern holds.
        out.bulb[i] = lamp(Math.max(hub(wall, depth, row, bay) * (0.7 + 0.5 * bass), 0.75 * kick), depth, answer)
      }
      out.trim[at] = lamp(section(wall, depth, bay), depth, answer)
    }
  })
  core += 0.45 * downbeat + 0.6 * build
  left += input.snareSide === 1 ? 0.6 * snare : 0
  right += input.snareSide === -1 ? 0.6 * snare : 0
  const quiet = 1 - 0.2 * clamp01(input.vocal)
  const level = (v: number) => (Math.max(v * quiet, drop) * engage + (1 - engage))
  out.core = level(core); out.left = level(left); out.right = level(right)
  return out
}

/** The pulses in flight. Kicks and drops send light from the rear wall toward the camera; a new phrase sends one back. */
export class DeadlockWaves {
  readonly list: DeadlockWave[] = Array.from({ length: DEADLOCK_WAVE_COUNT }, () => ({ born: 0, span: 1, dir: 1, gain: 0 }))
  private next = 0
  private readonly high = { kick: false, snare: false, downbeat: false, drop: false, phrase: false }
  private snares = 0
  snareSide: 1 | -1 = 1

  reset() {
    for (const wave of this.list) wave.gain = 0
    this.next = 0; this.snares = 0; this.snareSide = 1
    for (const key of Object.keys(this.high) as (keyof DeadlockWaves['high'])[]) this.high[key] = false
  }

  private rose(name: keyof DeadlockWaves['high'], value: number) {
    const above = value > 0.2, rose = above && !this.high[name]
    this.high[name] = above
    return rose
  }

  private fire(born: number, span: number, dir: 1 | -1, gain: number) {
    const wave = this.list[this.next]!
    this.next = (this.next + 1) % DEADLOCK_WAVE_COUNT
    wave.born = born; wave.span = span; wave.dir = dir; wave.gain = gain
  }

  update(signals: { kick: number; snare: number; downbeat: number; drop: number; phrase: number; energy: number }, beat: number) {
    const weight = 0.6 + 0.4 * clamp01(signals.energy)
    if (this.rose('snare', signals.snare)) this.snareSide = this.snares++ % 2 === 0 ? 1 : -1
    const downbeat = this.rose('downbeat', signals.downbeat), kick = this.rose('kick', signals.kick)
    if (this.rose('drop', signals.drop)) this.fire(beat, 3, 1, 3)
    else if (downbeat) this.fire(beat, 2, 1, 1.8 * weight)
    else if (kick) this.fire(beat, 1.25, 1, 1.1 * weight)
    if (this.rose('phrase', signals.phrase)) this.fire(beat, 4, -1, 1.4 * weight)
  }

  /** Where each pulse is (metres along the chamber) and how strong, at `beat`. Spent pulses have no gain. */
  sample(beat: number, z: number[] | Float32Array, gain: number[] | Float32Array) {
    const { zMin, zMax } = DEADLOCK_ROOM
    for (let i = 0; i < DEADLOCK_WAVE_COUNT; i++) {
      const wave = this.list[i]!, p = (beat - wave.born) / wave.span
      const live = wave.gain > 0 && p >= 0 && p <= 1
      z[i] = wave.dir === 1 ? zMax - (zMax - zMin) * clamp01(p) : zMin + (zMax - zMin) * clamp01(p)
      gain[i] = live ? wave.gain * (1 - p * 0.6) : 0
    }
  }
}
