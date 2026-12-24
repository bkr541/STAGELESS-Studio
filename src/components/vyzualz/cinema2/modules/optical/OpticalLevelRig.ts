/** Meshes for one authored level. The scene owns every GPU object through the factory it passes in. */
import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { OpticalPoint } from './OpticalGates'
import type { OpticalLevel, OpticalLevelFixture, OpticalLevelRelief } from './OpticalLevels'

export interface OpticalMeshFactory {
  geo<G extends Three.BufferGeometry>(geometry: G): G
  mat<M extends Three.Material>(material: M): M
  inst<G extends Three.BufferGeometry, M extends Three.Material>(geometry: G, material: M, count: number, name: string, shadow: boolean, parent: Three.Object3D): Three.InstancedMesh<G, M>
}
type Lit = Three.InstancedMesh<Three.BufferGeometry, Three.MeshBasicMaterial>
type Metal = Three.InstancedMesh<Three.BufferGeometry, Three.MeshStandardMaterial>

/** Closed bevelled slab: full-size back, slightly inset face. */
function plate(T: Cinema2ThreeLibrary['THREE'], shape: OpticalPoint[]) {
  const size = shape.length, vertices: number[] = [], indices: number[] = []
  const centre = shape.reduce((c, p) => [c[0]! + p[0] / size, c[1]! + p[1] / size], [0, 0])
  for (const [z, scale] of [[-.42, 1], [-.12, 1], [0, .975]] as const)
    for (const p of shape) vertices.push(centre[0]! + (p[0] - centre[0]!) * scale, centre[1]! + (p[1] - centre[1]!) * scale, z)
  for (let i = 1; i < size - 1; i++) indices.push(0, i + 1, i, 2 * size, 2 * size + i, 2 * size + i + 1)
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < size; i++) {
    const j = (i + 1) % size, k = layer * size
    indices.push(k + i, k + j, k + size + j, k + i, k + size + j, k + size + i)
  }
  const geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(vertices, 3)).setIndex(indices).toNonIndexed()
  geometry.computeVertexNormals()
  return geometry
}

export class OpticalLevelRig {
  private readonly group: Three.Group
  private readonly plates: { mesh: Metal; leaves: number[] }[]
  private readonly reliefs: { mesh: Metal; items: OpticalLevelRelief[] }[]
  private readonly lamps: { housing: Metal; light: Lit; items: OpticalLevelFixture[] }[]
  private readonly leafMatrices: Three.Matrix4[]
  private readonly pose: Three.Object3D
  private readonly part: Three.Object3D
  private readonly matrix: Three.Matrix4
  private readonly surface: Three.MeshStandardMaterial
  private readonly raised: Three.MeshStandardMaterial
  private readonly shell: Three.MeshStandardMaterial

  constructor(lib: Cinema2ThreeLibrary, readonly level: OpticalLevel, parent: Three.Object3D, factory: OpticalMeshFactory) {
    const T = lib.THREE
    this.group = new T.Group(); this.group.name = `optical-${level.style}`; parent.add(this.group)
    this.pose = new T.Object3D(); this.part = new T.Object3D(); this.matrix = new T.Matrix4()
    this.leafMatrices = level.leaves.map(() => new T.Matrix4())
    this.surface = factory.mat(new T.MeshStandardMaterial({ metalness: .42, roughness: .48, emissiveIntensity: .12 }))
    this.raised = factory.mat(new T.MeshStandardMaterial({ metalness: .6, roughness: .34, emissiveIntensity: .1 }))
    this.shell = factory.mat(new T.MeshStandardMaterial({ color: 0x0b1216, metalness: .55, roughness: .42 }))
    this.plates = level.shapes.map((shape, index) => {
      const leaves = level.leaves.flatMap((leaf, i) => leaf.shape === index ? [i] : [])
      return { leaves, mesh: factory.inst(factory.geo(plate(T, shape)), this.surface, leaves.length, `optical-${level.style}-plate-${index}`, true, this.group) }
    })
    // Unit solids, stood so that depth is local z.
    const box = factory.geo(new T.BoxGeometry(1, 1, 1))
    const disc = factory.geo(new T.CylinderGeometry(.5, .5, 1, 14).rotateX(Math.PI / 2))
    const hex = factory.geo(new T.CylinderGeometry(.5, .5, 1, 6).rotateY(Math.PI / 6).rotateX(Math.PI / 2))
    const solids = { block: box, stud: disc, hex } as const
    this.reliefs = (['block', 'stud', 'hex'] as const).flatMap(kind => {
      const items = level.reliefs.filter(relief => relief.kind === kind)
      return items.length ? [{ items, mesh: factory.inst(solids[kind], this.raised, items.length, `optical-${level.style}-${kind}-relief`, true, this.group) }] : []
    })
    this.lamps = (['bar', 'dot'] as const).flatMap(kind => {
      const items = level.fixtures.filter(fixture => fixture.kind === kind)
      if (!items.length) return []
      const geometry = kind === 'bar' ? box : disc
      return [{ items,
        housing: factory.inst(geometry, this.shell, items.length, `optical-${level.style}-${kind}-housings`, false, this.group),
        light: factory.inst(geometry, factory.mat(new T.MeshBasicMaterial({ color: 0xffffff })), items.length, `optical-${level.style}-${kind}-leds`, false, this.group),
      }]
    })
  }

