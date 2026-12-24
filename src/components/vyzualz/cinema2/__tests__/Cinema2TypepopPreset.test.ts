import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { typepopBlock, typepopDrive, type TypepopBlock } from '../modules/typepop/TypepopChoreography'
import { TYPEPOP_PATTERNS, typepopPatternWeights, type TypepopPattern } from '../modules/typepop/TypepopDomain'
import { TYPEPOP_MAX_CELLS, typepopModelLayout, typepopTextLayout } from '../modules/typepop/TypepopLayout'
import { TYPEPOP_MUSICAL_AUTHORING } from '../modules/typepop/TypepopMusicalAuthoring'
import { TypepopPerformance } from '../modules/typepop/TypepopPerformance'
import { TypepopScene } from '../modules/typepop/TypepopScene'
import { typepopSilhouette } from '../modules/typepop/TypepopSilhouette'
import { CINEMA2_TYPEPOP_PRESET_MANIFEST } from '../presets/Cinema2TypepopPreset'

const measure = () => ({ offset: 0, width: .8 })
const block = (): TypepopBlock => ({ push: 0, face: 0, edge: 0, side: 0, hot: 0 })
const library = { THREE } as never

/** A performance with fixed parameters and channels, without the audio pipeline. */
function performanceWith(values: Record<string, unknown> = {}, response: Record<string, number> = {}) {
  const performance = new TypepopPerformance()
  const content = values.contentType === 'model' ? { kind: 'model' as const, binding: 'default-model', key: 'model:default-model' } : undefined
  Object.assign(performance, {
    params: { get: (key: string) => values[key] }, listening: true, delta: 0, phase: 2.25,
    ...(content ? { content } : {}),
  })
  Object.assign(performance.response, response)
  return performance
}
const pushes = (scene: THREE.Object3D) => {
  const out: number[] = [], matrix = new THREE.Matrix4(), position = new THREE.Vector3()
  scene.traverse(node => {
    const mesh = node as THREE.InstancedMesh
    if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, matrix); out.push(position.setFromMatrixPosition(matrix).z) }
  })
  return out
}
/** A square ring standing in the xy plane, as triangle soup. */
function ringModel() {
  const shape = new THREE.Shape([new THREE.Vector2(-1, -1), new THREE.Vector2(1, -1), new THREE.Vector2(1, 1), new THREE.Vector2(-1, 1)])
  shape.holes.push(new THREE.Path([new THREE.Vector2(-.4, -.4), new THREE.Vector2(-.4, .4), new THREE.Vector2(.4, .4), new THREE.Vector2(.4, -.4)]))
  const model = new THREE.Group()
  model.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false }), new THREE.MeshStandardMaterial()))
  return model
}

