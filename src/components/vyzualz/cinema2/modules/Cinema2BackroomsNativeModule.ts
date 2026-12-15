import type { Object3D } from 'three'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { BACKROOMS_ASSET_IDS, CINEMA2_BACKROOMS_MODULE_TYPE_ID } from './backrooms/BackroomsDomain'
import { BackroomsPerformance } from './backrooms/BackroomsPerformance'
import { BackroomsScene } from './backrooms/BackroomsScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })
export const cinema2BackroomsNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
 typeId: CINEMA2_BACKROOMS_MODULE_TYPE_ID, version: 1,
 validate: module => module.config?.asset === 'backrooms' ? [] : [{ code: 'BACKROOMS_ASSET_REQUIRED', message: 'BACKROOMS requires its supplied environment.', path: '$.config.asset' }],
 create(context) {
  const performance = new BackroomsPerformance(i=>context.randomness.sample('backrooms-pattern-order',i))
  let disposed=false,starting=false,failed=false,reported=false
  const held: Cinema2ThreeLoadedAsset[]=[]
  let library:Cinema2ThreeLibrary|null=null,template:Object3D|null=null,bridge:Cinema2ThreeSceneBridge|null=null,scene:BackroomsScene|null=null
  const diagnostics:Cinema2ModuleDiagnostic[]=[]
  const release=()=>{for(const asset of held)assets.release(asset);held.length=0;template=null}
  const fail=(code:string,error:unknown)=>{failed=true;diagnostics.push({code,path:'$.config.asset',message:error instanceof Error?error.message:String(error)})}
  return {
   lifecycle:{update:update=>performance.update(update),dispose(){disposed=true;if(!bridge)release()}},
   render:{providers:[{id:`${context.module.id}:maze`,moduleId:context.module.id,intent:'world',execute(execution){
    if(disposed||failed)return
    if(!starting){starting=true;void(async()=>{
     try{
      const lib=await loadCinema2ThreeLibrary();if(disposed)return
      const group=new lib.THREE.Group()
      // Sequential acquisitions keep partial-load cleanup explicit, including disposal during load.
      for(const id of BACKROOMS_ASSET_IDS){const asset=await assets.acquire(lib,id,execution.lightingEnvironment?.quality??'high');if(disposed){assets.release(asset);release();return}held.push(asset);group.add(asset.scene.clone(true))}
      template=group;library=lib
     }catch(error){release();if(!disposed)fail('BACKROOMS_ASSET_LOAD_FAILED',error)}
    })()}
    if(!bridge&&library&&template){
     const lib=library,model=template
     try{bridge=context.resources.acquire('backrooms:scene','BackroomsThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,lib,[{asset:{id:'backrooms-world',scene:model,animations:[],triangleCount:held.reduce((n,a)=>n+a.triangleCount,0),gpuBytes:held.reduce((n,a)=>n+a.gpuBytes,0),metadata:describeCinema2LoadedModel(model)},node:null,preserveMaterials:true}],{
      hdr:true,strictShaderPreparation:true,
      modelController:{afterVisibility:true,attach:root=>{scene=new BackroomsScene(lib,root)},beforeDraw:(_quality,camera)=>scene?.apply(performance,camera),prepareRender:renderer=>scene?.prepare(renderer),dispose:()=>scene?.dispose()},
     }),value=>{value.dispose();release()})}catch(error){scene?.dispose();release();fail('BACKROOMS_SCENE_BUILD_FAILED',error);return}
    }
    if(bridge){bridge.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentIntensity:0,panelIntensity:0});if(bridge.ready&&!reported){context.resources.reportGpuBytes(bridge.estimateGpuBytes());reported=true}}
   }}]},
   getDiagnostics:()=>[...diagnostics,...(bridge?.getDiagnostics().map(d=>({...d,path:'$.config.asset'}))??[])],
   inspect:()=>({...performance.inspect(),...scene?.inspect(),renderReady:bridge?.ready===true}),
  }
 },
}
