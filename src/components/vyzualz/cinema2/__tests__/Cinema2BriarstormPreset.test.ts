import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { woodlandSightClearance } from '../modules/blackbloom/BlackbloomForest'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  BRIARSTORM_CAMERA_BOUNDS, BRIARSTORM_PATTERNS, BRIARSTORM_VIEW_KEYS, BRIARSTORM_VIEWS, BRIARSTORM_VINES, briarstormGroundHeight,
} from '../modules/briarstorm/BriarstormDomain'
import { BRIARSTORM_MUSICAL_AUTHORING } from '../modules/briarstorm/BriarstormMusicalAuthoring'
import { BriarstormPerformance } from '../modules/briarstorm/BriarstormPerformance'
import { BriarstormScene } from '../modules/briarstorm/BriarstormScene'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_BRIARSTORM_PRESET_MANIFEST as manifest } from '../presets/Cinema2BriarstormPreset'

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
const run = (performance: BriarstormPerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.025); i++) { clock = Math.round((clock + 0.025) * 1000) / 1000; performance.update(context(options)) }
}
const loud = { energy: 0.6, bass: 0.65, mid: 0.5 }
const started = (values: Record<string, unknown> = {}) => { const performance = new BriarstormPerformance(); clock = 0; run(performance, 2, { values: { ...loud, ...values } }); return performance }
/** A hit is the rise of the signal: one frame up, then back down. */
const hit = (performance: BriarstormPerformance, signal: 'kick' | 'snare' | 'drop', values: Record<string, unknown> = {}) => {
  run(performance, 0.025, { values: { ...loud, ...values, [signal]: 0.8 } })
  run(performance, 0.025, { values: { ...loud, ...values } })
}
const label = (name: string) => manifest.parameters!.find(p => p.label === name)!
const average = (values: Float32Array) => values.reduce((sum, n) => sum + n, 0) / values.length

describe('BRIARSTORM manifest', () => {
  it('compiles cleanly with the shared control contract, five views and the seven patterns', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Camera View').options).toHaveLength(5)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(BRIARSTORM_VIEW_KEYS)
    expect(label('Pattern').options!.map(o => o.label)).toEqual(['Dormant Forest', 'Cross Slash', 'Thorn Volley', 'Triple Lash', 'Ground Uprising', 'Forest Closure', 'Aftershock Drift'])
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(BRIARSTORM_MUSICAL_AUTHORING)).toBe(true)
  })

  it('keeps every view inside the camera bounds and every tree off its line of sight', () => {
    for (const view of BRIARSTORM_VIEW_KEYS) {
      const { position } = BRIARSTORM_VIEWS[view]
      position.forEach((value, i) => { expect(value).toBeGreaterThanOrEqual(BRIARSTORM_CAMERA_BOUNDS.min[i]!); expect(value).toBeLessThanOrEqual(BRIARSTORM_CAMERA_BOUNDS.max[i]!) })
      expect(position[1]).toBeGreaterThan(briarstormGroundHeight(position[0], position[2]) + 0.5)
      expect(woodlandSightClearance(BRIARSTORM_VIEW_KEYS.map(k => BRIARSTORM_VIEWS[k].position), position[0] / 2, position[2] / 2)).toBeLessThan(0.01)
    }
  })
})

