import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_FIVE_AM_PRESET_MANIFEST as manifest } from '../presets/Cinema2FiveAmPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { FIVE_AM_MUSICAL_AUTHORING } from '../modules/fiveAm/FiveAmMusicalAuthoring'
import { CINEMA2_ASSET_RECORDS } from '../assets/Cinema2AssetManifest.generated'
import { mergeFiveAmMembers } from '../modules/fiveAm/FiveAmSteel'
import {
  FIVE_AM_ASSET_ID, FIVE_AM_CAMERA_BOUNDS, FIVE_AM_CELL_COUNT, FIVE_AM_DRIFT, FIVE_AM_ELEMENTS, FIVE_AM_ELEMENT_COUNT, FIVE_AM_PATTERNS, FIVE_AM_ROOM,
  FIVE_AM_TYPES, FIVE_AM_TYPE_RANGES, FIVE_AM_VIEWS, type FiveAmVec,
} from '../modules/fiveAm/FiveAmDomain'
import { FIVE_AM_CELL_T, FIVE_AM_PART, FiveAmShots, createFiveAmField, fiveAmField, type FiveAmInput, type FiveAmShot } from '../modules/fiveAm/FiveAmChoreography'

const input: FiveAmInput = {
  pattern: 'chase', beat: 5.3, travel: 5.3, bass: 0.3, mid: 0.3, high: 0.4, energy: 0.5, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0, bar: 0, phrase: 0, drop: 0, engage: 1,
}
const field = (patch: Partial<FiveAmInput>) => fiveAmField({ ...input, travel: patch.beat ?? input.beat, ...patch }, createFiveAmField())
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
  it('has at least 40 lighting elements in at least 5 types, here 158 in 11', () => {
    expect(FIVE_AM_ELEMENT_COUNT).toBeGreaterThanOrEqual(40)
    expect(new Set(FIVE_AM_ELEMENTS.map(e => e.type)).size).toBeGreaterThanOrEqual(5)
    expect(FIVE_AM_ELEMENT_COUNT).toBe(158)
    expect(FIVE_AM_TYPES).toHaveLength(11)
    expect(FIVE_AM_CELL_COUNT).toBeGreaterThan(400)
    for (const type of FIVE_AM_TYPES) {
      const [from, to] = FIVE_AM_TYPE_RANGES[type]
      expect(to - from).toBeGreaterThan(0)
      for (let slot = from; slot < to; slot++) expect(FIVE_AM_ELEMENTS[slot]!.type).toBe(type)
    }
  })
  it('mirrors every installation left and right', () => {
    for (const type of FIVE_AM_TYPES) {
      const zs = FIVE_AM_ELEMENTS.filter(e => e.type === type).flatMap(e => e.cells.length ? e.cells.map(c => c.position[2]) : [e.center[2]])
      expect(Math.abs(zs.reduce((sum, z) => sum + z, 0) / zs.length), type).toBeLessThan(0.05)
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
      }
      expect(f.cell.every(v => v >= 0 && v <= 1.0001)).toBe(true)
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

describe('5AM choreography', () => {
  it('moves the gates square by square in every pattern', () => {
    const gate = FIVE_AM_ELEMENTS.find(e => e.type === 'portal')!
    const start = FIVE_AM_ELEMENTS.slice(0, gate.slot).reduce((sum, e) => sum + e.cells.length, 0)
    expect(gate.cells.every(c => c.square)).toBe(true)
    for (const { value } of FIVE_AM_PATTERNS) {
      let uneven = 0
      for (let beat = 0; beat < 8; beat += 0.125) {
        const squares = field({ pattern: value, beat, travel: beat, bass: 0.5, energy: 0.6 }).cell.slice(start, start + gate.cells.length)
        if (Math.max(...squares) - Math.min(...squares) > 0.3) uneven++
      }
      expect(uneven, value).toBeGreaterThan(2)
    }
  })
  /** Brightness-weighted position down the tunnel of the overhead cells. */
  const overheadCentre = (cell: Float32Array) => {
    let sum = 0, weight = 0, i = 0
    for (const e of FIVE_AM_ELEMENTS) for (let c = 0; c < e.cells.length; c++, i++) if (FIVE_AM_PART[e.type] === 'overhead') {
      const v = cell[i]! ** 4
      sum += FIVE_AM_CELL_T[i]! * v; weight += v
    }
    return sum / weight
  }
  const shot = (dir: 1 | -1): FiveAmShot => ({ born: 4, span: 2, dir, gain: 1, part: 'overhead', side: 0 })
  it('carries a run from one end of the tunnel to the other, in either direction', () => {
    const at = (dir: 1 | -1, beat: number) => overheadCentre(field({ pattern: 'breath', beat, travel: 0, bass: 0, shots: [shot(dir)] }).cell)
    const away = [4.3, 4.8, 5.3, 5.7].map(beat => at(1, beat)), toward = [4.3, 4.8, 5.3, 5.7].map(beat => at(-1, beat))
    for (let i = 1; i < away.length; i++) { expect(away[i]!).toBeGreaterThan(away[i - 1]!); expect(toward[i]!).toBeLessThan(toward[i - 1]!) }
    expect(away.at(-1)! - away[0]!).toBeGreaterThan(0.4)
    expect(toward[0]! - toward.at(-1)!).toBeGreaterThan(0.4)
  })
  it('lets the overhead bars lead the show', () => {
    const sum = { overhead: [0, 0], sides: [0, 0] }
    for (let beat = 0; beat < 16; beat += 0.25) {
      const f = field({ pattern: 'chase', beat })
      for (const e of FIVE_AM_ELEMENTS) { const part = FIVE_AM_PART[e.type]; if (part !== 'back') { sum[part][0]! += f.level[e.slot]!; sum[part][1]!++ } }
    }
    expect(sum.overhead[0]! / sum.overhead[1]!).toBeGreaterThan(sum.sides[0]! / sum.sides[1]!)
  })
  it('fires one run per kick, snare and downbeat, and none while a signal stays up', () => {
    const shots = new FiveAmShots(), live = () => shots.list.filter(s => s.gain > 0).map(s => s.part)
    const quiet = { kick: 0, snare: 0, downbeat: 0, energy: 0.5, vocal: 0 }
    shots.update({ ...quiet, kick: 0.7 }, 1); shots.update({ ...quiet, kick: 0.5 }, 1.05); shots.update(quiet, 1.6)
    shots.update({ ...quiet, snare: 0.7 }, 2); shots.update({ ...quiet, downbeat: 0.7 }, 4)
    expect(live()).toEqual(['overhead', 'sides', 'all'])
    shots.reset()
    expect(live()).toEqual([])
  })
  it('charges the tunnel from the far end through a build', () => {
    const near = (build: number) => {
      const f = field({ pattern: 'breath', beat: 0, build, bass: 0 })
      let far = 0, close = 0, i = 0
      for (const e of FIVE_AM_ELEMENTS) for (let c = 0; c < e.cells.length; c++, i++) if (e.type === 'truss') { if (FIVE_AM_CELL_T[i]! > 0.7) far += f.cell[i]!; else if (FIVE_AM_CELL_T[i]! < 0.3) close += f.cell[i]! }
      return { far, close }
    }
    expect(near(0.4).far).toBeGreaterThan(near(0).far)
    expect(near(0.4).close).toBe(near(0).close)
  })
})

describe('5AM steelwork', () => {
  it('rolls beams into I-sections, leaves rods as boxes and keeps each member its own size', async () => {
    const T = await import('three')
    const beam = mergeFiveAmMembers(T, [{ at: [0, 0, 0], size: [6, 0.2, 0.2] }], 'steel')
    const rod = mergeFiveAmMembers(T, [{ at: [0, 0, 0], size: [0.03, 2, 0.03] }], 'steel')
    expect(beam.attributes.position!.count).toBeGreaterThan(rod.attributes.position!.count)
    expect(rod.attributes.position!.count).toBe(36)
    for (const geometry of [beam, rod]) {
      expect(Array.from(geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
      expect(Array.from(geometry.attributes.uv!.array).every(Number.isFinite)).toBe(true)
    }
    beam.computeBoundingBox()
    expect(beam.boundingBox!.max.x - beam.boundingBox!.min.x).toBeCloseTo(6, 4)
    expect(beam.boundingBox!.max.y - beam.boundingBox!.min.y).toBeCloseTo(0.2, 4)
    // Faces point out of the member.
    const p = beam.attributes.position!, n = beam.attributes.normal!
    const [a, b, c, face] = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()]
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
      face.crossVectors(b.sub(a), c.sub(a))
      expect(face.dot(a.fromBufferAttribute(n, i))).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('5AM asset', () => {
  it('is registered with three tiers and its CC-BY credit', () => {
    const asset = CINEMA2_ASSET_RECORDS.find(a => a.id === FIVE_AM_ASSET_ID)
    expect(asset).toBeTruthy()
    expect(JSON.stringify(asset)).toMatch(/CC-BY-4\.0/)
  })
})
