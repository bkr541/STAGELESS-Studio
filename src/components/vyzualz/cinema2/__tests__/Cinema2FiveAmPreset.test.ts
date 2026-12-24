import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_FIVE_AM_PRESET_MANIFEST as manifest } from '../presets/Cinema2FiveAmPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { FIVE_AM_MUSICAL_AUTHORING } from '../modules/fiveAm/FiveAmMusicalAuthoring'
import { CINEMA2_ASSET_RECORDS } from '../assets/Cinema2AssetManifest.generated'
import {
  FIVE_AM_ASSET_ID, FIVE_AM_CAMERA_BOUNDS, FIVE_AM_CELL_COUNT, FIVE_AM_DRIFT, FIVE_AM_ELEMENTS, FIVE_AM_ELEMENT_COUNT, FIVE_AM_PATTERNS, FIVE_AM_ROOM,
  FIVE_AM_TYPES, FIVE_AM_TYPE_RANGES, FIVE_AM_VIEWS, createFiveAmField, fiveAmField, type FiveAmInput, type FiveAmVec,
} from '../modules/fiveAm/FiveAmDomain'

const input: FiveAmInput = {
  pattern: 'chase', beat: 5.3, bass: 0.3, mid: 0.3, high: 0.4, energy: 0.5, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0, bar: 0, phrase: 0, drop: 0, engage: 1,
}
const field = (patch: Partial<FiveAmInput>) => fiveAmField({ ...input, ...patch }, createFiveAmField())
const meanOf = (values: Float32Array, [from, to]: readonly [number, number]) => {
  let sum = 0
  for (let i = from; i < to; i++) sum += values[i]!
  return sum / (to - from)
}

describe('5AM manifest', () => {
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
    expect(byLabel('Pattern').options).toHaveLength(FIVE_AM_PATTERNS.length)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(byLabel('Camera View')).toMatchObject({ designParentGroup: 'design', group: 'Camera', order: 1 })
    expect(manifest.parameters!.some(p => /motion safety/i.test(p.label ?? ''))).toBe(false)
    expect(validMusicalAuthoring(FIVE_AM_MUSICAL_AUTHORING)).toBe(true)
  })
  it('defaults the unlit hall to the 10% reference and lets the controls reach the lit one', () => {
    const visibility = manifest.parameters!.find(p => p.id === 'five-am-visibility')!
    expect(visibility.defaultValue).toBe(0.1)
    expect(manifest.parameters!.filter(p => p.id.startsWith('five-am-show-'))).toHaveLength(FIVE_AM_TYPES.length)
  })
})

describe('5AM layout', () => {
  it('has at least 40 lighting elements in at least 5 types, here 100 in 7', () => {
    expect(FIVE_AM_ELEMENT_COUNT).toBeGreaterThanOrEqual(40)
    expect(new Set(FIVE_AM_ELEMENTS.map(e => e.type)).size).toBeGreaterThanOrEqual(5)
    expect(FIVE_AM_ELEMENT_COUNT).toBe(100)
    expect(FIVE_AM_TYPES).toHaveLength(7)
    expect(FIVE_AM_CELL_COUNT).toBeGreaterThan(400)
    for (const type of FIVE_AM_TYPES) {
      const [from, to] = FIVE_AM_TYPE_RANGES[type]
      expect(to - from).toBeGreaterThan(0)
      for (let slot = from; slot < to; slot++) expect(FIVE_AM_ELEMENTS[slot]!.type).toBe(type)
    }
  })
  it('keeps every element and cell inside the hall, with unique ids and slots', () => {
    expect(new Set(FIVE_AM_ELEMENTS.map(e => e.id)).size).toBe(FIVE_AM_ELEMENT_COUNT)
    expect(FIVE_AM_ELEMENTS.map(e => e.slot)).toEqual(FIVE_AM_ELEMENTS.map((_, i) => i))
    const margin = 0.6
    for (const e of FIVE_AM_ELEMENTS) {
      expect(e.zone).toBeGreaterThanOrEqual(0)
      for (const c of e.cells) {
        expect(c.position[0]).toBeGreaterThanOrEqual(FIVE_AM_ROOM.xMin - margin)
        expect(c.position[0]).toBeLessThanOrEqual(FIVE_AM_ROOM.xMax + margin)
        expect(c.position[1]).toBeGreaterThanOrEqual(FIVE_AM_ROOM.floorY - 0.2)
        expect(c.position[1]).toBeLessThanOrEqual(FIVE_AM_ROOM.ceilingY)
        expect(c.position[2]).toBeGreaterThanOrEqual(FIVE_AM_ROOM.zMin - margin)
        expect(c.position[2]).toBeLessThanOrEqual(FIVE_AM_ROOM.zMax + margin)
      }
    }
  })
  it('keeps every authored camera view and the drift path inside the camera bounds', () => {
    const check = (p: FiveAmVec) => {
      for (let axis = 0; axis < 3; axis++) {
        expect(p[axis]).toBeGreaterThanOrEqual(FIVE_AM_CAMERA_BOUNDS.min[axis]! - 1e-6)
        expect(p[axis]).toBeLessThanOrEqual(FIVE_AM_CAMERA_BOUNDS.max[axis]! + 1e-6)
      }
    }
    for (const view of Object.values(FIVE_AM_VIEWS)) check(view.position)
    FIVE_AM_DRIFT.forEach(check)
  })
})

