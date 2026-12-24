/**
 * LED choreography for the lighting fixtures mounted on OPTICAL's platforms.
 *
 * A fixture is described only by where it sits on its platform, so any platform
 * shape drives the same programs. Unlit segments are kept dark: the light in a
 * frame is the light the music put there.
 */
import { clamp01, OPTICAL_PATTERNS, type OpticalPattern } from './OpticalDomain'

const TAU = Math.PI * 2
/** Platform radius that fixture positions are normalised against. */
const PLATFORM_RADIUS = 12
/** Choreography delivers each channel scaled by Music Reactivity (default .75). */
const DRIVE_GAIN = 4 / 3

export interface OpticalLedPoint {
  /** Platform-local mounting position. */
  x: number; y: number
  /** 0..1 along its own strip. */
  along: number
  /** Which of the parallel strips, which leaf, which platform. */
  row: number; lane: number; gate: number
}

export interface OpticalLedDrive {
  low: number; mid: number; top: number; energy: number; build: number
  kick: number; snare: number; downbeat: number; phrase: number; drop: number
  /** Shared-clock position in beats; it holds while the transport is paused. */
  beat: number
  chase: number; contrast: number; accent: number
  weights: readonly number[]
}

export interface OpticalLedLight { level: number; hot: number }

interface Site { radius: number; turn: number; nx: number; ny: number; point: OpticalLedPoint }

export function opticalLedDrive(response: Readonly<Record<string, number>>, weights: readonly number[], beat: number, chase: number, contrast: number, accent: number): OpticalLedDrive {
  const a = (key: string) => clamp01((response[key] ?? 0) * DRIVE_GAIN)
  const energy = a('energy')
  return {
    low: Math.max(a('bass'), a('sub')), mid: Math.max(a('mid'), a('vocal'), energy * .7), top: Math.max(a('high'), a('air')),
    energy, build: a('build'), kick: a('kick'), snare: a('snare'), downbeat: a('downbeat'),
    phrase: Math.max(a('phrase'), a('section'), a('bar') * .7), drop: Math.max(a('drop'), a('impact') * .5),
    beat, chase, contrast, accent: accent / .55, weights,
  }
}

const fract = (value: number) => value - Math.floor(value)
/** Soft-edged level meter: everything below `level` is lit. */
const meter = (level: number, position: number) => level <= .02 ? 0 : clamp01((level - position) * 7 + .5)
const noise = (x: number, y: number, step: number) => fract(Math.sin(x * 37.13 + y * 91.71 + step * 17.37) * 43758.5453)
/** Direction of travel reverses every sixteen beats. Both directions agree on that boundary. */
const heading = (beat: number) => Math.floor(beat / 16) % 2 ? -1 : 1

