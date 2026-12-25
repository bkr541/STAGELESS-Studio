import * as THREE from 'three'
import { createBrainDrainHandTurner, curlBrainDrainClaw } from '../modules/brainDrain/BrainDrainHands'
import { BRAIN_DRAIN_ORB_RADIUS, createBrainDrainReactor } from '../modules/brainDrain/BrainDrainReactor'
import { describe, expect, it } from 'vitest'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { CINEMA2_BRAIN_DRAIN_PRESET_MANIFEST as manifest } from '../presets/Cinema2BrainDrainPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { BRAIN_DRAIN_PATTERNS, brainDrainPose, brainDrainPatternWeights } from '../modules/brainDrain/BrainDrainDomain'
import { BrainDrainPerformance } from '../modules/brainDrain/BrainDrainPerformance'
import { BRAIN_DRAIN_BODY_KEYS, brainDrainBody, brainDrainRitual, BrainDrainBodySmoother } from '../modules/brainDrain/BrainDrainChoreography'
import { MOOD_CAPABILITIES, moodMusic, moodTwin } from './support/MoodMigrationHarness'
import type { Cinema2JsonValue } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'

const asset=()=>{const bytes=readFileSync('public/cinema2/models/brain-drain-android.glb');return {bytes,json:JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())}}
describe('BRAIN DRAIN native authoring and prepared android',()=>{
 it('fixes the hose count at its maximum and keeps a free-running ambient clock that holds still for lock-off',()=>{
  const count=manifest.parameters!.find(p=>p.id==='brain-drain-cable-count')!
  expect(count.defaultValue).toBe(12);expect(count).toMatchObject({min:2,max:12})
  const perf=new BrainDrainPerformance(i=>((i+1)*.137)%1),music=moodMusic()
  const values:Record<string,Cinema2JsonValue>={'pattern':'dormant-circuit','pattern-change':false,'auto-performance':false,'bpm-sync':true,'motion-safety':'full','animation-rate':1}
  const parameters:Cinema2ModuleParameterReadFacet={get:k=>values[k],getAuthored:k=>values[k],resolve:()=>null}
  const update=(frame:ReturnType<typeof music.next>)=>perf.update({frame,parameters} as Cinema2ModuleUpdateContext)
  for(let i=0;i<10;i++)update(music.next())
  const frame=music.next(),paused={...frame,deltaTimeSec:.05,transport:{...frame.transport!,playing:false,paused:true,animationActive:false}}
  const phase=perf.phase,start=perf.ambient
  for(let i=0;i<20;i++)update(paused)
  expect(perf.phase).toBe(phase);expect(perf.ambient-start).toBeCloseTo(1,5)
  values['motion-safety']='lockoff';const held=perf.ambient;for(let i=0;i<20;i++)update(paused);expect(perf.ambient).toBe(held)
 })
 it('compiles all four Design parents and canonical shared controls',()=>{
  const result=compileCinema2NativePreset(manifest,{availableCapabilities:MOOD_CAPABILITIES});expect(result.ok,JSON.stringify(result.diagnostics)).toBe(true)
  const parameter=(name:string)=>manifest.parameters!.find(p=>p.id===`brain-drain-${name}`)!
  expect(new Set(manifest.parameters!.filter(p=>p.section==='Design').map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
  expect(parameter('bpm-sync')).toMatchObject({type:'boolean',defaultValue:true,designParentGroup:'master-controls'})
  expect(parameter('trigger')).toMatchObject({options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,visibleWhen:[{kind:'parameter-equals',parameterId:'brain-drain-pattern-change',value:true}]})
  expect(parameter('pattern-change').defaultValue).toBe(false);expect(parameter('auto-performance').metadata?.moodPolicy).toBe('autoPerformance')
  expect(manifest.parameters!.filter(p=>p.type==='color'&&p.designParentGroup==='palette')).toHaveLength(7)
 })
 it('has eight finite and distinct authored cable/rig/lighting programs and continuous crossfade weights',()=>{
  const signatures=BRAIN_DRAIN_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:48},(_,i)=>brainDrainPose(value,i/3,i%10))))
  expect(new Set(signatures).size).toBe(8)
  for(const {value}of BRAIN_DRAIN_PATTERNS)for(let i=0;i<48;i++)expect(Object.values(brainDrainPose(value,i/3,i%10)).every(Number.isFinite)).toBe(true)
  const interrupted=brainDrainPatternWeights('cortex-bloom','neural-pulse',.4)
  expect(brainDrainPatternWeights('reboot','cortex-bloom',0,interrupted)).toEqual(interrupted)
  expect(brainDrainPatternWeights('reboot','cortex-bloom',.5,interrupted).reduce((a,b)=>a+b,0)).toBeCloseTo(1)
 })
 it('retains source triangle count and texture resolution with a valid 12-joint skin and documented hash',()=>{
  const {bytes,json}=asset(),record=JSON.parse(readFileSync('assets/cinema2/cinema2-brain-drain-android/preparation.json','utf8'))
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.runtimeSha256)
  expect(record.sourceSha256).toBe('ce124f1101326d1941b3a5b48f9806af7607c979fefecf558414e5d55e666d05')
  expect(record.textureLimit).toBe(1024);expect(record.losslessGeometry).toBe(true)
  expect(json.skins).toHaveLength(1);expect(json.skins[0].joints).toHaveLength(12)
  expect(json.nodes.filter((n:{skin?:number})=>n.skin===0)).toHaveLength(2)
  const primitives=json.meshes.flatMap((m:{primitives:{indices:number;attributes:Record<string,number>}[]})=>m.primitives)
  expect(primitives.reduce((sum:number,p:{indices:number})=>sum+json.accessors[p.indices].count/3,0)).toBe(175702)
  for(const p of primitives){expect(json.accessors[p.attributes.JOINTS_0].count).toBe(json.accessors[p.attributes.POSITION].count);expect(json.accessors[p.attributes.WEIGHTS_0].type).toBe('VEC4')}
  expect(json.materials.every((m:{emissiveFactor?:number[]})=>!m.emissiveFactor||m.emissiveFactor.every(v=>v===0))).toBe(true)
 })
 it('keeps hip and thigh vertices out of the arm rig and normalizes all weights',async()=>{
  await MeshoptDecoder.ready
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder})
  const doc=await io.readBinary(new Uint8Array(asset().bytes));let thighVertices=0
  for(const mesh of doc.getRoot().listMeshes())for(const primitive of mesh.listPrimitives()){
   const position=primitive.getAttribute('POSITION')!.getArray()!,joints=primitive.getAttribute('JOINTS_0')!.getArray()!,weights=primitive.getAttribute('WEIGHTS_0')!.getArray()!
   for(let i=0;i<position.length/3;i++){
    expect(weights[i*4]!+weights[i*4+1]!+weights[i*4+2]!+weights[i*4+3]!).toBeCloseTo(1,4)
    if(position[i*3+1]!<0&&Math.abs(position[i*3]!)<.265){thighVertices++;for(let k=0;k<4;k++)if(joints[i*4+k]!>=2&&joints[i*4+k]!<=7)expect(weights[i*4+k]).toBe(0)}
    if(position[i*3+1]!<-.08&&Math.abs(position[i*3]!)>.31){const wrist=position[i*3]!<0?4:7;for(let k=0;k<4;k++)if(weights[i*4+k]!>0)expect(joints[i*4+k]).toBe(wrist)}
   }
  }
  expect(thighVertices).toBeGreaterThan(20000)
 })
 it('uses the shared bridge/cache for the attributed android and the in-house chamber',()=>{
  const code=readFileSync('src/components/vyzualz/cinema2/modules/Cinema2BrainDrainNativeModule.ts','utf8')
  expect(code).toContain('Cinema2ThreeSceneBridge');expect(code).toContain('cloneCinema2AssetScene');expect(code).not.toContain('new WebGLRenderer')
  const record=JSON.parse(readFileSync('assets/cinema2/cinema2-brain-drain-android/asset.json','utf8'))
  expect(record.license).toBe('CC-BY-4.0');expect(record.attribution).toContain('3dUVpro')
  expect(manifest.modules![0]!.config).toEqual({asset:'cinema2-brain-drain-android',chamber:'cinema2-brain-drain-chamber'})
 })
 it('ships the prepared chamber its record describes, with its overhead tube bundles left out for the live hoses',()=>{
  const bytes=readFileSync('public/cinema2/models/brain-drain-chamber.glb'),json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
  const record=JSON.parse(readFileSync('assets/cinema2/cinema2-brain-drain-chamber/preparation.json','utf8'))
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.runtimeSha256)
  const triangles=json.meshes.flatMap((m:{primitives:{indices:number}[]})=>m.primitives).reduce((sum:number,p:{indices:number})=>sum+json.accessors[p.indices].count/3,0)
  expect(triangles).toBe(188556);expect(record.removedTubeBankTriangles).toBe(22568)
  // The scene animates the chamber's light by these material names.
  expect(json.materials.map((m:{name:string})=>m.name)).toEqual(expect.arrayContaining(['green','mint','white','dim','screen']))
 })
 it('uses baseline-relative mood drives across Design/Effects, preserves saved settings and honors zero strength',()=>{
  const before=JSON.stringify(manifest),twin=moodTwin(manifest,'brain-drain-auto-performance' as Cinema2ParameterId)
  twin.play(6,{energy:.1,section:'breakdown'});const calm=twin.on.read('brain-drain-system','movement')
  twin.play(6,{energy:.95,build:.9,section:'drop'})
  expect(twin.on.read('brain-drain-system','movement')).toBeGreaterThan(calm)
  expect(twin.on.read('brain-drain-bloom','intensity')).toBeGreaterThan(twin.off.read('brain-drain-bloom','intensity'))
  for(const [entity,key]of [['brain-drain-system','movement'],['brain-drain-bloom','intensity']])expect(twin.off.read(entity!,key!)).toBe(twin.stripped.read(entity!,key!))
  const zero=moodTwin(manifest,'brain-drain-auto-performance' as Cinema2ParameterId,'brain-drain-reactivity' as Cinema2ParameterId,0);zero.play(4,{energy:.95,build:.9,section:'drop'})
  expect(zero.on.read('brain-drain-system','movement')).toBe(zero.off.read('brain-drain-system','movement'))
  expect(JSON.stringify(manifest)).toBe(before)
 })
 it('rejects invalid shared mood-policy tags or missing cadence options',()=>{
  for(const invalid of ['bad-tag','missing-rung']){
   const parameters=manifest.parameters!.map(p=>p.id!=='brain-drain-trigger'?p:invalid==='bad-tag'?{...p,metadata:{...p.metadata,moodPolicy:'invalid'}}:{...p,options:p.options!.filter(o=>o.value!=='bar8')})
   const result=compileCinema2NativePreset({...manifest,parameters},{availableCapabilities:MOOD_CAPABILITIES});expect(result.ok).toBe(false);expect(result.diagnostics.some(d=>d.code.startsWith('CINEMA2_PRESET_MOOD_POLICY_'))).toBe(true)
  }
 })
})

