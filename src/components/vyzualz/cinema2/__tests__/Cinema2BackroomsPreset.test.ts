import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { CINEMA2_BACKROOMS_PRESET_MANIFEST as manifest } from '../presets/Cinema2BackroomsPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { BACKROOMS_PATTERNS, backroomsFixtureLevel, backroomsPatternWeights } from '../modules/backrooms/BackroomsDomain'
import { BackroomsPerformance } from '../modules/backrooms/BackroomsPerformance'
import { MOOD_CAPABILITIES, moodMusic, moodTwin } from './support/MoodMigrationHarness'
import type { Cinema2JsonValue, Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'

describe('BACKROOMS',()=>{
 it('walks a complete closed route through connected rooms, clears source geometry and holds/resumes in idle and playback',async()=>{
  const navigationModule='../../../../../scripts/cinema2-assets/backrooms-navigation.mjs'
  const {backroomsNavigation}=await import(navigationModule)
  const grid=await backroomsNavigation()
  const compiled=compileCinema2NativePreset(manifest,{availableCapabilities:manifest.capabilities!.map(c=>c.id)})
  if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics))
  const plan=compiled.plan,parameters=new Cinema2ParameterState(plan.parameters)
  const resolver=new Cinema2FinalValueResolver(plan.targets,{resolveBaseValue:t=>t.parameterId==null?t.authoredBaseValue:parameters.getValue(t.parameterId)})
  const spatial=new Cinema2SpatialRuntime(plan.scene,plan.targets.targets,resolver),camera=new Cinema2CameraRuntime(plan,parameters,resolver,spatial)
  const set=(key:string,value:number|boolean)=>expect(parameters.setPersistentValue(`backrooms-${key}` as Cinema2ParameterId,value).ok).toBe(true)
  let time=0,paused=false,sourcePresent=false,offset=0,trackId='backrooms-walk'
  const tick=()=>{time+=.05;return camera.update({frameId:Math.round(time*20)+1,timestampMs:time*1000,deltaTimeSec:.05,elapsedTimeSec:time,viewport:{width:1280,height:720,dpr:1},contextGeneration:1,audio:null,director:null,transport:{sourcePresent,analysisActive:sourcePresent,playing:sourcePresent&&!paused,paused,animationActive:!paused,timeSec:time+offset,trackId,bpm:120,bpmSync:true}})}
  set('camera-amount',1);set('walk-speed',1.6);set('head-bob',1)
  let last=tick(),travel=0,minX=100,maxX=-100,minZ=100,maxZ=-100,maxTurn=0
  const headings=new Set(),visited:number[][]=[]
  for(let i=0;i<8000;i++){
   const c=tick(),[x,y,z]=c.position
   if(!grid.clear([x,z],.22))throw Error(`Wall/furniture clearance failed at frame ${i}: ${x},${z}`)
   expect(y).toBeGreaterThanOrEqual(1.4);expect(y).toBeLessThanOrEqual(1.6)
   const step=Math.hypot(x-last.position[0],y-last.position[1],z-last.position[2]);expect(step).toBeLessThan(.35)
   const heading=Math.atan2(c.target[2]-z,c.target[0]-x),oldHeading=Math.atan2(last.target[2]-last.position[2],last.target[0]-last.position[0])
   maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(Math.sin(heading-oldHeading),Math.cos(heading-oldHeading))))
   travel+=step;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)
   headings.add(Math.round(Math.atan2(c.target[2]-z,c.target[0]-x)/(Math.PI/4)))
   if(i%10===0)visited.push([x,z])
   last=c
   if((c.pathDistance??0)>(c.pathLoopLength??Infinity)+3)break
  }
  expect(last.pathDistance!).toBeGreaterThan(last.pathLoopLength!);expect(travel).toBeGreaterThan(150)
  expect(maxTurn,'Automatic head turns stay within 100 degrees/second at maximum walking speed').toBeLessThanOrEqual(100*Math.PI/180*.05+1e-6)
  expect(minX).toBeLessThan(-51);expect(maxX).toBeGreaterThan(4);expect(maxZ-minZ).toBeGreaterThan(14);expect(headings.size).toBeGreaterThanOrEqual(7)
  // Cover the accessible interior, rather than only proving some camera drift.
  let covered=0,total=0
  for(const i of grid.reachable){const p=grid.toPoint(i);total++;if(visited.some(v=>Math.hypot(v[0]!-p[0],v[1]!-p[1])<4))covered++}
  expect(covered/total).toBeGreaterThan(.95)
  const hold=()=>{const c=tick();for(let i=0;i<10;i++)expect(tick().position).toEqual(c.position);return c.pathDistance!}
  set('camera-motion',false);let held=hold();set('camera-motion',true);expect(tick().pathDistance!).toBeGreaterThanOrEqual(held)
  set('camera-amount',0);held=hold();set('camera-amount',.5);expect(tick().pathDistance!).toBeGreaterThanOrEqual(held)
  set('walk-speed',0);held=hold();set('walk-speed',1);expect(tick().pathDistance!).toBeGreaterThanOrEqual(held)
  sourcePresent=true;paused=true;hold();paused=false;const playing=tick();expect(tick().pathDistance!).toBeGreaterThan(playing.pathDistance!)
  const beforeSeek=tick();offset=-100;trackId='second-track';const afterSeek=tick()
  expect(afterSeek.pathDistance!).toBeGreaterThanOrEqual(beforeSeek.pathDistance!)
  expect(Math.hypot(...afterSeek.position.map((v,i)=>v-beforeSeek.position[i]!))).toBeLessThan(.35)
  sourcePresent=false;expect(tick().pathDistance!).toBeGreaterThan(playing.pathDistance!)
  camera.dispose();spatial.dispose()
 },20000)
 it('compiles, registers shared controls and keeps four independent palette roles',()=>{
  const result=compileCinema2NativePreset(manifest,{availableCapabilities:MOOD_CAPABILITIES})
  expect(result.ok,JSON.stringify(result.diagnostics)).toBe(true)
  const param=(name:string)=>manifest.parameters!.find(p=>p.id===`backrooms-${name}`)!
  expect(param('pattern-change').defaultValue).toBe(false)
  expect(param('bpm-sync').designParentGroup).toBe('master-controls')
  expect(param('trigger')).toMatchObject({options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,visibleWhen:[{kind:'parameter-equals',parameterId:'backrooms-pattern-change',value:true}]})
  expect(param('auto-performance').metadata?.moodPolicy).toBe('autoPerformance')
  expect(manifest.parameters!.filter(p=>p.type==='color'&&p.designParentGroup==='palette')).toHaveLength(4)
  expect(manifest.lighting!.lights).toHaveLength(0)
  for(const invalid of [-1,361,NaN]){
   const camera=manifest.cameras![0]!
   expect(compileCinema2NativePreset({...manifest,cameras:[{...camera,motion:{...camera.motion,yawRateLimitDegreesPerSecond:invalid}}]},{availableCapabilities:MOOD_CAPABILITIES}).ok).toBe(false)
  }
 })
 it('authors eight distinct bounded spatial programs and interruption-safe crossfades',()=>{
  const signatures=BACKROOMS_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:144},(_,i)=>backroomsFixtureLevel(value,i/12,i%14,14))))
  expect(new Set(signatures).size).toBe(8)
  for(const {value}of BACKROOMS_PATTERNS)for(let i=0;i<144;i++){const v=backroomsFixtureLevel(value,i/12,i%14,14);expect(v).toBeGreaterThanOrEqual(0);expect(v).toBeLessThanOrEqual(1)}
  const interrupted=backroomsPatternWeights('cold-search','last-light',.4)
  expect(backroomsPatternWeights('breach','cold-search',0,interrupted)).toEqual(interrupted)
  expect(backroomsPatternWeights('breach','cold-search',.4,interrupted).reduce((a,b)=>a+b,0)).toBeCloseTo(1)
 })
 it('verifies shipped asset hashes, full geometry and removal of uncontrolled baked emission',()=>{
  const report=JSON.parse(readFileSync('assets/cinema2/cinema2-backrooms-0/preparation.json','utf8'))
  expect(report.sourceSha256).toBe('f8f81dfa8a64a2afe51f0b2f31e6c596fcae196924beedc0f87258344a1ec7bf')
  const counts:number[]=[]
  for(const file of report.files){
   const bytes=readFileSync(file.path),json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
   expect(createHash('sha256').update(bytes).digest('hex')).toBe(file.sha256)
   const count=json.meshes.reduce((n:number,m:{primitives:{indices:number}[]})=>n+m.primitives.reduce((s,p)=>s+json.accessors[p.indices].count/3,0),0)
   counts.push(count)
   expect(json.materials.every((m:{extensions?:Record<string,unknown>;emissiveFactor?:number[]})=>!m.extensions?.KHR_materials_unlit&&(!m.emissiveFactor||m.emissiveFactor.every(v=>v===0)))).toBe(true)
  }
  expect(counts[0]).toBe(counts[1]);expect(counts[1]).toBe(counts[2]);expect(counts[3]).toBe(counts[4]);expect(counts[4]).toBe(counts[5])
  expect(counts[0]!+counts[3]!).toBe(69890)
 })
 it('uses baseline-relative mood drives in Design and Effects without changing saved values',()=>{
  const before=JSON.stringify(manifest),twin=moodTwin(manifest,'backrooms-auto-performance' as Cinema2ParameterId)
  twin.play(6,{energy:.1,section:'breakdown'});const calm=twin.on.read('backrooms-system','animation-rate')
  twin.play(6,{energy:.95,build:.9,section:'drop'})
  expect(twin.on.read('backrooms-system','animation-rate')).toBeGreaterThan(calm)
  expect(twin.on.read('backrooms-bloom','intensity')).toBeGreaterThan(twin.off.read('backrooms-bloom','intensity'))
  for(const [entity,key]of [['backrooms-system','animation-rate'],['backrooms-bloom','intensity']])expect(twin.off.read(entity!,key!)).toBe(twin.stripped.read(entity!,key!))
  const zero=moodTwin(manifest,'backrooms-auto-performance' as Cinema2ParameterId,'backrooms-reactivity' as Cinema2ParameterId,0)
  zero.play(4,{energy:.95,build:.9,section:'drop'});expect(zero.on.read('backrooms-system','animation-rate')).toBe(zero.off.read('backrooms-system','animation-rate'))
  expect(JSON.stringify(manifest)).toBe(before)
 })
 it('rejects missing trigger rungs and invalid mood tags',()=>{
  for(const invalid of ['bad-tag','missing-rung']){
   const parameters=manifest.parameters!.map(p=>p.id!=='backrooms-trigger'?p:invalid==='bad-tag'?{...p,metadata:{...p.metadata,moodPolicy:'invalid'}}:{...p,options:p.options!.filter(o=>o.value!=='bar8')})
   const result=compileCinema2NativePreset({...manifest,parameters},{availableCapabilities:MOOD_CAPABILITIES});expect(result.ok).toBe(false)
   expect(result.diagnostics.some(d=>d.code.startsWith('CINEMA2_PRESET_MOOD_POLICY_'))).toBe(true)
  }
 })
 it('holds every motion domain at pause and previews manual patterns without disabling progression',()=>{
  const perf=new BackroomsPerformance(i=>((i+1)*.137)%1),music=moodMusic()
  const values:Record<string,Cinema2JsonValue>={pattern:'last-light','pattern-change':true,'auto-performance':false,'bpm-sync':true,'animation-rate':1}
  let revision=0
  const parameters:Cinema2ModuleParameterReadFacet={get:k=>values[k],getAuthored:k=>values[k],resolve:()=>null,getEditRevision:()=>revision}
  const update=(frame:ReturnType<typeof music.next>)=>perf.update({frame,parameters} as Cinema2ModuleUpdateContext)
  for(let i=0;i<10;i++)update(music.next())
  const frame=music.next(),paused={...frame,deltaTimeSec:.05,transport:{...frame.transport!,playing:false,paused:true,animationActive:false}}
  const phase=perf.phase,ambient=perf.ambient;for(let i=0;i<20;i++)update(paused)
  expect(perf.phase).toBe(phase);expect(perf.ambient).toBe(ambient)
  values.pattern='cold-search';revision++;update(paused)
  expect(perf.basePattern).toBe('cold-search');expect(perf.pattern).toBe('cold-search');expect(values['pattern-change']).toBe(true)
 })
})
