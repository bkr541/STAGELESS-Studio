import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { arcAngelFlight, arcAngelSpin } from './ArcAngelFlight'

type Geo = <G extends Three.BufferGeometry>(g: G) => G
type Mat = <M extends Three.Material>(m: M) => M
type Part = { geometry: Three.BufferGeometry; material: Three.MeshStandardMaterial; triangles: number }

/**
 * The supplied model's meshes merged by material, centred and scaled to unit radius. Geometry and materials are copies owned by the scene;
 * textures stay with the asset cache.
 */
function unitParts(lib: Cinema2ThreeLibrary, source: Three.Object3D, geometry: Geo, material: Mat): Part[] {
  const T = lib.THREE
  source.updateWorldMatrix(true, true)
  const meshes: Three.Mesh[] = []
  source.traverse(o => { if ((o as Three.Mesh).isMesh) meshes.push(o as Three.Mesh) })
  const bounds = new T.Box3().setFromObject(source), centre = bounds.getCenter(new T.Vector3()), size = bounds.getSize(new T.Vector3())
  const fit = 2 / Math.max(size.x, size.y, size.z)
  const groups = new Map<Three.Material, Three.BufferGeometry[]>()
  for (const mesh of meshes) {
    const copy = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).translate(-centre.x, -centre.y, -centre.z).scale(fit, fit, fit)
    const key = mesh.material as Three.Material
    groups.set(key, [...groups.get(key) ?? [], copy])
  }
  return [...groups].map(([original, list]) => {
    const merged = list.length === 1 ? list[0]! : new T.BufferGeometry()
    if (list.length > 1) {
      for (const name of Object.keys(list[0]!.attributes)) {
        const itemSize = list[0]!.getAttribute(name).itemSize, values: number[] = []
        for (const part of list) { const a = part.getAttribute(name); for (let i = 0; i < a.count; i++) for (let c = 0; c < itemSize; c++) values.push(a.getComponent(i, c)) }
        merged.setAttribute(name, new T.Float32BufferAttribute(values, itemSize))
      }
      const index: number[] = []
      let offset = 0
      for (const part of list) {
        const count = part.getAttribute('position').count, own = part.getIndex()
        for (let i = 0; i < (own?.count ?? count); i++) index.push((own ? own.getX(i) : i) + offset)
        offset += count; part.dispose()
      }
      merged.setIndex(index)
    }
    const triangles = (merged.getIndex()?.count ?? merged.getAttribute('position').count) / 3
    return { geometry: geometry(merged), material: material((original as Three.MeshStandardMaterial).clone()), triangles: triangles / list.length }
  })
}

function instanced(lib: Cinema2ThreeLibrary, parent: Three.Object3D, name: string, part: Part, capacity: number) {
  const mesh = new lib.THREE.InstancedMesh(part.geometry, part.material, capacity)
  mesh.name = name; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(lib.THREE.DynamicDrawUsage); parent.add(mesh)
  return mesh
}

/** The supplied Orb of Chi held inside every floating artifact: its glass shells hold still while the crystal shards inside turn against each other. */
export class ArcAngelChiOrbs {
  private readonly layers: { mesh: Three.InstancedMesh; material: Three.MeshStandardMaterial; glow: number; turn: number }[] = []
  private readonly object: Three.Object3D
  private readonly items: { position: Three.Vector3; radius: number; seed: number }[] = []
  private used = 0

  constructor(lib: Cinema2ThreeLibrary, parent: Three.Object3D, capacity: number, source: Three.Object3D, geometry: Geo, material: Mat) {
    this.object = new lib.THREE.Object3D()
    for (let i = 0; i < capacity; i++) this.items.push({ position: new lib.THREE.Vector3(), radius: 0, seed: 0 })
    let shards = 0
    unitParts(lib, source, geometry, material).forEach((part, index) => {
      const shard = part.triangles < 100
      part.material.transparent = true; part.material.depthWrite = false
      const mesh = instanced(lib, parent, `arc-angel-chi-orbs-${index}`, part, capacity)
      mesh.renderOrder = shard ? 1 : 2
      // Authored for a viewer without bloom. Its shells stack into a flat blue ball here, so they stay faint and the pale shards carry the light.
      if (shard) { part.material.emissive.copy(part.material.color); part.material.opacity = Math.min(1, part.material.opacity * 2.2) }
      else part.material.opacity *= .55
      this.layers.push({ mesh, material: part.material, glow: shard ? 1.5 : part.material.emissiveIntensity * .035, turn: shard ? (shards++ % 2 ? -1 : 1) : 0 })
    })
  }

