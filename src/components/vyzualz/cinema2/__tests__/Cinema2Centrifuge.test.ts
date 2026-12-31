import {moodStage,moodMusic} from './support/MoodMigrationHarness'
import {describe,it,expect,afterEach} from 'vitest'
import {CINEMA2_CENTRIFUGE_PRESET_MANIFEST as manifest} from '../presets/Cinema2CentrifugePreset'
import {cinema2NativePresetRegistry} from '../presets/Cinema2PresetRegistry'
import {cinema2NativeModuleRegistry} from '../modules/Cinema2ModuleRegistry'
import {validateCinema2PresetAuthoringConventions} from '../presets/Cinema2PresetAuthoring'
import {CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS} from '../presets/Cinema2FirstPartyPresetCatalog'
import {CENTRIFUGE_PATTERNS,CF_MAX_SPEED,CF_MAX_ACCEL,CF_MAX_TILTS,CF_NEUTRAL_TILTS,CentrifugePerformance,integrateCentrifugeRotor,shortestAngle} from '../modules/centrifuge/CentrifugePerformance'
import {evaluateCentrifugeLight} from '../modules/centrifuge/CentrifugeLighting'
import {Cinema2ParameterState} from '../parameters/Cinema2ParameterState'
import {createCinema2DesignParentGroupModel} from '../parameters/Cinema2InspectorModel'
import {setAutoPerformanceUserDefault} from '../../../../lib/autoPerformanceDefault'
import {presetAvailabilityFor} from '../../../../features/presetCatalog/presetAvailability'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../features/presetCatalog/presetScope'
import type {Cinema2ModuleUpdateContext} from '../modules/Cinema2ModuleContracts'
import type {Cinema2DispatchedTargetAction} from '../parameters/Cinema2TargetRuntime'
const parameter=(key:string)=>manifest.parameters!.find(p=>p.id===`centrifuge-${key}`)!
afterEach(()=>setAutoPerformanceUserDefault(null))
function rig(){
 const p=new CentrifugePerformance(()=>.5),values:Record<string,unknown>={pattern:'counter-rotation',auto:false,master:1,rotationSpeed:.45,axisMovement:.55,bpmSync:true},dt=1/60
 let time=0,paused=false,generation=1,bpm=120
 const tick=(steps=1)=>{for(let i=0;i<steps;i++){if(!paused)time+=dt;p.update({parameters:{get:(key:string)=>values[key]},frame:{contextGeneration:generation,elapsedTimeSec:time,deltaTimeSec:dt,audio:null,director:null,mood:null,transport:{trackId:'test',sourcePresent:true,playing:!paused,paused,animationActive:!paused,timeSec:time,bpm}}} as unknown as Cinema2ModuleUpdateContext)}return p}
 const cue=(kind:string,id=kind)=>p.handleAction('musicalCue',{eventId:id,payload:{kind}} as unknown as Cinema2DispatchedTargetAction)
 return{p,values,tick,cue,pause:(v:boolean)=>{paused=v},seek:()=>{time=0;generation++},tempo:(v:number)=>{bpm=v}}
}
describe('CENTRIFUGE',()=>{
 it('compiles publicly with the standard graph, controls and independent topology',()=>{
  const compiled=cinema2NativePresetRegistry.compile(manifest.id);expect(compiled.diagnostics).toEqual([]);expect(compiled.ok).toBe(true)
  expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest}).diagnostics).toEqual([])
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'cinema2',manifest.id)).toBe('system')
  expect(presetAvailabilityFor(new Map(),'cinema2',manifest.id,false).usable).toBe(true)
  expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(d=>d.manifest.id===manifest.id)?.role).toBe('reference')
  expect(!!cinema2NativeModuleRegistry.get(manifest.modules![0]!.typeId,1)).toBe(true)
  expect(parameter('pattern').options).toEqual(CENTRIFUGE_PATTERNS);expect(parameter('trigger').options).toHaveLength(11)
  expect(parameter('rotation-speed')).toMatchObject({defaultValue:.45,min:0,max:1,designParentGroup:'effects'})
  expect(parameter('axis-movement')).toMatchObject({defaultValue:.55,min:0,max:1})
  expect(JSON.stringify(manifest.modules)).not.toMatch(/wordmark|conduit|segmentPattern|conduitSemantics/)
  expect(manifest.mediaSlots??[]).toEqual([])
 })
 it('preserves standard Inspector authority and authored restoration',()=>{
  const result=cinema2NativePresetRegistry.compile(manifest.id);if(!result.ok)throw Error('compile')
  for(const auto of [false,true]){setAutoPerformanceUserDefault(auto);const state=new Cinema2ParameterState(result.plan.parameters)
   const groups=createCinema2DesignParentGroupModel(result.plan,state.getSnapshot());expect(groups.map(g=>g.id)).toEqual(['master-controls','design','effects','palette'])
   const controls=groups.flatMap(g=>[...g.controls,...g.groups.flatMap(x=>x.controls)])
   expect(controls.some(c=>c.definition.id===parameter('trigger').id)).toBe(false)
   for(const c of controls){const editable=c.definition.designParentGroup==='palette'||['centrifuge-auto-performance','centrifuge-bpm-sync','centrifuge-zoom-on-kick'].includes(c.definition.id);expect(c.enabled,c.definition.label).toBe(!auto||editable)}
   expect(state.setPersistentValue(parameter('pattern-change').id,true).ok).toBe(true)
   expect(state.setPersistentValue(parameter('pattern').id,'torque').ok).toBe(true);expect(state.getValue(parameter('pattern-change').id)).toBe(true)
   const restored=new Cinema2ParameterState(result.plan.parameters);expect(restored.restore(state.serialize()).ok).toBe(true);expect(restored.getValue(parameter('pattern').id)).toBe('torque')
  }
 })
 it('boosts rather than suppresses active automatic speed and preserves hard zero controls',()=>{
  setAutoPerformanceUserDefault(null);const stage=moodStage(manifest),music=moodMusic();stage.state.setPersistentValue(parameter('auto-performance').id,true)
  for(let i=0;i<180;i++)stage.choreography.update(music.next({energy:.9,bass:.8,build:.8,section:'build'}))
  expect(stage.read('centrifuge-scene','rotationSpeed')).toBeGreaterThan(.45)
  for(const key of ['rotation-speed','axis-movement','drop-intensity','flicker'])stage.state.setPersistentValue(parameter(key).id,0)
  for(let i=0;i<10;i++)stage.choreography.update(music.next({energy:.9,bass:.8,build:.8,section:'build'}))
  for(const key of ['rotationSpeed','axisMovement','dropIntensity','flicker'])expect(stage.read('centrifuge-scene',key)).toBe(0)
 })
 it('aligns phases through bounded travel rather than snapping',()=>{const r=rig();r.values.pattern='synchronize';r.tick(720);expect(r.p.angles.every(a=>Math.abs(shortestAngle(a))<.2)).toBe(true)})
 it('integrates bounded speed/acceleration independently of frame partition and reverses smoothly',()=>{
  const run=(fps:number)=>{let a=.4,v=0;for(let i=0;i<fps*10;i++){const target=i<fps*5?.6:-.6,next=integrateCentrifugeRotor(a,v,target,2/fps);expect(Math.abs(next.velocity-v)).toBeLessThanOrEqual(CF_MAX_ACCEL*2/fps+1e-10);expect(Math.abs(next.velocity)).toBeLessThanOrEqual(CF_MAX_SPEED);a=next.angle;v=next.velocity}return{a,v}}
  const reference=run(120);for(const fps of [30,60]){const actual=run(fps);expect(Math.abs(shortestAngle(actual.a-reference.a))).toBeLessThan(1e-8);expect(actual.v).toBeCloseTo(reference.v,10)}
 })
 it('holds spin independently of lighting, honors master zero, pause and deterministic reset',()=>{
  const r=rig();r.tick(180);expect(r.p.angles).not.toEqual([.4,1.35,2.1]);r.pause(true);const held=JSON.stringify(r.p.inspect());r.tick(120);expect(r.p.angles).toEqual(JSON.parse(held).angles)
  r.values.pattern='torque';r.tick();expect(r.p.weights[2]).toBe(1);expect(r.p.angles).toEqual(JSON.parse(held).angles)
  r.pause(false);r.values.rotationSpeed=0;const a=[...r.p.angles];r.cue('kick');r.tick(5);expect(r.p.impulses[0]).toBeGreaterThan(0);r.tick(25);expect(r.p.angles).toEqual(a)
  r.values.master=0;const pose=[...r.p.tilts];r.tick(60);expect(r.p.tilts).toEqual(pose)
  r.values.master=1;r.values.axisMovement=0;r.tick(480);expect(r.p.tilts.every((v,i)=>Math.abs(v-CF_NEUTRAL_TILTS[i]!)<.001)).toBe(true)
  r.seek();r.tick();expect(r.p.dropAges[0]).toBe(-1);r.p.angles.forEach((a,i)=>expect(a).toBeCloseTo([.4,1.35,2.1][i]!,12))
 })
 it('uses the shared reference-tempo policy without creating events',()=>{const on=rig(),off=rig();on.tempo(72);off.tempo(72);off.values.bpmSync=false;on.tick(120);off.tick(120);expect(off.p.beat).toBeGreaterThan(on.p.beat*1.4);expect(on.p.acceptedCues).toBe(0);expect(off.p.acceptedCues).toBe(0)})
 it('deduplicates delivered cues and propagates drops without kick restarts or stale queues',()=>{
  const r=rig();r.tick();r.cue('drop','d1');r.tick();expect(r.p.dropCount).toBe(1)
  const age=r.p.dropAges[0]!;r.cue('drop','d1');r.cue('kick','k1');r.tick(30);expect(r.p.dropCount).toBe(1);expect(r.p.dropAges[0]).toBeGreaterThan(age)
  for(let i=0;i<200;i++)r.cue('transient',String(i));expect(r.p.inspect().pendingCues).toBeLessThanOrEqual(24);expect(r.p.inspect().seenCues).toBeLessThanOrEqual(128)
  r.tick(300);expect(r.p.dropAges.every(v=>v===-1)).toBe(true)
 })
 it('keeps an illuminated fixture baseline in silence without defeating master zero',()=>{
  const p=rig().p;p.weights.fill(0);p.impulses.fill(0);p.dropAges.fill(-1);p.build=0;p.silence=1
  p.master=0;expect(evaluateCentrifugeLight(p,3,.2,.2)).toBeCloseTo(.11)
  p.master=1;expect(evaluateCentrifugeLight(p,3,.2,.2)).toBeCloseTo(.23)
 })
 it('has six different spatial programs, density/width response, ordered discharge and a true zero drop',()=>{
  const p=rig().p;p.beat=5.3;p.energy=.7
  const sample=()=>Array.from({length:7*24},(_,i)=>evaluateCentrifugeLight(p,Math.floor(i/24),(i%24)/24,(i%24)/24))
  const signatures=CENTRIFUGE_PATTERNS.map((_,i)=>{p.weights.fill(0);p.weights[i]=1;return sample()})
  for(let i=0;i<6;i++)for(let j=0;j<i;j++)expect(signatures[i]!.some((v,k)=>Math.abs(v-signatures[j]![k]!)>.05)).toBe(true)
  p.weights.fill(0);p.master=1;p.dropAges[0]=0;p.dropIntensity=1;expect(evaluateCentrifugeLight(p,0,.2,.2)).toBeGreaterThan(evaluateCentrifugeLight(p,3,.2,.2))
  p.dropAges[0]=1.2;expect(evaluateCentrifugeLight(p,3,.2,.2)).toBeGreaterThan(evaluateCentrifugeLight(p,0,.2,.2))
  p.dropIntensity=0;const off=sample();p.dropAges[0]=-1;expect(sample()).toEqual(off)
  const r=rig();r.values.axisMovement=1;r.tick(1200);r.p.tilts.forEach((v,i)=>expect(Math.abs(v)).toBeLessThanOrEqual(CF_MAX_TILTS[i]!))
 })
})
