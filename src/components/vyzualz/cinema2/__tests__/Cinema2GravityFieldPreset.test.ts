import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { GravityFieldLightningSequence, gravityLightningTarget } from '../modules/gravityField/GravityFieldLightningSequence'
import { parseGravityLightningClip } from '../modules/gravityField/GravityFieldLightning'
import * as THREE from 'three'
import {describe,it,expect} from 'vitest'
import {CINEMA2_GRAVITY_FIELD_PRESET_MANIFEST as manifest} from '../presets/Cinema2GravityFieldPreset'
import {compileCinema2NativePreset} from '../presets/Cinema2PresetCompiler'
import {validateCinema2PresetAuthoringConventions} from '../presets/Cinema2PresetAuthoring'
import {withCinema2AutoCoverage} from '../presets/Cinema2AutoCoverage'
import {CINEMA2_AUTO_COVERAGE_EXEMPT} from '../presets/Cinema2AutoCoverageExemptions'
import {CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS} from '../presets/Cinema2FirstPartyPresetCatalog'
import {GravityFieldScene} from '../modules/gravityField/GravityFieldScene'
import {GRAVITY_FIELD_PALETTE,gravityFieldFit} from '../modules/gravityField/GravityFieldDomain'
import {GRAVITY_FIELD_PATTERNS,gravityFieldPatternWeights,gravityFieldProgram,type GravityFieldPattern} from '../modules/gravityField/GravityFieldPatterns'
import type {GravityFieldPerformance} from '../modules/gravityField/GravityFieldPerformance'
import type {Cinema2ThreeLibrary} from '../modules/three/Cinema2ThreeLibrary'
import {moodTwin} from './support/MoodMigrationHarness'
import type {Cinema2ParameterId} from '../contracts/Cinema2NativePresetManifest'
const controls=new Map<string,number>()
const perf=(phase=0,response:Record<string,number>={},pattern:GravityFieldPattern='drift',safety=1,running=true)=>({phase,time:phase,epoch:0,response,safety,running,pattern,musicPresent:false,kickEvent:null,program:gravityFieldProgram(gravityFieldPatternWeights(pattern,pattern,1)),n:(k:string,d:number)=>controls.get(k)??d,color:(k:keyof typeof GRAVITY_FIELD_PALETTE)=>GRAVITY_FIELD_PALETTE[k]}) as unknown as GravityFieldPerformance
const setup=()=>{controls.clear();const root=new THREE.Group(),scene=new GravityFieldScene({THREE} as Cinema2ThreeLibrary,root),model=new THREE.Mesh(new THREE.BoxGeometry(8,2,.6),new THREE.MeshStandardMaterial());root.add(model);scene.attachModel(model);return {root,scene,model}}
const pose=(root:THREE.Object3D)=>{const arrays:number[]=[];root.traverse(o=>{if((o as THREE.InstancedMesh).isInstancedMesh)arrays.push(...(o as THREE.InstancedMesh).instanceMatrix.array)});return arrays}
describe('GRAVITY FIELD',()=>{
 it('compiles with shared authoring, catalog and mood coverage',()=>{
  for(const m of [manifest,withCinema2AutoCoverage(manifest,{exempt:CINEMA2_AUTO_COVERAGE_EXEMPT['gravity-field']})]){expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest:m}).diagnostics).toEqual([]);expect(compileCinema2NativePreset(m).diagnostics).toEqual([])}
  expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.some(p=>p.manifest.id===manifest.id)).toBe(true)
  expect(manifest.modules![0]!.parameterBindings?.userModel.$ref).toBe('gravity-field-model')
 })
 it('uses one steady camera orbit and six different programs',()=>{
  expect(manifest.cameras![0]!.motion?.drift).toBeUndefined();expect(manifest.cameras![0]!.motion?.orbit?.center).toEqual([0,0,0])
  expect(new Set(GRAVITY_FIELD_PATTERNS.map(p=>JSON.stringify(gravityFieldProgram(gravityFieldPatternWeights(p.value,p.value,1))))).size).toBe(6)
  expect(gravityFieldFit({x:8,y:2,z:.6})).toBeGreaterThan(0)
 })
 it('preserves the hero geometry/material and keeps all stones outside it at extreme settings',()=>{
  const {root,scene,model}=setup(),positions=model.geometry.attributes.position!.array.slice(),map=new THREE.Texture();model.material.map=map
  controls.set('fragment-count',120);controls.set('fragment-size',1.8);controls.set('orbit-spread',.7);controls.set('clearance',.15)
  scene.apply(perf(0,{build:1},'convergence'),'high');scene.apply(perf(1,{build:1},'convergence'),'high')
  expect(scene.inspect().minimumClearance).toBeGreaterThanOrEqual(.15-1e-6);expect(scene.inspect().fragments).toBe(120);expect(model.geometry.attributes.position!.array).toEqual(positions);expect(model.material.map).toBe(map)
  scene.apply(perf(2,{build:1},'convergence'),'low');expect(scene.inspect().fragments).toBe(36);expect(pose(root).every(Number.isFinite)).toBe(true)
  scene.dispose();expect(model.material.envMapIntensity).toBe(1)
 })
 it('contracts during builds and disperses on a drop, without breaking the model',()=>{
  const {scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(1,{build:1}),'high');const inward=scene.inspect().meanOrbitRadius
  scene.apply(perf(2,{drop:1}),'high');expect(scene.inspect().meanOrbitRadius).toBeGreaterThan(inward);scene.dispose()
 })
 it('holds exact fragment transforms under pause, zero movement and lockoff',()=>{
  for(const state of ['pause','zero','lockoff']){const {root,scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(2,{build:.7}),'high');if(state==='zero')controls.set('movement',0);const held=pose(root)
   scene.apply(perf(3,{drop:1},'drift',state==='lockoff'?0:1,state!=='pause'),'high');expect(pose(root),state).toEqual(held);scene.dispose();scene.dispose()}
 })
 it('makes hard-zero permissions visible and releases its owned meshes',()=>{
  const {root,scene,model}=setup();controls.set('intensity',0);scene.apply(perf(),'high');expect(root.getObjectByName('GravityField')!.visible).toBe(false);expect(model.visible).toBe(false);scene.dispose();expect(model.visible).toBe(true);expect(root.getObjectByName('GravityField')).toBeUndefined()
 })
 it('restores authored matrix mode and prior fog after haze is disabled',()=>{
  controls.clear();const root=new THREE.Group(),scene=new GravityFieldScene({THREE} as Cinema2ThreeLibrary,root),model=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial()),world=new THREE.Scene(),fog=new THREE.Fog(0,1,20)
  model.matrixAutoUpdate=false;root.add(model);scene.attachModel(model);world.fog=fog;controls.set('haze',0);scene.apply(perf(),'high');scene.prepareRender({} as THREE.WebGLRenderer,world);expect(world.fog).toBeNull()
  scene.dispose();expect(world.fog).toBe(fog);expect(model.matrixAutoUpdate).toBe(false)
 })
 it('uses baseline-relative shared Auto Performance without persisting it',()=>{
  const twin=moodTwin(manifest,'gravity-field-auto-performance' as Cinema2ParameterId)
  twin.play(4,{energy:.9,tension:.8,section:'build',build:.8})
  expect(twin.on.read('gravity-field-stage','gravity-pull')).toBeGreaterThanOrEqual(twin.off.read('gravity-field-stage','gravity-pull'))
  expect(twin.off.read('gravity-field-stage','gravity-pull')).toBe(twin.stripped.read('gravity-field-stage','gravity-pull'))
 })
})

