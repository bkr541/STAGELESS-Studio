import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { cinema2LilBoyNativeModuleDefinition } from '../modules/Cinema2LilBoyNativeModule'
import { lilBoyPose, lilBoyExpression, LIL_BOY_SILENCE, type LilBoyControls } from '../modules/lilBoy/LilBoyDomain'
import { LilBoyPerformance } from '../modules/lilBoy/LilBoyPerformance'
import { lilBoyClearanceTarget } from '../modules/lilBoy/LilBoyClearance'
import { lilBoySentinelAttack } from '../modules/lilBoy/LilBoySentinelLasers'
import { LilBoyScene } from '../modules/lilBoy/LilBoyScene'
import { LIL_BOY_TAUNTS, lilBoyTaunt, lilBoyTauntTime } from '../modules/lilBoy/LilBoyTaunt'
import { CINEMA2_LIL_BOY_PRESET_MANIFEST as manifest } from '../presets/Cinema2LilBoyPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { LIL_BOY_PATTERNS, lilBoyPatternWeights, lilBoyProgram } from '../modules/lilBoy/LilBoyPatterns'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { LIL_BOY_PALETTE } from '../modules/lilBoy/LilBoyDomain'
import { MOOD_CAPABILITIES, moodTwin } from './support/MoodMigrationHarness'

const controls: LilBoyControls = { hover: .6, sway: .5, gunSpin: .6, recoil: .6, flameLength: 1, eyeGlow: .6 }
const library = { THREE } as unknown as Cinema2ThreeLibrary

