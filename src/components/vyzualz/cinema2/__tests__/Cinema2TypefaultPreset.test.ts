import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_TYPEFAULT_PRESET_MANIFEST as manifest } from '../presets/Cinema2TypefaultPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { TYPEFAULT_PATTERNS } from '../modules/typefault/TypefaultDomain'
import { TYPEFAULT_MUSICAL_AUTHORING } from '../modules/typefault/TypefaultMusicalAuthoring'
import { TypefaultPerformance, typefaultPatternLevel } from '../modules/typefault/TypefaultPerformance'
import { TypefaultScene } from '../modules/typefault/TypefaultScene'

const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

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
const run = (performance: TypefaultPerformance, seconds: number, options: Omit<Options, 'time'> = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) { clock += 0.05; performance.update(context({ time: clock, ...options })) }
}
const engaged = (values: Record<string, unknown> = {}) => { const performance = new TypefaultPerformance(); clock = 0; run(performance, 2, { values }); return performance }

describe('TYPEFAULT manifest', () => {
  it('compiles cleanly with the shared control contract, six views and a typed-text field', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Text')).toMatchObject({ type: 'string', defaultValue: 'TYPEFAULT', metadata: { sourceInput: 'text' } })
    expect(label('Camera View').options!.map(o => o.label)).toEqual(['Rupture', 'Impact', 'Aftershock', 'Faultline', 'Undercut', 'Overlook'])
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toHaveLength(6)
    expect(label('Pattern').options).toHaveLength(8)
    expect(label('Pattern Change').defaultValue).toBe(false)
    expect(label('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(label('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'typefault-pattern-change', value: true }])
    expect(label('BPM Sync').designParentGroup).toBe('master-controls')
    expect(new Set(manifest.parameters!.map(p => p.designParentGroup).filter(Boolean))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color').length).toBeGreaterThanOrEqual(4)
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(label('Pattern Change').metadata).toMatchObject({ moodPolicy: 'patternChange' })
    expect(validMusicalAuthoring(TYPEFAULT_MUSICAL_AUTHORING)).toBe(true)
  })
})

describe('TYPEFAULT choreography', () => {
  it('lights letters selectively, differently in each pattern', () => {
    const bands = [0.9, 0.2, 0.6, 0.1, 0.5]
    const shows = TYPEFAULT_PATTERNS.map(({ value }) => Array.from({ length: 6 }, (_, step) => Array.from({ length: 9 }, (_, i) => typefaultPatternLevel(value, i, 9, step + 1, bands).toFixed(1)).join()).join('|'))
    expect(new Set(shows).size).toBe(8)
    const lit = (step: number) => Array.from({ length: 9 }, (_, i) => typefaultPatternLevel('relay', i, 9, step, bands) > 0.5).filter(Boolean)
    expect(lit(3)).toHaveLength(1)
    const performance = engaged()
    const word = Array.from(performance.level.slice(0, 9))
    expect(Math.max(...word)).toBeGreaterThan(0.8)
    expect(Math.min(...word)).toBeLessThan(0.2)
  })

  it('knocks on a kick, hops on a drop, holds on pause and stays still without reactivity or motion', () => {
    const performance = engaged()
    run(performance, 0.05, { values: { kick: 1 } })
    expect(Math.max(...performance.knock)).toBeGreaterThan(0.3)
    run(performance, 1)
    run(performance, 0.2, { values: { drop: 1 } })
    expect(performance.hops).toBe(1)
    expect(Math.max(...performance.hop)).toBeGreaterThan(0.5)
    run(performance, 0.1, { paused: true, playing: false })
    const held = [Array.from(performance.level), Array.from(performance.hop), performance.step]
    run(performance, 1, { paused: true, playing: false })
    expect(performance.hop).toEqual(Float32Array.from(held[1] as number[]))
    expect(performance.step).toBe(held[2])
    Array.from(performance.level).forEach((value, i) => expect(Math.abs(value - (held[0] as number[])[i]!)).toBeLessThan(0.05))
    for (const values of [{ reactivity: 0 }, { motion: 0 }]) {
      const still = engaged(values)
      run(still, 0.2, { values: { ...values, kick: 1, drop: 1 } })
      expect(Math.max(...still.knock, ...still.hop)).toBe(0)
    }
  })

  it('follows the typed text and the pattern controls', () => {
    const performance = engaged({ letters: 'HI THERE' })
    expect(performance.count).toBe(7)
    expect([...performance.level.slice(7)].every(v => v === 0)).toBe(true)
    run(performance, 6, { values: { pattern: 'relay', trigger: 'bar' } })
    expect(performance.pattern).toBe('relay')
    run(performance, 0.1, { values: { pattern: 'ignition', trigger: 'bar' }, revision: 1 })
    expect(performance.pattern).toBe('ignition')
  })

  it('deals a new arrangement whenever the text changes, and keeps it otherwise', () => {
    const performance = engaged({ letters: 'GOONZ' })
    expect(performance.arrangement).toBe(0)
    run(performance, 0.1, { values: { letters: 'DVYDRM' } })
    const first = performance.arrangement
    expect(first).toBeGreaterThan(0)
    run(performance, 0.5, { values: { letters: 'DVYDRM' } })
    expect(performance.arrangement).toBe(first)
    run(performance, 0.1, { values: { letters: 'GOONZ' } })
    expect(performance.arrangement).toBeGreaterThan(0)
    expect(performance.arrangement).not.toBe(first)
  })
})

