/** Where every block of the wall stands. Local units: a capital letter is one unit tall before it is thickened. */
import { TYPEPOP_DISTANCE, TYPEPOP_FOV, TYPEPOP_HERO_PUSH } from './TypepopDomain'

export interface TypepopCell {
  /** Which extruded shape stands here: a character, or `model`. */
  shape: string
  /** Shape origin on the wall (a glyph's left edge and baseline, a model tile's centre). */
  x: number; y: number
  /** Block centre, normalised to -1..1 across the framed wall. */
  u: number; v: number
  /** Resting depth in local units: every block stands at its own, which is what shows the long sides. */
  rest: number
  /** Forward step in world units of the curved outer wall; zero everywhere the Head On view can see. */
  lift: number
  /** Extra size of this block (the hero model stands larger than its tiles). */
  size: number
  column: number; row: number
  /** Position of the letter within the typed phrase. */
  letter: number
  hero: boolean
  /** True next to the hero, where blocks are held back so they never cover it. */
  guard: boolean
  seed: number
}
export interface TypepopLayout {
  cells: TypepopCell[]
  /** World units per local unit. */
  scale: number
  letters: number
}

/** The framed wall in world units: what the patterns are measured across. */
const HALF_WIDTH = 19, HALF_HEIGHT = 14
/** The wall as built. It runs past the frame so the angled camera views never see beyond its edge. */
const BUILD_HALF_WIDTH = 29, BUILD_HALF_HEIGHT = 17
/** Outside this, the wall curves toward the lens and catches the glancing sight lines of the side, floor and overhead views. */
const FLAT_HALF_WIDTH = 15.5, FLAT_HALF_HEIGHT = 9.5
const liftOf = (worldX: number, worldY: number) => .08 * Math.max(0, Math.abs(worldX) - FLAT_HALF_WIDTH) ** 2 + .12 * Math.max(0, Math.abs(worldY) - FLAT_HALF_HEIGHT) ** 2
const LINE_HEIGHT = 1.1, LETTER_GAP = .035, WORD_GAP = .12, SPACE = .42
/** How much each letter outline is thickened on every side, giving the heavy display weight. */
export const TYPEPOP_OUTSET = .045
export const TYPEPOP_MAX_CELLS = 1500
/** Visible width and height per unit of distance, at 16:9. */
const SPAN_Y = 2 * Math.tan(TYPEPOP_FOV * Math.PI / 360), SPAN_X = SPAN_Y * 16 / 9

/** Where a glyph's origin sits from the left edge of its thickened ink, and how wide that ink is. */
export interface TypepopGlyph { offset: number; width: number }
/** World scale at which a hero of this local size, standing proud, fills `share` of the frame. */
const fitHero = (size: number, share: number, span: number) => span * share * TYPEPOP_DISTANCE / (size + span * share * TYPEPOP_HERO_PUSH)
const seedOf = (x: number, y: number) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n) }
const mod = (value: number, n: number) => ((value % n) + n) % n

/** Far from the middle, blocks stand further in and out; a few near the edges reach right toward the lens. */
function restOf(worldX: number, worldY: number, seed: number) {
  const reach = Math.min(1, Math.hypot(worldX / 12, worldY / 7)), a = seedOf(seed * 7.1, 3.7), b = seedOf(seed * 13.3, 9.1)
  return -1.25 + a * (1 + 1.3 * reach) + (b > .84 && reach > .55 ? .9 : 0)
}

/** Keeps the nearest blocks to the centre when a long phrase would need too many. */
function bounded(cells: TypepopCell[]) {
  if (cells.length <= TYPEPOP_MAX_CELLS) return cells
  return [...cells].sort((a, b) => Number(b.hero) - Number(a.hero) || Math.hypot(a.u, a.v) - Math.hypot(b.u, b.v)).slice(0, TYPEPOP_MAX_CELLS)
}

