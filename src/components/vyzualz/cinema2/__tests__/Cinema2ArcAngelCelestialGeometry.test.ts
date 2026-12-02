import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { ArcAngelCelestialGeometry } from '../modules/arcAngel/ArcAngelCelestialGeometry'
import { ARC_ANGEL_PALETTE, ARC_ANGEL_PATTERNS, arcAngelPatternWeights } from '../modules/arcAngel/ArcAngelDomain'
import type { ArcAngelPerformance } from '../modules/arcAngel/ArcAngelPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const library = { THREE } as Cinema2ThreeLibrary
function frame(controls: Record<string, number> = {}, phase = 3.2, response: Record<string, number> = {}) {
  return { phase, safety: 1, weights: arcAngelPatternWeights('awakening', 'awakening', 1), response,
    n: (key: string, fallback: number) => controls[key] ?? fallback, color: (key: keyof typeof ARC_ANGEL_PALETTE) => ARC_ANGEL_PALETTE[key],
  } as unknown as ArcAngelPerformance
}
const make = () => { const parent = new THREE.Group(); const celestial = new ArcAngelCelestialGeometry(library, parent); return { parent, celestial } }
const satellites = (parent: THREE.Object3D) => parent.getObjectByName('arc-angel-celestial-geometry')!.children.filter(object => /celestial-(tetrahedron|diamond|orb)-/.test(object.name))

describe('ARC ANGEL reference celestial geometry', () => {
  it('builds seven genuine 3D satellites with open cages and twenty-face orbs', () => {
    const { parent, celestial } = make(); celestial.apply(frame(), .75)
    expect(celestial.inspect()).toMatchObject({ celestialSatellites: 7, celestialTetrahedra: 2, celestialDiamondCages: 2, celestialOrbs: 3, ringCount: 3 })
    const objects = satellites(parent); expect(objects).toHaveLength(7)
    for (const object of objects) {
      expect(object.visible).toBe(true)
      if (object.name.includes('orb')) {
        const mesh = object.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
        expect(mesh.geometry.getAttribute('position').count / 3).toBe(20)
        expect(mesh.material.flatShading).toBe(true)
      } else {
        const bars = object.getObjectByName('arc-angel-open-cage-bars') as THREE.InstancedMesh
        expect(bars.count).toBe(object.name.includes('diamond') ? 12 : 6)
        expect(object.children.every(mesh => (mesh as THREE.InstancedMesh).isInstancedMesh)).toBe(true)
        bars.geometry.computeBoundingBox(); expect(bars.geometry.boundingBox!.getSize(new THREE.Vector3()).z).toBeGreaterThan(0)
      }
    }
    expect(parent.getObjectByName('arc-angel-celestial-diagram')!.position.z).toBeLessThan(-2)
    expect(celestial.inspect()).toMatchObject({ celestialDiagramSegments: 20, celestialDiagramNodes: 22 })
    celestial.dispose()
  })

  it('respects visibility, node, accent and motion permissions without rebuilding geometry', () => {
    const { parent, celestial } = make(), geometry = new Set<THREE.BufferGeometry>()
    parent.traverse(object => { if ((object as THREE.Mesh).isMesh) geometry.add((object as THREE.Mesh).geometry) })
    celestial.apply(frame({ movement: 0 }, 1), .75)
    const transforms = satellites(parent).map(object => [...object.position.toArray(), ...object.rotation.toArray()])
    celestial.apply(frame({ movement: 0 }, 30), .75)
    expect(satellites(parent).map(object => [...object.position.toArray(), ...object.rotation.toArray()])).toEqual(transforms)
    celestial.apply(frame({ 'fragment-formation': 0, 'environment-density': 0 }), .75)
    expect(satellites(parent).every(object => !object.visible)).toBe(true)
    expect(parent.getObjectByName('arc-angel-celestial-diagram')!.visible).toBe(false)
    celestial.apply(frame({ 'crown-reactor': 0, 'platform-lighting': 0 }), .75)
    expect(parent.getObjectByName('arc-angel-celestial-intersection-nodes')!.visible).toBe(false)
    const arc = parent.getObjectByName('arc-angel-celestial-luminous-arc') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    celestial.apply(frame({ 'flash-accents': 0 }, 4, { drop: 0 }), .75); const quiet = arc.material.color.clone()
    celestial.apply(frame({ 'flash-accents': 0 }, 4, { drop: 1, kick: 1 }), .75); expect(arc.material.color).toEqual(quiet)
    for (const { value } of ARC_ANGEL_PATTERNS) {
      const p = frame({}, 45, { drop: 1 }); Object.assign(p, { weights: arcAngelPatternWeights(value, value, 1) }); celestial.apply(p, .75)
      satellites(parent).forEach(object => expect([...object.position.toArray(), ...object.rotation.toArray().slice(0, 3)].every(Number.isFinite)).toBe(true))
    }
    const after = new Set<THREE.BufferGeometry>(); parent.traverse(object => { if ((object as THREE.Mesh).isMesh) after.add((object as THREE.Mesh).geometry) })
    expect(after).toEqual(geometry)
    celestial.dispose()
  })

  it('releases every owned geometry, material and instance buffer exactly once', () => {
    const { parent, celestial } = make(), resources = new Set<{ dispose(): void }>()
    parent.traverse(object => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      resources.add(mesh.geometry)
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) resources.add(material)
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) resources.add(mesh as THREE.InstancedMesh)
    })
    const spies = [...resources].map(resource => vi.spyOn(resource, 'dispose'))
    celestial.dispose(); celestial.dispose(); celestial.apply(frame(), .75)
    spies.forEach(spy => expect(spy).toHaveBeenCalledOnce()); expect(parent.children).toHaveLength(0)
  })
})
