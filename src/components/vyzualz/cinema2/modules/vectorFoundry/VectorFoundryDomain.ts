import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/** Layout, patterns and the pure cell field of VECTOR FOUNDRY. Native Y-up, metres, camera looking toward negative Z. */
export const CINEMA2_VECTOR_FOUNDRY_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('vector-foundry-native')

export const VECTOR_FOUNDRY_PATTERNS = [
  { value: 'forward-induction', label: 'Forward Induction' },
  { value: 'reverse-thrust', label: 'Reverse Thrust' },
  { value: 'crossfire', label: 'Crossfire' },
  { value: 'compression-tunnel', label: 'Compression Tunnel' },
  { value: 'oscillating-field', label: 'Oscillating Field' },
  { value: 'hyperspace-release', label: 'Hyperspace Release' },
] as const
export type VectorFoundryPattern = (typeof VECTOR_FOUNDRY_PATTERNS)[number]['value']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const VECTOR_FOUNDRY_PALETTE = {
  induction: hex('a3daff'), auxiliary: hex('ffae63'), metal: hex('525c67'), channel: hex('141b25'), background: hex('080b10'),
} as const satisfies Record<string, Cinema2Color>
export type VectorFoundryPalette = { -readonly [K in keyof typeof VECTOR_FOUNDRY_PALETTE]: Cinema2Color }

export const VF_RIBS = 14
export const VF_ROWS = 4
export const VF_CELLS = 2 * VF_RIBS * VF_ROWS
export const VF_KEEL_TILES = 18
export const VF_RETRACTED = 1.35
export const VF_CELL_OUTER_RADIUS = 0.69
/** The camera never leaves this box (world metres, relative to the hull). */
export const VF_CAMERA_BOUNDS = { min: [-1.9, 1.7, -42], max: [1.9, 3.5, 9] } as const

export type VectorFoundryVec = readonly [number, number, number]
export interface VectorFoundryCell {
  index: number; side: -1 | 1; rib: number; row: number
  /** Wall panel centre, and the point the actuator is bolted to. */
  panel: VectorFoundryVec; base: VectorFoundryVec
  /** Unit axis from the wall toward the tunnel centre, and the unit direction up the slab. */
  axis: VectorFoundryVec; up: VectorFoundryVec
  kind: 'diffuser' | 'ribbed'
  accent: boolean; reserve: boolean
  /** Per-cell share of the stroke, so the wall never moves as one flat plane. */
  variation: number
  maxLength: number
}

export function vectorFoundrySlab(side: -1 | 1, rib: number) {
  const z = 10 - 4.3 * rib
  const start: VectorFoundryVec = [side * (10.3 + 1.2 * Math.sin(rib * 0.3)), -2, z]
  const end: VectorFoundryVec = [side * 5.3, 15, z]
  const dx = end[0] - start[0], dy = end[1] - start[1], length = Math.hypot(dx, dy)
  const up: VectorFoundryVec = [dx / length, dy / length, 0]
  const outward: VectorFoundryVec = [side * up[1], -side * up[0], 0]
  return { start, end, up, outward, z }
}

export function vectorFoundryCells(): VectorFoundryCell[] {
  const cells: VectorFoundryCell[] = []
  for (const side of [-1, 1] as const) for (let rib = 0; rib < VF_RIBS; rib++) {
    const { start, end, up, outward, z } = vectorFoundrySlab(side, rib)
    for (let row = 0; row < VF_ROWS; row++) {
      const f = 0.13 + row * 0.22
      const panel: VectorFoundryVec = [start[0] + (end[0] - start[0]) * f - outward[0] * 1.65, start[1] + (end[1] - start[1]) * f - outward[1] * 1.65, z]
      const base: VectorFoundryVec = [panel[0] - outward[0] * 0.4, panel[1] - outward[1] * 0.4, z]
      const axis: VectorFoundryVec = [-outward[0], -outward[1], 0]
      // Rows in the camera's height band stop short of the camera box; the bottom row clears the keel; upper rows never cross the centre.
      const clear = row === 1 ? VF_CAMERA_BOUNDS.max[0] + VF_CELL_OUTER_RADIUS + 0.15 : row === 0 ? 2.5 : 0.9
      cells.push({
        index: cells.length, side, rib, row, panel, base, axis, up,
        kind: row % 2 ? 'ribbed' : 'diffuser',
        accent: (rib + row) % 6 === 0, reserve: (rib + row) % 5 === 3,
        variation: 0.35 + 1.4 * Math.sin(rib * 0.57 + row * 0.8) ** 2,
        maxLength: Math.min(4.1, (Math.abs(base[0]) - clear) / Math.abs(axis[0])),
      })
    }
  }
  return cells
}

