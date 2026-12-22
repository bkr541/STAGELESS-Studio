import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_NEEDLE_ARRAY_PRESET_MANIFEST as manifest } from '../presets/Cinema2NeedleArrayPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  NA_ARC_TOWERS, NA_ARCS, NA_BANKS, NA_BODY_Y, NA_CAMERA_BOUNDS, NA_CAMERA_CLEARANCE, NA_CLEARING, NA_LEGS, NA_SHOCK_SPEED, NA_TOWERS, NEEDLE_ARRAY_PATTERNS, NEEDLE_ARRAY_TOUR,
  NEEDLE_ARRAY_TOWERS, NEEDLE_ARRAY_VIEWS, createNeedleArrayField, needleArrayField, type NeedleArrayInput, type NeedleArrayVec,
} from '../modules/needleArray/NeedleArrayDomain'
import { NeedleArrayPerformance } from '../modules/needleArray/NeedleArrayPerformance'
import { NeedleArrayScene } from '../modules/needleArray/NeedleArrayScene'
import { NEEDLE_ARRAY_MUSICAL_AUTHORING } from '../modules/needleArray/NeedleArrayMusicalAuthoring'

const input: NeedleArrayInput = {
  pattern: 'bend', beat: 1.3, bass: 0, mid: 0.3, high: 0.5, energy: 0.6, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0,
  bar: 0, phrase: 0, drop: 0, section: 0, hasRhythm: true, engage: 1, eventAge: 999,
}
const field = (patch: Partial<NeedleArrayInput>) => needleArrayField({ ...input, ...patch }, createNeedleArrayField())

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
const run = (performance: NeedleArrayPerformance, from: number, to: number, options: Omit<Options, 'time'> = {}) => {
  for (let time = from; time <= to + 1e-6; time += 0.1) performance.update(context({ time, ...options }))
}

describe('NEEDLE ARRAY manifest', () => {
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
    expect(byLabel('Pattern').options).toHaveLength(7)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(byLabel('Trigger').options).toHaveLength(11)
    expect(byLabel('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'needle-array-pattern-change', value: true }])
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(byLabel('Camera View')).toMatchObject({ designParentGroup: 'design', group: 'Camera', order: 1, defaultValue: 'pounce' })
    expect(byLabel('Energy Arcs').defaultValue).toBe(1)
    expect(byLabel('Shockwave Rings').defaultValue).toBe(1)
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette')).toHaveLength(6)
    expect(manifest.parameters!.some(p => /motion safety/i.test(p.label ?? ''))).toBe(false)
    expect(validMusicalAuthoring(NEEDLE_ARRAY_MUSICAL_AUTHORING)).toBe(true)
    // Palette and signal keys never share a module parameter.
    const keys = Object.keys(manifest.modules![0]!.parameterBindings!)
    expect(keys).not.toContain('energy')
    expect(keys).toContain('energy-color')
  })
})

describe('NEEDLE ARRAY layout', () => {
  it('is deterministic, open around the spider and clear of every authored camera', () => {
    expect(NA_TOWERS).toBeGreaterThan(120)
    expect(new Set(NEEDLE_ARRAY_TOWERS.map(t => t.layer))).toEqual(new Set([0, 1, 2]))
    for (const t of NEEDLE_ARRAY_TOWERS) {
      expect(t.distance).toBeGreaterThanOrEqual(NA_CLEARING - 1e-6)
      expect(t.bank).toBeGreaterThanOrEqual(0); expect(t.bank).toBeLessThan(NA_BANKS)
    }
    // Every bank owns towers and two arc towers.
    for (let bank = 0; bank < NA_BANKS; bank++) expect(NEEDLE_ARRAY_TOWERS.some(t => t.bank === bank && t.layer === 0)).toBe(true)
    expect(NA_ARC_TOWERS).toHaveLength(NA_ARCS)
    const check = (p: NeedleArrayVec) => {
      for (let axis = 0; axis < 3; axis++) {
        expect(p[axis]).toBeGreaterThanOrEqual(NA_CAMERA_BOUNDS.min[axis]!)
        expect(p[axis]).toBeLessThanOrEqual(NA_CAMERA_BOUNDS.max[axis]!)
      }
      for (const t of NEEDLE_ARRAY_TOWERS) expect(Math.hypot(p[0] - t.x, p[2] - t.z)).toBeGreaterThan(NA_CAMERA_CLEARANCE - 0.5)
    }
    for (const view of Object.values(NEEDLE_ARRAY_VIEWS)) check(view.position)
    NEEDLE_ARRAY_TOUR.slice(1).forEach((to, i) => {
      const from = NEEDLE_ARRAY_TOUR[i]!
      for (let t = 0; t <= 1; t += 0.05) check([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t])
    })
  })
})

