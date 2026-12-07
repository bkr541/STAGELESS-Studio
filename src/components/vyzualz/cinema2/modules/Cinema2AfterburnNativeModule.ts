import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2AfterburnPerformance } from './afterburn/Cinema2AfterburnPerformance'
import { Cinema2AfterburnScene, loadAfterburnFont } from './afterburn/Cinema2AfterburnScene'
import { loadCinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
export const CINEMA2_AFTERBURN_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('afterburn-native')
export const cinema2AfterburnNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId:CINEMA2_AFTERBURN_MODULE_TYPE_ID,version:1,
  create(context) {
    const performance = new Cinema2AfterburnPerformance(i=>context.randomness.sample('afterburn-pattern-order',i))
    let setup: {library: Awaited<ReturnType<typeof loadCinema2ThreeLibrary>>;font:Awaited<ReturnType<typeof loadAfterburnFont>>}|null=null
    let content:Cinema2AfterburnScene|null=null,bridge:Cinema2ThreeSceneBridge|null=null,starting=false,disposed=false,revision=-1
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    const report=(error:unknown)=>diagnostics.push({code:'CINEMA2_AFTERBURN_SCENE_FAILED',message:error instanceof Error?error.message:String(error),path:`module.${context.module.id}`})
    return {
      lifecycle:{update:update=>performance.update(update),dispose(){disposed=true;performance.reset()}},
      render:{providers:[{id:`${context.module.id}:thermal-type`,moduleId:context.module.id,intent:'world',execute(execution){
        if(disposed||diagnostics.length)return
        if(!starting){starting=true;void Promise.all([loadCinema2ThreeLibrary(),loadAfterburnFont()]).then(([library,font])=>{if(!disposed)setup={library,font}}).catch(e=>{if(!disposed)report(e)})}
        if(setup&&!bridge){
          const {library,font}=setup,scene=new library.THREE.Group()
          try{bridge=context.resources.acquire('afterburn:scene','AfterburnThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,library,[{asset:{id:'afterburn-procedural',scene,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(scene)},node:null,preserveMaterials:true}],{
            hdr:true,strictShaderPreparation:true,modelController:{
              attach:root=>{content=new Cinema2AfterburnScene(library,root,font)},
              beforeDraw:quality=>content?.apply(performance,quality),
              dispose:()=>content?.dispose(),
              estimateAdditionalGpuBytes:()=>content?.estimateAdditionalGpuBytes()??0,
            },
          }),value=>value.dispose())}catch(e){content?.dispose();report(e);return}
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
