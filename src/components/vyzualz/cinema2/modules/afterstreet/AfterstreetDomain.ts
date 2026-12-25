import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/** Layout, patterns and the pure lighting field of AFTERSTREET. Native Y-up, metres, street level at y = 0, the camera looking toward negative Z. */
export const CINEMA2_AFTERSTREET_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('afterstreet-native')

export const AFTERSTREET_PATTERNS = [
  { value: 'street-pulse', label: 'Street Pulse' },
  { value: 'call-response', label: 'Call and Response' },
  { value: 'floor-climb', label: 'Floor Climb' },
  { value: 'cross-town', label: 'Cross Town' },
  { value: 'checker', label: 'Checker Shift' },
  { value: 'takeover', label: 'Block Takeover' },
] as const
export type AfterstreetPattern = (typeof AFTERSTREET_PATTERNS)[number]['value']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const AFTERSTREET_PALETTE = {
  blue: hex('5fb8ff'), pink: hex('ff5a9e'), warm: hex('ffd27d'), paint: hex('f4f1ea'), sky: hex('1d2236'),
} as const satisfies Record<string, Cinema2Color>
export type AfterstreetPalette = { -readonly [K in keyof typeof AFTERSTREET_PALETTE]: Cinema2Color }

export type AfterstreetVec = readonly [number, number, number]

// ── Facades ─────────────────────────────────────────────────────────────────
export const AS_FACADE_X = 7
/** Window columns from the camera end up to the end wall. */
export const AS_COLUMNS = 13
export const AS_FLOORS = 5
/** How far the glass sits back from the face of a facade. */
export const AS_WINDOW_INSET = 0.2
export const AS_COLUMN_SPACING = 1.34
export const AS_FIRST_COLUMN_Z = 16.8
export const AS_FIRST_FLOOR_Y = 1.45
export const AS_FLOOR_HEIGHT = 1.62
export const AS_WINDOWS = 2 * AS_COLUMNS * AS_FLOORS

