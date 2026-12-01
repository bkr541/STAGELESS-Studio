import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { ArcAngelScene } from '../modules/arcAngel/ArcAngelScene'
import { ArcAngelSculpture } from '../modules/arcAngel/ArcAngelSculpture'
import { ARC_ANGEL_PALETTE, ARC_ANGEL_PATTERNS, arcAngelPatternWeights, type ArcAngelPattern } from '../modules/arcAngel/ArcAngelDomain'
import type { ArcAngelPerformance } from '../modules/arcAngel/ArcAngelPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const library = { THREE } as Cinema2ThreeLibrary
function performance(pattern: ArcAngelPattern = 'awakening', controls: Record<string, number> = {}, response: Record<string, number> = {}, phase = 3.2, safety = 1) {
  return { phase, safety, weights: arcAngelPatternWeights(pattern, pattern, 1), response, n: (key: string, fallback: number) => controls[key] ?? fallback, on: (key: string) => controls[key] !== 0, color: (key: keyof typeof ARC_ANGEL_PALETTE) => ARC_ANGEL_PALETTE[key] } as unknown as ArcAngelPerformance
}
function make() { const root = new THREE.Group(); const sculpture = new ArcAngelSculpture(library, root); return { root, sculpture } }
function joints(root: THREE.Object3D) {
  root.updateMatrixWorld(true)
  const result: number[] = []
  root.traverse(o => { if (/^(shoulder-|elbow-|wrist-|wing-.*joint-|neck-pivot)/.test(o.name)) result.push(...(o.rotation.toArray().slice(0, 3) as number[]).map(v => v === 0 ? 0 : v)) })
  return result
}
function wrists(sculpture: ArcAngelSculpture) { sculpture.root.updateMatrixWorld(true); return sculpture.wrists.flatMap(w => w.getWorldPosition(new THREE.Vector3()).toArray()) }

describe('ARC ANGEL original procedural sculpture', () => {
  it('builds connected limbs and six wing joints with bounded, original geometry', () => {
    const { root, sculpture } = make(); sculpture.apply(performance(), 'high', .8)
    expect(root.getObjectByName('neck-pivot')?.children).toHaveLength(2)
    expect(root.getObjectByName('floating-halo')).toBeTruthy()
    expect(sculpture.inspect()).toMatchObject({ provenance: 'original-procedural', armRigs: 2, wingRigs: 2, wingJoints: 6, featherCount: 36, clipGroups: 0 })
    let triangles = 0
    root.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      expect(mesh.type).not.toBe('SkinnedMesh')
      expect(Array.from(mesh.geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true)
      triangles += (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3 * ((mesh as THREE.InstancedMesh).count ?? 1)
    })
    expect(triangles).toBeLessThan(200000)
    for (const wrist of sculpture.wrists) { expect(wrist.parent?.name).toMatch(/^elbow-/); expect(wrist.position.x).toBe(.87) }
    const bounds = new THREE.Box3().setFromObject(root)
    expect(bounds.min.y).toBeGreaterThan(-4.1); expect(bounds.max.y).toBeGreaterThan(2.7)
    sculpture.dispose()
  })
  it('presents both open palms to the low reference camera', () => {
    const { sculpture } = make(); sculpture.apply(performance(), 'high', .8)
    sculpture.root.updateMatrixWorld(true)
    for (const wrist of sculpture.wrists) {
      const normal = new THREE.Vector3(0, 0, 1).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(wrist.matrixWorld))
      const view = new THREE.Vector3(-2.8, -1.7, 10.3).sub(wrist.getWorldPosition(new THREE.Vector3())).normalize()
      expect(normal.dot(view)).toBeGreaterThan(.4)
    }
    sculpture.dispose()
  })
  it('gives every pattern distinct joint targets and advances actual wrists and feather matrices', () => {
    const { root, sculpture } = make()
    const poses = ARC_ANGEL_PATTERNS.map(({ value }) => { sculpture.apply(performance(value), 'high', .8); return JSON.stringify(joints(root)) })
    expect(new Set(poses).size).toBe(12)
    sculpture.apply(performance('judgment'), 'high', .8); const before = wrists(sculpture)
    const feather = root.getObjectByName('wing-1-feathers-2') as THREE.InstancedMesh
    const matrix = feather.instanceMatrix.array.slice()
    sculpture.apply(performance('judgment', {}, {}, 4.1), 'high', .8)
    expect(wrists(sculpture)).not.toEqual(before); expect(feather.instanceMatrix.array).not.toEqual(matrix)
    sculpture.dispose()
  })
  it('articulates arms and wings from shared musical channels and honors zero motion and lockoff', () => {
    const { root, sculpture } = make()
    sculpture.apply(performance(), 'high', .8); const quiet = joints(root)
    sculpture.apply(performance('awakening', {}, { kick: 1, snare: 1, bass: 1, high: 1, drop: 1 }), 'high', .8)
    expect(joints(root)).not.toEqual(quiet)
    const wing = root.getObjectByName('wing-1-joint-1')!
    const musicWing = wing.rotation.toArray().map(v => v === 0 ? 0 : v)
    sculpture.apply(performance(), 'high', .8); expect(wing.rotation.toArray().map(v => v === 0 ? 0 : v)).not.toEqual(musicWing)
    for (const [controls, safety] of [[{ movement: 0 }, 1], [{ articulation: 0 }, 1], [{}, 0]] as const) {
      sculpture.apply(performance('awakening', controls, {}, 0, safety), 'high', .8); const still = joints(root)
      sculpture.apply(performance('judgment', controls, { kick: 1, snare: 1, bass: 1, drop: 1 }, 99, safety), 'high', .8)
      expect(joints(root)).toEqual(still)
    }
    sculpture.apply(performance('awakening', { 'wing-motion': 0 }), 'high', .8); const stopped = wing.rotation.toArray().map(v => v === 0 ? 0 : v)
    sculpture.apply(performance('judgment', { 'wing-motion': 0 }, { drop: 1 }, 42), 'high', .8); expect(wing.rotation.toArray().map(v => v === 0 ? 0 : v)).toEqual(stopped)
    sculpture.dispose()
  })
  it('reduces feather detail, respects visibility and disposes owned resources once', () => {
    const { root, sculpture } = make(); sculpture.apply(performance('awakening', { 'model-visible': 0 }), 'low', .8)
    expect(sculpture.root.visible).toBe(false); expect(sculpture.inspect().featherCount).toBe(24)
    let geometry: THREE.BufferGeometry | undefined
    root.traverse(o => { if ((o as THREE.Mesh).isMesh) geometry ??= (o as THREE.Mesh).geometry })
    const dispose = vi.spyOn(geometry!, 'dispose')
    sculpture.dispose(); sculpture.dispose(); expect(dispose).toHaveBeenCalledTimes(1); expect(root.children).toHaveLength(0)
  })
  it('releases every instanced scene buffer on preset exit', () => {
    const root = new THREE.Group(), scene = new ArcAngelScene(library, root)
    expect(scene.inspect()).toMatchObject({ armRigs: 2, ringCount: 3, architecture: false, openBackground: true })
    expect(root.getObjectByName('arc-angel-celestial-sanctum')).toBeUndefined()
    const disposals: ReturnType<typeof vi.spyOn>[] = []
    root.traverse(o => { if ((o as THREE.InstancedMesh).isInstancedMesh) disposals.push(vi.spyOn(o as THREE.InstancedMesh, 'dispose')) })
    expect(disposals.length).toBeGreaterThanOrEqual(15)
    scene.dispose(); scene.dispose()
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1)
    expect(root.children).toHaveLength(0)
  })

})