describe('NEEDLE ARRAY field', () => {
  it('gives seven patterns that are different programs', () => {
    const shapes = NEEDLE_ARRAY_PATTERNS.map(({ value }) => {
      const f = field({ pattern: value, beat: 5.5, bass: 0.5, kick: 0.5, snare: 0.4 })
      return JSON.stringify([...f.bend, ...f.charge, ...f.legReach, ...f.legLift].map(v => v.toFixed(2)))
    })
    expect(new Set(shapes).size).toBe(7)
  })
  it('darkens and rests when idle', () => {
    const idle = field({ engage: 0, kick: 1, drop: 1, bass: 1, pattern: 'overcharge', beat: 12 })
    expect(Math.max(...idle.arc, ...idle.ringLevel, ...idle.charge, ...idle.charging, idle.flash)).toBe(0)
    expect(Math.max(...idle.legLift)).toBe(0)
    expect(idle.eyes).toBeLessThan(0.2)
  })
  it('charges toward the spider through Convergence and Overcharge', () => {
    const early = field({ pattern: 'convergence', beat: 1 }), late = field({ pattern: 'convergence', beat: 14 })
    const sum = (f: ReturnType<typeof field>) => f.charge.reduce((a, b) => a + b, 0)
    expect(sum(late)).toBeGreaterThan(sum(early) * 1.5)
    expect(Math.max(...late.arc)).toBeGreaterThan(Math.max(...early.arc))
    expect(late.fin).toBeGreaterThan(early.fin)
    expect(field({ pattern: 'overcharge', beat: 11 }).core).toBeGreaterThan(field({ pattern: 'overcharge', beat: 0.5 }).core)
    expect(Math.max(...field({ pattern: 'overcharge', beat: 11 }).charging)).toBeGreaterThan(0.5)
  })
  it('crouches, leaps and lands in a Pounce, then throws a shockwave that recoils the towers by distance', () => {
    const crouch = field({ pattern: 'pounce', beat: 3.9 }), leap = field({ pattern: 'pounce', beat: 4.8 }), landed = field({ pattern: 'pounce', beat: 5.6 })
    expect(crouch.bodyLift).toBeLessThan(-0.5)
    expect(leap.bodyLift).toBeGreaterThan(crouch.bodyLift + 1.5)
    expect(leap.bodyForward).toBeGreaterThan(0.5)
    expect(Math.max(...landed.ringLevel)).toBeGreaterThan(0.5)
    // A near tower recoils before a far one as the first ring leaves; later the far ones follow.
    const near = NEEDLE_ARRAY_TOWERS.find(t => t.layer === 0)!, far = NEEDLE_ARRAY_TOWERS.find(t => t.layer === 2)!
    const soon = field({ pattern: 'shockwave', beat: 4 + near.distance / NA_SHOCK_SPEED + 0.2 }), later = field({ pattern: 'shockwave', beat: 4 + 2.5 })
    expect(soon.bend[near.index]!).toBeLessThan(soon.bend[far.index]!)
    expect(later.ring[0]!).toBeGreaterThan(soon.ring[0]!)
    expect(later.ring[0]! / NA_SHOCK_SPEED).toBeCloseTo(2.5, 1)
  })
  it('answers kick and snare on different banks in Recoil', () => {
    const kicked = field({ pattern: 'recoil', kick: 1 }), snared = field({ pattern: 'recoil', snare: 1 })
    const snapped = (f: ReturnType<typeof field>) => new Set(NEEDLE_ARRAY_TOWERS.filter(t => f.bend[t.index]! < -0.3).map(t => t.bank))
    expect(snapped(kicked).size).toBeGreaterThan(0)
    expect(snapped(snared).size).toBeGreaterThan(0)
    expect(snapped(snared).size).toBeLessThan(NA_BANKS)
  })
  it('keeps the legs in reach and the body above the floor', () => {
    for (const { value } of NEEDLE_ARRAY_PATTERNS) for (let beat = 0; beat < 32; beat += 0.25) {
      const f = field({ pattern: value, beat, bass: 1, kick: 1, drop: 1 })
      expect(NA_BODY_Y + f.bodyLift).toBeGreaterThan(1.2)
      for (let i = 0; i < NA_LEGS; i++) { expect(f.legLift[i]!).toBeGreaterThanOrEqual(0); expect(f.legReach[i]!).toBeGreaterThan(2) }
    }
  })
})