const PROGRAMS: Record<OpticalPattern, (site: Site, d: OpticalLedDrive) => number> = {
  // Bass fills outward from the centre while mid rings keep travelling to the rim.
  'radial-bloom': ({ radius }, d) => Math.max(meter(d.low * .62, radius), Math.pow(.5 + .5 * Math.cos(TAU * (radius * 2.5 - d.beat * .5 * heading(d.beat))), 8) * d.mid),
  // Three arcs per strip, neighbouring strips turning against each other; energy lengthens them.
  'counter-rotation': ({ turn, point }, d) => meter(.1 + .45 * d.energy, fract(turn * 3 - (point.row ? -1 : 1) * heading(d.beat) * d.beat * .25 + point.gate * .17)) * (.3 + .7 * Math.max(d.low, d.mid)),
  // Spiral arms that thicken with the mids.
  'helix': ({ turn, radius }, d) => clamp01((.08 + .3 * d.mid - Math.abs(fract(turn * 2 + radius * 1.6 - d.beat * .25 * heading(d.beat)) - .5)) * 9) * (.3 + .7 * d.energy),
  // A blade crosses the platform, horizontal on one strip and vertical on the other.
  'cross-sweep': ({ nx, ny, point }, d) => {
    const centre = fract(d.beat * .5) * 2.4 - 1.2, across = point.row ? ny : nx
    return Math.max(clamp01(1 - Math.abs(across - centre * heading(d.beat)) / (.12 + .4 * d.top)) * Math.max(d.mid, d.top), meter(d.low * .6, Math.abs(across)))
  },
  // Comets run the perimeter; a build adds a second one.
  'sequential-chase': ({ turn, point }, d) => {
    const heads = d.build > .4 ? 2 : 1
    const behind = fract((d.beat * .25 * heading(d.beat) + point.gate * .13 - turn) * heads)
    return clamp01(1 - behind / ((.1 + .5 * d.energy + .2 * d.build) * heads)) * (.35 + .65 * Math.max(d.low, d.energy))
  },
  // Spectrum: twelve sectors of bass, mid and high meters that step round one place a beat.
  'breathing-chamber': ({ turn, point }, d) => meter([d.low, d.mid, d.top][(Math.floor(turn * 12) + Math.floor(d.beat)) % 3]!, Math.abs(point.along - .5) * 2),
  // Mirrored quadrants with turning fold axes: bass near the centre, mids between, highs at the rim.
  'mirror-fold': ({ turn, radius }, d) => meter(radius < .45 ? d.low : radius < .68 ? d.mid : d.top, Math.abs(fract(turn * 4 + d.beat * .25 * heading(d.beat)) - .5) * 2),
  // Sparse glints on the highs over a slow bass core.
  'suspended-stillness': ({ radius, point }, d) => Math.max(noise(point.x, point.y, Math.floor(d.beat * 2)) < .03 + .4 * d.top ? .35 + .65 * d.top : 0, meter(d.low * .5, radius)),
}

/** `level` is LED brightness (1 is fully lit); `hot` mixes toward the accent colour. */
export function opticalLedLight(point: OpticalLedPoint, d: OpticalLedDrive, out: OpticalLedLight): OpticalLedLight {
  const nx = point.x / PLATFORM_RADIUS, ny = point.y / PLATFORM_RADIUS
  const site: Site = { nx, ny, radius: Math.min(1, Math.hypot(nx, ny)), turn: fract(Math.atan2(point.y, point.x) / TAU), point }
  let program = 0
  for (let i = 0; i < OPTICAL_PATTERNS.length; i++) {
    const weight = d.weights[i] ?? 0
    if (weight > .001) program += PROGRAMS[OPTICAL_PATTERNS[i]!.value](site, d) * weight
  }
  // LED Chase chooses between an even audio-level glow and the travelling program.
  const travel = Math.min(1, d.chase * 1.45), even = Math.max(d.low, d.mid, d.top) * .7
  const lit = even + (program - even) * travel
  // Kick: a ring leaves the centre and reaches the rim as its envelope releases.
  const kick = d.kick > .03 ? Math.exp(-(((site.radius - (1 - d.kick)) / .12) ** 2)) * Math.sqrt(d.kick) : 0
  // Snare: alternate leaves and strips answer on alternate beats.
  const snare = (point.lane + point.row + Math.floor(d.beat)) % 2 ? 0 : d.snare
  const downbeat = site.radius > .6 ? d.downbeat : 0
  const phrase = d.phrase > .03 ? Math.exp(-(((site.radius - (1 - d.phrase)) / .2) ** 2)) * d.phrase : 0
  // Build: the perimeter fills as tension rises. Drop: everything fires, without strobing.
  const build = meter(d.build, site.turn) * d.build
  const hits = Math.max(kick, snare, downbeat * .7, phrase, d.drop) * d.accent
  const floor = .025 + .2 * (1 - d.contrast)
  out.level = floor + (1 - floor) * clamp01(lit + build * .25) + hits * .8
  out.hot = clamp01(Math.max(snare, phrase * .8, d.drop) * d.accent)
  return out
}
