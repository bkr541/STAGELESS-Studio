import type * as OpenType from 'opentype.js'
import type * as T from 'three'
import lightUrl from '../../../../../assets/fonts/STAGELESS_Sans-Light.otf?url'
import boldUrl from '../../../../../assets/fonts/STAGELESS_Sans-Bold.otf?url'
import { layoutOpenTypeText } from '../../../shared/OpenTypeTextLayout'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

export type WordSaladFont = 'bold' | 'light'
export type WordSaladFonts = Readonly<Record<WordSaladFont, OpenType.Font>>
let pending: Promise<WordSaladFonts> | null = null

/** Existing licensed Studio fonts, loaded once; no new font files or renderer. Failed requests can retry. */
export function loadWordSaladFonts(): Promise<WordSaladFonts> {
  if (!pending) pending = Promise.all([import('opentype.js'), fetch(boldUrl), fetch(lightUrl)]).then(async ([ot, bold, light]) => {
    if (!bold.ok || !light.ok) throw new Error('WORD SALAD could not load its bundled fonts.')
    const [a, b] = await Promise.all([bold.arrayBuffer(), light.arrayBuffer()])
    return { bold: ot.parse(a), light: ot.parse(b) }
  }).catch(error => { pending = null; throw error })
  return pending
}

export interface WordSaladGlyph { u0: number; u1: number; x: number; width: number }
export interface WordSaladAtlas { texture: T.CanvasTexture; glyphs: readonly WordSaladGlyph[]; aspect: number; bytes: number }

/** Rasterize outlines only on committed input/style edits. Motion always reuses the texture. */
export function createWordSaladAtlas(library: Cinema2ThreeLibrary, font: OpenType.Font, text: string, spacing: number, width: number): WordSaladAtlas {
  const { THREE } = library
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('WORD SALAD requires a text canvas.')
  const supported = Array.from(text).map(c => font.charToGlyph(c).index ? c : '?').join('')
  const layout = layoutOpenTypeText(font, supported, 1, { letterSpacing: spacing })
  // Include descenders and accents. One trailing gap makes repeated phrases continuous at the seam.
  const textWidth = Math.max(.1, layout.maxLineWidth), gap = .65
  const aspect = textWidth + gap
  const scale = Math.min((width - 16) / aspect, 178)
  const baseline = 192
  ctx.fillStyle = '#fff'
  let minY = 256, maxY = 0
  for (const g of layout.glyphs) {
    const path = g.glyph.getPath(8 + g.x * scale, baseline, scale)
    if (path.commands.length) { const box = path.getBoundingBox(); minY = Math.min(minY, box.y1); maxY = Math.max(maxY, box.y2) }
    path.fill = '#fff'; path.draw(ctx)
  }
  // Text occupies the whole strip horizontally; padding remains part of the repeat period.
  const occupied = Math.min(width, Math.ceil(aspect * scale + 16))
  const top = Math.max(0, Math.floor(minY) - 8), height = Math.max(16, Math.min(256 - top, Math.ceil(maxY) + 8 - top))
  const cropped = document.createElement('canvas'); cropped.width = occupied; cropped.height = height
  cropped.getContext('2d')!.drawImage(canvas, 0, top, occupied, height, 0, 0, occupied, height)
  const texture = new THREE.CanvasTexture(cropped)
  texture.colorSpace = THREE.NoColorSpace
  texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.ClampToEdgeWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter
  const glyphs = layout.glyphs.filter(g => g.character.trim()).map(g => {
    const next = Math.max(g.advanceWidth + g.kerningToNext + spacing, .05)
    return { u0: (8 + g.x * scale) / occupied, u1: (8 + (g.x + next) * scale) / occupied,
      x: g.x / textWidth, width: next / textWidth }
  })
  return { texture, glyphs, aspect: occupied / height, bytes: Math.ceil(occupied * height * 4 * 4 / 3) }
}
