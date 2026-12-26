import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { HOLLOWKING_CAMERA_BOUNDS, HOLLOWKING_PATTERNS, HOLLOWKING_VIEW_KEYS, HOLLOWKING_VIEWS, hollowkingGroundHeight } from '../modules/hollowking/HollowkingDomain'
import { hollowkingSightClearance } from '../modules/hollowking/HollowkingForest'
import { HOLLOWKING_MUSICAL_AUTHORING } from '../modules/hollowking/HollowkingMusicalAuthoring'
import { HollowkingPerformance } from '../modules/hollowking/HollowkingPerformance'
import { HollowkingScene } from '../modules/hollowking/HollowkingScene'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_HOLLOWKING_PRESET_MANIFEST as manifest } from '../presets/Cinema2HollowkingPreset'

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
const run = (performance: HollowkingPerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) { clock = Math.round((clock + 0.05) * 1000) / 1000; performance.update(context(options)) }
}
const loud = { energy: 0.6, bass: 0.65, mid: 0.5 }
const started = (values: Record<string, unknown> = {}) => { const performance = new HollowkingPerformance(); clock = 0; run(performance, 2, { values: { ...loud, ...values } }); return performance }
/** A hit is the rise of the signal: one frame up, then back down. */
const hit = (performance: HollowkingPerformance, signal: 'kick' | 'snare' | 'drop', values: Record<string, unknown> = {}) => {
  run(performance, 0.05, { values: { ...loud, ...values, [signal]: 0.8 } })
  run(performance, 0.05, { values: { ...loud, ...values } })
}
const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

describe('HOLLOWKING manifest', () => {
  it('compiles cleanly with the shared control contract, five views and the seven patterns', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Camera View').options).toHaveLength(5)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(HOLLOWKING_VIEW_KEYS)
    expect(label('Pattern').options!.map(o => o.label)).toEqual(['Sleeping Sentinel', 'Twin Claw', 'Crown Roar', 'Frenzy', 'Uproot', 'Lunging King', 'Replant'])
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(HOLLOWKING_MUSICAL_AUTHORING)).toBe(true)
  })

  it('keeps every view inside the camera bounds and every tree off its line of sight', () => {
    for (const view of HOLLOWKING_VIEW_KEYS) {
      const { position } = HOLLOWKING_VIEWS[view]
      position.forEach((value, i) => { expect(value).toBeGreaterThanOrEqual(HOLLOWKING_CAMERA_BOUNDS.min[i]!); expect(value).toBeLessThanOrEqual(HOLLOWKING_CAMERA_BOUNDS.max[i]!) })
      expect(position[1]).toBeGreaterThan(hollowkingGroundHeight(position[0], position[2]) + 0.5)
      expect(hollowkingSightClearance(position[0] / 2, position[2] / 2)).toBeLessThan(0.01)
    }
  })
})

describe('HOLLOWKING performance', () => {
  it('slams alternate claws on kicks, throws debris, and leaves the sleeping pattern still', () => {
    const performance = started({ pattern: 'claw' })
    hit(performance, 'kick', { pattern: 'claw' })
    run(performance, 0.15, { values: { ...loud, pattern: 'claw' } })
    expect(performance.attacks).toBe(1)
    expect(performance.impacts.length).toBeGreaterThan(0)
    expect(performance.pose.arms[0].y).toBeLessThan(2.2)
    run(performance, 0.5, { values: { ...loud, pattern: 'claw' } })
    hit(performance, 'kick', { pattern: 'claw' })
    run(performance, 0.15, { values: { ...loud, pattern: 'claw' } })
    expect(performance.pose.arms[1].y).toBeLessThan(2.2)

    const asleep = started({ pattern: 'sentinel' })
    hit(asleep, 'kick', { pattern: 'sentinel' })
    expect([asleep.attacks, asleep.level]).toEqual([0, 1])
  })

  it('opens the fifth level only on a drop, and the ladder caps it', () => {
    const performance = started({ pattern: 'claw' })
    for (let i = 0; i < 6; i++) { hit(performance, 'kick', { pattern: 'claw', energy: 1, bass: 1 }); run(performance, 0.45, { values: { pattern: 'claw', energy: 1, bass: 1 } }) }
    expect([performance.lunges, performance.level]).toEqual([0, 4])
    hit(performance, 'drop', { pattern: 'claw' })
    expect(performance.lunges).toBe(1)
    run(performance, 0.9, { values: { ...loud, pattern: 'claw' } })
    expect(performance.pose.advance).toBeGreaterThan(1.5)
    run(performance, 3, { values: { ...loud, pattern: 'claw' } })
    expect(performance.pose.advance).toBeLessThan(0.1)

    const capped = started({ pattern: 'claw', 'trigger-ladder': '2' })
    hit(capped, 'kick', { pattern: 'claw', 'trigger-ladder': '2' })
    hit(capped, 'drop', { pattern: 'claw', 'trigger-ladder': '2' })
    expect([capped.attacks, capped.lunges, capped.roars]).toEqual([0, 0, 0])
  })

  it('holds a different shape in every pattern, freezes on pause and resets on a seek', () => {
    const shapes = HOLLOWKING_PATTERNS.map(({ value }) => {
      const performance = started({ pattern: value })
      run(performance, 0.4, { values: { ...loud, pattern: value } })
      expect(performance.pattern).toBe(value)
      const { pose } = performance
      return [pose.arms[1].x, pose.arms[1].y, pose.lean, pose.advance, pose.rise, pose.jaw, pose.eyes].map(n => n.toFixed(1)).join(',')
    })
    expect(new Set(shapes).size).toBeGreaterThanOrEqual(6)

    const performance = started({ pattern: 'uproot' })
    run(performance, 4, { values: { ...loud, pattern: 'uproot' } })
    expect(performance.pose.rise).toBeGreaterThan(0.45)
    expect(Math.max(...performance.pose.rootAnchor)).toBeGreaterThan(0.3)
    run(performance, 0.1, { values: { pattern: 'uproot' }, paused: true })
    const held = JSON.stringify(performance.inspect())
    run(performance, 2, { values: { pattern: 'uproot' }, paused: true })
    expect(JSON.stringify(performance.inspect())).toBe(held)
    clock = 1
    run(performance, 0.05, { values: { ...loud, pattern: 'uproot' } })
    // The walked roots go home with the seek.
    expect(Math.max(...performance.pose.rootAnchor.map(Math.abs))).toBeLessThan(0.1)
  })

  it('lets Auto Performance follow the music: a drop attacks, silence sleeps', () => {
    const values = { 'auto-performance': true }
    const performance = started(values)
    hit(performance, 'drop', values)
    expect(performance.phase).toBe('drop')
    expect(['claw', 'lunge', 'frenzy']).toContain(performance.pattern)
    run(performance, 4, { values: { ...values, energy: 0, bass: 0, mid: 0 } })
    expect([performance.phase, performance.pattern]).toEqual(['intro', 'sentinel'])
  })

  it('does nothing to the music with reactivity zeroed signals', () => {
    const performance = new HollowkingPerformance(); clock = 0
    run(performance, 4, { values: { pattern: 'claw', reactivity: 0 } })
    expect([performance.attacks, performance.lunges, performance.impacts.length]).toEqual([0, 0, 0])
  })
})

