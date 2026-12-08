import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
export const CRYSTALIZED_FIELD_FLOOR = -1.2

/** Low bedrock relief, shared by the surface and every formation's foundation. */
export function crystalizedGroundHeight(x: number, z: number): number {
  return CRYSTALIZED_FIELD_FLOOR + Math.sin(x * .47 + Math.sin(z * .31)) * .045 + Math.cos(z * .63 - x * .19) * .025
}
export const CRYSTALIZED_BURIAL_DEPTH = .32

/** Owns geometry/material only. Rock maps are borrowed from the imported monoliths. */
export class Cinema2CrystalizedGround {
  readonly material: Three.MeshStandardMaterial
  private readonly terrain: Three.Mesh
  private readonly rocks: Three.InstancedMesh
  readonly gpuBytes: number

  constructor(library: Cinema2ThreeLibrary, root: Three.Object3D, stone?: Three.MeshStandardMaterial) {
    const { THREE: T } = library
    this.material = new T.MeshStandardMaterial({
      color: stone?.color ?? 0x373337, map: stone?.map ?? null, normalMap: stone?.normalMap ?? null,
      roughnessMap: stone?.roughnessMap ?? null, roughness: 1, metalness: 0,
      normalScale: stone?.normalScale ?? new T.Vector2(1, 1),
    })
    this.material.name = 'pressure-bedrock'
    const geometry = new T.PlaneGeometry(100, 100, 160, 160)
    geometry.rotateX(-Math.PI / 2)
    const pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i)
      pos.setY(i, crystalizedGroundHeight(x, z))
      // The original repeating stone maps cover a three-unit patch, consistently
      // across the entire cave floor rather than stretching across the whole plane.
      uv.setXY(i, x / 3, z / 3)
    }
    geometry.computeVertexNormals()
    this.terrain = new T.Mesh(geometry, this.material)
    this.terrain.name = 'pressure-mineral-terrain'; this.terrain.receiveShadow = true
    root.add(this.terrain)

    const rockGeometry = new T.IcosahedronGeometry(1, 1)
    const vertices = rockGeometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i)
      const wear = 1 + .16 * Math.sin(x * 9 + y * 6 + z * 8)
      vertices.setXYZ(i, x * wear, y * wear, z * wear)
    }
    rockGeometry.computeVertexNormals(); rockGeometry.computeBoundingBox()
    this.rocks = new T.InstancedMesh(rockGeometry, this.material, 280)
    this.rocks.name = 'pressure-cave-rocks'
    this.rocks.castShadow = true; this.rocks.receiveShadow = true
    const transform = new T.Object3D(), bounds = new T.Box3()
    for (let i = 0; i < this.rocks.count; i++) {
      const random = (seed: number) => { const v = Math.sin((i + 1) * seed) * 43758.5453; return v - Math.floor(v) }
      const angle = random(127.1) * Math.PI * 2, radius = i < 120 ? 1.8 + Math.sqrt(random(311.7)) * 10 : 12 + Math.sqrt(random(311.7)) * 25
      const x = Math.sin(angle) * radius, z = -1.2 + Math.cos(angle) * radius
      const size = .12 + random(74.7) ** 3 * .72
      transform.rotation.set(random(21.3) * .6, random(91.4) * Math.PI * 2, random(47.9) * .5)
      transform.scale.set(size * (1 + random(18.8)), size * (.5 + random(39.3) * .6), size)
      transform.position.set(0, 0, 0); transform.updateMatrix()
      bounds.copy(rockGeometry.boundingBox!).applyMatrix4(transform.matrix)
      // Bury a substantial fraction of each irregular boulder, including rotated ones.
      transform.position.set(x, crystalizedGroundHeight(x, z) - bounds.min.y - (bounds.max.y - bounds.min.y) * .42 - .08, z)
      transform.updateMatrix(); this.rocks.setMatrixAt(i, transform.matrix)
    }
    this.rocks.instanceMatrix.needsUpdate = true; this.rocks.computeBoundingSphere()
    root.add(this.rocks)
    this.gpuBytes = [geometry, rockGeometry].reduce((bytes, g) => bytes + Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0) + (g.index?.array.byteLength ?? 0), 0) + this.rocks.instanceMatrix.array.byteLength
  }

  dispose(): void {
    this.terrain.removeFromParent(); this.terrain.geometry.dispose()
    this.rocks.removeFromParent(); this.rocks.geometry.dispose(); this.rocks.dispose()
    this.material.dispose()
  }
}
