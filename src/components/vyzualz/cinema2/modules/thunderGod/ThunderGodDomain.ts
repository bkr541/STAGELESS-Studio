import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/** Layout, patterns and the pure storm field of THUNDER GOD. Native Y-up, metres, the reference camera looking toward negative Z. */
export const CINEMA2_THUNDER_GOD_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('thunder-god-native')

export const THUNDER_GOD_PATTERNS = [
  { value: 'stormheart', label: 'Stormheart' },
  { value: 'pillar-circuit', label: 'Pillar Circuit' },
  { value: 'counter-strike', label: 'Counter Strike' },
  { value: 'ascending-charge', label: 'Ascending Charge' },
  { value: 'thunder-crown', label: 'Thunder Crown' },
  { value: 'hammerfall', label: 'Hammerfall' },
] as const
export type ThunderGodPattern = (typeof THUNDER_GOD_PATTERNS)[number]['value']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const THUNDER_GOD_PALETTE = {
  lightning: hex('d4e9ff'), energy: hex('639cff'), bronze: hex('d1a86b'), stone: hex('5a6271'), sky: hex('101a29'),
} as const satisfies Record<string, Cinema2Color>
export type ThunderGodPalette = { -readonly [K in keyof typeof THUNDER_GOD_PALETTE]: Cinema2Color }

export type ThunderGodVec = readonly [number, number, number]

export const TG_PILLARS = 6
export const TG_RING_SEGMENTS = 24
export const TG_PILLAR_RADIUS = 6.95
/** Half diagonal of the widest part of a monolith (its capital). */
export const TG_PILLAR_CLEARANCE = 1.07
export const TG_HAMMER_HOME: ThunderGodVec = [0, 3.02, 0]
export const TG_HAMMER_SCALE = 1.16
export const TG_ALTAR_TOP = 1.54
/** The deepest the hammer may sink below home without its tilted head touching the altar. */
export const TG_HAMMER_MIN_LIFT = -0.1
export const TG_CAMERA_BOUNDS = { min: [-13, 1.6, -13.5], max: [13, 11.6, 13.5] } as const

export interface ThunderGodPillar { index: number; angle: number; x: number; z: number; height: number; side: -1 | 1; capTop: ThunderGodVec }
/** The six monoliths, in the order they stand around the court. The two tall ones face the reference camera. */
export const TG_PILLAR_LAYOUT: readonly ThunderGodPillar[] = [18, 48, 132, 162, 225, 315].map((degrees, index) => {
  const angle = degrees * Math.PI / 180, x = TG_PILLAR_RADIUS * Math.cos(angle), z = TG_PILLAR_RADIUS * Math.sin(angle)
  const height = index === 0 || index === 3 ? 5.55 : 4.85
  return { index, angle, x, z, height, side: x < 0 ? -1 : 1, capTop: [x * 0.95, height + 0.25, z] }
})

/** Camera views taken from the five reference studies (position, target). */
export const THUNDER_GOD_VIEWS = {
  hero: { position: [0, 3.45, 12.6], target: [0, 3.75, 0] },
  ascension: { position: [-5.5, 1.9, 10], target: [0, 3.85, 0] },
  sigil: { position: [2.6, 3.8, 5.2], target: [0, 4.15, 0] },
  reveal: { position: [5, 11.3, 10.5], target: [0, 2.85, 0] },
  reverse: { position: [-1.5, 3.5, -12.5], target: [0, 3.8, 0] },
} as const satisfies Record<string, { position: ThunderGodVec; target: ThunderGodVec }>

/** A slow orbit that stays outside the ring of monoliths. */
export const THUNDER_GOD_TOUR: readonly ThunderGodVec[] = [
  [0, 3.45, 12.6], [-8.4, 2.4, 8.6], [-12, 3.6, 0], [-8.6, 5.2, -8.4], [-1.5, 3.5, -12.5], [8.4, 3, -8.6], [12, 4.6, 0], [8.4, 6.4, 8.6], [0, 3.45, 12.6],
]

export interface ThunderGodStormInput {
  pattern: ThunderGodPattern
  beat: number
  bass: number; mid: number; high: number; energy: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; bar: number; phrase: number; drop: number; section: number
  hasRhythm: boolean
  /** 0 idle, 1 fully engaged. */
  engage: number
}

