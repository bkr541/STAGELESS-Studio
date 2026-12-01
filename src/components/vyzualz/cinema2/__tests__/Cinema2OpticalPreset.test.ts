import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { CINEMA2_OPTICAL_PRESET_MANIFEST as manifest } from '../presets/Cinema2OpticalPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { MOOD_CAPABILITIES, moodTwin } from './support/MoodMigrationHarness'
import { OPTICAL_PALETTE, OPTICAL_PATTERNS, opticalPose, opticalPatternWeights, type OpticalPattern } from '../modules/optical/OpticalDomain'
import { OpticalScene } from '../modules/optical/OpticalScene'
import type { OpticalPerformance } from '../modules/optical/OpticalPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'

function performance(pattern: OpticalPattern = 'counter-rotation', controls: Record<string, number> = {}, response: Record<string, number> = {}, phase = 3.2, safety = 1) {
  return { phase, safety, weights: opticalPatternWeights(pattern, pattern, 1), response, n: (key: string, fallback: number) => controls[key] ?? fallback, color: (key: keyof typeof OPTICAL_PALETTE) => OPTICAL_PALETTE[key] } as unknown as OpticalPerformance
}
function make() { const root = new THREE.Group(); const scene = new OpticalScene({ THREE } as Cinema2ThreeLibrary, root); return { root, scene } }
const mesh = (root: THREE.Object3D, name: string) => root.getObjectByName(name) as THREE.InstancedMesh

