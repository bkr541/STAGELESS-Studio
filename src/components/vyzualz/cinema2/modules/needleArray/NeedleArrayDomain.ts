import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * Layout, patterns and the pure field of NEEDLE ARRAY: a mechanical spider in a clearing of canted needle towers.
 * Native Y-up, metres, the spider faces +Z. Everything here is deterministic (seed 92230) and allocation-free per frame.
 */
export const CINEMA2_NEEDLE_ARRAY_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('needle-array-native')

export const NEEDLE_ARRAY_PATTERNS = [
  { value: 'bend', label: 'Bend' },
  { value: 'ripple', label: 'Ripple' },
  { value: 'recoil', label: 'Recoil' },
  { value: 'convergence', label: 'Convergence' },
  { value: 'overcharge', label: 'Overcharge' },
  { value: 'pounce', label: 'Pounce' },
  { value: 'shockwave', label: 'Shockwave' },
] as const
export type NeedleArrayPattern = (typeof NEEDLE_ARRAY_PATTERNS)[number]['value']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const NEEDLE_ARRAY_PALETTE = {
  background: hex('111a26'), armor: hex('485765'), needle: hex('343c36'), energy: hex('b3e65b'), trim: hex('8a97a1'), ground: hex('28312c'),
} as const satisfies Record<string, Cinema2Color>
export type NeedleArrayPalette = { -readonly [K in keyof typeof NEEDLE_ARRAY_PALETTE]: Cinema2Color }

export type NeedleArrayVec = readonly [number, number, number]

export const NA_SEED = 92230
export const NA_LEGS = 8
export const NA_BANKS = 8
export const NA_ARCS = 16
export const NA_SHOCK_RINGS = 4
export const NA_CHARGE_RINGS = 3
/** Ground speed of a shock ring and the lag between echoes. */
export const NA_SHOCK_SPEED = 11
export const NA_SHOCK_LAG = 0.55
export const NA_BODY_Y = 2.55
export const NA_CAMERA_BOUNDS = { min: [-16, 0.5, -16], max: [16, 12, 16] } as const
/** Towers and the spider keep this clear of every authored camera path. */
export const NA_CAMERA_CLEARANCE = 3.5
/** Radius of the open clearing around the spider. */
export const NA_CLEARING = 9.5

/** Reference studies (position, target, vertical FOV). */
export const NEEDLE_ARRAY_VIEWS = {
  pounce: { position: [0.05, 0.8, 7.6], target: [0, 2.75, 0.9], fov: 63 },
  overcharge: { position: [5.8, 8.2, 10], target: [0, 2.1, 0], fov: 48 },
  convergence: { position: [-10, 3.9, 12.3], target: [0, 3.6, -1.2], fov: 50 },
  shockwave: { position: [10.2, 1.45, 5.8], target: [0, 2.46, -0.4], fov: 50 },
} as const satisfies Record<string, { position: NeedleArrayVec; target: NeedleArrayVec; fov: number }>

/** A slow orbit just outside the clearing. */
export const NEEDLE_ARRAY_TOUR: readonly NeedleArrayVec[] = [
  [0.05, 0.8, 7.6], [-9.5, 3.2, 9.5], [-13, 4.4, 0], [-9, 3.2, -9.5], [0, 3.6, -13], [9.5, 5.2, -9], [13, 3, 0], [9.5, 6.5, 9.5], [0.05, 0.8, 7.6],
]

export const naSeeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const TAU = Math.PI * 2
const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }
const wrap = (v: number, m: number) => ((v % m) + m) % m
const tri = (x: number, w: number) => Math.max(0, 1 - Math.abs(x) / w)
/** A triangular pulse once per cycle of `phase`, `w` cycles wide on each side. */
const pulse = (phase: number, w: number) => tri(wrap(phase + 0.5, 1) - 0.5, w)

/** Leg yaws, measured from +Z toward +X: four on the right (front to back), four on the left. */
export const NA_LEG_YAWS: readonly number[] = [25, 65, 110, 150, -25, -65, -110, -150].map(d => d * Math.PI / 180)
/** The order the legs take their turn when the spider paces to the beat. */
export const NA_STEP_ORDER: readonly number[] = [0, 5, 2, 7, 1, 4, 3, 6]
const STEP_SLOT = (() => { const slot = new Array<number>(NA_LEGS).fill(0); NA_STEP_ORDER.forEach((leg, i) => { slot[leg] = i }); return slot })()

