import { describe, expect, it } from 'vitest'
import { ArcAngelFlow } from '../modules/arcAngel/ArcAngelFlow'
import { ArcAngelCelestialGeometry } from '../modules/arcAngel/ArcAngelCelestialGeometry'
import * as THREE from 'three'
import { ArcAngelScene } from '../modules/arcAngel/ArcAngelScene'
import { ARC_ANGEL_PALETTE, arcAngelPatternWeights, type ArcAngelPattern } from '../modules/arcAngel/ArcAngelDomain'
import type { ArcAngelPerformance } from '../modules/arcAngel/ArcAngelPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const library = { THREE } as Cinema2ThreeLibrary
/** A performance that is paused: the beat phase is held and no music arrives, but the free-running clock `ambient` still advances. */
function performance(ambient: number, controls: Record<string, number> = {}, response: Record<string, number> = {}, safety = 1) {
  return { phase: 3.2, ambient, safety, weights: arcAngelPatternWeights('awakening', 'awakening', 1), response, n: (key: string, fallback: number) => controls[key] ?? fallback, on: (key: string) => controls[key] !== 0, color: (key: keyof typeof ARC_ANGEL_PALETTE) => ARC_ANGEL_PALETTE[key] } as unknown as ArcAngelPerformance
}
const snapshot = (root: THREE.Object3D, pattern: RegExp) => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse(o => { if (pattern.test(o.name)) out.push(...o.position.toArray(), ...o.rotation.toArray().slice(0, 3) as number[]) }); return out }

describe('ARC ANGEL free-running motion', () => {
  it('keeps the figure moving while paused and holds still for lock-off', () => {
    const root = new THREE.Group(), scene = new ArcAngelScene(library, root)
    const figure = () => snapshot(root, /^(arc-angel-original-figure|neck-pivot|sternum-pivot|shoulder-|elbow-|wing-.*joint-)/)
    scene.apply(performance(1), 'high'); const first = figure()
    scene.apply(performance(9), 'high'); const second = figure()
    expect(second).not.toEqual(first)
    // The figure turns by a clearly visible angle, not a flicker.
    const turn = (ambient: number) => { scene.apply(performance(ambient), 'high'); return root.getObjectByName('arc-angel-original-figure')!.rotation.y }
    const turns = Array.from({ length: 60 }, (_, i) => turn(i * .5))
    expect(Math.max(...turns) - Math.min(...turns)).toBeGreaterThan(.45)
    scene.apply(performance(1, {}, {}, 0), 'high'); const lockedA = figure()
    scene.apply(performance(9, {}, {}, 0), 'high'); expect(figure()).toEqual(lockedA)
    scene.apply(performance(1, { movement: 0 }), 'high'); const stillA = figure()
    scene.apply(performance(9, { movement: 0 }), 'high'); expect(figure()).toEqual(stillA)
    scene.dispose()
  })

  it('gives every celestial object its own motion on the free-running clock', () => {
    const root = new THREE.Group(), scene = new ArcAngelScene(library, root)
    const satellites = () => root.getObjectByName('arc-angel-celestial-geometry')!.children.filter(o => /celestial-(tetrahedron|diamond|orb)-/.test(o.name))
    scene.apply(performance(2), 'high'); const before = satellites().map(o => [...o.position.toArray(), ...o.rotation.toArray().slice(0, 3)] as number[])
    scene.apply(performance(14), 'high'); const after = satellites().map(o => [...o.position.toArray(), ...o.rotation.toArray().slice(0, 3)] as number[])
    after.forEach((state, i) => { expect(state, `object ${i}`).not.toEqual(before[i]); expect(state.every(Number.isFinite)).toBe(true) })
    // Objects do not move in lockstep: their displacements differ.
    expect(new Set(after.map((state, i) => state.map((v, k) => (v - before[i]![k]!).toFixed(3)).join())).size).toBe(after.length)
    scene.dispose()
  })
})

