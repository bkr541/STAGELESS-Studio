import type { BundledGlyphCommands } from '../typography/Cinema2BundledGlyphContours'
import glyphData from './AfterstreetGlyphs.generated.json'
import { AFTERSTREET_TEXT_MAX_CHARACTERS, AS_PIECE, AS_WALL } from './AfterstreetDomain'

/**
 * The typed lines as a spray-painted piece on the alley's end wall. Outlines come from the licensed Black Graffiti font plus the
 * punctuation drawn for it (scripts/cinema2-assets/build-afterstreet-font.py). Nothing here picks a colour: the piece is painted as
 * sets of masks that the wall's shader colours, so the palette and the music can change it without repainting.
 *
 * Mask A: red = letter fill, green = keyline, blue = the cloud behind the letters.
 * Mask B: red = any paint at all, green = highlights, blue = the 3D block. Paint in B's red and nowhere else is the black outline.
 * Face: what the shader needs to paint each letter's surface: red = relief (0 at the edge, rising to 1 inside), green = height
 * within the letter (0 at its foot), blue = a number of its own, so no two letters are sprayed alike.
 */
const GLYPHS = glyphData.glyphs as unknown as Record<string, { advance: number; commands: BundledGlyphCommands }>
const CAP_HEIGHT = 0.74
/** Letters overlap a little, as they do in a piece. */
const TRACKING = -0.035

const SUBSTITUTES: Record<string, string> = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...' }

/** Printable text the font can draw: typographic marks and accents are reduced to plain ones, anything else becomes a question mark. */
export function normalizeAfterstreetLine(value: unknown): string {
  if (typeof value !== 'string') return ''
  let out = ''
  for (const raw of Array.from(value)) {
    const character = SUBSTITUTES[raw] ?? raw
    if (GLYPHS[character]) out += character
    else if (Array.from(character).length > 1) out += character
    else if (/\s/.test(character)) out += ' '
    else {
      const plain = character.normalize('NFD').replace(/\p{M}/gu, '')
      out += GLYPHS[plain] ? plain : /\p{M}|\p{Cc}|\p{Cf}/u.test(character) ? '' : '?'
    }
  }
  return Array.from(out).slice(0, AFTERSTREET_TEXT_MAX_CHARACTERS).join('').trim()
}

export interface AfterstreetLetter {
  character: string
  /** Baseline origin on the wall, metres. */
  x: number; y: number
  /** Em width in metres, and how much taller than wide the letter is pulled. */
  size: number; stretch: number
  /** Lean, radians. */
  turn: number
}

/** Where each painted letter sits, fitted to the piece's area of the wall. */
export function layoutAfterstreetText(lines: readonly string[], scale = 1): AfterstreetLetter[] {
  const used = lines.filter(Boolean)
  if (!used.length) return []
  const widths = used.map(line => Array.from(line).reduce((sum, c) => sum + GLYPHS[c]!.advance + TRACKING, -TRACKING))
  const gap = 0.2, rowRoom = (AS_PIECE.top - AS_PIECE.bottom - gap * (used.length - 1)) / used.length
  const byWidth = AS_PIECE.width / Math.max(...widths)
  const size = Math.min(Math.min(byWidth, rowRoom / (CAP_HEIGHT * 1.2)) * Math.max(0.5, Math.min(1.15, scale)), byWidth)
  const stretch = Math.max(1, Math.min(1.85, rowRoom / (size * CAP_HEIGHT * 1.2)))
  const cap = size * CAP_HEIGHT * stretch, middle = (AS_PIECE.top + AS_PIECE.bottom) / 2
  const out: AfterstreetLetter[] = []
  used.forEach((line, row) => {
    let cursor = -widths[row]! * size / 2
    const baseline = middle + ((used.length - 1) / 2 - row) * (cap + gap) - cap / 2
    Array.from(line).forEach((character, i) => {
      if (GLYPHS[character]!.commands.length) {
        out.push({ character, x: cursor, y: baseline + Math.sin(i * 1.7 + row) * 0.05 * size, size, stretch, turn: Math.sin(i * 2.3 + row * 1.3) * 0.075 })
      }
      cursor += (GLYPHS[character]!.advance + TRACKING) * size
    })
  })
  return out
}

/** The mask canvases cover the whole wall. */
export const AS_PAINT_PIXELS = [2048, Math.round(2048 * AS_WALL.height / (AS_WALL.halfWidth * 2))] as const

const seeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

type Point = (x: number, y: number) => readonly [number, number]
type Ink = readonly [string, string]
const FILL: Ink = ['#ff0000', '#ff0000'], KEY: Ink = ['#00ff00', '#ff0000'], CLOUD: Ink = ['#0000ff', '#ff0000']
const OUTLINE: Ink = ['#000000', '#ff0000'], BLOCK: Ink = ['#000000', '#ff00ff']