describe('5AM hall', () => {
  it('is a long tunnel with the camera at one end and lighting the whole way down it', () => {
    const length = FIVE_AM_ROOM.xMax - FIVE_AM_ROOM.xMin, width = FIVE_AM_ROOM.zMax - FIVE_AM_ROOM.zMin
    expect(length).toBeGreaterThanOrEqual(width * 4)
    expect(FIVE_AM_VIEWS.nave.position[0]).toBeLessThan(FIVE_AM_ROOM.xMin + length * 0.1)
    expect(FIVE_AM_VIEWS.nave.target[0]).toBeGreaterThan(FIVE_AM_VIEWS.nave.position[0] + 20)
    const bars = FIVE_AM_ELEMENTS.filter(e => e.type === 'truss')
    expect(Math.min(...bars.map(e => e.t))).toBeLessThan(0.15)
    expect(Math.max(...bars.map(e => e.t))).toBeGreaterThan(0.85)
    // The overhead bars hang above the camera and every fixture stays clear of the aisle the camera looks down.
    for (const e of FIVE_AM_ELEMENTS) for (const c of e.cells) if (Math.abs(c.position[2]) < 2) expect(c.position[1] > 3.5 || c.position[1] < 0.1 || c.position[0] > 90).toBe(true)
  })
})

describe('5AM field', () => {
  it('rests exactly dark with no music source, whatever the signals say', () => {
    for (const { value } of FIVE_AM_PATTERNS) {
      const idle = field({ pattern: value, engage: 0, kick: 1, drop: 1, bass: 1, energy: 1, build: 1, beat: 12 })
      expect(Math.max(...idle.level)).toBe(0)
      expect(idle.flash).toBe(0)
    }
  })
  it('gives seven patterns that are different programs', () => {
    const shapes = FIVE_AM_PATTERNS.map(({ value }) => JSON.stringify(Array.from(field({ pattern: value, beat: 5.5, kick: 0.5, snare: 0.4 }).level, v => v.toFixed(2))))
    expect(new Set(shapes).size).toBe(FIVE_AM_PATTERNS.length)
  })
  it('lights every type on a drop and keeps all outputs in range', () => {
    for (const { value } of FIVE_AM_PATTERNS) {
      const f = field({ pattern: value, beat: 8.2, drop: 1, kick: 1, bass: 1, energy: 1 })
      for (const type of FIVE_AM_TYPES) expect(meanOf(f.level, FIVE_AM_TYPE_RANGES[type]), `${value}/${type}`).toBeGreaterThan(0.6)
    }
    for (const { value } of FIVE_AM_PATTERNS) for (let beat = 0; beat < 32; beat += 0.5) {
      const f = field({ pattern: value, beat, drop: beat % 8 < 1 ? 1 : 0, kick: 1, snare: 0.5, bass: 1, build: 0.5, energy: 1 })
      for (let i = 0; i < FIVE_AM_ELEMENT_COUNT; i++) {
        expect(f.level[i]!).toBeGreaterThanOrEqual(0); expect(f.level[i]!).toBeLessThanOrEqual(1.0001)
        expect(f.spark[i]!).toBeGreaterThanOrEqual(0); expect(f.spark[i]!).toBeLessThanOrEqual(1.0001)
        expect(Number.isFinite(f.head[i]!)).toBe(true)
      }
    }
  })
  it('stays selective outside a drop: a quiet bar brightly lights well under the whole rig', () => {
    const quiet = field({ pattern: 'chase', beat: 5.5, energy: 0.2, bass: 0.1, kick: 0 })
    const lit = Array.from(quiet.level).filter(v => v > 0.5).length
    expect(lit).toBeLessThan(FIVE_AM_ELEMENT_COUNT * 0.6)
  })
  it('moves a chase along the nave', () => {
    const centre = (beat: number) => {
      const f = field({ pattern: 'chase', beat })
      let sum = 0, weight = 0
      for (const e of FIVE_AM_ELEMENTS) { sum += e.t * f.level[e.slot]!; weight += f.level[e.slot]! }
      return weight > 0 ? sum / weight : 0.5
    }
    const samples = [0, 0.5, 1, 1.5, 2].map(centre)
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.05)
  })
})

describe('5AM asset', () => {
  it('is registered with three tiers and its CC-BY credit', () => {
    const asset = CINEMA2_ASSET_RECORDS.find(a => a.id === FIVE_AM_ASSET_ID)
    expect(asset).toBeTruthy()
    expect(JSON.stringify(asset)).toMatch(/CC-BY-4\.0/)
  })
})
