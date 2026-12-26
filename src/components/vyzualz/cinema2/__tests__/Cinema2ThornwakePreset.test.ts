import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { woodlandSightClearance } from '../modules/blackbloom/BlackbloomForest'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  THORNWAKE_CAMERA_BOUNDS, THORNWAKE_PATTERNS, THORNWAKE_SEED, THORNWAKE_VIEW_KEYS, THORNWAKE_VIEWS, thornwakeGroundHeight,
} from '../modules/thornwake/ThornwakeDomain'
import { THORNWAKE_MUSICAL_AUTHORING } from '../modules/thornwake/ThornwakeMusicalAuthoring'
import { ThornwakePerformance } from '../modules/thornwake/ThornwakePerformance'
import { ThornwakeScene } from '../modules/thornwake/ThornwakeScene'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_THORNWAKE_PRESET_MANIFEST as manifest } from '../presets/Cinema2ThornwakePreset'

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
const run = (performance: ThornwakePerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.025); i++) { clock = Math.round((clock + 0.025) * 1000) / 1000; performance.update(context(options)) }
}
const loud = { energy: 0.6, bass: 0.65, mid: 0.5 }
const started = (values: Record<string, unknown> = {}) => { const performance = new ThornwakePerformance(); clock = 0; run(performance, 2, { values: { ...loud, ...values } }); return performance }
/** A hit is the rise of the signal: one frame up, then back down. */
const hit = (performance: ThornwakePerformance, signal: 'kick' | 'snare' | 'drop', values: Record<string, unknown> = {}) => {
  run(performance, 0.025, { values: { ...loud, ...values, [signal]: 0.8 } })
  run(performance, 0.025, { values: { ...loud, ...values } })
}
const label = (name: string) => manifest.parameters!.find(p => p.label === name)!
const average = (values: Float32Array) => values.reduce((sum, n) => sum + n, 0) / values.length
/** Each claw's reach: the mean of its four roots. */
const claws = (performance: ThornwakePerformance) => [average(performance.pose.strike.slice(0, 4)), average(performance.pose.strike.slice(4))] as const

describe('THORNWAKE manifest', () => {
  it('compiles cleanly with the shared control contract, five views and the seven patterns', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Camera View').options).toHaveLength(5)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(THORNWAKE_VIEW_KEYS)
    expect(label('Pattern').options!.map(o => o.label)).toEqual(['Seed Dormancy', 'Heartbeat', 'Alternating Claws', 'Thorn Volley', 'Sap Convergence', 'Seed Rupture', 'Constrict & Reset'])
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(THORNWAKE_MUSICAL_AUTHORING)).toBe(true)
  })

  it('keeps every view inside the camera bounds and every tree off its line of sight', () => {
    for (const view of THORNWAKE_VIEW_KEYS) {
      const { position } = THORNWAKE_VIEWS[view]
      position.forEach((value, i) => { expect(value).toBeGreaterThanOrEqual(THORNWAKE_CAMERA_BOUNDS.min[i]!); expect(value).toBeLessThanOrEqual(THORNWAKE_CAMERA_BOUNDS.max[i]!) })
      expect(position[1]).toBeGreaterThan(thornwakeGroundHeight(position[0], position[2]) + 0.5)
      expect(woodlandSightClearance(THORNWAKE_VIEW_KEYS.map(k => THORNWAKE_VIEWS[k].position), position[0] / 2, position[2] / 2)).toBeLessThan(0.01)
    }
  })
})

