import type { FinalBossImpactEvent } from './FinalBossCombat'

/**
 * FINAL BOSS arcade lettering (Phase 5). Original condensed, italic, block lettering drawn from a small 5 x 7 bitmap font that lives in this file:
 * no font file, no external asset, no reference artist branding. This module is pure: it holds the font, decides which impact word may be on
 * screen and where, and never reads audio, the transport or the wall clock. Lifetimes are in encounter simulation seconds, so a pause holds
 * every word and a reset removes them.
 */

// ── The font ──────────────────────────────────────────────────────────────────────────────────────

export const FINAL_BOSS_GLYPH_ORDER = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!.×-'
export const FINAL_BOSS_GLYPH_COLUMNS = 5
export const FINAL_BOSS_GLYPH_ROWS = 7
/** Cells from one glyph's left edge to the next one's, so there is one blank column between letters. */
export const FINAL_BOSS_GLYPH_ADVANCE = 6

const E = '.....'
/** Seven rows of five columns, top to bottom; `#` is ink. */
const FONT: Readonly<Record<string, readonly string[]>> = {
  ' ': [E, E, E, E, E, E, E],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['....#', '....#', '....#', '....#', '#...#', '#...#', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', E, '..#..'],
  '.': [E, E, E, E, E, '.##..', '.##..'],
  '×': [E, '#...#', '.#.#.', '..#..', '.#.#.', '#...#', E],
  '-': [E, E, E, '#####', E, E, E],
}

/** Rows 0..3 are packed into `lo` (bit = row * 5 + column) and rows 4..6 into `hi` (bit = (row - 4) * 5 + column); each fits a 32-bit integer. */
export interface FinalBossPackedGlyph { readonly lo: number; readonly hi: number }

export const FINAL_BOSS_PACKED_GLYPHS: readonly FinalBossPackedGlyph[] = Object.freeze([...FINAL_BOSS_GLYPH_ORDER].map(char => {
  const rows = FONT[char]
  if (!rows || rows.length !== FINAL_BOSS_GLYPH_ROWS || rows.some(row => row.length !== FINAL_BOSS_GLYPH_COLUMNS)) throw new Error(`FINAL BOSS font: bad glyph "${char}"`)
  let lo = 0
  let hi = 0
  rows.forEach((row, rowIndex) => {
    for (let column = 0; column < FINAL_BOSS_GLYPH_COLUMNS; column += 1) {
      if (row[column] !== '#') continue
      if (rowIndex < 4) lo |= 1 << (rowIndex * 5 + column)
      else hi |= 1 << ((rowIndex - 4) * 5 + column)
    }
  })
  return Object.freeze({ lo, hi })
}))

/** Index of a character in the font; an unknown character is a space. */
export const finalBossGlyphIndex = (char: string): number => Math.max(0, FINAL_BOSS_GLYPH_ORDER.indexOf(char.toUpperCase()))

/** Whether the glyph has ink at a cell. The shader reads the same packed integers the same way. */
export function finalBossGlyphInk(glyphIndex: number, column: number, row: number): boolean {
  const glyph = FINAL_BOSS_PACKED_GLYPHS[glyphIndex]
  if (!glyph || column < 0 || column >= FINAL_BOSS_GLYPH_COLUMNS || row < 0 || row >= FINAL_BOSS_GLYPH_ROWS) return false
  return row < 4 ? ((glyph.lo >> (row * 5 + column)) & 1) === 1 : ((glyph.hi >> ((row - 4) * 5 + column)) & 1) === 1
}

/** Text width in font cells (the last glyph has no trailing gap). */
export const finalBossTextCells = (text: string): number => (text.length === 0 ? 0 : text.length * FINAL_BOSS_GLYPH_ADVANCE - 1)

// ── Words ─────────────────────────────────────────────────────────────────────────────────────────

export type FinalBossWordKind = 'hit' | 'shield' | 'combo' | 'critical' | 'ko'
export const FINAL_BOSS_WORD_KIND_INDEX: Readonly<Record<FinalBossWordKind, number>> = Object.freeze({ hit: 0, shield: 1, combo: 2, critical: 3, ko: 4 })

export const FINAL_BOSS_WORDS: Readonly<Record<FinalBossWordKind, string>> = Object.freeze({
  hit: 'HIT!', shield: 'CLANG!', combo: 'COMBO!', critical: 'CRITICAL!', ko: 'K.O.',
})

/** Priority when words compete: K.O. > CRITICAL > combo milestone > a normal hit or a shield clang. */
export const FINAL_BOSS_WORD_PRIORITY: Readonly<Record<FinalBossWordKind, number>> = Object.freeze({ ko: 4, critical: 3, combo: 2, hit: 1, shield: 1 })

export const FINAL_BOSS_TYPOGRAPHY = Object.freeze({
  /** Lifetimes in simulation seconds: 180-350 ms for a minor word, 400 ms for CRITICAL. K.O. holds, then fades, and a reset removes it at once. */
  lifetimeSec: Object.freeze({ hit: 0.22, shield: 0.3, combo: 0.35, critical: 0.4 }),
  koHoldSec: 0.75,
  koFadeSec: 0.6,
  maxMinor: 2,
  maxHero: 1,
  /** A normal hit or clang closer than this to the previous minor word is merged into it (a flurry never becomes a wall of text). */
  minorSpacingSec: 0.1,
  /** Font cell size in logical units (the 960 x 540 artboard): readable at 720p and below. */
  cell: Object.freeze({ minor: 4.2, combo: 5.4, critical: 6.4, ko: 14 }),
  /** Safe action bounds, in logical units, that every word is kept inside. The HUD lives above `top`. */
  safe: Object.freeze({ left: 48, right: 912, top: 124, bottom: 500 }),
  /** Distance a word travels along its direction while it lives, in logical units. */
  travel: 22,
  comboEvery: 5,
})

export const finalBossComboMilestone = (combo: number): boolean => combo >= FINAL_BOSS_TYPOGRAPHY.comboEvery && combo % FINAL_BOSS_TYPOGRAPHY.comboEvery === 0

/** The word an impact earns by itself: a K.O. only for an actual defeat, CRITICAL only for a critical, CLANG! only for the shield, else HIT!. */
export function finalBossWordFor(event: Pick<FinalBossImpactEvent, 'kind' | 'combo'>): FinalBossWordKind {
  if (event.kind === 'ko') return 'ko'
  if (event.kind === 'critical') return 'critical'
  if (event.kind === 'shield') return 'shield'
  return finalBossComboMilestone(event.combo) ? 'combo' : 'hit'
}

export interface FinalBossLabel {
  /** The impact that earned the word; one word per impact, ever. */
  readonly impactSeq: number
  readonly kind: FinalBossWordKind
  readonly text: string
  /** Simulation time it appeared and how long it lives (K.O.: hold plus fade). */
  readonly bornSec: number
  readonly lifeSec: number
  /** Anchor in logical units before the travel is applied, already inside the safe bounds. */
  readonly anchorX: number
  readonly anchorY: number
  /** Unit direction of the pop. */
  readonly dirX: number
  readonly dirY: number
  readonly cell: number
}

export interface FinalBossLabelFrame extends FinalBossLabel {
  /** 0..1 through the life. */
  readonly progress: number
  readonly alpha: number
  /** Position after the pop, in logical units (top-left of the text), and the overall scale pulse (1 = the font cell). */
  readonly x: number
  readonly y: number
  readonly scale: number
}

/** Clamps to [min, max]; a value that is not a finite number becomes `min`, so a bad input never reaches the renderer as NaN. */
const clamp = (value: number, min: number, max: number) => (Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min)
const smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }

