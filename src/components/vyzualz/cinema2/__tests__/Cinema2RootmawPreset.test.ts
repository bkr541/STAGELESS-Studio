import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { woodlandSightClearance } from '../modules/blackbloom/BlackbloomForest'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { ROOTMAW_CAMERA_BOUNDS, ROOTMAW_PATTERNS, ROOTMAW_VIEW_KEYS, ROOTMAW_VIEWS, rootmawGroundHeight } from '../modules/rootmaw/RootmawDomain'
import { ROOTMAW_MUSICAL_AUTHORING } from '../modules/rootmaw/RootmawMusicalAuthoring'
import { RootmawPerformance } from '../modules/rootmaw/RootmawPerformance'
import { RootmawScene } from '../modules/rootmaw/RootmawScene'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_ROOTMAW_PRESET_MANIFEST as manifest } from '../presets/Cinema2RootmawPreset'

interface Options { values?: Record<string, unknown>; playing?: boolean; paused?: boolean }
let clock = 0
function context({ values = {}, playing = true, paused = false }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: clock * 1000, elapsedTimeSec: clock, deltaTimeSec: 0.025, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: {
        upstream: { sourceId: 'file', trackId: 'track', timeSec: clock }, discontinuity: { generation: 0 },
        rhythm: { bpm: { available: true, value: 120 }, kick: null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } },
        structure: { semanticMoments: { available: false, value: [] } },
      } as never,
      director: null,
      transport: { sourcePresent: playing || paused, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: clock, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => 0, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
/** 120 BPM: two beats a second. */
const run = (performance: RootmawPerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.025); i++) { clock = Math.round((clock + 0.025) * 1000) / 1000; performance.update(context(options)) }
}
const loud = { energy: 0.6, bass: 0.65, mid: 0.5 }
const started = (values: Record<string, unknown> = {}) => { const performance = new RootmawPerformance(); clock = 0; run(performance, 2, { values: { ...loud, ...values } }); return performance }
/** A hit is the rise of the signal: one frame up, then back down. */
const hit = (performance: RootmawPerformance, signal: 'kick' | 'snare' | 'drop', values: Record<string, unknown> = {}) => {
  run(performance, 0.025, { values: { ...loud, ...values, [signal]: 0.8 } })
  run(performance, 0.025, { values: { ...loud, ...values } })
}
const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

describe('ROOTMAW manifest', () => {
  it('compiles cleanly with the shared control contract, five views and the seven patterns', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Camera View').options).toHaveLength(5)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(ROOTMAW_VIEW_KEYS)
    expect(label('Pattern').options!.map(o => o.label)).toEqual(['Hidden Hunger', 'Main Bite', 'Alternating Maws', 'Fanged Stutter', 'Ground Teeth', 'Swallow & Emerge', 'Root Recovery'])
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(ROOTMAW_MUSICAL_AUTHORING)).toBe(true)
  })

  it('keeps every view inside the camera bounds, outside the roots and every tree off its line of sight', () => {
    for (const view of ROOTMAW_VIEW_KEYS) {
      const { position } = ROOTMAW_VIEWS[view]
      position.forEach((value, i) => { expect(value).toBeGreaterThanOrEqual(ROOTMAW_CAMERA_BOUNDS.min[i]!); expect(value).toBeLessThanOrEqual(ROOTMAW_CAMERA_BOUNDS.max[i]!) })
      expect(position[1]).toBeGreaterThan(rootmawGroundHeight(position[0], position[2]) + 0.5)
      expect(Math.hypot(position[0], position[2])).toBeGreaterThan(10)
      expect(woodlandSightClearance(ROOTMAW_VIEW_KEYS.map(k => ROOTMAW_VIEWS[k].position), position[0] / 2, position[2] / 2)).toBeLessThan(0.01)
    }
  })
})

