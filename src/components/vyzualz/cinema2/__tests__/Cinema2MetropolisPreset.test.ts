import { describe, expect, it } from 'vitest'
import { computeCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_METROPOLIS_MEDIA_SLOT, CINEMA2_METROPOLIS_PRESET_ID, CINEMA2_METROPOLIS_PRESET_MANIFEST } from '../presets/Cinema2MetropolisPreset'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { cinema2SlotSupportsPool } from '../media/Cinema2SourceCapabilities'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { createMetroField, metropolisField, type MetroInput } from '../modules/metropolis/MetropolisChoreography'
import { buildAscension, metroRise } from '../modules/metropolis/MetropolisCity'
import {
  METRO_BUILT, METRO_FLOOR, METRO_MAX_TOWERS, METRO_PANEL_COUNT, METROPOLIS_CAMERA_BOUNDS, METROPOLIS_PATTERNS, METROPOLIS_VIEWS, metropolisSignText,
} from '../modules/metropolis/MetropolisDomain'
import { MetropolisPerformance } from '../modules/metropolis/MetropolisPerformance'

const city = buildAscension()
const input = (over: Partial<MetroInput> = {}): MetroInput => ({
  pattern: 'skyline', beat: 4, bass: 0, high: 0, energy: 0.5, vocal: 0, kick: 0, snare: 0, downbeat: 0, drop: 0, snareSide: 1,
  engage: 1, complete: false, dropping: false, spotlight: 0.8, ...over,
})
const field = (over: Partial<MetroInput> = {}) => metropolisField(city, input(over), createMetroField(city))

describe('METROPOLIS preset', () => {
  it('compiles with five views, a pooled media slot and editable signs', () => {
    expect(cinema2NativePresetRegistry.compile(CINEMA2_METROPOLIS_PRESET_ID).ok).toBe(true)
    expect(Object.keys(CINEMA2_METROPOLIS_PRESET_MANIFEST.cameras![0]!.rigVariants!)).toEqual(Object.keys(METROPOLIS_VIEWS))
    expect(Object.keys(METROPOLIS_VIEWS)).toHaveLength(5)
    expect(cinema2SlotSupportsPool(CINEMA2_METROPOLIS_MEDIA_SLOT)).toBe(true)
    expect(CINEMA2_METROPOLIS_PRESET_MANIFEST.parameters!.filter(p => p.metadata?.sourceInput === 'text')).toHaveLength(3)
    expect(computeCinema2AutoCoverage(CINEMA2_METROPOLIS_PRESET_MANIFEST, {}).skipped).toEqual([])
    for (const view of Object.values(METROPOLIS_VIEWS)) view.position.forEach((v, axis) => {
      expect(v).toBeGreaterThanOrEqual(METROPOLIS_CAMERA_BOUNDS.min[axis]!)
      expect(v).toBeLessThanOrEqual(METROPOLIS_CAMERA_BOUNDS.max[axis]!)
    })
  })
  it('reads an empty sign as the city name and tidies typed ones', () => {
    expect([metropolisSignText('', 0), metropolisSignText(undefined, 1), metropolisSignText('  old   stones ', 2)]).toEqual(['ASCENSION', 'METROPOLIS', 'OLD STONES'])
    expect(metropolisSignText('x'.repeat(40), 0)).toHaveLength(18)
  })
})

describe('METROPOLIS city', () => {
  it('mounts four screens and three signs, each turned toward the main camera', () => {
    expect(city.panels.map(p => p.index).sort()).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(city.towers.length).toBeLessThanOrEqual(METRO_MAX_TOWERS)
    const [cx, , cz] = METROPOLIS_VIEWS.poster.position
    for (const panel of city.panels) {
      const toCamera = [cx - panel.centre[0], cz - panel.centre[2]], length = Math.hypot(...toCamera)
      expect((Math.sin(panel.yaw) * toCamera[0]! + Math.cos(panel.yaw) * toCamera[1]!) / length).toBeGreaterThan(0.95)
    }
  })
  it('keeps every camera view clear of the buildings through the whole orbit', () => {
    for (const view of Object.values(METROPOLIS_VIEWS)) for (let degrees = -30; degrees <= 30; degrees += 3) {
      // The city turns, so the camera is checked in the city's own frame.
      const a = -degrees * Math.PI / 180, [x, y, z] = view.position
      const local = [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]
      const inside = city.boxes.some(box => {
        const dx = local[0]! - box.centre[0], dz = local[2]! - box.centre[2]
        const bx = dx * Math.cos(box.yaw) - dz * Math.sin(box.yaw), bz = dx * Math.sin(box.yaw) + dz * Math.cos(box.yaw)
        return Math.abs(bx) < box.size[0] / 2 + 0.6 && Math.abs(local[1]! - box.centre[1]) < box.size[1] / 2 + 0.3 && Math.abs(bz) < box.size[2] / 2 + 0.6
      })
      expect(inside).toBe(false)
    }
  })
  it('raises each tower from the ground a storey at a time until it is whole', () => {
    for (const tower of city.towers.slice(1)) {
      expect(metroRise(tower, 0)).toBe(0)
      expect(metroRise(tower, 1)).toBe(METRO_BUILT)
      let last = 0
      for (let p = 0; p <= 1.0001; p += 0.01) { const rise = metroRise(tower, p); expect(rise).toBeGreaterThanOrEqual(last - 1e-9); last = rise }
    }
    const held = metroRise(city.towers[2]!, 0.4)
    expect(Math.abs(held / METRO_FLOOR - Math.round(held / METRO_FLOOR))).toBeLessThan(1)
    // Nothing of a tower stands above the height it finishes at.
    for (const box of city.boxes) if (box.tower > 0) expect(box.centre[1] + box.size[1] / 2).toBeLessThanOrEqual(city.towers[box.tower]!.height + METRO_FLOOR + 1e-6)
  })
})

