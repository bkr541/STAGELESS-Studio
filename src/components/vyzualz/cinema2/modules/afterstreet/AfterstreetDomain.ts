import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/** Layout, patterns and the pure lighting field of AFTERSTREET. Native Y-up, metres, street level at y = 0, the camera looking toward negative Z. */
export const CINEMA2_AFTERSTREET_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('afterstreet-native')
export const AFTERSTREET_ASSET_ID = 'cinema2-afterstreet-graffiti'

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
export const AS_FACADE_X = 8.6
export const AS_COLUMNS = 18
export const AS_FLOORS = 6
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

// ── Overhead panels ─────────────────────────────────────────────────────────
export const AS_PANELS = 7
export const AS_STRIPS = 4
export const AS_PANEL_Z = -1.25
/** Home positions from the reference composition: centre x, centre y, width, height, and whether the panel is pink. */
export const AFTERSTREET_PANELS = [
  { x: -6.3, y: 6.3, width: 1.95, height: 1.3, pink: false },
  { x: -4.15, y: 6.95, width: 1.95, height: 1.5, pink: true },
  { x: -2.05, y: 5.9, width: 1.82, height: 1.22, pink: false },
  { x: -0.1, y: 5.15, width: 1.76, height: 1.1, pink: true },
  { x: 1.8, y: 5.75, width: 1.72, height: 1.18, pink: false },
  { x: 3.55, y: 6.4, width: 1.56, height: 1.22, pink: true },
  { x: 5.3, y: 5.45, width: 1.3, height: 1.14, pink: false },
] as const
export const AFTERSTREET_FORMATIONS = ['scatter', 'banner', 'arch', 'stairs'] as const
export type AfterstreetFormation = (typeof AFTERSTREET_FORMATIONS)[number]
/** Panel centre height in a formation. Every formation stays between the sculpture and the top of the truss. */
export function afterstreetPanelHeight(formation: AfterstreetFormation, index: number) {
  if (formation === 'banner') return 6.25
  if (formation === 'arch') return 7.25 - ((index - 3) / 3) ** 2 * 1.9
  if (formation === 'stairs') return 5.2 + index * 0.33
  return AFTERSTREET_PANELS[index]!.y
}

export const AS_ROAD_SEGMENTS = 12
export const AS_SLATS = 9

export const AFTERSTREET_CAMERA_BOUNDS = { min: [-5.6, 0.9, 6.5], max: [5.6, 6.5, 22] } as const
export const AFTERSTREET_HERO = { position: [0, 2.4, 13] as AfterstreetVec, target: [0, 3.4, 0] as AfterstreetVec, fov: 45 }