describe('HOLLOWKING scene', () => {
  it('fits the whole creature, antlers included, in every view but the face close-up', () => {
    const parent = new THREE.Group(), scene = new HollowkingScene({ THREE } as never, parent)
    scene.apply(new HollowkingPerformance(), 'high')
    parent.updateMatrixWorld(true)
    const points: THREE.Vector3[] = []
    scene.entity.root.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const position = mesh.geometry.getAttribute('position')
      for (let i = 0; i < position.count; i += 7) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
    })
    for (const key of HOLLOWKING_VIEW_KEYS.filter(k => k !== 'face')) {
      const view = HOLLOWKING_VIEWS[key], camera = new THREE.PerspectiveCamera(view.fovDegrees, 16 / 9, 0.3, 260)
      camera.position.set(...(view.position as [number, number, number]))
      camera.lookAt(new THREE.Vector3(...view.target))
      camera.updateMatrixWorld()
      const projected = points.map(point => point.clone().project(camera))
      expect(Math.max(...projected.map(p => p.y)), key).toBeLessThan(0.93)
      expect(Math.max(...projected.map(p => Math.abs(p.x))), key).toBeLessThan(0.8)
    }
    scene.dispose()
  })

  it('builds within budget, poses every pattern with finite transforms, keeps planted roots anchored and disposes', () => {
    const parent = new THREE.Group()
    const scene = new HollowkingScene({ THREE } as never, parent)
    /** Where each root's tip is in the world. */
    const tips = () => parent.getObjectByName('hollowking-clearing')!.children
      .filter(o => o.name.startsWith('hollowking-root-'))
      .map(root => {
        const geometry = (root.children[0] as THREE.Mesh).geometry
        geometry.computeBoundingBox()
        root.updateMatrixWorld(true)
        return root.localToWorld(new THREE.Vector3(0, -1.05, geometry.boundingBox!.max.z))
      })
    for (const { value } of HOLLOWKING_PATTERNS) {
      const performance = started({ pattern: value })
      scene.apply(performance, 'high')
      parent.updateMatrixWorld(true)
      parent.traverse(o => expect(o.matrixWorld.elements.every(Number.isFinite), value).toBe(true))
      // The wrists stay in front of the trunk and above the floor.
      for (const wrist of scene.entity.wrists) { expect(wrist.z).toBeGreaterThan(0.3); expect(wrist.y).toBeGreaterThan(0) }
    }
    // A lunge stretches the roots; the tips stay where they were planted.
    const performance = started({ pattern: 'claw' })
    scene.apply(performance, 'high')
    const before = tips()
    hit(performance, 'drop', { pattern: 'claw' })
    run(performance, 0.9, { values: { ...loud, pattern: 'claw' } })
    expect(performance.pose.advance).toBeGreaterThan(1.5)
    scene.apply(performance, 'high')
    expect(before).toHaveLength(8)
    tips().forEach((tip, i) => expect(tip.distanceTo(before[i]!), `root ${i}`).toBeLessThan(0.1))
    scene.apply(performance, 'high')
    const high = scene.triangles()
    scene.apply(performance, 'low')
    expect(scene.triangles()).toBeLessThan(high)
    expect(scene.entity.triangles()).toBeLessThan(200_000)
    expect(high).toBeLessThan(1_200_000)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
    console.log('triangles', { high, entity: scene.entity.triangles() })
  })
})
