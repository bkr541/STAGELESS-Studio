import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { bundledGlyphShapes, type BundledGlyphCommands, type BundledGlyphMetric } from '../typography/Cinema2BundledGlyphContours'
import { clamp01, smooth, staggered } from '../Cinema2TextChangeTransition'
import glyphData from './AfterstreetGlyphs.generated.json'
import { AFTERSTREET_TEXT_MAX_CHARACTERS, AS_TAG_AREA } from './AfterstreetDomain'

/**
 * The typed lines as extruded graffiti lettering on the barrier under the sculpture. Outlines come from the licensed Black Graffiti font plus
 * the punctuation drawn for it (scripts/cinema2-assets/build-afterstreet-font.py). One mesh per letter, so a change can spray on letter by letter.
 */
const GLYPHS = glyphData.glyphs as unknown as Record<string, { advance: number; commands: BundledGlyphCommands }>
const CAP_HEIGHT = 0.74, TRACKING = 0.035, DEPTH = 0.17
export const AFTERSTREET_TEXT_CHANGE_SEC = 1.4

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

export interface AfterstreetLetter { character: string; x: number; y: number; size: number }

/** Where each drawn letter sits (baseline origin, world units), fitted to the barrier face. */
export function layoutAfterstreetText(lines: readonly string[], scale = 1): AfterstreetLetter[] {
  const used = lines.filter(Boolean)
  if (!used.length) return []
  const widths = used.map(line => Array.from(line).reduce((sum, c) => sum + GLYPHS[c]!.advance + TRACKING, -TRACKING))
  const room = AS_TAG_AREA.top - AS_TAG_AREA.bottom, gap = 0.16
  const byHeight = (room - gap * (used.length - 1)) / used.length / (CAP_HEIGHT * 1.12)
  const byWidth = AS_TAG_AREA.width / Math.max(...widths)
  const fitted = Math.min(Math.min(byHeight, byWidth) * Math.max(0.5, Math.min(1.15, scale)), byWidth)
  const rowHeight = fitted * CAP_HEIGHT + gap
  const middle = (AS_TAG_AREA.top + AS_TAG_AREA.bottom) / 2
  const out: AfterstreetLetter[] = []
  used.forEach((line, row) => {
    let cursor = -widths[row]! * fitted / 2
    const baseline = middle + ((used.length - 1) / 2 - row) * rowHeight - fitted * CAP_HEIGHT / 2
    for (const character of Array.from(line)) {
      if (GLYPHS[character]!.commands.length) out.push({ character, x: cursor, y: baseline, size: fitted })
      cursor += (GLYPHS[character]!.advance + TRACKING) * fitted
    }
  })
  return out
}

interface Letter { mesh: Three.Mesh; face: Three.MeshBasicMaterial; home: AfterstreetLetter }

export class AfterstreetLettering {
  readonly group: Three.Group
  private readonly geometries = new Map<string, Three.ExtrudeGeometry>()
  private readonly side: Three.MeshStandardMaterial
  private letters: Letter[] = []
  private leaving: Letter[] = []
  private words: string | null = null
  private scale = 0
  private changedAt: number | null = null
  private readonly color: Three.Color

  constructor(private readonly library: Cinema2ThreeLibrary) {
    const T = library.THREE
    this.group = new T.Group(); this.group.name = 'afterstreet-lettering'
    this.side = new T.MeshStandardMaterial({ color: 0x151822, metalness: 0.55, roughness: 0.42 })
    this.color = new T.Color()
  }

  private geometry(character: string) {
    let geometry = this.geometries.get(character)
    if (!geometry) {
      const glyph = GLYPHS[character]!
      const metric: BundledGlyphMetric = { ...glyph, minX: 0, minY: 0, maxX: glyph.advance, maxY: CAP_HEIGHT }
      // Built one em high; depth and bevel are divided back out by the letter's size when it is scaled.
      geometry = new this.library.THREE.ExtrudeGeometry(bundledGlyphShapes(this.library.THREE, metric), {
        depth: 1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.008, bevelSegments: 1, curveSegments: 3,
      })
      this.geometries.set(character, geometry)
    }
    return geometry
  }

