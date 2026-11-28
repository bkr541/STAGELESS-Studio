import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_TRUNK_RATTLE_MODULE_TYPE_ID } from './trunkRattle/TrunkRattleDomain'
import { TrunkRattlePerformance } from './trunkRattle/TrunkRattlePerformance'
import { TrunkRattleScene } from './trunkRattle/TrunkRattleScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const cinema2TrunkRattleNativeModuleDefinition:Readonly<Cinema2ModuleTypeDefinition>={
  typeId:CINEMA2_TRUNK_RATTLE_MODULE_TYPE_ID,version:1,
  create(context){
    const performance=new TrunkRattlePerformance(i=>context.randomness.sample('trunk-rattle-pattern-order',i))
    let disposed=false,starting=false,failed=false,reported=-1
    let library:Cinema2ThreeLibrary|null=null,bridge:Cinema2ThreeSceneBridge|null=null,scene:TrunkRattleScene|null=null
    const diagnostics:Cinema2ModuleDiagnostic[]=[]
    const fail=(error:unknown)=>{failed=true;diagnostics.push({code:'TRUNK_RATTLE_SCENE_FAILED',path:'$.config',message:error instanceof Error?error.message:String(error)})}
    return {
      lifecycle:{update(update){performance.update(update)},dispose(){disposed=true}},
      render:{providers:[{id:`${context.module.id}:speaker-wall`,moduleId:context.module.id,intent:'world',execute(execution){
        if(disposed||failed)return
        if(!starting){starting=true;void loadCinema2ThreeLibrary().then(lib=>{if(!disposed)library=lib}).catch(error=>{if(!disposed)fail(error)})}
        if(!bridge&&library){const lib=library,root=new lib.THREE.Group()
          try{
            bridge=context.resources.acquire('trunk-rattle:scene','TrunkRattleThreeScene',gl=>new Cinema2ThreeSceneBridge(gl,lib,[{asset:{id:'trunk-rattle-procedural',scene:root,animations:[],triangleCount:0,gpuBytes:0,metadata:describeCinema2LoadedModel(root)},node:null,preserveMaterials:true}],{
              hdr:true,modelController:{afterVisibility:true,attach:r=>{scene=new TrunkRattleScene(lib,r)},beforeDraw:quality=>scene?.apply(performance,quality),estimateAdditionalGpuBytes:()=>scene?.estimateGpuBytes()??0,dispose:()=>scene?.dispose()},
            }),value=>value.dispose())
          }catch(error){scene?.dispose();fail(error);return}
        }
        if(bridge){bridge.draw(execution,{...CINEMA2_THREE_DEFAULT_OVERRIDES,environmentIntensity:performance.n('reflection',.6)*.30});if(bridge.ready&&reported<0){reported=bridge.estimateGpuBytes();context.resources.reportGpuBytes(reported)}}
      }}]},
      getDiagnostics:()=>[...diagnostics,...(bridge?.getDiagnostics().map(d=>({...d,path:'$.config'}))??[])],
      inspect:()=>({...performance.inspect(),...scene?.inspect(),renderReady:bridge?.ready===true}),
    }
  },
}