describe('ROOTMAW performance', () => {
  it('bites all four jaws on a kick, the lower pair trailing, and opens again', () => {
    const performance = started({ pattern: 'bite' })
    const [upper, , lower] = performance.pose.closure
    run(performance, 0.025, { values: { ...loud, pattern: 'bite', kick: 0.8 } })
    run(performance, 0.025, { values: { ...loud, pattern: 'bite' } })
    expect(performance.attacks).toBe(1)
    // 30 ms behind: the upper jaws are further along their bite.
    expect(performance.pose.closure[0]! - upper!).toBeGreaterThan(performance.pose.closure[2]! - lower! + 0.05)
    run(performance, 0.05, { values: { ...loud, pattern: 'bite' } })
    for (const closure of performance.pose.closure) expect(closure).toBeGreaterThan(0.4)
    run(performance, 0.6, { values: { ...loud, pattern: 'bite' } })
    for (const closure of performance.pose.closure) expect(closure).toBeLessThan(0.2)
  })

  it('alternates left and right in Alternating Maws', () => {
    const performance = started({ pattern: 'alternate' })
    hit(performance, 'kick', { pattern: 'alternate' })
    run(performance, 0.05, { values: { ...loud, pattern: 'alternate' } })
    expect(performance.pose.closure[0]!).toBeGreaterThan(performance.pose.closure[1]! + 0.3)
    run(performance, 0.5, { values: { ...loud, pattern: 'alternate' } })
    hit(performance, 'kick', { pattern: 'alternate' })
    run(performance, 0.05, { values: { ...loud, pattern: 'alternate' } })
    expect(performance.pose.closure[1]!).toBeGreaterThan(performance.pose.closure[0]! + 0.3)
  })

  it('swallows only on structure, and the ladder caps it', () => {
    const performance = started({ pattern: 'bite' })
    for (let i = 0; i < 6; i++) { hit(performance, 'kick', { pattern: 'bite', energy: 1, bass: 1 }); run(performance, 0.45, { values: { pattern: 'bite', energy: 1, bass: 1 } }) }
    expect([performance.swallows, performance.level]).toEqual([0, 4])
    expect(performance.eruptions).toBeGreaterThan(0)
    hit(performance, 'drop', { pattern: 'bite' })
    expect(performance.level).toBe(5)
    run(performance, 0.2, { values: { ...loud, pattern: 'bite' } })
    expect(performance.pose.closure[0]!).toBeLessThan(-0.15)

    const fresh = new RootmawPerformance(); clock = 0
    run(fresh, 0.5, { values: { ...loud, pattern: 'bite' } })
    run(fresh, 0.025, { values: { ...loud, pattern: 'swallow' } })
    expect(fresh.swallows).toBe(1)
    run(fresh, 2.2, { values: { ...loud, pattern: 'swallow' } })
    expect(fresh.pose.sink).toBeGreaterThan(4)
    run(fresh, 2.5, { values: { ...loud, pattern: 'swallow' } })
    expect(fresh.pose.sink).toBeLessThan(0.6)

    const capped = started({ pattern: 'bite', 'trigger-ladder': '1' })
    hit(capped, 'kick', { pattern: 'bite', 'trigger-ladder': '1' })
    hit(capped, 'drop', { pattern: 'bite', 'trigger-ladder': '1' })
    expect([capped.attacks, capped.level]).toEqual([0, 1])
  })

  it('drives the fangs and throws splinters on a snare, and raises one thorn bank a beat', () => {
    const performance = started({ pattern: 'bite' })
    hit(performance, 'snare', { pattern: 'bite' })
    expect(performance.pose.fang[0]!).toBeGreaterThan(0.08)
    expect(performance.pose.debris.length).toBeGreaterThan(0)

    const teeth = started({ pattern: 'teeth' })
    const before = teeth.eruptions
    run(teeth, 2, { values: { ...loud, pattern: 'teeth' } })
    expect(teeth.eruptions - before).toBe(4)
    expect(Math.max(...teeth.pose.banks)).toBeGreaterThan(0.9)
  })

  it('holds a different shape in every pattern, freezes on pause and resets on a seek', () => {
    const shapes = ROOTMAW_PATTERNS.map(({ value }) => {
      const performance = started({ pattern: value })
      run(performance, 3, { values: { ...loud, pattern: value } })
      expect(performance.pattern).toBe(value)
      const { pose } = performance
      return [pose.closure[0]!, pose.sink, pose.glow, Math.max(...pose.banks)].map(n => n.toFixed(1)).join(',')
    })
    expect(new Set(shapes).size).toBeGreaterThanOrEqual(6)

    const performance = started({ pattern: 'bite' })
    hit(performance, 'kick', { pattern: 'bite' })
    run(performance, 0.1, { values: { pattern: 'bite' }, paused: true })
    const held = JSON.stringify(performance.inspect())
    run(performance, 2, { values: { pattern: 'bite' }, paused: true })
    expect(JSON.stringify(performance.inspect())).toBe(held)
    clock = 1
    run(performance, 0.025, { values: { ...loud, pattern: 'bite' } })
    expect([performance.attacks, performance.sparks.length]).toEqual([0, 0])
  })

  it('lets Auto Performance follow the music: a drop attacks, silence hides the maw', () => {
    const values = { 'auto-performance': true }
    const performance = started(values)
    hit(performance, 'drop', values)
    expect(performance.phase).toBe('drop')
    expect(['bite', 'alternate', 'stutter']).toContain(performance.pattern)
    run(performance, 9, { values: { ...values, energy: 0, bass: 0, mid: 0 } })
    expect([performance.phase, performance.pattern]).toEqual(['intro', 'hidden'])
    expect(performance.pose.sink).toBeGreaterThan(2)
  })

  it('does nothing to the music with reactivity zeroed signals', () => {
    const performance = new RootmawPerformance(); clock = 0
    run(performance, 4, { values: { pattern: 'stutter', reactivity: 0 } })
    expect([performance.attacks, performance.swallows, performance.sparks.length, performance.pose.debris.length]).toEqual([0, 0, 0, 0])
  })
})