/** The typed lines, packed edge to edge and repeated in rows. The middle copy is the hero and stands out in front. */
export function typepopTextLayout(lines: readonly string[], measure: (character: string) => TypepopGlyph, letterSize = 1): TypepopLayout {
  const rows = lines.map(line => {
    let cursor = 0
    const glyphs = Array.from(line).map(character => {
      const space = !character.trim(), glyph = space ? { offset: 0, width: SPACE } : measure(character), at = cursor
      cursor += glyph.width + LETTER_GAP
      return { character, at, offset: glyph.offset, width: glyph.width }
    })
    return { glyphs, width: Math.max(0, cursor - LETTER_GAP) }
  }).filter(row => row.glyphs.some(glyph => glyph.character.trim()))
  if (!rows.length) return { cells: [], scale: 1, letters: 0 }
  const widest = Math.max(...rows.map(row => row.width)), tall = rows.length * LINE_HEIGHT
  const scale = Math.max(1, Math.min(2.4, fitHero(widest, .47, SPAN_X), fitHero(tall, .47, SPAN_Y))) * letterSize
  const frameX = HALF_WIDTH / scale, frameY = HALF_HEIGHT / scale, extentX = BUILD_HALF_WIDTH / scale, extentY = BUILD_HALF_HEIGHT / scale, top = (rows.length - 1) * LINE_HEIGHT / 2
  const firstLetter = rows.map((_, i) => rows.slice(0, i).reduce((sum, row) => sum + row.glyphs.filter(g => g.character.trim()).length, 0))
  const cells: TypepopCell[] = []
  for (let r = Math.ceil((top - extentY) / LINE_HEIGHT); r <= Math.floor((top + extentY) / LINE_HEIGHT); r++) {
    const line = mod(r, rows.length), row = rows[line]!, centreY = top - r * LINE_HEIGHT, period = row.width + WORD_GAP
    const copies = Math.ceil((extentX + row.width / 2) / period)
    for (let k = -copies; k <= copies; k++) {
      let letter = firstLetter[line]!
      for (const glyph of row.glyphs) {
        if (!glyph.character.trim()) continue
        const left = -row.width / 2 + k * period + glyph.at, centreX = left + glyph.width / 2
        if (Math.abs(centreX) <= extentX) {
          const hero = k === 0 && r >= 0 && r < rows.length
          // The rows and letters round the hero sit back so they never cover it.
          const guard = !hero && r >= -1 && r <= rows.length && Math.abs(centreX) < widest / 2 + 1
          const seed = seedOf(centreX, centreY), rest = restOf(centreX * scale, centreY * scale, seed)
          cells.push({
            shape: glyph.character, x: left + glyph.offset, y: centreY - .5, u: centreX / frameX, v: centreY / frameY, lift: liftOf(centreX * scale, centreY * scale),
            rest: hero ? TYPEPOP_HERO_PUSH : guard ? Math.min(rest, -.25) : rest, size: 1, column: Math.round(centreX / .9), row: r, letter, hero, guard, seed,
          })
        }
        letter++
      }
    }
  }
  return { cells: bounded(cells), scale, letters: rows.reduce((sum, row) => sum + row.glyphs.filter(g => g.character.trim()).length, 0) }
}

/** A user model: one large hero raised in front of a wall of blocks cut to its outline. `aspect` is width over height. */
export function typepopModelLayout(aspect: number, letterSize = 1): TypepopLayout {
  const width = Math.max(.35, Math.min(2.8, Number.isFinite(aspect) && aspect > 0 ? aspect : 1))
  const scale = Math.max(2, Math.min(2.9, 3.4 / width)) * letterSize
  const frameX = HALF_WIDTH / scale, frameY = HALF_HEIGHT / scale, extentX = BUILD_HALF_WIDTH / scale, extentY = BUILD_HALF_HEIGHT / scale
  // The hero fills about half the frame's height, or half its width for a wide logo.
  const distance = TYPEPOP_DISTANCE - TYPEPOP_HERO_PUSH * scale
  const heroSize = Math.max(1.4, Math.min(SPAN_Y * .5 * distance / scale, SPAN_X * .48 * distance / (scale * width)))
  const stepX = width + .08, stepY = 1.09
  const cells: TypepopCell[] = [{ shape: 'model', x: 0, y: 0, u: 0, v: 0, rest: TYPEPOP_HERO_PUSH, lift: 0, size: heroSize, column: 0, row: 0, letter: 0, hero: true, guard: false, seed: .5 }]
  for (let row = -Math.ceil(extentY / stepY); row <= Math.ceil(extentY / stepY); row++) {
    for (let column = -Math.ceil(extentX / stepX); column <= Math.ceil(extentX / stepX); column++) {
      // Rows are offset like brickwork, so tiles never line up into blank seams.
      const x = column * stepX + (mod(row, 2) ? stepX / 2 : 0), y = row * stepY
      if (Math.abs(x) > extentX || Math.abs(y) > extentY) continue
      // Tiles behind and beside the hero sink, so it stands clear of the wall.
      const guard = Math.abs(x) < (heroSize * width) / 2 + stepX && Math.abs(y) < heroSize / 2 + stepY
      const seed = seedOf(x, y), rest = restOf(x * scale, y * scale, seed)
      cells.push({ shape: 'model', x, y, u: x / frameX, v: y / frameY, lift: liftOf(x * scale, y * scale), rest: guard ? Math.min(rest, -.7) : rest, size: 1, column, row, letter: mod(column + row, 4), hero: false, guard, seed })
    }
  }
  return { cells: bounded(cells), scale, letters: 4 }
}
