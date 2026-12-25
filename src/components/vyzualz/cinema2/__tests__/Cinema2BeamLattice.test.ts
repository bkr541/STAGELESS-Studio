import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {expect,it} from 'vitest'
import * as THREE from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {Cinema2BeamLatticeController} from '../modules/Cinema2BeamLatticeNativeModule'
import {cinema2NativePresetRegistry} from '../presets/Cinema2PresetRegistry'
import {CINEMA2_CRATE_PRESET_MANIFESTS} from '../presets/Cinema2CratePresets'
import {BEAM_LATTICE_PATTERN_IDS} from '../modules/beamLattice/BeamLatticePatterns'
import type {Cinema2ThreeLibrary} from '../modules/three/Cinema2ThreeLibrary'
import type {Cinema2ModuleUpdateContext,Cinema2ModuleFrameReadContext} from '../modules/Cinema2ModuleContracts'
import {CINEMA2_AFTERHOURS_TRIGGER_OPTIONS} from '../presets/Cinema2AfterhoursPreset'
import {moodMusic} from './support/MoodMigrationHarness'
const manifest=CINEMA2_CRATE_PRESET_MANIFESTS.find(m=>m.id==='drmvyz.cinema2.crate-beam-lattice')!
async function setup(){
 const b=readFileSync('public/cinema2/models/crate/lasers_-_vj.glb'),gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''),original:THREE.Mesh[]=[];gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh)original.push(o)})
 const values:Record<string,unknown>={...manifest.modules![0].parameters},controller=new Cinema2BeamLatticeController({THREE} as Cinema2ThreeLibrary);controller.attach(gltf.scene)
 let time=0,revision=0
 const step=(provided?:Cinema2ModuleFrameReadContext)=>{time+=1/30;const frame=provided??{frameId:Math.round(time*30),timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/30,contextGeneration:1,audio:null,director:null,mood:null,transport:{sourcePresent:false,playing:false,paused:false,animationActive:true,timeSec:time,trackId:null,bpm:120}};controller.update({frame,parameters:{get:(name:string)=>values[name],getEditRevision:()=>revision},targets:{}} as unknown as Cinema2ModuleUpdateContext);controller.beforeDraw();gltf.scene.updateMatrixWorld(true)}
 return {controller,values,step,root:gltf.scene,original,buffer,edit:()=>{revision++}}
}
/** One per-beam attribute of the visible beams, copied. */
function buffer(root:THREE.Object3D,name:'iStart'|'iEnd'|'iColor'|'iWidth'|'iStyle'){
 const geometry=(root.getObjectByName('beam-lattice-beams') as THREE.Mesh).geometry as THREE.InstancedBufferGeometry,attribute=geometry.getAttribute(name)
 return Array.from(attribute.array.slice(0,geometry.instanceCount*attribute.itemSize))
}
it('keeps its identity, canonical controls and untouched source asset',()=>{
 expect(cinema2NativePresetRegistry.compile(manifest.id).ok).toBe(true);expect(manifest.parameters!.find(p=>p.label==='Trigger')!.options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
 expect(manifest.parameters!.filter(p=>p.designParentGroup==='palette')).toHaveLength(5)
 expect(createHash('sha256').update(readFileSync('public/cinema2/models/crate/lasers_-_vj.glb')).digest('hex')).toBe('b2dd79d39bc3caee20898bf0f863a2327b9fca8bef7b4558f8091c0fe1979e87')
})
it('replaces the four flat fans in its own instance with a rig of unlike beams, and releases only that rig',async()=>{
 const s=await setup();s.step()
 let disposed=0;s.original.forEach(m=>m.geometry.addEventListener('dispose',()=>disposed++))
 expect(s.original.every(mesh=>mesh.parent===null)).toBe(true)
 const styles=new Set(buffer(s.root,'iStyle').filter((_,i)=>i%2===0)),widths=buffer(s.root,'iWidth').filter((_,i)=>i%2===0)
 expect(styles.size).toBeGreaterThanOrEqual(4);expect(Math.max(...widths)/Math.min(...widths)).toBeGreaterThan(5)
 // Beams reach well apart in all three directions, near and far.
 const ends=buffer(s.root,'iEnd');for(const axis of [0,1,2]){const values=ends.filter((_,i)=>i%3===axis);expect(Math.max(...values)-Math.min(...values)).toBeGreaterThan(18)}
 expect(ends.every(Number.isFinite)).toBe(true)
 s.controller.dispose();s.controller.dispose();expect(s.root.getObjectByName('beam-lattice-rig')).toBeUndefined();expect(disposed).toBe(0)
})
it('draws a different composition for every pattern and keeps changing its move within one',async()=>{
 const s=await setup(),counts=new Set<string>()
 for(const pattern of BEAM_LATTICE_PATTERN_IDS){s.values.pattern=pattern;s.edit();s.step();counts.add(JSON.stringify([buffer(s.root,'iStart'),buffer(s.root,'iStyle')]))}
 expect(counts.size).toBe(7)
 s.values.pattern='reference-fan';s.edit();s.step();const seen=new Set<number>()
 for(let i=0;i<1000;i++){s.step();seen.add(s.controller.inspect().moves.indexOf(Math.max(...s.controller.inspect().moves)))}
 expect(seen.size).toBe(4);s.controller.dispose()
})
it('sends beams overhead and past both sides of the camera wherever it stands',async()=>{
 const s=await setup();s.step()
 const camera=new THREE.PerspectiveCamera(62,16/9)
 for(const [position,target] of [[[0,-3,19],[0,1,-10]],[[29,0,-7],[-6,1,-12]],[[4,4,-7],[-5,0,-22]],[[3,31,0],[0,-5,-13]]] as const){
  camera.position.fromArray(position);camera.lookAt(new THREE.Vector3().fromArray(target));camera.updateMatrixWorld()
  s.controller.beforeDraw('high',{position:[...position] as [number,number,number],target:[...target] as [number,number,number]})
  const from=buffer(s.root,'iStart'),to=buffer(s.root,'iEnd'),passing={over:0,left:0,right:0},view=camera.matrixWorld.clone().invert()
  for(let i=0;i<from.length;i+=3){
   const a=new THREE.Vector3().fromArray(from,i).applyMatrix4(view),b=new THREE.Vector3().fromArray(to,i).applyMatrix4(view)
   // In view space the camera looks down -z: find where the beam goes past it.
   if(a.z>=0||b.z<=0)continue
   const at=a.lerp(b,-a.z/(b.z-a.z));if(Math.hypot(at.x,at.y)>14)continue
   if(at.y>1)passing.over++;if(at.x<-2)passing.left++;if(at.x>2)passing.right++
  }
  for(const count of Object.values(passing))expect(count,position.join()).toBeGreaterThan(5)
 }
 s.controller.dispose()
})
it('honors lighting zeros, group colours and Beam Thickness',async()=>{
 const s=await setup();s.step();const widths=buffer(s.root,'iWidth');s.values.referenceBeamThickness=4;s.step()
 expect(buffer(s.root,'iWidth')[0]).toBeCloseTo(widths[0]!*2,4)
 for(const role of ['upper','right','left'])s.values[role+'Lighting']=0;s.values.lowerColor=[1,0,0,1];s.step()
 const color=buffer(s.root,'iColor');expect(color.some(v=>v>0)).toBe(true);expect(color.filter((_,i)=>i%3!==0).every(v=>v===0)).toBe(true)
 s.values.lowerLighting=0;s.step();expect(buffer(s.root,'iColor').every(v=>v===0)).toBe(true);s.controller.dispose()
})
it('uses shared BPM Sync, pauses exactly, and holds speed zero',async()=>{
 const a=await setup(),b=await setup(),music=moodMusic();b.values.bpmSync=false
 for(let i=0;i<60;i++){const f=music.next();const fast={...f,audio:null,transport:{...f.transport!,bpm:180}};a.step(fast);b.step(fast)}expect(a.controller.inspect().phase-b.controller.inspect().phase).toBeGreaterThan(.8)
 const f=music.next();a.step({...f,transport:{...f.transport!,paused:true,animationActive:false}});const held=a.controller.inspect().phase;for(let i=0;i<10;i++){const next=music.next();a.step({...next,transport:{...next.transport!,paused:true,animationActive:false}})}expect(a.controller.inspect().phase).toBe(held)
 a.values.motionRate=0;a.step(music.next());expect(a.controller.inspect().phase).toBe(held);a.controller.dispose();b.controller.dispose()
})
it('runs bounded Auto substitutions, restores manual/zero-strength authority and resets on track change',async()=>{
 const s=await setup(),music=moodMusic();s.values.autoPerformance=true;s.values.reactivity=1
 const step=(options={})=>s.step(music.next(options));for(let i=0;i<30;i++)step({energy:.7,section:'verse'})
 step({energy:.8,section:'drop',event:'drop',eventId:1});expect(s.controller.inspect()).toMatchObject({pattern:'radial-release',overrideReason:'drop'})
 s.values.autoPerformance=false;step({energy:.8});expect(s.controller.inspect()).toMatchObject({pattern:'reference-fan',overrideReason:null,patternWeights:[1,0,0,0,0,0,0]})
 s.values.autoPerformance=true;step({energy:.8,event:'drop',eventId:2});s.values.pattern='iris-gate';s.edit();step({energy:.8});expect(s.controller.inspect()).toMatchObject({pattern:'iris-gate',overrideReason:null})
 step({energy:.8,event:'drop',eventId:3});for(let i=0;i<135;i++)step({energy:.8});expect(s.controller.inspect().overrideReason).not.toBe('drop')
 s.values.reactivity=0;step({energy:1,event:'drop',eventId:4});expect(s.controller.inspect().overrideReason).toBeNull();step({trackId:'new-track'});expect(s.controller.inspect().overrideReason).toBeNull();s.controller.dispose()
})
it('advances only on fresh events for all eleven canonical Triggers and accepts immediate edits with cycling enabled',async()=>{
 const s=await setup()
 for(const option of CINEMA2_AFTERHOURS_TRIGGER_OPTIONS){
  const music=moodMusic();s.values.pattern='reference-fan';s.values.patternChange=true;s.values.trigger=option.value;s.edit()
  const frame=(id:string)=>{const f=music.next({energy:.6,trackId:`trigger-${option.value}`}),a=f.audio!,event={id,timeSec:a.upstream.timeSec};return {...f,audio:{...a,rhythm:{...a.rhythm,beat:event,kick:event,snare:event,downbeat:event,beatIndex:{available:true,value:32},barIndex:{available:true,value:8},fixedClocks:{...a.rhythm.fixedClocks,4:{...a.rhythm.fixedClocks[4],boundary:event},16:{...a.rhythm.fixedClocks[16],boundary:event}}},structure:{...a.structure,analyzedPhrases:{available:true,value:[event]},semanticMoments:{available:true,value:[{...event,type:'drop_impact'}]}}}} as unknown as Cinema2ModuleFrameReadContext}
  s.step(frame('first'));const second=frame('second');s.step(second);expect(s.controller.inspect().pattern,option.value).toBe('counter-sweep');s.step(second);expect(s.controller.inspect().pattern).toBe('counter-sweep');s.values.pattern='iris-gate';s.edit();s.step(second);expect(s.controller.inspect().pattern).toBe('iris-gate');expect(s.values.patternChange).toBe(true)
 }
 s.controller.dispose()
})

it('allows explicit idle movement without a loaded source and freezes an inactive loaded source',async()=>{
 const s=await setup(),music=moodMusic();const first=music.silent();s.step({...first,transport:{...first.transport!,animationActive:false}});const before=s.controller.inspect().phase
 for(let i=0;i<15;i++){const f=music.silent();s.step({...f,transport:{...f.transport!,animationActive:false}})}expect(s.controller.inspect().phase).toBeGreaterThan(before+.4)
 const loaded=music.next();s.step({...loaded,transport:{...loaded.transport!,playing:false,analysisActive:false,animationActive:false}});const held=s.controller.inspect().phase
 for(let i=0;i<5;i++){const f=music.next();s.step({...f,transport:{...f.transport!,playing:false,analysisActive:false,animationActive:false}})}expect(s.controller.inspect().phase).toBe(held);s.controller.dispose()
})

it('advances triggers using shared tempo when live audio has no explicit beat events and transport time is coarse',async()=>{
 const s=await setup(),music=moodMusic();s.values.patternChange=true;s.values.trigger='beat'
 for(let i=0;i<40;i++){const f=music.next({energy:.6}),a=f.audio!;s.step({...f,transport:{...f.transport!,timeSec:Math.floor(f.transport!.timeSec)},audio:{...a,rhythm:{...a.rhythm,beat:null,downbeat:null,beatPhase:{available:false,value:null},beatIndex:{available:false,value:null},barIndex:{available:false,value:null},beatInBar:{available:false,value:null}}}} as unknown as Cinema2ModuleFrameReadContext)}
 expect(s.controller.inspect().pattern).not.toBe('reference-fan');s.controller.dispose()
})

it('holds every beam exactly while the music is paused',async()=>{
 const s=await setup(),music=moodMusic();s.values.pattern='pressure-cage'
 for(let i=0;i<50;i++)s.step(music.next())
 const frame=music.next(),held={...frame,transport:{...frame.transport!,paused:true,animationActive:false}};s.step(held)
 const pose=[buffer(s.root,'iStart'),buffer(s.root,'iEnd')]
 for(let i=0;i<20;i++){s.step(held);expect([buffer(s.root,'iStart'),buffer(s.root,'iEnd')]).toEqual(pose)}
 s.controller.dispose()
})