/** Logical size of a word at a cell size, including the shear of the italic. */
export function finalBossWordExtent(text: string, cell: number): { readonly width: number; readonly height: number } {
  return { width: finalBossTextCells(text) * cell + FINAL_BOSS_GLYPH_ROWS * cell * ITALIC_SHEAR, height: FINAL_BOSS_GLYPH_ROWS * cell }
}
/** How far the top of a glyph leans to the right, per cell of height. The shader uses the same number. */
export const ITALIC_SHEAR = 0.26

const artToLogical = (art: number) => art * 0.6

/**
 * Chooses and keeps the impact words. At most `maxMinor` minor words and one hero word are alive. A word is only ever earned by a confirmed
 * impact event, so a hi-hat, a transient or a beat can never produce text, and each impact produces at most one word. When there is no room, the
 * lower-priority newcomer is dropped; a word already on screen is never shrunk below its size to make room.
 */
export class FinalBossLabelTracker {
  private readonly minor: FinalBossLabel[] = []
  private hero: FinalBossLabel | null = null
  private lastMinorAt = -1e9
  private lastSeq = 0
  private koSeq = 0
  /** Boost for small or narrow outputs (FinalBossHud.finalBossUiScale); it widens the words and their safe-bounds clamp. */
  uiScale = 1
  /** Every word ever shown, for the duplicate checks in tests. */
  shown = 0
  suppressed = 0

  reset(): void { this.minor.length = 0; this.hero = null; this.lastMinorAt = -1e9; this.lastSeq = 0; this.koSeq = 0; this.shown = 0; this.suppressed = 0 }

  /** Takes the impacts since the last frame (oldest first). `visible` false (Impact Text Visibility) shows nothing and keeps nothing. */
  ingest(events: readonly FinalBossImpactEvent[], simTime: number, visible: boolean): void {
    for (const event of events) {
      if (event.seq <= this.lastSeq) continue
      this.lastSeq = event.seq
      if (!visible) { this.suppressed += 1; continue }
      this.add(event, simTime)
    }
  }