export const AFTERSTREET_TEXT_MAX_LINES = 2
export const AFTERSTREET_TEXT_MAX_CHARACTERS = 24
export const AFTERSTREET_DEFAULT_TEXT = 'AFTERSTREET'
/** The barrier face under the sculpture that carries the typed lettering. */
export const AS_TAG_AREA = { width: 9.4, bottom: 0.22, top: 1.82, z: 0.56 } as const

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
  formation: AfterstreetFormation
  engage: number
}
export interface AfterstreetField {
  windows: Float32Array
  /** Per panel strip, bottom to top. */
  strips: Float32Array
  /** Per panel: height and forward tilt. */
  panelY: Float32Array; panelTilt: Float32Array
  /** Facade floor ledges: left floors, then right floors. */
  ledges: Float32Array
  /** Road edge segments: left near to far, then right. */
  road: Float32Array
  slats: Float32Array
  plinth: Float32Array
  lamps: number
  /** 0 closed, 1 fully raised. */
  shutter: number
  letters: number
  /** Sculpture accent from each side. */
  left: number; right: number
}
export const createAfterstreetField = (): AfterstreetField => ({
  windows: new Float32Array(AS_WINDOWS), strips: new Float32Array(AS_PANELS * AS_STRIPS),
  panelY: Float32Array.from(AFTERSTREET_PANELS, p => p.y), panelTilt: new Float32Array(AS_PANELS),
  ledges: new Float32Array(AS_FLOORS * 2), road: new Float32Array(AS_ROAD_SEGMENTS * 2), slats: new Float32Array(AS_SLATS),
  plinth: new Float32Array(2), lamps: 0, shutter: 0, letters: 0, left: 0, right: 0,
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
  // Cross Town runs one front over the whole skyline each bar: left wall, panels, right wall.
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

  for (let p = 0; p < AS_PANELS; p++) {
    const right = p > 3, left = p < 3
    for (let s = 0; s < AS_STRIPS; s++) {
      // Each strip is a small meter; patterns decide which panels speak.
      const meter = clamp(bands[(s + p) % 4]! * 1.15 - 0.1)
      let level: number
      switch (pattern) {
        case 'call-response': level = 0.12 + 0.88 * (left ? kick : right ? snare : downbeat); break
        case 'floor-climb': level = clamp(climb * (AS_STRIPS + 1) - s); break
        case 'cross-town': { const d = town - (1 + p / AS_PANELS); level = d >= 0 && d < 0.4 ? 1 - d / 0.4 : 0.1; break }
        case 'checker': level = mod(p + s + Math.floor(beat), 2) === 0 ? 0.95 : 0.1; break
        case 'takeover': level = 0.45 + 0.35 * meter + 0.55 * downbeat; break
        default: level = 0.3 + 0.55 * meter + (mod(p, 2) === mod(Math.floor(beat), 2) ? 0.6 * snare : 0)
      }
      out.strips[p * AS_STRIPS + s] = clamp(level + drop) * engage + 0.12 * (1 - engage)
    }
    const formation = pattern === 'takeover' ? 'banner' : pattern === 'floor-climb' ? 'stairs' : input.formation
    let y = afterstreetPanelHeight(drop > 0.2 ? 'arch' : formation, p)
    y += (mod(p, 2) === 0 ? kick : snare) * 0.22 + Math.sin(beat * Math.PI / 4 + p * 1.7) * 0.09
    if (pattern === 'floor-climb') y += climb * 0.45
    out.panelY[p] = AFTERSTREET_PANELS[p]!.y + (y - AFTERSTREET_PANELS[p]!.y) * engage
    out.panelTilt[p] = (Math.sin(phrase * Math.PI + p) * phrase * 0.35 + drop * 0.22 - (pattern === 'call-response' ? (left ? kick : right ? snare : 0) * 0.18 : 0)) * engage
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
  for (let i = 0; i < AS_SLATS; i++) {
    const u = i / (AS_SLATS - 1)
    let level = 0.18 + 0.4 * clamp(1 - Math.abs(u - frac(beat / 2)) * 3) * energy + downbeat * 0.35
    if (pattern === 'floor-climb') level = clamp(climb * AS_SLATS - i)
    out.slats[i] = clamp(level + drop + bar * 0.2) * engage + 0.08 * (1 - engage)
  }
  out.plinth[0] = lit(0.55 + 0.45 * kick + bass * 0.2) + 0.45 * (1 - engage)
  out.plinth[1] = lit(0.55 + 0.45 * snare + bass * 0.2) + 0.45 * (1 - engage)
  out.lamps = 1 - engage * (0.15 * vocal + 0.1 * build)
  out.shutter = clamp(Math.max(drop * 1.2, pattern === 'takeover' ? 0.35 + 0.3 * downbeat : 0, pattern === 'floor-climb' ? (climb - 0.7) * 2 : 0)) * engage
  out.letters = lit(0.55 + 0.3 * vocal + 0.35 * kick + downbeat * 0.2 + drop) + 0.5 * (1 - engage)
  out.left = lit(0.35 + 0.65 * kick + 0.3 * bass + drop) + 0.3 * (1 - engage)
  out.right = lit(0.35 + 0.65 * snare + 0.3 * mid + drop) + 0.3 * (1 - engage)
  return out
}