export interface NeedleTower {
  index: number; x: number; z: number; height: number; width: number; layer: 0 | 1 | 2
  distance: number; azimuth: number; /** 0 at the clearing edge, 1 at the far horizon. */ rank: number; bank: number
  yaw: number; cantX: number; cantZ: number
}
const LAYERS = [
  { count: 40, from: 9.5, to: 24, height: [13, 22], width: [0.7, 1.1] },
  { count: 56, from: 24, to: 52, height: [20, 34], width: [0.9, 1.5] },
  { count: 64, from: 52, to: 100, height: [30, 56], width: [1.3, 2.4] },
] as const
export const NA_TOWER_FAR = 100
/** Fraction of a tower's height at which it hinges. */
export const NA_HINGE = 0.5

/** Points the cameras may occupy: every view and a fine sampling of the tour. */
export function naCameraKeepOut(): NeedleArrayVec[] {
  const points: NeedleArrayVec[] = Object.values(NEEDLE_ARRAY_VIEWS).map(v => v.position)
  NEEDLE_ARRAY_TOUR.slice(1).forEach((to, i) => {
    const from = NEEDLE_ARRAY_TOUR[i]!
    for (let t = 0; t < 1; t += 0.05) points.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t])
  })
  return points
}

const nearestLeg = (azimuth: number) => {
  let best = 0, gap = Infinity
  NA_LEG_YAWS.forEach((yaw, i) => {
    const d = Math.abs(wrap(azimuth - yaw + Math.PI, TAU) - Math.PI)
    if (d < gap) { gap = d; best = i }
  })
  return best
}

export const NEEDLE_ARRAY_TOWERS: readonly NeedleTower[] = (() => {
  const random = seededTowers(), keep = naCameraKeepOut(), towers: NeedleTower[] = []
  const between = (a: number, b: number) => a + (b - a) * random()
  LAYERS.forEach((layer, layerIndex) => {
    let placed = 0, attempts = 0
    while (placed < layer.count && attempts++ < layer.count * 60) {
      const azimuth = between(-Math.PI, Math.PI), distance = Math.sqrt(between(layer.from ** 2, layer.to ** 2))
      const x = Math.sin(azimuth) * distance, z = Math.cos(azimuth) * distance, width = between(layer.width[0], layer.width[1])
      if (towers.some(o => Math.hypot(o.x - x, o.z - z) < 2.6 + (o.width + width) * 0.8)) continue
      if (keep.some(p => Math.hypot(p[0] - x, p[2] - z) < NA_CAMERA_CLEARANCE + width)) continue
      towers.push({
        index: towers.length, x, z, height: between(layer.height[0], layer.height[1]), width, layer: layerIndex as 0 | 1 | 2, distance, azimuth,
        rank: (distance - LAYERS[0].from) / (NA_TOWER_FAR - LAYERS[0].from), bank: nearestLeg(azimuth),
        yaw: Math.atan2(-x, -z), cantX: between(-0.05, 0.16), cantZ: between(-0.1, 0.1),
      })
      placed++
    }
  })
  return towers
})()
function seededTowers() { return naSeeded(NA_SEED) }
export const NA_TOWERS = NEEDLE_ARRAY_TOWERS.length

/** The towers that throw arcs to the collector fins: two near ones per bank, widest apart in distance first. */
export const NA_ARC_TOWERS: readonly number[] = (() => {
  const out: number[] = []
  for (let bank = 0; bank < NA_BANKS; bank++) {
    const own = NEEDLE_ARRAY_TOWERS.filter(t => t.bank === bank).sort((a, b) => a.layer - b.layer || a.distance - b.distance)
    out.push(own[0]!.index, (own[1] ?? own[0]!).index)
  }
  return out
})()
/** Towers of each bank's nearest layer, for the bank level the score and lights read. */
const BANK_MEMBERS: readonly (readonly number[])[] = Array.from({ length: NA_BANKS }, (_, bank) => NEEDLE_ARRAY_TOWERS.filter(t => t.bank === bank && t.layer === 0).map(t => t.index))

