import { cinema2StableId, type Cinema2Color, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import glyphData from './PopGlyphs.generated.json'
import type { BundledGlyphCommands } from '../typography/Cinema2BundledGlyphContours'

/**
 * POP!: up to five typed words as layered 3D comic-book sound effects. Everything here is pure: the looks, the burst outlines, the typed
 * words and where each sticker sits. PopPerformance drives it from the music; PopScene draws it.
 */
export const CINEMA2_POP_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('pop-sound-effects')
export const POP_MAX_WORDS = 5
export const POP_MAX_WORD_LENGTH = 14
export const POP_DEFAULT_WORDS = ['POP!', 'BANG!', 'BOOM!', 'WOW!', 'ZAP!'] as const

export type PopFont = keyof typeof glyphData
export type PopGlyph = { advance: number; commands: BundledGlyphCommands }
export const popGlyphs = (font: PopFont) => glyphData[font].glyphs as unknown as Record<string, PopGlyph>

// ── Words ───────────────────────────────────────────────────────────────────

const SUBSTITUTES: Record<string, string> = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...' }

/** Capitals the fonts can draw; accents are reduced to plain letters, emoji and control characters are dropped or become a question mark. */
function normalizePopText(value: unknown): string {
  if (typeof value !== 'string') return ''
  const glyphs = popGlyphs('bangers')
  let out = ''
  for (const raw of Array.from(value)) {
    for (const character of Array.from((SUBSTITUTES[raw] ?? raw).toUpperCase())) {
      if (/\s/.test(character)) out += ' '
      else if (glyphs[character]) out += character
      else {
        const plain = character.normalize('NFD').replace(/\p{M}/gu, '')
        out += glyphs[plain] ? plain : /\p{M}|\p{Cc}|\p{Cf}/u.test(character) ? '' : '?'
      }
    }
  }
  return out
}

/** The first five words of the typed fields, in order. A phrase in one field counts as several words. */
export function popWords(fields: readonly unknown[]): string[] {
  return fields.flatMap(field => normalizePopText(field).split(' ').filter(Boolean))
    .slice(0, POP_MAX_WORDS).map(word => word.slice(0, POP_MAX_WORD_LENGTH))
}

export function popWordAdvance(word: string, font: PopFont): number {
  const glyphs = popGlyphs(font)
  return Array.from(word).reduce((sum, character) => sum + (glyphs[character]?.advance ?? 0), 0)
}

// ── Burst outlines ──────────────────────────────────────────────────────────

export type PopShape = 'spiky' | 'curved' | 'zigzag' | 'cloud' | 'bubble' | 'bolt' | 'splat' | 'heart' | 'scallop' | 'jagged' | 'disc'
export type PopPoint = [number, number]

const random = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A closed outline about one unit in radius. `points` counts spikes, lobes or drops; `inner` is how deep the valleys cut. */
export function popOutline(shape: PopShape, points: number, inner: number, seed: number): PopPoint[] {
  const next = random(seed * 7919 + 17)
  const at = (angle: number, radius: number): PopPoint => [Math.cos(angle) * radius, Math.sin(angle) * radius]
  const out: PopPoint[] = []
  const step = Math.PI * 2 / points
  if (shape === 'spiky' || shape === 'zigzag' || shape === 'curved' || shape === 'jagged') {
    const tips = Array.from({ length: points }, (_, i) => {
      const jitter = shape === 'jagged' ? 0.5 : 0.22
      const angle = Math.PI / 2 + i * step + (next() - 0.5) * step * 0.45
      const reach = 1 + (next() - 0.5) * jitter * 2
      // Zigzag bursts are stretched along their width, like a shout read left to right.
      return at(angle, reach * (shape === 'zigzag' ? 1 + Math.abs(Math.cos(angle)) * 0.3 : 1))
    })
    tips.forEach((tip, i) => {
      const following = tips[(i + 1) % points]!
      const angle = Math.atan2(tip[1] + following[1], tip[0] + following[0])
      const valley = at(angle, inner * (shape === 'jagged' ? 0.75 + next() * 0.5 : 1))
      out.push(tip)
      if (shape !== 'curved') { out.push(valley); return }
      // Sides that bow inward between the points.
      for (let k = 1; k < 8; k++) {
        const t = k / 8, u = 1 - t
        out.push([u * u * tip[0] + 2 * u * t * valley[0] + t * t * following[0], u * u * tip[1] + 2 * u * t * valley[1] + t * t * following[1]])
      }
    })
    return out
  }
  if (shape === 'cloud' || shape === 'scallop') {
    for (let i = 0; i < points; i++) {
      const start = i * step, bulge = shape === 'cloud' ? (1 - inner) * (0.7 + next() * 0.6) : 1 - inner
      for (let k = 0; k < 8; k++) out.push(at(start + step * k / 8, inner + Math.sin(Math.PI * k / 8) * bulge))
    }
    return out
  }
  if (shape === 'splat') {
    const reach = Array.from({ length: points }, () => next())
    for (let i = 0; i < points * 8; i++) {
      const angle = i / (points * 8) * Math.PI * 2, lobe = Math.floor(i / 8), t = (i % 8) / 8
      // Round-ended arms: most are short, some are thrown far.
      const length = reach[lobe]! > 0.55 ? 0.25 + reach[lobe]! * 0.45 : 0.08
      out.push(at(angle, inner + length * Math.pow(Math.sin(Math.PI * t), 0.6)))
    }
    return out
  }
  if (shape === 'bubble') {
    const count = 48, tail = Math.round(count * 0.64)
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2
      if (i === tail) out.push([-0.72, -1.42])
      else if (i !== tail - 1 && i !== tail + 1) out.push(at(angle, 1))
    }
    return out
  }
  if (shape === 'heart') {
    for (let i = 0; i < 56; i++) {
      const t = i / 56 * Math.PI * 2, s = Math.sin(t)
      out.push([16 * s * s * s / 14, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 14])
    }
    return out.reverse()
  }
  if (shape === 'bolt') {
    return [[0.18, 1.35], [-0.62, 0.08], [-0.14, 0.12], [-0.46, -1.35], [0.64, 0.2], [0.12, 0.16], [0.62, 1.2]]
  }
  for (let i = 0; i < 56; i++) out.push(at(i / 56 * Math.PI * 2, 1))
  return out
}