describe('GRAVITY FIELD authored Blender lightning',()=>{
 const bytes=readFileSync('public/cinema2/geometry/gravity-field-lightning.bin')
 const clip=()=>parseGravityLightningClip(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 it('loads the source-derived motion with its provenance and rejects truncated data',()=>{
  const record=JSON.parse(readFileSync('assets/gravity-field/lightning.json','utf8')),data=clip()
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.runtimeSha256)
  expect(bytes.length).toBe(record.runtimeBytes);expect(data.frames).toHaveLength(48);expect(data.frames[0]).toHaveLength(14)
  expect(data.frames[0]![0]).not.toEqual(data.frames[12]![0]);expect(record.sourceNodeGroup).toBe('Lightning Arcs Generator')
  expect(()=>parseGravityLightningClip(new ArrayBuffer(12))).toThrow()
  expect(()=>parseGravityLightningClip(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength-4))).toThrow()
 })
 it('attaches pooled arcs to the field, protects the hero, freezes with motion, and releases all resources',()=>{
  controls.clear();const root=new THREE.Group(),scene=new GravityFieldScene({THREE} as Cinema2ThreeLibrary,root,clip()),model=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshStandardMaterial());root.add(model);scene.attachModel(model)
  scene.apply(perf(0),'high');scene.apply(perf(2,{high:1,kick:1}),'high')
  const lightning=scene.inspect().lightning!;expect(lightning.activeArcs).toBeGreaterThan(0);expect(lightning.segments).toBeGreaterThan(100)
  expect(lightning.minimumRadius).toBeGreaterThan(scene.inspect().heroRadius)
  const core=root.getObjectByName('GravityFieldLightningCore') as THREE.InstancedMesh
  const before=core.instanceMatrix.array.slice(),frame=lightning.frame
  scene.apply(perf(3,{},'drift',1,false),'high');expect(core.instanceMatrix.array).toEqual(before);expect(scene.inspect().lightning!.frame).toBe(frame)
  controls.set('movement',0);scene.apply(perf(4),'high');expect(core.instanceMatrix.array).toEqual(before)
  controls.set('movement',.65);scene.apply(perf(5,{},'drift',0),'high');expect(core.instanceMatrix.array).toEqual(before)
  controls.set('arc-count',14);scene.apply(perf(6),'low');expect(scene.inspect().lightning!.activeArcs).toBeLessThanOrEqual(4)
  controls.set('lightning',0);scene.apply(perf(7),'high');expect(scene.inspect().lightning).toMatchObject({visible:false,activeArcs:0,segments:0})
  let disposedGeometry=0,disposedMaterial=0;const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();root.getObjectByName('GravityFieldAuthoredLightning')!.traverse(n=>{if(n instanceof THREE.Mesh){geometries.add(n.geometry);materials.add(n.material as THREE.Material)}})
  geometries.forEach(g=>g.addEventListener('dispose',()=>disposedGeometry++));materials.forEach(m=>m.addEventListener('dispose',()=>disposedMaterial++));scene.dispose();scene.dispose()
  expect(disposedGeometry).toBe(2);expect(disposedMaterial).toBe(3);expect(root.getObjectByName('GravityFieldAuthoredLightning')).toBeUndefined()
  model.geometry.dispose();model.material.dispose()
 })
})

