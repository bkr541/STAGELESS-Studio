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
const perf=(phase=0,response:Record<string,number>={},pattern:GravityFieldPattern='drift',safety=1,running=true)=>({phase,time:phase,epoch:0,response,safety,running,program:gravityFieldProgram(gravityFieldPatternWeights(pattern,pattern,1)),n:(k:string,d:number)=>controls.get(k)??d,color:(k:keyof typeof GRAVITY_FIELD_PALETTE)=>GRAVITY_FIELD_PALETTE[k]}) as unknown as GravityFieldPerformance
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
