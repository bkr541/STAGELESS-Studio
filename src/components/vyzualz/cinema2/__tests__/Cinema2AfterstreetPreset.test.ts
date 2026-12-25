import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_AFTERSTREET_PRESET_MANIFEST as manifest } from '../presets/Cinema2AfterstreetPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  AFTERSTREET_PATTERNS, AS_FACADE_X, AS_SIGNS, afterstreetSignAssetId, AS_FLOODS, AS_PIECE, AS_WALL, AFTERSTREET_WINDOWS, afterstreetField,
  type AfterstreetFieldInput,
} from '../modules/afterstreet/AfterstreetDomain'
import glyphData from '../modules/afterstreet/AfterstreetGlyphs.generated.json'
import { AfterstreetPerformance } from '../modules/afterstreet/AfterstreetPerformance'
import { AfterstreetScene } from '../modules/afterstreet/AfterstreetScene'
import { CINEMA2_ASSET_RECORDS } from '../assets/Cinema2AssetManifest.generated'
import { AFTERSTREET_MAPS, AFTERSTREET_SURFACES, afterstreetTextureId, type AfterstreetTextures } from '../modules/afterstreet/AfterstreetMaterials'
import { layoutAfterstreetText, normalizeAfterstreetLine, paintAfterstreetPiece } from '../modules/afterstreet/AfterstreetText'
import { AFTERSTREET_MUSICAL_AUTHORING } from '../modules/afterstreet/AfterstreetMusicalAuthoring'

const input: AfterstreetFieldInput = {
  pattern: 'street-pulse', beat: 1.3, bass: 0.4, mid: 0.3, high: 0.5, energy: 0.6, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0,
  bar: 0, phrase: 0, drop: 0, section: 0, impulses: [{ side: 2, age: 0.5, strength: 1 }], waveSpeed: 0.72, engage: 1,
}
const field = (patch: Partial<AfterstreetFieldInput>) => afterstreetField({ ...input, ...patch })

/** A 2D context that records nothing: the scene and painter run without a browser canvas. */
const context2d = () => new Proxy({ createLinearGradient: () => ({ addColorStop: () => {} }) } as Record<string, unknown>, { get: (target, key: string) => (target[key] ??= vi.fn()) }) as unknown as CanvasRenderingContext2D
beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => { const context = context2d(); return { width: 0, height: 0, getContext: () => context } } })
})
afterAll(() => { vi.unstubAllGlobals() })

const textures = () => Object.fromEntries(AFTERSTREET_SURFACES.map(surface => [
  surface, Object.fromEntries(AFTERSTREET_MAPS.map(map => [map, new THREE.Texture()])),
])) as AfterstreetTextures

const signModels = () => Object.fromEntries(AS_SIGNS.map(sign => {
  const model = new THREE.Group()
  model.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.05), new THREE.MeshStandardMaterial({ emissiveMap: new THREE.Texture() })))
  return [sign.model, model]
})) as Record<(typeof AS_SIGNS)[number]['model'], THREE.Group>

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
const run = (performance: AfterstreetPerformance, from: number, to: number, options: Omit<Options, 'time'> = {}) => {
  for (let time = from; time <= to + 1e-6; time += 0.1) performance.update(context({ time, ...options }))
}

describe('AFTERSTREET manifest', () => {
  const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(byLabel('Pattern').options).toHaveLength(6)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(byLabel('Trigger').options).toHaveLength(11)
    expect(byLabel('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'afterstreet-pattern-change', value: true }])
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette')).toHaveLength(5)
    expect(manifest.parameters!.some(p => /motion safety/i.test(p.label ?? ''))).toBe(false)
    expect(validMusicalAuthoring(AFTERSTREET_MUSICAL_AUTHORING)).toBe(true)
  })
  it('offers up to two typed lines through the shared Source input', () => {
    expect(byLabel('Line Mode').metadata).toMatchObject({ sourceInput: 'line-count' })
    expect(byLabel('Line 1')).toMatchObject({ type: 'string', defaultValue: 'AFTERSTREET', metadata: { sourceInput: 'line' } })
    expect(byLabel('Line 2')).toMatchObject({ type: 'string', defaultValue: '', metadata: { sourceInput: 'line' } })
    expect(byLabel('Line 2').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'afterstreet-line-mode', value: 'two' }])
  })
})

