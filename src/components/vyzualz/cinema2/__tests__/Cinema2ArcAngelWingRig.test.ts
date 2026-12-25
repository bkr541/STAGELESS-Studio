import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { ARC_ANGEL_PALETTE, arcAngelPatternWeights } from '../modules/arcAngel/ArcAngelDomain'
import type { ArcAngelPerformance } from '../modules/arcAngel/ArcAngelPerformance'
import { ArcAngelSculpture } from '../modules/arcAngel/ArcAngelSculpture'
import { ArcAngelWingRig } from '../modules/arcAngel/ArcAngelWingRig'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const library = { THREE } as Cinema2ThreeLibrary
/** A stand-in for the supplied pair: one mesh holding a strip on each side of the centre, with a painted material. */
function wingSource() {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  for (const side of [-1, 1]) {
    const first = positions.length / 3
    for (let i = 0; i <= 8; i++) for (const y of [1, 1.4]) { positions.push(side * (.02 + i * .25), y, -.2); uvs.push(i / 8, y) }
    for (let i = 0; i < 8; i++) { const a = first + i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeVertexNormals()
  const map = new THREE.Texture(), mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map }))
  const scene = new THREE.Group(); scene.add(mesh); return { scene, geometry, map }
}
function performance(controls: Record<string, number> = {}) {
  return { phase: 3.2, safety: 1, weights: arcAngelPatternWeights('awakening', 'awakening', 1), response: {}, choreographyActive: false,
    n: (key: string, fallback: number) => controls[key] ?? fallback, on: () => true, color: (key: keyof typeof ARC_ANGEL_PALETTE) => ARC_ANGEL_PALETTE[key] } as unknown as ArcAngelPerformance
}

describe('ARC ANGEL supplied wings', () => {
  it('replaces the built blades with a mirrored skinned pair that follows the wing choreography', () => {
    const root = new THREE.Group(), source = wingSource(), sculpture = new ArcAngelSculpture(library, root, undefined, source.scene)
    const apply = (controls: Record<string, number> = {}) => { sculpture.apply(performance(controls), 'high', .8); root.updateMatrixWorld(true) }
    apply()
    expect(sculpture.inspect()).toMatchObject({ wingTopology: 'supplied-feather-skinned', wingTriangles: 32, wingRigs: 2, wingJoints: 6, featherCount: 0 })
    for (const side of [-1, 1]) {
      const meshes: string[] = []
      root.getObjectByName(`wing-root-${side}`)!.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o.name) })
      expect(meshes).toEqual([])
      expect((root.getObjectByName(`arc-angel-feathered-wing-${side}`) as THREE.SkinnedMesh).isSkinnedMesh).toBe(true)
    }
    const bone = (side: number) => root.getObjectByName(`arc-angel-wing-bone-${side}-0`)!.rotation
    const tip = (side: number) => {
      const mesh = root.getObjectByName(`arc-angel-feathered-wing-${side}`) as THREE.SkinnedMesh
      return mesh.localToWorld(mesh.getVertexPosition(mesh.geometry.getAttribute('position').count - 1, new THREE.Vector3()))
    }
    apply({ 'wing-spread': 1, movement: 0 }); const open = [tip(-1), tip(1)]
    apply({ 'wing-spread': 0, movement: 0 }); const folded = [tip(-1), tip(1)]
    // Folding sweeps both tips back, never one forward.
    folded.forEach((point, i) => expect(point.z).toBeLessThan(open[i]!.z))
    apply({ movement: 0 }); expect(bone(1).z).toBeCloseTo(-bone(-1).z, 5); expect(bone(1).y).toBeCloseTo(-bone(-1).y, 5)
    sculpture.dispose()
  })

  it('stays behind an arm that reaches back and leaves the cached texture alone', () => {
    const parent = new THREE.Group(), source = wingSource(), rig = new ArcAngelWingRig(library, source.scene, parent, [.78, -.36, -.24])
    const start = new THREE.Object3D(), end = new THREE.Object3D(); start.position.set(.5, .7, 0); parent.add(start, end)
    const wings = [-1, 1].map(side => ({ side, joints: [new THREE.Group(), new THREE.Group(), new THREE.Group()] }))
    const depth = (z: number) => { end.position.set(1.5, .3, z); rig.update(wings, () => 0, [{ start, end, radius: .2 }]); return rig.root.position.z }
    expect(depth(.4)).toBe(-.55)
    expect(depth(-1)).toBeLessThan(-1.28)
    const texture = vi.spyOn(source.map, 'dispose'), geometry = vi.spyOn(source.geometry, 'dispose'), material = vi.spyOn(rig.material, 'dispose')
    rig.dispose(); rig.dispose()
    expect(material).toHaveBeenCalledOnce(); expect(texture).not.toHaveBeenCalled(); expect(geometry).not.toHaveBeenCalled()
    expect(parent.getObjectByName('arc-angel-supplied-wings')).toBeUndefined()
  })
})