describe('GRAVITY FIELD discharge timing',()=>{
 const bytes=readFileSync('public/cinema2/geometry/gravity-field-lightning.bin')
 const make=()=>{
  const root=new THREE.Group(),data=parseGravityLightningClip(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),scene=new GravityFieldScene({THREE} as Cinema2ThreeLibrary,root,data)
  return {scene,root,core:root.getObjectByName('GravityFieldLightningCore') as THREE.InstancedMesh}
 }
 it('updates rapidly even with stationary or slow orbits, with branching and brief flashes',()=>{
  controls.clear();controls.set('orbit-speed',0);controls.set('movement',.01)
  const {scene,core}=make(),frames=new Set<number>(),peaks=new Set<number>(),poses=new Set<number>();let branches=0
  for(let step=0;step<=60;step++){
   scene.apply(perf(step/60,{build:.9,energy:.9},'drift'),'high')
   const state=scene.inspect().lightning!;frames.add(state.frame);peaks.add(Math.round(state.peak*100));branches=Math.max(branches,state.branches)
   poses.add(core.instanceMatrix.array[12]!);expect(Array.from(core.instanceMatrix.array).every(Number.isFinite)).toBe(true)
  }
  expect(scene.inspect().phase).toBe(0);expect(scene.inspect().lightning!.time).toBeCloseTo(1)
  expect(frames.size).toBeGreaterThan(25);expect(peaks.size).toBeGreaterThan(20);expect(poses.size).toBeGreaterThan(25);expect(branches).toBeGreaterThan(0)
  scene.dispose()
 })
 it('uses elapsed time consistently across display rates and honors speed zero and discontinuities',()=>{
  controls.clear();controls.set('orbit-speed',0)
  const final=[]
  for(const hz of [30,60,120]){
   const {scene,core}=make();for(let step=0;step<=hz;step++)scene.apply(perf(step/hz),'high')
   final.push(scene.inspect().lightning!);const held=core.instanceMatrix.array.slice()
   controls.set('arc-speed',0);scene.apply(perf(1.05),'high');expect(core.instanceMatrix.array).toEqual(held)
   controls.set('arc-speed',1);scene.apply({...perf(0),epoch:1} as GravityFieldPerformance,'high');expect(scene.inspect().lightning!.time).toBe(0);scene.dispose()
  }
  expect(final.map(s=>s.frame)).toEqual([42,42,42]);final.forEach(s=>expect(s.time).toBeCloseTo(1))
 })
})

