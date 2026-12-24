import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { typepopBlock, typepopDrive, type TypepopBlock } from '../modules/typepop/TypepopChoreography'
import { TYPEPOP_PATTERNS, TYPEPOP_VIEW_KEYS, TYPEPOP_VIEWS, typepopPatternWeights, type TypepopPattern } from '../modules/typepop/TypepopDomain'
import { TYPEPOP_MAX_CELLS, typepopModelLayout, typepopTextLayout } from '../modules/typepop/TypepopLayout'
import { TYPEPOP_MUSICAL_AUTHORING } from '../modules/typepop/TypepopMusicalAuthoring'
import { TypepopPerformance } from '../modules/typepop/TypepopPerformance'
import { TypepopScene } from '../modules/typepop/TypepopScene'
import { typepopSilhouette } from '../modules/typepop/TypepopSilhouette'
import { CINEMA2_TYPEPOP_PRESET_MANIFEST } from '../presets/Cinema2TypepopPreset'

const measure = () => ({ offset: 0, width: .8 })
const block = (): TypepopBlock => ({ push: 0, face: 0, edge: 0, side: 0, hot: 0, swell: 1 })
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

  it('looks at the word from five clearly different directions', () => {
    const directions = TYPEPOP_VIEW_KEYS.map(key => {
      const { position, target } = TYPEPOP_VIEWS[key]
      return new THREE.Vector3(...position).sub(new THREE.Vector3(...target)).normalize()
    })
    directions.forEach((a, i) => directions.slice(i + 1).forEach(b => expect(a.angleTo(b) * 180 / Math.PI).toBeGreaterThan(30)))
  })

  it('curves only the wall outside the Head On frame toward the lens', () => {
    for (const layout of [typepopTextLayout(['TYPE', 'POP'], measure), typepopModelLayout(1)]) {
      const inside = layout.cells.filter(c => Math.abs(c.x * layout.scale) < 14 && Math.abs(c.y * layout.scale) < 8)
      expect(inside.length).toBeGreaterThan(0)
      expect(inside.every(c => c.lift === 0)).toBe(true)
      expect(Math.max(...layout.cells.map(c => c.lift))).toBeGreaterThan(5)
    }
  })

  it('never lets Auto Performance move Block Size, which rebuilds the wall', () => {
    const shipped = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(d => d.manifest.id === CINEMA2_TYPEPOP_PRESET_MANIFEST.id)!.manifest
    const driven = shipped.choreography!.rules!.flatMap(rule => rule.actions.map(action => (action.target as { property?: string }).property))
    expect(driven).toContain('pop-depth')
    expect(driven).not.toContain('letter-size')
    const scene = new TypepopScene(library, new THREE.Group())
    for (const popDepth of [1, 1.2, .8]) scene.apply(performanceWith({ 'pop-depth': popDepth }))
    expect(scene.inspect().rebuilds).toBe(1)
    scene.dispose()
  })

  it('moves the middle word and model out and back in every pattern, staying in front of the blocks round it', () => {
    for (const layout of [typepopTextLayout(['TYPE', 'POP'], measure), typepopModelLayout(1)]) for (const { value } of TYPEPOP_PATTERNS) {
      const hero: number[] = [], guard: number[] = []; let pulse = 1
      for (let step = 0; step < 64; step++) {
        const beat = step / 4, kick = Math.max(0, 1 - (step % 4) * .5)
        const drive = typepopDrive({ kick, bass: .3 + kick * .5, energy: .5, mid: .4 }, typepopPatternWeights(value, value, 1), beat, layout.letters, true)
        for (const cell of layout.cells) {
          if (!cell.hero && !cell.guard) continue
          const out = typepopBlock(cell, drive, block())
          if (cell.hero) { hero.push(out.push); pulse = Math.max(pulse, out.swell) } else guard.push(out.push)
        }
      }
      expect(Math.max(...hero) - Math.min(...hero), value).toBeGreaterThan(.8)
      expect(Math.min(...hero), value).toBeGreaterThan(Math.max(...guard))
      expect(pulse, value).toBeGreaterThan(1.04)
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

  it('keeps the hero letters near one depth when seen from an angle, and leaves them alone head on', () => {
    const root = new THREE.Group(), scene = new TypepopScene(library, root), matrix = new THREE.Matrix4()
    const heroDepths = () => {
      const depths: number[] = []
      root.traverse(object => {
        if (!(object instanceof THREE.InstancedMesh)) return
        const seed = object.geometry.getAttribute('aSeed')
        for (let i = 0; i < object.count; i++) if (seed.getY(i) === 1) { object.getMatrixAt(i, matrix); depths.push(matrix.elements[14]!) }
      })
      return depths
    }
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values)
    const performance = performanceWith({}, { kick: 1, bass: 1 })
    scene.apply(performance)
    const free = heroDepths()
    scene.apply(performance, { position: [0, 0, 13], target: [0, 0, 0] })
    expect(heroDepths()).toEqual(free)
    scene.apply(performance, { position: [-8.4, .8, 10.8], target: [.4, 0, .8] })
    expect(spread(free)).toBeGreaterThan(0)
    expect(spread(heroDepths())).toBeLessThan(spread(free) * .25)
    scene.dispose()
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
