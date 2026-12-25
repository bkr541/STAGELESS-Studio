import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_BITCRUSH_PRESET_MANIFEST as manifest } from '../presets/Cinema2BitcrushPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  BC_BLOCKS, BC_FRAGMENTS, BC_GROUP, BC_PYLONS, BC_RAIL_RADII, BC_WINDOWS, BITCRUSH_BLOCKS, BITCRUSH_CAMERA_BOUNDS, BITCRUSH_HERO_FOV, BITCRUSH_PATTERN_CYCLE, BITCRUSH_PATTERNS,
  BITCRUSH_PYLONS, BITCRUSH_VIEWS, bcHash, bitcrushDefaultInput, bitcrushOrbitPoints, bitcrushField, bitcrushVerticalFov, createBitcrushField, type BitcrushInput,
} from '../modules/bitcrush/BitcrushDomain'
import { BITCRUSH_MUSICAL_AUTHORING } from '../modules/bitcrush/BitcrushMusicalAuthoring'
import { BitcrushPerformance, bitcrushMinorGap, bitcrushRuptureGap } from '../modules/bitcrush/BitcrushPerformance'
import { BitcrushScene } from '../modules/bitcrush/BitcrushScene'

const input = (patch: Partial<BitcrushInput> = {}): BitcrushInput => ({ ...bitcrushDefaultInput(), beat: 1.3, seconds: 0.5, bass: 0.3, mid: 0.3, high: 0.4, energy: 0.6, ...patch })
const field = (patch: Partial<BitcrushInput>) => bitcrushField(input(patch), createBitcrushField())
const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

