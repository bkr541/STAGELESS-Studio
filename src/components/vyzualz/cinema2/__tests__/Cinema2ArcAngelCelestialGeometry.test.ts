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

  it('fills the frame around the figure from the front, both orbit extremes and high and low', () => {
    const { parent, celestial } = make(); celestial.apply(frame(), .75)
    const root = parent.getObjectByName('arc-angel-celestial-geometry')!; root.updateMatrixWorld(true)
    const points = satellites(parent).map(object => object.getWorldPosition(new THREE.Vector3())), matrix = new THREE.Matrix4()
    root.getObjectByName('arc-angel-celestial-field')!.children.forEach(child => {
      const mesh = child as THREE.InstancedMesh
      for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, matrix); points.push(new THREE.Vector3().setFromMatrixPosition(matrix)) }
    })
    const camera = new THREE.PerspectiveCamera(49, 16 / 9, .12, 65), target = new THREE.Vector3(-.35, .35, 0)
    for (const azimuth of [-58, -30, 0, 30, 58]) for (const height of [-2.6, -.6, 1.4]) {
      const angle = azimuth * Math.PI / 180
      camera.position.set(target.x + Math.sin(angle) * 11.4, height, Math.cos(angle) * 11.4); camera.lookAt(target); camera.updateMatrixWorld(true)
      const cells = new Set<string>()
      for (const point of points) {
        const ndc = point.clone().project(camera)
        if (ndc.z < 1 && Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1) cells.add(`${Math.floor((ndc.x + 1) * 2)},${Math.floor((ndc.y + 1) * 1.5)}`)
      }
      // A 4 x 3 screen grid; the two middle cells belong to the figure.
      for (let column = 0; column < 4; column++) for (let row = 0; row < 3; row++) {
        if (row === 1 && (column === 1 || column === 2)) continue
        expect(cells.has(`${column},${row}`), `azimuth ${azimuth}, height ${height}: cell ${column},${row} is empty`).toBe(true)
      }
    }
    const drawn = () => root.getObjectByName('arc-angel-celestial-field')!.children.reduce((sum, child) => sum + (child as THREE.InstancedMesh).count, 0)
    const high = drawn(); celestial.apply(frame(), .75, 'low'); expect(drawn()).toBeLessThan(high * .6)
    celestial.apply(frame({ 'fragment-formation': 0 }), .75); expect(root.getObjectByName('arc-angel-celestial-field')!.children.every(mesh => !mesh.visible)).toBe(true)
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
