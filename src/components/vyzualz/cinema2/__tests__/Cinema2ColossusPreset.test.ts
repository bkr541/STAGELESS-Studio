import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { Cinema2UserModelSlot } from '../model/Cinema2UserModelSlot'
import { Cinema2UserModelError, classifyCinema2UserModelError } from '../model/Cinema2UserModelResolver'
import { ModelAssetError } from '../../../../features/models/domain/modelAssetTypes'
import type { Cinema2UserModelCache, Cinema2UserModelLease } from '../model/Cinema2UserModelCache'
import { describeCinema2LoadedModel } from '../modules/three/Cinema2ThreeAssetMetadata'
import { ColossusScene } from '../modules/colossus/ColossusScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { CINEMA2_COLOSSUS_PRESET_MANIFEST as manifest } from '../presets/Cinema2ColossusPreset'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../presets/Cinema2AutoCoverageExemptions'
import { COLOSSUS_PALETTE, COLOSSUS_PATTERNS, COLOSSUS_VIEWS, HERO_RADIUS, colossusShowPose, COLOSSUS_FLOOR_Y, type ColossusView } from '../modules/colossus/ColossusGeometry'
import { colossusCrowdSeats } from '../modules/colossus/ColossusCrowd'
import { checkColossusProgramSeparation, checkColossusCamera, checkColossusTriggerAuthority, checkColossusAutoPerformance, colossusInput } from './support/ColossusMotionChecks'
import { ColossusPerformance } from '../modules/colossus/ColossusPerformance'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
const param=(name:string)=>manifest.parameters!.find(p=>p.id===`colossus-${name}`)!
const read=(values:Record<string,number>={})=>({n:(key:string,fallback:number)=>values[key]??fallback,text:(_key:string,fallback:string)=>fallback,on:()=>true,color:(key:keyof typeof COLOSSUS_PALETTE)=>COLOSSUS_PALETTE[key]})