describe('NEEDLE ARRAY performance', () => {
  const sample = () => 0.5
  it('is dark without a source, engages while playing, holds on pause and resets on seek', () => {
    const performance = new NeedleArrayPerformance(sample)
    run(performance, 0, 1, { present: false, playing: false })
    expect(performance.inspect()).toMatchObject({ engage: 0, activeArcs: 0, chargedTowers: 0 })
    run(performance, 1.1, 4, { values: { pattern: 'overcharge' } })
    expect(performance.inspect().chargedTowers).toBeGreaterThan(0)
    performance.update(context({ time: 4, paused: true, values: { pattern: 'overcharge' } }))
    const held = Array.from(performance.field.charge)
    performance.update(context({ time: 4, paused: true, values: { pattern: 'overcharge' } }))
    expect(Array.from(performance.field.charge)).toEqual(held)
    performance.update(context({ time: 1, values: { pattern: 'overcharge' } }))
    const fresh = new NeedleArrayPerformance(sample)
    fresh.update(context({ time: 1, values: { pattern: 'overcharge' } }))
    expect(Array.from(performance.field.charge)).toEqual(Array.from(fresh.field.charge))
  })
  it('advances patterns only when Pattern Change is on and a new trigger event arrives', () => {
    const performance = new NeedleArrayPerformance(sample)
    const values = { pattern: 'recoil', trigger: 'kick', 'pattern-change': false }
    run(performance, 0, 1, { values, kick: 'k0' })
    performance.update(context({ time: 1.1, values, kick: 'k1' }))
    expect(performance.pattern).toBe('recoil')
    const on = { ...values, 'pattern-change': true }
    performance.update(context({ time: 1.2, values: on }))
    performance.update(context({ time: 1.3, values: on, kick: 'k2' }))
    expect(performance.pattern).not.toBe('recoil')
    performance.update(context({ time: 1.4, values: { ...on, pattern: 'pounce' }, revision: 1 }))
    expect(performance.pattern).toBe('pounce')
  })
  it('throws a shock ring on a drop and counts its age in beats', () => {
    const performance = new NeedleArrayPerformance(sample)
    run(performance, 0, 1, { values: { pattern: 'bend' } })
    expect(performance.inspect().shockAge).toBeGreaterThan(100)
    performance.update(context({ time: 1.1, values: { pattern: 'bend', drop: 1 } }))
    expect(performance.inspect().shockAge).toBeLessThan(0.5)
    performance.update(context({ time: 1.3, values: { pattern: 'bend' } }))
    expect(Math.max(...performance.field.ringLevel)).toBeGreaterThan(0)
  })
})

describe('NEEDLE ARRAY geometry', () => {
  it('builds finite bounded geometry, plants the feet, dims with Master Intensity and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new NeedleArrayScene({ THREE } as never, mergeGeometries, parent)
    const performance = new NeedleArrayPerformance(() => 0.5)
    run(performance, 0, 6, { values: { pattern: 'overcharge' } })
    scene.apply(performance, 'high')
    scene.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) expect(Array.from(mesh.geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
    })
    expect(scene.triangles()).toBeGreaterThan(20000)
    expect(scene.triangles()).toBeLessThan(900000)

    // Feet reach the floor when the spider stands: no leg hangs in the air or sinks through it.
    const spider = scene.root.getObjectByName('needle-array-spider')!
    spider.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(spider)
    expect(box.min.y).toBeGreaterThan(-0.35)
    expect(box.min.y).toBeLessThan(0.35)
    expect(Number.isFinite(box.max.x) && Number.isFinite(box.max.z)).toBe(true)

    const lights = () => {
      let sum = 0
      scene.root.traverse(node => { for (const v of (node as THREE.InstancedMesh).instanceColor?.array ?? []) sum += v })
      return sum
    }
    const lit = lights()
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(lights()).toBeLessThan(lit * 0.5)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
