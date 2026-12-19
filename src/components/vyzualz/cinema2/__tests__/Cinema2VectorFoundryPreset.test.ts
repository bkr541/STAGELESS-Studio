import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_VECTOR_FOUNDRY_PRESET_MANIFEST as manifest } from '../presets/Cinema2VectorFoundryPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  VECTOR_FOUNDRY_PATTERNS, VF_CAMERA_BOUNDS, VF_CELL_OUTER_RADIUS, VF_CELLS, VF_RETRACTED, vectorFoundryCells,
  vectorFoundryCellState, type VectorFoundryFieldInput,
} from '../modules/vectorFoundry/VectorFoundryDomain'
import { VectorFoundryPerformance } from '../modules/vectorFoundry/VectorFoundryPerformance'
import { VectorFoundryScene } from '../modules/vectorFoundry/VectorFoundryScene'
import { VECTOR_FOUNDRY_MUSICAL_AUTHORING } from '../modules/vectorFoundry/VectorFoundryMusicalAuthoring'

const field: VectorFoundryFieldInput = {
  pattern: 'forward-induction', travel: 0.4, beat: 1.6, waveLength: 0.55, phaseOffset: 0.5, stroke: 1, bass: 0, mid: 0.3, high: 0.5,
  vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0, drop: 0, section: 0, hasRhythm: false, impulses: [], engage: 1,
}
const cells = vectorFoundryCells()
const states = (patch: Partial<VectorFoundryFieldInput>) => cells.map(cell => ({ ...vectorFoundryCellState(cell, { ...field, ...patch }) }))

