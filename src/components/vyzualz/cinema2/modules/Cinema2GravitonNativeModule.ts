import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2GravitonPerformance } from './graviton/Cinema2GravitonPerformance'
import { Cinema2GravitonScene, loadGravitonAssets } from './graviton/Cinema2GravitonScene'
import { loadCinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
export const CINEMA2_GRAVITON_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('graviton-native')
export const cinema2GravitonNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId:CINEMA2_GRAVITON_MODULE_TYPE_ID,version:1,
  create(context) {
    const performance = new Cinema2GravitonPerformance(i=>context.randomness.sample('graviton-pattern-order',i))
    let setup: {library: Awaited<ReturnType<typeof loadCinema2ThreeLibrary>>;assets:Awaited<ReturnType<typeof loadGravitonAssets>>}|null=null
    let owned: Awaited<ReturnType<typeof loadGravitonAssets>> | null = null
    let content:Cinema2GravitonScene|null=null,bridge:Cinema2ThreeSceneBridge|null=null,starting=false,disposed=false,revision=-1
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    const report=(error:unknown)=>diagnostics.push({code:'CINEMA2_GRAVITON_SCENE_FAILED',message:error instanceof Error?error.message:String(error),path:`module.${context.module.id}`})
    return {
      lifecycle:{update:update=>performance.update(update),dispose(){disposed=true;performance.reset();for(const texture of owned?.textures??[])texture.dispose();owned=null}},
      render:{providers:[{id:`${context.module.id}:orbital-type`,moduleId:context.module.id,intent:'world',execute(execution){
        if(disposed||diagnostics.length)return
        if(!starting){starting=true;void loadCinema2ThreeLibrary().then(async library=>{const assets=await loadGravitonAssets(library);if(disposed){for(const t of assets.textures)t.dispose()}else{owned=assets;setup={library,assets}}}).catch(e=>{if(!disposed)report(e)})}
        if(setup&&!bridge){
          const {library,assets}=setup,scene=new library.THREE.Group()
          try{bridge=context.resources.acquire('graviton:scene','GravitonThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,library,[{asset:{id:'graviton-procedural',scene,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(scene)},node:null,preserveMaterials:true}],{
            hdr:true,strictShaderPreparation:true,environmentUrl:quality=>`/cinema2/environments/studio-neutral-${quality==='low'?512:1024}.hdr`,modelController:{
              attach:root=>{content=new Cinema2GravitonScene(library,root,assets)},
              beforeDraw:quality=>content?.apply(performance,quality),
              dispose:()=>content?.dispose(),
              estimateAdditionalGpuBytes:()=>content?.estimateGpuBytes()??0,
            },
          }),value=>value.dispose())}catch(e){content?.dispose();report(e);return}
        }
        if(bridge){
          bridge.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentRotation:24,environmentIntensity:.8+performance.n('reflection',.25)*performance.n('metallicReflection',.48)*3})
          if(content&&revision!==content.rebuilds){revision=content.rebuilds;context.resources.reportGpuBytes(bridge.estimateGpuBytes())}
        }
      }}]},
      getDiagnostics:()=>[...diagnostics,...(content?.replacementCount?[{code:'CINEMA2_GRAVITON_FONT_FALLBACK',message:`${content.replacementCount} unsupported font glyphs use the bundled Anton fallback (or ?).`,path:`module.${context.module.id}.text`}]:[]),...(content?.truncated?[{code:'CINEMA2_GRAVITON_TEXT_TRUNCATED',message:'GRAVITON displays the first 64 Unicode characters.',path:`module.${context.module.id}.text`}]:[])],
      inspect:()=>({...performance.inspect(),...content?.inspect(),renderReady:bridge?.ready===true,loading:starting&&!bridge}),
    }
  },
}