describe('LIL BOY preset', () => {
  it('compiles, passes the first-party authoring gate and is in the catalog', () => {
    const result = compileCinema2NativePreset(manifest, { availableCapabilities: MOOD_CAPABILITIES })
    expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true)
    const gate = validateCinema2PresetAuthoringConventions({ role: 'reference', manifest })
    expect(gate.ok, JSON.stringify(gate.diagnostics)).toBe(true)
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.some(d => d.manifest.id === manifest.id)).toBe(true)
    expect(manifest.metadata.name).toBe('LIL BOY')
    expect(cinema2LilBoyNativeModuleDefinition.validate!(manifest.modules![0]!)).toEqual([])
  })

  it('performs on the beat: cannon barrels alternate, the grin snaps every other beat, the spinner keeps turning', () => {
    const at = (phase: number) => lilBoyPose(phase, controls)
    expect(at(0).recoilUpper).toBeCloseTo(.6); expect(at(0).recoilLower).toBeLessThan(.01)
    expect(at(2).recoilLower).toBeCloseTo(.6); expect(at(2).recoilUpper).toBeLessThan(.01)
    expect(at(0).chomp).toBeCloseTo(.45); expect(at(1).chomp).toBeLessThan(.01)
    expect(at(1).spin - at(0).spin).toBeCloseTo(Math.PI * 2 / 6 * .6)
    expect(lilBoyPose(1, { ...controls, gunSpin: 0 }).spin).toBe(0)
    for (let i = 0; i < 64; i++) expect(Object.values(at(i * .37)).every(Number.isFinite)).toBe(true)
  })

  it('maps resolved music: a kick fires both barrels, a snare chomps, a drop lights the flames and eyes', () => {
    const rest = lilBoyPose(1.5, controls, LIL_BOY_SILENCE)
    const kick = lilBoyPose(1.5, controls, { ...LIL_BOY_SILENCE, kick: 1 })
    expect(kick.recoilUpper).toBeCloseTo(.6); expect(kick.recoilLower).toBeCloseTo(.6)
    expect(lilBoyPose(1.5, controls, { ...LIL_BOY_SILENCE, snare: 1 }).chomp).toBeCloseTo(rest.chomp + .6)
    const drop = lilBoyPose(1.5, controls, { ...LIL_BOY_SILENCE, drop: 1 })
    expect(drop.flame).toBeCloseTo(rest.flame + .8); expect(drop.eyes).toBeCloseTo(rest.eyes + .9)
  })

  it('uses charcoal PBR armor, brighter brushed silver details and red sources instead of glowing white cones', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    scene.apply(performance, 'high')
    const material = (name: string) => (root.getObjectByName(name) as THREE.Mesh).material as THREE.MeshStandardMaterial
    const body = material('lil-boy-skull'), silver = material('lil-boy-silver-tooth'), cone = material('lil-boy-silver-thruster')
    expect(body.metalness).toBeGreaterThan(.6); expect(body.color.r).toBeLessThan(.06)
    expect(silver.metalness).toBeGreaterThan(.9); expect(silver.color.r).toBeGreaterThan(body.color.r * 5)
    expect(cone.isMeshStandardMaterial).toBe(true); expect(cone.emissive.getHex()).toBe(0)
    expect(material('lil-boy-cap-inlay').emissive.r).toBeGreaterThan(material('lil-boy-cap-inlay').emissive.g * 10)
    for (const name of ['lil-boy-collar-inlay', 'lil-boy-spinner-inlay', 'lil-boy-cannon-bore', 'lil-boy-thruster-cuff']) expect(root.getObjectByName(name)).toBeDefined()
    scene.dispose()
  })

  it('builds the mech, animates it and disposes cleanly', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    for (const name of ['lil-boy-skull', 'lil-boy-cap', 'lil-boy-grin', 'lil-boy-spinner', 'lil-boy-collar', 'lil-boy-pad']) expect(root.getObjectByName(name), name).toBeDefined()
    let flames = 0; root.traverse(object => { if (object.name === 'lil-boy-flame') flames++ }); expect(flames).toBe(3)
    performance.phase = 0; scene.apply(performance, 'high'); const first = scene.inspect()
    performance.phase = 2; scene.apply(performance, 'high'); const third = scene.inspect()
    expect(third.spin).toBeGreaterThan(first.spin)
    expect(first.recoil[0]).toBeLessThan(-.1); expect(third.recoil[1]).toBeLessThan(-.1)
    scene.dispose()
    expect(root.children).toHaveLength(0)
  })
  it('adds two shared-geometry sentinels clear of the weapons, with real size, spacing and hard OFF controls', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    const values: Record<string, number> = {}
    const read = performance.n.bind(performance)
    vi.spyOn(performance, 'n').mockImplementation((key, fallback, min, max) => values[key] ?? read(key, fallback, min, max))
    scene.apply(performance, 'high')
    const left = root.getObjectByName('lil-boy-sentinel-left')!, right = root.getObjectByName('lil-boy-sentinel-right')!
    const housing = (group: THREE.Object3D) => group.getObjectByName('lil-boy-sentinel-housing') as THREE.Mesh
    expect(scene.inspect().sentinels).toHaveLength(2)
    expect(left.position.x).toBe(-3.75); expect(right.position.x).toBe(3.75)
    expect(housing(left).geometry).toBe(housing(right).geometry)
    values['sentinel-scale'] = .7; values['sentinel-spread'] = 3.95
    scene.apply(performance, 'high')
    expect(left.scale.x).toBe(.7); expect(right.position.x).toBe(3.95)
    values['sentinel-motion'] = 0; values['sentinel-lights'] = 0
    performance.phase = 8; scene.apply(performance, 'high')
    expect(scene.inspect().sentinels.every(s => s.hover === 0 && s.coreLevel === 0)).toBe(true)
    const main = scene.inspect()
    vi.spyOn(performance, 'on').mockReturnValue(false); scene.apply(performance, 'high')
    expect(left.visible || right.visible).toBe(false)
    expect({ ...scene.inspect(), sentinels: [], lasers: [],clearance:undefined }).toEqual({ ...main, sentinels: [], lasers: [],clearance:undefined })
    let disposed = 0; housing(left).geometry.addEventListener('dispose', () => disposed++)
    scene.dispose(); scene.dispose(); expect(disposed).toBe(1); expect(root.children).toHaveLength(0)
  })

  it('alternates finite, repeatable camera and environment salvos on the existing beat phase', () => {
    const shots = Array.from({ length: 240 }, (_, i) => lilBoySentinelAttack(i / 20, -1))
    expect(shots.some(s => s.fire > .8 && s.camera)).toBe(true)
    expect(shots.some(s => s.fire > .8 && !s.camera)).toBe(true)
    expect(shots.some(s => s.fire === 0)).toBe(true)
    expect(lilBoySentinelAttack(.45, -1).fire).toBeGreaterThan(.8)
    expect(lilBoySentinelAttack(.45, 1).fire).toBe(0)
    expect(shots.every(s => Number.isFinite(s.fire) && s.fire >= 0 && s.fire <= 1)).toBe(true)
  })

  it('aims from transformed cores toward the final camera and around the stage, respecting every laser OFF gate', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    const values: Record<string, number> = {}, permissions: Record<string, boolean> = {}
    const read = performance.n.bind(performance)
    vi.spyOn(performance, 'n').mockImplementation((key, fallback, min, max) => values[key] ?? read(key, fallback, min, max))
    vi.spyOn(performance, 'on').mockImplementation(key => permissions[key] !== false)
    performance.performing=true;performance.phase = .45; scene.apply(performance, 'high', { position: [1, 2, 8] })
    const camera = scene.inspect().lasers[0]!
    expect(camera.firing && camera.camera).toBe(true)
    // Rays are reported in the formation's own space, which has turned to face the camera at [1, 2, 8].
    expect(camera.target[0]).toBeCloseTo(.18); expect(camera.target[1]).toBeCloseTo(1.91); expect(camera.target[2]).toBeCloseTo(Math.hypot(1, 8) - 1.1)
    const formation = root.getObjectByName('lil-boy-formation')!
    formation.updateWorldMatrix(true, true)
    const actor = root.getObjectByName('lil-boy-sentinel-body')!, origin = formation.worldToLocal(actor.localToWorld(new THREE.Vector3(0, 0, .46)))
    origin.toArray().forEach((value, i) => expect(camera.origin[i]).toBeCloseTo(value))
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()))
    const towardTarget = formation.localToWorld(new THREE.Vector3().fromArray(camera.target)).sub(actor.getWorldPosition(new THREE.Vector3())).normalize()
    expect(forward.dot(towardTarget)).toBeGreaterThan(.999)
    const aimed = actor.quaternion.clone()
    performance.phase = 2.45; scene.apply(performance, 'high')
    expect(scene.inspect().lasers[0]!.camera).toBe(false)
    expect(scene.inspect().lasers[0]!.target[2]).toBeLessThan(4)
    expect(actor.quaternion.equals(aimed)).toBe(false)
    const ray = root.getObjectByName('lil-boy-laser-ray')!
    values['laser-width'] = 2; scene.apply(performance, 'high'); expect(ray.scale.x).toBe(2)
    for (const key of ['laser-power', 'sentinel-lights', 'intensity']) {
      values[key] = 0; scene.apply(performance, 'high'); expect(scene.inspect().lasers.every(l => !l.visible && l.power === 0)).toBe(true); delete values[key]
    }
    for (const key of ['sentinel-lasers', 'sentinels-visible']) {
      permissions[key] = false; scene.apply(performance, 'high'); expect(scene.inspect().lasers.every(l => !l.firing && !l.visible)).toBe(true); delete permissions[key]
    }
    let disposed = 0; (ray.children[0] as THREE.Mesh).geometry.addEventListener('dispose', () => disposed++)
    scene.dispose(); scene.dispose(); expect(disposed).toBe(1); expect(root.children).toHaveLength(0)
  })

  it('exposes canonical pattern, trigger, palette, camera and safety controls with production authoring requirements', () => {
    const get = (name: string) => manifest.parameters!.find(p => p.id === `lil-boy-${name}`)!
    expect(get('pattern').options).toEqual(LIL_BOY_PATTERNS)
    expect(get('pattern-change')).toMatchObject({ type: 'boolean', defaultValue: false, designParentGroup: 'design', metadata: { moodPolicy: 'patternChange' } })
    expect(get('trigger')).toMatchObject({ options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, visibleWhen: [{ kind: 'parameter-equals', parameterId: 'lil-boy-pattern-change', value: true }], metadata: { moodPolicy: 'trigger' } })
    expect(get('bpm-sync')).toMatchObject({ type: 'boolean', designParentGroup: 'master-controls' })
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(5)
    expect(manifest.cameras![0]!.controls).toMatchObject({ motionEnabled: { $ref: 'lil-boy-camera-motion' }, motionSafety: { $ref: 'lil-boy-motion-safety' } })
    const gate = validateCinema2PresetAuthoringConventions({ role: 'keeper', manifest })
    expect(gate.ok, JSON.stringify(gate.diagnostics)).toBe(true)
  })

  it('renders eight distinct native formations and keeps interrupted crossfades normalized', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    performance.phase = 3.4
    const signatures = LIL_BOY_PATTERNS.map(({ value }) => { performance.pattern = value; scene.apply(performance, 'high'); return JSON.stringify(scene.inspect()) })
    expect(new Set(signatures).size).toBe(8)
    const old = lilBoyPatternWeights('crossfire', 'patrol', .4)
    expect(lilBoyPatternWeights('redline', 'crossfire', 0, old)).toEqual(old)
    const next = lilBoyPatternWeights('redline', 'crossfire', .5, old)
    expect(next.reduce((a, b) => a + b, 0)).toBeCloseTo(1)
    expect(Object.values(lilBoyProgram(next)).every(Number.isFinite)).toBe(true)
    scene.dispose()
  })

  it('uses shared mood across motion and effects while Auto off and zero musical strength remove the drives', () => {
    const runtimeManifest=CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(d=>d.manifest.id===manifest.id)!.manifest
    const twin = moodTwin(runtimeManifest, 'lil-boy-auto-performance' as Cinema2ParameterId)
    twin.play(3, { energy: .1, section: 'breakdown' })
    const calm = twin.on.read('lil-boy-system', 'sentinel-motion')
    twin.play(4, { energy: .95, bass: .9, tension: .8, section: 'drop' })
    expect(twin.on.read('lil-boy-system', 'sentinel-motion')).toBeGreaterThan(calm)
    expect(twin.on.read('lil-boy-bloom', 'intensity')).toBeGreaterThan(twin.off.read('lil-boy-bloom', 'intensity'))
    for (const [entity, property] of [['lil-boy-system', 'sentinel-motion'], ['lil-boy-bloom', 'intensity']]) expect(twin.off.read(entity!, property!)).toBe(twin.stripped.read(entity!, property!))
    const zero = moodTwin(runtimeManifest, 'lil-boy-auto-performance' as Cinema2ParameterId, 'lil-boy-reactivity' as Cinema2ParameterId, 0)
    zero.play(2, { energy: .95, build: .9, event: 'drop', eventId: 1 })
    for (const property of ['sentinel-motion', 'laser-power', 'energy', 'kick', 'drop']) expect(zero.on.read('lil-boy-system', property)).toBe(zero.off.read('lil-boy-system', property))
    expect(zero.on.read('lil-boy-system', 'energy')).toBe(0)
    twin.play(3, { energy: 0, bass: 0, high: 0, section: 'breakdown' })
    expect(twin.frame().mood!.silence).toBeGreaterThan(.7)
    expect(twin.on.read('lil-boy-system', 'intensity')).toBeLessThan(.2)
  })

  it('rejects broken shared mood-policy trigger definitions', () => {
    const changed = { ...manifest, parameters: manifest.parameters!.map(p => p.id === 'lil-boy-trigger' ? { ...p, options: p.options!.filter(o => o.value !== 'bar8') } : p) }
    const compiled = compileCinema2NativePreset(changed, { availableCapabilities: MOOD_CAPABILITIES })
    expect(compiled.ok).toBe(false)
    expect(compiled.diagnostics.some(d => d.code === 'CINEMA2_PRESET_MOOD_POLICY_TRIGGER_OPTIONS')).toBe(true)
  })

  it('chooses retreat or climb only for active inward side-laser paths', () => {
    const path={visible:true,firing:true,charging:false,power:1,origin:[-3.75,0,-.5],aimTarget:[5,0,1.8]}
    expect(lilBoyClearanceTarget([path]).mode).toBe('retreat')
    expect(lilBoyClearanceTarget([{...path,aimTarget:[5,-2.5,1.8]}]).mode).toBe('climb')
    for(const update of [{visible:false},{power:0},{firing:false},{aimTarget:[-6,0,2]}])expect(lilBoyClearanceTarget([{...path,...update}]).mode).toBe('hold')
  })

  it('clips crossing rays during takeoff, clears them after retreat, and holds/resets shared-time flight', () => {
    const root=new THREE.Group(),scene=new LilBoyScene(library,root),performance=new LilBoyPerformance()
    performance.performing=true;performance.pattern='crossfire';performance.phase=2.45;scene.apply(performance,'high')
    const first=scene.inspect(),hero=root.getObjectByName('lil-boy-mech')!
    expect(first.clearance.mode).toBe('retreat');expect(first.lasers[0]!.blocked).toBe(true)
    const safeSegment=()=>{
      const box=new THREE.Box3().setFromObject(hero)
      for(const lane of scene.inspect().lasers.slice(0,2).filter(l=>l.firing)){
        const origin=new THREE.Vector3().fromArray(lane.origin),end=new THREE.Vector3().fromArray(lane.target),direction=end.clone().sub(origin).normalize()
        const hit=new THREE.Ray(origin,direction).intersectBox(box,new THREE.Vector3())
        if(hit)expect(origin.distanceTo(end)).toBeLessThan(origin.distanceTo(hit))
      }
    }
    safeSegment()
    for(let i=1;i<=18;i++){performance.phase=2.45+i/30;performance.time=i/30;scene.apply(performance,'high');safeSegment()}
    expect(scene.inspect().clearance.offset[2]).toBeLessThan(-2.5)
    expect(scene.inspect().lasers[0]!.blocked).toBe(false)
    const held=scene.inspect().clearance.offset;scene.apply(performance,'high');expect(scene.inspect().clearance.offset).toEqual(held)
    performance.epoch++;scene.apply(performance,'high');expect(scene.inspect().clearance.offset).toEqual([0,0,0]);safeSegment()
    vi.spyOn(performance,'text').mockImplementation((key,fallback)=>key==='motion-safety'?'lockoff':fallback)
    performance.time+=.1;scene.apply(performance,'high');expect(scene.inspect().clearance.offset).toEqual([0,0,0]);expect(scene.inspect().lasers.every(l=>!l.visible)).toBe(true)
    scene.dispose()
  })

  it('migrates the saved original white stock palette once, preserving controls and intentional palettes', () => {
    const compiled=compileCinema2NativePreset(manifest,{availableCapabilities:MOOD_CAPABILITIES});if(!compiled.ok)throw new Error('compile')
    const state=new Cinema2ParameterState(compiled.plan.parameters),saved=JSON.parse(state.serialize())
    const clay={background:[.2,.205,.215,1],body:[.72,.73,.75,1],trim:[.48,.5,.53,1],glow:[.92,.96,1,1],flame:[1,.98,.94,1]}
    delete saved.presetDefaultsVersion
    for(const [key,value]of Object.entries(clay))saved.values[`lil-boy-${key}`]=value
    saved.values['lil-boy-hover']=.37
    expect(state.restore(saved).ok).toBe(true)
    for(const [key,value]of Object.entries(LIL_BOY_PALETTE))expect(state.getValue(`lil-boy-${key}` as Cinema2ParameterId)).toEqual(value)
    expect(state.getValue('lil-boy-hover' as Cinema2ParameterId)).toBe(.37)
    expect(JSON.parse(state.serialize()).presetDefaultsVersion).toBe(1)
    saved.presetDefaultsVersion=1;expect(state.restore(saved).ok).toBe(true)
    expect(state.getValue('lil-boy-body' as Cinema2ParameterId)).toEqual(clay.body)
    delete saved.presetDefaultsVersion;saved.values['lil-boy-glow']=[.1,.8,.6,1]
    expect(state.restore(saved).ok).toBe(true);expect(state.getValue('lil-boy-glow' as Cinema2ParameterId)).toEqual([.1,.8,.6,1])
    expect(state.getValue('lil-boy-body' as Cinema2ParameterId)).toEqual(clay.body)
  })

})