export interface ThunderGodStorm {
  /** Energy channel level and fill height (from the floor up) per monolith. */
  pillar: Float32Array; fill: Float32Array
  /** Lightning from the hammer to each monolith. */
  arc: Float32Array
  ring: Float32Array
  /** The three lobes of the hammer's knot. */
  lobes: Float32Array
  circuit: number
  /** Bolts from the pommel into the sky, arcs crawling over the hammer head, and the strike down to the altar. */
  skyArc: number; headArc: number; altarArc: number
  /** Distant sheet lightning. */
  skyFlash: number
  /** Hammer height offset from home, in metres (negative falls toward the altar). */
  hammerLift: number
}

export const createThunderGodStorm = (): ThunderGodStorm => ({
  pillar: new Float32Array(TG_PILLARS), fill: new Float32Array(TG_PILLARS), arc: new Float32Array(TG_PILLARS),
  ring: new Float32Array(TG_RING_SEGMENTS), lobes: new Float32Array(3),
  circuit: 0, skyArc: 0, headArc: 0, altarArc: 0, skyFlash: 0, hammerLift: 0,
})

const clamp = (value: number) => value < 0 ? 0 : value > 1 ? 1 : value
const frac = (value: number) => value - Math.floor(value)
const mod = (value: number, size: number) => ((value % size) + size) % size
const crest = (cycles: number) => (0.5 + 0.5 * Math.cos(cycles * Math.PI * 2)) ** 2
/** Ring segment 0 starts facing the reference camera. */
const ringCycle = (segment: number) => segment / TG_RING_SEGMENTS