describe('TYPEFAULT stage lights', () => {
  const show = (performance: TypefaultPerformance) => [...performance.bars, ...performance.blocks].map(v => v > 0.5 ? 1 : 0).join('')
  const mean = (row: Float32Array) => row.reduce((sum, v) => sum + v, 0) / row.length

  it('runs the chosen pattern along the floor bars and the blocks, selectively', () => {
    const faultline = engaged()
    expect(faultline.bars).toHaveLength(11)
    expect(faultline.blocks).toHaveLength(12)
    for (const row of [faultline.bars, faultline.blocks]) { expect(Math.max(...row)).toBeGreaterThan(0.8); expect(Math.min(...row)).toBeLessThan(0.2) }
    const relay = engaged({ pattern: 'relay' })
    expect([...relay.blocks].filter(v => v > 0.5).length).toBeLessThanOrEqual(2)
    expect(show(relay)).not.toBe(show(faultline))
  })

  it('lifts the floor on a kick, strikes the blocks on a snare and lights everything on a drop', () => {
    const quiet = () => engaged({ pattern: 'relay' })
    const still = quiet(); run(still, 0.15, { values: { pattern: 'relay' } })
    const kicked = quiet(); run(kicked, 0.15, { values: { pattern: 'relay', kick: 1 } })
    expect(mean(kicked.bars)).toBeGreaterThan(mean(still.bars) + 0.15)
    const snared = quiet(); run(snared, 0.15, { values: { pattern: 'relay', snare: 1 } })
    expect(mean(snared.blocks)).toBeGreaterThan(mean(still.blocks) + 0.25)
    const dropped = quiet(); run(dropped, 0.2, { values: { pattern: 'relay', drop: 1 } })
    expect(Math.min(...dropped.bars, ...dropped.blocks)).toBeGreaterThan(0.8)
    const deaf = quiet(); run(deaf, 0.15, { values: { pattern: 'relay', reactivity: 0, kick: 1, snare: 1 } })
    expect(mean(deaf.bars)).toBeLessThan(mean(still.bars) + 0.05)
  })

  it('drives each bar and block on its own in the scene', () => {
    const scene = new TypefaultScene({ THREE } as never, new THREE.Group())
    const performance = engaged()
    scene.apply(performance, 'faultline', 1)
    const intensity = (name: string) => (scene.environment.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.emissiveIntensity
    for (const [prefix, levels] of [['bar', performance.bars], ['led', performance.blocks]] as const) {
      const shown = Array.from(levels, (_, i) => intensity(`${prefix}-${i}`))
      expect(Math.max(...shown)).toBeGreaterThan(3)
      expect(Math.min(...shown)).toBeLessThan(1)
    }
    scene.dispose()
  })
})

describe('TYPEFAULT scene', () => {
  it('builds the word, restages it per view and text, lights faces from the performance and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new TypefaultScene({ THREE } as never, parent)
    const performance = engaged()
    scene.apply(performance, 'rupture', 1)
    const letters = () => scene.stage.children.filter(child => child.name.startsWith('letter-')) as THREE.Mesh[]
    expect(letters().map(m => m.name.split('-')[2]).join('')).toBe('TYPEFAULT')
    const faces = letters().map(mesh => (mesh.material as THREE.MeshStandardMaterial[])[0]!.emissiveIntensity)
    expect(Math.max(...faces)).toBeGreaterThan(1.5)
    expect(Math.min(...faces)).toBeLessThan(0.5)
    const rupture = letters().map(mesh => mesh.matrix.elements.slice())
    const floor = () => scene.environment.getObjectByName('floor')!.parent!.rotation.y
    const turned = floor()
    scene.apply(performance, 'aftershock', 2)
    scene.apply(performance, 'aftershock', 3)
    expect(letters().map(mesh => mesh.matrix.elements.slice())).not.toEqual(rupture)
    expect(floor()).not.toBe(turned)
    run(performance, 0.1, { values: { letters: 'GO' } })
    scene.apply(performance, 'aftershock', 4)
    expect(letters()).toHaveLength(2)
    expect(scene.triangles()).toBeLessThan(200000)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
