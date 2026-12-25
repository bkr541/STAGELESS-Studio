import type { MetroCity } from './MetropolisCity'
import { METRO_PANEL_COUNT, type MetroPattern } from './MetropolisDomain'

/**
 * METROPOLIS's choreography: what every LED strip, tower and screen does at a moment of the music. The patterns work with height up a
 * tower, the two halves of the city and the kind of strip. A finished city, and above all a drop, spotlights one screen at a time.
 */
export interface MetroInput {
  pattern: MetroPattern
  beat: number
  bass: number; high: number; energy: number; vocal: number
  kick: number; snare: number; downbeat: number; drop: number
  snareSide: -1 | 1
  /** 0 with no music source, 1 with one. */
  engage: number
  /** The city is finished (construction complete). */
  complete: boolean
  /** A drop is being held. */
  dropping: boolean
  /** Strength of the spotlighting, 0-1. */
  spotlight: number
}

export interface MetroField {
  strip: Float32Array
  /** Neon spill on each tower's structure. */
  tower: Float32Array
  panel: Float32Array
  /** Level of the facade windows. */
  windows: number
  /** The spotlit panel, or -1. */
  focus: number
}

export function createMetroField(city: MetroCity): MetroField {
  return { strip: new Float32Array(city.strips.length), tower: new Float32Array(city.towers.length), panel: new Float32Array(METRO_PANEL_COUNT), windows: 0.5, focus: -1 }
}

const clamp01 = (v: number) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0
const frac = (v: number) => v - Math.floor(v)
const bell = (distance: number, width: number) => Math.exp(-((distance / width) ** 2))
const hash = (a: number, b: number) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453)
/** Heights are measured against this, so a sweep crosses the whole skyline together. */
const SKY = 70
/** The order the spotlight takes the panels: left to right, the way the eye reads the poster. */
export const METRO_FOCUS_ORDER = [0, 3, 4, 1, 5, 6, 2] as const