it('matches the supplied sRGB material swatches over a black backing with no atmosphere pass',()=>{
 const color=(key:string)=>manifest.parameters!.find(p=>p.id===`brain-drain-${key}`)!.defaultValue as number[]
 const hex=(key:string)=>color(key).slice(0,3).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')
 expect(hex('primary')).toBe('39ff14');expect(hex('secondary')).toBe('087c30')
 expect(hex('metal')).toBe('a8b4b8');expect(hex('gunmetal')).toBe('252c30');expect(hex('atmosphere-tint')).toBe('030504')
 expect(hex('background')).toBe('000000')
 expect(manifest.effects!.map(e=>e.typeId).some(id=>String(id).includes('atmosphere'))).toBe(false)
 expect(manifest.parameters!.some(p=>p.id==='brain-drain-energy-column'||p.id==='brain-drain-atmosphere')).toBe(false)
})

describe('BRAIN DRAIN body language', () => {
  const only = (i: number) => BRAIN_DRAIN_PATTERNS.map((_, k) => k === i ? 1 : 0)
  it('gives every pattern its own ritual, without jumps', () => {
    const signatures = BRAIN_DRAIN_PATTERNS.map(({ value }) => {
      const poses = Array.from({ length: 640 }, (_, i) => brainDrainRitual(value, i / 40))
      for (const key of BRAIN_DRAIN_BODY_KEYS) for (let i = 1; i < poses.length; i++) expect(Math.abs(poses[i]![key] - poses[i - 1]![key]), `${value} ${key}`).toBeLessThan(.25)
      return JSON.stringify(poses.filter((_, i) => i % 37 === 0))
    })
    expect(new Set(signatures).size).toBe(8)
  })
  it('coils with its head bowed as the charge builds, then unleashes chest out and arms wide', () => {
    const coiled = brainDrainRitual('neural-pulse', 5.7), loose = brainDrainRitual('neural-pulse', 6.5)
    expect(coiled.charge).toBeGreaterThan(.95); expect(loose.release).toBe(1)
    expect(coiled.headNod).toBeGreaterThan(.35); expect(coiled.pitch).toBeGreaterThan(.2); expect(coiled.lFlare).toBeLessThan(-1)
    expect(loose.headNod).toBeLessThan(-.3); expect(loose.lRaise).toBeGreaterThan(coiled.lRaise + .7); expect(loose.surge).toBeGreaterThan(coiled.surge + .3)
  })
  it('never bounces to the beat: a kick jolts the head and shakes the frame without lifting it', () => {
    const weights = only(1), quiet = brainDrainBody(weights, 1.3, {}), hit = brainDrainBody(weights, 1.3, { kick: 1 })
    expect(hit.bob).toBe(quiet.bob); expect(hit.headNod).toBeGreaterThan(quiet.headNod); expect(hit.tremble).toBeGreaterThan(quiet.tremble)
    // Height only follows the slow charge: it changes direction a couple of times per eight beats, not every beat.
    const height = Array.from({ length: 320 }, (_, i) => brainDrainRitual('neural-pulse', i / 40).bob)
    let turns = 0, direction = 0
    for (let i = 1; i < height.length; i++) { const next = Math.sign(height[i]! - height[i - 1]!); if (next && direction && next !== direction) turns++; if (next) direction = next }
    expect(turns).toBeLessThanOrEqual(2)
  })
  it('lets a build and a drop take over any pattern, inside the range the shoulders can skin', () => {
    for (let i = 0; i < 8; i++) {
      const built = brainDrainBody(only(i), 2, { build: 1 }), dropped = brainDrainBody(only(i), 2, { drop: 1 })
      expect(built.charge).toBeGreaterThan(.95); expect(built.headNod).toBeGreaterThan(.35)
      expect(dropped.release).toBeGreaterThan(.95); expect(dropped.lRaise).toBeGreaterThan(.6); expect(dropped.headNod).toBeLessThan(-.3)
      for (let beat = 0; beat < 32; beat += .3) {
        const pose = brainDrainBody(only(i), beat, { energy: 1, bass: 1, downbeat: 1, mid: 1, snare: 1 })
        for (const key of ['lRaise', 'rRaise'] as const) { expect(pose[key]).toBeLessThanOrEqual(.9); expect(pose[key]).toBeGreaterThanOrEqual(-.35) }
        expect(Object.values(pose).every(Number.isFinite)).toBe(true)
      }
    }
  })
  it('snaps into a release faster than it winds up', () => {
    const from = brainDrainRitual('neural-pulse', 0), coil = brainDrainRitual('neural-pulse', 5.7), burst = brainDrainRitual('neural-pulse', 6.5)
    const share = (to: typeof coil) => { const s = new BrainDrainBodySmoother(); s.step(from, 0); return (s.step(to, 1 / 30).headNod - from.headNod) / (to.headNod - from.headNod) }
    expect(share(burst)).toBeGreaterThan(share(coil) * 2)
  })
})

