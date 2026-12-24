import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { CINEMA2_OPTICAL_PRESET_MANIFEST as manifest } from '../presets/Cinema2OpticalPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { MOOD_CAPABILITIES, moodTwin } from './support/MoodMigrationHarness'
import { OPTICAL_PALETTE, OPTICAL_PATTERNS, opticalPose, opticalPatternWeights, type OpticalPattern } from '../modules/optical/OpticalDomain'
import { OPTICAL_GATES, opticalApproachOpening, opticalLeafOpening } from '../modules/optical/OpticalGates'
import { OPTICAL_LEVELS, OPTICAL_SEQUENCE, opticalLevelApproach, opticalLevelRelease } from '../modules/optical/OpticalLevels'
import { OpticalScene } from '../modules/optical/OpticalScene'
import { OpticalPerformance } from '../modules/optical/OpticalPerformance'
import { opticalLedDrive, opticalLedLight, type OpticalLedPoint } from '../modules/optical/OpticalLeds'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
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
    expect(data.stripCount).toBe(60); expect(data.ledSegments).toBe(720); expect(data.edgeLightCount).toBe(228); expect(data.surfaceLightCount).toBe(2736); expect(data.structuralLightCount).toBe(176)
    expect(new Set(data.dimensions.map(d => d.width)).size).toBe(3)
    expect(new Set(data.dimensions.map(d => d.thickness)).size).toBe(3)
    expect(root.children).toHaveLength(8)
    const before = mesh(root, 'optical-metal-housings').instanceMatrix.array.slice()
    scene.apply(performance('counter-rotation', { 'strip-width': 2, 'strip-thickness': 2 }), 'high')
    expect(mesh(root, 'optical-metal-housings').instanceMatrix.array).not.toEqual(before)
    scene.apply(performance('counter-rotation', { 'strip-count': 72 }), 'low'); expect(scene.inspect().stripCount).toBe(36); expect(scene.inspect().surfaceLightCount).toBe(1368)
    scene.dispose()
  })
  it('tiles six fully opaque platforms with different mechanisms and opens only on camera approach', () => {
    const { root, scene } = make()
    scene.apply(performance(), 'high')
    expect(scene.inspect()).toMatchObject({ gateCount: 10, mechanicalLeaves: 166 })
    expect(new Set(scene.inspect().gateStyles).size).toBe(10)
    root.updateMatrixWorld(true)
    for (const definition of OPTICAL_GATES) {
      const bank = OPTICAL_SEQUENCE.findIndex(s => s.definition === definition)
      scene.apply(performance(), 'high', { position: [0,0,-bank*14+12] })
      expect(scene.inspect().openingProgress[bank]).toBe(0)
      root.updateMatrixWorld(true)
      const stage = mesh(root, `optical-${definition.style}`)
      expect(stage.castShadow && stage.receiveShadow).toBe(true)
      expect((stage.material as THREE.MeshStandardMaterial).transparent).toBe(false)
      const z = scene.inspect().gatePositions[bank]!
      // Sample center and off-center frame regions, rather than trusting an export or mesh count.
      for (const [x,y] of [[.01,.01],[-8,-4],[8,4],[-8,4],[8,-4]]) {
        const origin = new THREE.Vector3(0,0,z+10)
        const ray = new THREE.Raycaster(origin,new THREE.Vector3(x,y,-10).normalize())
        expect(ray.intersectObject(stage).length, `${definition.style} ${x},${y} z=${z}`).toBeGreaterThan(0)
      }
    }
    scene.apply(performance(), 'high', { position: [0,0,2] })
    expect(scene.inspect().openingProgress[0]).toBeGreaterThan(.8)
    expect(scene.inspect().openingProgress[1]).toBe(0)
    expect(opticalApproachOpening(9,1)).toBe(0)
    expect(opticalApproachOpening(1,1)).toBe(1)
    expect(manifest.parameters!.find(p => p.id === 'optical-kaleidoscope')!.defaultValue).toBe(0)
    scene.dispose()
  })
  it('alternates the approved mechanisms with staggered release, synchronized drops and safe closure', () => {
    expect(OPTICAL_GATES.map(g=>g.family)).toEqual(['shutter','torsion','shutter','torsion','shutter','torsion'])
    for(const def of OPTICAL_GATES){
      const quiet=def.polygons.map((_,i)=>opticalLeafOpening(def,i,.55,0,0))
      const drop=def.polygons.map((_,i)=>opticalLeafOpening(def,i,.55,1,1))
      expect(Math.max(...quiet)-Math.min(...quiet)).toBeGreaterThan(.1)
      expect(Math.max(...drop)-Math.min(...drop)).toBeLessThan(Math.max(...quiet)-Math.min(...quiet))
      expect(drop.every((v,i)=>v>=quiet[i]!)).toBe(true)
      for(const [i] of def.polygons.entries()){
        expect(opticalLeafOpening(def,i,0,1,1)).toBe(0)
        expect(opticalLeafOpening(def,i,1,1,1)).toBe(1)
      }
    }
    expect(opticalApproachOpening(-10,1)).toBe(0)
    expect(opticalApproachOpening(-1,1)).toBe(1)
    expect(opticalApproachOpening(7,1.4,7)).toBe(0)
  })
  it('keeps surface light banks attached and separates music lighting from structural motion lockoff', () => {
    const {root,scene}=make()
    const camera={position:[0,0,5] as const}
    scene.apply(performance('sequential-chase',{}, {}, 0),'high',camera)
    const banks=mesh(root,'optical-surface-addressable-banks'), bulkheads=mesh(root,'optical-bulkhead-lights')
    const quiet=banks.instanceColor!.array.slice(), structure=bulkheads.instanceColor!.array.slice(), before=banks.instanceMatrix.array.slice()
    scene.apply(performance('sequential-chase',{}, {build:1,drop:1,snare:1,phrase:1}, 0),'high',camera)
    expect(banks.instanceColor!.array).not.toEqual(quiet)
    expect(bulkheads.instanceColor!.array).not.toEqual(structure)
    expect(banks.instanceMatrix.array).not.toEqual(before)
    const moving=banks.instanceMatrix.array.slice()
    scene.apply(performance('sequential-chase',{movement:0}, {}, 0),'high',camera)
    expect(banks.instanceMatrix.array).toEqual(moving)
    scene.apply(performance('sequential-chase',{movement:0}, {mid:1,high:1}, 12),'high',camera)
    expect(banks.instanceMatrix.array).toEqual(moving)
    expect(banks.instanceColor!.array).not.toEqual(quiet)
    scene.dispose()
  })
  const FIXTURES = ['optical-surface-addressable-banks', 'optical-illuminated-platform-edges', 'optical-addressable-led-segments']
  const LOUD = { bass: .75, mid: .6, high: .75, energy: .7 }
  function playing(pattern: OpticalPattern, response: Record<string, number>, phase = 3.2) {
    return Object.assign(performance(pattern, {}, response, phase), { listening: true })
  }
  const brightness = (root: THREE.Object3D, name: string) => { const m = mesh(root, name); return Array.from(m.instanceColor!.array.slice(0, m.count * 3)).reduce((a, b) => a + b, 0) }
  it('keeps every surface fixture dark in quiet music and lights it with the audio', () => {
    for (const { value } of OPTICAL_PATTERNS) {
      const { root, scene } = make()
      scene.apply(playing(value, {}), 'high'); const quiet = FIXTURES.map(name => brightness(root, name))
      scene.apply(playing(value, LOUD), 'high')
      FIXTURES.forEach((name, i) => expect(brightness(root, name), `${value} ${name}`).toBeGreaterThan(quiet[i]! * 2))
      for (const hit of ['kick', 'snare', 'drop']) {
        scene.apply(playing(value, LOUD), 'high'); const before = mesh(root, FIXTURES[0]!).instanceColor!.array.slice()
        scene.apply(playing(value, { ...LOUD, [hit]: .75 }), 'high')
        expect(mesh(root, FIXTURES[0]!).instanceColor!.array, `${value} ${hit}`).not.toEqual(before)
      }
      scene.dispose()
    }
  })
  it('choreographs a distinct moving light program for every pattern', () => {
    const { root, scene } = make(), banks = () => Array.from(mesh(root, FIXTURES[0]!).instanceColor!.array, v => v.toFixed(2)).join()
    const maps = OPTICAL_PATTERNS.map(({ value }) => {
      // Geometry is irrelevant here: colour arrays are indexed by fixture, not by screen position.
      scene.apply(playing(value, LOUD, 3.2), 'high'); const first = banks()
      scene.apply(playing(value, LOUD, 4.45), 'high'); expect(banks(), `${value} moves with the beat`).not.toBe(first)
      return first
    })
    expect(new Set(maps).size).toBe(8)
    scene.dispose()
  })
  it('sends a kick outward across the platform and leaves standby lighting without music', () => {
    const point = (x: number): OpticalLedPoint => ({ x, y: .01, along: .5, row: 0, lane: 1, gate: 0 })
    const level = (kick: number, x: number) => opticalLedLight(point(x), opticalLedDrive({ kick }, opticalPatternWeights('helix', 'helix', 1), 1, .65, .65, .55), { level: 0, hot: 0 }).level
    expect(level(.7, 3)).toBeGreaterThan(level(.7, 9))
    expect(level(.25, 8)).toBeGreaterThan(level(.25, 2))
    const update = (reactivity: number, transport: Record<string, unknown>) => {
      const state = new OpticalPerformance(() => .5), values: Record<string, unknown> = { reactivity }
      state.update({ frame: { elapsedTimeSec: 0, timestampMs: 0, deltaTimeSec: .016, contextGeneration: 1, transport: { trackId: 't', timeSec: 0, ...transport }, audio: null, director: null }, parameters: { get: (key: string) => values[key], getEditRevision: () => 0 } } as unknown as Cinema2ModuleUpdateContext)
      return state.listening
    }
    const live = { sourcePresent: true, playing: true, paused: false, animationActive: true }
    expect(update(.75, live)).toBe(true)
    expect(update(0, live)).toBe(false)
    expect(update(.75, { sourcePresent: false, playing: false, paused: false, animationActive: false })).toBe(false)
  })
  it('adds four differently built levels that are solid when closed and clear the view when open', () => {
    expect(OPTICAL_LEVELS.map(l => l.style)).toEqual(['blade-iris', 'hex-cascade', 'vault-rings', 'interlock-jaws'])
    for (const level of OPTICAL_LEVELS) {
      const { root, scene } = make(), slot = OPTICAL_SEQUENCE.findIndex(s => s.definition === level)
      const hits = (x: number, y: number) => {
        const z = scene.inspect().gatePositions[slot]!, group = root.getObjectByName(`optical-${level.style}`)!
        const plates = group.children.filter(child => child.name.includes('-plate-')) as THREE.InstancedMesh[]
        for (const plate of plates) { plate.boundingSphere = null; plate.boundingBox = null }
        root.updateMatrixWorld(true)
        return new THREE.Raycaster(new THREE.Vector3(0, 0, z + 10), new THREE.Vector3(x, y, -10).normalize()).intersectObjects(plates).length
      }
      scene.apply(performance(), 'high', { position: [0, 0, -slot * 14 + 12.6] })
      expect(scene.inspect().openingProgress[slot]).toBe(0)
      expect(opticalLevelApproach(9.5, 1, 14)).toBeGreaterThan(.2)
      for (let x = -10.3; x <= 10.3; x += 1.37) for (let y = -10.1; y <= 10.1; y += 1.29) expect(hits(x, y), `${level.style} closed ${x},${y}`).toBeGreaterThan(0)
      // Stand just short of the platform, where it has finished opening.
      scene.apply(performance('counter-rotation', { aperture: .85 }), 'high', { position: [0, 0, -slot * 14 + 1] })
      for (const [x, y] of [[.01, .01], [2, 1], [-2, -1], [1, -2], [-1, 2]]) expect(hits(x!, y!), `${level.style} open ${x},${y}`).toBe(0)
      scene.dispose()
    }
  })
  it('gives each level its own release order and lights its fixtures from the audio', () => {
    for (const level of OPTICAL_LEVELS) {
      for (const leaf of level.leaves) {
        expect(opticalLevelRelease(leaf.order, 0, 1, 1)).toBe(0)
        expect(opticalLevelRelease(leaf.order, 1, 0, 0)).toBe(1)
      }
      expect(new Set(level.leaves.map(l => l.order)).size).toBeGreaterThan(3)
      const { root, scene } = make(), lights = () => root.getObjectByName(`optical-${level.style}`)!.children.filter(c => c.name.endsWith('-leds')) as THREE.InstancedMesh[]
      const total = () => lights().reduce((sum, m) => sum + Array.from(m.instanceColor!.array).reduce((a, b) => a + b, 0), 0)
      scene.apply(playing('helix', {}), 'high'); const quiet = total()
      scene.apply(playing('helix', LOUD), 'high'); expect(total(), level.style).toBeGreaterThan(quiet * 2)
      scene.dispose()
    }
  })
  it('streams successive gates and recycles them behind the camera, preserving close-only opening', () => {
    const { scene } = make()
    scene.apply(performance('helix', {}, {}, 0), 'high')
    const seen = new Set<string>()
    for (let phase=0;phase<24;phase+=.1) {
      scene.apply(performance('helix', {}, {}, phase), 'high')
      const state = scene.inspect()
      for (let i=0;i<10;i++) {
        if (state.gateDistances[i]! > (OPTICAL_SEQUENCE[i]!.kind === 'level' ? 12.5 : 8.5)) expect(state.openingProgress[i]).toBe(0)
        if (state.gateDistances[i]! > 0 && state.openingProgress[i]! > .5) seen.add(state.gateStyles[i]!)
      }
    }
    expect(seen.size).toBe(10)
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
    const disposals: ReturnType<typeof vi.spyOn>[] = []; root.traverse(o => { if ((o as THREE.InstancedMesh).isInstancedMesh) disposals.push(vi.spyOn(o as THREE.InstancedMesh, 'dispose')) })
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