// ── Looks ───────────────────────────────────────────────────────────────────

export type PopAccent = 'none' | 'star' | 'heart' | 'drop' | 'bolt' | 'chunk' | 'puff'
export type PopBackdrop = 'plain' | 'halftone' | 'rays' | 'grid'

export interface PopLayer {
  shape: PopShape
  /** Half width and half height, as multiples of the sticker's burst size. */
  size: readonly [number, number]
  points: number
  inner: number
  color: string
  /** Width of a border drawn behind the layer, in sticker units. */
  outline?: number
  outlineColor?: string
  offset?: readonly [number, number]
  turn?: number
  /** Cut out the middle, leaving a band this fraction of the radius. */
  ring?: number
  /** Brightness above white, so the layer blooms. */
  glow?: number
}

export interface PopLook {
  id: string
  label: string
  font: PopFont
  background: string
  backdrop: PopBackdrop
  backdropColor: string
  /** Back to front. */
  layers: readonly PopLayer[]
  face: string
  side: string
  /** A heavier letter behind the face that reads as its outline. Without it the face is extruded with `side` walls. */
  backing?: { color: string; width: number; gloss?: boolean }
  /** Letter depth and the size of the whole burst. */
  depth: number
  burst: number
  /** Sticker lean in radians, slanted letters, arched baseline, rising baseline, and per-letter wobble. */
  tilt: number
  slant: number
  arch: number
  rise: number
  jitter: number
  accent: { kind: PopAccent; color: string; count: number }
  /** Glow above white on the letter faces. */
  glow?: number
}

const INK = '#17171a'