  begin() { this.used = 0 }
  add(position: Three.Vector3, radius: number, seed: number) {
    const item = this.items[this.used++]!
    item.position.copy(position); item.radius = radius; item.seed = seed
  }
  /** `brightness` scales the authored glow; `time` turns the shards. */
  end(visible: boolean, time: number, brightness: number) {
    for (const layer of this.layers) {
      for (let i = 0; i < this.used; i++) {
        const { position, radius, seed } = this.items[i]!
        this.object.position.copy(position); this.object.scale.setScalar(radius)
        this.object.rotation.set(seed + time * .7 * layer.turn, seed * 2 + time * 1.1 * layer.turn, seed)
        this.object.updateMatrix(); layer.mesh.setMatrixAt(i, this.object.matrix)
      }
      layer.mesh.count = this.used; layer.mesh.visible = visible && this.used > 0; layer.mesh.instanceMatrix.needsUpdate = true
      layer.material.emissiveIntensity = layer.glow * brightness
    }
  }
}

/** Where each free Time Orb is homed: low and near, out on the flanks, and deep above and below. */
const TIME_ORBS = [
  [-6.8, -3.6, .6, .5], [7.4, -3, .8, .44], [-11.5, .6, -1.5, .62], [11.8, -1.4, -2, .58], [-9.5, 6.8, -5, .7], [9, 7.6, -6, .66],
  [-2.6, -5.4, -4, .5], [3.4, 7.8, -7, .56], [-14, -4.5, -8, .9], [13.5, -5, -9, .85], [-17, 7.5, -12, 1.05], [16.5, 8.5, -13, 1],
] as const

/** The supplied Time Orb as free-flying elements of its own, moving and turning like the artifacts around them. */
export class ArcAngelTimeOrbs {
  private readonly meshes: Three.InstancedMesh[]
  private readonly glows: { material: Three.MeshStandardMaterial; glow: number }[]
  private readonly homes: Three.Vector3[]
  private readonly object: Three.Object3D
  private readonly axis: Three.Vector3
  readonly count = TIME_ORBS.length

  constructor(lib: Cinema2ThreeLibrary, parent: Three.Object3D, source: Three.Object3D, geometry: Geo, material: Mat) {
    this.object = new lib.THREE.Object3D(); this.axis = new lib.THREE.Vector3()
    this.homes = TIME_ORBS.map(([x, y, z]) => new lib.THREE.Vector3(x, y, z))
    const parts = unitParts(lib, source, geometry, material)
    this.meshes = parts.map((part, i) => instanced(lib, parent, `arc-angel-time-orbs-${i}`, part, this.count))
    this.glows = parts.map(part => ({ material: part.material, glow: part.material.emissiveIntensity }))
  }

  apply(o: { time: number; travel: number; spin: number; visible: boolean; size: number; brightness: number; quality: string }) {
    let used = 0
    this.homes.forEach((home, i) => {
      if (o.quality === 'low' && i % 2) return
      const seed = 2.3 + i * 1.91
      arcAngelFlight(this.object.position, home, seed, i + 4, o.time, o.travel)
      arcAngelSpin(this.object, this.axis, seed, i, o.time, o.spin)
      this.object.scale.setScalar(TIME_ORBS[i]![3] * o.size); this.object.updateMatrix()
      for (const mesh of this.meshes) mesh.setMatrixAt(used, this.object.matrix)
      used++
    })
    for (const mesh of this.meshes) { mesh.count = used; mesh.visible = o.visible; mesh.instanceMatrix.needsUpdate = true }
    for (const entry of this.glows) entry.material.emissiveIntensity = entry.glow * o.brightness
  }
}