/** Lays the masks down in painting order, back to front, so each stroke covers what is under it. */
export function paintAfterstreetPiece(a: CanvasRenderingContext2D, b: CanvasRenderingContext2D, face: CanvasRenderingContext2D, lines: readonly string[], scale: number) {
  const [width, height] = AS_PAINT_PIXELS, ppm = width / (AS_WALL.halfWidth * 2), random = seeded(1987)
  const px = (x: number) => (x + AS_WALL.halfWidth) * ppm, py = (y: number) => height - y * ppm
  for (const g of [a, b, face]) { g.fillStyle = '#000000'; g.fillRect(0, 0, width, height); g.lineJoin = 'round'; g.lineCap = 'round' }
  const both = (ink: Ink, draw: (g: CanvasRenderingContext2D) => void) => {
    a.fillStyle = a.strokeStyle = ink[0]; b.fillStyle = b.strokeStyle = ink[1]; draw(a); draw(b)
  }
  const trace = (g: CanvasRenderingContext2D, character: string, point: Point) => {
    g.beginPath()
    for (const command of GLYPHS[character]!.commands) {
      const n = command.slice(1) as number[]
      const at = (i: number) => point(n[i]!, n[i + 1]!)
      if (command[0] === 'm') g.moveTo(...at(0))
      else if (command[0] === 'l') g.lineTo(...at(0))
      else if (command[0] === 'q') g.quadraticCurveTo(...at(0), ...at(2))
      else if (command[0] === 'c') g.bezierCurveTo(...at(0), ...at(2), ...at(4))
      else g.closePath()
    }
  }
  /** Maps a glyph's own units to canvas pixels: leant about the letter's middle, then shifted. */
  const placed = (letter: AfterstreetLetter, dx = 0, dy = 0): Point => {
    const half = GLYPHS[letter.character]!.advance / 2, cos = Math.cos(letter.turn), sin = Math.sin(letter.turn)
    return (x, y) => {
      const u = (x - half) * letter.size, v = (y - CAP_HEIGHT / 2) * letter.size * letter.stretch
      return [px(letter.x + half * letter.size + u * cos - v * sin) + dx, py(letter.y + CAP_HEIGHT / 2 * letter.size * letter.stretch + u * sin + v * cos) + dy]
    }
  }
  const disc = (ink: Ink, x: number, y: number, radius: number) => both(ink, g => { g.beginPath(); g.arc(x, y, radius, 0, Math.PI * 2); g.fill() })

  const letters = layoutAfterstreetText(lines, scale)
  const em = (letters[0]?.size ?? 0) * ppm
  /** The letter's surface data, clipped to its own outline. */
  const paintFace = (letter: AfterstreetLetter, point: Point) => {
    const middle = GLYPHS[letter.character]!.advance / 2, seed = Math.round(random() * 255)
    const rise = face.createLinearGradient(...point(middle, 0), ...point(middle, CAP_HEIGHT))
    rise.addColorStop(0, `rgb(255,0,${seed})`); rise.addColorStop(1, `rgb(255,255,${seed})`)
    face.save()
    trace(face, letter.character, point); face.clip('evenodd')
    face.fillStyle = rise; face.fill('evenodd')
    // Ever narrower strokes along the outline darken the red only, leaving a rounded shoulder all round the face.
    face.globalCompositeOperation = 'multiply'; face.strokeStyle = 'rgb(208,255,255)'
    for (let ring = 8; ring >= 1; ring--) { face.lineWidth = em * 0.014 * ring; face.stroke() }
    face.restore()
  }

  // The cloud: overlapping bubbles behind the letters, with a scatter of spray round its edge.
  for (const letter of letters) {
    const [x, y] = placed(letter)(GLYPHS[letter.character]!.advance / 2, CAP_HEIGHT / 2)
    const rise = em * CAP_HEIGHT * letter.stretch / 2
    for (let i = 0; i < 4; i++) disc(CLOUD, x + (random() - 0.5) * em * 0.7, y + (random() - 0.5) * rise * 1.5, rise * (0.5 + random() * 0.35))
    for (let i = 0; i < 40; i++) disc(CLOUD, x + (random() - 0.5) * em * 1.3, y + (random() - 0.5) * rise * 3, 1 + random() * 2.5)
  }
  // The 3D block falls down and to the right of the whole word.
  const depth = Math.round(em * 0.11)
  for (const letter of letters) for (let d = depth; d > 0; d -= 2) both(BLOCK, g => { trace(g, letter.character, placed(letter, d * 0.7, d)); g.fill(); g.lineWidth = em * 0.07; g.stroke() })
  // One keyline round the word: each letter's outline and fill paint over its neighbours' inner edges.
  for (const letter of letters) both(KEY, g => { trace(g, letter.character, placed(letter)); g.lineWidth = em * 0.15; g.stroke() })
  for (const letter of letters) {
    const point = placed(letter)
    both(OUTLINE, g => { trace(g, letter.character, point); g.lineWidth = em * 0.075; g.stroke() })
    both(FILL, g => { trace(g, letter.character, point); g.fill('evenodd') })
    paintFace(letter, point)
  }
  // Drips run from the foot of the letters.
  for (const letter of letters) for (let i = 0; i < 2; i++) {
    const [x, y] = placed(letter)(GLYPHS[letter.character]!.advance * (0.2 + random() * 0.6), 0.05)
    const fall = em * (0.1 + random() * 0.4), thick = em * (0.012 + random() * 0.012)
    both(i ? FILL : OUTLINE, g => { g.beginPath(); g.moveTo(x, y - thick); g.lineTo(x, y + fall); g.lineWidth = thick; g.stroke() })
    disc(i ? FILL : OUTLINE, x, y + fall, thick * 0.9)
  }
  return letters.length
}
