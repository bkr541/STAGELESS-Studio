import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_DEADLOCK_PRESET_MANIFEST as manifest } from '../presets/Cinema2DeadlockPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { DEADLOCK_MUSICAL_AUTHORING } from '../modules/deadlock/DeadlockMusicalAuthoring'
import { DeadlockWaves, DEADLOCK_WAVE_COUNT, createDeadlockField, deadlockField, type DeadlockInput } from '../modules/deadlock/DeadlockChoreography'
import { DEADLOCK_BAR_TRIANGLES, DEADLOCK_GATES, buildDeadlockGeometry, buildDeadlockRing, buildDeadlockRotor, buildDeadlockTrim, type DeadlockTriangles } from '../modules/deadlock/DeadlockGeometry'
import { DeadlockPerformance } from '../modules/deadlock/DeadlockPerformance'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  DEADLOCK_ARM_CELLS, DEADLOCK_BAY_Z, DEADLOCK_CAMERA_BOUNDS, DEADLOCK_CELL_COUNT, DEADLOCK_FAN_COUNT, DEADLOCK_PATTERNS, DEADLOCK_ROOM, DEADLOCK_TRIM_COUNT, DEADLOCK_VIEWS,
} from '../modules/deadlock/DeadlockDomain'

const input: DeadlockInput = { pattern: 'standoff', beat: 5.3, bass: 0.3, high: 0, energy: 0.5, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0, drop: 0, engage: 1, snareSide: 1 }
const field = (patch: Partial<DeadlockInput>) => deadlockField({ ...input, ...patch }, createDeadlockField())
const mean = (values: Float32Array) => values.reduce((sum, v) => sum + v, 0) / values.length

describe('DEADLOCK manifest', () => {
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
    expect(byLabel('Pattern').options).toHaveLength(DEADLOCK_PATTERNS.length)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(byLabel('Camera View')).toMatchObject({ designParentGroup: 'design', group: 'Camera', order: 1, defaultValue: 'drop' })
    expect(byLabel('Camera View').options).toHaveLength(Object.keys(DEADLOCK_VIEWS).length)
    expect(validMusicalAuthoring(DEADLOCK_MUSICAL_AUTHORING)).toBe(true)
  })
  it('keeps every camera view inside the chamber and the camera bounds', () => {
    for (const { position } of Object.values(DEADLOCK_VIEWS)) for (let axis = 0; axis < 3; axis++) {
      expect(position[axis]).toBeGreaterThanOrEqual(DEADLOCK_CAMERA_BOUNDS.min[axis]!)
      expect(position[axis]).toBeLessThanOrEqual(DEADLOCK_CAMERA_BOUNDS.max[axis]!)
    }
  })
})

describe('DEADLOCK geometry', () => {
  const count = (triangles: DeadlockTriangles) => Object.values(triangles).reduce((sum, v) => sum + v.length / 9, 0)
  const geometry = buildDeadlockGeometry()
  it('is the turbine-wall source triangle for triangle, less the old columns, pilasters and braces', () => {
    const fans = DEADLOCK_FAN_COUNT * (count(buildDeadlockRotor(1)) + buildDeadlockRing().length / 9)
    const source = count(geometry.fixed) + DEADLOCK_BAR_TRIANGLES + fans + DEADLOCK_TRIM_COUNT * (buildDeadlockTrim().length / 9)
    // The source has 235,468. Three boxes per 3.6 m wall bay (11 a side) would run through the fans.
    // Each gate also stands on a footing the source does not have: a 12-triangle block and a 44-triangle base plate.
    expect(source).toBe(235468 - 2 * 11 * 3 * 44 + DEADLOCK_GATES.length * (12 + 44))
    expect([DEADLOCK_FAN_COUNT, DEADLOCK_TRIM_COUNT, DEADLOCK_BAY_Z.length]).toEqual([28, 14, 7])
  })
  it('stays inside the chamber, mirrored wall to wall, with both gates standing', () => {
    let wide = 0, low = 0, top = 0
    for (const list of [...Object.values(geometry.fixed), ...Object.values(geometry.paneling)]) for (let i = 0; i < list.length; i += 3) {
      wide = Math.max(wide, Math.abs(list[i]!)); low = Math.min(low, list[i + 1]!); top = Math.max(top, list[i + 1]!)
    }
    expect(wide).toBeLessThan(DEADLOCK_ROOM.halfWidth + 0.5)
    expect(low).toBeGreaterThan(-0.7)
    expect(top).toBeLessThan(DEADLOCK_ROOM.height + 0.6)
    // Compared as sets of corners: a box's triangles repeat some corners more than others, so sums do not cancel.
    for (const list of Object.values(geometry.paneling)) {
      const corners = (side: 1 | -1) => new Set(Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3))
        .filter(([x]) => Math.sign(x!) === side).map(([x, y, z]) => [Math.abs(x!), y!, z!].map(v => v.toFixed(4)).join()))
      expect([...corners(1)].sort()).toEqual([...corners(-1)].sort())
    }
    expect(count(buildDeadlockRotor(1))).toBe(count(buildDeadlockRotor(-1)))
    expect(DEADLOCK_GATES.map(g => g.z)).toEqual([6, 15])
  })
})

