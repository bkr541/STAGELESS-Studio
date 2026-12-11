import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CINEMA2_LOUDMOUTH_PRESET_MANIFEST as manifest } from '../presets/Cinema2LoudmouthPreset'
import { CINEMA2_REDLINE_PRESET_MANIFEST } from '../presets/Cinema2RedlinePreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { LOUDMOUTH_RIM_SEGMENTS, loudmouthRimLevel } from '../modules/loudmouth/LoudmouthRimLighting'
import { LoudmouthScene } from '../modules/loudmouth/LoudmouthScene'
import { DEFAULT_LOUDMOUTH_LOOK, LOUDMOUTH_PATTERNS, LoudmouthPerformance, loudmouthProgram } from '../modules/loudmouth/LoudmouthPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'

const parameter = (key: string) => manifest.parameters!.find(p => p.id === `loudmouth-${key}`)!
describe('LOUDMOUTH native kinetic wall', () => {
  it('compiles independent program IDs, closer framing and standard authority contracts', () => {
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    for (const value of [manifest, withCinema2AutoCoverage(manifest)]) { const result = compileCinema2NativePreset(value); expect(result.diagnostics).toEqual([]); expect(result.ok).toBe(true) }
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('pattern-change')).toMatchObject({ defaultValue: false, metadata: { moodPolicy: 'patternChange' } })
    expect(parameter('bpm-sync')).toMatchObject({ designParentGroup: 'master-controls' })
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(8)
    const redlinePatterns = CINEMA2_REDLINE_PRESET_MANIFEST.parameters!.find(p => p.id === 'redline-pattern')!.options!.map(p => p.value)
    expect(LOUDMOUTH_PATTERNS.every(p => !redlinePatterns.includes(p.value))).toBe(true)
    expect(parameter('camera-distance').defaultValue).toBeLessThan(CINEMA2_REDLINE_PRESET_MANIFEST.parameters!.find(p => p.id === 'redline-camera-distance')!.defaultValue as number)
    expect(manifest.render?.passes).toHaveLength(4)
  })
  it('authors distinct, bounded spatial choreography without frame randomness', () => {
    const signatures = new Set<string>()
    for (const { value } of LOUDMOUTH_PATTERNS) {
      const poses = Array.from({ length: 15 }, (_, i) => loudmouthProgram(value, i, 2.137))
      expect(poses.every(p => Object.values(p).every(Number.isFinite))).toBe(true)
      expect(poses.every(p => Math.abs(p.fold) <= .4 && Math.abs(p.depth) <= .3 && p.light >= 0 && p.light <= 1)).toBe(true)
      signatures.add(JSON.stringify(poses))
      expect(poses).toEqual(Array.from({ length: 15 }, (_, i) => loudmouthProgram(value, i, 2.137)))
    }
    expect(signatures.size).toBe(8)
  })
  it('choreographs 64 rim addresses distinctly in every pattern with bounded musical accents', () => {
    const quiet = { bass: 0, kick: 0, snare: 0, high: 0, drop: 0 }, signatures = new Set<string>()
    for (const { value } of LOUDMOUTH_PATTERNS) {
      const levels = Array.from({ length: LOUDMOUTH_RIM_SEGMENTS }, (_, i) => loudmouthRimLevel(value, i, 2.137, quiet))
      expect(levels.every(v => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true)
      expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(.05)
      expect(levels).not.toEqual(Array.from({ length: LOUDMOUTH_RIM_SEGMENTS }, (_, i) => loudmouthRimLevel(value, i, 3.137, quiet)))
      expect(levels.every((v, i) => loudmouthRimLevel(value, i, 2.137, { bass: 1, kick: 1, snare: 1, high: 1, drop: 1 }) >= v)).toBe(true)
      signatures.add(JSON.stringify(levels))
    }
    expect(signatures.size).toBe(8)
  })
  it('constructs ten screens, fifteen drivers and releases the authored world', () => {
    const root = new T.Scene(), scene = new LoudmouthScene({ THREE: T } as Cinema2ThreeLibrary, mergeGeometries, root, Reflector)
    try {
      const screens: T.Object3D[] = [], cones: T.Object3D[] = []
      root.traverse(o => { if (o.name.startsWith('loudmouth-display-')) screens.push(o); if (o.name === 'loudmouth-diaphragm') cones.push(o) })
      expect(screens).toHaveLength(10); expect(cones).toHaveLength(15)
      const floor = root.getObjectByName('loudmouth-planar-floor') as Reflector
      expect(floor).toBeInstanceOf(Reflector)
      expect(root.getObjectsByProperty('name', 'loudmouth-screen-support')).toHaveLength(2)
      scene.apply(DEFAULT_LOUDMOUTH_LOOK, null, 'high', 16 / 9)
      expect(floor.visible).toBe(true); expect(floor.getRenderTarget().width).toBe(1024)
      scene.apply({ ...DEFAULT_LOUDMOUTH_LOOK, reflection: 0 }, null, 'high', 16 / 9)
      expect(floor.visible).toBe(true); expect((floor.material as T.ShaderMaterial).uniforms.uStrength!.value).toBe(0)
      scene.apply(DEFAULT_LOUDMOUTH_LOOK, null, 'low', 16 / 9)
      expect(floor.visible).toBe(true); expect(floor.getRenderTarget().width).toBe(1)
      expect((floor.material as T.ShaderMaterial).uniforms.uStrength!.value).toBe(0)
      const rim = root.getObjectByName('loudmouth-hero-led-rim') as T.Mesh<T.TorusGeometry, T.ShaderMaterial>
      expect(rim.parent).toBe(root.getObjectByName('loudmouth-hero-woofer'))
      expect(rim.geometry.parameters.radius).toBe(2.08)
      const texture = rim.material.uniforms.uSegments!.value as T.DataTexture
      expect(texture.image.width).toBe(LOUDMOUTH_RIM_SEGMENTS)
      scene.apply({ ...DEFAULT_LOUDMOUTH_LOOK, intensity: 0 }, null, 'high', 16 / 9); expect(rim.material.uniforms.uGain!.value).toBe(0)
      scene.apply({ ...DEFAULT_LOUDMOUTH_LOOK, radialLighting: 0 }, null, 'low', 16 / 9); expect(rim.material.uniforms.uGain!.value).toBe(0)
      scene.apply(DEFAULT_LOUDMOUTH_LOOK, null, 'low', 16 / 9); expect(rim.material.uniforms.uGain!.value).toBeGreaterThan(0)
      let released = false; texture.addEventListener('dispose', () => { released = true })
      for (const { value } of LOUDMOUTH_PATTERNS) { scene.apply({ ...DEFAULT_LOUDMOUTH_LOOK, pattern: value, phase: 2.137, bass: .8, kick: .7 }, null, 'high', 16 / 9); root.updateMatrixWorld(true); root.traverse(o => expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true)) }
      scene.dispose(); expect(released).toBe(true)
    } finally { scene.dispose() }
    scene.dispose(); expect(root.children).toHaveLength(0); expect(root.fog).toBeNull()
  })
  it('retains lit room and tile surfaces without reflection or expensive spill lights', () => {
    const root = new T.Scene(), scene = new LoudmouthScene({ THREE: T } as Cinema2ThreeLibrary, mergeGeometries, root, Reflector)
    try {
      const room = root.getObjectByName('loudmouth-rear-room')!
      const bounds = new T.Box3().setFromObject(room).getSize(new T.Vector3())
      expect(bounds.x).toBeGreaterThan(24); expect(bounds.y).toBeGreaterThan(11); expect(bounds.z).toBeGreaterThan(7)
      const materials = new Map<string, T.MeshStandardMaterial>()
      root.traverse(object => { const mesh = object as T.Mesh; if (mesh.isMesh && mesh.material instanceof T.MeshStandardMaterial) materials.set(mesh.material.name, mesh.material) })
      const wall = materials.get('loudmouth-room-surface')!, tile = materials.get('loudmouth-floor-tile')!
      const floor = root.getObjectByName('loudmouth-planar-floor') as Reflector
      // The review's dark saved palette must benefit without resetting values.
      const look = { ...DEFAULT_LOUDMOUTH_LOOK, intensity: .9, key: .65, colors: { ...DEFAULT_LOUDMOUTH_LOOK.colors, background: [.002, .003, .006, 1] as const, titanium: [.22, .26, .33, 1] as const, metal: [.035, .043, .055, 1] as const } }
      for (const quality of ['high', 'medium', 'low']) {
        scene.apply(look, null, quality, 16 / 9)
        expect(wall.color.r).toBeGreaterThan(.08); expect(tile.color.r).toBeGreaterThan(.12)
        expect(wall.emissiveIntensity).toBeGreaterThan(0); expect(tile.emissiveIntensity).toBeGreaterThan(0)
      }
      const fullWallGain = wall.emissiveIntensity
      scene.apply({ ...look, reflection: 0 }, null, 'high', 16 / 9)
      expect(floor.visible).toBe(true); expect((floor.material as T.ShaderMaterial).uniforms.uStrength!.value).toBe(0)
      expect(tile.emissiveIntensity).toBeGreaterThan(0)
      scene.apply(look, null, 'high', 16 / 9)
      const base = (floor.material as T.ShaderMaterial).uniforms.color!.value as T.Color
      expect(base.r).toBeGreaterThan(.025)
      scene.apply({ ...look, pattern: 'negative-space' }, null, 'high', 16 / 9)
      expect(wall.emissiveIntensity).toBeLessThan(fullWallGain)
      scene.apply({ ...look, intensity: 0 }, null, 'high', 16 / 9)
      expect(wall.color.getHex()).toBe(0); expect(tile.color.getHex()).toBe(0)
      expect(wall.emissiveIntensity).toBe(0); expect(tile.emissiveIntensity).toBe(0); expect(base.getHex()).toBe(0)
    } finally { scene.dispose() }
  })
  it('preserves manual base selection, freezes pause and clears phase on a timeline revision', () => {
    const performance = new LoudmouthPerformance(i => i % 7 / 7), controls: Record<string, unknown> = { pattern: 'call-response', bpmSync: true, autoPerformance: false, patternChange: false }
    const update = (time: number, revision = 1, paused = false) => performance.update({ parameters: { get: (key: string) => controls[key] }, frame: { contextGeneration: 1, elapsedTimeSec: time, deltaTimeSec: .05, transport: { trackId: 'test', timeSec: time, playing: !paused, paused, animationActive: !paused, bpmSync: true, bpm: 120, sourcePresent: true }, audio: { structure: { semanticMoments: { available: false, value: [] } }, upstream: { sourceId: 'test', publisherId: 'fixture', analysisRevision: 1, timelineRevision: revision }, rhythm: { fixedClocks: { 4: { boundary: null } } }, discontinuity: { generation: 0 } } } } as unknown as Cinema2ModuleUpdateContext)
    update(0); update(.05); expect(performance.look.phase).toBeGreaterThan(0)
    controls.pattern = 'screen-fold'; update(.1); expect(performance.look.pattern).toBe('screen-fold')
    const held = performance.look.phase; update(.15, 1, true); expect(performance.look.phase).toBe(held)
    update(.2, 2); expect(performance.look.phase).toBe(0)
  })
  it('returns from temporary drops and does not cancel a manual edit with the old event', () => {
    const performance = new LoudmouthPerformance(i => i % 7 / 7)
    const controls: Record<string, unknown> = { pattern: 'call-response', bpmSync: true, autoPerformance: true, patternChange: false, drop: 0 }
    const update = (time: number, eventTime: number, eventId: string) => performance.update({ parameters: { get: (key: string) => controls[key] }, frame: { contextGeneration: 1, elapsedTimeSec: time, deltaTimeSec: .05, transport: { trackId: 'test', timeSec: time, playing: true, paused: false, animationActive: true, bpmSync: true, bpm: 120, sourcePresent: true }, audio: { upstream: { sourceId: 'test', publisherId: 'fixture', timeSec: time, analysisRevision: 1, timelineRevision: 1 }, rhythm: { fixedClocks: { 4: { boundary: null } } }, structure: { semanticMoments: { available: true, value: [{ id: eventId, timeSec: eventTime, type: 'drop' }] } }, discontinuity: { generation: 0 } } } } as unknown as Cinema2ModuleUpdateContext)
    update(0, .1, 'old'); controls.drop = 1; update(.1, .1, 'old'); expect(performance.look.pattern).toBe('open-wide')
    controls.pattern = 'liquid-circuit'; update(.15, .1, 'old'); expect(performance.look.pattern).toBe('liquid-circuit')
    update(.2, .1, 'old'); expect(performance.look.pattern).toBe('liquid-circuit')
    controls.drop = 0; update(.25, .1, 'old'); controls.drop = 1; update(.3, .3, 'new'); expect(performance.look.pattern).toBe('open-wide')
    controls.drop = 0; update(.4, .3, 'new'); expect(performance.look.pattern).toBe('liquid-circuit'); expect(controls.pattern).toBe('liquid-circuit')
  })

})
