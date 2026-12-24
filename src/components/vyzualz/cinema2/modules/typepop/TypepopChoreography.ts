/** How far each block stands out and how it is lit. Pure: the same music and beat always give the same wall. */
import { clamp01, TYPEPOP_PATTERNS, type TypepopPattern } from './TypepopDomain'
import type { TypepopCell } from './TypepopLayout'

const TAU = Math.PI * 2
/** Choreography delivers each channel scaled by Music Reactivity (default .8). */
const DRIVE_GAIN = 1.25
/** The hero's furthest draw back; blocks round it are held behind this. */
const HERO_NEAREST_WALL = .35

export interface TypepopDrive {
  low: number; mid: number; top: number; energy: number; build: number
  kick: number; snare: number; downbeat: number; phrase: number; drop: number
  /** Shared-clock position in beats; it holds while the transport is paused. */
  beat: number
  weights: readonly number[]
  letters: number
  /** False with no music or no reactivity: the wall then drifts on its own. */
  listening: boolean
}
export interface TypepopBlock {
  /** Local units toward the camera. */
  push: number
  /** Face, rim and side-circuit light, and how far colour moves to the accent. */
  face: number; edge: number; side: number; hot: number
  /** Size pulse of the middle word or model, about the centre of the wall. 1 for wall blocks. */
  swell: number
}

export function typepopDrive(response: Readonly<Record<string, number>>, weights: readonly number[], beat: number, letters: number, listening: boolean): TypepopDrive {
  const a = (key: string) => listening ? clamp01((response[key] ?? 0) * DRIVE_GAIN) : 0
  const energy = a('energy')
  return {
    low: Math.max(a('bass'), a('sub')), mid: Math.max(a('mid'), a('vocal'), energy * .7), top: Math.max(a('high'), a('air')),
    energy, build: a('build'), kick: a('kick'), snare: a('snare'), downbeat: a('downbeat'),
    phrase: Math.max(a('phrase'), a('section'), a('bar') * .7), drop: Math.max(a('drop'), a('impact') * .5),
    beat, weights, letters: Math.max(1, letters), listening,
  }
}

const fract = (value: number) => value - Math.floor(value)
const noise = (seed: number, step: number) => fract(Math.sin(seed * 91.7 + step * 17.37) * 43758.5453)
/** A rounded pulse around `centre` on a 0..1 loop. */
const lobe = (value: number, centre: number, width: number) => clamp01(1 - Math.abs(fract(value - centre + .5) - .5) / width)

/** Each program returns 0..1: how strongly this block is called forward. */
const PROGRAMS: Record<TypepopPattern, (cell: TypepopCell, d: TypepopDrive) => number> = {
  // Checkerboard pistons trade places every beat, driven by the low end.
  'pistons': (c, d) => (c.column + c.row + Math.floor(d.beat)) % 2 === 0 ? .25 + .75 * d.low : .08 * d.mid,
  // A ring leaves the centre once a beat.
  'shockwave': (c, d) => lobe(Math.hypot(c.u, c.v) * .7, fract(d.beat) * .9, .14) * (.35 + .65 * Math.max(d.low, d.energy)),
  // Spectrum across the wall: bass in the middle, mids then highs toward the edges.
  'equalizer': (c, d) => {
    const distance = Math.abs(c.u), band = distance < .34 ? d.low : distance < .67 ? d.mid : d.top
    return clamp01((band * (.65 + .35 * noise(c.column * .13, Math.floor(d.beat * 2))) - (c.v * .5 + .5)) * 3 + .35) * band
  },
  // A crest falls through the rows.
  'cascade': (c, d) => lobe(c.v * .6 + c.seed * .05, fract(-d.beat * .25), .13) * (.4 + .6 * d.mid),
  // Spiral arms turning about the hero.
  'vortex': (c, d) => lobe(Math.atan2(c.v, c.u) / TAU * 3 + Math.hypot(c.u, c.v) * 1.4, fract(d.beat * .25), .2) * (.3 + .7 * d.energy),
  // The phrase is typed out: one letter place at a time, everywhere it appears.
  'typewriter': (c, d) => c.letter % d.letters === Math.floor(d.beat * 2) % d.letters ? .35 + .65 * Math.max(d.mid, d.low) : 0,
  // The whole wall swells with the bass, centre first.
  'breathe': (c, d) => (.5 + .5 * Math.cos(TAU * (d.beat * .125 - Math.hypot(c.u, c.v) * .35))) * (.2 + .8 * d.low) * .8,
  // Single blocks jump out on the highs.
  'sparks': (c, d) => noise(c.seed, Math.floor(d.beat * 2)) < .04 + .3 * d.top ? .45 + .55 * d.top : 0,
}