describe('LIL BOY war bay and eye contact', () => {
  it('encloses the camera on every side, out to its furthest reach', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    scene.apply(performance, 'high'); root.updateMatrixWorld(true)
    const bay = root.getObjectByName('lil-boy-war-bay')!, ray = new THREE.Raycaster()
    for (const from of [[0, 0, 9.2], [14, 8, 0], [-9.9, -1.2, -9.9]] as const) {
      for (let yaw = 0; yaw < 24; yaw++) for (const pitch of [-80, -30, -8, 0, 8, 30, 80]) {
        const a = (yaw + .37) * Math.PI / 12, b = pitch * Math.PI / 180
        ray.set(new THREE.Vector3(...from), new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)))
        expect(ray.intersectObject(bay, true).length, `${from} ${yaw} ${pitch}`).toBeGreaterThan(0)
      }
    }
    scene.dispose(); expect(root.children).toHaveLength(0)
  })

  it('turns the whole formation to watch an orbiting camera, never trailing by more than 35 degrees', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    const at = (degrees: number) => ({ position: [Math.sin(degrees * Math.PI / 180) * 9.2, 1.6, Math.cos(degrees * Math.PI / 180) * 9.2] as [number, number, number] })
    const lag = (degrees: number) => Math.abs(Math.atan2(Math.sin(degrees * Math.PI / 180 - scene.inspect().facing), Math.cos(degrees * Math.PI / 180 - scene.inspect().facing))) * 180 / Math.PI
    scene.apply(performance, 'high', at(0))
    const bay = root.getObjectByName('lil-boy-war-bay')!, formation = root.getObjectByName('lil-boy-formation')!
    let widest = 0
    for (let i = 1; i <= 750; i++) {
      performance.time = i / 30
      scene.apply(performance, 'high', at(i * .48))
      widest = Math.max(widest, lag(i * .48))
    }
    expect(widest).toBeGreaterThan(5); expect(widest).toBeLessThanOrEqual(35)
    expect(formation.rotation.y).toBe(scene.inspect().facing); expect(bay.rotation.y).toBe(0)
    const faceLight = root.getObjectByName('lil-boy-face-light') as THREE.PointLight
    performance.epoch++; scene.apply(performance, 'high', at(0)); expect(faceLight.intensity).toBe(0)
    performance.epoch++; scene.apply(performance, 'high', at(180)); expect(faceLight.intensity).toBeCloseTo(70)
    scene.apply(performance, 'high', at(180)); expect(lag(180)).toBeLessThanOrEqual(35.001)
    const held = scene.inspect().facing
    scene.apply(performance, 'high', at(180)); expect(scene.inspect().facing).toBeCloseTo(held)
    performance.epoch++; scene.apply(performance, 'high', at(-90)); expect(lag(-90)).toBeLessThan(.001)
    vi.spyOn(performance, 'text').mockImplementation((key, fallback) => key === 'motion-safety' ? 'lockoff' : fallback)
    scene.apply(performance, 'high', at(120)); expect(scene.inspect().facing).toBe(0)
    scene.dispose()
  })
})

