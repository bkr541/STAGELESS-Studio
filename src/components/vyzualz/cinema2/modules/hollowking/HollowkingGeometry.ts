import type * as Three from 'three'
import { hollowkingEase, hollowkingHash, hollowkingNoise } from './HollowkingDomain'

type T = typeof Three
type Rgb = readonly [number, number, number]

export interface HollowkingTube {
  /** Centre line, t 0..1. */
  path(t: number): Three.Vector3
  /** Radius at t, round the tube at angle (radians; 0 faces `front`). */
  radius(t: number, angle: number): number
  segments: number
  sides: number
  /** Which way angle 0 points at the start. */
  front?: readonly [number, number, number]
  color?(t: number, angle: number, point: Three.Vector3): Rgb
  /** Metres one repeat of the bark covers. */
  tile?: number
  capEnd?: boolean
}

/** A tube swept along a curve with parallel-transported frames, so bark never twists or flips. */
export function hollowkingTube(THREE: T, spec: HollowkingTube): Three.BufferGeometry {
  const { segments, sides, tile = 2.2 } = spec
  const points = Array.from({ length: segments + 1 }, (_, i) => spec.path(i / segments))
  const tangents = points.map((_, i) => points[Math.min(segments, i + 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize())
  const normal = new THREE.Vector3(...(spec.front ?? [0, 0, 1]))
  normal.addScaledVector(tangents[0]!, -normal.dot(tangents[0]!))
  if (normal.lengthSq() < 1e-5) normal.set(1, 0, 0).addScaledVector(tangents[0]!, -tangents[0]!.x)
  normal.normalize()
  const binormal = new THREE.Vector3(), turn = new THREE.Quaternion(), offset = new THREE.Vector3()
  const position: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = []
  const around = Math.max(1, Math.round(Math.PI * 2 * spec.radius(0.3, 0) / tile))
  let length = 0
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, p = points[i]!
    if (i > 0) {
      turn.setFromUnitVectors(tangents[i - 1]!, tangents[i]!)
      normal.applyQuaternion(turn)
      length += p.distanceTo(points[i - 1]!)
    }
    binormal.crossVectors(tangents[i]!, normal).normalize()
    for (let j = 0; j <= sides; j++) {
      const angle = (j % sides) / sides * Math.PI * 2, r = spec.radius(t, angle)
      offset.copy(normal).multiplyScalar(Math.cos(angle) * r).addScaledVector(binormal, Math.sin(angle) * r).add(p)
      position.push(offset.x, offset.y, offset.z)
      uv.push(j / sides * around, length / tile)
      color.push(...(spec.color?.(t, angle, offset) ?? [1, 1, 1]))
    }
  }
  const row = sides + 1
  for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
    const a = i * row + j
    index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
  }
  if (spec.capEnd) {
    const centre = position.length / 3, end = points[segments]!.clone().addScaledVector(tangents[segments]!, spec.radius(1, 0) * 0.5)
    position.push(end.x, end.y, end.z); uv.push(0.5, length / tile); color.push(...(spec.color?.(1, 0, end) ?? [1, 1, 1]))
    for (let j = 0; j < sides; j++) index.push(segments * row + j, segments * row + j + 1, centre)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  // The first and last column are the same place: share their normal so there is no seam.
  const normals = geometry.getAttribute('normal') as Three.BufferAttribute
  for (let i = 0; i <= segments; i++) {
    const a = i * row, b = a + sides
    offset.set(normals.getX(a) + normals.getX(b), normals.getY(a) + normals.getY(b), normals.getZ(a) + normals.getZ(b)).normalize()
    normals.setXYZ(a, offset.x, offset.y, offset.z); normals.setXYZ(b, offset.x, offset.y, offset.z)
  }
  return geometry
}

/** A curve through control points. */
export function hollowkingCurve(THREE: T, points: readonly (readonly [number, number, number])[]) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5)
  return (t: number) => curve.getPoint(Math.max(0, Math.min(1, t)))
}

/** Deep furrows and raised plates, stretched along the grain: a signed offset in -0.5..0.5. */
export function hollowkingBarkRelief(angle: number, along: number, radius: number, seed: number) {
  const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius
  const warp = hollowkingNoise(x * 0.9 + seed, along * 0.6, z * 0.9) * 0.9
  const ridge = 1 - Math.abs(2 * hollowkingNoise(x * 3.1 + warp + seed, along * 0.55 + warp, z * 3.1) - 1)
  const fine = hollowkingNoise(x * 8 + seed, along * 2.4, z * 8)
  return Math.pow(ridge, 2.2) * 0.75 + fine * 0.25 - 0.5
}

/** Bark shading baked into vertex colour: furrows darker, with patches of moss. */
export function hollowkingBarkColor(relief: number, point: Three.Vector3, moss: number, seed: number): [number, number, number] {
  const shade = 0.72 + (relief + 0.5) * 0.6
  const patch = hollowkingEase((hollowkingNoise(point.x * 0.9 + seed, point.y * 0.7, point.z * 0.9) - 0.52) * 5) * moss
  return [shade * (1 - 0.45 * patch), shade * (1 + 0.28 * patch), shade * (1 - 0.35 * patch)]
}