describe('DEADLOCK choreography', () => {
  it('holds still with everything at the idle pose when there is no music source', () => {
    for (const { value } of DEADLOCK_PATTERNS) {
      const idle = field({ pattern: value, engage: 0, kick: 1, drop: 1, build: 1, beat: 12.4 })
      expect(idle.cell.every(v => v === 1)).toBe(true)
      expect([idle.core, idle.left, idle.right, idle.leftLift]).toEqual([1, 1, 1, 0])
    }
  })
  it('gives seven patterns that are different programs, all in range', () => {
    const shape = (pattern: DeadlockInput['pattern'], beat: number) => { const f = field({ pattern, beat }); return [...f.cell, f.core, f.left, f.right, f.leftLift].map(v => v.toFixed(2)).join() }
    expect(new Set(DEADLOCK_PATTERNS.map(p => shape(p.value, 5.3))).size).toBe(7)
    for (const { value } of DEADLOCK_PATTERNS) for (let beat = 0; beat < 16; beat += 0.25) {
      const f = field({ pattern: value, beat, kick: 1, snare: 1, downbeat: 1, build: 0.6, bass: 1, high: 1 })
      expect(f.cell.every(v => v >= 0 && v <= 1)).toBe(true)
      expect(Math.max(f.core, f.left, f.right)).toBeLessThan(2.6)
    }
  })
  it('moves packets along the arms in opposite directions for Charge and Breakout', () => {
    const head = (pattern: 'charge' | 'breakout', beat: number) => {
      const arm = Array.from(field({ pattern, beat }).cell.slice(0, DEADLOCK_ARM_CELLS))
      return arm.indexOf(Math.max(...arm))
    }
    expect(head('charge', 4.2)).toBeGreaterThan(head('charge', 4.7))
    expect(head('breakout', 4.2)).toBeLessThan(head('breakout', 4.7))
  })
  it('trades the diagonals and the walls every beat in Crossfire, and sweeps the side lights apart in Scissor', () => {
    const a = field({ pattern: 'crossfire', beat: 4 }), b = field({ pattern: 'crossfire', beat: 5 })
    expect(a.left).toBeGreaterThan(a.right); expect(b.right).toBeGreaterThan(b.left)
    const sweep = field({ pattern: 'scissor', beat: 2 })
    expect(sweep.leftLift).toBeCloseTo(-sweep.rightLift); expect(Math.abs(sweep.leftLift)).toBeGreaterThan(3)
  })
  it('fills the X from the tips through a build and lights everything on the drop', () => {
    const low = field({ pattern: 'breakout', beat: 4.01 }), high = field({ pattern: 'breakout', beat: 4.01, build: 0.5 })
    expect(high.cell[DEADLOCK_ARM_CELLS - 1]!).toBeGreaterThan(low.cell[DEADLOCK_ARM_CELLS - 1]! + 0.4)
    expect(high.cell[5]!).toBeCloseTo(low.cell[5]!)
    expect(mean(field({ pattern: 'rotor', beat: 4.1, drop: 1 }).cell)).toBe(1)
    expect(field({ pattern: 'rotor', beat: 4.1 }).cell).toHaveLength(DEADLOCK_CELL_COUNT)
  })
  it('sends a pulse from the rear wall on a kick, once, and back on a new phrase', () => {
    const waves = new DeadlockWaves(), z = new Float32Array(DEADLOCK_WAVE_COUNT), gain = new Float32Array(DEADLOCK_WAVE_COUNT)
    const quiet = { kick: 0, snare: 0, downbeat: 0, drop: 0, phrase: 0, energy: 0.5 }
    waves.update({ ...quiet, kick: 0.7 }, 1); waves.update({ ...quiet, kick: 0.5 }, 1.05)
    waves.sample(1.05, z, gain)
    expect(gain.filter(g => g > 0)).toHaveLength(1)
    const start = z[0]!
    waves.sample(1.8, z, gain); expect(z[0]!).toBeLessThan(start)
    waves.sample(3, z, gain); expect(Math.max(...gain)).toBe(0)
    waves.update({ ...quiet, phrase: 0.7 }, 4); waves.sample(5, z, gain)
    const early = z[1]!
    waves.sample(7, z, gain); expect(z[1]!).toBeGreaterThan(early)
  })
})