/** What every light family and the hammer do this frame. Writes into `out`; deterministic in its inputs. */
export function thunderGodStorm(input: Readonly<ThunderGodStormInput>, out: ThunderGodStorm = createThunderGodStorm()): ThunderGodStorm {
  const { beat, bass, mid, high, energy, build, downbeat, drop, phrase } = input
  const beatPhase = frac(beat), barPhase = frac(beat / 4)
  // Without rhythm facts the pattern still moves on the beat clock.
  const metronome = 1 - beatPhase
  const kick = input.hasRhythm ? input.kick : mod(Math.floor(beat), 2) === 0 ? metronome : 0
  const snare = input.hasRhythm ? input.snare : mod(Math.floor(beat), 2) === 1 ? metronome : 0
  const sectionShift = input.section > 0.05 ? 1 : 0
  let circuit = 0.5 + 0.3 * high + 0.25 * mid, skyArc = 0, headArc = 0.5 + 0.5 * energy, altarArc = 0, skyFlash = 0, lift = 0

  for (let i = 0; i < TG_PILLARS; i++) {
    const pillar = TG_PILLAR_LAYOUT[i]!
    const side = pillar.side < 0 ? kick : snare
    let level = 0, fill = 1, arc = 0
    switch (input.pattern) {
      case 'pillar-circuit': {
        const age = mod(mod(Math.floor(beat), TG_PILLARS) - i, TG_PILLARS)
        level = age === 0 ? 1 : age === 1 ? 0.45 : 0.08
        arc = age === 0 ? 1 : age === 1 ? 0.3 * (1 - beatPhase) : 0
        break
      }
      case 'counter-strike':
        level = 0.1 + 0.9 * side
        arc = clamp(side * 1.4 - 0.25)
        break
      case 'ascending-charge': {
        fill = clamp(Math.max(build, frac(beat / 4 - i * 0.03)) * 1.08)
        level = 0.35 + 0.65 * fill
        arc = clamp((fill - 0.78) * 5)
        break
      }
      case 'thunder-crown': {
        const pair = mod(Math.floor(beat) - i + sectionShift, 3) === 0
        level = pair ? 1 : 0.16
        arc = pair ? clamp(metronome * 0.8) : 0
        break
      }
      case 'hammerfall': {
        // A flash that runs outward from the front of the court after each bar line.
        const order = Math.abs(Math.sin(pillar.angle / 2 - Math.PI / 4))
        const wave = clamp(1 - Math.abs(barPhase * 2.2 - order) * 3)
        level = 0.12 + 0.88 * wave
        arc = clamp(wave * 1.2 - 0.2)
        break
      }
      default: {
        // Stormheart: every channel alive, the tall front pair permanently arced, the rest answering kick and snare.
        level = 0.6 + 0.4 * crest(beat / 2 - i / TG_PILLARS)
        arc = i === mod(sectionShift, 6) || i === mod(3 + sectionShift, 6) ? 0.75 + 0.25 * side : clamp(side * 1.3 - 0.45)
      }
    }
    level = clamp(Math.max(level, drop) + bass * 0.18 * level + downbeat * 0.15)
    arc = clamp(Math.max(arc, drop * 0.95))
    // Vocals thin the discretionary lightning.
    out.arc[i] = arc * (1 - 0.35 * clamp(input.vocal)) * input.engage
    out.pillar[i] = level * input.engage + 0.07 * (1 - input.engage)
    out.fill[i] = fill * input.engage + (1 - input.engage)
  }

  switch (input.pattern) {
    case 'pillar-circuit': skyArc = 0.15 + input.bar * 0.8; break
    case 'counter-strike': skyArc = 0.2 + 0.6 * downbeat; headArc = clamp(Math.max(kick, snare)); altarArc = kick * 0.8; break
    case 'ascending-charge': skyArc = clamp((barPhase - 0.75) * 4 + build * 0.4); lift = 0.34 * Math.max(build, barPhase); circuit = barPhase; break
    case 'thunder-crown': skyArc = 0.75 + 0.25 * metronome; skyFlash = 0.35 * metronome * metronome; break
    case 'hammerfall': {
      const fall = clamp(1 - barPhase * 3)
      lift = 0.42 * Math.sin(Math.PI * barPhase) - 0.1 * Math.max(fall, drop)
      altarArc = Math.max(fall, downbeat); skyArc = 0.3 + 0.7 * fall
      break
    }
    default: skyArc = 0.7 + 0.3 * downbeat; altarArc = 0.35 + 0.65 * kick
  }
  out.skyArc = clamp(Math.max(skyArc, drop)) * input.engage
  out.headArc = clamp(Math.max(headArc, drop)) * input.engage
  out.altarArc = clamp(Math.max(altarArc, drop)) * input.engage
  out.circuit = clamp(circuit + downbeat * 0.3) * input.engage + 0.12 * (1 - input.engage)
  out.skyFlash = clamp(skyFlash + drop * 0.9 + input.bar * 0.3 + phrase * 0.5) * input.engage
  out.hammerLift = (lift + bass * 0.05) * input.engage

  for (let i = 0; i < TG_RING_SEGMENTS; i++) {
    const u = ringCycle(i)
    let level: number
    switch (input.pattern) {
      case 'pillar-circuit': level = 0.12 + 0.88 * crest(u - frac(beat / TG_PILLARS)) ** 2; break
      case 'counter-strike': level = 0.1 + 0.9 * (i < TG_RING_SEGMENTS / 2 ? snare : kick); break
      case 'ascending-charge': level = u <= Math.max(build, barPhase) ? 1 : 0.08; break
      case 'thunder-crown': level = 0.2 + 0.8 * crest(u * 3 - beat / 2); break
      case 'hammerfall': level = 0.1 + 0.9 * clamp(1 - Math.abs(barPhase * 1.6 - Math.min(u, 1 - u) * 2) * 3); break
      default: level = 0.72 + 0.28 * crest(u - beat / 4)
    }
    out.ring[i] = clamp(level + downbeat * 0.2 + drop) * input.engage + 0.08 * (1 - input.engage)
  }
  for (let lobe = 0; lobe < 3; lobe++) {
    let level = 0.7 + 0.3 * energy
    if (input.pattern === 'pillar-circuit') level = mod(Math.floor(beat), 3) === lobe ? 1 : 0.3
    else if (input.pattern === 'ascending-charge') level = clamp(barPhase * 3 - lobe + build)
    else if (input.pattern === 'counter-strike') level = 0.3 + 0.7 * (lobe === 0 ? kick : lobe === 1 ? snare : downbeat)
    out.lobes[lobe] = clamp(level + downbeat * 0.3 + drop) * input.engage + 0.1 * (1 - input.engage)
  }
  return out
}