export interface AfterstreetWindow {
  index: number; side: -1 | 1; column: number; floor: number
  /** 0 at the street end nearest the camera, 1 at the far wall. */
  depth: number
  position: AfterstreetVec
  /** A lit apartment, independent of the music. */
  warm: boolean
}
const hash = (a: number) => { const x = Math.sin(a * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const AFTERSTREET_WINDOWS: readonly AfterstreetWindow[] = Array.from({ length: AS_WINDOWS }, (_, index) => {
  const side = index < AS_WINDOWS / 2 ? -1 : 1, local = index % (AS_WINDOWS / 2)
  const column = Math.floor(local / AS_FLOORS), floor = local % AS_FLOORS
  return {
    index, side: side as -1 | 1, column, floor, depth: column / (AS_COLUMNS - 1),
    position: [side * AS_FACADE_X, AS_FIRST_FLOOR_Y + floor * AS_FLOOR_HEIGHT, AS_FIRST_COLUMN_Z - column * AS_COLUMN_SPACING],
    warm: hash(index * 3 + 7) < 0.17,
  }
})

// ── The end wall ────────────────────────────────────────────────────────────
/** The wall that closes the alley, facing the camera: from facade to facade. */
export const AS_WALL = { halfWidth: AS_FACADE_X, height: 6.5, z: 0 } as const
/** Where on the wall the typed lines are painted. */
export const AS_PIECE = { width: 10.4, bottom: 1.15, top: 5.0 } as const
/** Gooseneck floodlights over the piece, left to right. */
export const AS_FLOODS = 4
export const AS_FLOOD_X = [-4.6, -1.55, 1.55, 4.6] as const
export const AS_FLOOD_Y = 6.0
export const AS_FLOOD_Z = 1.25
/** The piece changes colours with each new section of the song. */
export const AS_COLOURWAYS = 3

/**
 * The neon signs: owner-supplied models (see `assets/cinema2/cinema2-afterstreet-sign-*`), each hung flat to the camera from a facade.
 * `height` is in metres; `glow` scales the model's own tubes.
 */
export const AS_SIGNS = [
  { model: 'club', side: -1, y: 6.22, z: 3.6, height: 3.22, glow: 1.6, bracket: false },
  { model: 'japanese', side: -1, y: 2.9, z: 3.6, height: 2.0, glow: 0.75, bracket: false },
  { model: 'chilli', side: 1, y: 6.2, z: 3.6, height: 1.75, glow: 1.4, bracket: false },
  { model: 'motel', side: 1, y: 3.5, z: 3.6, height: 3.4, glow: 0.75, bracket: true },
] as const
export type AfterstreetSignModel = (typeof AS_SIGNS)[number]['model']
export const afterstreetSignAssetId = (model: AfterstreetSignModel) => `cinema2-afterstreet-sign-${model}`

/** The two curved street lamps: where the post stands, where the head hangs, and how far up the alley. */
export const AS_LAMP = { postX: 5.95, headX: 5.0, headY: 4.45, z: 3.2 } as const
// ── Beyond the wall ─────────────────────────────────────────────────────────
/** The direction of the moon from the street. */
export const AS_MOON: AfterstreetVec = [0.2, 10.9, -20.4]

export const AS_ROAD_SEGMENTS = 12

export const AFTERSTREET_CAMERA_BOUNDS = { min: [-4.6, 0.9, 6.5], max: [4.6, 6.5, 22] } as const
export const AFTERSTREET_HERO = { position: [0, 2.3, 12.4] as AfterstreetVec, target: [0, 4.0, 0] as AfterstreetVec, fov: 50 }

export const AFTERSTREET_TEXT_MAX_LINES = 2
export const AFTERSTREET_TEXT_MAX_CHARACTERS = 24
export const AFTERSTREET_DEFAULT_TEXT = 'AFTERSTREET'

// ── Lighting field ──────────────────────────────────────────────────────────
export interface AfterstreetImpulse {
  /** 0 left, 1 right, 2 both. */
  side: 0 | 1 | 2
  /** Beats since it was struck. */
  age: number
  strength: number
}
export interface AfterstreetFieldInput {
  pattern: AfterstreetPattern
  beat: number
  bass: number; mid: number; high: number; energy: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; bar: number; phrase: number; drop: number; section: number
  impulses: readonly AfterstreetImpulse[]
  /** Street lengths a percussive front travels per beat. */
  waveSpeed: number
  engage: number
}
export interface AfterstreetField {
  windows: Float32Array
  /** Floodlights over the piece, left to right. */
  floods: Float32Array
  /** Facade floor ledges: left floors, then right floors. */
  ledges: Float32Array
  /** Road edge segments: left near to far, then right. */
  road: Float32Array
  lamps: number
  letters: number
  /** Coloured light from each side. */
  left: number; right: number
  /** A band of light crossing the piece: where it is (0 left, 1 right) and how strong. */
  sweep: number; sweepGain: number
  /** Neon on the keyline of each half of the piece. */
  outlineLeft: number; outlineRight: number
  /** The piece lit from the foot up, 0 off. */
  climb: number
  /** Alternating stripes through the fill. */
  checker: number
  /** Blacklight on a drop. */
  blacklight: number
}
export const createAfterstreetField = (): AfterstreetField => ({
  windows: new Float32Array(AS_WINDOWS), floods: new Float32Array(AS_FLOODS), ledges: new Float32Array(AS_FLOORS * 2), road: new Float32Array(AS_ROAD_SEGMENTS * 2),
  lamps: 0, letters: 0, left: 0, right: 0, sweep: 0, sweepGain: 0, outlineLeft: 0, outlineRight: 0, climb: 0, checker: 0, blacklight: 0,
})

const clamp = (value: number) => value < 0 ? 0 : value > 1 ? 1 : value
const frac = (value: number) => value - Math.floor(value)
const mod = (value: number, size: number) => ((value % size) + size) % size

/** Brightness a travelling front leaves at `depth` (0 street end, 1 far wall). */
function fronts(impulses: readonly AfterstreetImpulse[], side: 0 | 1, depth: number, speed: number) {
  let level = 0
  for (const impulse of impulses) {
    if (impulse.side !== 2 && impulse.side !== side) continue
    const distance = impulse.age * speed - depth
    if (distance < -0.08 || distance > 0.34) continue
    level = Math.max(level, impulse.strength * (distance < 0 ? 1 + distance / 0.08 : 1 - distance / 0.34))
  }
  return level
}

/** What every light family and panel does this frame. Writes into `out`; deterministic in its inputs. */
export function afterstreetField(input: Readonly<AfterstreetFieldInput>, out: AfterstreetField = createAfterstreetField()): AfterstreetField {
  const { pattern, beat, bass, mid, high, energy, vocal, build, kick, snare, downbeat, bar, phrase, drop, impulses, waveSpeed, engage } = input
  const barPhase = frac(beat / 4), beatPhase = frac(beat), climb = Math.max(build, barPhase)
  const bands = [bass, mid, high, energy]
  // Cross Town runs one front over the whole skyline each bar: left wall, the piece, right wall.
  const town = barPhase * 3
  const lit = (value: number) => clamp(value) * engage

  for (const w of AFTERSTREET_WINDOWS) {
    const side: 0 | 1 = w.side < 0 ? 0 : 1
    let level = 0
    switch (pattern) {
      case 'call-response': level = fronts(impulses, side, w.depth, waveSpeed) * (0.6 + 0.4 * (side ? snare : kick)) + (side ? snare : kick) * (w.floor < 2 ? 0.45 : 0); break
      case 'floor-climb': {
        const head = climb * (AS_FLOORS + 1)
        level = clamp(head - w.floor) * (head - w.floor < 1.4 ? 1 : 0.45) + fronts(impulses, side, w.depth, waveSpeed) * 0.45
        break
      }
      case 'cross-town': {
        // Left wall from the far end toward the camera, right wall from the camera away.
        const distance = town - (side ? 2 + w.depth : 1 - w.depth)
        level = distance >= 0 && distance < 0.45 ? 1 - distance / 0.45 : 0
        break
      }
      case 'checker': level = mod(w.column + w.floor + Math.floor(beat), 2) === 0 ? 0.25 + 0.65 * (1 - beatPhase) + 0.3 * snare : 0; break
      case 'takeover': level = (w.floor % 2 === mod(Math.floor(beat / 2), 2) ? 0.55 : 0.15) * energy + downbeat * 0.75 + fronts(impulses, side, w.depth, waveSpeed * 1.4) * 0.7; break
      default: level = fronts(impulses, side, w.depth, waveSpeed) + (frac(Math.sin((w.index + Math.floor(beat / 4)) * 12.9898) * 43758.5453) < 0.08 ? high * 0.8 : 0)
    }
    out.windows[w.index] = lit(Math.max(level, drop * (w.floor % 2 ? 1 : 0.8)) + phrase * 0.25)
  }

  for (let p = 0; p < AS_FLOODS; p++) {
    const left = p < AS_FLOODS / 2, meter = clamp(bands[p % 4]! * 1.15 - 0.1)
    let level: number
    switch (pattern) {
      case 'call-response': level = 0.15 + 0.85 * (left ? kick : snare) + downbeat * 0.2; break
      case 'floor-climb': level = 0.1 + clamp(climb * (AS_FLOODS + 1) - p); break
      case 'cross-town': { const d = town - (1 + p / AS_FLOODS); level = d >= 0 && d < 0.4 ? 1 - d / 0.4 : 0.15; break }
      case 'checker': level = mod(p + Math.floor(beat), 2) === 0 ? 0.95 : 0.12; break
      case 'takeover': level = 0.45 + 0.35 * meter + 0.55 * downbeat; break
      default: level = 0.3 + 0.55 * meter + (mod(p, 2) === mod(Math.floor(beat), 2) ? 0.6 * snare : 0)
    }
    out.floods[p] = clamp(level + drop) * engage + 0.11 * (1 - engage)
  }

  for (let f = 0; f < AS_FLOORS * 2; f++) {
    const side = f < AS_FLOORS ? 0 : 1, floor = f % AS_FLOORS
    let level: number
    switch (pattern) {
      case 'call-response': level = side ? snare : kick; break
      case 'floor-climb': level = clamp(climb * AS_FLOORS - floor + 0.3); break
      case 'cross-town': level = clamp(1 - Math.abs(town - (side ? 2.5 : 0.5)) * 1.4); break
      case 'checker': level = mod(floor + side + Math.floor(beat), 2); break
      case 'takeover': level = 0.5 + 0.5 * downbeat; break
      default: level = 0.25 + 0.55 * clamp(1 - Math.abs(floor / (AS_FLOORS - 1) - frac(beat / 4)) * 3) + 0.3 * bass
    }
    out.ledges[f] = clamp(level + drop) * engage + 0.1 * (1 - engage)
  }
  for (let i = 0; i < AS_ROAD_SEGMENTS * 2; i++) {
    const side: 0 | 1 = i < AS_ROAD_SEGMENTS ? 0 : 1, depth = (i % AS_ROAD_SEGMENTS) / (AS_ROAD_SEGMENTS - 1)
    let level = 0.28 + fronts(impulses, side, depth, waveSpeed * 1.2)
    if (pattern === 'checker') level = mod(i + Math.floor(beat * 2), 3) === 0 ? 1 : 0.12
    out.road[i] = clamp(level + drop) * engage + 0.3 * (1 - engage)
  }
  // What happens to the paint.
  out.sweep = 0; out.sweepGain = 0; out.climb = 0; out.checker = 0
  let outlineLeft = 0.12, outlineRight = 0.12
  switch (pattern) {
    case 'call-response': outlineLeft = kick; outlineRight = snare; break
    case 'floor-climb': out.climb = climb * engage; break
    case 'cross-town': { const d = town - 1; out.sweep = d; out.sweepGain = d >= 0 && d <= 1 ? engage : 0; break }
    case 'checker': out.checker = (0.35 + 0.5 * snare) * engage; break
    case 'takeover': outlineLeft = outlineRight = 0.25 + 0.75 * downbeat; break
    default: {
      // The newest hit crosses the piece.
      let newest: AfterstreetImpulse | null = null
      for (const impulse of impulses) if (!newest || impulse.age < newest.age) newest = impulse
      if (newest && newest.age * waveSpeed * 1.6 <= 1.15) { out.sweep = newest.age * waveSpeed * 1.6; out.sweepGain = newest.strength * engage }
      outlineLeft = 0.1 + 0.55 * kick; outlineRight = 0.1 + 0.55 * snare
    }
  }
  out.outlineLeft = lit(outlineLeft); out.outlineRight = lit(outlineRight)
  out.blacklight = lit(drop)
  out.lamps = 1 - engage * (0.15 * vocal + 0.1 * build)
  out.letters = lit(0.55 + 0.3 * vocal + 0.35 * kick + downbeat * 0.2 + drop) + 0.5 * (1 - engage)
  out.left = lit(0.35 + 0.65 * kick + 0.3 * bass + drop) + 0.3 * (1 - engage)
  out.right = lit(0.35 + 0.65 * snare + 0.3 * mid + drop) + 0.3 * (1 - engage)
  return out
}