describe('THORNWAKE performance', () => {
  it('strikes left and right claws on alternate kicks and recoils', () => {
    const performance = started({ pattern: 'claws' })
    const rest = claws(performance)
    hit(performance, 'kick', { pattern: 'claws' })
    run(performance, 0.125, { values: { ...loud, pattern: 'claws' } })
    expect(performance.strikes).toBe(1)
    expect(claws(performance)[0]).toBeGreaterThan(rest[0] + 0.3)
    expect(claws(performance)[1]).toBeLessThan(rest[1] + 0.2)
    run(performance, 0.6, { values: { ...loud, pattern: 'claws' } })
    expect(claws(performance)[0]).toBeLessThan(rest[0] + 0.2)
    hit(performance, 'kick', { pattern: 'claws' })
    run(performance, 0.125, { values: { ...loud, pattern: 'claws' } })
    expect(claws(performance)[1]).toBeGreaterThan(rest[1] + 0.3)

    const dormant = started({ pattern: 'dormancy' })
    hit(dormant, 'kick', { pattern: 'dormancy' })
    expect([dormant.strikes, dormant.level]).toEqual([0, 1])
  })

  it('ruptures only on structure, opens the ribs in two waves, and the ladder caps it', () => {
    const performance = started({ pattern: 'claws' })
    for (let i = 0; i < 6; i++) { hit(performance, 'kick', { pattern: 'claws', energy: 1, bass: 1 }); run(performance, 0.45, { values: { pattern: 'claws', energy: 1, bass: 1 } }) }
    expect([performance.ruptures, performance.level]).toEqual([0, 4])
    hit(performance, 'drop', { pattern: 'claws' })
    expect([performance.ruptures, performance.level]).toEqual([1, 5])
    // Eight seconds long at 120 BPM: the even ribs lead the odd ones.
    run(performance, 1.2, { values: { ...loud, pattern: 'claws' } })
    expect(performance.pose.ribs[0]!).toBeGreaterThan(performance.pose.ribs[1]! + 0.1)
    run(performance, 2, { values: { ...loud, pattern: 'claws' } })
    expect(average(performance.pose.ribs)).toBeGreaterThan(0.6)
    expect(claws(performance)[0]).toBeLessThan(-0.5)
    run(performance, 6, { values: { ...loud, pattern: 'claws' } })
    expect(average(performance.pose.ribs)).toBeLessThan(0.3)

    const capped = started({ pattern: 'claws', 'trigger-ladder': '1' })
    hit(capped, 'kick', { pattern: 'claws', 'trigger-ladder': '1' })
    hit(capped, 'drop', { pattern: 'claws', 'trigger-ladder': '1' })
    expect([capped.strikes, capped.ruptures, capped.volleys]).toEqual([0, 0, 0])
  })

  it('bursts thorns and twitches the ribs on a snare, and runs the lanes in Thorn Volley', () => {
    const performance = started({ pattern: 'claws' })
    const shut = average(performance.pose.ribs)
    hit(performance, 'snare', { pattern: 'claws' })
    run(performance, 0.075, { values: { ...loud, pattern: 'claws' } })
    expect(Math.max(...performance.pose.thorns)).toBeGreaterThan(0.4)
    expect(average(performance.pose.ribs)).toBeGreaterThan(shut + 0.1)

    const volley = started({ pattern: 'volley' })
    const before = volley.volleys
    run(volley, 2, { values: { ...loud, pattern: 'volley' } })
    expect(volley.volleys - before).toBe(4)
  })

  it('opens the seed over two bars in Sap Convergence and sends sap inward', () => {
    const performance = started({ pattern: 'convergence' })
    let widest = 0, fronts = 0
    for (let i = 0; i < 200; i++) {
      run(performance, 0.025, { values: { ...loud, pattern: 'convergence' } })
      widest = Math.max(widest, average(performance.pose.ribs))
      fronts = Math.max(fronts, performance.pose.waves[1]!)
    }
    expect(widest).toBeGreaterThan(0.45)
    expect(fronts).toBeGreaterThan(0.5)
  })

  it('holds a different shape in every pattern, freezes on pause and resets on a seek', () => {
    const shapes = THORNWAKE_PATTERNS.map(({ value }) => {
      const performance = started({ pattern: value })
      run(performance, 2.5, { values: { ...loud, pattern: value } })
      expect(performance.pattern).toBe(value)
      return [claws(performance)[0], average(performance.pose.ribs), performance.pose.glow, performance.pose.curl[0]!].map(n => n.toFixed(1)).join(',')
    })
    expect(new Set(shapes).size).toBeGreaterThanOrEqual(6)

    const performance = started({ pattern: 'claws' })
    hit(performance, 'kick', { pattern: 'claws' })
    run(performance, 0.1, { values: { pattern: 'claws' }, paused: true })
    const held = JSON.stringify(performance.inspect())
    run(performance, 2, { values: { pattern: 'claws' }, paused: true })
    expect(JSON.stringify(performance.inspect())).toBe(held)
    clock = 1
    run(performance, 0.025, { values: { ...loud, pattern: 'claws' } })
    expect([performance.strikes, performance.sparks.length]).toEqual([0, 0])
  })

  it('lets Auto Performance follow the music: a drop attacks, silence puts the seed to sleep', () => {
    const values = { 'auto-performance': true }
    const performance = started(values)
    hit(performance, 'drop', values)
    expect(performance.phase).toBe('drop')
    expect(['claws', 'volley']).toContain(performance.pattern)
    expect(performance.ruptures).toBe(1)
    run(performance, 9, { values: { ...values, energy: 0, bass: 0, mid: 0 } })
    expect([performance.phase, performance.pattern]).toEqual(['intro', 'dormancy'])
  })

  it('waits for the grid only when the next line is within 45 ms', () => {
    const strikeAt = (quantize: string, lead: number) => {
      const performance = started({ pattern: 'claws', quantize })
      // Run up to just short of a beat line, then hit.
      run(performance, 0.5 - lead, { values: { ...loud, pattern: 'claws', quantize } })
      hit(performance, 'kick', { pattern: 'claws', quantize })
      return claws(performance)[0]
    }
    expect(strikeAt('beat', 0.05)).toBeLessThanOrEqual(strikeAt('off', 0.05))
    expect(strikeAt('beat', 0.25)).toBeCloseTo(strikeAt('off', 0.25), 5)
  })

  it('does nothing to the music with reactivity zeroed signals', () => {
    const performance = new ThornwakePerformance(); clock = 0
    run(performance, 4, { values: { pattern: 'volley', reactivity: 0 } })
    expect([performance.strikes, performance.ruptures, performance.sparks.length]).toEqual([0, 0, 0])
  })
})

