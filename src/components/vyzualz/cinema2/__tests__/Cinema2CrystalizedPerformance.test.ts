import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { advancePressure, emptyPressure, pressureProgram } from '../modules/crystalized/Cinema2PressureState'
import { createPressureShell } from '../modules/crystalized/Cinema2PressureGeometry'
import { Cinema2CrystalizedPerformance, CRYSTALIZED_ROUTES, CRYSTALIZED_PATTERNS } from '../modules/crystalized/Cinema2CrystalizedPerformance'
import { crystalizedGroundHeight } from '../modules/crystalized/Cinema2CrystalizedGround'
import { Cinema2CrystalizedSceneController } from '../modules/crystalized/Cinema2CrystalizedSceneController'
import { CINEMA2_ATMOSPHERE_REFERENCE_PRESET_MANIFEST as manifest, CINEMA2_CRYSTALIZED_PARAMETER_IDS as P, CINEMA2_ATMOSPHERE_REFERENCE_REACTIVITY_ID as RESPONSE } from '../presets/Cinema2AtmosphereReferencePreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import { Cinema2ChoreographyRuntime } from '../choreography/Cinema2ChoreographyRuntime'
import { createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge'
import { nightshiftMusicFixture } from '../../../../test/support/NightshiftMusicFixture'
import { loadCinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'

function setup() {
  const values: Record<string, unknown> = { pattern: 'prism', motion: .35, reactivity: .8, crystalScale: 1, monolithHeight: 1 }
  let revision = 0, time = 0, timestamp = 0, sequence = 0
  let source = nightshiftMusicFixture({ timeSec: 0, frameId: 0 })
  const bridge = new Cinema2AudioIntelligenceBridge({ getFrame: () => source, getPublicationMeta: () => ({ sequence, publishedAtMs: timestamp, publisherId: 'crystalized-test', kind: 'frame' }) })
  const parameters: Cinema2ModuleParameterReadFacet = { get: name => values[name] as never, getAuthored: name => values[name] as never, resolve: () => null, getEditRevision: () => revision }
  const next = (delta = .1, options: { paused?: boolean; noAudio?: boolean; bpm?: number; event?: 'kick' | 'snare' | 'beat' | 'drop'; eventId?: number; seek?: number; build?: number; repeat?: boolean } = {}): Cinema2ModuleUpdateContext => {
    timestamp += delta * 1000; if (!options.paused) time += delta
    if (options.seek != null) time = options.seek
    sequence++
    if (!options.repeat) {
      source = nightshiftMusicFixture({ timeSec: time, frameId: sequence, event: options.event, eventId: options.eventId, build: options.build })
      const beat = time * (options.bpm ?? 120) / 60
      source = { ...source, rhythm: { ...source.rhythm, bpm: options.bpm ?? 120, beatIndex: Math.floor(beat), beatPhase: beat % 1 } }
    }
    const audio = bridge.capture(sequence)
    return { parameters, targets: {} as Cinema2ModuleUpdateContext['targets'], frame: {
      frameId: sequence, timestampMs: timestamp, elapsedTimeSec: time, deltaTimeSec: delta, contextGeneration: 1,
      viewport: { width: 1280, height: 720, dpr: 1 }, audio: options.noAudio ? null : audio, director: null,
      transport: { sourcePresent: true, playing: !options.paused, paused: !!options.paused, animationActive: !options.paused, analysisActive: true, trackId: source.trackId, timeSec: time, bpm: options.bpm ?? 120 },
    } }
  }
  return { values, next, edit: () => revision++ }
}

describe('Crystalized production behavior', () => {
  it('uses exactly four canonical parents, conditional Trigger controls and consumed production bindings', () => {
    expect(validateCinema2PresetAuthoringConventions({ role: 'keeper', manifest })).toEqual({ ok: true, diagnostics: [] })
    const compiled = compileCinema2NativePreset(manifest)
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics))
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    const groups = () => createCinema2DesignParentGroupModel(compiled.plan, state.getSnapshot())
    expect(groups().map(g => g.id)).toEqual(['master-controls', 'design', 'effects', 'palette'])
    const controls = () => groups().flatMap(g => [...g.controls, ...g.groups.flatMap(n => n.controls)])
    expect(controls().some(c => c.definition.id === P.trigger)).toBe(false)
    state.setPersistentValue(P.patternChange, true)
    expect(controls().find(c => c.definition.id === P.trigger)?.definition.options).toHaveLength(11)
    for (const id of Object.values(P)) expect(state.setPersistentValue(id, state.getValue(id)).ok).toBe(true)
    const restored = new Cinema2ParameterState(compiled.plan.parameters); restored.restore(state.serialize())
    expect(restored.getValue(P.patternChange)).toBe(true)
    expect(manifest.choreography!.rules.filter(r => String(r.id).endsWith('-route'))).toHaveLength(CRYSTALIZED_ROUTES.length)
  })

  it('holds motion on pause/zero and through analysis gaps, respects BPM and resets on seeks', () => {
    const a = setup(), b = setup(), slow = new Cinema2CrystalizedPerformance(), fast = new Cinema2CrystalizedPerformance()
    slow.update(a.next()); fast.update(b.next())
    for (let i = 0; i < 30; i++) { slow.update(a.next(.1, { bpm: 60 })); fast.update(b.next(.1, { bpm: 120 })) }
    expect(fast.state.phase).toBeGreaterThan(slow.state.phase * 1.7)
    const held = fast.state.phase
    fast.update(b.next(.1, { paused: true })); expect(fast.state.phase).toBe(held)
    b.values.motion = 0; fast.update(b.next()); expect(fast.state.phase).toBe(held)
    b.values.motion = .35
    fast.update(b.next(.1, { noAudio: true })); const gap = fast.state.phase
    fast.update(b.next()); expect(fast.state.phase).toBeGreaterThan(gap)
    fast.update(b.next(.1, { seek: 0 })); expect(fast.state.phase).toBe(0)
  })

  it('gives manual pattern edits authority over cycling and temporary build/drop performance', () => {
    const s = setup(), performance = new Cinema2CrystalizedPerformance()
    s.values.patternChange = true; s.values.trigger = 'kick'
    performance.update(s.next())
    performance.update(s.next(.1, { event: 'kick', eventId: 11 })); expect(performance.state.pattern).toBe('orbit')
    performance.update(s.next(.01, { repeat: true })); expect(performance.state.pattern).toBe('orbit')
    s.edit(); performance.update(s.next()); expect(performance.state.pattern).toBe('prism')
    s.values.patternChange = false; s.values.autoPerformance = true; s.values.buildPressure = 1
    performance.update(s.next()); expect(performance.state.pattern).toBe('cascade')
    s.values.pattern = 'orbit'; s.edit(); performance.update(s.next()); expect(performance.state.pattern).toBe('orbit')
    s.values.buildPressure = 0; performance.update(s.next())
    s.values.musicDrop = 1; performance.update(s.next()); expect(performance.state.pattern).toBe('pulse')
    s.values.musicDrop = 0; performance.update(s.next()); expect(performance.state.pattern).toBe('orbit')
    s.values.musicKick = 1; s.values.reactivity = 0; performance.update(s.next(.1, { paused: true })); expect(performance.state.kick).toBe(0)
  })

  it('scales about the floor, keeps each mesh addressed and applies a true master gate without accumulating material changes', async () => {
    const controller = new Cinema2CrystalizedSceneController(await loadCinema2ThreeLibrary()), s = setup(), root = new THREE.Group()
    for (const name of ['crystal', 'left', 'violet', 'right', 'back']) {
      const geometry = new THREE.BoxGeometry(1, 3.9, 1); geometry.translate(.35, .75, -1.75)
      const material = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 1 }); material.name = name
      root.add(new THREE.Mesh(geometry, material))
    }
    controller.attach(root)
    s.values.crystalScale = 1.25; s.values.motion = 0; s.values.monolithHeight = .8
    controller.update(s.next()); controller.beforeDraw()
    const terrain = root.getObjectByName('pressure-mineral-terrain') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
    s.values.groundReflection = 1; controller.update(s.next()); controller.beforeDraw()
    expect(terrain.material.roughness).toBeCloseTo(.68)
    s.values.groundReflection = 0; controller.update(s.next()); controller.beforeDraw()
    expect(terrain.material.roughness).toBe(1)
    const pivot = root.getObjectByName('crystalized.crystal.pivot')!
    expect(pivot.scale.x).toBe(1.25); expect(pivot.position.y).toBeCloseTo(crystalizedGroundHeight(.35, -1.75))
    expect(root.getObjectByName('crystalized.left.pivot')!.scale.y).toBe(.8)
    const material = (pivot.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial
    const shader = { uniforms: {}, fragmentShader: '#include <opaque_fragment>' } as THREE.WebGLProgramParametersWithUniforms
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
    s.values.master = 0; controller.update(s.next()); controller.beforeDraw()
    expect(shader.uniforms.uCrystalizedMaster.value).toBe(0)
    const emission = material.emissiveIntensity; controller.beforeDraw(); expect(material.emissiveIntensity).toBe(emission)
    const upgraded = new THREE.MeshPhysicalMaterial({ emissiveIntensity: 99 })
    ;(pivot.children[0] as THREE.Mesh).material = upgraded
    controller.beforeDraw()
    const physicalShader = { uniforms: {}, fragmentShader: '#include <opaque_fragment>' } as THREE.WebGLProgramParametersWithUniforms
    upgraded.onBeforeCompile(physicalShader, {} as THREE.WebGLRenderer)
    expect(physicalShader.uniforms.uCrystalizedMaster.value).toBe(0)
    expect(upgraded.emissiveIntensity).toBe(emission)
    controller.dispose()
  })

  it('keeps the center crystal grounded and unrotated through active music, scaling and legacy motion settings', async () => {
    const controller = new Cinema2CrystalizedSceneController(await loadCinema2ThreeLibrary()), s = setup(), root = new THREE.Group()
    const geometry = new THREE.BoxGeometry(1, 3.9, 1); geometry.translate(0, .75, 0)
    const material = new THREE.MeshStandardMaterial(); material.name = 'crystal'
    root.add(new THREE.Mesh(geometry, material)); controller.attach(root)
    // Previously saved values must not revive levitation or rotation.
    s.values.floatAmount = .5; s.values.rotation = true; s.values.motion = 1
    s.values.pattern = 'pulse'; s.values.musicKick = 1; s.values.musicDrop = 1
    for (const scale of [.5, 1, 1.5]) {
      s.values.crystalScale = scale
      for (let i = 0; i < 50; i++) {
        controller.update(s.next()); controller.beforeDraw(); root.updateMatrixWorld(true)
        const pivot = root.getObjectByName('crystalized.crystal.pivot')!
        expect(pivot.position.y).toBeCloseTo(crystalizedGroundHeight(0, 0))
        expect(pivot.rotation.toArray().slice(0,3)).toEqual([0,0,0])
        const bounds = new THREE.Box3().setFromObject(pivot)
        expect(bounds.min.y).toBeLessThan(crystalizedGroundHeight(0, 0) - .1)
        // Check each base-bearing fracture cell, not just the aggregate bounds.
        for (const child of pivot.children as THREE.Mesh[]) {
          child.geometry.computeBoundingBox()
          if (child.geometry.boundingBox!.min.y < -1.19) expect(new THREE.Box3().setFromObject(child).min.y).toBeLessThan(crystalizedGroundHeight(0, 0) - .1)
        }
      }
    }
    controller.dispose(); geometry.dispose(); material.dispose()
  })

  it('keeps camera roll, aim and lens steady through music while retaining the smooth dolly', () => {
    const compiled = compileCinema2NativePreset(manifest)
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics))
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    const resolver = new Cinema2FinalValueResolver(compiled.plan.targets, { resolveBaseValue: t => t.parameterId ? state.getValue(t.parameterId) : t.authoredBaseValue })
    const spatial = new Cinema2SpatialRuntime(compiled.plan.scene, compiled.plan.targets.targets, resolver)
    const camera = new Cinema2CameraRuntime(compiled.plan, state, resolver, spatial)
    const choreography = new Cinema2ChoreographyRuntime(compiled.plan, state, resolver)
    const s = setup(), poses: ReturnType<Cinema2CameraRuntime['update']>[] = []
    for (let i = 0; i < 160; i++) {
      const frame = s.next(.1, { bpm: 140, event: i % 8 === 0 ? 'drop' : 'kick', eventId: i, build: .8 }).frame
      choreography.update(frame)
      poses.push(camera.update(frame))
    }
    for (const pose of poses) {
      expect(pose.rollDegrees).toBe(0)
      expect(pose.fovDegrees).toBe(43)
      pose.target.forEach((value, i) => expect(value).toBeCloseTo(poses[0]!.target[i]!, 10))
    }
    expect(poses.at(-1)!.position).not.toEqual(poses[0]!.position)
    expect(manifest.cameras![0].motion!.drift).toBeUndefined()
    expect(manifest.cameras![0].motion!.bank).toBeUndefined()
    expect(manifest.choreography!.rules.flatMap(rule => rule.actions).some(action => action.target.kind === 'camera')).toBe(false)
  })

  it('gates every light and effect at master zero even with resolved music contributions', () => {
    const compiled = compileCinema2NativePreset(manifest)
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics))
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    const resolver = new Cinema2FinalValueResolver(compiled.plan.targets, { resolveBaseValue: t => t.parameterId ? state.getValue(t.parameterId) : undefined })
    const choreography = new Cinema2ChoreographyRuntime(compiled.plan, state, resolver)
    state.setPersistentValue(P.master, 0); state.setPersistentValue(RESPONSE, 2)
    choreography.update(setup().next().frame)
    for (const target of compiled.plan.targets.targets.filter(t => t.kind === 'light' && t.property === 'intensity' || t.kind === 'effect' && t.property === 'mix')) expect(resolver.resolve(target.id).value).toBe(0)
  })
})