/** Five looks drawn from the supplied references, then nine more in the same family. */
export const POP_LOOKS: readonly PopLook[] = [
  { id: 'big-laugh', label: 'Big Laugh', font: 'lucky', background: '#4789a6', backdrop: 'plain', backdropColor: '#4789a6',
    layers: [
      { shape: 'curved', size: [1.22, 1.3], points: 7, inner: 0.66, color: '#222427' },
      { shape: 'curved', size: [1, 1.06], points: 7, inner: 0.68, color: '#8f2521', turn: 0.08 },
    ],
    face: '#f8f258', side: '#c3bd3c', depth: 0.42, burst: 1, tilt: -0.03, slant: 0, arch: 0.04, rise: 0, jitter: 0.11,
    accent: { kind: 'star', color: '#f4f7f8', count: 5 } },
  { id: 'krack', label: 'Krack', font: 'bangers', background: '#1f02e8', backdrop: 'plain', backdropColor: '#1f02e8',
    layers: [
      { shape: 'spiky', size: [1.3, 1.45], points: 17, inner: 0.56, color: '#d0412e' },
      { shape: 'spiky', size: [1, 1], points: 15, inner: 0.6, color: '#f7f055', outline: 0.06, turn: 0.2 },
      { shape: 'spiky', size: [0.4, 0.55], points: 9, inner: 0.52, color: '#f4f4f4', outline: 0.04 },
    ],
    face: '#7f8cff', side: '#1b1b22', backing: { color: '#1b1b22', width: 0.055 }, depth: 0.5, burst: 0.95, tilt: 0.13, slant: 0.08, arch: 0, rise: 0, jitter: 0.02,
    accent: { kind: 'none', color: '#f4f4f4', count: 0 } },
  { id: 'lime-shout', label: 'Lime Shout', font: 'lucky', background: '#95ee62', backdrop: 'plain', backdropColor: '#95ee62',
    layers: [
      { shape: 'curved', size: [1.05, 1.5], points: 11, inner: 0.6, color: '#4f9dbd' },
      { shape: 'curved', size: [0.45, 0.75], points: 8, inner: 0.6, color: '#f7ef58' },
    ],
    face: '#d2422f', side: '#242428', backing: { color: '#242428', width: 0.085 }, depth: 0.34, burst: 0.7, tilt: -0.02, slant: 0, arch: 0.16, rise: 0, jitter: 0.02,
    accent: { kind: 'none', color: '#f7ef58', count: 0 } },
  { id: 'bang', label: 'Bang', font: 'lucky', background: '#17067f', backdrop: 'plain', backdropColor: '#17067f',
    layers: [
      { shape: 'zigzag', size: [1.25, 1.34], points: 15, inner: 0.6, color: '#050505', offset: [-0.18, 0.14] },
      { shape: 'zigzag', size: [1.2, 1.26], points: 15, inner: 0.6, color: '#5fb1e4' },
      { shape: 'zigzag', size: [0.98, 1], points: 15, inner: 0.62, color: '#b4e9e4' },
    ],
    face: '#922815', side: '#070707', backing: { color: '#070707', width: 0.045 }, depth: 0.5, burst: 1, tilt: 0.2, slant: 0, arch: 0, rise: 0, jitter: 0.12,
    accent: { kind: 'none', color: '#b4e9e4', count: 0 } },
  { id: 'bong', label: 'Bong', font: 'lucky', background: '#d8d8d8', backdrop: 'plain', backdropColor: '#d8d8d8',
    layers: [
      { shape: 'spiky', size: [1.35, 1.6], points: 14, inner: 0.52, color: '#f2b21f', outline: 0.08 },
      { shape: 'spiky', size: [1.02, 1.2], points: 12, inner: 0.56, color: '#fbe049', outline: 0.07, turn: 0.3 },
      { shape: 'spiky', size: [0.58, 0.8], points: 11, inner: 0.6, color: '#e0352c', outline: 0.04 },
    ],
    face: '#ee3b36', side: '#151518', backing: { color: '#151518', width: 0.1, gloss: true }, depth: 0.55, burst: 1, tilt: -0.12, slant: 0, arch: 0.05, rise: -0.05, jitter: 0.06,
    accent: { kind: 'star', color: '#ffe23a', count: 8 } },
  { id: 'hero-dots', label: 'Hero Dots', font: 'bangers', background: '#ffcf24', backdrop: 'halftone', backdropColor: '#f28a14',
    layers: [
      { shape: 'spiky', size: [1.25, 1.4], points: 20, inner: 0.72, color: '#e62e36', outline: 0.08 },
      { shape: 'spiky', size: [0.98, 1.08], points: 18, inner: 0.76, color: '#fdfdfd', outline: 0.06, turn: 0.15 },
    ],
    face: '#1f62d9', side: INK, backing: { color: INK, width: 0.07 }, depth: 0.46, burst: 1, tilt: 0.09, slant: 0.14, arch: 0, rise: 0.05, jitter: 0.01,
    accent: { kind: 'star', color: '#1f62d9', count: 4 } },
  { id: 'speech', label: 'Speech Bubble', font: 'bangers', background: '#ff5fa2', backdrop: 'halftone', backdropColor: '#e83b86',
    layers: [{ shape: 'bubble', size: [1.28, 1.2], points: 48, inner: 1, color: '#ffffff', outline: 0.1 }],
    face: INK, side: '#ffd83d', backing: { color: '#ffd83d', width: 0.06 }, depth: 0.3, burst: 1.05, tilt: -0.05, slant: 0, arch: 0, rise: 0, jitter: 0.04,
    accent: { kind: 'none', color: '#ffffff', count: 0 } },
  { id: 'poof', label: 'Poof Cloud', font: 'lucky', background: '#5a35b5', backdrop: 'plain', backdropColor: '#5a35b5',
    layers: [
      { shape: 'cloud', size: [1.32, 1.42], points: 11, inner: 0.8, color: '#b8a4ee', outline: 0.07 },
      { shape: 'cloud', size: [1.02, 1.08], points: 10, inner: 0.82, color: '#f3eefe', turn: 0.3 },
    ],
    face: '#ff8b1f', side: '#2a1650', backing: { color: '#2a1650', width: 0.075 }, depth: 0.4, burst: 1, tilt: 0.05, slant: 0, arch: 0.1, rise: 0, jitter: 0.09,
    accent: { kind: 'puff', color: '#f3eefe', count: 6 } },
  { id: 'voltage', label: 'Voltage', font: 'bangers', background: '#160a3a', backdrop: 'rays', backdropColor: '#24105c',
    layers: [
      { shape: 'bolt', size: [0.75, 1.55], points: 7, inner: 1, color: '#ffe52e', outline: 0.07, offset: [-1.55, 0.25], turn: 0.25 },
      { shape: 'bolt', size: [0.75, 1.55], points: 7, inner: 1, color: '#ffe52e', outline: 0.07, offset: [1.55, -0.25], turn: -0.1 },
      { shape: 'spiky', size: [1.05, 1.15], points: 13, inner: 0.55, color: '#7b2cf0', outline: 0.06, outlineColor: '#ffe52e' },
    ],
    face: '#43f2ff', side: '#0b2f66', depth: 0.6, burst: 1, tilt: 0.07, slant: 0.18, arch: 0, rise: 0.08, jitter: 0.03, glow: 1.08,
    accent: { kind: 'bolt', color: '#ffe52e', count: 6 } },
  { id: 'neon-night', label: 'Neon Night', font: 'bangers', background: '#05050f', backdrop: 'grid', backdropColor: '#221a55',
    layers: [
      { shape: 'spiky', size: [1.34, 1.5], points: 14, inner: 0.66, color: '#ff2fae', ring: 0.08, glow: 1.7 },
      { shape: 'spiky', size: [1.04, 1.15], points: 14, inner: 0.7, color: '#24e6ff', ring: 0.08, turn: 0.22, glow: 1.7 },
    ],
    face: '#fdfaff', side: '#ff2fae', backing: { color: '#2a1cc4', width: 0.075 }, depth: 0.4, burst: 1, tilt: 0, slant: 0.1, arch: 0, rise: 0, jitter: 0, glow: 1.25,
    accent: { kind: 'star', color: '#24e6ff', count: 6 } },
  { id: 'splat', label: 'Paint Splat', font: 'lucky', background: '#ff8a0a', backdrop: 'plain', backdropColor: '#ff8a0a',
    layers: [
      { shape: 'splat', size: [1.12, 1.25], points: 15, inner: 0.82, color: '#14232e' },
      { shape: 'splat', size: [0.9, 1], points: 13, inner: 0.82, color: '#18c5b1', turn: 0.5 },
    ],
    face: '#ff2f8d', side: '#ffffff', backing: { color: '#ffffff', width: 0.065 }, depth: 0.36, burst: 1, tilt: -0.1, slant: 0, arch: 0, rise: 0, jitter: 0.14,
    accent: { kind: 'drop', color: '#18c5b1', count: 7 } },
  { id: 'retro-rays', label: 'Retro Rays', font: 'lucky', background: '#12736f', backdrop: 'rays', backdropColor: '#1d938a',
    layers: [
      { shape: 'scallop', size: [1.22, 1.38], points: 22, inner: 0.9, color: '#e95f45', outline: 0.07, outlineColor: '#3a1712' },
      { shape: 'disc', size: [0.98, 1.1], points: 56, inner: 1, color: '#f7b844', outline: 0.05, outlineColor: '#3a1712' },
    ],
    face: '#fff0c4', side: '#7d2b1f', backing: { color: '#3a1712', width: 0.07 }, depth: 0.55, burst: 1, tilt: 0, slant: 0, arch: 0.14, rise: 0, jitter: 0.02,
    accent: { kind: 'star', color: '#fff0c4', count: 6 } },
  { id: 'heartbeat', label: 'Heartbeat', font: 'lucky', background: '#ffb5c9', backdrop: 'halftone', backdropColor: '#ff8fae',
    layers: [
      { shape: 'heart', size: [1.35, 1.55], points: 56, inner: 1, color: '#c9123f', outline: 0.09, outlineColor: '#4d0a1f' },
      { shape: 'heart', size: [1.08, 1.24], points: 56, inner: 1, color: '#ff4d6d' },
    ],
    face: '#ffffff', side: '#8e0f31', backing: { color: '#8e0f31', width: 0.08 }, depth: 0.45, burst: 1, tilt: 0.06, slant: 0, arch: 0.08, rise: 0, jitter: 0.08,
    accent: { kind: 'heart', color: '#e11d48', count: 7 } },
  { id: 'kaboom', label: 'Kaboom', font: 'bangers', background: '#2a0a08', backdrop: 'rays', backdropColor: '#47120b',
    layers: [
      { shape: 'cloud', size: [1.45, 1.55], points: 13, inner: 0.76, color: '#5d5a60' },
      { shape: 'jagged', size: [1.3, 1.45], points: 17, inner: 0.56, color: '#f15a16', outline: 0.07 },
      { shape: 'jagged', size: [0.9, 1], points: 14, inner: 0.6, color: '#ffc21f', turn: 0.25 },
    ],
    face: '#fff4cf', side: '#b23612', backing: { color: '#1c0a06', width: 0.085 }, depth: 0.65, burst: 1, tilt: -0.08, slant: 0.06, arch: 0, rise: 0.1, jitter: 0.1,
    accent: { kind: 'chunk', color: '#8d8890', count: 10 } },
]

