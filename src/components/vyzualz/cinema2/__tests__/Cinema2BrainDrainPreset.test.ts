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
 it('uses the shared bridge/cache and ships only the attributed android',()=>{
  const code=readFileSync('src/components/vyzualz/cinema2/modules/Cinema2BrainDrainNativeModule.ts','utf8')
  expect(code).toContain('Cinema2ThreeSceneBridge');expect(code).toContain('cloneCinema2AssetScene');expect(code).not.toContain('new WebGLRenderer')
  const record=JSON.parse(readFileSync('assets/cinema2/cinema2-brain-drain-android/asset.json','utf8'))
  expect(record.license).toBe('CC-BY-4.0');expect(record.attribution).toContain('3dUVpro')
  expect(manifest.modules![0]!.config).toEqual({asset:'cinema2-brain-drain-android'})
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

it('matches the supplied sRGB material swatches and pure-black, scenery-free composition',()=>{
 const color=(key:string)=>manifest.parameters!.find(p=>p.id===`brain-drain-${key}`)!.defaultValue as number[]
 const hex=(key:string)=>color(key).slice(0,3).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')
 expect(hex('primary')).toBe('39ff14');expect(hex('secondary')).toBe('087c30')
 expect(hex('metal')).toBe('a8b4b8');expect(hex('gunmetal')).toBe('252c30');expect(hex('atmosphere-tint')).toBe('030504')
 expect(hex('background')).toBe('000000')
 expect(manifest.effects!.map(e=>e.typeId).some(id=>String(id).includes('atmosphere'))).toBe(false)
 expect(manifest.parameters!.some(p=>p.id==='brain-drain-energy-column'||p.id==='brain-drain-atmosphere')).toBe(false)
})