describe('PRESSURE visual contract', () => {
  it('retains saved pattern IDs and provides six distinct bounded programs', () => {
    expect(CRYSTALIZED_PATTERNS.map(p => p.value)).toEqual(['prism', 'orbit', 'pulse', 'cascade', 'implosion', 'fault-shift'])
    const curves = CRYSTALIZED_PATTERNS.map(p => Array.from({ length: 32 }, (_, i) => pressureProgram(p.value, i / 4, .25, .1, .65, 2)))
    expect(new Set(curves.map(c => JSON.stringify(c))).size).toBe(6)
    expect(curves.flat().every(v => v >= 0 && v <= 1)).toBe(true)
    for (const p of CRYSTALIZED_PATTERNS) expect(pressureProgram(p.value, 3, 1, 1, 0, 0)).toBe(0)
  })

  it('integrates sustained bass, releases once per drop, holds on pause, and obeys Music Response', () => {
    const input = { dt: .1, bass: 1, energy: .8, build: .6, drop: 0, response: 1, retention: .55 }
    let state = emptyPressure()
    for (let i = 0; i < 60; i++) state = advancePressure(state, input)
    expect(state.charge).toBeGreaterThan(.85)
    const quiet = { ...input, bass: 0, energy: 0, build: 0 }
    expect(advancePressure(state, { ...quiet, retention: 1 }).charge).toBeGreaterThan(advancePressure(state, { ...quiet, retention: 0 }).charge)
    const released = advancePressure(state, { ...input, drop: 1 })
    expect(released.charge).toBeLessThan(state.charge * .3)
    expect(released.release).toBeGreaterThan(.8)
    const held = advancePressure(released, { ...input, drop: 1 })
    expect(held.release).toBeLessThan(released.release)
    expect(advancePressure(held, { ...input, dt: 0 })).toBe(held)
    expect(advancePressure(held, { ...input, response: 0 })).toEqual(emptyPressure())
  })

  it.each(['regular', 'interleaved'] as const)('creates independent mineral panels with %s authored UVs and preserves the source geometry', async layout => {
    const library = await loadCinema2ThreeLibrary()
    const geometry = new THREE.BoxGeometry(2, 4, 2)
    if (layout === 'interleaved') {
      const uv = geometry.getAttribute('uv')
      const data = new Float32Array(uv.count * 4)
      for (let i = 0; i < uv.count; i++) data.set([99, uv.getX(i), uv.getY(i), 99], i * 4)
      geometry.setAttribute('uv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(data, 4), 2, 1))
    }
    const material = new THREE.MeshStandardMaterial()
    const coreMaterial = material.clone()
    const mesh = new THREE.Mesh(geometry, material)
    const original = Array.from(geometry.getAttribute('position').array)
    const originalUvs = Array.from(geometry.getAttribute('uv').array)
    const shell = createPressureShell(library, mesh, coreMaterial)
    expect(shell).not.toBeNull()
    expect(shell!.panels).toHaveLength(8)
    expect(shell!.core.geometry).toBe(geometry)
    shell!.core.updateMatrix()
    geometry.computeBoundingBox()
    expect(geometry.boundingBox!.clone().applyMatrix4(shell!.core.matrix).min.y).toBeCloseTo(geometry.boundingBox!.min.y, 6)
    expect(Array.from(geometry.getAttribute('position').array)).toEqual(original)
    expect(Array.from(geometry.getAttribute('uv').array)).toEqual(originalUvs)
    for (const panel of shell!.panels) {
      expect(panel.mesh.geometry).not.toBe(geometry)
      for (const name of ['position', 'normal', 'uv']) expect(Array.from(panel.mesh.geometry.getAttribute(name).array).every(Number.isFinite)).toBe(true)
      for (const value of panel.mesh.geometry.getAttribute('uv').array) {
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(1)
      }
      expect(panel.direction.y).toBe(0)
      panel.mesh.geometry.dispose()
    }
    geometry.dispose(); material.dispose(); coreMaterial.dispose()
  })
})