  private add(event: FinalBossImpactEvent, simTime: number): void {
    const kind = finalBossWordFor(event)
    const priority = FINAL_BOSS_WORD_PRIORITY[kind]
    const text = FINAL_BOSS_WORDS[kind]
    const cell = (kind === 'ko' ? FINAL_BOSS_TYPOGRAPHY.cell.ko : kind === 'critical' ? FINAL_BOSS_TYPOGRAPHY.cell.critical : kind === 'combo' ? FINAL_BOSS_TYPOGRAPHY.cell.combo : FINAL_BOSS_TYPOGRAPHY.cell.minor) * this.uiScale
    const life = kind === 'ko' ? FINAL_BOSS_TYPOGRAPHY.koHoldSec + FINAL_BOSS_TYPOGRAPHY.koFadeSec : FINAL_BOSS_TYPOGRAPHY.lifetimeSec[kind]
    // Alternate the pop direction up-left / up-right by impact order: deterministic, never a random draw.
    const lean = event.seq % 2 === 0 ? 1 : -1
    const dirX = 0.5 * lean
    const dirY = -0.87
    const ex = finalBossWordExtent(text, cell)
    const safe = FINAL_BOSS_TYPOGRAPHY.safe
    // The hero words are centered high on the action; minor words sit beside the impact point.
    const centered = kind === 'ko'
    const rawX = centered ? 480 - ex.width / 2 : artToLogical(event.x) - ex.width / 2 + 30 * lean
    const rawY = centered ? 270 - ex.height / 2 : artToLogical(event.y) - ex.height - 28
    // Keep the whole travel path inside the safe bounds, not only the anchor.
    const travel = centered ? 0 : FINAL_BOSS_TYPOGRAPHY.travel
    const anchorX = clamp(rawX, safe.left + Math.max(0, -dirX * travel), Math.max(safe.left, safe.right - ex.width - Math.max(0, dirX * travel)))
    const anchorY = clamp(rawY, safe.top + travel, Math.max(safe.top, safe.bottom - ex.height))
    const label: FinalBossLabel = Object.freeze({ impactSeq: event.seq, kind, text, bornSec: simTime, lifeSec: life, anchorX, anchorY, dirX, dirY, cell })

    if (kind === 'ko') { this.hero = label; this.minor.length = 0; this.koSeq = event.seq; this.shown += 1; return }
    // While the K.O. stands nothing else is lettered over it.
    if (this.hero?.kind === 'ko') { this.suppressed += 1; return }
    if (kind === 'critical' || kind === 'combo') {
      if (this.hero && FINAL_BOSS_WORD_PRIORITY[this.hero.kind] > priority && this.alive(this.hero, simTime)) { this.suppressed += 1; return }
      this.hero = label
      this.shown += 1
      return
    }
    // A minor word: merge a clustered impact into the previous word, then respect the cap.
    if (simTime - this.lastMinorAt < FINAL_BOSS_TYPOGRAPHY.minorSpacingSec) { this.suppressed += 1; return }
    this.prune(simTime)
    if (this.minor.length >= FINAL_BOSS_TYPOGRAPHY.maxMinor) { this.suppressed += 1; return }
    this.minor.push(label)
    this.lastMinorAt = simTime
    this.shown += 1
  }

  private alive(label: FinalBossLabel, simTime: number): boolean { return simTime - label.bornSec < label.lifeSec }

  private prune(simTime: number): void {
    for (let index = this.minor.length - 1; index >= 0; index -= 1) if (!this.alive(this.minor[index]!, simTime)) this.minor.splice(index, 1)
    if (this.hero && !this.alive(this.hero, simTime)) this.hero = null
  }

  /** Clears every word at once (the encounter reset: a clean restoration), including a standing K.O. */
  clear(): void { this.minor.length = 0; this.hero = null }

  /** The words alive at `simTime`: the hero first, then the minor words, newest last. `motion` 0..1 scales the pop travel and the scale pulse (Motion Safety). */
  frames(simTime: number, motion: number): readonly FinalBossLabelFrame[] {
    this.prune(simTime)
    const out: FinalBossLabelFrame[] = []
    const push = (label: FinalBossLabel) => {
      const age = Math.max(0, simTime - label.bornSec)
      const progress = clamp(age / label.lifeSec, 0, 1)
      let alpha: number
      let scale: number
      if (label.kind === 'ko') {
        const fade = clamp((age - FINAL_BOSS_TYPOGRAPHY.koHoldSec) / FINAL_BOSS_TYPOGRAPHY.koFadeSec, 0, 1)
        alpha = 1 - smooth(fade)
        scale = 1 + (1 - smooth(age / 0.12)) * 0.18 * motion
      } else {
        alpha = smooth(age / 0.04) * (1 - smooth((progress - 0.55) / 0.45))
        scale = 1 + (1 - smooth(age / 0.1)) * 0.3 * motion
      }
      const pop = smooth(Math.min(1, progress * 1.6)) * FINAL_BOSS_TYPOGRAPHY.travel * (label.kind === 'ko' ? 0 : 1) * motion
      out.push(Object.freeze({
        ...label, progress, alpha, scale,
        x: label.anchorX + label.dirX * pop, y: label.anchorY + label.dirY * pop,
      }))
    }
    if (this.hero) push(this.hero)
    for (const label of this.minor) push(label)
    return out
  }

  /** Whether a K.O. word is standing (alive or fading). */
  get koActive(): boolean { return this.hero?.kind === 'ko' }
  get koImpactSeq(): number { return this.koSeq }
}