/** A knot or burl: a lumpy sphere that hides a joint. */
export function hollowkingKnot(THREE: T, radius: number, seed: number, detail = 4, moss = 0.6, tile = 2.2) {
  const geometry = new THREE.IcosahedronGeometry(radius, detail)
  const position = geometry.getAttribute('position') as Three.BufferAttribute
  const uv = geometry.getAttribute('uv') as Three.BufferAttribute
  const point = new THREE.Vector3(), color: number[] = []
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    const relief = hollowkingNoise(point.x * 2.6 + seed, point.y * 2.6, point.z * 2.6) - 0.5 + (hollowkingNoise(point.x * 7, point.y * 7 + seed, point.z * 7) - 0.5) * 0.35
    point.multiplyScalar(1 + relief * 0.34)
    position.setXYZ(i, point.x, point.y, point.z)
    uv.setXY(i, uv.getX(i) * radius * 6.28 / tile, uv.getY(i) * radius * 3.14 / tile)
    color.push(...hollowkingBarkColor(relief, point, moss, seed))
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** A splinter: a curved spike from the origin along `direction`, hooking toward `hook`. */
export function hollowkingSpike(THREE: T, length: number, radius: number, direction: readonly [number, number, number], hook: readonly [number, number, number], base: Rgb, tip: Rgb, seed = 0, sides = 8) {
  const d = new THREE.Vector3(...direction).normalize(), h = new THREE.Vector3(...hook)
  return hollowkingTube(THREE, {
    path: t => d.clone().multiplyScalar(length * t).addScaledVector(h, t * t * length),
    radius: (t, a) => Math.max(0.004, radius * Math.pow(1 - t, 0.85)) * (1 + 0.16 * Math.sin(a * 3 + seed) * (1 - t)),
    segments: 10, sides, capEnd: true, tile: 1.2,
    color: t => { const k = hollowkingEase(t * 1.4); return [base[0] + (tip[0] - base[0]) * k, base[1] + (tip[1] - base[1]) * k, base[2] + (tip[2] - base[2]) * k] },
  })
}

/** Joins geometries with the same attributes into one draw. The inputs are disposed. */
export function hollowkingMerge(THREE: T, parts: readonly Three.BufferGeometry[]): Three.BufferGeometry {
  const merged = new THREE.BufferGeometry()
  const names = ['position', 'normal', 'uv', 'color'] as const
  const values: Record<string, number[]> = { position: [], normal: [], uv: [], color: [] }, index: number[] = []
  let base = 0
  for (const part of parts) {
    const count = part.getAttribute('position').count
    for (const name of names) {
      const attribute = part.getAttribute(name), size = name === 'uv' ? 2 : 3
      for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) values[name]!.push(attribute ? attribute.getComponent(i, k) : 1)
    }
    if (part.index) for (let i = 0; i < part.index.count; i++) index.push(base + part.index.getX(i))
    else for (let i = 0; i < count; i++) index.push(base + i)
    base += count
    part.dispose()
  }
  for (const name of names) merged.setAttribute(name, new THREE.Float32BufferAttribute(values[name]!, name === 'uv' ? 2 : 3))
  merged.setIndex(index)
  return merged
}

/** Triangles a geometry draws. */
export const hollowkingTriangles = (geometry: Three.BufferGeometry) => (geometry.index?.count ?? geometry.getAttribute('position').count) / 3

/** A spray of leaves as an alpha mask, generated here so no picture has to ship. */
export function hollowkingLeafTexture(THREE: T, size = 128): Three.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const leaves = Array.from({ length: 34 }, (_, i) => {
    const a = hollowkingHash(i, 1) * Math.PI * 2, r = Math.sqrt(hollowkingHash(i, 2)) * 0.36
    return { x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r, turn: hollowkingHash(i, 3) * Math.PI, long: 0.085 + hollowkingHash(i, 4) * 0.06, tone: 0.55 + hollowkingHash(i, 5) * 0.45 }
  })
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, u = x / size, v = y / size
    let tone = 0
    for (const leaf of leaves) {
      const dx = u - leaf.x, dy = v - leaf.y, c = Math.cos(leaf.turn), s = Math.sin(leaf.turn)
      const along = (dx * c + dy * s) / leaf.long, across = (dy * c - dx * s) / (leaf.long * 0.45)
      // Pointed ends: the width pinches toward the tips.
      if (Math.abs(along) < 1 && Math.abs(across) < 1 - along * along) tone = leaf.tone * (Math.abs(across) < 0.09 ? 1.2 : 1 - 0.25 * Math.abs(across))
    }
    const value = Math.min(255, Math.round(tone * 255))
    data[i] = data[i + 1] = data[i + 2] = value || 120
    data[i + 3] = tone > 0 ? 255 : 0
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
