import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_INTERFACE_MODULE_TYPE_ID } from './interface/InterfaceDomain'
import { InterfacePerformance } from './interface/InterfacePerformance'
import { InterfaceScene } from './interface/InterfaceScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { cloneCinema2AssetScene } from './three/Cinema2ThreeAnimation'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import type { Object3D } from 'three'

export const INTERFACE_ASSET_ID='cinema2-interface'
const assets=new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry,{idleLimit:0})

export const cinema2InterfaceNativeModuleDefinition:Readonly<Cinema2ModuleTypeDefinition>={
  typeId:CINEMA2_INTERFACE_MODULE_TYPE_ID,version:1,
  validate:module=>module.config?.asset===INTERFACE_ASSET_ID?[]:[{code:'INTERFACE_ASSET_REQUIRED',message:'INTERFACE requires the supplied robot asset.',path:'$.config.asset'}],
  create(context){
    const performance=new InterfacePerformance(i=>context.randomness.sample('interface-pattern-order',i))
    let disposed=false,starting=false,failed=false,reported=-1
    let asset:Cinema2ThreeLoadedAsset|null=null,library:Cinema2ThreeLibrary|null=null,model:Object3D|null=null
    let bridge:Cinema2ThreeSceneBridge|null=null,scene:InterfaceScene|null=null
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    const release=()=>{if(asset){assets.release(asset);asset=null}model=null}
    const fail=(code:string,error:unknown)=>{failed=true;diagnostics.push({code,path:'$.config.asset',message:error instanceof Error?error.message:String(error)})}
    return {
      lifecycle:{update(update){performance.update(update)},dispose(){disposed=true;if(!bridge)release()}},
      render:{providers:[{id:`${context.module.id}:industrial`,moduleId:context.module.id,intent:'world',execute(execution){
        if(disposed||failed)return
        if(!starting){starting=true;void (async()=>{
          let acquired:Cinema2ThreeLoadedAsset|null=null
          try{
            const lib=await loadCinema2ThreeLibrary();if(disposed)return
            acquired=await assets.acquire(lib,INTERFACE_ASSET_ID,execution.lightingEnvironment?.quality??'high')
            if(disposed){assets.release(acquired);return}
            // Clone instance transforms; scene owns its deformable geometry and materials.
            const clone=await cloneCinema2AssetScene(acquired.scene)
            if(disposed){assets.release(acquired);return}
            asset=acquired;model=clone;library=lib;acquired=null
          }catch(error){if(acquired)assets.release(acquired);if(!disposed)fail('INTERFACE_ASSET_LOAD_FAILED',error)}
        })()}
        if(!bridge&&asset&&model&&library){const lib=library,clone=model,root=new lib.THREE.Group()
          try{
            bridge=context.resources.acquire('interface:scene','InterfaceThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,lib,[{asset:{id:'interface-world',scene:root,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(root)},node:null,preserveMaterials:true}],{
              hdr:true,modelController:{afterVisibility:true,attach:r=>{scene=new InterfaceScene(lib,r,clone)},beforeDraw:quality=>scene?.apply(performance,quality),dispose:()=>scene?.dispose()},
            }),value=>{value.dispose();release()})
          }catch(error){scene?.dispose();release();fail('INTERFACE_SCENE_BUILD_FAILED',error);return}
        }
        if(bridge){bridge.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentIntensity:performance.n('reflection',.6)});if(bridge.ready&&reported<0){reported=bridge.estimateGpuBytes();context.resources.reportGpuBytes(reported)}}
      }}]},
      getDiagnostics:()=>[...diagnostics,...(bridge?.getDiagnostics().map(d=>({...d,path:'$.config.asset'}))??[])],
      inspect:()=>({...performance.inspect(),...scene?.inspect(),renderReady:bridge?.ready===true,asset:asset?.id}),
    }
  },
}