export const POP_LOOK_MIX = 'mix'
export const POP_LOOK_OPTIONS: readonly { value: string; label: string }[] = [
  { value: POP_LOOK_MIX, label: 'Mix (every look)' }, ...POP_LOOKS.map(look => ({ value: look.id, label: look.label })),
]
export const popLookIndex = (id: unknown) => POP_LOOKS.findIndex(look => look.id === id)

// ── Palette ─────────────────────────────────────────────────────────────────

export interface PopPalette { bg: Cinema2Color; letter: Cinema2Color; burst: Cinema2Color; core: Cinema2Color; outline: Cinema2Color }
const rgb = (r: number, g: number, b: number) => [r / 255, g / 255, b / 255, 1] as Cinema2Color
export const POP_PALETTE: PopPalette = {
  bg: rgb(20, 24, 70), letter: rgb(255, 230, 60), burst: rgb(232, 46, 92), core: rgb(60, 214, 240), outline: rgb(18, 18, 24),
}

// ── Patterns and layout ─────────────────────────────────────────────────────

export const POP_PATTERNS = [
  { value: 'solo', label: 'Solo Pop' },
  { value: 'tennis', label: 'Left and Right' },
  { value: 'stack', label: 'Stack Up' },
  { value: 'wall', label: 'Comic Wall' },
  { value: 'rush', label: 'Zoom Rush' },
  { value: 'orbit', label: 'Carousel' },
] as const
export type PopPattern = (typeof POP_PATTERNS)[number]['value']