describe('AFTERSTREET surfaces and media', () => {
  it('asks for no media and grounds the scene with contact shadow and clean edges, with no screen-space floor', () => {
    expect(manifest.mediaSlots ?? []).toEqual([])
    expect(manifest.effects!.map(effect => effect.id)).toEqual(['occlusion', 'bloom', 'finish', 'edges'].map(name => `afterstreet-${name}`))
  })
  it('keeps its surfaces and sign models inside the per-preset GPU budget on every tier', () => {
    const budgets = { low: 20132659, medium: 33554432, high: 53687091 } as const
    const ids = [
      ...AFTERSTREET_SURFACES.flatMap(surface => AFTERSTREET_MAPS.map(map => afterstreetTextureId(surface, map))),
      ...AS_SIGNS.map(sign => afterstreetSignAssetId(sign.model)),
    ]
    for (const tier of ['low', 'medium', 'high'] as const) {
      const total = ids.reduce((sum, id) => sum + (CINEMA2_ASSET_RECORDS.find(record => record.id === id)?.gpuBytes[tier] ?? NaN), 0)
      expect(total, tier).toBeGreaterThan(0)
      expect(total, tier).toBeLessThanOrEqual(budgets[tier])
    }
  })
})

describe('AFTERSTREET typed lettering', () => {
  const printable = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  it('paints every printable ASCII character', () => {
    const glyphs = glyphData.glyphs as unknown as Record<string, { commands: (string | number)[][] }>
    for (const character of printable) {
      expect(glyphs[character], character).toBeDefined()
      for (const command of glyphs[character]!.commands) expect(['m', 'l', 'q', 'c', 'z'], character).toContain(command[0])
      expect(() => paintAfterstreetPiece(context2d(), context2d(), context2d(), [`A ${character}`], 1), character).not.toThrow()
    }
  })
  it('reduces unsupported input to drawable text', () => {
    expect(normalizeAfterstreetLine('“Café”… 🔥')).toBe('"Cafe"... ?')
    expect(normalizeAfterstreetLine('x'.repeat(40))).toHaveLength(24)
    expect(normalizeAfterstreetLine(undefined)).toBe('')
  })
  it('fits one or two lines inside the piece at every size', () => {
    for (const lines of [['AFTERSTREET'], ['WWWWWWWWWWWWWWWWWWWWWWWW', 'MMMMMMMMMMMMMMMMMMMMMMMM']]) for (const scale of [0.5, 1, 1.15]) {
      for (const letter of layoutAfterstreetText(lines, scale)) {
        expect(Math.abs(letter.x)).toBeLessThanOrEqual(AS_PIECE.width / 2 + 0.2)
        expect(letter.y).toBeGreaterThan(AS_PIECE.bottom - 0.2)
        expect(letter.y + letter.size * 0.74 * letter.stretch).toBeLessThan(AS_PIECE.top + 0.2)
        expect(letter.stretch).toBeGreaterThanOrEqual(1)
      }
    }
    expect(layoutAfterstreetText(['', ''])).toEqual([])
    expect(AS_PIECE.top).toBeLessThan(AS_WALL.height)
  })
})

describe('AFTERSTREET lighting field', () => {
  it('gives six patterns that are different programs', () => {
    const shapes = AFTERSTREET_PATTERNS.map(({ value }) => {
      const f = field({ pattern: value, kick: 0.8, beat: 2.2 })
      return JSON.stringify([...f.windows, ...f.floods, ...f.ledges, ...f.road, f.sweep, f.outlineLeft, f.outlineRight, f.climb, f.checker].map(v => v.toFixed(2)))
    })
    expect(new Set(shapes).size).toBe(6)
  })
  it('carries a hit down the street and across the paint, and lights nothing without a source', () => {
    const lit = (age: number) => field({ high: 0, impulses: [{ side: 2, age, strength: 1 }] })
    expect(Array.from(lit(0.1).windows)).not.toEqual(Array.from(lit(1).windows))
    expect(lit(0.6).sweep).toBeGreaterThan(lit(0.2).sweep)
    expect(field({ drop: 1 }).blacklight).toBe(1)
    const idle = field({ engage: 0, drop: 1, kick: 1 })
    expect(Math.max(...idle.windows, idle.blacklight, idle.outlineLeft, idle.outlineRight, idle.sweepGain)).toBe(0)
    expect(idle.floods).toHaveLength(AS_FLOODS)
    expect(Math.min(...idle.floods)).toBeGreaterThan(0.05)
  })
  it('keeps every window on a facade in front of the end wall', () => {
    for (const w of AFTERSTREET_WINDOWS) {
      expect(Math.abs(w.position[0])).toBe(AS_FACADE_X)
      expect(w.position[2] - 0.56).toBeGreaterThan(AS_WALL.z)
    }
  })
})

