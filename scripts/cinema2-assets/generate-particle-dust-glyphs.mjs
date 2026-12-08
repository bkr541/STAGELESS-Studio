// Particle Dust's lettering: Christmas Fecsival (Letterara), turned into flat polygon outlines so the font file itself never ships.
// The font file is not committed (licence: public/cinema2/licenses/PARTICLE-DUST-Christmas-Fecsival.txt). Pass its path, or keep a
// copy at .asset-sources/christmas-fecsival/ (git-ignored).
//
//   node scripts/cinema2-assets/generate-particle-dust-glyphs.mjs [/path/to/ChristmasFecsivalPersonalUse-KVeqZ.ttf]
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'
import * as THREE from 'three'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const output = join(root, 'src/components/vyzualz/cinema2/modules/particleDust')
const source = resolve(process.argv[2] ?? join(root, '.asset-sources/christmas-fecsival/ChristmasFecsivalPersonalUse-KVeqZ.ttf'))
if (!existsSync(source)) throw new Error(`Font not found at ${source}. Pass the path to ChristmasFecsivalPersonalUse-KVeqZ.ttf.`)
const bytes = readFileSync(source)
const SHA256 = '2e47119a2e435231f416fb26528de6da7e07e18ea0c3e0b9a6caf055d7f67b59'
if (createHash('sha256').update(bytes).digest('hex') !== SHA256) throw new Error('That is not the recorded font file (SHA-256 differs).')
const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))

/** Every printable Basic Latin character: the file draws all of them. */
const CHARACTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i))
/** Height of "H" in layout units. */
const CAP_HEIGHT = 2.1
/** Keeps capitals (including Q's tail) apart at the 0.85 minimum line spacing, and lowercase descenders apart at the 0.95 default. */
const LINE_ADVANCE = 3.15
/** Outline simplification and the smallest speck kept, in layout units (about a third of a pixel and one pixel at 1080p). */
const TOLERANCE = .006
const SMALLEST = .016
const reference = font.charToGlyph('H').getPath(0, 0, 1).getBoundingBox()
const size = CAP_HEIGHT / (reference.y2 - reference.y1)
const round = value => Math.round(value * 1000)

function simplify(points) {
  // Douglas-Peucker on the closed ring, split at the point farthest from the start so neither half collapses.
  let far = 0
  points.forEach((p, i) => { if (p.distanceToSquared(points[0]) > points[far].distanceToSquared(points[0])) far = i })
  const reduce = line => {
    if (line.length < 3) return line
    const a = line[0], b = line.at(-1), ab = b.clone().sub(a), length = ab.lengthSq()
    let worst = 0, at = 0
    for (let i = 1; i < line.length - 1; i++) {
      const t = length ? Math.max(0, Math.min(1, line[i].clone().sub(a).dot(ab) / length)) : 0
      const distance = line[i].distanceTo(a.clone().addScaledVector(ab, t))
      if (distance > worst) { worst = distance; at = i }
    }
    return worst > TOLERANCE ? [...reduce(line.slice(0, at + 1)).slice(0, -1), ...reduce(line.slice(at))] : [a, b]
  }
  return [...reduce(points.slice(0, far + 1)).slice(0, -1), ...reduce([...points.slice(far), points[0]]).slice(0, -1)]
}

function ring(path) {
  const points = path.getPoints(3)
  if (points.length > 1 && points[0].distanceToSquared(points.at(-1)) < 1e-10) points.pop()
  const box = new THREE.Box2().setFromPoints(points), extent = box.getSize(new THREE.Vector2())
  if (points.length < 3 || Math.max(extent.x, extent.y) < SMALLEST) return null
  const reduced = simplify(points)
  return reduced.length < 3 ? null : reduced
}

const metrics = {}, outlines = {}
for (const character of CHARACTERS) {
  const glyph = font.charToGlyph(character)
  const path = new THREE.ShapePath()
  for (const c of glyph.getPath(0, 0, size).commands) {
    if (c.type === 'M') path.moveTo(c.x, -c.y)
    else if (c.type === 'L') path.lineTo(c.x, -c.y)
    else if (c.type === 'Q') path.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y)
    else if (c.type === 'C') path.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y)
    else path.currentPath?.closePath()
  }
  const shapes = path.toShapes(false).flatMap(shape => {
    const outer = ring(shape)
    return outer ? [[outer, ...shape.holes.map(ring).filter(Boolean)]] : []
  })
  const box = new THREE.Box2().setFromPoints(shapes.flatMap(rings => rings[0]))
  const code = character.charCodeAt(0)
  const metric = {
    mesh: `christmas-fecsival-${code.toString(16)}`,
    advance: round(glyph.advanceWidth * size / font.unitsPerEm) / 1000,
    centerX: round((box.min.x + box.max.x) / 2) / 1000, centerY: round((box.min.y + box.max.y) / 2) / 1000,
    minX: round(box.min.x) / 1000, minY: round(box.min.y) / 1000, maxX: round(box.max.x) / 1000, maxY: round(box.max.y) / 1000,
  }
  metrics[code] = metric
  // Millionths are not needed: integer thousandths, relative to the glyph's centre, as [outer, ...holes] rings of x, y pairs.
  outlines[metric.mesh] = shapes.map(rings => rings.map(points => points.flatMap(p => [round(p.x - metric.centerX), round(p.y - metric.centerY)])))
}
const width = value => round(value * size / font.unitsPerEm) / 1000
metrics[32] = { mesh: null, advance: width(font.charToGlyph(' ').advanceWidth), centerX: 0, centerY: 0, minX: 0, minY: 0, maxX: 0, maxY: 0 }
const kerning = {}
for (const a of CHARACTERS) for (const b of CHARACTERS) {
  const value = width(font.getKerningValue(font.charToGlyph(a), font.charToGlyph(b)))
  if (value) kerning[`${a.charCodeAt(0)}:${b.charCodeAt(0)}`] = value
}
writeFileSync(join(output, 'ChristmasFecsivalMetrics.generated.json'), `${JSON.stringify({ lineAdvance: LINE_ADVANCE, glyphs: metrics, kerning })}\n`)
writeFileSync(join(output, 'ChristmasFecsivalOutlines.generated.json'), `${JSON.stringify(outlines)}\n`)
console.log(`Wrote ${CHARACTERS.length} Christmas Fecsival glyphs and ${Object.keys(kerning).length} kerning pairs`)
