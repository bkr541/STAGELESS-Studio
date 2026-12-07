import * as THREE from 'three'
import {describe,it,expect} from 'vitest'
import {CINEMA2_CRYSTAL_DUST_PRESET_MANIFEST as manifest} from '../presets/Cinema2CrystalDustPreset'
import {compileCinema2NativePreset} from '../presets/Cinema2PresetCompiler'
import {validateCinema2PresetAuthoringConventions} from '../presets/Cinema2PresetAuthoring'
import {withCinema2AutoCoverage} from '../presets/Cinema2AutoCoverage'
import {CINEMA2_AUTO_COVERAGE_EXEMPT} from '../presets/Cinema2AutoCoverageExemptions'
import {CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS} from '../presets/Cinema2FirstPartyPresetCatalog'
import {CrystalDustScene} from '../modules/crystalDust/CrystalDustScene'
import {crystalDustBeatLighting,crystalDustSpinTurns} from '../modules/crystalDust/CrystalDustOutline'
import {CRYSTAL_DUST_SHEDDING_LIMITS} from '../modules/crystalDust/CrystalDustDynamics'
import {CRYSTAL_DUST_PALETTE} from '../modules/crystalDust/CrystalDustDomain'
import {CRYSTAL_DUST_PATTERNS,crystalDustPatternWeights,crystalDustProgram,type CrystalDustPattern} from '../modules/crystalDust/CrystalDustPatterns'
import type {CrystalDustPerformance} from '../modules/crystalDust/CrystalDustPerformance'
import type {Cinema2ThreeLibrary} from '../modules/three/Cinema2ThreeLibrary'
import {moodTwin} from './support/MoodMigrationHarness'
import type {Cinema2ParameterId} from '../contracts/Cinema2NativePresetManifest'
const controls=new Map<string,number>(),texts=new Map<string,string>()
const perf=(phase=0,response:Record<string,number>={},pattern:CrystalDustPattern='drift',safety=1,running=true,epoch=0)=>({phase,beat:phase,epoch,response,safety,running,text:(k:string,d:string)=>texts.get(k)??d,program:crystalDustProgram(crystalDustPatternWeights(pattern,pattern,1)),n:(k:string,d:number)=>controls.get(k)??d,color:(k:keyof typeof CRYSTAL_DUST_PALETTE)=>CRYSTAL_DUST_PALETTE[k]}) as unknown as CrystalDustPerformance
const setup=()=>{controls.clear();texts.clear();const root=new THREE.Group(),scene=new CrystalDustScene({THREE} as Cinema2ThreeLibrary,root),model=new THREE.Mesh(new THREE.BoxGeometry(8,2,.6),new THREE.MeshStandardMaterial());root.add(model);scene.attachModel(model);return {root,scene,model}}
const grains=(root:THREE.Object3D)=>root.getObjectByName('CrystalGrains') as THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>
describe('CRYSTAL DUST',()=>{
 it('compiles with catalog registration, shared conventions and mood coverage',()=>{
  for(const m of [manifest,withCinema2AutoCoverage(manifest,{exempt:CINEMA2_AUTO_COVERAGE_EXEMPT['crystal-dust']})]){expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest:m}).diagnostics).toEqual([]);expect(compileCinema2NativePreset(m).diagnostics).toEqual([])}
  expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.some(p=>p.manifest.id===manifest.id)).toBe(true);expect(manifest.modules![0]!.parameterBindings?.userModel.$ref).toBe('crystal-dust-model')
 })
 it('has six distinct blended programs and one steady orbit without drift',()=>{
  expect(manifest.cameras![0]!.motion?.drift).toBeUndefined();expect(manifest.cameras![0]!.motion?.orbit?.center).toEqual([0,0,0]);expect(new Set(CRYSTAL_DUST_PATTERNS.map(p=>JSON.stringify(crystalDustProgram(crystalDustPatternWeights(p.value,p.value,1))))).size).toBe(6)
  const weights=crystalDustPatternWeights('circulation','drift',.5);expect(weights.reduce((a,b)=>a+b,0)).toBeCloseTo(1)
 })
 it('uses bounded quality populations, true model depth and persistent seeded buffers',()=>{
  const {root,scene}=setup();controls.set('crystal-count',6000);controls.set('ember-count',640);scene.apply(perf(),'low');expect(scene.inspect()).toMatchObject({crystals:1200,embers:160,depthTest:true,batches:3})
  const buffer=grains(root).geometry.getAttribute('aSeed').array;scene.apply(perf(2),'high');expect(scene.inspect()).toMatchObject({crystals:6000,embers:640});expect(grains(root).geometry.getAttribute('aSeed').array).toBe(buffer);expect(scene.estimateGpuBytes()).toBeLessThan(400000);scene.dispose()
 })
 it('preserves model topology, maps, transform, matrix mode and shadow flags through replacement',()=>{
  controls.clear();const root=new THREE.Group(),scene=new CrystalDustScene({THREE} as Cinema2ThreeLibrary,root),model=new THREE.Mesh(new THREE.BoxGeometry(8,2,.6),new THREE.MeshStandardMaterial()),map=new THREE.Texture();root.add(model);model.position.set(2,3,1);model.updateMatrix();model.matrixAutoUpdate=false;model.material.map=map;const matrix=model.matrix.clone(),vertices=model.geometry.attributes.position!.array.slice();scene.attachModel(model)
  controls.set('model-scale',1.2);controls.set('model-yaw',77);scene.apply(perf(2),'high');expect(model.geometry.attributes.position!.array).toEqual(vertices);expect(model.material.map).toBe(map);scene.detachModel(model);expect(model.matrix).toEqual(matrix);expect(model.matrixAutoUpdate).toBe(false);expect(model.castShadow).toBe(false);expect(model.material.envMapIntensity).toBe(1)
  const next=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());root.add(next);scene.attachModel(next);scene.apply(perf(3),'high');expect(scene.inspect().heroAttached).toBe(true);scene.dispose()
 })
 it('passes fitted model exclusion to both GPU populations at maximum size and current',()=>{
  const {root,scene}=setup();controls.set('particle-size',2);controls.set('clearance',1.2);scene.apply(perf(0,{build:1}),'high');expect(scene.inspect().minimumClearance).toBe(1.2)
  for(const name of ['CrystalGrains','FloatingEmbers']){const u=(root.getObjectByName(name) as THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>).material.uniforms;expect(u.uHeroRadius!.value).toBe(scene.inspect().heroRadius);expect(u.uClearance!.value).toBe(1.2);expect(u.uSize!.value).toBe(2)}scene.dispose()
 })
 it('intensifies circulating build currents and expands on drop with shared envelopes',()=>{
  const {scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(1,{build:1}),'high');expect(scene.inspect().current).toBe(.8);scene.apply(perf(2,{drop:1}),'high');expect(scene.inspect().burst).toBe(.8);scene.apply(perf(3),'high');expect(scene.inspect().burst).toBe(0);scene.dispose()
 })
 it('changes flow and ember velocity without jumping particle history at the same timestamp',()=>{
  const {root,scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(20),'high');const u=grains(root).material.uniforms,phase=u.uPhase!.value,flow=u.uCurrent!.value,rise=u.uRise!.value
  controls.set('circulation',1);controls.set('ember-rise',2);scene.apply(perf(20,{build:1}),'high');expect(u.uPhase!.value).toBe(phase);expect(u.uCurrent!.value).toBe(flow);expect(u.uRise!.value).toBe(rise)
  scene.apply(perf(21,{build:1}),'high');expect(u.uCurrent!.value).toBeGreaterThan(flow);expect(u.uRise!.value).toBeGreaterThan(rise);controls.set('glint-light',0);scene.apply(perf(22),'high');expect(u.uSparkle!.value).toBe(0);scene.dispose()
 })
 it('holds shader motion, lifecycle and shimmer under pause, zero movement and lockoff; resets on seek',()=>{
  for(const mode of ['pause','zero','lockoff']){const {scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(2,{build:.7}),'high');const held=scene.inspect();if(mode==='zero')controls.set('movement',0);scene.apply(perf(4,{drop:1},'drift',mode==='lockoff'?0:1,mode!=='pause'),'high');expect(scene.inspect().phase).toBe(held.phase);expect(scene.inspect().current).toBe(held.current);expect(scene.inspect().burst).toBe(held.burst);scene.apply(perf(0,{},'drift',1,false,1),'high');expect(scene.inspect().phase).toBe(0);scene.dispose()}
 })
 it('honors hard zero controls and restores scene fog and hero visibility on disposal',()=>{
  const {root,scene,model}=setup(),world=new THREE.Scene(),fog=new THREE.Fog(0,1,20);world.fog=fog;controls.set('ember-count',0);controls.set('sparkle',0);controls.set('haze',0);scene.apply(perf(),'high');scene.prepareRender({getDrawingBufferSize:(v:THREE.Vector2)=>v.set(1280,720)} as THREE.WebGLRenderer,world);expect(world.fog).toBeNull();expect(scene.inspect().embers).toBe(0);expect(grains(root).material.uniforms.uSparkle!.value).toBe(0)
  controls.set('intensity',0);scene.apply(perf(1),'high');expect(root.getObjectByName('CrystalDust')!.visible).toBe(false);expect(model.visible).toBe(false);scene.dispose();scene.dispose();expect(model.visible).toBe(true);expect(world.fog).toBe(fog);expect(root.getObjectByName('CrystalDust')).toBeUndefined()
 })
 it('turns the logo by beat position, lands each snap on the beat and stays camera-relative',()=>{
  expect(crystalDustSpinTurns(4,16,0)).toBeCloseTo(.25);expect(crystalDustSpinTurns(20,16,.6)).toBeCloseTo(.25);expect(crystalDustSpinTurns(1.25,4,1)).toBeGreaterThan(crystalDustSpinTurns(1.25,4,0));expect(crystalDustSpinTurns(9,0,1)).toBe(0)
  const {scene,model}=setup(),front=()=>new THREE.Vector3(0,0,1).transformDirection(model.matrix),at=(x:number,z:number)=>({position:[x,.5,z] as const})
  scene.apply(perf(4),'high',at(0,7.5));expect(front().x).toBeCloseTo(1);scene.apply(perf(16),'high',at(7.5,0));expect(front().x).toBeCloseTo(1)
  scene.apply(perf(18,{},'drift',0),'high',at(0,7.5));expect(scene.inspect().spinTurns).toBeCloseTo(0)
  texts.set('logo-rotation','off');scene.apply(perf(5),'high',at(7.5,0));expect(front().z).toBeCloseTo(1);scene.dispose()
 })
 it('outlines the model without touching it, follows the beat and removes itself on detach',()=>{
  const {scene,model}=setup(),vertices=model.geometry.attributes.position!.array.slice(),hulls=()=>model.children.filter(c=>c.name==='CrystalDustOutline')
  expect(hulls()).toHaveLength(2);scene.apply(perf(0),'high');expect(hulls().every(h=>h.visible)).toBe(true);scene.apply(perf(0),'low');expect(hulls().filter(h=>h.visible)).toHaveLength(1)
  controls.set('outline-brightness',0);scene.apply(perf(1),'high');expect(hulls().some(h=>h.visible)).toBe(false)
  expect([0,16,32].map(beat=>crystalDustBeatLighting(beat,'sequence',0,0).look)).toEqual(['chase','split','pulse']);expect(crystalDustBeatLighting(16,'sequence',0,1).look).toBe('pulse');expect(crystalDustBeatLighting(16,'chase',0,1).look).toBe('chase')
  scene.detachModel(model);expect(hulls()).toHaveLength(0);expect(model.geometry.attributes.position!.array).toEqual(vertices);expect(model.geometry.attributes.aSmooth).toBeUndefined();scene.dispose()
 })
 it('keeps the model solid at hologram peaks and ignores obsolete transition values',()=>{
  const {scene,model}=setup(),compile=model.material.onBeforeCompile
  texts.set('transition','16');controls.set('transition-depth',1);controls.set('wire-glow',1)
  scene.apply(perf(16,{drop:1}),'high')
  expect(model.material.onBeforeCompile).toBe(compile)
  expect(model.children.every(c=>c.name==='CrystalDustOutline')).toBe(true)
  expect(manifest.parameters!.some(p=>['crystal-dust-transition','crystal-dust-transition-depth','crystal-dust-wire-glow','crystal-dust-edge-sparks','crystal-dust-hologram'].includes(p.id))).toBe(false)
  scene.dispose()
 })
 it('gathers dust into independently controlled wisps and preserves zero permissions',()=>{
  const {root,scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(1,{build:1}),'high')
  const u=grains(root).material.uniforms
  expect(u.uCurrents!.value).toBe(.85);expect(u.uTightness!.value).toBe(.65);expect(u.uBuild!.value).toBe(.8)
  controls.set('dust-currents',0);controls.set('wisp-tightness',0);controls.set('shockwave-strength',0);controls.set('surface-shedding',0)
  scene.apply(perf(2),'high');expect(u.uCurrents!.value).toBe(0);expect(u.uShockStrength!.value).toBe(0);expect(root.getObjectByName('SurfaceDust')!.visible).toBe(false)
  scene.dispose()
 })
 it('launches one traveling front per canonical kick/drop, with a larger drop and no replay on pause',()=>{
  const {scene}=setup(),hit=(phase:number,kick:string|null,drop:string|null,running=true)=>Object.assign(perf(phase,{},'drift',1,running),{kickEvent:kick,dropEvent:drop})
  scene.apply(perf(0),'high');scene.apply(hit(.1,'kick:1',null),'high');const first=scene.inspect().waveFronts[0]!
  expect(scene.inspect().shockwaves).toBe(1);scene.apply(hit(.2,'kick:1',null),'high');expect(scene.inspect().shockwaves).toBe(1);expect(scene.inspect().waveFronts[0]![0]).toBeGreaterThan(first[0]!)
  scene.apply(hit(.3,'kick:2','drop:1'),'high');expect(scene.inspect().shockwaves).toBe(2);expect(scene.inspect().waveFronts[1]![1]).toBeGreaterThan(first[1]!)
  const held=scene.inspect().waveFronts;scene.apply(hit(.4,'kick:2','drop:1',false),'high');expect(scene.inspect().waveFronts).toEqual(held)
  controls.set('shockwave-speed',0);scene.apply(hit(.5,null,null),'high');expect(scene.inspect().waveFronts).toEqual(held)
  for(let i=0;i<8;i++)scene.apply(hit(.6+i*.1,`kick:${i+3}`,null),'high')
  expect(scene.inspect().shockwaves).toBeLessThanOrEqual(4);scene.apply(perf(0,{},'drift',1,false,2),'high');expect(scene.inspect().shockwaves).toBe(0);scene.dispose()
 })
 it('samples the actual offset model and freezes detached birth anchors while the model turns',()=>{
  const {root,scene,model}=setup();scene.apply(perf(0),'high');scene.apply(perf(1,{build:1}),'high')
  const dust=root.getObjectByName('SurfaceDust') as THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>,position=dust.geometry.getAttribute('position'),born=dust.geometry.getAttribute('aBorn')
  expect(scene.inspect().shedding.samples).toBe(2048);expect(scene.inspect().shedding.live).toBeGreaterThan(0)
  const anchors=position.array.slice(),births=born.array.slice(),matrix=model.matrix.clone()
  scene.apply(perf(1),'high');expect(position.array).toEqual(anchors);expect(born.array).toEqual(births)
  scene.apply(perf(2),'high');expect(model.matrix).not.toEqual(matrix)
  // Earlier slots stay where they were born; the next frame writes new slots only.
  expect(Array.from(position.array).slice(0,6)).toEqual(Array.from(anchors).slice(0,6))
  scene.detachModel(model);expect(scene.inspect().shedding.samples).toBe(0);expect(scene.inspect().shedding.live).toBe(0)
  const next=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(2,1,.5),new THREE.MeshStandardMaterial());mesh.position.set(8,4,0);next.add(mesh);root.add(next)
  scene.attachModel(next);scene.apply(perf(3),'high');scene.apply(perf(4),'high');expect(scene.inspect().shedding.live).toBeGreaterThan(0)
  // Root-local samples include child transforms before the scene fit recenters the model.
  const fit=scene.inspect().heroFit;expect(Math.abs(position.getX(0))).toBeLessThan(2*fit)
  scene.dispose()
 })
 it('caps shedding by quality, holds its lifecycle with movement/lockoff/pause, and restores on seek',()=>{
  for(const mode of ['pause','zero','lockoff']){
   const {root,scene}=setup();scene.apply(perf(0),'high');scene.apply(perf(1),'high');const held=scene.inspect()
   if(mode==='zero')controls.set('movement',0)
   scene.apply(perf(2,{build:1},'drift',mode==='lockoff'?0:1,mode!=='pause'),'high')
   expect(scene.inspect().effectPhase).toBe(held.effectPhase);expect(scene.inspect().shedding.emitted).toBe(held.shedding.emitted)
   scene.apply(perf(0,{},'drift',1,false,2),'low');expect(scene.inspect().shedding.live).toBe(0);expect(scene.inspect().shedding.capacity).toBe(CRYSTAL_DUST_SHEDDING_LIMITS.low)
   expect((root.getObjectByName('SurfaceDust') as THREE.Points).material).toMatchObject({depthTest:true,depthWrite:false})
   scene.dispose()
  }
 })
 it('keeps unsupported animated/instanced content intact and reports a shedding fallback',()=>{
  controls.clear();texts.clear();const root=new THREE.Group(),scene=new CrystalDustScene({THREE} as Cinema2ThreeLibrary,root),model=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),1)
  model.setMatrixAt(0,new THREE.Matrix4());root.add(model);scene.attachModel(model);scene.apply(perf(0),'high');scene.apply(perf(1),'high')
  expect(scene.inspect().shedding.samples).toBe(0);expect(scene.inspect().shedding.problem).toContain('static meshes');expect(scene.inspect().crystals).toBe(2800);expect(model.visible).toBe(true);scene.dispose()
 })
 it('increases future surface emission in builds without changing original topology or materials',()=>{
  const run=(build:number)=>{const {scene,model}=setup(),geometry=model.geometry,material=model.material;scene.apply(perf(0),'high');scene.apply(perf(1,{build}),'high');const count=scene.inspect().shedding.emitted;expect(model.geometry).toBe(geometry);expect(model.material).toBe(material);scene.dispose();return count}
  expect(run(1)).toBeGreaterThan(run(0))
 })
 it('shares the outline color selection and beat timing with crystal and shedding particles',()=>{
  const {root,scene,model}=setup();texts.set('outline-mode','split')
  const outline=(model.children.find(c=>c.name==='CrystalDustOutline') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>).material.uniforms
  for(const beat of [0,1,16,17]){
   scene.apply(perf(beat),'high')
   for(const name of ['CrystalGrains','SurfaceDust']){
    const u=(root.getObjectByName(name) as THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>).material.uniforms
    expect(u.uOutlineMode!.value).toBe(outline.uMode!.value);expect(u.uOutlineSide!.value).toBe(outline.uSide!.value)
    expect(u.uOutlineHead!.value).toBe(outline.uHead!.value);expect(u.uOutlineSnare!.value).toBe(outline.uSnare!.value)
    expect(u.uOutlineColor!.value).toEqual(outline.uColor!.value);expect(u.uOutlineAlternate!.value).toEqual(outline.uAlternate!.value)
    expect(u.uOutlineSide!.value).toBe(beat%2);expect(u.uOutlineFlash!.value).toBeGreaterThan(0)
   }
  }
  scene.dispose()
 })
 it('decays particle flashes with the outline beat, respects its brightness and suppresses Lock Off flashes',()=>{
  const {root,scene}=setup(),u=grains(root).material.uniforms
  scene.apply(perf(4),'high');const peak=u.uOutlineFlash!.value as number
  scene.apply(perf(4.75),'high');expect(u.uOutlineFlash!.value).toBeLessThan(peak*.1)
  scene.apply(perf(4,{},'drift',.5),'high');expect(u.uOutlineFlash!.value).toBeCloseTo(peak*.5)
  scene.apply(perf(4,{},'drift',0),'high');expect(u.uOutlineFlash!.value).toBe(0)
  controls.set('outline-brightness',0);scene.apply(perf(5),'high');expect(u.uOutlineFlash!.value).toBe(0)
  scene.dispose()
 })
 it('keeps Auto Performance baseline-relative and does not persist intelligence overrides',()=>{
  const twin=moodTwin(manifest,'crystal-dust-auto-performance' as Cinema2ParameterId);twin.play(4,{energy:.9,tension:.8,section:'build',build:.8});expect(twin.on.read('crystal-dust-stage','build-current')).toBeGreaterThanOrEqual(twin.off.read('crystal-dust-stage','build-current'));expect(twin.off.read('crystal-dust-stage','build-current')).toBe(twin.stripped.read('crystal-dust-stage','build-current'))
 })
})