export interface NeedleArrayField {
  /** Hinge deflection toward (+) or away from (-) the spider, -1..1. */
  bend: Float32Array
  /** Sideways hinge deflection, -1..1. */
  sway: Float32Array
  charge: Float32Array
  arc: Float32Array
  bank: Float32Array
  legReach: Float32Array
  /** Metres a foot is held off the ground. */
  legLift: Float32Array
  legSwing: Float32Array
  /** Radius (m) and brightness of each ground shock ring. */
  ring: Float32Array
  ringLevel: Float32Array
  charging: Float32Array
  bodyLift: number
  bodyForward: number
  bodyPitch: number
  fin: number
  eyes: number
  core: number
  floor: number
  flash: number
  spin: number
}
export function createNeedleArrayField(): NeedleArrayField {
  return {
    bend: new Float32Array(NA_TOWERS), sway: new Float32Array(NA_TOWERS), charge: new Float32Array(NA_TOWERS), arc: new Float32Array(NA_ARCS),
    bank: new Float32Array(NA_BANKS), legReach: new Float32Array(NA_LEGS).fill(3.3), legLift: new Float32Array(NA_LEGS), legSwing: new Float32Array(NA_LEGS),
    ring: new Float32Array(NA_SHOCK_RINGS), ringLevel: new Float32Array(NA_SHOCK_RINGS), charging: new Float32Array(NA_CHARGE_RINGS),
    bodyLift: 0, bodyForward: 0, bodyPitch: 0, fin: 0.2, eyes: 0.12, core: 0.1, floor: 0, flash: 0, spin: 0,
  }
}

export interface NeedleArrayInput {
  pattern: NeedleArrayPattern
  beat: number
  bass: number; mid: number; high: number; energy: number; vocal: number; build: number
  kick: number; snare: number; downbeat: number; bar: number; phrase: number; drop: number; section: number
  hasRhythm: boolean
  engage: number
  /** Beats since the last shock-triggering event; large when there has been none. */
  eventAge: number
}

const POUNCE_CYCLE = 8
const POUNCE_LAND = 0.68