describe('LIL BOY taunting close-ups', () => {
  const position: [number, number, number] = [0, -.4 + 9.2 * Math.sin(10 * Math.PI / 180), 9.2 * Math.cos(10 * Math.PI / 180)]
  const view = { position, target: [0, -.4, 0] as [number, number, number] }
  /** Share of a 16:9, 40-degree frame that the character hides, sampled by rays from the lens. */
  const coverage = (root: THREE.Object3D) => {
    root.updateMatrixWorld(true)
    const camera = new THREE.PerspectiveCamera(40, 16 / 9, .1, 70), ray = new THREE.Raycaster()
    camera.position.set(...position); camera.lookAt(...view.target); camera.updateMatrixWorld()
    const mech = root.getObjectByName('lil-boy-mech')!
    let hits = 0
    for (let x = 0; x < 48; x++) for (let y = 0; y < 27; y++) {
      ray.setFromCamera(new THREE.Vector2((x + .5) / 24 - 1, (y + .5) / 13.5 - 1), camera)
      if (ray.intersectObject(mech, true).length) hits++
    }
    return hits / (48 * 27)
  }

  it('gives four patterns their own taunt, every eight bars, and leaves the other four at their station', () => {
    expect(Object.keys(LIL_BOY_TAUNTS).sort()).toEqual(['lock-on', 'overload', 'patrol', 'redline'])
    expect(lilBoyTauntTime('patrol', 7.9, 0)).toBeNull(); expect(lilBoyTauntTime('patrol', 9, 0)).toBe(1)
    expect(lilBoyTauntTime('patrol', 17, 0)).toBeNull(); expect(lilBoyTauntTime('patrol', 41, 0)).toBe(1)
    expect(lilBoyTauntTime('redline', 16.3, 16.3)).toBe(0)
    expect(lilBoyTauntTime('siege', 9, 0)).toBeNull()
    for (const kind of ['stare', 'rush', 'peekaboo', 'headbutt'] as const) {
      for (const t of [0, 7.999]) expect(lilBoyTaunt(kind, t).approach).toBeLessThan(.001)
      let previous = lilBoyTaunt(kind, 0)
      for (let t = .02; t < 8; t += .02) { const next = lilBoyTaunt(kind, t); expect(Math.abs(next.approach - previous.approach)).toBeLessThan(.05); previous = next }
    }
  })

  it('fills most of the frame at the peak of each taunt, then goes home', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    const peaks = [['lock-on', 13], ['redline', 3.5], ['patrol', 12.6], ['overload', 11.15]] as const
    for (const [pattern, phase] of peaks) {
      performance.pattern = performance.previousPattern = pattern
      performance.phase = 0.5; scene.apply(performance, 'high', view)
      if (pattern !== 'redline') expect(coverage(root), `${pattern} at station`).toBeLessThan(.25)
      performance.phase = phase; scene.apply(performance, 'high', view)
      const filled = coverage(root)
      expect(filled, `${pattern} close up`).toBeGreaterThan(.65)
      expect(performance.taunting).toBe(true)
    }
    // Half way through the peekaboo it has dropped out of sight entirely.
    performance.pattern = performance.previousPattern = 'patrol'; performance.phase = 10.3; scene.apply(performance, 'high', view)
    expect(coverage(root)).toBeLessThan(.05)
    performance.pattern = performance.previousPattern = 'siege'; performance.phase = 13; scene.apply(performance, 'high', view)
    expect(performance.taunting).toBe(false); expect(coverage(root)).toBeLessThan(.25)
    scene.dispose()
  }, 60000)

  it('winks, holds every ray, stays home under Lock Off and travels less under Reduced Motion', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    performance.performing = true; performance.pattern = performance.previousPattern = 'lock-on'; performance.phase = 13
    scene.apply(performance, 'high', view)
    expect(scene.inspect().lasers.every(lane => !lane.firing && !lane.charging)).toBe(true)
    const lids = root.getObjectByName('lil-boy-mech')!.getObjectsByProperty('name', 'lil-boy-upper-eyelid')
    expect(lids.map(lid => lid.visible)).toEqual([true, false])
    const full = scene.inspect().position[2]!
    let safety = 'reduced'
    vi.spyOn(performance, 'text').mockImplementation((key, fallback) => key === 'motion-safety' ? safety : fallback)
    scene.apply(performance, 'high', view)
    expect(scene.inspect().position[2]!).toBeGreaterThan(1); expect(scene.inspect().position[2]!).toBeLessThan(full - 1)
    safety = 'lockoff'; scene.apply(performance, 'high', view)
    scene.inspect().position.forEach(value => expect(value).toBeCloseTo(0)); expect(performance.taunting).toBe(false)
    scene.dispose()
  })
})

