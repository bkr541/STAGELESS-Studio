#!/usr/bin/env node
/** Offline outline extraction. No alphabet meshes or runtime third-party requests. */
import fs from 'node:fs'
import crypto from 'node:crypto'
import opentype from 'opentype.js'
const input = process.argv[2]
if (!input) throw new Error('Usage: node scripts/cinema2-assets/generate-graviton-font.mjs /path/to/graviton_font.ttf')
const bytes = fs.readFileSync(input)
const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
const scale = 2 / font.charToGlyph('H').getBoundingBox().y2
const glyphs = {}
for (let code = 32; code <= 65535; code++) {
  const c = String.fromCodePoint(code)
  if (!font.charToGlyphIndex(c)) continue
  const g = font.charToGlyph(c)
  const b = g.getBoundingBox()
  glyphs[c] = { advance: g.advanceWidth * scale, bounds: [b.x1, b.y1, b.x2, b.y2].map(x => x * scale) }
}
const kerning = {}
for (const a of Object.keys(glyphs)) for (const b of Object.keys(glyphs)) {
  const value = font.getKerningValue(font.charToGlyph(a), font.charToGlyph(b)) * scale
  if (value) kerning[`${a}:${b}`] = value
}
const names = font.names.windows ?? font.names.macintosh
const data = { scale, provenance: { sha256: crypto.createHash('sha256').update(bytes).digest('hex'), family: names.fontFamily.en, copyright: names.copyright.en, license: names.license?.en ?? "See public/cinema2/licenses/GRAVITON-Metal-Vengeance.txt" }, glyphs, kerning }
const output = 'src/components/vyzualz/cinema2/modules/graviton/Cinema2GravitonMetrics.generated.json'
fs.writeFileSync(output, JSON.stringify(data) + '\n')
console.log(`${output}: ${fs.statSync(output).size} bytes; ${Object.keys(glyphs).length} supported glyphs`)