describe('BRIARSTORM performance', () => {
  it('slashes left and right front vines on alternate kicks, with a gap after the recoil', () => {
    const performance = started({ pattern: 'cross' })
    hit(performance, 'kick', { pattern: 'cross' })
    run(performance, 0.05, { values: { ...loud, pattern: 'cross' } })
    expect(performance.strikes).toBe(1)
    expect(performance.pose.strike[0]!).toBeGreaterThan(0.4)
    expect(Math.abs(performance.pose.strike[1]!)).toBeLessThan(0.05)
    run(performance, 0.6, { values: { ...loud, pattern: 'cross' } })
    expect(performance.pose.strike[0]!).toBeCloseTo(0, 5)
    hit(performance, 'kick', { pattern: 'cross' })
    run(performance, 0.05, { values: { ...loud, pattern: 'cross' } })
    expect(performance.pose.strike[1]!).toBeGreaterThan(0.4)

    const dormant = started({ pattern: 'dormant' })
    hit(dormant, 'kick', { pattern: 'dormant' })
    expect([dormant.strikes, dormant.level]).toEqual([0, 1])
  })

  it('closes the forest only on structure, rear first and front first out, and the ladder caps it', () => {
    const performance = started({ pattern: 'cross' })
    for (let i = 0; i < 6; i++) { hit(performance, 'kick', { pattern: 'cross', energy: 1, bass: 1 }); run(performance, 0.45, { values: { pattern: 'cross', energy: 1, bass: 1 } }) }
    expect([performance.closures, performance.level]).toEqual([0, 4])
    hit(performance, 'drop', { pattern: 'cross' })
    expect([performance.closures, performance.level]).toEqual([1, 5])
    run(performance, 1, { values: { ...loud, pattern: 'cross' } })
    expect(performance.pose.close[4]!).toBeGreaterThan(performance.pose.close[0]! + 0.4)
    run(performance, 2, { values: { ...loud, pattern: 'cross' } })
    expect(average(performance.pose.close)).toBeGreaterThan(0.8)
    expect(performance.pose.splinters.length + performance.sparks.length).toBeGreaterThan(0)
    // Eight seconds long at 120 BPM.
    run(performance, 3, { values: { ...loud, pattern: 'cross' } })
    expect(performance.pose.close[0]!).toBeLessThan(performance.pose.close[4]!)
    run(performance, 2, { values: { ...loud, pattern: 'cross' } })
    expect(average(performance.pose.close)).toBe(0)

    const capped = started({ pattern: 'cross', 'trigger-ladder': '1' })
    hit(capped, 'kick', { pattern: 'cross', 'trigger-ladder': '1' })
    hit(capped, 'drop', { pattern: 'cross', 'trigger-ladder': '1' })
    expect([capped.strikes, capped.closures, capped.volleys]).toEqual([0, 0, 0])
  })

  it('rakes the hooks and throws splinters on a snare', () => {
    const performance = started({ pattern: 'cross' })
    const tilt = performance.pose.thornTilt
    hit(performance, 'snare', { pattern: 'cross' })
    expect(performance.pose.thornTilt).toBeGreaterThan(tilt + 0.1)
    expect(performance.pose.splinters[0]!.count).toBeGreaterThanOrEqual(8)
    expect(performance.strikes).toBe(0)
  })

  it('runs three groups in turn in Triple Lash, and lanes of thorns in Ground Uprising', () => {
    const lash = started({ pattern: 'lash' })
    const before = lash.strikes, struck = new Set<number>()
    for (let i = 0; i < 80; i++) {
      run(lash, 0.025, { values: { ...loud, pattern: 'lash' } })
      lash.pose.strike.forEach((value, g) => { if (value > 0.3) struck.add(g) })
    }
    // Four beats of eighth notes, less the one left open.
    expect(lash.strikes - before).toBe(7)
    expect([...struck].sort()).toEqual([0, 3, 4])

    const uprising = started({ pattern: 'uprising' })
    const volleys = uprising.volleys
    let tallest = 0
    for (let i = 0; i < 80; i++) { run(uprising, 0.025, { values: { ...loud, pattern: 'uprising' } }); tallest = Math.max(tallest, ...uprising.pose.thorns) }
    expect(uprising.volleys - volleys).toBe(4)
    expect(tallest).toBeGreaterThan(0.9)
    expect(uprising.pose.lift[0]!).toBeGreaterThan(0.2)
  })

  it('answers with the chosen Group Alternation', () => {
    const values = { pattern: 'lash', alternation: 'opposing', energy: 0.25, bass: 1 }
    const performance = started(values)
    hit(performance, 'kick', values)
    run(performance, 0.05, { values: { ...loud, ...values } })
    expect(Math.min(performance.pose.strike[0]!, performance.pose.strike[1]!)).toBeGreaterThan(0.3)
  })

  it('holds a different shape in every pattern, freezes on pause and resets on a seek', () => {
    const shapes = BRIARSTORM_PATTERNS.map(({ value }) => {
      const performance = started({ pattern: value })
      run(performance, 2.5, { values: { ...loud, pattern: value } })
      expect(performance.pattern).toBe(value)
      return [average(performance.pose.close), performance.pose.curl, performance.pose.glow, performance.pose.sap, performance.pose.lift[0]!].map(n => n.toFixed(2)).join(',')
    })
    expect(new Set(shapes).size).toBe(7)

    const performance = started({ pattern: 'cross' })
    hit(performance, 'kick', { pattern: 'cross' })
    run(performance, 0.1, { values: { pattern: 'cross' }, paused: true })
    const held = JSON.stringify(performance.inspect())
    run(performance, 2, { values: { pattern: 'cross' }, paused: true })
    expect(JSON.stringify(performance.inspect())).toBe(held)
    clock = 1
    run(performance, 0.025, { values: { ...loud, pattern: 'cross' } })
    expect([performance.strikes, performance.sparks.length]).toEqual([0, 0])
  })

  it('lets Auto Performance follow the music: a drop attacks, silence puts the forest to sleep', () => {
    const values = { 'auto-performance': true }
    const performance = started(values)
    hit(performance, 'drop', values)
    expect(performance.phase).toBe('drop')
    expect(['cross', 'lash']).toContain(performance.pattern)
    expect(performance.closures).toBe(1)
    run(performance, 9, { values: { ...values, energy: 0, bass: 0, mid: 0 } })
    expect([performance.phase, performance.pattern]).toEqual(['intro', 'dormant'])
  })

  it('waits for the grid only when the next line is within 45 ms', () => {
    const strikeAt = (quantize: string, lead: number) => {
      const performance = started({ pattern: 'cross', quantize })
      // Run up to just short of a beat line, then hit.
      run(performance, 0.5 - lead, { values: { ...loud, pattern: 'cross', quantize } })
      hit(performance, 'kick', { pattern: 'cross', quantize })
      run(performance, 0.025, { values: { ...loud, pattern: 'cross', quantize } })
      return performance.pose.strike[0]!
    }
    expect(strikeAt('beat', 0.05)).toBeLessThanOrEqual(strikeAt('off', 0.05))
    expect(strikeAt('beat', 0.25)).toBeCloseTo(strikeAt('off', 0.25), 5)
  })

  it('does nothing to the music with reactivity zeroed signals', () => {
    const performance = new BriarstormPerformance(); clock = 0
    run(performance, 4, { values: { pattern: 'volley', reactivity: 0 } })
    expect([performance.strikes, performance.closures, performance.sparks.length]).toEqual([0, 0, 0])
  })
})