describe('LIL BOY spatial and facial performance', () => {
  it('closes real eyelids briefly, tracks with the eyes and holds a neutral face when disabled', () => {
    const expression = lilBoyExpression(8.1, .75)
    expect(expression.leftBlink).toBeCloseTo(1)
    expect(expression.rightBlink).toBeLessThan(expression.leftBlink)
    expect(lilBoyExpression(8.5, .75).leftBlink).toBe(0)
    expect(lilBoyExpression(8.1, .75, false).leftBlink).toBe(0)
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    performance.phase = 8.1; scene.apply(performance, 'high')
    const lid = root.getObjectByName('lil-boy-upper-eyelid')!
    expect(lid.visible).toBe(true)
    expect(lid.position.y).toBeCloseTo(.4)
    const lens = root.getObjectByName('lil-boy-eye') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    expect(lens.material.color.r).toBeLessThan(.001)
    const read = performance.n.bind(performance)
    vi.spyOn(performance, 'n').mockImplementation((key, fallback, min, max) => key === 'face-motion' ? 0 : read(key, fallback, min, max))
    scene.apply(performance, 'high')
    expect(lid.visible).toBe(false)
    expect(scene.inspect().headRotation.every(value => value === 0)).toBe(true)
    expect(Math.abs(scene.inspect().face.gazeX)).toBe(0)
    scene.dispose()
  })

  it('moves the hero and companions through depth while keeping docking pads fixed and zero controls authoritative', () => {
    const root = new THREE.Group(), scene = new LilBoyScene(library, root), performance = new LilBoyPerformance()
    const pad = root.getObjectByName('lil-boy-pad')!, sentinelPad = root.getObjectByName('lil-boy-sentinel-pad')!
    scene.apply(performance, 'high'); const first = scene.inspect(), fixedPad = pad.getWorldPosition(new THREE.Vector3()), fixedSidePad = sentinelPad.getWorldPosition(new THREE.Vector3())
    performance.phase = 3; scene.apply(performance, 'high'); const moved = scene.inspect()
    expect(moved.position[0]).not.toBe(first.position[0]); expect(moved.position[2]).not.toBe(first.position[2])
    expect(moved.sentinels[0]!.depth).not.toBe(first.sentinels[0]!.depth)
    expect(pad.getWorldPosition(new THREE.Vector3())).toEqual(fixedPad)
    expect(sentinelPad.getWorldPosition(new THREE.Vector3())).toEqual(fixedSidePad)
    const read = performance.n.bind(performance)
    vi.spyOn(performance, 'n').mockImplementation((key, fallback, min, max) => ['hover', 'sway', 'sentinel-motion'].includes(key) ? 0 : read(key, fallback, min, max))
    performance.phase = 6; scene.apply(performance, 'high')
    expect(scene.inspect().position).toEqual([0, 0, 0])
    expect(scene.inspect().sentinels.every(s => s.depth === 0 && s.drift === 0 && s.hover === 0)).toBe(true)
    for (const name of ['lil-boy-bay-floor', 'lil-boy-bay-beacon', 'lil-boy-rear-armor', 'lil-boy-neck-gimbal']) expect(root.getObjectByName(name)).toBeDefined()
    scene.dispose(); expect(root.children).toHaveLength(0)
  })

  it('restores existing scene settings with the orbit and expression controls without changing user choices', () => {
    const compiled = compileCinema2NativePreset(manifest, { availableCapabilities: MOOD_CAPABILITIES }); if (!compiled.ok) throw new Error('compile')
    const state = new Cinema2ParameterState(compiled.plan.parameters), saved = JSON.parse(state.serialize())
    for (const key of ['camera-mode', 'camera-distance', 'camera-heading', 'camera-elevation', 'face-motion', 'blinking']) delete saved.values[`lil-boy-${key}`]
    saved.values['lil-boy-hover'] = .37
    expect(state.restore(saved).ok).toBe(true)
    expect(state.getValue('lil-boy-camera-mode' as Cinema2ParameterId)).toBe('orbit')
    expect(state.getValue('lil-boy-face-motion' as Cinema2ParameterId)).toBe(.75)
    expect(state.getValue('lil-boy-hover' as Cinema2ParameterId)).toBe(.37)
    expect(manifest.cameras![0]!.rig?.kind).toBe('orbit')
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(['orbit', 'home', 'manual'])
  })
})