describe('THORNWAKE scene', () => {
  const posed = (pattern: string) => {
    const performance = started({ pattern })
    run(performance, 1.5, { values: { ...loud, pattern } })
    return performance
  }
  const visit = (mesh: THREE.Mesh, stride: number, each: (point: THREE.Vector3) => void) => {
    const position = mesh.geometry.getAttribute('position')
    for (let i = 0; i < position.count; i += stride) each(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
  }

  it('keeps both claws and the seed framed in every view but the close-up', () => {
    const parent = new THREE.Group(), scene = new ThornwakeScene({ THREE } as never, parent)
    const open = started({ pattern: 'claws' })
    hit(open, 'drop', { pattern: 'claws' })
    run(open, 3, { values: { ...loud, pattern: 'claws' } })
    for (const look of [posed('claws'), posed('constrict'), open]) {
      scene.apply(look, 'high')
      parent.updateMatrixWorld(true)
      const points: THREE.Vector3[] = []
      for (let n = 0; n < 8; n++) visit(parent.getObjectByName(`thornwake-claw-${n}`) as THREE.Mesh, 5, p => { if (p.y > 0.5) points.push(p) })
      for (const key of THORNWAKE_VIEW_KEYS.filter(k => k !== 'seed')) {
        const view = THORNWAKE_VIEWS[key], camera = new THREE.PerspectiveCamera(view.fovDegrees, 16 / 9, 0.3, 260)
        camera.position.set(...(view.position as unknown as [number, number, number]))
        camera.lookAt(new THREE.Vector3(...view.target))
        camera.updateMatrixWorld()
        const projected = points.map(point => point.clone().project(camera))
        expect(Math.max(...projected.map(p => Math.abs(p.y))), key).toBeLessThan(0.97)
        expect(Math.max(...projected.map(p => Math.abs(p.x))), key).toBeLessThan(0.93)
      }
    }
    scene.dispose()
  })

  it('never lets a root into the seed, at any pose', () => {
    const parent = new THREE.Group(), scene = new ThornwakeScene({ THREE } as never, parent)
    const performance = posed('claws')
    for (const [strike, curl, open] of [[1, 1, 0], [1, 1, 1], [0, 1, 1], [-1, 0, 1], [1, 0, 0.5]] as const) {
      performance.pose.strike.fill(strike); performance.pose.curl.fill(curl); performance.pose.ribs.fill(open); performance.pose.reach = 1.8 * 1.15
      scene.apply(performance, 'high')
      parent.updateMatrixWorld(true)
      const centre = THORNWAKE_SEED.y + performance.pose.lift
      let nearest = Infinity
      for (const claw of scene.roots.claws) {
        for (const point of claw.body.points) {
          nearest = Math.min(nearest, Math.hypot(point.x / THORNWAKE_SEED.rx, (point.y - centre) / THORNWAKE_SEED.ry, point.z / THORNWAKE_SEED.rz))
        }
      }
      expect(nearest, `${strike},${curl},${open}`).toBeGreaterThan(1.05)
      // And no rib reaches a root's centre line.
      let tightest = Infinity
      for (const rib of scene.seed.ribs) for (const mesh of rib.children as THREE.Mesh[]) visit(mesh, 7, p => {
        for (const claw of scene.roots.claws) for (let i = 20; i < claw.body.points.length; i += 2) tightest = Math.min(tightest, p.distanceTo(claw.body.points[i]!))
      })
      expect(tightest, `${strike},${curl},${open}`).toBeGreaterThan(0.12)
    }
    scene.dispose()
  })

  it('opens the carapace outward', () => {
    const parent = new THREE.Group(), scene = new ThornwakeScene({ THREE } as never, parent)
    const performance = posed('claws')
    const spread = (open: number) => {
      performance.pose.ribs.fill(open); performance.pose.yaw = 0; performance.pose.pulse = 0
      scene.apply(performance, 'high')
      parent.updateMatrixWorld(true)
      let widest = 0
      for (const rib of scene.seed.ribs) visit(rib.children[0] as THREE.Mesh, 1, p => { widest = Math.max(widest, Math.hypot(p.x, p.z)) })
      return widest
    }
    const shut = spread(0)
    expect(shut).toBeLessThan(1.9)
    expect(spread(1)).toBeGreaterThan(shut + 1.2)
    scene.dispose()
  })

  it('builds within budget, poses every pattern with finite geometry and disposes', () => {
    const parent = new THREE.Group()
    const scene = new ThornwakeScene({ THREE } as never, parent)
    for (const { value } of THORNWAKE_PATTERNS) {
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
    expect(scene.heroTriangles()).toBeLessThan(130_000)
    expect(high).toBeLessThan(750_000)
    scene.apply(new ThornwakePerformance(), 'low')
    expect(scene.triangles()).toBeLessThan(high)
    console.log('triangles', { high, low: scene.triangles(), hero: scene.heroTriangles() })
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
