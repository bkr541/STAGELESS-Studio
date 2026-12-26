import type * as Three from 'three'
import { hollowkingClamp, hollowkingEase, hollowkingNoise } from '../hollowking/HollowkingDomain'
import { hollowkingBarkColor, hollowkingBarkRelief } from '../hollowking/HollowkingGeometry'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { THORNWAKE_RIBS, THORNWAKE_SEED } from './ThornwakeDomain'

/** Latitude the carapace starts and ends at, in radians. */
const BOTTOM = -1.36
const TOP = 1.38
const ROWS = 30
const COLUMNS = 14
const SLICE = Math.PI * 2 / THORNWAKE_RIBS

export interface ThornwakeSeedMaterials {
  /** The outside of the carapace. */
  readonly husk: Three.MeshStandardMaterial
  /** Its moist inside. */
  readonly pith: Three.MeshStandardMaterial
  /** The living centre. */
  readonly tissue: Three.MeshStandardMaterial
}

/** The suspended seed: living tissue inside nine woody ribs, each hinged near the bottom. */
export class ThornwakeSeed {
  readonly root: Three.Group
  readonly ribs: Three.Group[] = []
  readonly tissue: Three.Mesh
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly axis: Three.Vector3[] = []

  constructor(library: Cinema2ThreeLibrary, parent: Three.Object3D, materials: ThornwakeSeedMaterials) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'thornwake-seed'
    this.root.position.set(0, THORNWAKE_SEED.y, 0)
    parent.add(this.root)

    for (let k = 0; k < THORNWAKE_RIBS; k++) {
      const a = k * SLICE
      // The hinge sits on the outside, low down.
      const lat = BOTTOM + 0.16
      const pivot = new T.Vector3(Math.sin(a) * THORNWAKE_SEED.rx * Math.cos(lat), THORNWAKE_SEED.ry * Math.sin(lat), Math.cos(a) * THORNWAKE_SEED.rz * Math.cos(lat))
      const group = new T.Group()
      group.name = `thornwake-rib-${k}`
      group.position.copy(pivot)
      for (const [geometry, material] of [[this.shell(T, k, true), materials.husk], [this.shell(T, k, false), materials.pith]] as const) {
        geometry.translate(-pivot.x, -pivot.y, -pivot.z)
        this.geometries.push(geometry)
        const mesh = new T.Mesh(geometry, material)
        mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false
        group.add(mesh)
      }
      this.root.add(group)
      this.ribs.push(group)
      this.axis.push(new T.Vector3(Math.cos(a), 0, -Math.sin(a)))
    }

    const heart = new T.SphereGeometry(1, 56, 40)
    const position = heart.getAttribute('position') as Three.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      // Folded, knotted flesh rather than a ball.
      const lump = 1 + (hollowkingNoise(x * 3.4 + 2, y * 2.6, z * 3.4) - 0.5) * 0.24 + (hollowkingNoise(x * 9, y * 8, z * 9) - 0.5) * 0.08
      position.setXYZ(i, x * lump * 1.06, y * lump * 1.36, z * lump * 1.02)
    }
    heart.computeVertexNormals()
    this.geometries.push(heart)
    this.tissue = new T.Mesh(heart, materials.tissue)
    this.tissue.name = 'thornwake-tissue'
    this.root.add(this.tissue)
  }

  /** One face of rib k: the ridged outside, or the smooth inside with the walls that join the two. */
  private shell(T: Cinema2ThreeLibrary['THREE'], k: number, outer: boolean) {
    const { rx, ry, rz } = THORNWAKE_SEED
    const centre = k * SLICE
    // The two seams either side of the front rib stand open: that is where the light first shows.
    const gap = (edge: number) => {
      const angle = Math.atan2(Math.sin(edge), Math.cos(edge))
      return Math.abs(Math.abs(angle) - SLICE / 2) < 0.01 ? 0.085 : 0.012
    }
    const left = gap(centre - SLICE / 2), right = gap(centre + SLICE / 2)
    const point = (u: number, v: number, out: boolean): [number, number, number] => {
      const lat = BOTTOM + (TOP - BOTTOM) * u
      const swell = 0.2 + 0.95 * Math.cos(lat) ** 2
      const from = centre - SLICE / 2 + left * swell, to = centre + SLICE / 2 - right * swell
      const a = from + (to - from) * (v + 1) / 2
      const spine = Math.pow(Math.max(0, 1 - v * v), 1.6)
      const relief = hollowkingBarkRelief(a * 2.2, u * 8, 0.6, 131 + k)
      const s = out ? 1 + 0.12 * spine + 0.09 * relief - 0.05 * Math.pow(Math.abs(v), 6) : 0.87 + 0.02 * relief
      // The ribs gather into a blunt crown of points.
      const crown = hollowkingEase((u - 0.8) / 0.2)
      return [Math.sin(a) * rx * Math.cos(lat) * s, ry * Math.sin(lat) * s + (out ? 0.3 * crown * crown * spine : 0.12 * crown), Math.cos(a) * rz * Math.cos(lat) * s]
    }
    const position: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = []
    const vertex = (u: number, v: number, out: boolean, wall = false) => {
      const p = point(u, v, out)
      position.push(...p)
      uv.push((v + 1) / 2 + (wall && !out ? 0.2 : 0), u * 2.4)
      const relief = hollowkingBarkRelief((centre + v * SLICE / 2) * 2.2, u * 8, 0.6, 131 + k)
      if (wall) { const k3 = (out ? 0.16 : 0.34) + relief * 0.2; color.push(k3, k3 * 0.75, k3 * 0.7) }
      else if (out) color.push(...hollowkingBarkColor(relief, new T.Vector3(...p), 0.5, 131 + k))
      else { const k2 = 0.6 + relief * 0.5; color.push(k2, k2 * 0.8, k2 * 0.75) }
    }
    const grid = (out: boolean) => {
      const base = position.length / 3
      for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLUMNS; j++) vertex(i / ROWS, j / COLUMNS * 2 - 1, out)
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLUMNS; j++) {
        const a = base + i * (COLUMNS + 1) + j, b = a + COLUMNS + 1
        if (out) index.push(a, a + 1, b, a + 1, b + 1, b)
        else index.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
    grid(outer)
    if (!outer) {
      // Walls down both long edges, so an open rib has thickness.
      for (const v of [-1, 1]) {
        const base = position.length / 3
        for (let i = 0; i <= ROWS; i++) { vertex(i / ROWS, v, true, true); vertex(i / ROWS, v, false, true) }
        for (let i = 0; i < ROWS; i++) {
          const a = base + i * 2
          if (v < 0) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
          else index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    return geometry
  }

  /** `open` is per rib, 0 closed to 1 fully hinged. */
  pose(open: Float32Array, yaw: number, lift: number, pulse: number) {
    this.root.position.y = THORNWAKE_SEED.y + lift
    this.root.rotation.y = yaw
    this.root.scale.setScalar(1 + pulse * 0.055)
    this.ribs.forEach((rib, k) => { rib.quaternion.setFromAxisAngle(this.axis[k]!, hollowkingClamp(open[k]!) * THORNWAKE_SEED.hingeDegrees * Math.PI / 180) })
    this.tissue.scale.setScalar(1 + pulse * 0.06)
  }

  dispose() {
    this.geometries.forEach(g => g.dispose())
    this.root.removeFromParent()
  }
}
