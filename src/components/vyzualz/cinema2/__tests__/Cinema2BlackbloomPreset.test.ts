import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { BLACKBLOOM_CAMERA_BOUNDS, BLACKBLOOM_PATTERNS, BLACKBLOOM_VIEW_KEYS, BLACKBLOOM_VIEWS, blackbloomGroundHeight } from '../modules/blackbloom/BlackbloomDomain'
import { blackbloomSightClearance } from '../modules/blackbloom/BlackbloomForest'
import { BLACKBLOOM_MUSICAL_AUTHORING } from '../modules/blackbloom/BlackbloomMusicalAuthoring'
import { BlackbloomPerformance } from '../modules/blackbloom/BlackbloomPerformance'
import { BlackbloomScene } from '../modules/blackbloom/BlackbloomScene'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_BLACKBLOOM_PRESET_MANIFEST as manifest } from '../presets/Cinema2BlackbloomPreset'

interface Options { values?: Record<string, unknown>; playing?: boolean; paused?: boolean }
let clock = 0
function context({ values = {}, playing = true, paused = false }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: clock * 1000, elapsedTimeSec: clock, deltaTimeSec: 0.05, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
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
const run = (performance: BlackbloomPerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) { clock = Math.round((clock + 0.05) * 1000) / 1000; performance.update(context(options)) }
}
const loud = { energy: 0.6, bass: 0.65, mid: 0.5 }
const started = (values: Record<string, unknown> = {}) => { const performance = new BlackbloomPerformance(); clock = 0; run(performance, 2, { values: { ...loud, ...values } }); return performance }
/** A hit is the rise of the signal: one frame up, then back down. */
const hit = (performance: BlackbloomPerformance, signal: 'kick' | 'snare' | 'drop', values: Record<string, unknown> = {}) => {
  run(performance, 0.05, { values: { ...loud, ...values, [signal]: 0.8 } })
  run(performance, 0.05, { values: { ...loud, ...values } })
}
const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

describe('BLACKBLOOM manifest', () => {
  it('compiles cleanly with the shared control contract, five views and the seven patterns', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Camera View').options).toHaveLength(5)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(BLACKBLOOM_VIEW_KEYS)
    expect(label('Pattern').options!.map(o => o.label)).toEqual(['Closed Bud', 'Bite Bloom', 'Alternating Saw', 'Thorn Volley', 'Venom Vortex', 'Full Bloom', 'Wilt & Reset'])
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(BLACKBLOOM_MUSICAL_AUTHORING)).toBe(true)
  })

  it('keeps every view inside the camera bounds and every tree off its line of sight', () => {
    for (const view of BLACKBLOOM_VIEW_KEYS) {
      const { position } = BLACKBLOOM_VIEWS[view]
      position.forEach((value, i) => { expect(value).toBeGreaterThanOrEqual(BLACKBLOOM_CAMERA_BOUNDS.min[i]!); expect(value).toBeLessThanOrEqual(BLACKBLOOM_CAMERA_BOUNDS.max[i]!) })
      expect(position[1]).toBeGreaterThan(blackbloomGroundHeight(position[0], position[2]) + 0.5)
      expect(blackbloomSightClearance(position[0] / 2, position[2] / 2)).toBeLessThan(0.01)
    }
  })
})

describe('BLACKBLOOM performance', () => {
  it('bites alternate petal groups on kicks and leaves the bud shut', () => {
    const performance = started({ pattern: 'bite' })
    const open = performance.pose.closure[0]!
    hit(performance, 'kick', { pattern: 'bite' })
    expect(performance.attacks).toBe(1)
    expect(performance.pose.closure[0]!).toBeGreaterThan(open + 0.3)
    expect(performance.pose.closure[1]!).toBeLessThan(open + 0.2)
    run(performance, 0.5, { values: { ...loud, pattern: 'bite' } })
    expect(performance.pose.closure[0]!).toBeLessThan(open + 0.15)
    hit(performance, 'kick', { pattern: 'bite' })
    expect(performance.pose.closure[1]!).toBeGreaterThan(open + 0.3)

    const bud = started({ pattern: 'bud' })
    hit(bud, 'kick', { pattern: 'bud' })
    expect([bud.attacks, bud.level]).toEqual([0, 1])
    expect(bud.pose.closure[0]!).toBeGreaterThan(1.1)
  })

  it('blooms only on a drop, and the ladder caps it', () => {
    const performance = started({ pattern: 'bite' })
    for (let i = 0; i < 6; i++) { hit(performance, 'kick', { pattern: 'bite', energy: 1, bass: 1 }); run(performance, 0.45, { values: { pattern: 'bite', energy: 1, bass: 1 } }) }
    expect([performance.blooms, performance.level]).toEqual([0, 4])
    hit(performance, 'drop', { pattern: 'bite' })
    expect(performance.blooms).toBe(1)
    run(performance, 1.4, { values: { ...loud, pattern: 'bite' } })
    expect(performance.pose.bloom).toBeGreaterThan(0.6)
    expect(performance.pose.closure[0]!).toBeLessThan(-0.2)
    run(performance, 4, { values: { ...loud, pattern: 'bite' } })
    expect(performance.pose.bloom).toBe(0)

    const capped = started({ pattern: 'bite', 'trigger-ladder': '1' })
    hit(capped, 'kick', { pattern: 'bite', 'trigger-ladder': '1' })
    hit(capped, 'drop', { pattern: 'bite', 'trigger-ladder': '1' })
    expect([capped.attacks, capped.blooms]).toEqual([0, 0])
  })

  it('drives the fangs and spores on a snare in Thorn Volley', () => {
    const performance = started({ pattern: 'volley' })
    hit(performance, 'snare', { pattern: 'volley' })
    expect(performance.volleys).toBe(1)
    expect(performance.pose.fang).toBeGreaterThan(0.05)
    expect(performance.bursts.length).toBeGreaterThan(0)
  })

  it('holds a different shape in every pattern, freezes on pause and resets on a seek', () => {
    const shapes = BLACKBLOOM_PATTERNS.map(({ value }) => {
      const performance = started({ pattern: value })
      run(performance, 3, { values: { ...loud, pattern: value } })
      expect(performance.pattern).toBe(value)
      const { pose } = performance
      return [pose.closure[0]!, pose.lift, pose.throat, pose.veins].map(n => n.toFixed(1)).join(',')
    })
    expect(new Set(shapes).size).toBeGreaterThanOrEqual(6)

    const performance = started({ pattern: 'bite' })
    hit(performance, 'kick', { pattern: 'bite' })
    run(performance, 0.1, { values: { pattern: 'bite' }, paused: true })
    const held = JSON.stringify(performance.inspect())
    run(performance, 2, { values: { pattern: 'bite' }, paused: true })
    expect(JSON.stringify(performance.inspect())).toBe(held)
    clock = 1
    run(performance, 0.05, { values: { ...loud, pattern: 'bite' } })
    expect([performance.attacks, performance.bursts.length]).toEqual([0, 0])
  })

  it('lets Auto Performance follow the music: a drop attacks, silence shuts the bud', () => {
    const values = { 'auto-performance': true }
    const performance = started(values)
    hit(performance, 'drop', values)
    expect(performance.phase).toBe('drop')
    expect(['bite', 'saw', 'volley']).toContain(performance.pattern)
    expect(performance.blooms).toBe(1)
    run(performance, 6, { values: { ...values, energy: 0, bass: 0, mid: 0 } })
    expect([performance.phase, performance.pattern]).toEqual(['intro', 'bud'])
  })

  it('does nothing to the music with reactivity zeroed signals', () => {
    const performance = new BlackbloomPerformance(); clock = 0
    run(performance, 4, { values: { pattern: 'saw', reactivity: 0 } })
    expect([performance.attacks, performance.blooms, performance.bursts.length]).toEqual([0, 0, 0])
  })
})