describe('ARC ANGEL illumination', () => {
  it('lights the diagram element by element from the pattern and the music', () => {
    const root = new THREE.Group(), scene = new ArcAngelScene(library, root)
    const lines = root.getObjectByName('arc-angel-celestial-triangles-and-hexagons') as THREE.InstancedMesh
    const nodes = root.getObjectByName('arc-angel-celestial-intersection-nodes') as THREE.InstancedMesh
    const level = (mesh: THREE.InstancedMesh) => Array.from({ length: mesh.count }, (_, i) => { const c = new THREE.Color(); mesh.getColorAt(i, c); return c.r + c.g + c.b })
    scene.apply(performance(1), 'high'); const quiet = { lines: level(lines), nodes: level(nodes) }
    expect(new Set(quiet.nodes.map(v => v.toFixed(3))).size).toBeGreaterThan(3)
    scene.apply(performance(1, {}, { bass: 1, sub: 1 }), 'high')
    const bass = { lines: level(lines), nodes: level(nodes) }
    expect(bass.nodes.reduce((a, b) => a + b)).toBeGreaterThan(quiet.nodes.reduce((a, b) => a + b))
    // Bass lights the outer figures (the first and third groups) more than the inner hexagon.
    const gain = (before: number[], after: number[], from: number, to: number) => after.slice(from, to).reduce((a, b) => a + b) / before.slice(from, to).reduce((a, b) => a + b)
    expect(gain(quiet.lines, bass.lines, 12, 18)).toBeGreaterThan(gain(quiet.lines, bass.lines, 0, 6))
    scene.dispose()
  })

  it('moves a fixed pool of lights around the figure and ties the backlights to the diagram', () => {
    const root = new THREE.Group(), scene = new ArcAngelScene(library, root)
    const lights = () => root.children.filter(o => (o as THREE.PointLight).isPointLight) as THREE.PointLight[]
    expect(lights()).toHaveLength(6)
    scene.apply(performance(1), 'high'); const a = lights().map(l => l.position.toArray())
    scene.apply(performance(7), 'high'); const b = lights().map(l => l.position.toArray())
    expect(b[0]).not.toEqual(a[0]); expect(b[1]).not.toEqual(a[1])
    expect(lights().every(l => Number.isFinite(l.intensity) && l.intensity >= 0)).toBe(true)
    const left = root.getObjectByName('arc-angel-light-backlight-left') as THREE.PointLight
    scene.apply(performance(7, {}, { bass: 0 }), 'high'); const quiet = left.intensity
    scene.apply(performance(7, {}, { bass: 1, sub: 1 }), 'high'); expect(left.intensity).toBeGreaterThan(quiet)
    scene.apply(performance(7), 'low'); expect(lights().every(l => l.intensity === 0)).toBe(true)
    expect(lights()).toHaveLength(6)
    scene.dispose(); expect(root.children).toHaveLength(0)
  })

  it('eases a sharp musical hit into the body instead of snapping it, and still arrives', () => {
    const flow = new ArcAngelFlow(), seen: number[] = []
    for (let i = 0; i < 120; i++) { flow.update({ kick: 1, bass: 1 }, 1 / 60); seen.push(flow.values.kick!) }
    expect(seen[0]).toBeLessThan(.05)
    expect(Math.max(...seen.slice(1).map((v, i) => v - seen[i]!))).toBeLessThan(.09)
    expect(Math.max(...seen)).toBeLessThanOrEqual(1)
    expect(flow.values.kick).toBeGreaterThan(.99); expect(flow.values.bass).toBeGreaterThan(.99)
    flow.reset(); expect(flow.values).toEqual({})
  })

  it('turns the celestial emblem without jumping when the pattern speed changes late in a song', () => {
    const parent = new THREE.Group(), celestial = new ArcAngelCelestialGeometry(library, parent)
    const diagram = parent.getObjectByName('arc-angel-celestial-diagram')!, arc = parent.getObjectByName('arc-angel-celestial-luminous-arc')!
    const turn = (pattern: ArcAngelPattern, ambient: number) => {
      celestial.apply(Object.assign(performance(ambient), { phase: 600, spin: 200, weights: arcAngelPatternWeights(pattern, pattern, 1) }), .75)
      return [diagram.rotation.z, arc.rotation.z]
    }
    const before = turn('awakening', 300), after = turn('judgment', 300 + 1 / 60)
    after.forEach((angle, i) => expect(Math.abs(angle - before[i]!)).toBeLessThan(.005))
    expect(turn('judgment', 310)[0]).toBeGreaterThan(after[0]!)
    celestial.dispose()
  })
})