export interface VectorFoundryImpulse { side: -1 | 1; beat: number; strength: number }
export interface VectorFoundryFieldInput {
  pattern: VectorFoundryPattern
  /** Wave travel accumulated from the beat clock and Propagation Rate, in cycles. */
  travel: number
  beat: number
  waveLength: number; phaseOffset: number; stroke: number
  bass: number; mid: number; high: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; drop: number; section: number
  hasRhythm: boolean
  impulses: readonly VectorFoundryImpulse[]
  /** 0 retracted and dark (idle), 1 fully engaged. */
  engage: number
}
export interface VectorFoundryCellState { length: number; light: number }

const clamp = (value: number) => value < 0 ? 0 : value > 1 ? 1 : value
const frac = (value: number) => value - Math.floor(value)
const crest = (cycles: number) => (0.5 + 0.5 * Math.cos(cycles * Math.PI * 2)) ** 2
const mod2 = (value: number) => ((value % 2) + 2) % 2

/** One cell's actuator length (metres) and emitted level (0..1) for the frame. Deterministic in its inputs. */
export function vectorFoundryCellState(cell: Readonly<VectorFoundryCell>, input: Readonly<VectorFoundryFieldInput>, out: VectorFoundryCellState = { length: 0, light: 0 }): VectorFoundryCellState {
  const u = cell.rib / (VF_RIBS - 1)
  const side = cell.side < 0 ? 0 : 1
  const sidePhase = side * input.phaseOffset * 0.5
  const rowPhase = cell.row * 0.06
  const period = (0.25 + input.waveLength) * (1 + 0.35 * (input.mid - 0.3))
  const t = input.travel
  let wave: number, flash = 0
  switch (input.pattern) {
    case 'reverse-thrust': {
      // The wave comes back at the camera and turns around on every bar line.
      const turn = Math.abs(((t % 2) + 2) % 2 - 1) * 2
      wave = crest(u / period + turn + sidePhase + rowPhase)
      break
    }
    case 'crossfire': {
      const beat = Math.floor(input.beat)
      const metronome = ((beat % 2) + 2) % 2 === side ? 1 - frac(input.beat) * 0.7 : 0.08
      const hit = input.hasRhythm ? Math.max(side ? input.snare : input.kick, metronome * 0.45) : metronome
      wave = clamp(hit * (0.6 + 0.4 * crest(u / period - t)) * 1.15)
      break
    }
    case 'compression-tunnel': {
      // Both banks close together: no side phase, driven by bass.
      const squeeze = clamp(0.25 + 0.75 * Math.max(input.bass, input.build))
      wave = squeeze * (0.72 + 0.28 * crest(u / period - t * 0.5)) * (cell.row === 1 || cell.row === 2 ? 1 : 0.82)
      break
    }
    case 'oscillating-field': {
      const a = Math.cos((u / period - t + sidePhase) * Math.PI * 2)
      const b = Math.cos((u / period * 1.6 + t * 0.75 + rowPhase * 3) * Math.PI * 2)
      wave = ((a + b) * 0.25 + 0.5) ** 2
      break
    }
    case 'hyperspace-release': {
      // A release front sweeps down the tunnel; everything it has passed snaps back to the wall.
      const front = frac(t * 2 + side * input.phaseOffset * 0.25) * 1.15
      wave = u < front ? 0.05 : 0.9
      flash = clamp(1 - Math.abs(u - front) * 7)
      break
    }
    default:
      wave = crest(u / period - t + sidePhase + rowPhase)
  }
  let pulse = 0
  for (const impulse of input.impulses) {
    if (impulse.side !== cell.side) continue
    const age = input.beat - impulse.beat
    if (age < 0 || age > 2) continue
    pulse = Math.max(pulse, impulse.strength * clamp(1 - Math.abs(u - age * 0.7) / 0.13))
  }
  let drive = Math.max(wave, pulse * 0.85)
  drive += (1 - drive) * input.build * 0.4
  drive = clamp(Math.max(drive, input.drop * 0.95) + input.downbeat * 0.12 + (cell.row === 2 ? input.section * 0.25 : 0))
  const travel = input.stroke * (0.2 + 0.8 * drive) * cell.variation + Math.min(1, input.stroke) * 0.5 * input.bass * drive
  const length = VF_RETRACTED + input.engage * travel * (1 - 0.35 * clamp(input.vocal))
  out.length = Math.max(0.9, Math.min(cell.maxLength, length))
  // Selective illumination: only the crest of a wave lights a cell and the rest stay off, so the lit ones read against darkness.
  // Reserve cells wait for an impulse or drop; accent cells need high-frequency energy.
  const crestLight = clamp((drive - 0.22) / 0.6)
  let light = cell.reserve ? Math.max(pulse, input.drop) : crestLight * crestLight * (3 - 2 * crestLight)
  if (cell.accent) light *= 0.45 + 0.55 * clamp(input.high * 2)
  out.light = clamp(Math.max(light, flash)) * input.engage + (cell.reserve ? 0 : 0.012 * (1 - input.engage))
  return out
}

