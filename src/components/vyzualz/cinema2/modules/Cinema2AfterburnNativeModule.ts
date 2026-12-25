import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2AfterburnPerformance } from './afterburn/Cinema2AfterburnPerformance'
import { Cinema2AfterburnScene, loadAfterburnFont } from './afterburn/Cinema2AfterburnScene'
import { loadCinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { AFTERBURN_LAVA_ASSET_ID } from './afterburn/Cinema2AfterburnLava'
import { cloneCinema2AssetScene } from './three/Cinema2ThreeAnimation'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)
export const CINEMA2_AFTERBURN_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('afterburn-native')
export const cinema2AfterburnNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId:CINEMA2_AFTERBURN_MODULE_TYPE_ID,version:1,
  create(context) {
    const performance = new Cinema2AfterburnPerformance(i=>context.randomness.sample('afterburn-pattern-order',i))
    let setup: {library: Awaited<ReturnType<typeof loadCinema2ThreeLibrary>>;font:Awaited<ReturnType<typeof loadAfterburnFont>>;lava:import('three').Object3D}|null=null
    let held:Cinema2ThreeLoadedAsset|null=null
    const release=()=>{if(held)assets.release(held);held=null;setup=null}
    let content:Cinema2AfterburnScene|null=null,bridge:Cinema2ThreeSceneBridge|null=null,starting=false,disposed=false,revision=-1
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    const report=(error:unknown)=>diagnostics.push({code:'CINEMA2_AFTERBURN_SCENE_FAILED',message:error instanceof Error?error.message:String(error),path:`module.${context.module.id}`})
    return {
      lifecycle:{update:update=>performance.update(update),dispose(){disposed=true;performance.reset();if(!bridge)release()}},
      render:{providers:[{id:`${context.module.id}:thermal-type`,moduleId:context.module.id,intent:'world',execute(execution){
        if(disposed||diagnostics.length)return
        if(!starting){
          starting=true
          const quality=execution.lightingEnvironment?.quality??'high'
          void(async()=>{
            const [library,font]=await Promise.all([loadCinema2ThreeLibrary(),loadAfterburnFont()])
            if(disposed)return
            held=await assets.acquire(library,AFTERBURN_LAVA_ASSET_ID,quality)
            const lava=await cloneCinema2AssetScene(held.scene)
            if(disposed)release();else setup={library,font,lava}
          })().catch(e=>{release();if(!disposed)report(e)})
        }
        if(setup&&!bridge){
          const {library,font,lava}=setup,scene=new library.THREE.Group()
          try{bridge=context.resources.acquire('afterburn:scene','AfterburnThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,library,[{asset:{id:'afterburn-procedural',scene,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(scene)},node:null,preserveMaterials:true}],{
            hdr:true,strictShaderPreparation:true,modelController:{
              attach:root=>{content=new Cinema2AfterburnScene(library,root,font,lava)},
              beforeDraw:quality=>content?.apply(performance,quality),
              dispose:()=>content?.dispose(),
              estimateAdditionalGpuBytes:()=>content?.estimateAdditionalGpuBytes()??0,
            },
          }),value=>{value.dispose();release()})}catch(e){content?.dispose();release();report(e);return}
        }
        if(bridge){
          bridge.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentIntensity:.06+performance.n('reflection',.34)*.55})
          if(content&&revision!==content.rebuilds){revision=content.rebuilds;context.resources.reportGpuBytes(bridge.estimateGpuBytes())}
        }
      }}]},
      getDiagnostics:()=>[...diagnostics,...(content?.replacementCount?[{code:'CINEMA2_AFTERBURN_FONT_FALLBACK',message:`${content.replacementCount} unsupported font glyphs use the bundled Anton fallback (or ?).`,path:`module.${context.module.id}.text`}]:[]),...(content?.truncated?[{code:'CINEMA2_AFTERBURN_TEXT_TRUNCATED',message:'AFTERBURN displays the first 64 Unicode characters.',path:`module.${context.module.id}.text`}]:[])],
      inspect:()=>({...performance.inspect(),...content?.inspect(),renderReady:bridge?.ready===true,loading:starting&&!bridge}),
    }
  },
}
