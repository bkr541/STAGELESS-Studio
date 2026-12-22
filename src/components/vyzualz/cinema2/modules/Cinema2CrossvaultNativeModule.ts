import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry, CINEMA2_STAGELESS_LOGO_ASSET_ID } from './three/Cinema2ThreeAssetManifest'
import { Cinema2UserModelSlot } from '../model/Cinema2UserModelSlot'
import type { Cinema2ModuleCreateContext, Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition, Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { CrossvaultScene } from './crossvault/CrossvaultScene'
import { CINEMA2_CROSSVAULT_MODULE_TYPE_ID } from './crossvault/CrossvaultGeometry'
import { CrossvaultPerformance, CROSSVAULT_PRESET_KEY } from './crossvault/CrossvaultPerformance'

type Merge=typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)

export const cinema2CrossvaultNativeModuleDefinition:Readonly<Cinema2ModuleTypeDefinition>={
  typeId:CINEMA2_CROSSVAULT_MODULE_TYPE_ID,version:1,
  create(context:Cinema2ModuleCreateContext){
    const performance=new CrossvaultPerformance(i=>context.randomness.sample('crossvault-pattern-order',i));let library:Cinema2ThreeLibrary|null=null,merge:Merge|null=null,scene:CrossvaultScene|null=null,bridge:Cinema2ThreeSceneBridge|null=null,slot:Cinema2UserModelSlot|null=null
    let defaultAsset:Cinema2ThreeLoadedAsset|null=null
    const releaseDefault=()=>{if(defaultAsset){assets.release(defaultAsset);defaultAsset=null}}
    let starting=false,disposed=false,reported=-1
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    const report=(error:unknown)=>diagnostics.push({code:'CINEMA2_CROSSVAULT_FAILED',message:error instanceof Error?error.message:String(error),path:'$.modules'})
    return {lifecycle:{update(update:Cinema2ModuleUpdateContext){performance.update(update);slot?.select(performance.model)},dispose(){disposed=true;performance.reset();if(getMusicalPerformance()?.score.presetId===CROSSVAULT_PRESET_KEY)publishMusicalPerformance(null);slot?.stop();if(!bridge)releaseDefault()}},render:{providers:[{id:`${context.module.id}:bay`,moduleId:context.module.id,intent:'world' as const,execute(execution){
      if(disposed||diagnostics.length)return
      if(!starting){starting=true;void Promise.all([loadCinema2ThreeLibrary(),import('three/examples/jsm/utils/BufferGeometryUtils.js')]).then(async([value,utils])=>{const asset=await assets.acquire(value,CINEMA2_STAGELESS_LOGO_ASSET_ID,execution.lightingEnvironment?.quality??'high');if(disposed){assets.release(asset);return}defaultAsset=asset;merge=utils.mergeGeometries;library=value}).catch(e=>{if(!disposed)report(e)})}
      if(library&&merge&&!bridge){const lib=library,mergeGeometries=merge,root=new lib.THREE.Group();try{
        bridge=context.resources.acquire('crossvault:scene','CrossvaultThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,lib,[{asset:{id:'crossvault-procedural',scene:root,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(root)},node:null,preserveMaterials:true}],{hdr:true,environmentUrl:quality=>cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID,quality),modelController:{afterVisibility:true,attach:(r,user)=>{if(user)scene?.attachModel(r);else scene=new CrossvaultScene(lib,mergeGeometries,r)},detach:r=>scene?.detachModel(r),beforeDraw:()=>scene?.apply(performance,performance.inputs),prepareRender:renderer=>scene?.prepare(renderer),estimateAdditionalGpuBytes:()=>scene?.estimateAdditionalGpuBytes()??0,dispose:()=>scene?.dispose()}}),value=>{value.dispose();slot?.dispose();slot=null;releaseDefault()})
        slot=new Cinema2UserModelSlot(lib,asset=>bridge?.replaceUserModel(asset?{asset,node:null,preserveMaterials:true,userModel:true}:null),undefined,undefined,defaultAsset);slot.select(performance.model)
      }catch(error){scene?.dispose();releaseDefault();report(error);return}}
      if(bridge){bridge.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentIntensity:performance.n('reflection',.5)});if(bridge.ready){const bytes=bridge.estimateGpuBytes();if(bytes!==reported){reported=bytes;context.resources.reportGpuBytes(bytes)}}}

    }}]},getDiagnostics:()=>{const snapshot=slot?.getSnapshot();return snapshot&&snapshot.status!=='ready'?[...diagnostics,{code:`CINEMA2_USER_MODEL_${snapshot.status.toUpperCase()}`,path:`module.${context.module.id}.userModel`,message:snapshot.message??'Loading the pinned private model…'}]:diagnostics},inspect:()=>({...performance.inspect(),scene:scene?.inspect(),renderReady:bridge?.ready===true,etching:scene?.etching.inspect(),userModel:slot?.getSnapshot(),userModelMaterials:bridge?.inspectUserModelMaterials()})}
  },
}