export function typepopBlock(cell: TypepopCell, d: TypepopDrive, out: TypepopBlock): TypepopBlock {
  let program = 0
  for (let i = 0; i < TYPEPOP_PATTERNS.length; i++) {
    const weight = d.weights[i] ?? 0
    if (weight > .001) program += PROGRAMS[TYPEPOP_PATTERNS[i]!.value](cell, d) * weight
  }
  const radius = Math.min(1, Math.hypot(cell.u, cell.v))
  // Hits travel: a kick rings outward as it releases, snares trade between neighbouring letters, a downbeat lights a row.
  const kick = d.kick > .03 ? Math.exp(-(((radius - (1 - d.kick)) / .16) ** 2)) * Math.sqrt(d.kick) : 0
  const snare = (cell.column + cell.row) % 2 === (Math.floor(d.beat) % 2) ? d.snare : 0
  const downbeat = (cell.row & 1) === 0 ? d.downbeat : 0
  const phrase = d.phrase > .03 ? Math.exp(-(((cell.u - (d.phrase * 2 - 1)) / .22) ** 2)) * d.phrase : 0
  // A build raises the wall from the bottom up; a drop throws everything forward in one wave.
  const build = clamp01((d.build * 1.2 - (cell.v * .5 + .5)) * 2.5) * d.build
  // Every block is always sliding slowly in and out at its own pace.
  const drift = Math.sin(d.beat * (.18 + cell.seed * .16) + cell.seed * TAU)
  const idle = d.listening ? 0 : Math.max(0, Math.sin(d.beat * .25 + cell.seed * TAU * 3)) ** 6
  const hit = Math.max(kick, snare * .8, downbeat * .55, phrase * .7, d.drop)
  let push = cell.rest + drift * .3 + program * .75 + kick * .6 + snare * .35 + build * .5 + d.drop * (.7 + .5 * cell.seed)
  // Only what the music picks out lights up; the rest of the wall stays dark.
  let face = clamp01(Math.max(program * program * program * .8, hit * .75, idle * .45) + build * .25)
  // Highs glitter round single blocks' trim, a new set every sixteenth.
  const glitter = d.top * (noise(cell.seed + 3, Math.floor(d.beat * 4)) > .7 ? 1 : .15)
  const edge = clamp01(.06 + program * .55 + hit * .7 + build * .4 + d.energy * .12 + glitter * .8)
  const side = clamp01(d.low * .25 + program * .5 + build * .6 + d.drop * .8 + d.top * .2 + idle * .3)
  if (cell.hero) {
    // The hero runs the same pattern as the wall, both ways: each letter (or the model) drives out and draws back. It never sinks behind its neighbours.
    const stroke = cell.rest - .45 + drift * .22 + program * .95 + kick * .35 + d.kick * .45 + d.low * .3 + snare * .35 + build * .4 + d.drop * .6
    push = Math.max(HERO_NEAREST_WALL, stroke)
    face = clamp01(.7 + d.energy * .12 + Math.max(d.kick, d.snare, d.drop) * .25 + program * .08)
  } else if (cell.guard) {
    push = Math.min(push, .1)
    face *= .4
  }
  out.push = Math.max(-1.6, Math.min(cell.hero ? 2.4 : 2.2, push))
  out.face = face; out.edge = edge; out.side = side
  out.swell = cell.hero ? 1 + d.kick * .055 + d.low * .025 + d.drop * .05 + program * .015 : 1
  out.hot = clamp01(Math.max(snare, d.drop, phrase * .8, program > .85 && !cell.hero ? .7 : 0))
  return out
}
