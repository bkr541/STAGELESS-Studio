import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_AFTERSTREET_PRESET_MANIFEST as manifest } from '../presets/Cinema2AfterstreetPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  AFTERSTREET_FORMATIONS, AFTERSTREET_PANELS, AFTERSTREET_PATTERNS, AS_PANELS, AS_TAG_AREA, afterstreetField, afterstreetPanelHeight,
  type AfterstreetFieldInput,
} from '../modules/afterstreet/AfterstreetDomain'
import glyphData from '../modules/afterstreet/AfterstreetGlyphs.generated.json'
import { AfterstreetPerformance } from '../modules/afterstreet/AfterstreetPerformance'
import { AfterstreetScene } from '../modules/afterstreet/AfterstreetScene'
import { AfterstreetLettering, layoutAfterstreetText, normalizeAfterstreetLine } from '../modules/afterstreet/AfterstreetText'
import { AFTERSTREET_MUSICAL_AUTHORING } from '../modules/afterstreet/AfterstreetMusicalAuthoring'

const input: AfterstreetFieldInput = {
  pattern: 'street-pulse', beat: 1.3, bass: 0.4, mid: 0.3, high: 0.5, energy: 0.6, vocal: 0, build: 0, kick: 0, snare: 0, downbeat: 0,
  bar: 0, phrase: 0, drop: 0, section: 0, impulses: [{ side: 2, age: 0.5, strength: 1 }], waveSpeed: 0.72, formation: 'scatter', engage: 1,
}
const field = (patch: Partial<AfterstreetFieldInput>) => afterstreetField({ ...input, ...patch })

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

describe('AFTERSTREET typed lettering', () => {
  const printable = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  it('has an extrudable outline for every printable ASCII character', () => {
    const glyphs = glyphData.glyphs as unknown as Record<string, { commands: (string | number)[][] }>
    for (const character of printable) {
      const commands = glyphs[character]!.commands
      // A move followed by nothing is an empty contour, which Three cannot close.
      commands.forEach((c, i) => { if (c[0] === 'm') expect(['l', 'c'], character).toContain(commands[i + 1]?.[0]) })
    }
    const lettering = new AfterstreetLettering({ THREE } as never)
    printable.forEach((character, i) => expect(() => lettering.set([`A ${character}`], 1, i, true), character).not.toThrow())
    lettering.dispose()
  })
  it('reduces unsupported input to drawable text', () => {
    expect(normalizeAfterstreetLine('“Café”… 🔥')).toBe('"Cafe"... ?')
    expect(normalizeAfterstreetLine('x'.repeat(40))).toHaveLength(24)
    expect(normalizeAfterstreetLine(undefined)).toBe('')
  })
  it('fits one or two lines inside the barrier at every size', () => {
    for (const lines of [['AFTERSTREET'], ['WWWWWWWWWWWWWWWWWWWWWWWW', 'MMMMMMMMMMMMMMMMMMMMMMMM']]) for (const scale of [0.5, 1, 1.15]) {
      for (const letter of layoutAfterstreetText(lines, scale)) {
        expect(Math.abs(letter.x)).toBeLessThanOrEqual(AS_TAG_AREA.width / 2 + 1e-6)
        expect(letter.y).toBeGreaterThan(0)
        expect(letter.y).toBeLessThan(AS_TAG_AREA.top)
      }
    }
    expect(layoutAfterstreetText(['', ''])).toEqual([])
  })
})

describe('AFTERSTREET lighting field', () => {
  it('gives six patterns that are different programs', () => {
    const shapes = AFTERSTREET_PATTERNS.map(({ value }) => {
      const f = field({ pattern: value, kick: 0.8, beat: 2.2 })
      return JSON.stringify([...f.windows, ...f.strips, ...f.ledges, ...f.road].map(v => v.toFixed(2)))
    })
    expect(new Set(shapes).size).toBe(6)
  })
  it('carries a hit down the street and keeps panel formations under the truss', () => {
    const lit = (age: number) => Array.from(field({ high: 0, impulses: [{ side: 2, age, strength: 1 }] }).windows)
    expect(lit(0.1)).not.toEqual(lit(1))
    for (const formation of AFTERSTREET_FORMATIONS) for (let p = 0; p < AS_PANELS; p++) {
      expect(afterstreetPanelHeight(formation, p) + AFTERSTREET_PANELS[p]!.height / 2).toBeLessThan(8)
    }
    const idle = field({ engage: 0, drop: 1, kick: 1 })
    expect(Math.max(...idle.windows, idle.shutter)).toBe(0)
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
    expect(Array.from(performance.field.strips)).toEqual(Array.from(fresh.field.strips))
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
  it('moves to the next panel formation once per section', () => {
    const performance = new AfterstreetPerformance(sample)
    run(performance, 0, 0.5, { values: { section: 1 } })
    expect(performance.formation).toBe(AFTERSTREET_FORMATIONS[1])
    run(performance, 0.6, 1, { values: { section: 0 } })
    run(performance, 1.1, 1.5, { values: { section: 1 } })
    expect(performance.formation).toBe(AFTERSTREET_FORMATIONS[2])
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
  it('builds finite geometry around the sculpture, dims with Master Intensity and releases everything', () => {
    const parent = new THREE.Group()
    // Stand-in for the loaded sculpture, which is widest along its own Z.
    const model = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 3), new THREE.MeshStandardMaterial())
    const scene = new AfterstreetScene({ THREE } as never, mergeGeometries, parent, model)
    const performance = new AfterstreetPerformance(() => 0.5)
    run(performance, 0, 2)
    scene.apply(performance, 'high')
    scene.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) expect(Array.from(mesh.geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
    })
    const sculpture = scene.root.getObjectByName('afterstreet-sculpture')!
    sculpture.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(sculpture, true)
    expect(bounds.min.y).toBeGreaterThan(AS_TAG_AREA.top)
    expect(bounds.max.x - bounds.min.x).toBeGreaterThan(8)
    expect(scene.letterCount).toBe(0)
    scene.apply(Object.assign(performance, { lines: ['AFTERSTREET'] }), 'high')
    expect(scene.letterCount).toBe(11)

    // Panel strips are the four-instance meshes inside each panel group.
    const stripChannels = () => {
      let sum = 0
      scene.root.traverse(node => {
        const mesh = node as THREE.InstancedMesh
        if (mesh.parent?.name === 'afterstreet-panel' && mesh.isInstancedMesh) for (const v of mesh.instanceColor!.array) sum += v
      })
      return sum
    }
    expect(stripChannels()).toBeGreaterThan(1)
    performance.intensity = 0
    scene.apply(performance, 'low')
    expect(stripChannels()).toBe(0)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