describe('BRIARSTORM scene', () => {
  const posed = (pattern: string) => {
    const performance = started({ pattern })
    run(performance, 1.5, { values: { ...loud, pattern } })
    return performance
  }

  it('roots every vine in the ground and never reaches a camera, at any pose', () => {
    const parent = new THREE.Group(), scene = new BriarstormScene({ THREE } as never, parent)
    const performance = posed('cross')
    for (const [strike, close, curl, flex, twist] of [[1, 0, 0, 1.6, 0.4], [1, 1.5, 0, 1.6, -0.4], [0, 1.5, 0, 0.6, 0], [-0.14, 0, 1, 1.6, 0.4], [1, 1.5, 0, 0.6, 0.4]] as const) {
      performance.pose.strike.fill(strike); performance.pose.close.fill(close); performance.pose.curl = curl
      performance.pose.flex = flex; performance.pose.twist = twist; performance.pose.reach = 1.25 * 1.2
      scene.apply(performance, 'high')
      let nearest = Infinity
      for (const vine of scene.vines.vines) {
        expect(vine.body.points[0]!.y).toBeLessThan(0)
        vine.body.points.forEach((point, i) => {
          const radius = vine.body.radiusAt(i / (vine.body.points.length - 1))
          for (const key of BRIARSTORM_VIEW_KEYS) nearest = Math.min(nearest, point.distanceTo(new THREE.Vector3(...BRIARSTORM_VIEWS[key].position)) - radius)
          if (i > vine.body.points.length / 2) expect(point.y).toBeGreaterThan(-0.1)
        })
      }
      expect(nearest, `${strike},${close},${curl},${flex},${twist}`).toBeGreaterThan(2.5)
    }
    scene.dispose()
  })

  it('spreads the tangle across the whole width of the wide views', () => {
    const parent = new THREE.Group(), scene = new BriarstormScene({ THREE } as never, parent)
    for (const look of [posed('cross'), posed('dormant'), posed('lash')]) {
      scene.apply(look, 'high')
      for (const key of BRIARSTORM_VIEW_KEYS.filter(k => k !== 'thorn')) {
        const view = BRIARSTORM_VIEWS[key], camera = new THREE.PerspectiveCamera(view.fovDegrees, 16 / 9, 0.3, 260)
        camera.position.set(...(view.position as unknown as [number, number, number]))
        camera.lookAt(new THREE.Vector3(...view.target))
        camera.updateMatrixWorld()
        const projected = scene.vines.vines.flatMap(vine => vine.body.points.filter(p => p.y > 0.3).map(p => p.clone().project(camera)))
        const framed = projected.filter(p => Math.abs(p.x) < 1 && Math.abs(p.y) < 1)
        expect(framed.length / projected.length, key).toBeGreaterThan(0.8)
        expect(Math.min(...framed.map(p => p.x)), key).toBeLessThan(-0.55)
        expect(Math.max(...framed.map(p => p.x)), key).toBeGreaterThan(0.55)
      }
    }
    scene.dispose()
  })

  it('wraps every view in briers, leaving the middle open, on wide and tall stages', () => {
    const scene = new BriarstormScene({ THREE } as never, new THREE.Group())
    expect(scene.wrap.mesh.visible).toBe(false)
    const position = scene.wrap.mesh.geometry.getAttribute('position'), at = new THREE.Vector3()
    for (const aspect of [16 / 9, 21 / 9, 9 / 16]) for (const key of BRIARSTORM_VIEW_KEYS) {
      const view = BRIARSTORM_VIEWS[key], camera = new THREE.PerspectiveCamera(view.fovDegrees, aspect, 0.3, 260)
      camera.position.set(...(view.position as unknown as [number, number, number]))
      camera.lookAt(new THREE.Vector3(...view.target))
      camera.updateMatrixWorld()
      scene.prepare({ shadowMap: {} } as never, new THREE.Scene(), camera)
      scene.wrap.mesh.updateMatrixWorld()
      expect(scene.wrap.mesh.visible).toBe(true)
      // Twelve cells round the edge of the picture, each with briers in it.
      const rim = new Set<string>()
      let middle = 0
      for (let i = 0; i < position.count; i++) {
        at.fromBufferAttribute(position, i).applyMatrix4(scene.wrap.mesh.matrixWorld).project(camera)
        const x = Math.abs(at.x), y = Math.abs(at.y)
        if (x > 1 || y > 1) continue
        if (Math.max(x, y) < 0.35) middle++
        else if (Math.max(x, y) > 0.8) rim.add(`${Math.min(3, Math.floor((at.x + 1) * 2))},${Math.min(3, Math.floor((at.y + 1) * 2))}`)
      }
      expect(rim.size, `${key} ${aspect}`).toBe(12)
      expect(middle, `${key} ${aspect}`).toBe(0)
    }
    scene.dispose()
  })

  it('builds within budget, poses every pattern with finite geometry and disposes', () => {
    const parent = new THREE.Group()
    const scene = new BriarstormScene({ THREE } as never, parent)
    expect(scene.vines.vines).toHaveLength(BRIARSTORM_VINES)
    for (const { value } of BRIARSTORM_PATTERNS) {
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
    expect(scene.vines.triangles()).toBeLessThan(130_000)
    expect(high).toBeLessThan(750_000)
    scene.apply(new BriarstormPerformance(), 'low')
    expect(scene.triangles()).toBeLessThan(high)
    console.log('triangles', { high, low: scene.triangles(), hero: scene.vines.triangles() })
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
