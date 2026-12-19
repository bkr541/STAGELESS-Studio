import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_THUNDER_GOD_PRESET_MANIFEST as manifest } from '../presets/Cinema2ThunderGodPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  TG_ALTAR_TOP, TG_CAMERA_BOUNDS, TG_HAMMER_MIN_LIFT, TG_PILLAR_CLEARANCE, TG_PILLAR_LAYOUT, THUNDER_GOD_PATTERNS, THUNDER_GOD_TOUR,
  THUNDER_GOD_VIEWS, thunderGodStorm, type ThunderGodStormInput, type ThunderGodVec,
} from '../modules/thunderGod/ThunderGodDomain'
import { ThunderGodPerformance } from '../modules/thunderGod/ThunderGodPerformance'
import { ThunderGodScene } from '../modules/thunderGod/ThunderGodScene'
import { THUNDER_GOD_MUSICAL_AUTHORING } from '../modules/thunderGod/ThunderGodMusicalAuthoring'

const input: ThunderGodStormInput = {
  pattern: 'stormheart', beat: 1.3, bass: 0, mid: 0.3, high: 0.5, energy: 0.6, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0,
  bar: 0, phrase: 0, drop: 0, section: 0, hasRhythm: true, engage: 1,
}
const storm = (patch: Partial<ThunderGodStormInput>) => thunderGodStorm({ ...input, ...patch })

