import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { mapFaultlineRockUV } from './Cinema2FaultlineRock'
import type { FaultlineMetric } from './Cinema2FaultlineTypography'
type Point = readonly [number, number]
export interface FaultlineSeam { a: Point; b: Point; neighbor: number }
export interface FaultlineCell { geometry: T.BufferGeometry; center: Point; normal: Point; order: number; area: number; seams: FaultlineSeam[] }
const epsilon = 1e-8
export const faultlineSeed = (i: number) => { const n = Math.sin(i * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n) }
/** Convex half-plane clipping of already triangulated font caps: counters stay empty. */
export function clipFaultlinePolygon(points: readonly Point[], nx: number, ny: number, distance: number): Point[] {
  const output: Point[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!, b = points[(i + 1) % points.length]!
    const da = a[0] * nx + a[1] * ny - distance, db = b[0] * nx + b[1] * ny - distance
    if (da <= epsilon) output.push(a)
    if ((da < -epsilon && db > epsilon) || (da > epsilon && db < -epsilon)) {
      const t = da / (da - db); output.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return output
}
export function faultlineShapes(THREE: Cinema2ThreeLibrary['THREE'], metric: FaultlineMetric): T.Shape[] {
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
export function buildFaultlineCells(THREE: Cinema2ThreeLibrary['THREE'], metric: FaultlineMetric, count: number, depth: number, seed: number): FaultlineCell[] {
  const cap = new THREE.ShapeGeometry(faultlineShapes(THREE, metric), 5)
  const position = cap.getAttribute('position'), index = cap.index
  const triangles: Point[][] = []
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const tri: Point[] = []
    for (let j = 0; j < 3; j++) { const n = index ? index.getX(i + j) : i + j; tri.push([position.getX(n), position.getY(n)]) }
    triangles.push(tri)
  }
  cap.dispose()
  // Seed on the actual font surface, not its bounding rectangle. Farthest-point
  // sampling partitions thin stems and curved bowls as densely as broad faces.
  const weights = triangles.map(t => Math.abs((t[1]![0] - t[0]![0]) * (t[2]![1] - t[0]![1]) - (t[1]![1] - t[0]![1]) * (t[2]![0] - t[0]![0])) / 2)
  const totalArea = weights.reduce((a, b) => a + b, 0)
  const candidates: Point[] = Array.from({ length: Math.max(192, count * 32) }, (_, i) => {
    let pick = faultlineSeed(seed * 19 + i * 7) * totalArea, selected = triangles.length - 1
    for (let j = 0; j < weights.length; j++) { pick -= weights[j]!; if (pick <= 0) { selected = j; break } }
    const triangle = triangles[selected]!, u = Math.sqrt(faultlineSeed(seed + i * 7 + 1)), v = faultlineSeed(seed + i * 7 + 2)
    return [triangle[0]![0] * (1 - u) + triangle[1]![0] * u * (1 - v) + triangle[2]![0] * u * v,
      triangle[0]![1] * (1 - u) + triangle[1]![1] * u * (1 - v) + triangle[2]![1] * u * v]
  })
  const seeds: Point[] = [candidates[Math.floor(faultlineSeed(seed) * candidates.length)]!]
  while (seeds.length < count) {
    let best = candidates[0]!, score = -1
    for (const c of candidates) {
      const distance = Math.min(...seeds.map(p => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2))
      if (distance > score) { score = distance; best = c }
    }
    seeds.push(best)
  }
  const centerX = (metric.minX + metric.maxX) / 2, centerY = (metric.minY + metric.maxY) / 2
  const cells: FaultlineCell[] = []
  const key = (p: Point) => `${Math.round(p[0] * 1e7)},${Math.round(p[1] * 1e7)}`
  for (const [order, seedPoint] of seeds.entries()) {
    const planes = seeds.map((s, neighbor) => ({ s, neighbor })).filter(entry => entry.s !== seedPoint).map(({ s, neighbor }) => ({ neighbor, nx: s[0] - seedPoint[0], ny: s[1] - seedPoint[1], d: (s[0] ** 2 + s[1] ** 2 - seedPoint[0] ** 2 - seedPoint[1] ** 2) / 2 }))
    const polygons: Point[][] = []
    let area = 0, cx = 0, cy = 0
    for (const triangle of triangles) {
      let polygon = triangle
      for (const p of planes) { polygon = clipFaultlinePolygon(polygon, p.nx, p.ny, p.d); if (polygon.length < 3) break }
      if (polygon.length < 3) continue
      let signed = 0
      for (let i = 0; i < polygon.length; i++) { const a = polygon[i]!, b = polygon[(i + 1) % polygon.length]!; signed += a[0] * b[1] - b[0] * a[1] }
      if (Math.abs(signed) < epsilon) continue
      if (signed < 0) polygon.reverse()
      for (let i = 1; i + 1 < polygon.length; i++) {
        const a = polygon[0]!, b = polygon[i]!, c = polygon[i + 1]!, weight = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
        area += weight; cx += (a[0] + b[0] + c[0]) / 3 * weight; cy += (a[1] + b[1] + c[1]) / 3 * weight
      }
      polygons.push(polygon)
    }
    if (area < epsilon) continue
    cx /= area; cy /= area
    const caps: number[] = [], outer: number[] = [], interior: number[] = []
    const edgeMap = new Map<string, [Point, Point]>()
    const vertex = (out: number[], p: Point, z: number) => out.push(p[0] - cx, p[1] - cy, z)
    for (const polygon of polygons) {
      for (let i = 1; i + 1 < polygon.length; i++) {
        for (const p of [polygon[0]!, polygon[i]!, polygon[i + 1]!]) vertex(caps, p, depth / 2)
        for (const p of [polygon[0]!, polygon[i + 1]!, polygon[i]!]) vertex(caps, p, -depth / 2)
      }
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i]!, b = polygon[(i + 1) % polygon.length]!, ak = key(a), bk = key(b)
        if (ak === bk) continue
        const k = ak < bk ? `${ak}:${bk}` : `${bk}:${ak}`
        if (edgeMap.has(k)) edgeMap.delete(k); else edgeMap.set(k, [a, b])
      }
    }
    const seams: FaultlineSeam[] = []
    const activePlanes = new Set<typeof planes[number]>()
    for (const [a, b] of edgeMap.values()) {
      const fault = planes.find(p => Math.abs(a[0] * p.nx + a[1] * p.ny - p.d) < 1e-6 && Math.abs(b[0] * p.nx + b[1] * p.ny - p.d) < 1e-6)
      if (fault) { seams.push({ a: [a[0] - centerX, a[1] - centerY], b: [b[0] - centerX, b[1] - centerY], neighbor: fault.neighbor }); activePlanes.add(fault) }
      const out = fault ? interior : outer
      for (const [p, z] of [[a, depth / 2], [a, -depth / 2], [b, depth / 2], [b, depth / 2], [a, -depth / 2], [b, -depth / 2]] as const) vertex(out, p, z)
    }
    let geometry: T.BufferGeometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...caps, ...outer, ...interior], 3))
    const boundary = [...edgeMap.values()], unused = new Set(boundary), loops: Point[][] = []
    let closed = true
    while (unused.size) {
      const first = unused.values().next().value!, loop: Point[] = [first[0]], start = key(first[0])
      unused.delete(first); let end = first[1], guard = boundary.length + 1
      while (key(end) !== start && guard-- > 0) {
        loop.push(end)
        const next = [...unused].find(edge => key(edge[0]) === key(end))
        if (!next) { closed = false; break }
        unused.delete(next); end = next[1]
      }
      if (!closed) break
      if (loop.length >= 3) loops.push(loop)
    }
    if (closed && loops.length) {
      const outlines = loops.map(points => ({ points: points.map(p => new THREE.Vector2(p[0], p[1])), area: 0 }))
      for (const outline of outlines) outline.area = THREE.ShapeUtils.area(outline.points)
      const shapes = outlines.filter(o => o.area > 0).map(o => new THREE.Shape(o.points))
      const contains = (points: T.Vector2[], p: T.Vector2) => {
        let inside = false
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const a = points[i]!, b = points[j]!; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside }
        return inside
      }
      for (const hole of outlines.filter(o => o.area < 0)) shapes.find(shape => contains(shape.getPoints(), hole.points[0]!))?.holes.push(new THREE.Path(hole.points))
      if (shapes.length) {
        const bevel = Math.min(.003, Math.sqrt(area) * .025)
        geometry.dispose()
        geometry = new THREE.ExtrudeGeometry(shapes, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 5, steps: 1 })
        geometry.translate(-cx, -cy, -depth / 2 + bevel)
        geometry.clearGroups()
        const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
        const byMaterial: number[][] = [[], []]
        for (let i = 0; i < p.count; i += 3) {
          const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 + cx
          const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 + cy
          const material = Math.abs(n.getZ(i)) < .98 && [...activePlanes].some(plane => Math.abs(plane.d - x * plane.nx - y * plane.ny) / Math.hypot(plane.nx, plane.ny) < bevel * 1.4) ? 1 : 0
          for (let j = 0; j < 3; j++) byMaterial[material]!.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j))
        }
        geometry.setAttribute('position', new THREE.Float32BufferAttribute([...byMaterial[0]!, ...byMaterial[1]!], 3))
        geometry.deleteAttribute('uv')
        geometry.addGroup(0, byMaterial[0]!.length / 3, 0)
        geometry.addGroup(byMaterial[0]!.length / 3, byMaterial[1]!.length / 3, 1)
      }
    }
    if (!geometry.groups.length) {
      geometry.addGroup(0, (caps.length + outer.length) / 3, 0)
      geometry.addGroup((caps.length + outer.length) / 3, interior.length / 3, 1)
    }
    geometry.computeVertexNormals(); geometry.computeBoundingBox()
    const dx = cx - centerX, dy = cy - centerY, length = Math.hypot(dx, dy) || 1
    mapFaultlineRockUV(THREE, geometry, metric, [dx, dy])
    const rest = new Float32Array(geometry.getAttribute('position').array)
    for (let i = 0; i < rest.length; i += 3) { rest[i] += dx; rest[i + 1] += dy }
    geometry.setAttribute('faultRest', new THREE.BufferAttribute(rest, 3))
    cells.push({ geometry, center: [dx, dy], normal: [dx / length, dy / length], order, area, seams })
  }
  return cells
}