describe('ROOTMAW scene', () => {
  const posed = (pattern: string) => {
    const performance = started({ pattern })
    run(performance, 2, { values: { ...loud, pattern } })
    return performance
  }

  it('fits the whole mouth in every view but the fang close-up, open and biting', () => {
    const parent = new THREE.Group(), scene = new RootmawScene({ THREE } as never, parent)
    const biting = posed('bite')
    hit(biting, 'kick', { pattern: 'bite' })
    run(biting, 0.05, { values: { ...loud, pattern: 'bite' } })
    for (const look of [posed('bite'), biting, posed('teeth')]) {
      scene.apply(look, 'high')
      parent.updateMatrixWorld(true)
      const points: THREE.Vector3[] = []
      for (const jaw of scene.maw.jaws) {
        const position = jaw.body.geometry.getAttribute('position')
        for (let i = 0; i < position.count; i += 3) {
          const point = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(scene.maw.mouth.matrixWorld)
          // The roots go on into the ground; only what stands above it has to be in frame.
          if (point.y > 0.3) points.push(point)
        }
      }
      for (const key of ROOTMAW_VIEW_KEYS.filter(k => k !== 'fang')) {
        const view = ROOTMAW_VIEWS[key], camera = new THREE.PerspectiveCamera(view.fovDegrees, 16 / 9, 0.3, 260)
        camera.position.set(...(view.position as unknown as [number, number, number]))
        camera.lookAt(new THREE.Vector3(...view.target))
        camera.updateMatrixWorld()
        const projected = points.map(point => point.clone().project(camera))
        expect(Math.max(...projected.map(p => Math.abs(p.y))), key).toBeLessThan(0.95)
        expect(Math.max(...projected.map(p => Math.abs(p.x))), key).toBeLessThan(0.8)
      }
    }
    scene.dispose()
  })

  it('never passes an upper fang through a lower one, even shut', () => {
    const parent = new THREE.Group(), scene = new RootmawScene({ THREE } as never, parent)
    const performance = posed('bite')
    for (const closure of [0.5, 0.8, 0.9, 1]) {
      performance.pose.closure.fill(closure)
      scene.apply(performance, 'high')
      const rows: [THREE.Line3[], THREE.Line3[]] = [[], []]
      for (let n = 0; n < scene.maw.fangCount; n++) {
        const line = new THREE.Line3()
        const { upper, principal } = scene.maw.fangSegment(n, line.start, line.end)
        if (principal) rows[upper ? 0 : 1].push(line)
      }
      expect(rows[0].length + rows[1].length).toBe(28)
      let nearest = Infinity
      const a = new THREE.Vector3(), b = new THREE.Vector3()
      for (const up of rows[0]) for (const low of rows[1]) {
        for (let i = 0; i <= 12; i++) { up.at(i / 12, a); low.closestPointToPoint(a, true, b); nearest = Math.min(nearest, a.distanceTo(b)) }
      }
      expect(nearest, `closure ${closure}`).toBeGreaterThan(0.15)
    }
    scene.dispose()
  })

  it('sinks the whole mouth out of sight under the floor', () => {
    const parent = new THREE.Group(), scene = new RootmawScene({ THREE } as never, parent)
    const performance = posed('bite')
    performance.pose.closure.fill(1)
    performance.pose.sink = 6.2
    scene.apply(performance, 'high')
    parent.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene.maw.jaws[0]!.strands.length ? parent.getObjectByName('rootmaw-jaw-upper-right')! : parent)
    expect(box.max.y).toBeLessThan(0.3)
    scene.dispose()
  })

  it('builds within budget, poses every pattern with finite geometry and disposes', () => {
    const parent = new THREE.Group()
    const scene = new RootmawScene({ THREE } as never, parent)
    for (const { value } of ROOTMAW_PATTERNS) {
      const performance = started({ pattern: value })
      hit(performance, 'kick', { pattern: value })
      hit(performance, 'snare', { pattern: value })
      scene.apply(performance, 'high')
      parent.updateMatrixWorld(true)
      parent.traverse(o => {
        expect(o.matrixWorld.elements.every(Number.isFinite), value).toBe(true)
        const mesh = o as THREE.InstancedMesh
        if (mesh.isMesh) expect((mesh.geometry.getAttribute('position').array as Float32Array).every(Number.isFinite), `${value} ${o.name}`).toBe(true)
        if (mesh.isInstancedMesh) expect((mesh.instanceMatrix.array as Float32Array).every(Number.isFinite), `${value} ${o.name}`).toBe(true)
      })
    }
    const high = scene.triangles()
    expect(scene.maw.triangles()).toBeLessThan(130_000)
    expect(high).toBeLessThan(750_000)
    scene.apply(new RootmawPerformance(), 'low')
    expect(scene.triangles()).toBeLessThan(high)
    console.log('triangles', { high, low: scene.triangles(), maw: scene.maw.triangles() })
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