describe('AFTERSTREET performance', () => {
  const sample = () => 0.5
  it('is dark without a source, engages while playing, holds on pause and resets on seek', () => {
    const performance = new AfterstreetPerformance(sample)
    run(performance, 0, 1, { present: false, playing: false })
    expect(performance.inspect()).toMatchObject({ engage: 0, litWindows: 0, impulses: 0 })
    run(performance, 1.1, 4)
    expect(performance.inspect().engage).toBeGreaterThan(0.9)
    expect(performance.inspect().impulses).toBeGreaterThan(0)
    performance.update(context({ time: 4, paused: true }))
    const held = Array.from(performance.field.windows)
    performance.update(context({ time: 4, paused: true }))
    expect(Array.from(performance.field.windows)).toEqual(held)
    performance.update(context({ time: 1 }))
    const fresh = new AfterstreetPerformance(sample)
    fresh.update(context({ time: 1 }))
    expect(Array.from(performance.field.floods)).toEqual(Array.from(fresh.field.floods))
  })
  it('advances patterns only when Pattern Change is on and a new trigger event arrives', () => {
    const performance = new AfterstreetPerformance(sample)
    const values = { pattern: 'cross-town', trigger: 'kick', 'pattern-change': false }
    run(performance, 0, 1, { values, kick: 'k0' })
    performance.update(context({ time: 1.1, values, kick: 'k1' }))
    expect(performance.pattern).toBe('cross-town')
    const on = { ...values, 'pattern-change': true }
    performance.update(context({ time: 1.2, values: on }))
    performance.update(context({ time: 1.3, values: on, kick: 'k2' }))
    expect(performance.pattern).not.toBe('cross-town')
    performance.update(context({ time: 1.4, values: { ...on, pattern: 'checker' }, revision: 1 }))
    expect(performance.pattern).toBe('checker')
  })
  it('moves to the next colourway once per section', () => {
    const performance = new AfterstreetPerformance(sample)
    run(performance, 0, 0.5, { values: { section: 1 } })
    expect(performance.colourway).toBe(1)
    run(performance, 0.6, 1, { values: { section: 0 } })
    run(performance, 1.1, 1.5, { values: { section: 1 } })
    expect(performance.colourway).toBe(2)
  })
  it('draws the second line only in two-line mode', () => {
    const performance = new AfterstreetPerformance(sample)
    const values = { 'line-mode': 'one', 'line-1': 'NIGHT', 'line-2': 'SHIFT' }
    performance.update(context({ time: 0, values }))
    expect(performance.lines).toEqual(['NIGHT'])
    performance.update(context({ time: 0.1, values: { ...values, 'line-mode': 'two' } }))
    expect(performance.lines).toEqual(['NIGHT', 'SHIFT'])
  })
})

describe('AFTERSTREET geometry', () => {
  it('builds a finite alley with a painted wall, dims with Master Intensity and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new AfterstreetScene({ THREE } as never, mergeGeometries, parent, textures(), signModels())
    const performance = new AfterstreetPerformance(() => 0.5)
    run(performance, 0, 2)
    scene.apply(performance, 'high')
    scene.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) expect(Array.from(mesh.geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
    })
    expect(scene.root.getObjectByName('afterstreet-wall')).toBeDefined()
    for (const built of ['afterstreet-dome', 'afterstreet-skyline', 'afterstreet-sign', 'afterstreet-road']) expect(scene.root.getObjectByName(built), built).toBeDefined()
    for (const gone of ['afterstreet-sculpture', 'afterstreet-panel', 'afterstreet-billboard']) expect(scene.root.getObjectByName(gone)).toBeUndefined()
    expect(scene.letterCount).toBe(0)
    expect(scene.root.children.filter(node => node.name === 'afterstreet-sign')).toHaveLength(AS_SIGNS.length)
    scene.apply(Object.assign(performance, { lines: ['AFTERSTREET'] }), 'high')
    expect(scene.letterCount).toBe(11)

    const lamps = () => scene.root.children.reduce((sum, node) => sum + ((node as THREE.SpotLight).isSpotLight ? (node as THREE.SpotLight).intensity : 0), 0)
    expect(lamps()).toBeGreaterThan(1)
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(lamps()).toBe(0)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