describe('BLACKBLOOM scene', () => {
  it('fits the whole mouth in every view but the throat close-up, open and mid-bloom', () => {
    const parent = new THREE.Group(), scene = new BlackbloomScene({ THREE } as never, parent)
    const performance = started({ pattern: 'bloom' })
    run(performance, 1.2, { values: { ...loud, pattern: 'bloom' } })
    for (const look of [started({ pattern: 'bite' }), performance]) {
      scene.apply(look, 'high')
      parent.updateMatrixWorld(true)
      const points: THREE.Vector3[] = []
      for (const petal of scene.flower.petals) {
        const position = petal.mesh.geometry.getAttribute('position')
        for (let i = 0; i < position.count; i += 3) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(petal.mesh.matrixWorld))
      }
      for (const key of BLACKBLOOM_VIEW_KEYS.filter(k => k !== 'throat')) {
        const view = BLACKBLOOM_VIEWS[key], camera = new THREE.PerspectiveCamera(view.fovDegrees, 16 / 9, 0.3, 260)
        camera.position.set(...(view.position as [number, number, number]))
        camera.lookAt(new THREE.Vector3(...view.target))
        camera.updateMatrixWorld()
        const projected = points.map(point => point.clone().project(camera))
        expect(Math.max(...projected.map(p => Math.abs(p.y))), key).toBeLessThan(0.93)
        expect(Math.max(...projected.map(p => Math.abs(p.x))), key).toBeLessThan(0.8)
      }
      // No petal goes into the ground.
      for (const point of points) expect(point.y).toBeGreaterThan(blackbloomGroundHeight(point.x, point.z) - 0.05)
    }
    scene.dispose()
  })

  it('shuts the bud to a point and keeps the raised whips behind the petals', () => {
    const parent = new THREE.Group(), scene = new BlackbloomScene({ THREE } as never, parent)
    scene.apply(started({ pattern: 'bud' }), 'high')
    parent.updateMatrixWorld(true)
    const tip = new THREE.Vector3()
    for (let i = 0; i < 8; i++) {
      scene.flower.tip(i, tip)
      expect(Math.hypot(tip.x, tip.y - scene.flower.head.position.y), `petal ${i}`).toBeLessThan(0.65)
    }
    scene.apply(started({ pattern: 'bite' }), 'high')
    for (const name of ['blackbloom-tendril-0', 'blackbloom-tendril-1']) {
      const position = (parent.getObjectByName(name) as THREE.Mesh).geometry.getAttribute('position')
      for (let i = 0; i < position.count; i++) {
        // Anywhere within the petals' spread, the whip is behind the mouth.
        if (Math.hypot(position.getX(i), position.getY(i) - scene.flower.head.position.y) < 4.2) expect(position.getZ(i), name).toBeLessThan(-0.5)
      }
    }
    scene.dispose()
  })

  it('builds within budget, poses every pattern with finite geometry and disposes', () => {
    const parent = new THREE.Group()
    const scene = new BlackbloomScene({ THREE } as never, parent)
    for (const { value } of BLACKBLOOM_PATTERNS) {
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
    expect(scene.flower.triangles()).toBeLessThan(130_000)
    expect(high).toBeLessThan(750_000)
    scene.apply(new BlackbloomPerformance(), 'low')
    expect(scene.triangles()).toBeLessThan(high)
    console.log('triangles', { high, low: scene.triangles(), flower: scene.flower.triangles() })
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