describe('BRAIN DRAIN hands', () => {
  it('curls the fingers toward the palm and leaves the heel of the hand alone', () => {
    const geometry = new THREE.BufferGeometry(), wrist = new THREE.Vector3(.4, 0, 0)
    // A straight hand hanging from the right wrist: heel, then fingertip, both owned by joint 7.
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([.4, -.05, 0, .4, -.2, 0], 3))
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([7, 0, 0, 0, 7, 0, 0, 0], 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0], 4))
    expect(curlBrainDrainClaw(THREE, geometry, 7, wrist, 1)).toBe(1)
    const at = geometry.getAttribute('position')
    expect(at.getX(0)).toBeCloseTo(.4); expect(at.getY(0)).toBeCloseTo(-.05)
    expect(at.getX(1)).toBeLessThan(.37); expect(at.getY(1)).toBeGreaterThan(-.2)
  })
  it('rolls the palm to face where it is asked', () => {
    const turn = createBrainDrainHandTurner(THREE), shoulder = new THREE.Object3D(), elbow = new THREE.Object3D(), wrist = new THREE.Object3D()
    wrist.position.set(0, -.25, 0)
    for (const toward of [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)]) {
      shoulder.quaternion.identity(); elbow.quaternion.identity()
      turn(shoulder, elbow, wrist, 1, toward, 0)
      const palm = new THREE.Vector3(-1, 0, 0).applyQuaternion(elbow.quaternion.clone().multiply(wrist.quaternion))
      expect(palm.dot(toward)).toBeGreaterThan(toward.x > 0 ? .3 : .99)
    }
  })
})

describe('BRAIN DRAIN chest reactor', () => {
  it('is opaque all the way through and stands clear of the chest', () => {
    const materials: THREE.Material[] = [], reactor = createBrainDrainReactor(THREE, g => g, m => { materials.push(m); return m })
    expect(materials.every(material => !material.transparent && material.opacity === 1 && material.depthWrite)).toBe(true)
    const orb = reactor.group.getObjectByName('brain-drain-core-orb')!
    // The chest surface is at .55 in the android's frame; the reactor group sits at .48 and is scaled by .85.
    expect(.48 + .85 * (orb.position.z + BRAIN_DRAIN_ORB_RADIUS)).toBeGreaterThan(.75)
    expect(new THREE.Box3().setFromObject(reactor.group).min.z).toBeLessThan(0)
  })
})