describe('METROPOLIS choreography', () => {
  it('stands evenly lit with every screen readable when there is no music', () => {
    const rest = field({ engage: 0 })
    expect(new Set(rest.strip).size).toBe(1)
    expect(Math.min(...rest.panel)).toBeGreaterThan(0.8)
    expect(rest.focus).toBe(-1)
  })
  it('gives every pattern its own light, within range', () => {
    const poses = METROPOLIS_PATTERNS.map(p => field({ pattern: p.value, beat: 5.3 }))
    for (const pose of poses) expect([...pose.strip].every(v => v >= 0 && v <= 1)).toBe(true)
    expect(new Set(poses.map(p => [...p.strip].map(v => v.toFixed(2)).join())).size).toBe(METROPOLIS_PATTERNS.length)
  })
  it('spotlights one screen at a time on a finished city, and a new one each beat on a drop', () => {
    const complete = field({ complete: true, beat: 1 })
    expect(complete.focus).toBeGreaterThanOrEqual(0)
    expect(complete.panel[complete.focus]!).toBeGreaterThan(Math.max(...[...complete.panel].filter((_, i) => i !== complete.focus)) * 1.5)
    expect(field({ complete: true, beat: 2 }).focus).toBe(complete.focus)
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map(beat => field({ dropping: true, beat }).focus)).size).toBe(METRO_PANEL_COUNT)
    expect(field({ complete: true, spotlight: 0 }).focus).toBe(-1)
  })
})

describe('METROPOLIS construction and orbit', () => {
  const run = () => {
    const performance = new MetropolisPerformance(city, () => 0.5)
    let time = 0
    const step = (seconds: number, options: { playing?: boolean; paused?: boolean; source?: boolean; values?: Record<string, unknown> } = {}) => {
      const { paused = false, source = true, playing = source && !paused, values = {} } = options
      for (let i = 0; i < Math.round(seconds * 10); i++) {
        time += playing ? 0.1 : 0
        performance.update({
          frame: { transport: { timeSec: time, sourcePresent: source, playing, paused, animationActive: true, bpm: 120, bpmSync: true, trackId: 'city' }, audio: null, mood: null, contextGeneration: 1, elapsedTimeSec: time, deltaTimeSec: 0.1 },
          parameters: { get: (key: string) => values[key] },
        } as unknown as Cinema2ModuleUpdateContext)
      }
    }
    return { performance, step }
  }
  it('stands built without music, then builds from the ground, holds, comes down and builds again', () => {
    const { performance, step } = run()
    step(1, { source: false, values: { 'build-length': '8' } })
    expect([performance.stage, performance.progress]).toEqual(['standing', 1])
    // At 120 BPM, eight bars are 16 seconds.
    const values = { 'build-length': '8', orbit: 16 }
    step(2, { values })
    expect(performance.stage).toBe('building')
    expect(performance.progress).toBeLessThan(0.2)
    const early = performance.orbit
    step(15, { values })
    expect([performance.stage, performance.progress]).toEqual(['complete', 1])
    expect(performance.orbit).toBeGreaterThan(early)
    step(16, { values })
    expect(performance.stage).toBe('dismantling')
    step(4, { values })
    expect(performance.stage).toBe('building')
  })
  it('holds construction while paused and can be left always built', () => {
    const { performance, step } = run()
    step(4)
    const at = performance.progress
    step(3, { paused: true })
    expect(performance.progress).toBe(at)
    step(1, { values: { 'build-mode': 'built' } })
    expect([performance.stage, performance.progress]).toEqual(['standing', 1])
  })
})