export const POP_CAMERA_BOUNDS = { min: [-12, -8, 9] as const, max: [12, 8, 24] as const }
export const POP_HERO = { position: [0, 0, 16] as const, target: [0, 0, 0] as const, fov: 40 }
/** A sticker's burst half size at scale 1, before its look's own proportions. */
export const POP_BURST_HALF: readonly [number, number] = [2.05, 1.45]

export interface PopSticker {
  word: number
  /** Increases every time this word pops; decides its look in Mix. */
  turn: number
  x: number; y: number; z: number
  scale: number
  rx: number; ry: number; rz: number
  /** 0..1: how strongly this sticker is the one being said. */
  emphasis: number
}

const clamp01 = (value: number) => value < 0 ? 0 : value > 1 ? 1 : value
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3)
/** Overshoots and settles, the comic "pop". */
export const popEase = (age: number, duration = 0.34) => {
  const t = clamp01(age / duration)
  if (t <= 0) return 0
  if (t >= 1) return 1
  const u = t - 1
  return 1 + 2.9 * u * u * u + 1.9 * u * u
}

const WALL: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 0, 2.3]],
  [[-4.7, 0.3, 1.75], [4.7, -0.3, 1.75]],
  [[-4.9, 2.1, 1.55], [4.9, 2.1, 1.55], [0, -2.3, 1.65]],
  [[-4.8, 2.45, 1.45], [4.8, 2.45, 1.45], [-4.8, -2.45, 1.45], [4.8, -2.45, 1.45]],
  [[-6.1, 2.5, 1.18], [0, 2.75, 1.18], [6.1, 2.5, 1.18], [-3.2, -2.4, 1.3], [3.2, -2.4, 1.3]],
]
const STACK: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 0, 2.3]],
  [[-2.3, 2, 1.55], [2.3, -2, 1.55]],
  [[-3.3, 2.9, 1.3], [0.4, 0, 1.4], [3.4, -2.9, 1.3]],
  [[-4.6, 3.1, 1.15], [-1.4, 1.05, 1.2], [1.6, -1.05, 1.2], [4.7, -3.1, 1.15]],
  [[-5.6, 3.3, 1.05], [-2.8, 1.65, 1.1], [0, 0, 1.15], [2.8, -1.65, 1.1], [5.6, -3.3, 1.05]],
]