// ── Architecture lights ─────────────────────────────────────────────────────
export type VectorFoundryFamily = 'arches' | 'collars' | 'ceiling' | 'trench' | 'core'
/** The one or two families each pattern leads with; the others stay off so the hull is never lit all at once. A drop lights all of them. */
export const VECTOR_FOUNDRY_LEADS: Readonly<Record<VectorFoundryPattern, readonly VectorFoundryFamily[]>> = {
  'forward-induction': ['arches'],
  'reverse-thrust': ['ceiling', 'trench'],
  crossfire: ['arches', 'collars'],
  'compression-tunnel': ['trench', 'core'],
  'oscillating-field': ['collars', 'ceiling'],
  'hyperspace-release': ['arches', 'core'],
}
export interface VectorFoundryArchitecture {
  /** Left ribs, then right ribs. */
  arches: Float32Array
  /** One per ceiling bay, and one per keel tile for the trench. */
  ceiling: Float32Array
  trench: Float32Array
  core: number
  /** How far the actuator collars follow their cells. */
  collars: number
}
export const createVectorFoundryArchitecture = (): VectorFoundryArchitecture =>
  ({ arches: new Float32Array(2 * VF_RIBS), ceiling: new Float32Array(VF_RIBS), trench: new Float32Array(VF_KEEL_TILES), core: 0, collars: 0 })

/** A crest with dark gaps either side: 0 outside it, 1 at its peak. */
const band = (cycles: number) => clamp((crest(cycles) - 0.35) / 0.55)

export function vectorFoundryArchitecture(input: Readonly<VectorFoundryFieldInput>, out: VectorFoundryArchitecture = createVectorFoundryArchitecture()): VectorFoundryArchitecture {
  const leads = VECTOR_FOUNDRY_LEADS[input.pattern]
  const { travel: t, beat, engage, drop, downbeat, build, bass } = input
  const gain = (family: VectorFoundryFamily) => leads.includes(family) ? 1 : 0
  const release = frac(t * 2)
  for (let side = 0; side < 2; side++) for (let rib = 0; rib < VF_RIBS; rib++) {
    const u = rib / (VF_RIBS - 1)
    let level: number
    if (input.pattern === 'crossfire') {
      const metronome = mod2(Math.floor(beat)) === side ? 1 - frac(beat) * 0.8 : 0
      const hit = input.hasRhythm ? Math.max(side ? input.snare : input.kick, metronome * 0.45) : metronome
      level = hit * (rib % 2 === side ? 1 : 0.15)
    } else if (input.pattern === 'hyperspace-release') level = clamp(1 - Math.abs(u - release * 1.15) * 5)
    else level = band(rib / 5 - t * 2)
    for (const impulse of input.impulses) {
      const age = beat - impulse.beat
      if (impulse.side !== (side ? 1 : -1) || age < 0 || age > 2) continue
      level = Math.max(level, impulse.strength * clamp(1 - Math.abs(u - age * 0.7) / 0.1))
    }
    out.arches[side * VF_RIBS + rib] = clamp(Math.max(level * gain('arches'), drop) + downbeat * 0.15 * gain('arches')) * engage
  }
  for (let rib = 0; rib < VF_RIBS; rib++) {
    // Reverse Thrust runs the ceiling back at the camera; elsewhere two fronts cross.
    const level = input.pattern === 'oscillating-field' ? Math.max(band(rib / 4 - t), band(rib / 6 + t)) : band(rib / 4 + t * 2)
    out.ceiling[rib] = clamp(Math.max(level * gain('ceiling'), drop) + downbeat * 0.15 * gain('ceiling')) * engage
  }
  const squeeze = clamp(0.3 + 0.7 * Math.max(bass, build))
  for (let j = 0; j < VF_KEEL_TILES; j++) {
    const level = input.pattern === 'reverse-thrust' ? band(j / 6 + t * 2) : squeeze * (0.45 + 0.55 * crest(j / 6 - t))
    out.trench[j] = clamp(Math.max(level * gain('trench'), drop) + input.kick * 0.2 * gain('trench')) * engage
  }
  // The terminus core charges on any build and flares on any drop, whichever pattern is running.
  const breathing = gain('core') * (0.2 + 0.35 * bass + 0.2 * downbeat)
  out.core = clamp(Math.max(breathing, build * 0.75, drop)) * engage
  out.collars = Math.max(gain('collars'), clamp(drop)) * engage
  return out
}