export function metropolisField(city: MetroCity, input: MetroInput, out: MetroField): MetroField {
  const { beat, pattern } = input
  const engage = clamp01(input.engage), bass = clamp01(input.bass), high = clamp01(input.high), kick = clamp01(input.kick)
  const snare = clamp01(input.snare), downbeat = clamp01(input.downbeat), vocal = clamp01(input.vocal), drop = input.dropping ? 1 : clamp01(input.drop)

  // At rest the city holds an even night lighting with every screen readable.
  if (engage <= 0) {
    out.strip.fill(0.72); out.tower.fill(0.5); out.panel.fill(0.85); out.windows = 0.5; out.focus = -1
    return out
  }

  // A finished city takes a screen a bar at a time; a drop takes one a beat.
  const spotlight = clamp01(input.spotlight)
  const spotting = spotlight > 0 && (input.complete || drop > 0.5)
  const step = drop > 0.5 ? Math.floor(beat) : Math.floor(beat / 4)
  out.focus = spotting ? METRO_FOCUS_ORDER[((step % METRO_FOCUS_ORDER.length) + METRO_FOCUS_ORDER.length) % METRO_FOCUS_ORDER.length]! : -1
  const focusTower = out.focus >= 0 ? city.panels.find(p => p.index === out.focus)?.tower ?? -1 : -1
  const others = 1 - spotlight * (drop > 0.5 ? 0.72 : 0.45)
  const hit = Math.exp(-frac(beat) * 4), even = ((Math.floor(beat) % 2) + 2) % 2

  for (let t = 0; t < city.towers.length; t++) {
    const tower = city.towers[t]!
    let level: number
    switch (pattern) {
      case 'skyline': level = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(beat * Math.PI / 8 + t * 1.7)); break
      case 'ascend': level = 0.3 + 0.35 * hit; break
      case 'relay': level = (tower.side === 1 ? 1 : 0) === even ? 0.45 + 0.55 * hit : 0.12; break
      case 'sweep': level = 0.3 + 0.5 * bell(frac(beat / 4) - 0.5, 0.25); break
      case 'grid': level = 0.3 + 0.55 * kick; break
      case 'spire': level = 0.25 + 0.5 * bell(frac(beat / 2 + t * 0.21) - 0.5, 0.2); break
      case 'overload': level = (t + Math.floor(beat * 2)) % 3 === 0 ? 1 : 0.35; break
    }
    level = level * (0.8 + 0.4 * bass) + 0.3 * downbeat + (tower.side === input.snareSide ? 0.35 * snare : 0)
    if (spotting) level = t === focusTower ? 1.25 : level * others
    out.tower[t] = clamp01(level / 1.4) * 1.4 * engage + 0.5 * (1 - engage)
  }

  // The tallest strip of each pattern below is in [0, 1]; the scene turns that into light.
  for (let i = 0; i < city.strips.length; i++) {
    const strip = city.strips[i]!, tower = city.towers[strip.tower]!
    const h = Math.min(1, strip.centre[1] / SKY), flat = strip.kind === 'ledge' || strip.kind === 'dash'
    let value: number
    switch (pattern) {
      case 'skyline': value = 0.28 + 0.5 * (0.5 + 0.5 * Math.sin(beat * Math.PI / 8 + strip.tower * 1.7 - h * 3)); break
      // Packets climb every tower, two to the height of the skyline.
      case 'ascend': value = 0.1 + 0.9 * Math.exp(-frac(beat - h * 2 - strip.tower * 0.13) * 5); break
      // The two halves of the city trade every beat.
      case 'relay': value = (tower.side === 1 ? 1 : 0) === even ? 0.35 + 0.65 * hit : 0.07; break
      // One plane of light crosses the whole skyline up and back each two bars.
      case 'sweep': value = 0.08 + 0.92 * bell(h - Math.abs(frac(beat / 8) * 2 - 1), 0.07); break
      case 'grid': value = flat ? ((Math.floor(h * 14) + Math.floor(beat * 2)) % 3 === 0 ? 1 : 0.08) : 0.16 + 0.7 * kick; break
      case 'spire': value = 0.08 + 0.92 * Math.exp(-frac(beat * 0.5 + h * 2 + strip.tower * 0.07) * 4); break
      case 'overload': value = (strip.tower + Math.floor(beat * 2)) % 3 === 0 || flat ? 0.6 + 0.4 * hit : 0.25; break
    }
    value *= 0.8 + 0.45 * bass
    if (h < 0.12 || strip.kind === 'ground') value = Math.max(value, 0.9 * kick)
    if (tower.side === input.snareSide) value += 0.4 * snare
    if (strip.kind === 'crown') value = Math.max(value, high * (hash(strip.order, Math.floor(beat * 4)) > 0.45 ? 1 : 0.2))
    if (strip.kind === 'ledge') value = Math.max(value, 0.85 * downbeat)
    if (strip.kind === 'frame') value = Math.max(0.55 + 0.45 * value, drop * hit)
    if (spotting) {
      if (strip.kind === 'frame') value = strip.panel === out.focus ? 1 : value * others * 0.8
      else value = strip.tower === focusTower ? Math.min(1, value * 1.25 + 0.3) : value * others
    }
    out.strip[i] = clamp01(value) * engage + 0.72 * (1 - engage)
  }

  for (let i = 0; i < METRO_PANEL_COUNT; i++) {
    const text = i >= 4
    let value = 0.82
    if (pattern === 'relay') { const panel = city.panels.find(p => p.index === i); value = panel && (city.towers[panel.tower]!.side === 1 ? 1 : 0) === even ? 1 : 0.55 }
    else if (pattern === 'ascend') value = 0.75 + 0.25 * hit
    else if (pattern === 'grid') value = 0.72 + 0.3 * kick
    else if (pattern === 'overload') value = (i + Math.floor(beat * 2)) % 3 === 0 ? 1.15 : 0.6
    // Voices bring the screens forward; kicks punch the typography.
    value += text ? 0.25 * kick + 0.2 * downbeat : 0.18 * vocal + 0.1 * downbeat
    if (spotting) value = i === out.focus ? 1.3 + 0.15 * hit : value * others
    out.panel[i] = Math.min(1.5, value) * engage + 0.85 * (1 - engage)
  }
  out.windows = (0.35 + 0.45 * bass + 0.2 * clamp01(input.energy) + 0.3 * drop) * engage + 0.5 * (1 - engage)
  return out
}
