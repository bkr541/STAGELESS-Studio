import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { Cinema2CrystalizedField, crystalizedFieldLayout, CRYSTALIZED_FIELD_FLOOR, CRYSTALIZED_FIELD_MATERIAL_ROLES } from '../modules/crystalized/Cinema2CrystalizedField'
import { CINEMA2_CRYSTALIZED_FIELD_ASSET_IDS, cinema2ThreeAssetRegistry } from '../modules/three/Cinema2ThreeAssetManifest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { Cinema2CrystalizedGround, crystalizedGroundHeight, CRYSTALIZED_BURIAL_DEPTH } from '../modules/crystalized/Cinema2CrystalizedGround'
import { Cinema2CrystalizedSceneController } from '../modules/crystalized/Cinema2CrystalizedSceneController'

describe('Crystallized surrounding field', () => {
  it('retains all 28 meshes, triangle counts, source provenance and floor anchoring in both tiers', () => {
    for (const tier of ['high', 'low'] as const) {
      const names = new Set<string>()
      let triangles = 0
      for (const id of CINEMA2_CRYSTALIZED_FIELD_ASSET_IDS) {
        const path = `public${cinema2ThreeAssetRegistry.resolveUrl(id, tier)}`
        const bytes = readFileSync(path)
        const data = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString())
        expect(data.asset.extras.sources).toHaveLength(4)
        for (const source of data.asset.extras.sources) expect(source.sha256).toMatch(/^[a-f0-9]{64}$/)
        for (const mesh of data.meshes) {
          names.add(mesh.name)
          for (const primitive of mesh.primitives) {
            triangles += data.accessors[primitive.indices].count / 3
            const position = data.accessors[primitive.attributes.POSITION]
            expect(position.min[1]).toBeCloseTo(0, 4)
            expect(position.max[1]).toBeCloseTo(1, 4)
          }
        }
      }
      expect(names.size).toBe(28)
      expect(triangles).toBe(434205)
    }
  })

  it('surrounds all azimuths past the walls and camera, with a protected dolly corridor and grounded shared instances', () => {
    const root = new THREE.Group()
    const layout = crystalizedFieldLayout()
    expect(layout).toHaveLength(220)
    for (const name of new Set(layout.map(p => p.template))) {
      const geometry = new THREE.BoxGeometry(.8, 1, .8).translate(0, .5, 0)
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial())
      mesh.name = name; root.add(mesh)
    }
    const sources = [...root.children] as THREE.Mesh[]
    const field = new Cinema2CrystalizedField({ THREE } as Cinema2ThreeLibrary)
    field.attach(root)
    const originals = new THREE.Group()
    const references = CRYSTALIZED_FIELD_MATERIAL_ROLES.map((role, index) => {
      const material = new THREE.MeshStandardMaterial({ color: 0x171b20, emissive: [0x19bfff, 0x9e47ff, 0xff33d9, 0xff9926][index], emissiveIntensity: 3.2, roughness: .6 })
      material.map = new THREE.Texture(); material.normalMap = new THREE.Texture(); material.emissiveMap = new THREE.Texture()
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material)
      mesh.name = role; originals.add(mesh)
      return mesh
    })
    // Asset attach order must not affect the final material assignment.
    field.attach(originals)
    field.beforeDraw(vi.fn())
    expect(field.count).toBe(220)
    const sectors = new Set(layout.filter(p => Math.hypot(p.x, p.z + 1.2) > 30).map(p => Math.floor((Math.atan2(p.x, p.z + 1.2) + Math.PI) / (Math.PI / 6))))
    expect(sectors.size).toBe(12)
    const matrix = new THREE.Matrix4(), center = new THREE.Vector3()
    const batches = root.children.filter(child => (child as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[]
    for (const batch of batches) {
      expect(sources.some(source => source.geometry === batch.geometry)).toBe(true)
      const role = batch.name.split('.').at(-1)
      const reference = references.find(mesh => mesh.name === role)!
      // Sharing the actual live material preserves the original dark base, normal,
      // roughness and crack maps, palette changes and choreography envelopes.
      expect(batch.material).toBe(reference.material)
      for (let i = 0; i < batch.count; i++) {
        batch.getMatrixAt(i, matrix)
        const bounds = batch.geometry.boundingBox!.clone().applyMatrix4(matrix)
        center.setFromMatrixPosition(matrix)
        expect(bounds.min.y).toBeCloseTo(crystalizedGroundHeight(center.x, center.z) - CRYSTALIZED_BURIAL_DEPTH, 5)
        expect(bounds.min.y).toBeLessThan(CRYSTALIZED_FIELD_FLOOR - .2)
        center.setFromMatrixPosition(matrix)
        const radius = Math.hypot(center.x, center.z + 1.2)
        expect(radius < 6 || radius > 10).toBe(true)
      }
    }
    const upgraded = new THREE.MeshPhysicalMaterial()
    references[0]!.material = upgraded
    field.beforeDraw(vi.fn())
    for (const batch of batches.filter(mesh => mesh.name.endsWith('.left'))) expect(batch.material).toBe(upgraded)
    for (const role of CRYSTALIZED_FIELD_MATERIAL_ROLES) expect(batches.filter(mesh => mesh.name.endsWith(`.${role}`)).reduce((sum, mesh) => sum + mesh.count, 0)).toBe(55)
    const dispose = vi.spyOn(sources[0]!.geometry, 'dispose')
    field.dispose()
    expect(root.children).toHaveLength(sources.length)
    expect(dispose).not.toHaveBeenCalled()
  })

  it('maps the previously untextured faceted crystal without changing or disposing cached geometry', () => {
    const root = new THREE.Group()
    const geometry = new THREE.BoxGeometry(.5, 1, .5).translate(0, .5, 0)
    geometry.deleteAttribute('uv')
    const source = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial())
    source.name = 'crystal-field-faceted-0'; root.add(source)
    const field = new Cinema2CrystalizedField({ THREE } as Cinema2ThreeLibrary)
    field.attach(root)
    const batch = root.children.find(child => (child as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh
    expect(batch.geometry.hasAttribute('uv')).toBe(true)
    expect(geometry.hasAttribute('uv')).toBe(false)
    expect(batch.geometry.getAttribute('position').array).toEqual(geometry.getAttribute('position').array)
    const mappedDispose = vi.spyOn(batch.geometry, 'dispose'), cachedDispose = vi.spyOn(geometry, 'dispose')
    field.dispose()
    expect(mappedDispose).toHaveBeenCalledOnce()
    expect(cachedDispose).not.toHaveBeenCalled()
  })

  it('shares named original materials without treating field batches as original monolith pivots', () => {
    const root = new THREE.Group()
    const material = new THREE.MeshStandardMaterial(); material.name = 'left'
    const original = new THREE.Mesh(new THREE.BoxGeometry(), material); original.name = 'left'
    const added = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); added.name = 'crystal-field-faceted-0'
    root.add(original, added)
    const controller = new Cinema2CrystalizedSceneController({ THREE } as Cinema2ThreeLibrary)
    controller.attach(root)
    const batch = root.getObjectByName('crystal-field-faceted-0.field.left')!
    expect(batch.parent).toBe(root)
    expect(original.parent!.name).toBe('crystalized.left.pivot')
    controller.dispose()
  })
})


