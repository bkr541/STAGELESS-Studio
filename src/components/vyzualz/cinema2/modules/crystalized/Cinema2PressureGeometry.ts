import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

// Fixed, irregular cells in normalized model space. The same sites drive the
// visible emissive seam shader, so the openings are not unrelated decorations.
export const PRESSURE_SITES = [
  [-.55, -.72, -.12], [.53, -.64, .33], [-.43, -.18, .55], [.48, -.05, -.42],
  [-.58, .43, -.25], [.42, .42, .45], [.08, .86, -.15], [.05, -.22, -.7],
] as const

type Vertex = { p: Three.Vector3; n: Three.Vector3; uv: Three.Vector2 }
export interface PressurePanel { mesh: Three.Mesh; direction: Three.Vector3 }
export interface PressureShell { panels: PressurePanel[]; core: Three.Mesh; center: Three.Vector3; half: Three.Vector3; bytes: number }

/** Clip the supplied surface against Voronoi bisectors. Interpolate authored UVs
 * and normals; form real cut walls only on cell boundaries. Never alter cached geometry. */
export function createPressureShell(library: Cinema2ThreeLibrary, source: Three.Mesh, material: Three.MeshStandardMaterial): PressureShell | null {
  const { THREE: T } = library
  const g = source.geometry, pos = g.getAttribute('position'), normal = g.getAttribute('normal'), uv = g.getAttribute('uv')
  if (!pos || !normal || !uv) return null
  g.computeBoundingBox()
  const bounds = g.boundingBox!, center = bounds.getCenter(new T.Vector3()), half = bounds.getSize(new T.Vector3()).multiplyScalar(.5)
  if (Math.min(half.x, half.y, half.z) < .001) return null
  const sites = PRESSURE_SITES.map(site => new T.Vector3(...site))
  const index = g.getIndex(), count = index?.count ?? pos.count
  const read = (i: number): Vertex => ({ p: new T.Vector3().fromBufferAttribute(pos, i), n: new T.Vector3().fromBufferAttribute(normal, i), uv: new T.Vector2(uv.getX(i), uv.getY(i)) })
  const normalized = (p: Three.Vector3) => p.clone().sub(center).divide(half)
  const panels: PressurePanel[] = []
  let bytes = 0
  for (const [cell, site] of sites.entries()) {
    const planes = sites.filter((_, i) => i !== cell).map(other => ({ n: other.clone().sub(site), offset: (other.lengthSq() - site.lengthSq()) / 2 }))
    const distance = (v: Vertex, plane: typeof planes[number]) => normalized(v.p).dot(plane.n) - plane.offset
    const positions: number[] = [], normals: number[] = [], uvs: number[] = []
    const emit = (v: Vertex) => { positions.push(v.p.x, v.p.y, v.p.z); normals.push(v.n.x, v.n.y, v.n.z); uvs.push(v.uv.x, v.uv.y) }
    for (let i = 0; i + 2 < count; i += 3) {
      let polygon = [read(index?.getX(i) ?? i), read(index?.getX(i + 1) ?? i + 1), read(index?.getX(i + 2) ?? i + 2)]
      for (const plane of planes) {
        const clipped: Vertex[] = []
        for (let j = 0; j < polygon.length; j++) {
          const a = polygon[j]!, b = polygon[(j + 1) % polygon.length]!, da = distance(a, plane), db = distance(b, plane)
          if (da <= 1e-7) clipped.push(a)
          if ((da <= 1e-7) !== (db <= 1e-7)) {
            const t = Math.max(0, Math.min(1, da / (da - db)))
            clipped.push({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize(), uv: a.uv.clone().lerp(b.uv, t) })
          }
        }
        polygon = clipped
        if (polygon.length < 3) break
      }
      if (polygon.length < 3) continue
      for (let j = 1; j + 1 < polygon.length; j++) { emit(polygon[0]!); emit(polygon[j]!); emit(polygon[j + 1]!) }
      // Thick stone at the cut: extend each boundary edge inward, retaining UVs.
      // Do not duplicate the walls along ordinary triangle edges.
      for (let j = 0; j < polygon.length; j++) {
        const a = polygon[j]!, b = polygon[(j + 1) % polygon.length]!
        const cut = planes.find(plane => Math.abs(distance(a, plane)) < 2e-6 && Math.abs(distance(b, plane)) < 2e-6)
        if (!cut || a.p.distanceToSquared(b.p) < 1e-12) continue
        const n = cut.n.clone().divide(half).normalize()
        const inner = (v: Vertex): Vertex => ({ p: v.p.clone().lerp(center, .13), n, uv: v.uv })
        const aa = { ...a, n }, bb = { ...b, n }, ia = inner(a), ib = inner(b)
        // Winding follows the source edge; reverse it for the new adjoining face.
        emit(bb); emit(aa); emit(ia); emit(bb); emit(ia); emit(ib)
      }
    }
    if (!positions.length) continue
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geometry.computeBoundingSphere()
    const mesh = new T.Mesh(geometry, source.material)
    mesh.name = `pressure-panel-${cell}`
    mesh.position.copy(source.position); mesh.quaternion.copy(source.quaternion); mesh.scale.copy(source.scale)
    mesh.castShadow = source.castShadow; mesh.receiveShadow = source.receiveShadow
    // Lateral separation keeps the buried base cells beneath the cave floor.
    const direction = new T.Vector3(site.x, 0, site.z).normalize()
    panels.push({ mesh, direction }); bytes += (positions.length + normals.length + uvs.length) * 4
  }
  if (panels.length < 2) { panels.forEach(panel => panel.mesh.geometry.dispose()); return null }
  const core = new T.Mesh(g, material)
  core.name = 'pressure-inner-mineral'
  core.quaternion.copy(source.quaternion)
  core.scale.copy(source.scale).multiplyScalar(.89)
  // Recess the sides around the center while keeping the core base buried.
  // Shrinking vertically about the center would lift tall cores out of the floor.
  const anchor = center.clone(); anchor.y = bounds.min.y
  core.position.copy(source.position).add(anchor.multiply(source.scale).multiplyScalar(.11).applyQuaternion(source.quaternion))
  return { panels, core, center, half, bytes }
}
