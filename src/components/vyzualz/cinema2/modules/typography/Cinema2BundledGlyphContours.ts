import fonts from '../monument/MonumentFonts.generated.json'
import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** Bundled font metrics and contour extraction shared by native typed-text consumers. */
export type BundledFont = keyof typeof fonts
export type BundledGlyphCommands = readonly (readonly (string | number)[])[]
export interface BundledGlyphMetric { advance: number; commands: BundledGlyphCommands; minX: number; minY: number; maxX: number; maxY: number }
const metrics = new Map<string, BundledGlyphMetric>()
export function bundledGlyphMetric(character: string, font: BundledFont) {
  const table = fonts[font].glyphs as Record<string, { advance: number; commands: BundledGlyphCommands }>
  const supported = table[character] != null, key = `${font}:${supported ? character : '?'}`
  let metric = metrics.get(key)
  if (!metric) {
    const data = table[supported ? character : '?']!, xs: number[] = [], ys: number[] = []
    for (const c of data.commands) for (let i = 1; i < c.length; i += 2) { xs.push(c[i] as number); ys.push(c[i + 1] as number) }
    metric = { ...data, minX: xs.length ? Math.min(...xs) : 0, maxX: xs.length ? Math.max(...xs) : 0,
      minY: ys.length ? Math.min(...ys) : 0, maxY: ys.length ? Math.max(...ys) : 0 }
    metrics.set(key, metric)
  }
  return { key, metric, fallback: !supported }
}

const epsilon = 1e-8
export function bundledGlyphShapes(THREE: Cinema2ThreeLibrary['THREE'], metric: BundledGlyphMetric): T.Shape[] {
  const path = new THREE.ShapePath()
  for (const c of metric.commands) {
    const a = c.slice(1) as number[]
    switch (c[0]) {
      case 'm': path.moveTo(a[0]!, a[1]!); break
      case 'l': path.lineTo(a[0]!, a[1]!); break
      case 'q': path.quadraticCurveTo(a[0]!, a[1]!, a[2]!, a[3]!); break
      case 'c': path.bezierCurveTo(a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!); break
      case 'z': path.currentPath?.closePath(); break
    }
  }
  const contains = (points: T.Vector2[], p: T.Vector2) => {
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i]!, b = points[j]!
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside
    }
    return inside
  }
  const contours = path.subPaths.map(sub => ({ sub, points: sub.getPoints(5), area: Math.abs(THREE.ShapeUtils.area(sub.getPoints(5))), parent: -1, depth: 0 }))
    .filter(c => c.area > epsilon).sort((a, b) => b.area - a.area)
  const shapes: T.Shape[] = [], owners = new Map<number, T.Shape>()
  contours.forEach((c, i) => {
    for (let j = i - 1; j >= 0; j--) if (contains(contours[j]!.points, c.points[0]!)) { c.parent = j; c.depth = contours[j]!.depth + 1; break }
    if (c.depth % 2 === 0) { const shape = new THREE.Shape(); shape.curves = c.sub.curves.slice(); shape.autoClose = true; shapes.push(shape); owners.set(i, shape) }
    else owners.get(c.parent)?.holes.push(c.sub)
  })
  return shapes
}