describe('OPTICAL original Cinema 2.0 preset', () => {
  it('compiles with shared rendering, four parent groups and the canonical controls', () => {
    const compiled = compileCinema2NativePreset(manifest, { availableCapabilities: MOOD_CAPABILITIES })
    expect(compiled.ok, JSON.stringify(compiled.diagnostics)).toBe(true)
    const get = (key: string) => manifest.parameters!.find(p => p.id === `optical-${key}`)!
    expect(new Set(manifest.parameters!.filter(p => p.section === 'Design').map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(get('trigger')).toMatchObject({ options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, visibleWhen: [{ kind: 'parameter-equals', parameterId: 'optical-pattern-change', value: true }] })
    expect(get('pattern-change').defaultValue).toBe(false)
    expect(get('auto-performance').metadata?.moodPolicy).toBe('autoPerformance')
    expect(get('bpm-sync')).toMatchObject({ type: 'boolean', designParentGroup: 'master-controls' })
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(6)
  })
  it('authors eight distinct finite spatial and chase programs with normalized interrupted blends', () => {
    const signatures = OPTICAL_PATTERNS.map(({ value }) => JSON.stringify(Array.from({ length: 36 }, (_, i) => opticalPose(value, 4, i))))
    expect(new Set(signatures).size).toBe(8)
    for (const { value } of OPTICAL_PATTERNS) for (let i = 0; i < 36; i++) expect(Object.values(opticalPose(value, 19, i)).every(Number.isFinite)).toBe(true)
    const old = opticalPatternWeights('helix', 'radial-bloom', .35)
    expect(opticalPatternWeights('mirror-fold', 'helix', 0, old)).toEqual(old)
    expect(opticalPatternWeights('mirror-fold', 'helix', .5, old).reduce((a, b) => a + b, 0)).toBeCloseTo(1)
  })
  it('builds actual wide/thick and thin profiles with addressable segments and bounded draw count', () => {
    const { root, scene } = make(); scene.apply(performance(), 'high')
    const data = scene.inspect()
    expect(data.stripCount).toBe(30); expect(data.ledSegments).toBe(360)
    expect(new Set(data.dimensions.map(d => d.width)).size).toBe(3)
    expect(new Set(data.dimensions.map(d => d.thickness)).size).toBe(3)
    expect(root.children).toHaveLength(6)
    const before = mesh(root, 'optical-metal-housings').instanceMatrix.array.slice()
    scene.apply(performance('counter-rotation', { 'strip-width': 2, 'strip-thickness': 2 }), 'high')
    expect(mesh(root, 'optical-metal-housings').instanceMatrix.array).not.toEqual(before)
    scene.apply(performance('counter-rotation', { 'strip-count': 36 }), 'low'); expect(scene.inspect().stripCount).toBe(24)
    scene.dispose()
  })
  it('changes physical poses across patterns and musical channels while zero movement holds geometry', () => {
    const { root, scene } = make(), body = mesh(root, 'optical-metal-housings')
    const signatures = OPTICAL_PATTERNS.map(({ value }) => { scene.apply(performance(value), 'high'); return JSON.stringify(Array.from(body.instanceMatrix.array)) })
    expect(new Set(signatures).size).toBe(8)
    scene.apply(performance(), 'high'); const quiet = body.instanceMatrix.array.slice()
    scene.apply(performance('counter-rotation', {}, { bass: 1, drop: 1 }), 'high'); expect(body.instanceMatrix.array).not.toEqual(quiet)
    for (const [controls, safety] of [[{ movement: 0 }, 1], [{}, 0]] as const) {
      scene.apply(performance('helix', controls, {}, 0, safety), 'high'); const still = body.instanceMatrix.array.slice()
      scene.apply(performance('helix', controls, { bass: 1, drop: 1 }, 42, safety), 'high'); expect(body.instanceMatrix.array).toEqual(still)
    }
    scene.dispose()
  })
  it('respects hard-zero effect permissions and releases all owned GPU objects exactly once', () => {
    const { root, scene } = make(); scene.apply(performance('counter-rotation', { framework: 0, panels: 0, 'beam-glow': 0 }), 'high')
    expect(root.getObjectByName('optical-triangulated-framework')!.visible).toBe(false)
    expect(root.getObjectByName('optical-faceted-panels')!.visible).toBe(false)
    expect(root.getObjectByName('optical-local-light-volumes')!.visible).toBe(false)
    const disposals = root.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh).map(o => vi.spyOn(o as THREE.InstancedMesh, 'dispose'))
    scene.dispose(); scene.dispose(); expect(root.children).toHaveLength(0)
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1)
  })
  it('uses baseline-relative mood drives across Design and Effects, with exact Auto-off and zero-strength fallback', () => {
    const before = JSON.stringify(manifest), twin = moodTwin(manifest, 'optical-auto-performance' as Cinema2ParameterId)
    twin.play(6, { energy: .1, section: 'breakdown' })
    const calm = twin.on.read('optical-system', 'movement')
    twin.play(6, { energy: .95, tension: .8, build: .9, section: 'drop' })
    expect(twin.on.read('optical-system', 'movement')).toBeGreaterThan(calm)
    expect(twin.on.read('optical-bloom', 'intensity')).toBeGreaterThan(twin.off.read('optical-bloom', 'intensity'))
    for (const [entity, property] of [['optical-system', 'movement'], ['optical-bloom', 'intensity'], ['optical-atmosphere', 'mix']]) {
      expect(twin.off.read(entity!, property!)).toBe(twin.stripped.read(entity!, property!))
      expect(twin.on.read(entity!, property!)).toBeGreaterThanOrEqual(0)
      expect(twin.on.read(entity!, property!)).toBeLessThanOrEqual(1)
    }
    const zero = moodTwin(manifest, 'optical-auto-performance' as Cinema2ParameterId, 'optical-reactivity' as Cinema2ParameterId, 0)
    zero.play(4, { energy: .95, build: .9, section: 'drop' })
    expect(zero.on.read('optical-system', 'movement')).toBe(zero.off.read('optical-system', 'movement'))
    twin.silent(2)
    expect(twin.on.read('optical-system', 'movement')).toBe(twin.off.read('optical-system', 'movement'))
    expect(JSON.stringify(manifest)).toBe(before)
  })
  it('rejects incomplete or mistyped shared mood-policy controls', () => {
    for (const invalid of ['missing-rung', 'bad-tag', 'partial-tags']) {
      const changed = structuredClone(manifest)
      const parameter = changed.parameters!.find(p => p.id === 'optical-trigger')!
      const parameters = changed.parameters!.map(p => p !== parameter ? p : invalid === 'missing-rung'
        ? { ...p, options: p.options!.filter(o => o.value !== 'bar8') }
        : { ...p, metadata: { ...p.metadata, moodPolicy: invalid === 'bad-tag' ? 'invalid' : undefined } })
      const result = compileCinema2NativePreset({ ...changed, parameters }, { availableCapabilities: MOOD_CAPABILITIES })
      expect(result.ok, invalid).toBe(false)
      expect(result.diagnostics.some(d => d.code.startsWith('CINEMA2_PRESET_MOOD_POLICY_'))).toBe(true)
    }
  })
})