  private remove(letters: readonly Letter[]) {
    for (const letter of letters) { this.group.remove(letter.mesh); letter.face.dispose() }
  }

  /** Rebuilds only when the words or their size change; a change of words animates when `animate` is on. */
  set(lines: readonly string[], scale: number, timeSec: number, animate: boolean) {
    const T = this.library.THREE
    const words = lines.filter(Boolean).join('\n')
    if (words === this.words && scale === this.scale) return
    const reworded = this.words !== null && this.words !== words
    this.remove(this.leaving)
    this.leaving = []
    if (reworded && animate) { this.leaving = this.letters; this.changedAt = timeSec }
    else { this.remove(this.letters); if (reworded || !animate) this.changedAt = null }
    this.words = words; this.scale = scale
    this.letters = layoutAfterstreetText(lines, scale).map(home => {
      const face = new T.MeshBasicMaterial({ color: 0xffffff })
      const mesh = new T.Mesh(this.geometry(home.character), [face, this.side])
      mesh.name = `letter ${home.character}`
      mesh.position.set(home.x, home.y, AS_TAG_AREA.z)
      mesh.scale.set(home.size, home.size, DEPTH)
      this.group.add(mesh)
      return { mesh, face, home }
    })
  }

  /** `level` drives the paint; `beat` rolls a small wave along the word. The paint fades toward each side's color at the ends. */
  apply(level: number, beat: number, bounce: number, timeSec: number, paint: Three.Color, left: Three.Color, right: Three.Color) {
    let progress = 1
    if (this.changedAt !== null) {
      progress = clamp01((timeSec - this.changedAt) / AFTERSTREET_TEXT_CHANGE_SEC)
      if (progress >= 1) { this.changedAt = null; this.remove(this.leaving); this.leaving = [] }
    }
    this.leaving.forEach((letter, i) => {
      const out = smooth(staggered(clamp01(progress / 0.45), i, this.leaving.length, 0.6))
      letter.mesh.visible = out < 0.999
      letter.mesh.position.set(letter.home.x, letter.home.y - out * 0.5, AS_TAG_AREA.z)
      letter.mesh.scale.set(letter.home.size * (1 - out), letter.home.size * (1 - out), DEPTH)
      this.paintLetter(letter, level * (1 - out), paint, left, right)
    })
    this.letters.forEach((letter, i) => {
      const local = this.changedAt === null ? 1 : smooth(staggered(clamp01((progress - 0.3) / 0.7), i, this.letters.length, 0.45))
      const hop = Math.max(0, Math.sin((beat - i * 0.16) * Math.PI * 2)) * bounce * 0.07
      letter.mesh.visible = local > 0.001
      letter.mesh.position.set(letter.home.x, letter.home.y + hop, AS_TAG_AREA.z + (1 - local) * 0.7)
      const pop = letter.home.size * (local + Math.sin(local * Math.PI) * 0.25)
      letter.mesh.scale.set(pop, pop, DEPTH)
      this.paintLetter(letter, level, paint, left, right)
    })
  }

  private paintLetter(letter: Letter, level: number, paint: Three.Color, left: Three.Color, right: Three.Color) {
    const at = letter.home.x / (AS_TAG_AREA.width / 2)
    this.color.copy(paint).lerp(at < 0 ? left : right, Math.min(0.75, Math.abs(at)))
    letter.face.color.copy(this.color).multiplyScalar(0.3 + level * 1.15)
  }

  get count() { return this.letters.length }

  dispose() {
    this.remove(this.letters); this.remove(this.leaving); this.letters = []; this.leaving = []
    this.geometries.forEach(g => g.dispose()); this.geometries.clear()
    this.side.dispose(); this.words = null; this.changedAt = null
    this.group.removeFromParent()
  }
}
