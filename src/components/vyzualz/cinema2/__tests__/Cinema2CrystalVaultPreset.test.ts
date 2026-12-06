import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { CINEMA2_CRYSTAL_VAULT_PRESET_MANIFEST as manifest } from '../presets/Cinema2CrystalVaultPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CRYSTAL_VAULT_PATTERNS, CRYSTAL_VAULT_PALETTE, crystalVaultPatternWeights, crystalVaultProgram } from '../modules/crystalVault/CrystalVaultDomain'
import { CrystalVaultPerformance } from '../modules/crystalVault/CrystalVaultPerformance'
import { CrystalVaultScene } from '../modules/crystalVault/CrystalVaultScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { moodTwin } from './support/MoodMigrationHarness'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../presets/Cinema2AutoCoverageExemptions'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'

const library={THREE} as unknown as Cinema2ThreeLibrary
const defaults=Object.fromEntries(manifest.parameters!.map(p=>[String(p.id).replace('crystal-vault-',''),p.defaultValue]))
function fixture(){
 const values:Record<string,unknown>={...defaults},performance=new CrystalVaultPerformance(),root=new THREE.Group(),scene=new CrystalVaultScene(library,root)
 let time=0,revision=0
 const step=(patch:Record<string,unknown>={},paused=false)=>{
  Object.assign(values,patch); time+=1/30
  performance.update({frame:{timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/30,contextGeneration:1,transport:{sourcePresent:true,playing:!paused,animationActive:!paused,paused,timeSec:time,bpm:120,trackId:'vault'}},parameters:{get:(k:string)=>values[k],getEditRevision:()=>revision}} as unknown as Cinema2ModuleUpdateContext)
  scene.apply(performance,'high')
 }
 return{root,scene,performance,values,step,edit(){revision++}}
}
describe('CRYSTAL VAULT native adaptation',()=>{
 it('compiles and exposes shared controls in their canonical groups',()=>{
  expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest}).diagnostics).toEqual([])
  expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
  const p=(name:string)=>manifest.parameters!.find(p=>p.id===`crystal-vault-${name}`)!
  expect(p('bpm-sync').designParentGroup).toBe('master-controls')
  expect(p('pattern').options).toEqual(CRYSTAL_VAULT_PATTERNS)
  expect(p('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
  expect(p('trigger').visibleWhen).toEqual([{kind:'parameter-equals',parameterId:'crystal-vault-pattern-change',value:true}])
  expect(manifest.parameters!.filter(p=>p.type==='color'&&p.designParentGroup==='palette')).toHaveLength(4)
 })
 it('has six distinct programs and keeps explicit selection without rewriting saved controls',()=>{
  const f=fixture(),programs=new Set<string>()
  for(const p of CRYSTAL_VAULT_PATTERNS){f.edit();f.step({pattern:p.value,'pattern-change':true});expect(f.performance.basePattern).toBe(p.value);expect(f.values['pattern-change']).toBe(true);programs.add(JSON.stringify(crystalVaultProgram(crystalVaultPatternWeights(p.value,p.value,1))))}
  expect(programs.size).toBe(6);f.scene.dispose()
 })
 it('builds original mineral/architecture with bounded buffers and a clear suspended opening',()=>{
  const f=fixture();f.step()
  expect(f.root.getObjectByName('ContainmentArch')).toBeDefined();expect(f.root.getObjectByName('InnerPillar-1')).toBeDefined()
  expect(f.root.getObjectByName('EmeraldTips')).toBeDefined();expect(f.scene.inspect().triangles).toBeLessThan(35000)
  expect(f.scene.estimateGpuBytes()).toBeLessThan(2*1024*1024)
  f.step({'crystal-scale':1.2,levitation:.25,movement:1});expect(f.scene.inspect().corePosition[1]).toBeGreaterThan(1.4);expect(f.scene.inspect().corePosition[1]).toBeLessThan(2.1)
  f.scene.dispose()
 })
 it('freezes animation through pause, speed zero, Movement zero and Lock Off without reallocating geometry',()=>{
  const f=fixture();for(let i=0;i<30;i++)f.step()
  const mesh=f.root.getObjectByName('MineralColumns') as THREE.InstancedMesh,buffer=mesh.instanceMatrix.array
  const phase=f.scene.inspect().phase;f.step({},true);f.step({},true);expect(f.scene.inspect().phase).toBe(phase)
  for(const patch of [{speed:0},{movement:0},{'motion-safety':'lockoff'}]){Object.assign(f.values,{speed:.65,movement:.45,'motion-safety':'full'},patch);f.step();const held=f.scene.inspect().phase;for(let i=0;i<5;i++)f.step();expect(f.scene.inspect().phase).toBe(held)}
  expect(mesh.instanceMatrix.array).toBe(buffer);f.scene.apply(f.performance,'low');expect(mesh.count).toBe(32);f.scene.apply(f.performance,'high');expect(mesh.count).toBe(48);f.scene.dispose()
 })
 it('restores fog and releases derived geometry/materials once on disposal',()=>{
  const f=fixture(),world=new THREE.Scene(),fog=new THREE.Fog(0,1,10);world.fog=fog
  const mesh=f.root.getObjectByName('FracturedMineral') as THREE.Mesh,dispose=vi.spyOn(mesh.geometry,'dispose')
  f.scene.prepareRender({} as THREE.WebGLRenderer,world);expect(world.fog).not.toBe(fog)
  f.scene.dispose();f.scene.dispose();expect(world.fog).toBe(fog);expect(dispose).toHaveBeenCalledTimes(1);expect(f.root.children).toHaveLength(0)
 })
 it('uses four independent palette roles',()=>{expect(Object.keys(CRYSTAL_VAULT_PALETTE)).toEqual(['background','primary','secondary','accent'])})
 it('uses standard mood policy tags, rejects broken Trigger ladders, and compiles the production coverage wrapper',()=>{
  expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest,{exempt:CINEMA2_AUTO_COVERAGE_EXEMPT['crystal-vault']})).diagnostics).toEqual([])
  const broken={...manifest,parameters:manifest.parameters!.map(p=>p.id==='crystal-vault-trigger'?{...p,options:p.options!.filter(o=>o.value!=='bar8')}:p)}
  expect(compileCinema2NativePreset(broken).diagnostics.some(d=>d.code.startsWith('CINEMA2_PRESET_MOOD_POLICY_'))).toBe(true)
 })
 it('keeps authored values while mood drives span Design and Effects and silence quiets Master',()=>{
  const twin=moodTwin(manifest,'crystal-vault-auto-performance' as Cinema2ParameterId)
  twin.play(4,{energy:.95,tension:.8,section:'build',build:.8})
  expect(twin.on.read('crystal-vault-stage','speed')).toBeGreaterThan(twin.off.read('crystal-vault-stage','speed'))
  expect(twin.on.read('crystal-vault-stage','core-glow')).toBeGreaterThan(twin.off.read('crystal-vault-stage','core-glow'))
  expect(twin.off.read('crystal-vault-stage','speed')).toBe(twin.stripped.read('crystal-vault-stage','speed'))
  expect(twin.on.state.getValue('crystal-vault-speed' as Cinema2ParameterId)).toBe(.65)
  twin.silent(6);expect(twin.on.read('crystal-vault-stage','intensity')).toBeLessThan(.12)
 })
 it('zero reactivity silences mood contributions and hard zero motion/glow remains zero',()=>{
  const twin=moodTwin(manifest,'crystal-vault-auto-performance' as Cinema2ParameterId,'crystal-vault-reactivity' as Cinema2ParameterId,0)
  twin.play(3,{energy:1,build:1,tension:1})
  for(const key of ['speed','movement','core-glow','vault-glow'])expect(twin.on.read('crystal-vault-stage',key)).toBe(twin.off.read('crystal-vault-stage',key))
  twin.on.state.setPersistentValue('crystal-vault-reactivity' as Cinema2ParameterId,1)
  for(const key of ['movement','speed','core-glow','vault-glow'])twin.on.state.setPersistentValue(`crystal-vault-${key}` as Cinema2ParameterId,0)
  twin.play(3,{energy:1,build:1,tension:1})
  for(const key of ['movement','speed','core-glow','vault-glow'])expect(twin.on.read('crystal-vault-stage',key)).toBe(0)
 })
 it('holds all shared audio responses under pause, clears them with zero reactivity and resets on a new track',()=>{
  const p=new CrystalVaultPerformance(),values:Record<string,unknown>={...defaults,energy:1,drop:1},update=(time:number,paused=false,track='a')=>p.update({frame:{timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/30,contextGeneration:1,transport:{sourcePresent:true,playing:!paused,paused,animationActive:!paused,timeSec:time,bpm:120,trackId:track}},parameters:{get:(k:string)=>values[k]}} as unknown as Cinema2ModuleUpdateContext)
  update(1);update(1.03);const before=p.phase;values.energy=0;update(1.06,true);expect(p.phase).toBe(before);expect(p.response.energy).toBe(1)
  values.reactivity=0;update(1.09,true);expect(p.response.energy).toBe(0)
  const epoch=p.epoch;update(0,false,'b');expect(p.epoch).toBe(epoch+1);expect(p.phase).toBe(0)
 })
 it('round-trips authored pattern, palette and hard zero controls without persisting performance state',()=>{
  const compiled=compileCinema2NativePreset(manifest);if(!compiled.ok)throw Error('compile failed')
  const state=new Cinema2ParameterState(compiled.plan.parameters)
  for(const [key,value] of [['pattern','resonance'],['movement',0],['primary',[1,.1,.2,1]]] as const)state.setPersistentValue(`crystal-vault-${key}` as Cinema2ParameterId,value as never)
  const next=new Cinema2ParameterState(compiled.plan.parameters);expect(next.restore(state.serialize()).ok).toBe(true)
  expect(next.getSnapshot().persistentValues).toEqual(state.getSnapshot().persistentValues)
 })
})