describe('COLOSSUS',()=>{
  it('gives all six patterns a different show and retargets without a jump',()=>{checkColossusProgramSeparation()})
  it('drives all five camera views through the shared camera runtime and respects permission and safety',()=>{checkColossusCamera()})
  it('uses shared Auto Performance build and drop overrides without changing saved controls',()=>{checkColossusAutoPerformance()})
  it('consumes two real shared drop events with manual takeover, pause and seek',()=>{checkColossusTriggerAuthority()})
  it('compiles both authored and production coverage with canonical source, pattern and Inspector contracts',()=>{
    const covered=withCinema2AutoCoverage(manifest,{exempt:CINEMA2_AUTO_COVERAGE_EXEMPT.colossus})
    for(const m of [manifest,covered]){
      expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest:m}).diagnostics).toEqual([])
      expect(compileCinema2NativePreset(m).diagnostics).toEqual([])
      expect(new Set(m.parameters!.filter(p=>p.designParentGroup).map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
      expect(m.modules![0].config?.userModel).toMatchObject({node:null,neutralFloor:false})
      expect(m.modules![0].parameterBindings?.userModel.$ref).toBe('colossus-model')
      expect(m.choreography!.rules!.filter(r=>String(r.id).includes('mood')||String(r.id).includes('cover')).flatMap(r=>r.actions).some(a=>a.target.kind==='module'&&/^model-(scale|x|y|z|yaw|pitch|roll)$/.test(a.target.property))).toBe(false)
    }
    expect(param('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(param('pattern').options).toEqual(COLOSSUS_PATTERNS)
    expect(param('pattern-change').metadata?.moodPolicy).toBe('patternChange')
    expect(param('model')).toMatchObject({exposure:'hidden',metadata:{editor:'user-model-selector'}})
    expect(manifest.parameters!.filter(p=>p.designParentGroup==='palette'&&p.type==='color')).toHaveLength(5)
  })
  it('offers five camera views and lets Auto Performance choose between them',()=>{
    expect(param('camera-view').options).toEqual(Object.entries(COLOSSUS_VIEWS).map(([value,view])=>({value,label:view.label})))
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(Object.keys(COLOSSUS_VIEWS))
    expect(param('camera-view').metadata?.moodPolicy).toBe('cameraView')
  })
  it('sells out the stands with tens of thousands of people, clear of the hero, and leaves the floor empty',()=>{
    const {count,position}=colossusCrowdSeats()
    expect(count).toBeGreaterThan(20000)
    let nearHero=Infinity,lowest=Infinity
    for(let i=0;i<count;i++){
      const x=position[i*3]!,y=position[i*3+1]!,z=position[i*3+2]!
      nearHero=Math.min(nearHero,Math.hypot(x,y,z));lowest=Math.min(lowest,y)
    }
    expect(nearHero).toBeGreaterThan(HERO_RADIUS+1);expect(lowest).toBeGreaterThan(COLOSSUS_FLOOR_Y+1)
  })
  it('keeps the whole stadium outside the space the hero hangs in',()=>{
    const root=new THREE.Group(),scene=new ColossusScene({THREE} as Cinema2ThreeLibrary,root)
    scene.apply(read(),colossusInput,2,'high');root.updateMatrixWorld(true)
    const sphere=new THREE.Sphere(new THREE.Vector3(),HERO_RADIUS),instance=new THREE.Matrix4(),intruders:string[]=[]
    root.getObjectByName('colossus-stadium')!.traverse(object=>{
      const mesh=object as THREE.InstancedMesh
      if(!mesh.isInstancedMesh)return
      mesh.geometry.computeBoundingBox()
      for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,instance);if(mesh.geometry.boundingBox!.clone().applyMatrix4(instance).applyMatrix4(mesh.matrixWorld).intersectsSphere(sphere))intruders.push(`${mesh.name} ${i}`)}
    })
    expect(intruders).toEqual([])
    scene.dispose()
  })
  it('frames the hero in every view, keeps private model materials and thins the house on lower tiers',()=>{
    const root=new THREE.Group(),scene=new ColossusScene({THREE} as Cinema2ThreeLibrary,root)
    const defaultHero=root.getObjectByName('colossus-default-hero')!,people=root.getObjectByName('colossus-crowd') as THREE.Mesh
    const seated=()=>(people.geometry as THREE.InstancedBufferGeometry).instanceCount
    const assertFits=(model:THREE.Object3D,view:ColossusView)=>{
      const {position,target,fovDegrees}=COLOSSUS_VIEWS[view],camera=new THREE.PerspectiveCamera(fovDegrees,16/9,.2,400)
      camera.position.set(...position);camera.lookAt(...target);camera.updateMatrixWorld(true);root.updateMatrixWorld(true);model.updateMatrixWorld(true)
      const box=new THREE.Box3().setFromObject(model)
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const projected=new THREE.Vector3(x,y,z).project(camera);expect(Math.abs(projected.x),view).toBeLessThan(1);expect(Math.abs(projected.y),view).toBeLessThan(1)
      }
    }
    for(const view of Object.keys(COLOSSUS_VIEWS) as ColossusView[]){scene.apply(read(),colossusInput,0,'high',{time:0,confettiAge:-1,camera:COLOSSUS_VIEWS[view].position});assertFits(defaultHero,view)}
    scene.apply(read(),colossusInput,0,'high');const high=seated()
    scene.apply(read(),colossusInput,0,'medium');const medium=seated()
    scene.apply(read(),colossusInput,0,'low');expect(seated()).toBeLessThan(medium);expect(medium).toBeLessThan(high)
    expect(scene.estimateAdditionalGpuBytes()).toBeGreaterThan(0)
    for(const dims of [[10,1,2],[1,12,2]] as const){
      const geometry=new THREE.BoxGeometry(dims[0],dims[1],dims[2]),material=new THREE.MeshStandardMaterial({color:0x9a374f,metalness:.21,roughness:.74,emissive:0x112233,emissiveIntensity:.12})
      const model=new THREE.Mesh(geometry,material);model.position.set(3,-7,2);root.add(model);scene.attachModel(model)
      scene.apply(read(),colossusInput,2,'high',{time:1,confettiAge:-1,camera:COLOSSUS_VIEWS.pitch.position});assertFits(model,'pitch');expect(defaultHero.visible).toBe(false);expect(model.visible).toBe(true);expect(material.color.getHex()).toBe(0x9a374f);expect(material.metalness).toBe(.21);expect(material.roughness).toBe(.74);expect(material.emissive.getHex()).toBe(0x112233)
      scene.detachModel(model);root.remove(model);geometry.dispose();material.dispose()
    }
    scene.apply(read(),colossusInput,0,'low');expect(defaultHero.visible).toBe(true);scene.dispose();scene.dispose()
  })
  it('grows a small model to fill the space over the stage, whatever its own size',()=>{
    const root=new THREE.Group(),scene=new ColossusScene({THREE} as Cinema2ThreeLibrary,root)
    const {position,target,fovDegrees}=COLOSSUS_VIEWS.pitch,camera=new THREE.PerspectiveCamera(fovDegrees,1547/854,.2,400)
    camera.position.set(...position);camera.lookAt(...target);camera.updateMatrixWorld(true)
    // A wide, shallow logo, authored tiny and authored huge.
    for(const units of [.01,40]){
      const geometry=new THREE.BoxGeometry(1.64*units,units,.15*units),material=new THREE.MeshStandardMaterial(),model=new THREE.Mesh(geometry,material)
      root.add(model);scene.attachModel(model)
      scene.apply(read(),colossusInput,0,'high',{time:0,confettiAge:-1,camera:position});model.updateMatrixWorld(true)
      // The model's own corners, not a world-aligned box, which overstates a shape tilted toward the camera.
      geometry.computeBoundingBox();const box=geometry.boundingBox!,seen=new THREE.Box2()
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const at=new THREE.Vector3(x,y,z).applyMatrix4(model.matrixWorld).project(camera);seen.expandByPoint(new THREE.Vector2(at.x,at.y))}
      // The owner's marked area: about 36% of the picture's width, between 36% and 80% of the way down.
      expect(seen.max.x-seen.min.x).toBeGreaterThan(.66);expect(seen.max.x-seen.min.x).toBeLessThan(.75)
      expect(seen.max.y).toBeLessThan(.3);expect(seen.min.y).toBeGreaterThan(-.62)
      scene.detachModel(model);root.remove(model);geometry.dispose();material.dispose()
    }
    scene.dispose()
  })
  it('fires confetti only when a drop has happened and never at zero',()=>{
    const root=new THREE.Group(),scene=new ColossusScene({THREE} as Cinema2ThreeLibrary,root),confetti=root.getObjectByName('colossus-confetti')!
    const show=(confettiAge:number,values?:Record<string,number>)=>{scene.apply(read(values),colossusInput,0,'high',{time:4,confettiAge});return confetti.visible}
    expect(show(-1)).toBe(false);expect(show(1)).toBe(true);expect(show(30)).toBe(false);expect(show(1,{confetti:0})).toBe(false)
    scene.dispose()
  })
  it('restores the native hero on removal or revoked version, ignores stale loads and preserves the selected material', async () => {
    const lib={THREE} as Cinema2ThreeLibrary, root=new THREE.Group(), scene=new ColossusScene(lib,root)
    const native=root.getObjectByName('colossus-default-hero')!
    const p={n:(_key:string,fallback:number)=>fallback,text:(_key:string,fallback:string)=>fallback,on:()=>true,color:(key:keyof typeof COLOSSUS_PALETTE)=>COLOSSUS_PALETTE[key]}
    const apply=()=>scene.apply(p,colossusInput,2,'high')
    const modelId='c0000000-0000-4000-8000-000000000001', v1=`user-model:${modelId}:1`, v2=`user-model:${modelId}:2`
    const makeLease=(id:string,color:number)=>{
      const model=new THREE.Group(), material=new THREE.MeshPhysicalMaterial({color,metalness:.23,roughness:.68,transparent:true,opacity:.65,clearcoat:.4})
      const texture=new THREE.Texture();material.map=texture
      const geometry=new THREE.BoxGeometry(2,1,1);model.add(new THREE.Mesh(geometry,material))
      return {asset:{id,scene:model,animations:[],triangleCount:12,gpuBytes:0,metadata:describeCinema2LoadedModel(model)},material,texture,release:vi.fn(()=>{geometry.dispose();material.dispose();texture.dispose()})}
    }
    const old=makeLease(v1,0x123456), next=makeLease(v2,0xabcdef), again=makeLease(v1,0x123456)
    let resolveOld!:(lease:Cinema2UserModelLease)=>void
    const authorize=vi.fn().mockResolvedValue({}), acquire=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve})).mockResolvedValueOnce(next).mockResolvedValueOnce(again)
    const cache={acquire,resolver:{authorize}} as unknown as Cinema2UserModelCache
    let attached:THREE.Object3D|null=null
    const slot=new Cinema2UserModelSlot(lib,asset=>{
      if(attached){scene.detachModel(attached);root.remove(attached);attached=null}
      if(asset){attached=asset.scene;root.add(attached);scene.attachModel(attached)}
    },cache,()=>()=>{})
    const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()}
    apply();expect(native.visible).toBe(true)
    slot.select(v1);slot.select(v2);await flush();resolveOld(old);await flush();apply()
    expect(old.release).toHaveBeenCalledOnce();expect(root.children).not.toContain(old.asset.scene)
    expect(root.children).toContain(next.asset.scene);expect(native.visible).toBe(false)
    expect(next.material.color.getHex()).toBe(0xabcdef);expect(next.material.map).toBe(next.texture)
    expect(next.material.opacity).toBe(.65);expect(next.material.clearcoat).toBe(.4)
    slot.revalidate();await flush();expect(acquire).toHaveBeenCalledTimes(2)
    expect(authorize).toHaveBeenCalledWith({kind:'user-model',modelAssetId:modelId,version:2},expect.any(AbortSignal))
    slot.select('default-model');apply();expect(next.release).toHaveBeenCalledOnce();expect(native.visible).toBe(true)
    slot.select(v1);await flush();apply();expect(native.visible).toBe(false);expect(root.children).toContain(again.asset.scene)
    const missing=classifyCinema2UserModelError(new ModelAssetError('authorization','No rows',undefined,{code:'PGRST116'}))
    expect(missing).toBeInstanceOf(Cinema2UserModelError);expect(missing.status).toBe('missing')
    authorize.mockRejectedValueOnce(missing)
    slot.revalidate();await flush();apply()
    expect(slot.getSnapshot()).toMatchObject({binding:v1,status:'missing'});expect(again.release).toHaveBeenCalledOnce()
    expect(native.visible).toBe(true);expect(root.children).not.toContain(again.asset.scene)
    slot.dispose();scene.dispose()
  })
  it('flashes the house on the drop, stills it under a hard motion lock',()=>{
    expect(colossusShowPose({...colossusInput,release:1}).flash).toBeGreaterThan(colossusShowPose(colossusInput).flash)
    const locked=colossusShowPose({...colossusInput,pattern:'finale',safety:0,kick:1,release:1})
    expect([locked.wave,locked.bounce,locked.flash,locked.beamSpeed]).toEqual([0,0,0,0])
  })
  it('applies manual pattern edits, pauses phase and resets on track replacement',()=>{
    const perf=new ColossusPerformance(i=>(i%7)/7),values:Record<string,unknown>={pattern:'lights','bpm-sync':true,'pattern-change':false,'auto-performance':false,drop:0}
    const update=(time:number,paused=false,trackId='track')=>perf.update({parameters:{get:(key:string)=>values[key]},frame:{contextGeneration:1,frameId:Math.round(time*60),timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:.05,audio:null,director:null,mood:null,transport:{trackId,timeSec:time,playing:!paused,paused,animationActive:!paused,bpmSync:true,bpm:120,sourcePresent:true}}} as unknown as Cinema2ModuleUpdateContext)
    update(0);update(.05);expect(perf.phase).toBeGreaterThan(0);expect(perf.confettiAge).toBeLessThan(0)
    values.drop=1;update(.1);expect(perf.confettiAge).toBe(0);update(.15);expect(perf.confettiAge).toBeGreaterThan(0)
    values.drop=0;values.pattern='bounce';update(.2);expect(perf.pattern).toBe('bounce');expect(perf.patternBlend).toBeLessThan(1);expect(perf.basePattern).toBe('bounce')
    const phase=perf.phase;update(.25,true);expect(perf.phase).toBe(phase)
    update(.3,false,'new');expect(perf.phase).toBe(0);expect(perf.confettiAge).toBeLessThan(0)
    expect(COLOSSUS_PATTERNS.map(p=>p.value)).toContain(perf.pattern)
  })
})
