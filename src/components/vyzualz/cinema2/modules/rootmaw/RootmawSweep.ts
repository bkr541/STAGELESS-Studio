import type * as Three from 'three'

type T = typeof Three
type Rgb = readonly [number, number, number]

export interface RootmawSweepSpec {
  rings: number
  sides: number
  /** Radius at t, round the sweep at angle: fixed for the life of the sweep, so bark travels with the root. */
  radius(t: number, angle: number): number
  color?(t: number, angle: number): Rgb
  /** Metres one repeat of the texture covers, and the length to lay it over. */
  tile?: number
  length: number
}

/**
 * A tube that bends every frame without changing its topology: the roots of the maw. Its cross-section frames are parallel-transported
 * along the path, and are kept so fangs, sap and strands can be set on the same surface.
 */
export class RootmawSweep {
  readonly geometry: Three.BufferGeometry
  readonly points: Three.Vector3[]
  readonly tangents: Three.Vector3[]
  readonly normals: Three.Vector3[]
  readonly binormals: Three.Vector3[]
  private readonly radii: Float32Array
  private readonly turn: Three.Quaternion

  constructor(THREE: T, readonly spec: RootmawSweepSpec) {
    const { rings, sides, tile = 1.8 } = spec, row = sides + 1, count = row * (rings + 1)
    const make = () => Array.from({ length: rings + 1 }, () => new THREE.Vector3())
    this.points = make(); this.tangents = make(); this.normals = make(); this.binormals = make()
    this.turn = new THREE.Quaternion()
    this.radii = new Float32Array(count)
    const uv = new Float32Array(count * 2), color = new Float32Array(count * 3), index: number[] = []
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
      const t = i / rings, angle = (j % sides) / sides * Math.PI * 2, n = i * row + j
      this.radii[n] = spec.radius(t, angle)
      uv[n * 2] = j / sides * Math.max(1, Math.round(Math.PI * 2 * spec.radius(0.3, 0) / tile)); uv[n * 2 + 1] = t * spec.length / tile
      color.set(spec.color?.(t, angle) ?? [1, 1, 1], n * 3)
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
      const a = i * row + j
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    this.geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
    this.geometry.setIndex(index)
  }

  /** Lays the tube along `path`. */
  lay(path: (t: number, out: Three.Vector3) => void) {
    const { rings, sides } = this.spec, row = sides + 1
    for (let i = 0; i <= rings; i++) path(i / rings, this.points[i]!)
    for (let i = 0; i <= rings; i++) this.tangents[i]!.subVectors(this.points[Math.min(rings, i + 1)]!, this.points[Math.max(0, i - 1)]!).normalize()
    // Start facing the front, then carry that facing along.
    const first = this.normals[0]!.set(0, 0, 1)
    first.addScaledVector(this.tangents[0]!, -first.dot(this.tangents[0]!)).normalize()
    for (let i = 1; i <= rings; i++) {
      this.turn.setFromUnitVectors(this.tangents[i - 1]!, this.tangents[i]!)
      this.normals[i]!.copy(this.normals[i - 1]!).applyQuaternion(this.turn)
    }
    const position = this.geometry.getAttribute('position') as Three.BufferAttribute
    for (let i = 0; i <= rings; i++) {
      const p = this.points[i]!, n = this.normals[i]!, b = this.binormals[i]!.crossVectors(this.tangents[i]!, n).normalize()
      for (let j = 0; j <= sides; j++) {
        const at = i * row + j, angle = (j % sides) / sides * Math.PI * 2, r = this.radii[at]!
        const c = Math.cos(angle) * r, s = Math.sin(angle) * r
        position.setXYZ(at, p.x + n.x * c + b.x * s, p.y + n.y * c + b.y * s, p.z + n.z * c + b.z * s)
      }
    }
    position.needsUpdate = true
    this.geometry.computeVertexNormals()
    // The first and last column are the same place: share their normal so there is no seam.
    const normal = this.geometry.getAttribute('normal') as Three.BufferAttribute
    for (let i = 0; i <= rings; i++) {
      const a = i * row, z = a + sides
      const x = normal.getX(a) + normal.getX(z), y = normal.getY(a) + normal.getY(z), w = normal.getZ(a) + normal.getZ(z), length = Math.hypot(x, y, w) || 1
      normal.setXYZ(a, x / length, y / length, w / length); normal.setXYZ(z, x / length, y / length, w / length)
    }
  }

  /** The radius at ring i, averaged round it. */
  radiusAt(t: number) {
    const i = Math.round(Math.max(0, Math.min(1, t)) * this.spec.rings), row = this.spec.sides + 1
    let sum = 0
    for (let j = 0; j < this.spec.sides; j++) sum += this.radii[i * row + j]!
    return sum / this.spec.sides
  }
}