describe('GRAVITY FIELD musical lightning',()=>{
 const centers=Array.from({length:24},(_,i)=>new THREE.Vector3(Math.cos(i*Math.PI/12)*(3+i%3*.5),Math.sin(i*1.7)*1.5,Math.sin(i*Math.PI/12)*(3+i%3*.5)))
 const musical=(beat:number,kick:string|null,build=0,energy=.15)=>({...perf(beat,{build,energy}),musicPresent:true,musicActive:true,kickEvent:kick}) as GravityFieldPerformance
 it('moves one connection forward once per fresh kick and remains quiet between kicks',()=>{
  controls.clear();const sequence=new GravityFieldLightningSequence()
  sequence.update(musical(0,null),0,centers,24,10,true);expect(sequence.strikes.some(s=>s.active)).toBe(false)
  sequence.update(musical(.1,'kick-1'),.05,centers,24,10,true)
  const first=sequence.strikes.filter(s=>s.active);expect(first).toHaveLength(1);const destination=first[0]!.to,born=first[0]!.born
  sequence.update(musical(.2,'kick-1'),.1,centers,24,10,true);expect(sequence.strikes.find(s=>s.active)!.born).toBe(born)
  sequence.update(musical(.8,null),.4,centers,24,10,true);expect(sequence.strikes.some(s=>s.active)).toBe(false)
  sequence.update(musical(1,'kick-2'),.5,centers,24,10,true)
  const second=sequence.strikes.filter(s=>s.active);expect(second).toHaveLength(1);expect(second[0]!.from).toBe(destination);expect(sequence.lastTrigger).toBe('kick')
 })
 it('increases cadence and simultaneous connections as the build rises',()=>{
  const measure=(build:number)=>{const sequence=new GravityFieldLightningSequence();let triggers=0,lastSerial=-1,maximum=0
   for(let i=0;i<=120;i++){const beat=i/30;sequence.update(musical(beat,i%30===0?`kick-${i}`:null,build),i/60,centers,24,10,true);const serial=Math.max(...sequence.strikes.map(s=>s.serial));if(serial!==lastSerial){triggers++;lastSerial=serial}maximum=Math.max(maximum,sequence.strikes.filter(s=>s.active).length)}
   return {triggers,maximum}
  }
  const quiet=measure(0),building=measure(.5),peak=measure(1)
  expect(quiet.maximum).toBe(1);expect(building.maximum).toBeGreaterThan(quiet.maximum);expect(peak.maximum).toBeGreaterThanOrEqual(building.maximum)
  expect(building.triggers).toBeGreaterThan(quiet.triggers);expect(peak.triggers).toBeGreaterThan(building.triggers)
 })
 it('routes each selected program through a repeatable, distinct field sequence',()=>{
  const signatures=GRAVITY_FIELD_PATTERNS.map(({value})=>{const heads=[value==='release'?0:2,14],route=[]
   for(let i=0;i<8;i++){const chain=value==='counter-orbit'?i%2:0,from=heads[chain]!,to=gravityLightningTarget(value,from,centers,24,i,chain);expect(to).toBeGreaterThanOrEqual(0);expect(to).not.toBe(from);route.push(to);heads[chain]=to}return route.join(',')
  })
  expect(new Set(signatures).size).toBe(6)
 })
})