interface Options { time: number; values?: Record<string, unknown>; playing?: boolean; paused?: boolean; present?: boolean; kick?: string; revision?: number }
function context({ time, values = {}, playing = true, paused = false, present = true, kick, revision = 0 }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: 0.1, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { upstream: { sourceId: 'file', trackId: 'track', timeSec: time }, discontinuity: { generation: 0 }, rhythm: { kick: kick ? { id: kick, strength: 1 } : null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: present, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: time, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
const run = (performance: ThunderGodPerformance, from: number, to: number, options: Omit<Options, 'time'> = {}) => {
  for (let time = from; time <= to + 1e-6; time += 0.1) performance.update(context({ time, ...options }))
}

describe('THUNDER GOD manifest', () => {
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
    expect(byLabel('Pattern').options).toHaveLength(6)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(byLabel('Trigger').options).toHaveLength(11)
    expect(byLabel('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'thunder-god-pattern-change', value: true }])
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(byLabel('Lightning').defaultValue).toBe(1)
    expect(byLabel('Sky Flashes').defaultValue).toBe(1)
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette')).toHaveLength(5)
    expect(manifest.parameters!.some(p => /motion safety/i.test(p.label ?? ''))).toBe(false)
    expect(validMusicalAuthoring(THUNDER_GOD_MUSICAL_AUTHORING)).toBe(true)
    // Palette and signal keys never share a module parameter.
    const keys = Object.keys(manifest.modules![0]!.parameterBindings!)
    expect(keys).not.toContain('energy')
    expect(keys).toContain('energy-color')
  })
})

describe('THUNDER GOD storm field', () => {
  it('gives six patterns that are different programs', () => {
    const shapes = THUNDER_GOD_PATTERNS.map(({ value }) => {
      const s = storm({ pattern: value })
      return JSON.stringify([...s.pillar, ...s.arc, ...s.ring, ...s.lobes].map(v => v.toFixed(2)))
    })
    expect(new Set(shapes).size).toBe(6)
  })
  it('darkens when idle and answers kick and snare on opposite sides', () => {
    const idle = storm({ engage: 0, kick: 1, drop: 1 })
    expect(Math.max(...idle.arc, idle.skyArc, idle.headArc, idle.altarArc, idle.skyFlash)).toBe(0)
    expect(Math.max(...idle.pillar, ...idle.ring)).toBeLessThan(0.15)
    const kicked = storm({ pattern: 'counter-strike', kick: 1 }), snared = storm({ pattern: 'counter-strike', snare: 1 })
    for (const pillar of TG_PILLAR_LAYOUT) {
      expect(kicked.arc[pillar.index]! > 0.5).toBe(pillar.side < 0)
      expect(snared.arc[pillar.index]! > 0.5).toBe(pillar.side > 0)
    }
    const drop = storm({ drop: 1 })
    expect(Math.min(...drop.arc)).toBeGreaterThan(0.9)
  })
  it('keeps the hammer above the altar and the authored cameras clear of the monoliths', () => {
    for (const view of Object.values(THUNDER_GOD_VIEWS)) check(view.position)
    THUNDER_GOD_TOUR.slice(1).forEach((to, i) => {
      const from = THUNDER_GOD_TOUR[i]!
      for (let t = 0; t <= 1; t += 0.05) check([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t])
    })
    function check(p: ThunderGodVec) {
      for (let axis = 0; axis < 3; axis++) {
        expect(p[axis]).toBeGreaterThanOrEqual(TG_CAMERA_BOUNDS.min[axis]!)
        expect(p[axis]).toBeLessThanOrEqual(TG_CAMERA_BOUNDS.max[axis]!)
      }
      for (const pillar of TG_PILLAR_LAYOUT) expect(Math.hypot(p[0] - pillar.x, p[2] - pillar.z)).toBeGreaterThan(TG_PILLAR_CLEARANCE + 0.5)
    }
  })
})

describe('THUNDER GOD performance', () => {
  const sample = () => 0.5
  it('is dark without a source, engages while playing, holds on pause and resets on seek', () => {
    const performance = new ThunderGodPerformance(sample)
    run(performance, 0, 1, { present: false, playing: false })
    expect(performance.inspect()).toMatchObject({ engage: 0, activeArcs: 0, litPillars: 0 })
    run(performance, 1.1, 4)
    expect(performance.inspect().activeArcs).toBeGreaterThan(0)
    expect(performance.inspect().litPillars).toBeGreaterThan(0)
    performance.update(context({ time: 4, paused: true }))
    const held = Array.from(performance.storm.pillar)
    performance.update(context({ time: 4, paused: true }))
    expect(Array.from(performance.storm.pillar)).toEqual(held)
    performance.update(context({ time: 1 }))
    const fresh = new ThunderGodPerformance(sample)
    fresh.update(context({ time: 1 }))
    expect(Array.from(performance.storm.arc)).toEqual(Array.from(fresh.storm.arc))
  })
  it('advances patterns only when Pattern Change is on and a new trigger event arrives', () => {
    const performance = new ThunderGodPerformance(sample)
    const values = { pattern: 'counter-strike', trigger: 'kick', 'pattern-change': false }
    run(performance, 0, 1, { values, kick: 'k0' })
    performance.update(context({ time: 1.1, values, kick: 'k1' }))
    expect(performance.pattern).toBe('counter-strike')
    const on = { ...values, 'pattern-change': true }
    performance.update(context({ time: 1.2, values: on }))
    performance.update(context({ time: 1.3, values: on, kick: 'k2' }))
    expect(performance.pattern).not.toBe('counter-strike')
    performance.update(context({ time: 1.4, values: { ...on, pattern: 'hammerfall' }, revision: 1 }))
    expect(performance.pattern).toBe('hammerfall')
  })
  it('never lowers the hammer past its floor', () => {
    const performance = new ThunderGodPerformance(sample)
    for (let time = 0; time < 6; time += 0.1) {
      performance.update(context({ time, values: { pattern: 'hammerfall', levitation: 1, drop: 1 } }))
      expect(performance.storm.hammerLift).toBeGreaterThanOrEqual(TG_HAMMER_MIN_LIFT - 1e-6)
    }
  })
})

describe('THUNDER GOD geometry', () => {
  it('builds finite bounded geometry, dims with Master Intensity and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new ThunderGodScene({ THREE } as never, mergeGeometries, parent)
    const performance = new ThunderGodPerformance(() => 0.5)
    run(performance, 0, 2)
    scene.apply(performance, 'high')
    scene.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) expect(Array.from(mesh.geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
    })
    expect(scene.triangles()).toBeGreaterThan(100000)
    expect(scene.triangles()).toBeLessThan(900000)

    const hammer = scene.root.getObjectByName('thunder-god-hammer')!
    performance.storm.hammerLift = TG_HAMMER_MIN_LIFT
    scene.apply(performance, 'high')
    hammer.updateMatrixWorld(true)
    const head = new THREE.Box3()
    for (const child of hammer.children) if ((child as THREE.Mesh).isMesh) head.expandByObject(child, true)
    expect(head.min.y).toBeGreaterThan(TG_ALTAR_TOP)

    const channels = () => {
      let sum = 0
      scene.root.traverse(node => { for (const v of (node as THREE.InstancedMesh).instanceColor?.array ?? []) sum += v })
      return sum
    }
    const lit = channels()
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(channels()).toBeLessThan(lit * 0.4)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