describe('Crystalized cave floor', () => {
  it('uses the supplied stone maps over continuous bedrock and buries every cave rock without owning the borrowed textures', () => {
    const root = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0x373337 })
    stone.map = new THREE.Texture(); stone.normalMap = new THREE.Texture(); stone.roughnessMap = new THREE.Texture()
    stone.emissiveMap = new THREE.Texture()
    const textureDispose = vi.spyOn(stone.map, 'dispose')
    const ground = new Cinema2CrystalizedGround({ THREE } as Cinema2ThreeLibrary, root, stone)
    expect(ground.material.map).toBe(stone.map)
    expect(ground.material.normalMap).toBe(stone.normalMap)
    expect(ground.material.roughnessMap).toBe(stone.roughnessMap)
    expect(ground.material.emissiveMap).toBeNull()
    const terrain = root.getObjectByName('pressure-mineral-terrain') as THREE.Mesh
    const positions = terrain.geometry.getAttribute('position'), uv = terrain.geometry.getAttribute('uv')
    for (let i = 0; i < positions.count; i++) {
      expect(positions.getY(i)).toBeCloseTo(crystalizedGroundHeight(positions.getX(i), positions.getZ(i)), 6)
      expect(uv.getX(i)).toBeCloseTo(positions.getX(i) / 3, 5)
    }
    const rocks = root.getObjectByName('pressure-cave-rocks') as THREE.InstancedMesh
    const matrix = new THREE.Matrix4(), center = new THREE.Vector3()
    expect(rocks.count).toBe(280)
    for (let i = 0; i < rocks.count; i++) {
      rocks.getMatrixAt(i, matrix); center.setFromMatrixPosition(matrix)
      const bounds = rocks.geometry.boundingBox!.clone().applyMatrix4(matrix)
      expect(bounds.min.y).toBeLessThan(crystalizedGroundHeight(center.x, center.z) - .08)
      expect(bounds.max.y).toBeGreaterThan(crystalizedGroundHeight(center.x, center.z))
    }
    expect(ground.gpuBytes).toBeLessThan(2 * 1024 * 1024)
    ground.dispose()
    expect(root.children).toHaveLength(0)
    expect(textureDispose).not.toHaveBeenCalled()
  })
})