  tint(structure: Three.Color, glow: Three.Color, panels: number, reflection: number) {
    this.surface.color.copy(structure).multiplyScalar(.95 * panels); this.surface.metalness = .25 + .45 * reflection
    this.surface.emissive.copy(glow); this.surface.emissiveIntensity = .06 * panels
    this.raised.color.copy(structure).multiplyScalar(1.8 * panels)
    this.raised.emissive.copy(glow); this.raised.emissiveIntensity = .05 * panels
  }

  /** `open` is one value per leaf; `paint` returns the colour of one LED fixture. */
  update(gate: Three.Matrix4, open: readonly number[], paint: (fixture: OpticalLevelFixture) => Three.Color) {
    this.level.leaves.forEach((leaf, i) => {
      const p = this.level.pose(leaf, open[i]!)
      this.pose.position.set(p.px + p.x, p.py + p.y, p.z); this.pose.rotation.set(p.rx, p.ry, p.rz); this.pose.updateMatrix()
      this.part.position.set(-p.px, -p.py, 0); this.part.rotation.set(0, 0, 0); this.part.scale.set(1, 1, 1); this.part.updateMatrix()
      this.leafMatrices[i]!.multiplyMatrices(gate, this.pose.matrix).multiply(this.part.matrix)
    })
    for (const { mesh, leaves } of this.plates) leaves.forEach((leaf, index) => {
      const source = this.level.leaves[leaf]!
      this.place(mesh, index, leaf, source.x, source.y, 0, source.angle, 1, 1, 1)
    })
    for (const { mesh, items } of this.reliefs) items.forEach((r, i) => this.place(mesh, i, r.leaf, r.x, r.y, r.depth / 2, r.angle, r.sx, r.sy, r.depth))
    for (const { housing, light, items } of this.lamps) items.forEach((f, i) => {
      // LEDs sit on top of any relief under them.
      const lift = this.level.style === 'hex-cascade' && f.kind === 'dot' ? .26 : 0
      this.place(housing, i, f.leaf, f.x, f.y, .07 + lift, f.angle, f.length * 1.14, f.width * 1.7, .14)
      this.place(light, i, f.leaf, f.x, f.y, .17 + lift, f.angle, f.length, f.width, .08)
      light.setColorAt(i, paint(f))
    })
  }

  private place(mesh: Three.InstancedMesh, index: number, leaf: number, x: number, y: number, z: number, angle: number, sx: number, sy: number, sz: number) {
    this.part.position.set(x, y, z); this.part.rotation.set(0, 0, angle); this.part.scale.set(sx, sy, sz); this.part.updateMatrix()
    this.matrix.multiplyMatrices(this.leafMatrices[leaf]!, this.part.matrix); mesh.setMatrixAt(index, this.matrix)
  }
}