/** The whole array for one instant: pure in its input, so a seek or a pause lands on exactly the same picture. */
export function needleArrayField(input: NeedleArrayInput, out: NeedleArrayField = createNeedleArrayField()): NeedleArrayField {
  const { pattern, beat, bass, mid, high, energy, kick, snare, drop, build } = input
  const e = clamp01(input.engage)
  const rhythm = input.hasRhythm ? 1 : 0.55

  // ── Narrative progress shared by the charge-up patterns ──────────────────
  let acc = 0, crouch = 0, lift = 0, forward = 0, launch = 0, landed = 0
  if (pattern === 'convergence') acc = smooth(wrap(beat, 16) / 14)
  else if (pattern === 'overcharge') acc = clamp01(smooth(wrap(beat, 16) / 12) * 0.75 + build * 0.35 + drop * 0.2)
  else if (pattern === 'pounce') {
    const p = wrap(beat, POUNCE_CYCLE) / POUNCE_CYCLE
    if (p < 0.5) { acc = smooth(p / 0.5); crouch = acc }
    else if (p < POUNCE_LAND) {
      const u = (p - 0.5) / (POUNCE_LAND - 0.5)
      launch = Math.sin(u * Math.PI); lift = 2.1 * launch; forward = 1.5 * smooth(u); crouch = 1 - smooth(u * 2.2)
    } else {
      const age = (p - POUNCE_LAND) * POUNCE_CYCLE
      forward = 1.5 * (1 - smooth((p - POUNCE_LAND) / 0.3)); crouch = 0.55 * Math.exp(-age * 1.6); landed = Math.exp(-age * 1.2)
    }
  }
  if (pattern === 'recoil') crouch = Math.max(crouch, 0.3 * kick * rhythm + 0.18 * snare * rhythm)
  if (pattern === 'shockwave') { crouch = 0.55 + 0.2 * kick * rhythm; acc = 0.6 }

  // ── Shock rings ──────────────────────────────────────────────────────────
  const cycleAge = pattern === 'pounce' ? wrap(beat - POUNCE_LAND * POUNCE_CYCLE, POUNCE_CYCLE) : pattern === 'shockwave' ? wrap(beat, 4) : Infinity
  const age = Math.min(input.eventAge, cycleAge), strength = pattern === 'shockwave' ? 0.85 : 1
  for (let k = 0; k < NA_SHOCK_RINGS; k++) {
    const t = age - k * NA_SHOCK_LAG, radius = t > 0 ? t * NA_SHOCK_SPEED : 0
    out.ring[k] = radius
    out.ringLevel[k] = t > 0 && radius < 120 ? e * strength * smooth(t / 0.12) * (1 - radius / 120) ** 1.6 * (1 - 0.18 * k) : 0
  }

  // ── Towers ───────────────────────────────────────────────────────────────
  out.bank.fill(0)
  for (let i = 0; i < NA_TOWERS; i++) {
    const t = NEEDLE_ARRAY_TOWERS[i]!, near = 1 - t.rank
    const shimmer = 0.75 + 0.25 * Math.sin(i * 12.9898 + beat * 3.1)
    let bend = e * (0.08 + 0.45 * bass * (0.4 + 0.6 * near))
    let sway = e * 0.1 * Math.sin(beat * Math.PI / 4 + t.azimuth * 3 + t.rank * 7) * (0.4 + mid)
    let charge = e * (0.06 + 0.22 * high + 0.1 * energy) * shimmer
    switch (pattern) {
      case 'bend':
        bend += e * 0.25 * Math.sin(beat * Math.PI / 2 - t.rank * 4) * (0.4 + bass)
        charge += e * 0.8 * pulse(beat / 8 - t.bank / 8, 0.07) * (0.5 + 0.5 * mid) + e * input.downbeat * 0.3 * near * rhythm
        break
      case 'ripple': {
        const phase = beat / 4 - t.rank * 1.4
        charge += e * 0.9 * pulse(phase, 0.14) * (0.55 + 0.45 * mid)
        bend += e * 0.5 * Math.sin(phase * TAU) * (0.35 + bass)
        break
      }
      case 'recoil': {
        const odd = (Math.floor(beat / 4) + t.bank) % 2 === 0 ? 1 : 0
        bend += e * 0.15 - e * rhythm * (kick * 0.85 * (0.4 + 0.6 * near) + odd * snare * 0.9)
        charge += e * rhythm * (kick * 0.7 * near + odd * snare * 0.9)
        break
      }
      case 'convergence': {
        const front = 1.05 - acc * 1.15
        charge += e * smooth((t.rank - front) / 0.18 + 0.5) * (0.5 + 0.5 * mid)
        bend += e * (0.2 + 0.6 * acc) * (0.5 + 0.5 * near)
        break
      }
      case 'overcharge':
        charge += e * (0.35 + 0.65 * acc) * (0.75 + 0.25 * high) * (0.8 + 0.2 * Math.sin(beat * 16 + i))
        bend += e * (0.35 + 0.25 * acc) + e * 0.04 * Math.sin(beat * 30 + i * 3) * acc
        break
      case 'pounce':
        charge += e * (acc * 0.7 * smooth((near - 0.2) * 2) + launch * 0.5 + landed * 0.6 * near)
        bend += e * (crouch * 0.7 * (0.5 + 0.5 * near) + launch * 0.25)
        break
      case 'shockwave':
        bend += e * 0.15
        charge += e * 0.2 * near
        break
    }
    // The shock ring pulls each tower back as it passes, then lets it spring forward.
    let recoil = 0
    for (let k = 0; k < NA_SHOCK_RINGS; k++) {
      const x = (out.ring[k]! - t.distance) / 7
      const w = x < -1 ? 0 : x < 0 ? 1 + x : Math.exp(-x * 0.8)
      recoil = Math.max(recoil, w * out.ringLevel[k]!)
    }
    bend -= recoil * 0.9; charge += recoil * 0.7
    out.bend[i] = Math.max(-1, Math.min(1, bend)); out.sway[i] = Math.max(-1, Math.min(1, sway)); out.charge[i] = clamp01(charge)
  }
  for (let bank = 0; bank < NA_BANKS; bank++) {
    const members = BANK_MEMBERS[bank]!
    let sum = 0
    for (const index of members) sum += out.charge[index]!
    out.bank[bank] = members.length ? sum / members.length : 0
  }

  // ── Arcs: from tower emitters to the collector fins ──────────────────────
  const gain = pattern === 'convergence' ? 0.6 + 0.7 * acc : pattern === 'overcharge' ? 0.9 + 0.6 * acc : pattern === 'pounce' ? 0.7 + acc * 0.7 : pattern === 'recoil' ? 1.2 : 1
  for (let j = 0; j < NA_ARCS; j++) out.arc[j] = clamp01((out.charge[NA_ARC_TOWERS[j]!]! * gain - 0.3) / 0.7)

  // ── Spider ───────────────────────────────────────────────────────────────
  for (let i = 0; i < NA_LEGS; i++) {
    const front = i % 4 === 0, rear = i % 4 === 3
    let reach = 3.3 + 0.2 * bass + (front ? 0.5 : rear ? -0.3 : 0)
    const tap = input.hasRhythm ? pulse((beat - STEP_SLOT[i]!) / 8, 0.08) : 0
    let up = 0
    switch (pattern) {
      case 'bend': up = tap * 0.65; break
      case 'ripple': up = tap * 0.45; break
      case 'recoil': reach += 0.45 * kick * rhythm; break
      case 'convergence': up = front ? 1.1 * acc : tap * 0.3; reach += (front ? 0.9 : 0.3) * acc; break
      case 'overcharge': reach -= 0.2 * acc; up = 0.05 * Math.sin(beat * 40 + i * 2) * acc; break
      case 'pounce': reach += crouch * 0.8 + (front ? 1.4 * launch + 1.1 * landed : 0.4 * landed); up = launch * (front ? 1.5 : 1) + (front ? 0.4 : 0) * acc; break
      case 'shockwave': reach = 4.3 + (front ? 0.3 : 0); break
    }
    out.legReach[i] = reach; out.legLift[i] = Math.max(0, up) * e
    out.legSwing[i] = e * 0.12 * Math.sin(beat * Math.PI / 4 + i) * mid
  }
  const bodyDrop = pattern === 'shockwave' ? 0.7 : pattern === 'pounce' ? 1 : pattern === 'recoil' ? 0.7 : 0
  out.bodyLift = (lift - crouch * bodyDrop + (pattern === 'overcharge' ? 0.35 * acc : 0) + 0.12 * bass * (1 - crouch)) * e
  out.bodyForward = forward * e
  out.bodyPitch = -(pattern === 'pounce' ? 0.3 * launch + 0.12 * crouch : 0) * e
  out.fin = clamp01(pattern === 'convergence' ? 0.3 + 0.7 * acc : pattern === 'overcharge' ? 0.6 + 0.4 * acc : pattern === 'pounce' ? 0.25 + 0.75 * Math.max(launch, acc * 0.5)
    : pattern === 'shockwave' ? 0.9 : pattern === 'recoil' ? 0.3 + 0.5 * snare * rhythm : 0.25 + 0.45 * mid) * (0.35 + 0.65 * e)
  out.eyes = 0.12 + e * (0.5 + 0.38 * energy + 0.12 * kick)
  out.core = 0.1 + e * clamp01(0.25 + 0.55 * bass + (pattern === 'overcharge' || pattern === 'convergence' || pattern === 'pounce' ? 0.5 * acc : 0))
  out.floor = clamp01(e * (0.15 + 0.25 * bass + 0.4 * kick * rhythm))
  out.flash = e * drop
  out.spin = beat * 0.35
  const charging = pattern === 'overcharge' ? acc * (0.6 + 0.4 * high) : pattern === 'convergence' ? acc * 0.6 : pattern === 'pounce' ? acc * 0.8 : 0.1 * energy
  for (let k = 0; k < NA_CHARGE_RINGS; k++) out.charging[k] = clamp01(e * charging * (1.15 - 0.2 * k))
  return out
}