describe('TYPEPOP preset', () => {
  it('compiles without diagnostics and follows the authoring conventions', () => {
    expect(compileCinema2NativePreset(CINEMA2_TYPEPOP_PRESET_MANIFEST).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest: CINEMA2_TYPEPOP_PRESET_MANIFEST }).diagnostics).toEqual([])
    expect(validMusicalAuthoring(TYPEPOP_MUSICAL_AUTHORING)).toBe(true)
  })

  it('starts on two typed lines and offers a model source', () => {
    const value = (id: string) => CINEMA2_TYPEPOP_PRESET_MANIFEST.parameters!.find(p => p.id === id)?.defaultValue
    expect([value('typepop-content-type'), value('typepop-text'), value('typepop-line-2'), value('typepop-model')]).toEqual(['text', 'TYPE', 'POP', 'default-model'])
  })

  it('drops the first build\'s saved stock settings and keeps the user\'s own', () => {
    const plan = compileCinema2NativePreset(CINEMA2_TYPEPOP_PRESET_MANIFEST).plan!
    const saved = JSON.parse(new Cinema2ParameterState(plan.parameters).serialize())
    delete saved.presetDefaultsVersion
    Object.assign(saved.values, { 'typepop-fov': 42, 'typepop-font': 'anton', 'typepop-text': 'MINE', 'typepop-bloom': .2 })
    const state = new Cinema2ParameterState(plan.parameters)
    expect(state.restore(JSON.stringify(saved)).ok).toBe(true)
    expect(['typepop-fov', 'typepop-font', 'typepop-text', 'typepop-bloom'].map(id => state.getValue(id as never))).toEqual([55, 'stageless', 'MINE', .2])
  })

  it('tiles the typed words with one hero copy and stays inside the block budget', () => {
    const layout = typepopTextLayout(['TYPE', 'POP'], measure)
    const hero = layout.cells.filter(cell => cell.hero)
    expect(hero.map(cell => cell.shape).join('')).toBe('TYPEPOP')
    expect(layout.cells.length).toBeGreaterThan(hero.length * 4)
    expect(typepopTextLayout(['A'], measure, .7).cells.length).toBeLessThanOrEqual(TYPEPOP_MAX_CELLS)
    expect(typepopTextLayout([], measure).cells).toEqual([])
  })

  it('stands the hero out in front of a wall of uneven depth', () => {
    for (const layout of [typepopTextLayout(['TYPE', 'POP'], measure), typepopModelLayout(1)]) {
      const hero = layout.cells.filter(cell => cell.hero), rest = layout.cells.filter(cell => !cell.hero)
      expect(Math.min(...hero.map(cell => cell.rest))).toBeGreaterThan(Math.max(...rest.filter(cell => cell.guard).map(cell => cell.rest)) + 1)
      expect(Math.max(...rest.map(cell => cell.rest)) - Math.min(...rest.map(cell => cell.rest))).toBeGreaterThan(1.5)
    }
  })

  it('gives every pattern its own movement', () => {
    const layout = typepopTextLayout(['TYPE', 'POP'], measure)
    const signature = (pattern: TypepopPattern) => {
      const drive = typepopDrive({ bass: .6, mid: .5, high: .5, energy: .6 }, typepopPatternWeights(pattern, pattern, 1), 3.3, layout.letters, true)
      return layout.cells.map(cell => typepopBlock(cell, drive, block()).push.toFixed(2)).join()
    }
    expect(new Set(TYPEPOP_PATTERNS.map(p => signature(p.value))).size).toBe(TYPEPOP_PATTERNS.length)
  })

  it('answers audio, and ignores the channels when not listening', () => {
    const layout = typepopTextLayout(['TYPE', 'POP'], measure)
    const total = (response: Record<string, number>, listening: boolean) => {
      const drive = typepopDrive(response, typepopPatternWeights('pistons', 'pistons', 1), 1.5, layout.letters, listening)
      return layout.cells.reduce((sum, cell) => { const out = typepopBlock(cell, drive, block()); return sum + out.push + out.face + out.edge }, 0)
    }
    const quiet = total({}, true)
    for (const channel of ['bass', 'kick', 'snare', 'high', 'build', 'drop', 'phrase', 'downbeat']) expect(total({ [channel]: 1 }, true), channel).toBeGreaterThan(quiet)
    expect(total({ bass: 1, kick: 1, drop: 1 }, false)).toBe(total({}, false))
  })

  it('traces a model outline with its hole', () => {
    const geometry = (ringModel().children[0] as THREE.Mesh).geometry, position = geometry.getAttribute('position'), flat: number[] = []
    for (let i = 0; i < position.count; i++) flat.push(position.getX(i), position.getY(i))
    const silhouette = typepopSilhouette(flat)!
    expect(silhouette.aspect).toBeCloseTo(1, 1)
    expect(silhouette.outlines).toHaveLength(1)
    expect(silhouette.outlines[0]!.holes).toHaveLength(1)
    expect(typepopSilhouette([])).toBeNull()
  })

  it('builds the typed wall, pushes it with the kick and rebuilds when the words change', () => {
    const root = new THREE.Group(), scene = new TypepopScene(library, root)
    scene.apply(performanceWith())
    const still = pushes(root), first = scene.inspect()
    expect(first.blockCount).toBeGreaterThan(20)
    expect(first.heroCount).toBeGreaterThan(0)
    const hit = performanceWith({}, { kick: 1, bass: 1 })
    for (let i = 0; i < 20; i++) { hit.delta = 1 / 30; scene.apply(hit) }
    expect(pushes(root).reduce((a, b) => a + b, 0)).toBeGreaterThan(still.reduce((a, b) => a + b, 0))
    const next = performanceWith()
    next.content = { kind: 'text', lines: ['GO'], font: 'anton', key: 'text:anton:GO' }
    scene.apply(next)
    expect(scene.inspect().blockCount).not.toBe(first.blockCount)
    scene.dispose()
    expect(root.children).toHaveLength(0)
  })

  it('stands the user model front-on in relief over a wall cut to its outline', () => {
    const root = new THREE.Group(), scene = new TypepopScene(library, root), model = ringModel()
    scene.attachModel(model)
    scene.apply(performanceWith({ contentType: 'model' }))
    expect(model.visible).toBe(false)
    expect(scene.inspect()).toMatchObject({ heroCount: 1, reliefVisible: true, outlines: 1 })
    const relief = root.getObjectByName('typepop-model-relief')!
    const size = new THREE.Box3().setFromObject(relief).getSize(new THREE.Vector3())
    // Front-on and square like the source, with the 1.5 unit depth pressed into a shallow relief.
    expect(size.x / size.y).toBeCloseTo(1, 1)
    expect(size.z).toBeLessThan(size.y * .6)
    scene.detachModel(model)
    scene.apply(performanceWith({ contentType: 'model' }))
    expect(scene.inspect()).toMatchObject({ blockCount: 0, reliefVisible: false })
    scene.dispose()
  })
})
