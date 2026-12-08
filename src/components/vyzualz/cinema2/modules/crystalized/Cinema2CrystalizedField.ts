import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

export const CRYSTALIZED_FIELD_PREFIX = 'crystal-field-'
export { CRYSTALIZED_FIELD_FLOOR } from './Cinema2CrystalizedGround'
import { crystalizedGroundHeight, CRYSTALIZED_BURIAL_DEPTH } from './Cinema2CrystalizedGround'
export const CRYSTALIZED_FIELD_MATERIAL_ROLES = ['left', 'violet', 'right', 'back'] as const
type CrystalizedFieldMaterialRole = typeof CRYSTALIZED_FIELD_MATERIAL_ROLES[number]
/** The camera's 6.2–8.4 unit dolly stays in the gap between the inner and outer banks. */
export const CRYSTALIZED_FIELD_BANKS = [
  { radius: 3.7, count: 8 }, { radius: 4.7, count: 12 },
  { radius: 12.5, count: 32 }, { radius: 18, count: 44 },
  { radius: 25, count: 56 }, { radius: 33, count: 68 },
] as const

export interface CrystalizedFieldPlacement { template: string; role: CrystalizedFieldMaterialRole; x: number; z: number; height: number; yaw: number }
export function crystalizedFieldLayout(): readonly CrystalizedFieldPlacement[] {
  const light = ['faceted-0', ...Array.from({ length: 5 }, (_, i) => `stylized-${i}`)]
  const detailed = ['mineral-0', ...Array.from({ length: 21 }, (_, i) => `colored-${i}`)]
  let detailIndex = 0
  return CRYSTALIZED_FIELD_BANKS.flatMap(({ radius, count }, bank) => Array.from({ length: count }, (_, i) => {
    const noise = (Math.sin((i + 1) * 127.1 + bank * 311.7) * 43758.5453) % 1
    const angle = (i + bank * .381 + .5) / count * Math.PI * 2
    const r = radius + noise * .22
    const template = bank < 3 ? detailed[detailIndex++ % detailed.length]! : light[(i + bank) % light.length]!
    return { template: CRYSTALIZED_FIELD_PREFIX + template, role: CRYSTALIZED_FIELD_MATERIAL_ROLES[(i + bank) % 4]!, x: Math.sin(angle) * r, z: -1.2 + Math.cos(angle) * r,
      height: bank < 2 ? 1.4 + Math.abs(noise) * 1.5 : 2.8 + Math.abs(noise) * 3.6, yaw: angle + noise * 2 }
  }))
}

/** Batches share the original monoliths' live materials: dark stone, fracture normals,
 * roughness and a single colored crack glow. Geometry and maps remain bridge-owned. */
export class Cinema2CrystalizedField {
  private readonly batches: { source: Three.Mesh; role: CrystalizedFieldMaterialRole; mesh: Three.InstancedMesh }[] = []
  private readonly materialSources = new Map<CrystalizedFieldMaterialRole, Three.Mesh>()
  private readonly mappedGeometry: Three.BufferGeometry[] = []
  private readonly layout = crystalizedFieldLayout()
  constructor(private readonly library: Cinema2ThreeLibrary) {}

  attach(root: Three.Object3D): void {
    const { THREE } = this.library
    const sources: Three.Mesh[] = []
    root.traverse(object => {
      if (!(object as Three.Mesh).isMesh) return
      const mesh = object as Three.Mesh
      if (mesh.name.startsWith(CRYSTALIZED_FIELD_PREFIX)) sources.push(mesh)
      else if (CRYSTALIZED_FIELD_MATERIAL_ROLES.includes(mesh.name as CrystalizedFieldMaterialRole)) this.materialSources.set(mesh.name as CrystalizedFieldMaterialRole, mesh)
    })
    for (const source of sources) {
      const geometry = source.geometry.hasAttribute('uv') ? source.geometry : this.withStoneUvs(source.geometry)
      const transform = new THREE.Object3D()
      source.geometry.computeBoundingBox()
      const bounds = source.geometry.boundingBox!
      const footprint = Math.hypot(Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x)), Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z)))
      for (const role of CRYSTALIZED_FIELD_MATERIAL_ROLES) {
        const placements = this.layout.filter(placement => placement.template === source.name && placement.role === role)
        if (!placements.length) continue
        const mesh = new THREE.InstancedMesh(geometry, this.materialSources.get(role)?.material ?? source.material, placements.length)
        mesh.name = `${source.name}.field.${role}`
        placements.forEach((placement, index) => {
          transform.position.set(placement.x, crystalizedGroundHeight(placement.x, placement.z) - CRYSTALIZED_BURIAL_DEPTH, placement.z)
          transform.rotation.set(0, placement.yaw, 0)
          const radius = Math.hypot(placement.x, placement.z + 1.2)
          // Uniform fitting preserves each supplied silhouette and protects the dolly corridor.
          const maxFootprint = radius < 6 ? 1 : radius < 15 ? 1.8 : 3.2
          transform.scale.setScalar(Math.min(placement.height, maxFootprint / Math.max(.001, footprint)))
          transform.position.y -= bounds.min.y * transform.scale.y
          transform.updateMatrix()
          mesh.setMatrixAt(index, transform.matrix)
        })
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
        source.parent!.add(mesh)
        source.visible = false
        this.batches.push({ source, role, mesh })
      }
    }
  }

  /** The untextured faceted source needs coordinates for the original stone maps.
   * Clone only that geometry so the cached source remains untouched. */
  private withStoneUvs(source: Three.BufferGeometry): Three.BufferGeometry {
    const geometry = source.clone()
    const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
    const uv = new Float32Array(position.count * 2)
    for (let i = 0; i < position.count; i++) {
      uv[i * 2] = .5 + (Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i)) ? position.getZ(i) : position.getX(i))
      uv[i * 2 + 1] = position.getY(i)
    }
    geometry.setAttribute('uv', new this.library.THREE.BufferAttribute(uv, 2))
    this.mappedGeometry.push(geometry)
    return geometry
  }

  beforeDraw(decorate: (material: Three.MeshStandardMaterial) => void): void {
    for (const { source, role, mesh } of this.batches) {
      source.visible = false
      // Resolve the live reference every draw: Physical upgrades, palette edits and
      // authored musical envelopes must reach the originals and field together.
      mesh.material = this.materialSources.get(role)?.material ?? source.material
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) decorate(material as Three.MeshStandardMaterial)
    }
  }
  get count(): number { return this.batches.reduce((sum, batch) => sum + batch.mesh.count, 0) }
  get gpuBytes(): number { return this.count * 16 * 4 }
  dispose(): void {
    for (const { mesh } of this.batches) { mesh.removeFromParent(); mesh.dispose() }
    this.batches.length = 0
    for (const geometry of this.mappedGeometry) geometry.dispose()
    this.mappedGeometry.length = 0
    this.materialSources.clear()
  }
}
