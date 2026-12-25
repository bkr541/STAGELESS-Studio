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
/** Stand-ins for the supplied orbs: a glass shell with two crystal shards, and a textured ball. */
function orbModels() {
  const chi = new THREE.Group(), glow = (opacity: number) => new THREE.MeshStandardMaterial({ transparent: true, opacity, emissive: 0x0059ff, emissiveIntensity: 10 })
  const shard = glow(.29), core = new THREE.IcosahedronGeometry(.4, 0)
  chi.add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), glow(.22)), new THREE.Mesh(core, shard), new THREE.Mesh(core, shard))
  const time = new THREE.Group(); time.add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ map: new THREE.Texture(), emissive: 0xffffff })))
  return { chi, time }
}
const make = (models = orbModels()) => { const parent = new THREE.Group(); const celestial = new ArcAngelCelestialGeometry(library, parent, models); return { parent, celestial } }
const satellites = (parent: THREE.Object3D) => parent.getObjectByName('arc-angel-celestial-geometry')!.children.filter(object => /celestial-(tetrahedron|diamond|orb)-/.test(object.name))

/** World positions of every floating artifact, read from the orb each one holds. */
function objectPositions(parent: THREE.Object3D) {
  parent.updateMatrixWorld(true)
  const cores = parent.getObjectByName('arc-angel-chi-orbs-0') as THREE.InstancedMesh, matrix = new THREE.Matrix4()
  return Array.from({ length: cores.count }, (_, i) => { cores.getMatrixAt(i, matrix); return new THREE.Vector3().setFromMatrixPosition(matrix) })
}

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

  it('fills the frame around the figure as the objects travel, from the front, both orbit extremes and high and low', () => {
    const { parent, celestial } = make(), camera = new THREE.PerspectiveCamera(49, 16 / 9, .12, 65), target = new THREE.Vector3(-.35, .35, 0)
    // Travelling objects leave a corner bare now and then: never more than two cells of a view, and rarely.
    let empty = 0, checks = 0, worst = 0
    for (const time of [3.2, 21, 47, 80, 133]) {
      celestial.apply(frame({}, time), .75)
      const points = objectPositions(parent)
      for (const azimuth of [-58, -30, 0, 30, 58]) for (const height of [-2.6, -.6, 1.4]) {
        const angle = azimuth * Math.PI / 180
        camera.position.set(target.x + Math.sin(angle) * 11.4, height, Math.cos(angle) * 11.4); camera.lookAt(target); camera.updateMatrixWorld(true)
        const cells = new Set<string>()
        let bare = 0
        for (const point of points) {
          const ndc = point.clone().project(camera)
          if (ndc.z < 1 && Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1) cells.add(`${Math.floor((ndc.x + 1) * 2)},${Math.floor((ndc.y + 1) * 1.5)}`)
        }
        // A 4 x 3 screen grid; the two middle cells belong to the figure.
        for (let column = 0; column < 4; column++) for (let row = 0; row < 3; row++) {
          if (row === 1 && (column === 1 || column === 2)) continue
          checks++; if (!cells.has(`${column},${row}`)) bare++
        }
        empty += bare; worst = Math.max(worst, bare)
      }
    }
    expect(worst).toBeLessThanOrEqual(2); expect(empty / checks).toBeLessThan(.05)
    const drawn = () => parent.getObjectByName('arc-angel-celestial-field')!.children.reduce((sum, child) => sum + (child as THREE.InstancedMesh).count, 0)
    const high = drawn(); celestial.apply(frame(), .75, 'low'); expect(drawn()).toBeLessThan(high * .6)
    celestial.apply(frame({ 'fragment-formation': 0 }), .75); expect(parent.getObjectByName('arc-angel-celestial-field')!.children.every(mesh => !mesh.visible)).toBe(true)
    celestial.dispose()
  })

  it('flies every object around the scene while it spins, and never through the wings or body', () => {
    const { parent, celestial } = make(), travelled: number[] = [], turned: number[] = []
    let before: THREE.Vector3[] = [], attitude = new THREE.Quaternion()
    for (let time = 0; time <= 120; time += .5) {
      celestial.apply(frame({}, time), .75)
      const points = objectPositions(parent), hero = satellites(parent)[0]!
      for (const point of points) if ((point.x / 9.5) ** 2 + ((point.y - 2.2) / 5) ** 2 < .98 || Math.abs(point.x) < 2) expect(point.z).toBeLessThanOrEqual(-6)
      points.forEach((point, i) => { if (before[i]) { const step = point.distanceTo(before[i]!); expect(step).toBeLessThan(3); travelled[i] = (travelled[i] ?? 0) + step } })
      if (time) turned.push(attitude.angleTo(hero.quaternion))
      before = points; attitude = hero.quaternion.clone()
    }
    expect(Math.min(...travelled)).toBeGreaterThan(20)
    expect(Math.min(...turned)).toBeGreaterThan(.2)
    celestial.dispose()
  })

  it('holds the supplied Orb of Chi inside every artifact, its shards turning, and flies Time Orbs of their own', () => {
    const models = orbModels(), { parent, celestial } = make(models); celestial.apply(frame({}, 4), .75)
    const points = objectPositions(parent), shell = parent.getObjectByName('arc-angel-chi-orbs-0') as THREE.InstancedMesh, shards = parent.getObjectByName('arc-angel-chi-orbs-1') as THREE.InstancedMesh
    expect(points).toHaveLength(7 + celestial.inspect().celestialFieldObjects)
    // Meshes sharing a material are drawn together.
    expect(shards.geometry.getAttribute('position').count).toBe(2 * new THREE.IcosahedronGeometry(.4, 0).getAttribute('position').count)
    for (const object of satellites(parent)) expect(points.some(point => point.distanceTo(object.position) < 1e-4)).toBe(true)
    const material = shell.material as THREE.MeshStandardMaterial
    expect(material.emissiveIntensity).toBeLessThan(2); expect(material.depthWrite).toBe(false)
    const attitude = () => { const matrix = new THREE.Matrix4(); shards.getMatrixAt(0, matrix); return new THREE.Quaternion().setFromRotationMatrix(matrix.extractRotation(matrix)) }
    const before = attitude(); celestial.apply(frame({}, 5), .75); expect(before.angleTo(attitude())).toBeGreaterThan(.2)
    const time = parent.getObjectByName('arc-angel-time-orbs-0') as THREE.InstancedMesh
    expect(celestial.inspect().celestialTimeOrbs).toBe(12); expect(time.count).toBe(12)
    const first = () => { const matrix = new THREE.Matrix4(); time.getMatrixAt(0, matrix); return matrix.elements.slice() }
    const start = first(); celestial.apply(frame({}, 12), .75); expect(first()).not.toEqual(start)
    celestial.apply(frame({}, 12), .75, 'low'); expect(time.count).toBe(6)
    celestial.apply(frame({ 'fragment-formation': 0 }), .75); expect(shell.visible || time.visible).toBe(false)
    // The cached models and textures are never touched.
    const source = models.time.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
    const spies = [vi.spyOn(source.geometry, 'dispose'), vi.spyOn(source.material, 'dispose'), vi.spyOn(source.material.map!, 'dispose')]
    celestial.dispose(); spies.forEach(spy => expect(spy).not.toHaveBeenCalled())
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
