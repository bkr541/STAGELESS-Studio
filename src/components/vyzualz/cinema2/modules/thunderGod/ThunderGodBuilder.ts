import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { ThunderGodVec } from './ThunderGodDomain'

export type ThunderGodMerge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']

/**
 * Collects static parts per material and merges each set into one mesh. Surface coordinates are projected from the face's dominant
 * axis after placement, so stone and metal grain keep one physical size on every part.
 */
export class ThunderGodBuilder {
  private readonly buckets = new Map<Three.Material, Three.BufferGeometry[]>()

  constructor(
    private readonly library: Cinema2ThreeLibrary,
    private readonly merge: ThunderGodMerge,
    private readonly geometries: Set<Three.BufferGeometry>,
    private readonly uvScale: (material: Three.Material) => number,
  ) {}

  add(material: Three.Material, source: Three.BufferGeometry, at: ThunderGodVec = [0, 0, 0], turn?: Three.Quaternion) {
    const T = this.library.THREE
    const geometry = source.index ? source.toNonIndexed() : source.clone()
    source.dispose(); geometry.clearGroups()
    for (const key of Object.keys(geometry.attributes)) if (key !== 'position' && key !== 'normal') geometry.deleteAttribute(key)
    geometry.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), turn ?? new T.Quaternion(), new T.Vector3(1, 1, 1)))
    this.project(geometry, this.uvScale(material))
    const list = this.buckets.get(material)
    if (list) list.push(geometry); else this.buckets.set(material, [geometry])
  }

  private project(geometry: Three.BufferGeometry, scale: number) {
    const position = geometry.getAttribute('position'), uv = new Float32Array(position.count * 2)
    for (let i = 0; i + 2 < position.count; i += 3) {
      const ax = position.getX(i), ay = position.getY(i), az = position.getZ(i)
      const bx = position.getX(i + 1) - ax, by = position.getY(i + 1) - ay, bz = position.getZ(i + 1) - az
      const cx = position.getX(i + 2) - ax, cy = position.getY(i + 2) - ay, cz = position.getZ(i + 2) - az
      const nx = Math.abs(by * cz - bz * cy), ny = Math.abs(bz * cx - bx * cz), nz = Math.abs(bx * cy - by * cx)
      for (let k = i; k < i + 3; k++) {
        const x = position.getX(k), y = position.getY(k), z = position.getZ(k)
        const flat = nx >= ny && nx >= nz, top = !flat && ny >= nz
        uv[k * 2] = (flat ? z : x) * scale
        uv[k * 2 + 1] = (top ? z : y) * scale
      }
    }
    geometry.setAttribute('uv', new this.library.THREE.BufferAttribute(uv, 2))
  }

  /** A box with chamfered edges. */
  box(material: Three.Material, w: number, h: number, d: number, at: ThunderGodVec, bevel = 0.04, turn?: Three.Quaternion, segments = 2) {
    this.add(material, this.bevelBox(w, h, d, bevel, segments), at, turn)
  }

  bevelBox(w: number, h: number, d: number, bevel: number, segments = 2) {
    const T = this.library.THREE, b = Math.min(bevel, w * 0.4, h * 0.4, d * 0.4)
    if (b < 0.01) return new T.BoxGeometry(w, h, d)
    const shape = new T.Shape(), x = w / 2 - b, y = h / 2 - b
    shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y); shape.lineTo(-x, y); shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: segments, curveSegments: 1 }).translate(0, 0, -d / 2 + b)
  }

  cylinder(material: Three.Material, radius: number, height: number, at: ThunderGodVec, segments = 48, turn?: Three.Quaternion) {
    this.add(material, new (this.library.THREE).CylinderGeometry(radius, radius, height, segments), at, turn)
  }

  rod(material: Three.Material, a: ThunderGodVec, b: ThunderGodVec, radius: number, segments = 8) {
    const T = this.library.THREE, direction = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.clone().normalize())
    this.cylinder(material, radius, direction.length(), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], segments, turn)
  }

  /** A horizontal ring lying in the XZ plane. */
  ring(material: Three.Material, at: ThunderGodVec, radius: number, tube: number, segments = 128) {
    this.add(material, new (this.library.THREE).TorusGeometry(radius, tube, 8, segments).rotateX(Math.PI / 2), at)
  }

  /** A round tube through the points; closed paths are smoothed, open ones keep their corners. */
  tubeGeometry(points: readonly ThunderGodVec[], radius: number, sides = 8, closed = false) {
    const T = this.library.THREE, vectors = points.map(p => new T.Vector3(...p))
    let path: Three.Curve<Three.Vector3>
    if (closed) path = new T.CatmullRomCurve3(vectors, true)
    else {
      const segments = new T.CurvePath<Three.Vector3>()
      for (let i = 1; i < vectors.length; i++) segments.add(new T.LineCurve3(vectors[i - 1]!, vectors[i]!))
      path = segments
    }
    return new T.TubeGeometry(path, Math.max(24, points.length * 3), radius, sides, closed)
  }

  /** Merges every bucket into one mesh under `parent`. */
  build(parent: Three.Object3D, shadows: boolean) {
    const T = this.library.THREE
    for (const [material, list] of this.buckets) {
      const geometry = this.merge(list); list.forEach(g => g.dispose())
      if (!geometry) throw new Error(`THUNDER GOD geometry merge failed: ${material.name}`)
      this.geometries.add(geometry)
      const mesh = new T.Mesh(geometry, material)
      mesh.name = material.name; mesh.castShadow = shadows; mesh.receiveShadow = shadows
      parent.add(mesh)
    }
    this.buckets.clear()
  }
}
