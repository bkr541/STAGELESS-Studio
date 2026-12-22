import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

export type CrossvaultMerge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
export type CrossvaultVec = readonly [number, number, number]

/**
 * Collects static parts per material and merges each set into one mesh. Surface coordinates are projected from each face's dominant
 * axis after placement, so grain, brushing and panel seams keep one physical size on every part (`uvScale` is repeats per metre).
 */
export class CrossvaultBuilder {
  private readonly buckets = new Map<Three.Material, Three.BufferGeometry[]>()

  constructor(
    private readonly library: Cinema2ThreeLibrary,
    private readonly merge: CrossvaultMerge,
    private readonly geometries: Set<Three.BufferGeometry>,
    private readonly uvScale: (material: Three.Material) => number,
  ) {}

  add(material: Three.Material, source: Three.BufferGeometry, at: CrossvaultVec = [0, 0, 0], turn?: Three.Quaternion, scale?: CrossvaultVec) {
    const T = this.library.THREE
    const geometry = source.index ? source.toNonIndexed() : source.clone()
    source.dispose(); geometry.clearGroups()
    for (const key of Object.keys(geometry.attributes)) if (key !== 'position' && key !== 'normal') geometry.deleteAttribute(key)
    geometry.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), turn ?? new T.Quaternion(), new T.Vector3(...(scale ?? [1, 1, 1]))))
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
  bevelBox(w: number, h: number, d: number, bevel: number, segments = 1) {
    const T = this.library.THREE, b = Math.min(bevel, w * 0.4, h * 0.4, d * 0.4)
    if (b < 0.008) return new T.BoxGeometry(w, h, d)
    const shape = new T.Shape(), x = w / 2 - b, y = h / 2 - b
    shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y); shape.lineTo(-x, y); shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: segments, curveSegments: 1 }).translate(0, 0, -d / 2 + b)
  }

  box(material: Three.Material, w: number, h: number, d: number, at: CrossvaultVec, bevel = 0.03, turn?: Three.Quaternion, segments = 1) {
    this.add(material, this.bevelBox(w, h, d, bevel, segments), at, turn)
  }

  cylinder(material: Three.Material, radius: number, height: number, at: CrossvaultVec, segments = 24, turn?: Three.Quaternion) {
    this.add(material, new (this.library.THREE).CylinderGeometry(radius, radius, height, segments), at, turn)
  }

  /** A rod between two points. */
  rod(material: Three.Material, a: CrossvaultVec, b: CrossvaultVec, radius: number, segments = 10) {
    const T = this.library.THREE, direction = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.clone().normalize())
    this.cylinder(material, radius, direction.length(), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], segments, turn)
  }

  /** Merges every bucket into one mesh under `parent`. */
  build(parent: Three.Object3D, shadows: boolean) {
    const T = this.library.THREE
    for (const [material, list] of this.buckets) {
      const geometry = this.merge(list); list.forEach(g => g.dispose())
      if (!geometry) throw new Error(`CROSSVAULT geometry merge failed: ${material.name}`)
      this.geometries.add(geometry)
      const mesh = new T.Mesh(geometry, material)
      mesh.name = `crossvault-static-${material.name}`; mesh.castShadow = shadows; mesh.receiveShadow = true
      parent.add(mesh)
    }
    this.buckets.clear()
  }
}