export interface PopLayoutInput {
  pattern: PopPattern
  count: number
  /** How many words have popped so far; the newest is `step % count`. */
  step: number
  /** Seconds since that pop. */
  age: number
  /** Music-clock seconds, for slow drifts. */
  time: number
}

/** Where every visible sticker sits this frame. Motion between pops comes only from `age` and `time`. */
export function popLayout({ pattern, count, step, age, time }: PopLayoutInput): PopSticker[] {
  if (count <= 0) return []
  const word = (s: number) => ((s % count) + count) % count
  // Before every word has had a go, the waiting ones still get different looks.
  const turnOf = (s: number) => s < 0 ? s + count : s
  const current = word(step)
  const sticker = (s: number, patch: Partial<PopSticker>): PopSticker =>
    ({ word: word(s), turn: turnOf(s), x: 0, y: 0, z: 0, scale: 1, rx: 0, ry: 0, rz: 0, emphasis: 0, ...patch })
  const float = (i: number) => Math.sin(time * 0.9 + i * 2.1) * 0.12

  if (pattern === 'solo') {
    const out = [sticker(step, { y: float(0), scale: 2.45 * popEase(age), rz: (1 - easeOut(age / 0.3)) * (step % 2 ? -0.3 : 0.3), emphasis: 1 })]
    const leave = age / 0.26
    if (step > 0 && leave < 1) out.push(sticker(step - 1, { z: -2.5 - leave * 3, y: leave * 1.4, scale: 2.45 * (1 - easeOut(leave)), rz: leave * 0.5 }))
    return out
  }
  if (pattern === 'tennis') {
    const side = (s: number) => s % 2 ? 1 : -1
    const out = [sticker(step, { x: side(step) * 4.2, y: float(0) + 0.3, z: 0.6, scale: 1.7 * popEase(age), ry: -side(step) * 0.22, emphasis: 1 })]
    if (step > 0) out.push(sticker(step - 1, { x: side(step - 1) * 4.8, y: float(1) - 0.6, z: -1.6, scale: 1.4 - 0.2 * easeOut(age / 0.4), ry: -side(step - 1) * 0.3 }))
    return out
  }
  if (pattern === 'stack') {
    const shown = current + 1
    return STACK[count - 1]!.slice(0, shown).map(([x, y, scale], i) => {
      const newest = i === current
      return sticker(step - (current - i), { x, y: y + float(i) * 0.5, z: i * 0.55, scale: scale * (newest ? popEase(age) : 1), rz: (i % 2 ? -1 : 1) * 0.05, emphasis: newest ? 1 : 0 })
    })
  }
  if (pattern === 'wall') {
    return WALL[count - 1]!.map(([x, y, scale], i) => {
      const active = i === current
      const level = active ? Math.max(0, 1 - age / 1.1) : 0
      // The turn of a word on the wall only changes when it is its go, so the others keep their look.
      const back = (current - i + count) % count
      return sticker(step - back, {
        word: i, x, y: y + float(i), z: level * 1.3, scale: scale * (1 + level * 0.16 * popEase(age, 0.3)), rz: (i % 2 ? -1 : 1) * 0.035, emphasis: level,
      })
    })
  }
  if (pattern === 'rush') {
    const arrive = easeOut(age / 0.4)
    const lane = (s: number) => [(s % 3 - 1) * 1.6, (s % 2 ? -0.7 : 0.7)] as const
    const [x, y] = lane(step)
    const out = [sticker(step, { x: x * arrive, y: y * arrive, z: -34 + 34.5 * arrive + Math.min(age, 4) * 0.7, scale: 2.25, rz: (1 - arrive) * (step % 2 ? 1.2 : -1.2), emphasis: 1 })]
    const leave = age / 0.34
    if (step > 0 && leave < 1) {
      const [px, py] = lane(step - 1)
      out.push(sticker(step - 1, { x: px + (step % 2 ? 1 : -1) * leave * 11, y: py + leave * 3, z: 1 + leave * 6, scale: 2.25, rz: leave * (step % 2 ? -0.7 : 0.7) }))
    }
    return out
  }
  const t = clamp01(age / 0.45)
  const turned = step - 1 + t * t * (3 - 2 * t)
  return Array.from({ length: count }, (_, i) => {
    const angle = (i - turned) / count * Math.PI * 2
    const front = Math.max(0, Math.cos(angle))
    const back = (current - i + count) % count
    return sticker(step - back, {
      word: i, x: Math.sin(angle) * 7.2, y: (1 - front) * 1.9 - 0.4 + float(i), z: Math.cos(angle) * 4.6 - 3.6,
      scale: 1.05 + 0.95 * front * front, ry: -Math.sin(angle) * 0.45, emphasis: i === current ? 1 : 0,
    })
  })
}
