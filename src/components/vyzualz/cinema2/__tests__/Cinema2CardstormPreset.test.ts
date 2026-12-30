import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_CARDSTORM_PRESET_MANIFEST as manifest } from '../presets/Cinema2CardstormPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  CARDSTORM_CARDS, CARDSTORM_GLYPHS, CARDSTORM_PATTERNS, CS_ATLAS_CELL, CS_ATLAS_COLUMNS, CS_MAX_CARDS, CS_NEAREST_DEPTH,
  cardstormGlyphAtlas, cardstormPose, cardstormPoseInput, type CardstormPose,
} from '../modules/cardstorm/CardstormDomain'
import { CARDSTORM_MUSICAL_AUTHORING } from '../modules/cardstorm/CardstormMusicalAuthoring'
import { CardstormPerformance } from '../modules/cardstorm/CardstormPerformance'
import { CardstormScene, cardstormWisp } from '../modules/cardstorm/CardstormScene'

const label = (name: string) => manifest.parameters!.find(p => p.label === name)!
const pose = (): CardstormPose => ({ x: 0, y: 0, z: 0, q: [0, 0, 0, 1], scale: 1 })

interface Options { time: number; values?: Record<string, unknown>; playing?: boolean; paused?: boolean; revision?: number }
function context({ time, values = {}, playing = true, paused = false, revision = 0 }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: 0.05, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { upstream: { sourceId: 'file', trackId: 'track', timeSec: time }, discontinuity: { generation: 0 }, rhythm: { bpm: { available: true, value: 120 }, kick: null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: playing || paused, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: time, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
let clock = 0
const run = (performance: CardstormPerformance, seconds: number, options: Omit<Options, 'time'> = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) { clock += 0.05; performance.update(context({ time: clock, ...options })) }
}
const engaged = (values: Record<string, unknown> = {}) => { const performance = new CardstormPerformance(); clock = 0; run(performance, 2, { values }); return performance }

describe('CARDSTORM manifest', () => {
  it('compiles cleanly with the shared control contract and an SVG-only suit slot', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(manifest.mediaSlots).toEqual([{ id: 'cardstorm-suit-art', label: 'Suit Artwork', accepts: ['svg'] }])
    expect(manifest.modules![0]!.media).toEqual({ suitArt: { $ref: 'cardstorm-suit-art' } })
    expect(label('Pattern').options).toHaveLength(8)
    expect(label('Pattern Change').defaultValue).toBe(false)
    expect(label('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(label('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'cardstorm-pattern-change', value: true }])
    expect(manifest.parameters!.filter(p => p.group === 'Pattern').map(p => p.label)).toEqual(['Pattern', 'Pattern Change', 'Trigger'])
    expect(label('BPM Sync').designParentGroup).toBe('master-controls')
    expect(new Set(manifest.parameters!.map(p => p.designParentGroup).filter(Boolean))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color')).toHaveLength(9)
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(label('Pattern Change').metadata).toMatchObject({ moodPolicy: 'patternChange' })
    expect(validMusicalAuthoring(CARDSTORM_MUSICAL_AUTHORING)).toBe(true)
  })
})

describe('CARDSTORM deck', () => {
  it('holds the authored 45-card pose when nothing moves', () => {
    expect(CARDSTORM_CARDS).toHaveLength(CS_MAX_CARDS)
    const input = { ...cardstormPoseInput(), motion: 0, phase: 7.3 }, out = pose()
    CARDSTORM_CARDS.forEach((card, i) => {
      cardstormPose(i, input, out)
      expect([out.x, out.y, out.z]).toEqual([...card.home])
      out.q.forEach((value, k) => expect(value).toBeCloseTo(card.quat[k]!, 6))
    })
  })

  it('gives eight different programs that stay finite and clear of the lens', () => {
    const shapes = CARDSTORM_PATTERNS.map(({ value }) => {
      const out = pose(), values: string[] = []
      for (const phase of [0.4, 5.6, 33]) for (let i = 0; i < CS_MAX_CARDS; i++) {
        cardstormPose(i, { ...cardstormPoseInput(), pattern: value, phase, punch: 1, burst: phase > 30 ? 1 : 0 }, out)
        expect([out.x, out.y, out.z, out.scale, ...out.q].every(Number.isFinite)).toBe(true)
        expect(out.z).toBeLessThanOrEqual(-CS_NEAREST_DEPTH)
        values.push(out.x.toFixed(1), out.y.toFixed(1), out.z.toFixed(1), out.q[1].toFixed(1))
      }
      return values.join()
    })
    expect(new Set(shapes).size).toBe(8)
  })

  it('draws every pip and rank, with every mask cell filled', () => {
    expect(CARDSTORM_GLYPHS.filter(g => g.suit).length).toBeGreaterThan(CS_MAX_CARDS * 5)
    const atlas = cardstormGlyphAtlas(), side = CS_ATLAS_COLUMNS * CS_ATLAS_CELL
    for (let cell = 0; cell < 10; cell++) {
      let covered = 0
      for (let y = 0; y < CS_ATLAS_CELL; y += 2) for (let x = 0; x < CS_ATLAS_CELL; x += 2) covered += atlas[((Math.floor(cell / 4) * CS_ATLAS_CELL + y) * side + (cell % 4) * CS_ATLAS_CELL + x) * 4 + 3]! > 127 ? 1 : 0
      expect(covered, `cell ${cell}`).toBeGreaterThan(80)
    }
  })
})

describe('CARDSTORM performance', () => {
  it('holds still on pause and travels while playing', () => {
    const performance = engaged()
    const before = performance.travel
    run(performance, 1)
    expect(performance.travel).toBeGreaterThan(before + 1)
    run(performance, 0.1, { paused: true, playing: false })
    const held = [...performance.position]
    run(performance, 1, { paused: true, playing: false })
    expect([...performance.position]).toEqual(held)
  })

  it('answers kick, snare, drop and Card Count, and zero reactivity stays quiet', () => {
    const values: Record<string, unknown> = { motion: 0 }
    const performance = engaged(values)
    const restZ = performance.position[2]!
    run(performance, 0.05, { values: { ...values, kick: 1 } })
    expect(performance.position[2]!).toBeGreaterThan(restZ + 0.5)
    run(performance, 0.5, { values })
    run(performance, 0.1, { values: { ...values, snare: 0.8 } })
    expect(performance.flips).toBe(1)
    const x = performance.position[0]!, spreadBefore = Math.abs(performance.position[3]!)
    run(performance, 0.2, { values: { ...values, drop: 1 } })
    expect(performance.bursts).toBe(1)
    expect(Math.abs(performance.position[3]!)).toBeGreaterThan(spreadBefore * 1.2)
    expect(Number.isFinite(x)).toBe(true)
    run(performance, 3, { values: { ...values, 'card-count': 20 } })
    expect(performance.count).toBe(20)
    expect([...performance.scale.slice(20)].every(v => v === 0)).toBe(true)
    const quiet = engaged({ motion: 0, reactivity: 0 })
    const z = quiet.position[5]!
    run(quiet, 0.1, { values: { motion: 0, reactivity: 0, drop: 1 } })
    expect(quiet.position[5]!).toBeCloseTo(z, 4)
  })

  it('advances the pattern only with Pattern Change on, and a manual pick takes over at once', () => {
    const performance = engaged({ pattern: 'cyclone', trigger: 'bar' })
    run(performance, 6, { values: { pattern: 'cyclone', trigger: 'bar' } })
    expect(performance.pattern).toBe('cyclone')
    run(performance, 0.1, { values: { pattern: 'dealer-wall', trigger: 'bar' }, revision: 1 })
    expect(performance.pattern).toBe('dealer-wall')
  })
})

describe('CARDSTORM scene', () => {
  it('drifts the fog on its own clock, whatever the cards are doing, and holds it on pause', () => {
    const fog = (performance: CardstormPerformance) => { const scene = new CardstormScene({ THREE } as never, new THREE.Group()); scene.apply(performance, null); const out = Array.from(scene.fog.instanceMatrix.array); scene.dispose(); return out }
    const drifted = engaged({ pattern: 'void-drift' }), walled = engaged({ pattern: 'dealer-wall', 'flow-speed': 2.5 })
    expect(walled.travel).not.toBeCloseTo(drifted.travel, 1)
    expect(walled.fogTime).toBeCloseTo(drifted.fogTime, 5)
    expect(fog(walled)).toEqual(fog(drifted))
    const before = fog(drifted)
    run(drifted, 3)
    expect(fog(drifted).filter((v, i) => Math.abs(v - before[i]!) > 0.05).length).toBeGreaterThan(30)
    const held = drifted.fogTime
    run(drifted, 1, { playing: false, paused: true })
    expect(drifted.fogTime).toBe(held)
    for (let i = 0; i < 30; i++) for (let time = 0; time < 200; time += 0.5) {
      const now = cardstormWisp(i, time), next = cardstormWisp(i, time + 0.5)
      // A wisp only ever jumps across the picture while it is faded out.
      if (Math.abs(next.x - now.x) > 2) expect(Math.min(now.fade, next.fade)).toBeLessThan(0.2)
    }
  })

  it('draws the void, deck, glyphs, fog and halos in five meshes, swaps the suit for the user artwork and back, and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new CardstormScene({ THREE } as never, parent)
    const performance = engaged()
    scene.apply(performance, null)
    expect(scene.root.children).toHaveLength(5)
    expect(scene.halos.count).toBe(CS_MAX_CARDS)
    expect(Array.from(scene.fog.instanceMatrix.array).every(Number.isFinite)).toBe(true)
    expect(scene.cards.count).toBe(CS_MAX_CARDS)
    expect(scene.glyphs.count).toBe(CARDSTORM_GLYPHS.length)
    expect(Array.from(scene.glyphs.instanceMatrix.array).every(Number.isFinite)).toBe(true)
    expect(scene.customSuit).toBe(false)
    scene.apply(performance, { texture: {}, width: 200, height: 260 } as never)
    expect(scene.customSuit).toBe(true)
    scene.apply(performance, null)
    expect(scene.customSuit).toBe(false)
    expect(scene.triangles()).toBeLessThan(60000)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
