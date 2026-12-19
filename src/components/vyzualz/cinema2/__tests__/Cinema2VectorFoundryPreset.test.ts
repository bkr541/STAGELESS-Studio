import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_VECTOR_FOUNDRY_PRESET_MANIFEST as manifest } from '../presets/Cinema2VectorFoundryPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { cinema2StableId, type Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  VECTOR_FOUNDRY_LEADS, VECTOR_FOUNDRY_PATTERNS, VF_CAMERA_BOUNDS, vectorFoundryArchitecture, VF_CELL_OUTER_RADIUS, VF_CELLS, VF_RETRACTED, vectorFoundryCells,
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
  it('leaves most of the hull dark between crests, so the lit cells stand out', () => {
    for (const { value } of VECTOR_FOUNDRY_PATTERNS) {
      if (value === 'hyperspace-release') continue
      const lights = states({ pattern: value }).map(s => s.light)
      expect(lights.filter(l => l < 0.05).length, value).toBeGreaterThan(VF_CELLS * 0.3)
    }
    // A driven wave still reaches full output.
    expect(Math.max(...states({}).map(s => s.light))).toBeGreaterThan(0.9)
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

describe('VECTOR FOUNDRY architecture lights', () => {
  const lights = (patch: Partial<VectorFoundryFieldInput>) => {
    // Sampled over a bar, since every family travels.
    const peak = { arches: 0, ceiling: 0, trench: 0, core: 0, collars: 0 }
    for (let step = 0; step < 40; step++) {
      const a = vectorFoundryArchitecture({ ...field, travel: step / 20, beat: step / 10, ...patch })
      peak.arches = Math.max(peak.arches, ...a.arches); peak.ceiling = Math.max(peak.ceiling, ...a.ceiling); peak.trench = Math.max(peak.trench, ...a.trench)
      peak.core = Math.max(peak.core, a.core); peak.collars = Math.max(peak.collars, a.collars)
    }
    return peak
  }
  it('lights only the families each pattern leads with', () => {
    for (const { value } of VECTOR_FOUNDRY_PATTERNS) {
      const peak = lights({ pattern: value })
      expect(VECTOR_FOUNDRY_LEADS[value].length).toBeLessThanOrEqual(2)
      for (const [family, level] of Object.entries(peak)) expect(level > 0.1, `${value} ${family}`).toBe(VECTOR_FOUNDRY_LEADS[value].includes(family as never))
    }
  })
  it('charges the core on a build, lights everything on a drop and nothing when idle', () => {
    expect(lights({ build: 1 }).core).toBeGreaterThan(0.7)
    expect(Object.values(lights({ drop: 1 })).every(level => level > 0.9)).toBe(true)
    expect(Object.values(lights({ engage: 0, drop: 1, build: 1 })).every(level => level === 0)).toBe(true)
  })
  it('lets a collar trail its cell', () => {
    const performance = new VectorFoundryPerformance(() => 0.5)
    run(performance, 0, 3, { values: { pattern: 'crossfire' } })
    expect(Math.max(...performance.collars)).toBeGreaterThan(0.3)
    run(performance, 3.1, 6, { values: { pattern: 'forward-induction' }, revision: 1 })
    expect(Math.max(...performance.collars)).toBeLessThan(0.05)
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
  it('sends kick and snare down independent banks', () => {
    const performance = new VectorFoundryPerformance(sample)
    run(performance, 0, 1)
    performance.update(context({ time: 1.1, kick: 'a', snare: 'b' }))
    expect(performance.inspect().impulses).toBe(2)
  })
})

describe('VECTOR FOUNDRY camera', () => {
  /** The real shared camera rig on the real manifest. */
  function rig(values: Record<string, unknown> = {}) {
    const compiled = compileCinema2NativePreset(manifest)
    if (!compiled.ok) throw new Error('VECTOR FOUNDRY did not compile')
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    for (const [name, value] of Object.entries(values)) expect(state.setPersistentValue(cinema2StableId<Cinema2ParameterId>(`vector-foundry-${name}`), value).ok).toBe(true)
    const resolver = new Cinema2FinalValueResolver(compiled.plan.targets, { resolveBaseValue: target => target.parameterId == null ? target.authoredBaseValue : state.getValue(target.parameterId) })
    return new Cinema2CameraRuntime(compiled.plan, state, resolver, new Cinema2SpatialRuntime(compiled.plan.scene, compiled.plan.targets.targets, resolver))
  }
  const fly = (camera: Cinema2CameraRuntime, seconds: number) => Array.from({ length: seconds * 20 + 1 }, (_, i) => camera.update({
    frameId: i + 1, timestampMs: i * 50, deltaTimeSec: 0.05, elapsedTimeSec: i * 0.05, viewport: { width: 1600, height: 900, dpr: 1 }, contextGeneration: 1, audio: null, director: null,
  }))

  it('flies by default, one smooth lap down the hull and back, inside the camera box', () => {
    expect(manifest.parameters!.find(p => p.label === 'Camera View')!.defaultValue).toBe('flight')
    const frames = fly(rig({ 'camera-movement': 1 }), 121)
    const xs = frames.map(f => f.position[0]), ys = frames.map(f => f.position[1]), zs = frames.map(f => f.position[2])
    // Strictly inside, so the safety clamp never flattens the path.
    expect(Math.max(...xs.map(Math.abs))).toBeLessThan(VF_CAMERA_BOUNDS.max[0] - 0.2)
    expect(Math.min(...ys)).toBeGreaterThan(VF_CAMERA_BOUNDS.min[1] + 0.05)
    expect(Math.max(...ys)).toBeLessThan(VF_CAMERA_BOUNDS.max[1] - 0.05)
    expect(Math.min(...zs)).toBeLessThan(-28)
    expect(Math.max(...zs)).toBeGreaterThan(7)
    // Always looking down the tunnel, never stalling and never jumping.
    for (const f of frames) expect(f.target[2]).toBeLessThan(f.position[2] - 15)
    const steps = frames.slice(1).map((f, i) => Math.hypot(...f.position.map((v, axis) => v - frames[i]!.position[axis]!)))
    expect(Math.min(...steps.slice(20))).toBeGreaterThan(0.005)
    expect(Math.max(...steps)).toBeLessThan(0.08)
    expect(Math.max(...frames.map(f => Math.abs(f.rollDegrees)))).toBeLessThan(2)
    expect(new Set(frames.map(f => f.fovDegrees)).size).toBe(1)
  })
  it('holds the reference framing still in Reference Hero with Camera Movement at zero', () => {
    const frames = fly(rig({ 'camera-mode': 'hero', 'camera-movement': 0 }), 5)
    for (const f of frames) expect(f.position).toEqual([1.8, 2, 8.4])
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
    expect(meshes.length).toBeLessThan(32)
    expect(triangles).toBeGreaterThan(20000)
    expect(triangles).toBeLessThan(600000)
    const emitted = () => meshes.reduce((total, mesh) => total + Array.from((mesh as THREE.InstancedMesh).instanceColor?.array ?? []).reduce<number>((sum, v) => sum + v, 0), 0)
    const lit = emitted()
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(emitted()).toBeLessThan(lit * 0.4)
    const leds = meshes.filter(m => m.geometry.getAttribute('aFill'))
    expect(leds).toHaveLength(2)
    performance.intensity = 0.75
    performance.lights.fill(0); performance.lights[0] = 1
    scene.apply(performance, 'high')
    // One driven cell: its own slots fill to the tip and every other cell stays off.
    const fills = leds.flatMap(m => Array.from(m.geometry.getAttribute('aFill').array))
    expect(fills.filter(f => f > 0)).toHaveLength(1)
    expect(Math.max(...fills)).toBeGreaterThan(1)
    // The hull has no broad practical lights left to wash the walls.
    scene.root.traverse(node => expect((node as THREE.PointLight).isPointLight).not.toBe(true))
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