interface Options { time: number; values?: Record<string, unknown>; playing?: boolean; paused?: boolean; present?: boolean; kick?: string; revision?: number; dt?: number; bpm?: number }
function context({ time, values = {}, playing = true, paused = false, present = true, kick, revision = 0, dt = 0.1, bpm }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: dt, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { upstream: { sourceId: 'file', trackId: 'track', timeSec: time }, discontinuity: { generation: 0 }, rhythm: { bpm: { available: bpm != null, value: bpm ?? null }, kick: kick ? { id: kick, strength: 1 } : null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: present, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: time, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
const run = (performance: BitcrushPerformance, from: number, to: number, options: Omit<Options, 'time'> = {}) => {
  const dt = options.dt ?? 0.1
  for (let time = from; time <= to + 1e-6; time += dt) performance.update(context({ time, ...options }))
}
/** Plays 1 s of nothing so the idol is engaged, and returns the next time to use. */
const engaged = (performance = new BitcrushPerformance(), values: Record<string, unknown> = {}) => { run(performance, 0, 1.5, { values }); return performance }

describe('BITCRUSH manifest', () => {
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(manifest.id).toBe('drmvyz.cinema2.bitcrush')
    expect(label('Pattern').options!.map(o => o.value)).toEqual(['raster-ascent', 'jaw-snap', 'total-corruption', 'respawn', 'counter-code', 'clockwork-grid', 'core-exposure', 'packet-cascade'])
    expect(label('Pattern').defaultValue).toBe('raster-ascent')
    expect(label('Pattern Change').defaultValue).toBe(false)
    expect(label('Trigger').defaultValue).toBe('bar4')
    expect(label('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(label('Trigger').options).toHaveLength(11)
    expect(label('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'bitcrush-pattern-change', value: true }])
    expect(manifest.parameters!.filter(p => p.group === 'Pattern').sort((a, b) => a.order! - b.order!).map(p => p.label)).toEqual(['Pattern', 'Pattern Change', 'Trigger'])
    expect(validMusicalAuthoring(BITCRUSH_MUSICAL_AUTHORING)).toBe(true)
  })

  it('has exactly the four parent groups, in the specified order, with the specified defaults and ranges', () => {
    const parents = new Set(manifest.parameters!.map(p => p.designParentGroup).filter(Boolean))
    expect(parents).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    const master = manifest.parameters!.filter(p => p.designParentGroup === 'master-controls').sort((a, b) => a.order! - b.order!).map(p => p.label)
    expect(master.filter(l => l !== 'Quality Mode' && l !== 'Quality')).toEqual(['Auto Performance', 'BPM Sync', 'Master Intensity', 'Motion Amount', 'Music Reactivity', 'Camera Motion', 'Camera Motion Intensity'])
    const defaults: Record<string, unknown> = {
      'Auto Performance': false, 'BPM Sync': true, 'Master Intensity': 0.85, 'Motion Amount': 0.65, 'Music Reactivity': 0.8, 'Camera Motion': true, 'Camera Motion Intensity': 0.45,
      'Row Displacement': 0.45, 'Raster Speed': 1, 'Charge Intensity': 0.55, 'Jaw Attacks': true, 'Attack Force': 0.65, 'Pressure Waves': true, 'Wave Extent': 0.65,
      'Total Corruption': true, 'Fracture Extent': 0.65, 'Respawn Speed': 1, 'Packet Density': 0.55, 'World Signal Intensity': 0.55, 'Core Glow': 0.62, 'Ground Response': 0.55,
      Bloom: 0.28, Haze: 0.2,
    }
    for (const [name, value] of Object.entries(defaults)) expect(label(name).defaultValue, name).toBe(value)
    expect(label('Raster Speed')).toMatchObject({ min: 0.25, max: 2 })
    expect(label('Respawn Speed')).toMatchObject({ min: 0.5, max: 1.75 })
    expect(label('Bloom')).toMatchObject({ min: 0, max: 0.65 })
    expect(label('Haze')).toMatchObject({ min: 0, max: 0.45 })
    expect(label('Camera Motion Intensity').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'bitcrush-camera-motion', value: true }])
    expect(label('Field of View').designParentGroup).toBe('effects')
    expect(label('Field of View').defaultValue).toBeCloseTo(BITCRUSH_HERO_FOV, 0)
    const colors = manifest.parameters!.filter(p => p.designParentGroup === 'palette')
    expect(colors.map(p => [p.label, p.defaultValue])).toEqual([
      ['Shell', [expect.closeTo(0x85 / 255, 3), expect.closeTo(0x43 / 255, 3), expect.closeTo(0xba / 255, 3), 1]],
      ['Eye / Charge', [1, expect.closeTo(0xad / 255, 3), expect.closeTo(0x45 / 255, 3), 1]],
      ['Teeth', expect.any(Array)], ['Core Highlight', expect.any(Array)], ['Corruption', expect.any(Array)], ['Data Signal', expect.any(Array)], ['Background', expect.any(Array)],
    ])
    // Palette and signal keys never share a module parameter.
    const keys = Object.keys(manifest.modules![0]!.parameterBindings!)
    expect(keys).toContain('eye-color'); expect(keys).not.toContain('energy')
  })

  it('declares each Mood Conductor drive of the matrix and bounds it by the control', () => {
    const rules = manifest.choreography!.rules!.filter(rule => String(rule.id).startsWith('bitcrush-auto-'))
    const drives = rules.flatMap(rule => rule.actions.map(action => ({ source: (rule.source as { path: string }).path, property: (action.target as { property: string }).property, value: action.value, operation: action.operation })))
    const want = [
      ['mood.build', 'raster-speed', 1.45], ['mood.drive', 'raster-speed', 1.18], ['mood.tension', 'row-displacement', 1.35], ['mood.build', 'charge-intensity', 1.6],
      ['mood.activity', 'packet-density', 1.35], ['mood.peak', 'attack-force', 1.3], ['mood.peak', 'fracture-extent', 1.25], ['mood.momentum', 'world-signal', 1.4],
      ['mood.energy', 'core-glow', 1.35], ['mood.calm', 'haze', 1.15], ['mood.shock', 'intensity', 1.22],
    ] as const
    for (const [source, property, value] of want) expect(drives, `${source} -> ${property}`).toContainEqual({ source, property, value, operation: 'multiply' })
    for (const rule of rules) expect(rule.enabledParameter).toEqual({ $ref: 'bitcrush-auto-performance' })
    expect(label('Pattern Change').metadata).toMatchObject({ moodPolicy: 'patternChange' })
    expect(label('Trigger').metadata).toMatchObject({ moodPolicy: 'trigger' })
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
  })
})

describe('BITCRUSH idol', () => {
  it('is a recognisable block idol inside the instance budget, with every group addressable', () => {
    const B = BITCRUSH_BLOCKS
    expect(BC_BLOCKS).toBeGreaterThanOrEqual(800); expect(BC_BLOCKS).toBeLessThanOrEqual(1400)
    for (const group of Object.keys(BC_GROUP) as (keyof typeof BC_GROUP)[]) expect(B.counts[group], group).toBeGreaterThan(0)
    expect(B.counts.eye).toBe(4)
    expect(B.stdCount + B.counts.eye + B.counts.core + B.counts.lattice).toBe(BC_BLOCKS)
    for (let b = 0; b < BC_BLOCKS; b++) {
      expect(Number.isFinite(B.rest[b * 3]! + B.rest[b * 3 + 1]! + B.rest[b * 3 + 2]!)).toBe(true)
      expect(B.seed[b]).toBeGreaterThanOrEqual(0); expect(B.seed[b]).toBeLessThan(1)
    }
    // Width of about ten to eleven metres and a crown near the reference height.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (let b = 0; b < B.stdCount; b++) if (B.group[b] === BC_GROUP.shell) { minX = Math.min(minX, B.rest[b * 3]!); maxX = Math.max(maxX, B.rest[b * 3]!); minY = Math.min(minY, B.rest[b * 3 + 1]!); maxY = Math.max(maxY, B.rest[b * 3 + 1]!) }
    expect(maxX - minX).toBeGreaterThan(9); expect(maxX - minX).toBeLessThan(11.5)
    expect(minY).toBeLessThan(3); expect(maxY).toBeGreaterThan(11)
    // The eyes sit in the dark recess, behind the shell's front face, and the jaw group is the lower face only.
    const frontOf = (i: number, j: number) => { for (let b = 0; b < B.stdCount; b++) if (B.group[b] === BC_GROUP.shell && B.col[b] === i && B.row[b] === j) return B.rest[b * 3 + 2]!; return null }
    for (let b = B.stdCount; b < BC_BLOCKS; b++) if (B.group[b] === BC_GROUP.eye) expect(B.rest[b * 3 + 2]!).toBeLessThan(2.9)
    expect(frontOf(0, 5)!).toBeGreaterThan(frontOf(9, 5)!)
    for (let b = 0; b < B.stdCount; b++) if (B.jaw[b]) expect(B.row[b]!).toBeLessThanOrEqual(-6)
    expect(B.tick.reduce((a, c) => a + c, 0)).toBeGreaterThan(10)
  })

  it('lays out the world within its budgets and clear of every camera', () => {
    expect(BC_PYLONS).toBe(18); expect(BITCRUSH_PYLONS).toHaveLength(18)
    expect(BC_RAIL_RADII).toEqual([3.1, 5.6, 8.1, 11.5])
    expect(BC_FRAGMENTS).toBeGreaterThanOrEqual(300); expect(BC_FRAGMENTS).toBeLessThanOrEqual(700)
    expect(BC_WINDOWS).toBeLessThanOrEqual(8)
    for (const p of BITCRUSH_PYLONS) { expect(Math.abs(p.x)).toBeGreaterThanOrEqual(9.7 - 1e-6); expect(Math.abs(p.x)).toBeLessThanOrEqual(16 + 1e-6); expect(p.z).toBeLessThanOrEqual(-6 + 1e-6) }
    for (const view of Object.values(BITCRUSH_VIEWS)) for (let axis = 0; axis < 3; axis++) {
      expect(view.position[axis]).toBeGreaterThanOrEqual(BITCRUSH_CAMERA_BOUNDS.min[axis]!); expect(view.position[axis]).toBeLessThanOrEqual(BITCRUSH_CAMERA_BOUNDS.max[axis]!)
    }
    // The hero is the reference shot: design (6.3, -27, 10.3) is (6.3, 10.3, 27) in Three, and a 40 mm lens is 28.4 degrees vertical in 16:9.
    expect(BITCRUSH_VIEWS.hero.position[0]).toBeCloseTo(6.3, 5); expect(BITCRUSH_VIEWS.hero.position[1]).toBeCloseTo(10.3, 5); expect(BITCRUSH_VIEWS.hero.position[2]).toBeCloseTo(27, 5)
    expect(BITCRUSH_HERO_FOV).toBeCloseTo(28.4, 1)
    expect(bitcrushVerticalFov(34)).toBeGreaterThan(bitcrushVerticalFov(41))
    // No fragment path may reach a camera: orbit and lane fragments stay behind z 14 and below 16 m.
    const f = createBitcrushField()
    for (let beat = 0; beat < 64; beat += 1.7) {
      bitcrushField(input({ beat, fracture: 1, worldSignal: 1, packetDensity: 1 }), f)
      for (let n = 0; n < BC_FRAGMENTS; n++) { if (f.fragScale[n]! < 0.01) continue; expect(f.fragPos[n * 3 + 2]!).toBeLessThan(16); expect(f.fragPos[n * 3 + 1]!).toBeLessThan(30) }
    }
  })
})

describe('BITCRUSH field', () => {
  it('gives eight patterns that are different programs', () => {
    expect(BITCRUSH_PATTERNS).toHaveLength(8)
    expect(BITCRUSH_PATTERN_CYCLE).toEqual(['raster-ascent', 'counter-code', 'clockwork-grid', 'jaw-snap', 'core-exposure', 'packet-cascade', 'total-corruption', 'respawn'])
    const shapes = BITCRUSH_PATTERNS.map(({ value }) => {
      // A beat chosen away from every program's quiet point.
      const f = field({ pattern: value, beat: 5.6, bass: 0.5, sub: 0.5, hit: 0.3 })
      return JSON.stringify([f.off, f.glow, f.scale, f.rowShift, f.fragScale].map(a => Array.from(a, v => v.toFixed(2)).join(',')))
    })
    expect(new Set(shapes).size).toBe(8)
  })

  it('moves rows, depth, the jaw, the shell and the core: each pattern shows its own signature', () => {
    const rows = (f: ReturnType<typeof field>) => Math.max(...f.rowShift.map(Math.abs))
    expect(rows(field({ pattern: 'raster-ascent', beat: 3 }))).toBeGreaterThan(0.2)
    expect(rows(field({ pattern: 'counter-code', beat: 3.4 }))).toBeGreaterThan(0.2)
    // Counter Code slides neighbouring rows opposite ways; Raster Ascent lights a travelling band.
    const code = field({ pattern: 'counter-code', beat: 3.4 })
    let opposed = 0
    for (let r = 0; r + 1 < code.rowShift.length; r++) if (code.rowShift[r]! * code.rowShift[r + 1]! < -1e-4) opposed++
    expect(opposed).toBeGreaterThan(4)
    const scanA = field({ pattern: 'raster-ascent', beat: 1 }), scanB = field({ pattern: 'raster-ascent', beat: 6 })
    expect(scanA.rowScan.indexOf(Math.max(...scanA.rowScan))).toBeLessThan(scanB.rowScan.indexOf(Math.max(...scanB.rowScan)))
    // Clockwork Grid pushes a diagonal of cubes out in depth.
    const grid = field({ pattern: 'clockwork-grid', beat: 2.2 })
    let pushed = 0
    for (let b = 0; b < BITCRUSH_BLOCKS.stdCount; b++) if (BITCRUSH_BLOCKS.group[b] === BC_GROUP.shell && grid.off[b * 3 + 2]! > 0.15) pushed++
    expect(pushed).toBeGreaterThan(20); expect(pushed).toBeLessThan(BITCRUSH_BLOCKS.counts.shell / 2)
    // Jaw Snap opens the jaw and Core Exposure parts the face and lights the lattice; Total Corruption throws cuboids.
    expect(field({ pattern: 'jaw-snap', beat: 1.2 }).jawAngle).toBeGreaterThan(0.2)
    expect(field({ pattern: 'jaw-snap', beat: 1.2, jawAttacks: false }).jawAngle).toBe(0)
    const open = field({ pattern: 'core-exposure', beat: 3.2 }), shut = field({ pattern: 'core-exposure', beat: 7.9 })
    expect(open.lattice).toBeGreaterThan(shut.lattice + 0.3)
    const burst = field({ pattern: 'total-corruption', beat: 4.2 })
    expect(burst.broken).toBeGreaterThan(0.2)
    expect(Math.max(...burst.elong)).toBeGreaterThan(1.5)
    expect(field({ pattern: 'total-corruption', beat: 4.2, totalCorruption: false }).broken).toBe(0)
    // Packet Cascade runs packets along the lanes.
    expect(field({ pattern: 'packet-cascade', beat: 5 }).packets).toBe(1)
    const lanes = (f: ReturnType<typeof field>) => Array.from(f.fragScale.slice(170, 340)).filter(v => v > 0.02).length
    expect(lanes(field({ pattern: 'packet-cascade', beat: 5, packetDensity: 1 }))).toBeGreaterThan(lanes(field({ pattern: 'raster-ascent', beat: 5, packetDensity: 1 })) * 2)
  })

  it('swings the lower jaw about its hinge and nothing above it', () => {
    const closed = field({ pattern: 'raster-ascent', jaw: 0 }), wide = field({ pattern: 'raster-ascent', jaw: 1, thrust: 1 })
    let lowerMoved = 0, upperMoved = 0
    for (let b = 0; b < BITCRUSH_BLOCKS.stdCount; b++) {
      const d = Math.hypot(wide.off[b * 3]! - closed.off[b * 3]!, wide.off[b * 3 + 1]! - closed.off[b * 3 + 1]!, wide.off[b * 3 + 2]! - closed.off[b * 3 + 2]!)
      if (BITCRUSH_BLOCKS.jaw[b]) { if (d > 0.4) lowerMoved++ } else if (d > 0.05) upperMoved++
    }
    expect(lowerMoved).toBeGreaterThan(15); expect(upperMoved).toBe(0)
    expect(wide.mouthHot).toBeGreaterThan(0.5); expect(wide.core).toBeGreaterThan(closed.core)
  })

  it('bursts the shell outward in a ripple, and rebuilds it row by row', () => {
    const calm = field({ beat: 2, fracture: 0 }), gone = field({ beat: 2, fracture: 1, fractureExtent: 1 }), small = field({ beat: 2, fracture: 1, fractureExtent: 0.1 })
    const travel = (f: ReturnType<typeof field>) => { let max = 0; for (let b = 0; b < BITCRUSH_BLOCKS.stdCount; b++) max = Math.max(max, Math.hypot(f.off[b * 3]!, f.off[b * 3 + 1]!, f.off[b * 3 + 2]!)); return max }
    expect(travel(calm)).toBeLessThan(1)
    expect(travel(gone)).toBeGreaterThan(4); expect(travel(gone)).toBeGreaterThan(travel(small) * 1.5)
    expect(gone.broken).toBeGreaterThan(0.9)
    const midway = field({ beat: 2, fracture: 0.35 })
    expect(midway.broken).toBeGreaterThan(0.01); expect(midway.broken).toBeLessThan(gone.broken)
    // Debris fragments only exist while the shell is broken.
    const debris = (f: ReturnType<typeof field>) => Array.from(f.fragScale.slice(340)).filter(v => v > 0.02).length
    expect(debris(calm)).toBe(0); expect(debris(gone)).toBeGreaterThan(60)
    // A respawn in progress slides the rows in from the sides, then settles.
    const rebuilding = field({ beat: 2, assemble: 0.4 }), done = field({ beat: 2, assemble: 1 })
    const sideways = (f: ReturnType<typeof field>) => { let max = 0; for (let b = 0; b < BITCRUSH_BLOCKS.stdCount; b++) max = Math.max(max, Math.abs(f.off[b * 3]!)); return max }
    expect(sideways(rebuilding)).toBeGreaterThan(sideways(done) + 0.3)
    const smallest = (f: ReturnType<typeof field>) => Math.min(...f.scale.slice(0, BITCRUSH_BLOCKS.stdCount))
    expect(smallest(rebuilding)).toBeLessThan(0.6); expect(smallest(done)).toBeGreaterThan(0.99)
  })

  it('is dark and still when idle, pure in its input and finite everywhere', () => {
    const idle = field({ engage: 0, bass: 1, sub: 1, pattern: 'raster-ascent', fracture: 0, charge: 1, hit: 1, flash: 1 })
    expect(Math.max(...idle.rowScan)).toBe(0)
    expect(Math.max(...idle.waveLevel)).toBe(0)
    expect(idle.eyes).toBeLessThan(0.7)
    const a = field({ pattern: 'counter-code', beat: 9.3, fracture: 0.4, jaw: 0.5 }), b = field({ pattern: 'counter-code', beat: 9.3, fracture: 0.4, jaw: 0.5 })
    expect(Array.from(a.off)).toEqual(Array.from(b.off)); expect(Array.from(a.fragPos)).toEqual(Array.from(b.fragPos))
    for (const { value } of BITCRUSH_PATTERNS) for (let beat = 0; beat < 32; beat += 0.7) {
      const f = field({ pattern: value, beat, bass: 1, sub: 1, fracture: 0.8, jaw: 1, thrust: 1, charge: 1, flash: 1, hit: 1, rowKick: 1, assemble: 0.5 })
      for (const array of [f.off, f.rot, f.scale, f.elong, f.glow, f.fragPos, f.fragScale, f.rowShift, f.pylon, f.railLevel]) expect(array.every(Number.isFinite)).toBe(true)
    }
  })

  it('responds to its controls: Row Displacement, Raster Speed, Fracture Extent, Core Glow, Packet Density, World Signal and Ground Response', () => {
    const maxRow = (patch: Partial<BitcrushInput>) => Math.max(...field({ pattern: 'raster-ascent', beat: 3, ...patch }).rowShift.map(Math.abs))
    expect(maxRow({ rowDisplacement: 1 })).toBeGreaterThan(maxRow({ rowDisplacement: 0.1 }) * 2)
    expect(maxRow({ rowDisplacement: 0 })).toBeLessThan(maxRow({ rowDisplacement: 0.5 }))
    const scanAt = (rasterSpeed: number) => { const f = field({ pattern: 'raster-ascent', beat: 3, rasterSpeed }); return f.rowScan.indexOf(Math.max(...f.rowScan)) }
    expect(scanAt(2)).not.toBe(scanAt(0.25))
    expect(field({ pattern: 'raster-ascent', coreGlow: 1, jaw: 1 }).core).toBeGreaterThan(field({ pattern: 'raster-ascent', coreGlow: 0, jaw: 1 }).core + 0.3)
    const lanes = (patch: Partial<BitcrushInput>) => Array.from(field({ pattern: 'packet-cascade', beat: 5, ...patch }).fragScale.slice(170, 340)).filter(v => v > 0.02).length
    expect(lanes({ packetDensity: 1 })).toBeGreaterThan(lanes({ packetDensity: 0.1 })); expect(lanes({ packetDensity: 0 })).toBe(0)
    expect(field({ worldSignal: 1, energy: 1 }).stripGain).toBeGreaterThan(field({ worldSignal: 0.1, energy: 1 }).stripGain * 2)
    expect(field({ groundResponse: 1, sub: 1 }).floor).toBeGreaterThan(field({ groundResponse: 0, sub: 1 }).floor + 0.3)
    const waves = bitcrushDefaultInput(); waves.waveAge[0] = 1; waves.waveStrength[0] = 1
    expect(Math.max(...bitcrushField({ ...waves, pressureWaves: true }).waveLevel)).toBeGreaterThan(0.3)
    expect(Math.max(...bitcrushField({ ...waves, pressureWaves: false }).waveLevel)).toBe(0)
    expect(field({ motion: 1, pattern: 'jaw-snap', beat: 1.2 }).jawAngle).toBeGreaterThan(field({ motion: 0.1, pattern: 'jaw-snap', beat: 1.2 }).jawAngle * 2)
  })
})

describe('BITCRUSH performance', () => {
  it('is dark without a source, engages while playing, holds on pause and resets on seek', () => {
    const performance = new BitcrushPerformance()
    run(performance, 0, 1, { present: false, playing: false })
    expect(performance.inspect()).toMatchObject({ engage: 0, state: 'dormant', windows: 0 })
    run(performance, 1.1, 4, { values: { pattern: 'counter-code' } })
    expect(performance.inspect().engage).toBeGreaterThan(0.9)
    expect(Math.max(...performance.field.rowScan)).toBeGreaterThan(0)
    performance.update(context({ time: 4, paused: true, values: { pattern: 'counter-code' } }))
    const held = Array.from(performance.field.rowShift)
    performance.update(context({ time: 4, paused: true, values: { pattern: 'counter-code' } }))
    expect(Array.from(performance.field.rowShift)).toEqual(held)
    performance.update(context({ time: 1, values: { pattern: 'counter-code' } }))
    const fresh = new BitcrushPerformance(); fresh.update(context({ time: 1, values: { pattern: 'counter-code' } }))
    expect(Array.from(performance.field.rowShift)).toEqual(Array.from(fresh.field.rowShift))
    // A stop quiets everything.
    run(performance, 1.1, 2, { values: { pattern: 'counter-code', kick: 1, bass: 1 } })
    run(performance, 2.1, 6, { present: false, playing: false })
    expect(performance.inspect().engage).toBeLessThan(0.05)
  })

  it('advances patterns in the specified order only when Pattern Change is on and a new trigger event arrives', () => {
    const performance = new BitcrushPerformance()
    const values = { pattern: 'raster-ascent', trigger: 'kick', 'pattern-change': false }
    run(performance, 0, 1, { values, kick: 'k0' })
    performance.update(context({ time: 1.1, values, kick: 'k1' }))
    expect(performance.pattern).toBe('raster-ascent')
    const on = { ...values, 'pattern-change': true }
    performance.update(context({ time: 1.2, values: on }))
    performance.update(context({ time: 1.3, values: on, kick: 'k2' }))
    expect(performance.pattern).toBe('counter-code')
    performance.update(context({ time: 1.4, values: on, kick: 'k2' }))
    expect(performance.pattern).toBe('counter-code')
    performance.update(context({ time: 1.5, values: on, kick: 'k3' }))
    expect(performance.pattern).toBe('clockwork-grid')
    // A manual edit while Pattern Change is on takes effect at once and holds until the next fresh trigger.
    performance.update(context({ time: 1.6, values: { ...on, pattern: 'respawn' }, revision: 1 }))
    expect(performance.pattern).toBe('respawn')
    performance.update(context({ time: 1.7, values: { ...on, pattern: 'respawn' }, revision: 1 }))
    expect(performance.pattern).toBe('respawn')
    performance.update(context({ time: 1.8, values: { ...on, pattern: 'respawn' }, revision: 1, kick: 'k4' }))
    expect(performance.pattern).toBe('raster-ascent')
  })

  it('snaps the jaw on a kick, rate limited and never queued, and answers a snare differently', () => {
    expect(bitcrushMinorGap(0)).toBeCloseTo(0.22, 5); expect(bitcrushMinorGap(1)).toBeCloseTo(0.12, 5)
    const performance = engaged()
    const kick = { kick: 1, bass: 0.7, sub: 0.7 }
    const tick = (time: number, values: Record<string, unknown>) => performance.update(context({ time, dt: 0.05, values: { pattern: 'raster-ascent', ...values } }))
    tick(2, kick); const first = performance.inspect().minorAttacks
    expect(first).toBe(1)
    tick(2.05, {}); tick(2.1, kick)
    expect(performance.inspect().minorAttacks).toBe(first)
    expect(performance.field.jawAngle).toBeGreaterThan(0.01)
    // No queue: the blocked kick does not fire later.
    for (let t = 2.15; t < 2.4; t += 0.05) tick(t, {})
    expect(performance.inspect().minorAttacks).toBe(first)
    tick(2.45, kick); expect(performance.inspect().minorAttacks).toBe(first + 1)
    // A snare opens no jaw, but jolts the rows and opens a window.
    const quiet = engaged(new BitcrushPerformance()); let peakJaw = 0, peakRows = 0
    quiet.update(context({ time: 2, dt: 0.05, values: { snare: 1 } }))
    for (let t = 2.05; t < 2.4; t += 0.05) { quiet.update(context({ time: t, dt: 0.05, values: {} })); peakJaw = Math.max(peakJaw, quiet.field.jawAngle); peakRows = Math.max(peakRows, ...quiet.field.rowScan) }
    expect(peakJaw).toBe(0); expect(peakRows).toBeGreaterThan(0.1); expect(quiet.inspect().windows).toBe(1)
    // A hi-hat-like kick with no low end does not bite.
    const hat = engaged(new BitcrushPerformance())
    hat.update(context({ time: 2, dt: 0.05, values: { kick: 1, bass: 0, sub: 0 } }))
    expect(hat.inspect().minorAttacks).toBe(0)
  })

  it('ruptures at most once per qualifying drop and per gap, then respawns and settles', () => {
    expect(bitcrushRuptureGap(null)).toBe(10); expect(bitcrushRuptureGap(128)).toBeCloseTo(15, 5); expect(bitcrushRuptureGap(200)).toBe(10)
    const performance = engaged(new BitcrushPerformance(), { pattern: 'raster-ascent' })
    const at = (time: number, values: Record<string, unknown> = {}, bpm?: number) => performance.update(context({ time, values: { pattern: 'raster-ascent', ...values }, bpm }))
    at(2, { drop: 1 })
    expect(performance.inspect()).toMatchObject({ ruptures: 1, state: 'break' })
    let peak = 0
    for (let t = 2.1; t < 2.9; t += 0.1) { at(t, { drop: 1 }); peak = Math.max(peak, performance.field.broken) }
    expect(peak).toBeGreaterThan(0.5)
    expect(performance.inspect().ruptures).toBe(1)
    let sawRespawn = false
    for (let t = 3; t < 6.2; t += 0.1) { at(t); if (performance.state === 'respawn') sawRespawn = true }
    expect(sawRespawn).toBe(true)
    expect(performance.inspect()).toMatchObject({ state: 'assembled', ruptures: 1 }); expect(performance.field.broken).toBeLessThan(0.02)
    // A second drop inside the gap bites but does not rupture; one after the gap does.
    at(6.3, { drop: 1 }); at(6.4)
    expect(performance.inspect().ruptures).toBe(1)
    for (let t = 6.5; t < 12.5; t += 0.1) at(t)
    at(12.6, { drop: 1 })
    expect(performance.inspect().ruptures).toBe(2)
  })

  it('honours the hard permissions: Total Corruption, Jaw Attacks and Pressure Waves', () => {
    const off = (permission: string) => { const p = engaged(new BitcrushPerformance(), { [permission]: false }); return p }
    const noCorruption = off('total-corruption')
    noCorruption.update(context({ time: 2, values: { 'total-corruption': false, drop: 1, bass: 1 } }))
    for (let t = 2.1; t < 4; t += 0.1) noCorruption.update(context({ time: t, values: { 'total-corruption': false, pattern: 'total-corruption' } }))
    expect(noCorruption.inspect().ruptures).toBe(0); expect(noCorruption.field.broken).toBe(0)
    const noJaw = off('jaw-attacks'); let jaw = 0
    noJaw.update(context({ time: 2, dt: 0.05, values: { 'jaw-attacks': false, kick: 1, bass: 1, sub: 1, drop: 1, pattern: 'jaw-snap' } }))
    for (let t = 2.05; t < 3; t += 0.05) { noJaw.update(context({ time: t, dt: 0.05, values: { 'jaw-attacks': false, pattern: 'jaw-snap' } })); jaw = Math.max(jaw, noJaw.field.jawAngle) }
    expect(jaw).toBe(0)
    const noWaves = off('pressure-waves')
    noWaves.update(context({ time: 2, dt: 0.05, values: { 'pressure-waves': false, kick: 1, bass: 1, sub: 1, drop: 1 } }))
    expect(noWaves.inspect().windows).toBe(0); expect(Math.max(...noWaves.field.waveLevel)).toBe(0)
  })

  it('keeps the pressure windows within the cap set by Wave Extent', () => {
    const open = (extent: number) => {
      const performance = engaged(new BitcrushPerformance(), { 'wave-extent': extent })
      let peak = 0
      for (let n = 0; n < 12; n++) {
        performance.update(context({ time: 2 + n * 0.25, dt: 0.05, values: { 'wave-extent': extent, kick: 1, bass: 1, sub: 1, drop: n % 2 ? 0 : 1 } }))
        performance.update(context({ time: 2.05 + n * 0.25, dt: 0.05, values: { 'wave-extent': extent } }))
        peak = Math.max(peak, performance.inspect().windows)
      }
      return peak
    }
    expect(open(0)).toBe(1); expect(open(1)).toBeLessThanOrEqual(BC_WINDOWS); expect(open(1)).toBeGreaterThan(open(0))
  })

  it('charges on a build and drops charge on silence', () => {
    const performance = engaged(new BitcrushPerformance(), { 'charge-intensity': 1 })
    run(performance, 1.6, 5, { values: { build: 1, 'charge-intensity': 1 } })
    expect(performance.state).toBe('charge')
    expect(performance.field.eyes).toBeGreaterThan(0.6)
    run(performance, 5.1, 9, { values: {} })
    expect(performance.state).toBe('assembled')
  })

  it('chooses the arrangement\'s pattern only with Auto Performance on', () => {
    expect(Object.values(BITCRUSH_MUSICAL_AUTHORING.preferredParentPatternsByRole).flat().every(p => BITCRUSH_PATTERNS.some(q => q.value === p))).toBe(true)
    expect(new Set(BITCRUSH_MUSICAL_AUTHORING.bindings.map(b => b.role))).toEqual(new Set(['primary', 'secondary', 'accent', 'atmosphere', 'camera', 'impact']))
    expect(BITCRUSH_MUSICAL_AUTHORING.defaultPatternHoldBars).toBeGreaterThanOrEqual(4)
    const performance = engaged(new BitcrushPerformance(), { pattern: 'clockwork-grid' })
    expect(performance.inspect().musical).toBeNull(); expect(performance.pattern).toBe('clockwork-grid')
  })
})

describe('BITCRUSH camera', () => {
  const plan = compileCinema2NativePreset(manifest).plan!
  const build = (motion: boolean) => {
    const state = new Cinema2ParameterState(plan.parameters)
    state.setPersistentValue('bitcrush-camera-motion' as never, motion)
    const resolver = new Cinema2FinalValueResolver(plan.targets, { resolveBaseValue: target => target.parameterId == null ? target.authoredBaseValue : state.getValue(target.parameterId) })
    return { state, runtime: new Cinema2CameraRuntime(plan, state, resolver, new Cinema2SpatialRuntime(plan.scene, plan.targets.targets, resolver)) }
  }
  let t = 0
  const frame = (): Cinema2ModuleFrameReadContext => {
    t += 1 / 30
    return { frameId: Math.round(t * 30) + 1, timestampMs: t * 1000, deltaTimeSec: 1 / 30, elapsedTimeSec: t, viewport: { width: 1600, height: 900, dpr: 1 }, contextGeneration: 1, audio: null, director: null, mood: null } as unknown as Cinema2ModuleFrameReadContext
  }
  const pose = (runtime: Cinema2CameraRuntime) => [...runtime.getFrame().position]
  it('starts on the hero reference shot and holds it exactly when Camera Motion is off, but moves when it is on', () => {
    const still = build(false)
    for (let i = 0; i < 20; i++) still.runtime.update(frame())
    const first = pose(still.runtime)
    for (let i = 0; i < 300; i++) still.runtime.update(frame())
    expect(pose(still.runtime)).toEqual(first)
    expect(first[0]).toBeCloseTo(BITCRUSH_VIEWS.hero.position[0], 1); expect(first[1]).toBeCloseTo(BITCRUSH_VIEWS.hero.position[1], 1); expect(first[2]).toBeCloseTo(BITCRUSH_VIEWS.hero.position[2], 1)
    expect(still.runtime.getFrame().fovDegrees).toBeCloseTo(manifest.parameters!.find(p => p.label === 'Field of View')!.defaultValue as number, 5)
    const moving = build(true)
    for (let i = 0; i < 20; i++) moving.runtime.update(frame())
    const start = pose(moving.runtime)
    for (let i = 0; i < 300; i++) moving.runtime.update(frame())
    expect(Math.hypot(...pose(moving.runtime).map((v, k) => v - start[k]!))).toBeGreaterThan(0.01)
  })
  it('orbits the idol in every view, and goes all the way round in the 360 view', () => {
    expect(label('Camera View').options!.map(o => o.label)).toEqual(['Hero Front', 'Raster Ascent Low', 'Jaw Snap Right', '360 Orbit', 'Respawn Left'])
    for (const view of ['hero', 'raster', 'jaw', 'corruption', 'respawn'] as const) {
      const moving = build(true)
      moving.state.setPersistentValue('bitcrush-camera-view' as never, view)
      const angles: number[] = [], spots: number[][] = []
      // Forty-five seconds covers more than one loop of every view at the default Camera Motion Intensity.
      for (let i = 0; i < 30 * 52; i++) { moving.runtime.update(frame()); if (i % 30 === 0) { const p = pose(moving.runtime); spots.push(p); angles.push(Math.atan2(p[0]!, p[2]!) * 180 / Math.PI) } }
      const width = Math.max(...spots.map(p => p[0]!)) - Math.min(...spots.map(p => p[0]!))
      expect(width, view).toBeGreaterThan(20)
      if (view === 'corruption') {
        expect(Math.min(...spots.map(p => p[2]!))).toBeLessThan(-20); expect(Math.max(...angles)).toBeGreaterThan(150); expect(Math.min(...angles)).toBeLessThan(-150)
      } else expect(Math.min(...spots.map(p => p[2]!)), view).toBeGreaterThan(0)
    }
  })
  it('loads settings saved with the view the 360 orbit replaced', () => {
    const state = new Cinema2ParameterState(plan.parameters)
    expect(state.setPersistentValue('bitcrush-camera-view' as never, 'corruption').ok).toBe(true)
    expect(new Cinema2ParameterState(plan.parameters).restore(state.serialize()).ok).toBe(true)
  })
  it('frames every view on the idol at the shared lens', () => {
    for (const [name, view] of Object.entries(BITCRUSH_VIEWS)) {
      expect(view.fov, name).toBeCloseTo(BITCRUSH_HERO_FOV, 5)
      const toTarget = [view.target[0] - view.position[0], view.target[1] - view.position[1], view.target[2] - view.position[2]]
      expect(toTarget[2], name).toBeLessThan(0)
      // The target is on the idol: inside its footprint and between the floor and the crown.
      expect(Math.abs(view.target[0])).toBeLessThan(2); expect(view.target[1]).toBeGreaterThan(5); expect(view.target[1]).toBeLessThan(9)
    }
  })
})

describe('BITCRUSH geometry', () => {
  it('builds finite bounded geometry within the draw-call budget, dims with Master Intensity, follows the palette and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new BitcrushScene({ THREE } as never, parent)
    const performance = new BitcrushPerformance()
    run(performance, 0, 5, { values: { pattern: 'total-corruption', 'world-signal': 1 } })
    scene.apply(performance, 'high')
    scene.root.traverse(node => {
      const mesh = node as THREE.InstancedMesh
      if (mesh.isMesh) {
        expect(Array.from(mesh.geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
        if (mesh.isInstancedMesh) expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite)).toBe(true)
      }
    })
    expect(scene.drawCalls).toBeLessThan(30)
    expect(scene.triangles()).toBeGreaterThan(20000); expect(scene.triangles()).toBeLessThan(150000)
    const colorSum = (name: string) => { let sum = 0; (scene.root.getObjectByName(name) as THREE.InstancedMesh).instanceColor!.array.forEach(v => { sum += v }); return sum }
    const lit = colorSum('idol-emissive')
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(colorSum('idol-emissive')).toBeLessThan(lit * 0.5)
    performance.intensity = 0.85
    // The Eye / Charge color drives the pupils and nothing else in the emissive idol.
    const eyeColor = () => { const array = (scene.root.getObjectByName('idol-emissive') as THREE.InstancedMesh).instanceColor!.array; const index = BITCRUSH_BLOCKS.stdCount; void index; return Array.from(array.slice(0, 3)) }
    scene.apply(performance, 'high'); const amber = eyeColor()
    performance.palette.eye = [0.1, 0.9, 0.2, 1]
    scene.apply(performance, 'high'); const green = eyeColor()
    expect(green).not.toEqual(amber); expect(green[1]).toBeGreaterThan(green[0]!)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
  it('surrounds the idol with a city on every side and keeps the camera orbits clear', () => {
    const scene = new BitcrushScene({ THREE } as never, new THREE.Group())
    const performance = new BitcrushPerformance()
    run(performance, 0, 3)
    scene.apply(performance, 'high')
    const matrix = new THREE.Matrix4(), box = new THREE.Box3(), unit = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5))
    const boxes = (name: string) => {
      const mesh = scene.root.getObjectByName(name) as THREE.InstancedMesh
      expect(mesh, name).toBeDefined()
      return Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, matrix); return box.copy(unit).applyMatrix4(matrix).clone() }).filter(b => !b.isEmpty() && b.max.x > b.min.x)
    }
    for (const name of ['city-towers', 'arcade', 'pixel-icons', 'equalizer', 'ridge', 'stars'].map(n => n === 'arcade' ? 'cabinets' : n)) {
      const quarters = new Set(boxes(name).map(b => Math.floor((Math.atan2((b.min.x + b.max.x), (b.min.z + b.max.z)) / Math.PI + 1) * 2) % 4))
      expect(quarters.size, name).toBe(4)
    }
    const solid = ['city-towers', 'cabinets', 'cabinet-screens', 'pixel-icons', 'equalizer', 'halos', 'pylons'].flatMap(boxes)
    for (const view of ['hero', 'raster', 'jaw', 'corruption', 'respawn'] as const) for (const { position } of bitcrushOrbitPoints(view)) {
      const eye = new THREE.Vector3(...position)
      expect(solid.some(b => b.distanceToPoint(eye) < 1), `${view} ${position.map(Math.round)}`).toBe(false)
    }
    scene.dispose()
  })
  it('hashes deterministically', () => { expect(bcHash(3, 4, 5)).toBe(bcHash(3, 4, 5)); expect(bcHash(3, 4, 5)).not.toBe(bcHash(3, 4, 6)) })
})
