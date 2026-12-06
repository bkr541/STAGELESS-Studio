import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_CRYSTAL_VAULT_MODULE_TYPE_ID } from './crystalVault/CrystalVaultDomain'
import { CrystalVaultPerformance } from './crystalVault/CrystalVaultPerformance'
import { CrystalVaultScene } from './crystalVault/CrystalVaultScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

/** Native content only; the shared bridge owns renderer, camera, lights, HDR target and shader preparation. */
export const cinema2CrystalVaultNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_CRYSTAL_VAULT_MODULE_TYPE_ID, version: 1,
  create(context) {
    const performance=new CrystalVaultPerformance(i=>context.randomness.sample('crystal-vault-pattern-order',i))
    let library:Cinema2ThreeLibrary|null=null,bridge:Cinema2ThreeSceneBridge|null=null,scene:CrystalVaultScene|null=null
    let starting=false,disposed=false,reported=-1
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    return {
      lifecycle:{update(update){performance.update(update)},dispose(){disposed=true}},
      render:{providers:[{id:`${context.module.id}:vault`,moduleId:context.module.id,intent:'world' as const,execute(execution){
        if(disposed||diagnostics.length)return
        if(!starting){starting=true;void loadCinema2ThreeLibrary().then(value=>{if(!disposed)library=value}).catch(error=>{if(!disposed)diagnostics.push({code:'CINEMA2_CRYSTAL_VAULT_LIBRARY',message:String(error),path:'$.modules'})})}
        if(library&&!bridge){
          const lib=library,root=new lib.THREE.Group()
          bridge=context.resources.acquire('crystal-vault:scene','CrystalVaultSharedScene',gl=>new Cinema2ThreeSceneBridge(gl,lib,[{asset:{id:'crystal-vault-native-content',scene:root,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(root)},node:null,preserveMaterials:true}],{
            hdr:true,strictShaderPreparation:true,
            modelController:{attach:r=>{scene=new CrystalVaultScene(lib,r)},beforeDraw:quality=>scene?.apply(performance,quality),prepareRender:(renderer,world)=>scene?.prepareRender(renderer,world),dispose:()=>scene?.dispose()},
          }),value=>value.dispose())
        }
        bridge?.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentIntensity:.16*performance.n('intensity',1)})
        if(bridge?.ready){const bytes=bridge.estimateGpuBytes()+(scene?.estimateAdditionalGpuBytes()??0);if(bytes!==reported){reported=bytes;context.resources.reportGpuBytes(bytes)}}
      }}]},
      getDiagnostics:()=>diagnostics,
      inspect:()=>({...performance.inspect(),...scene?.inspect(),renderReady:bridge?.ready===true}),
    }
  },
}