interface Options { time: number; values?: Record<string, unknown>; playing?: boolean; paused?: boolean; present?: boolean; kick?: string; snare?: string; revision?: number }
function context({ time, values = {}, playing = true, paused = false, present = true, kick, snare, revision = 0 }: Options): Cinema2ModuleUpdateContext {
  const event = (id: string | undefined) => id ? { id, strength: 1 } : null
  return {
    frame: {
      frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: 0.1, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { upstream: { sourceId: 'file', trackId: 'track', timeSec: time }, discontinuity: { generation: 0 }, rhythm: { kick: event(kick), snare: event(snare), beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: present, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: time, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
const run = (performance: VectorFoundryPerformance, from: number, to: number, options: Omit<Options, 'time'> = {}) => {
  for (let time = from; time <= to + 1e-6; time += 0.1) performance.update(context({ time, ...options }))
}

describe('VECTOR FOUNDRY manifest', () => {
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
    expect(byLabel('Pattern').options).toHaveLength(6)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(byLabel('Trigger').options).toHaveLength(11)
    expect(byLabel('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'vector-foundry-pattern-change', value: true }])
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette')).toHaveLength(5)
    expect(manifest.parameters!.some(p => /motion safety/i.test(p.label ?? ''))).toBe(false)
    expect(validMusicalAuthoring(VECTOR_FOUNDRY_MUSICAL_AUTHORING)).toBe(true)
  })
})

describe('VECTOR FOUNDRY cell field', () => {
  it('gives six patterns that are different spatial programs', () => {
    const shapes = VECTOR_FOUNDRY_PATTERNS.map(({ value }) => states({ pattern: value }).map(s => s.length.toFixed(2)).join())
    expect(new Set(shapes).size).toBe(6)
  })
  it('retracts and darkens when idle and applies each design control', () => {
    const idle = states({ engage: 0 })
    expect(idle.every(s => s.length === VF_RETRACTED && s.light < 0.05)).toBe(true)
    const shape = (patch: Partial<VectorFoundryFieldInput>) => states(patch).map(s => s.length.toFixed(3)).join()
    for (const patch of [{ stroke: 1.75 }, { waveLength: 0.9 }, { phaseOffset: 0.1 }, { travel: 1.1 }, { bass: 1 }, { build: 1 }, { drop: 1 }, { vocal: 1 }, { mid: 1 }]) expect(shape(patch), JSON.stringify(patch)).not.toBe(shape({}))
    const sum = (patch: Partial<VectorFoundryFieldInput>) => states(patch).reduce((total, s) => total + s.length - VF_RETRACTED, 0)
    expect(sum({ vocal: 1 })).toBeLessThan(sum({}))
    expect(sum({ vocal: 1 })).toBeGreaterThan(sum({}) * 0.6)
  })
  it('keeps the two banks symmetric in the compression tunnel and independent for impulses', () => {
    const compressed = states({ pattern: 'compression-tunnel', bass: 0.8 })
    for (let i = 0; i < VF_CELLS / 2; i++) expect(compressed[i]!.light).toBeCloseTo(compressed[i + VF_CELLS / 2]!.light, 5)
    const quiet = states({ stroke: 1 }), hit = states({ impulses: [{ side: -1, beat: 1.6, strength: 1 }] })
    expect(hit.slice(0, VF_CELLS / 2).some((s, i) => s.light > quiet[i]!.light)).toBe(true)
    expect(hit.slice(VF_CELLS / 2)).toEqual(quiet.slice(VF_CELLS / 2))
  })
  it('never lets an actuator reach the camera box, even at full stroke and bass', () => {
    const [minX, minY] = VF_CAMERA_BOUNDS.min, [maxX, maxY] = VF_CAMERA_BOUNDS.max
    let nearest = Infinity
    for (const cell of cells) for (let step = 0; step <= 60; step++) {
      const reach = cell.maxLength * step / 60
      const x = cell.base[0] + cell.axis[0] * reach, y = cell.base[1] + cell.axis[1] * reach
      nearest = Math.min(nearest, Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minY - y, 0, y - maxY)))
    }
    expect(nearest).toBeGreaterThan(VF_CELL_OUTER_RADIUS)
    expect(cells.every(c => c.maxLength >= VF_RETRACTED)).toBe(true)
  })
})

describe('VECTOR FOUNDRY performance', () => {
  const sample = () => 0.5
  it('is retracted without a source, engages while playing, holds on pause and resets on seek', () => {
    const performance = new VectorFoundryPerformance(sample)
    run(performance, 0, 1, { present: false, playing: false })
    expect(performance.inspect().longestCell).toBeCloseTo(VF_RETRACTED, 3)
    run(performance, 1.1, 4)
    expect(performance.inspect().longestCell).toBeGreaterThan(2)
    expect(performance.inspect().litCells).toBeGreaterThan(10)
    const held = Array.from(performance.lengths)
    performance.update(context({ time: 4, paused: true }))
    const paused = Array.from(performance.lengths)
    performance.update(context({ time: 4, paused: true }))
    expect(Array.from(performance.lengths)).toEqual(paused)
    paused.forEach((value, i) => expect(Math.abs(value - held[i]!)).toBeLessThan(0.6))
    performance.update(context({ time: 1 }))
    const fresh = new VectorFoundryPerformance(sample)
    fresh.update(context({ time: 1 }))
    expect(Array.from(performance.lengths)).toEqual(Array.from(fresh.lengths))
  })
  it('advances patterns only when Pattern Change is on and a new trigger event arrives', () => {
    const performance = new VectorFoundryPerformance(sample)
    const values = { pattern: 'crossfire', trigger: 'kick', 'pattern-change': false }
    run(performance, 0, 1, { values, kick: 'k0' })
    performance.update(context({ time: 1.1, values, kick: 'k1' }))
    expect(performance.pattern).toBe('crossfire')
    const on = { ...values, 'pattern-change': true }
    performance.update(context({ time: 1.2, values: on }))
    performance.update(context({ time: 1.3, values: on, kick: 'k2' }))
    expect(performance.pattern).not.toBe('crossfire')
    performance.update(context({ time: 1.4, values: { ...on, pattern: 'reverse-thrust' }, revision: 1 }))
    expect(performance.pattern).toBe('reverse-thrust')
  })
  it('sends kick and snare down independent banks and keeps the camera track inside its bounds', () => {
    const performance = new VectorFoundryPerformance(sample)
    run(performance, 0, 1)
    performance.update(context({ time: 1.1, kick: 'a', snare: 'b' }))
    expect(performance.inspect().impulses).toBe(2)
    for (const { value } of VECTOR_FOUNDRY_PATTERNS) {
      run(performance, 1.2, 12, { values: { pattern: value, 'camera-movement': 1 }, revision: 1 })
      expect(Math.abs(1.8 - performance.trackX), value).toBeLessThanOrEqual(1.9)
      expect(performance.trackZ, value).toBeGreaterThanOrEqual(-0.6)
      expect(performance.trackZ, value).toBeLessThanOrEqual(5)
      performance.reset()
    }
    run(performance, 0, 2, { values: { 'camera-movement': 0 } })
    expect([performance.trackX, performance.trackZ]).toEqual([0, 0])
  })
})

describe('VECTOR FOUNDRY geometry', () => {
  it('builds finite bounded geometry, moves only instances and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new VectorFoundryScene({ THREE } as never, mergeGeometries, parent)
    const performance = new VectorFoundryPerformance(() => 0.5)
    run(performance, 0, 2)
    scene.apply(performance, 'high')
    const meshes: THREE.Mesh[] = []
    scene.root.traverse(node => { if ((node as THREE.Mesh).isMesh) meshes.push(node as THREE.Mesh) })
    let triangles = 0
    for (const mesh of meshes) {
      const geometry = mesh.geometry
      const count = (geometry.index?.count ?? geometry.attributes.position!.count) / 3
      triangles += count * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1)
      expect(Array.from(geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
      const instanced = mesh as THREE.InstancedMesh
      if (instanced.isInstancedMesh) expect(Array.from(instanced.instanceMatrix.array).every(Number.isFinite)).toBe(true)
    }
    expect(meshes.length).toBeLessThan(30)
    expect(triangles).toBeGreaterThan(20000)
    expect(triangles).toBeLessThan(600000)
    const emitted = () => meshes.reduce((total, mesh) => total + Array.from((mesh as THREE.InstancedMesh).instanceColor?.array ?? []).reduce<number>((sum, v) => sum + v, 0), 0)
    const lit = emitted()
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(emitted()).toBeLessThan(lit * 0.4)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