describe('DEADLOCK walls', () => {
  // Fans are numbered wall, bay, row: wall 0 is screen left, row 0 the lower one.
  const fan = (wall: 0 | 1, bay: number, row: 0 | 1) => wall * DEADLOCK_BAY_Z.length * 2 + bay * 2 + row
  it('rests with every LED at its idle level', () => {
    const idle = field({ engage: 0, pattern: 'rotor', kick: 1 })
    expect(idle.ring.every(v => v === 1) && idle.trim.every(v => v === 1)).toBe(true)
  })
  it('runs a packet toward the core in Charge and back toward the camera in Breakout', () => {
    const brightest = (pattern: 'charge' | 'breakout', beat: number) => {
      const rings = field({ pattern, beat }).ring, lower = DEADLOCK_BAY_Z.map((_, bay) => rings[fan(0, bay, 0)]!)
      return lower.indexOf(Math.max(...lower))
    }
    expect(brightest('charge', 4.2)).toBeLessThan(brightest('charge', 4.8))
    expect(brightest('breakout', 4.2)).toBeGreaterThan(brightest('breakout', 4.8))
  })
  it('gives Rotor one wall and row at a time, and trades the walls in Crossfire', () => {
    const rotor = field({ pattern: 'rotor', beat: 4.01 }).ring
    expect(rotor[fan(0, 3, 1)]!).toBe(1)
    expect(Math.max(rotor[fan(0, 3, 0)]!, rotor[fan(1, 3, 0)]!, rotor[fan(1, 3, 1)]!)).toBeLessThan(0.6)
    const a = field({ pattern: 'crossfire', beat: 4 }).trim, b = field({ pattern: 'crossfire', beat: 5 }).trim
    expect(a[0]!).toBeGreaterThan(a[DEADLOCK_BAY_Z.length]!); expect(b[DEADLOCK_BAY_Z.length]!).toBeGreaterThan(b[0]!)
  })
  it('fills the walls from the front through a build', () => {
    const low = field({ pattern: 'rotor', beat: 4.01 }).ring, high = field({ pattern: 'rotor', beat: 4.01, build: 0.5 }).ring
    expect(high[fan(1, 0, 0)]!).toBeGreaterThan(low[fan(1, 0, 0)]! + 0.4)
    expect(high[fan(1, 6, 0)]!).toBeCloseTo(low[fan(1, 6, 0)]!)
  })
  it('turns the fans with the beat while playing, holds them when paused and at zero speed', () => {
    const performance = new DeadlockPerformance(() => 0.5)
    let time = 0
    const step = (paused: boolean, speed?: number) => {
      time += paused ? 0 : 1 / 30
      performance.update({
        frame: { transport: { timeSec: time, sourcePresent: true, playing: !paused, paused, animationActive: true, bpm: 120, bpmSync: true, trackId: 'fans' }, audio: null, mood: null, contextGeneration: 1, elapsedTimeSec: time, deltaTimeSec: 1 / 30 },
        parameters: { get: (key: string) => key === 'fan-speed' ? speed : undefined },
      } as unknown as Cinema2ModuleUpdateContext)
    }
    for (let i = 0; i < 60; i++) step(false)
    const turned = performance.fanAngle
    expect(turned).toBeGreaterThan(0.5)
    for (let i = 0; i < 30; i++) step(true)
    expect(performance.fanAngle).toBe(turned)
    for (let i = 0; i < 30; i++) step(false, 0)
    expect(performance.fanAngle).toBe(turned)
  })
  it('gives each fan hub a bulb that flares on kicks and answers the rings', () => {
    expect(field({ engage: 0 }).bulb.every(v => v === 1)).toBe(true)
    const calm = field({ pattern: 'scissor', beat: 4, kick: 0 }).bulb, hit = field({ pattern: 'scissor', beat: 4, kick: 1 }).bulb
    expect(Math.min(...calm)).toBeLessThan(0.2)
    expect(Math.min(...hit)).toBeGreaterThan(0.7)
    const { ring, bulb } = field({ pattern: 'scissor', beat: 4 })
    expect(ring.some((v, i) => v > 0.8 && bulb[i]! < 0.2)).toBe(true)
    expect(ring.some((v, i) => v < 0.2 && bulb[i]! > 0.6)).toBe(true)
  })
})
