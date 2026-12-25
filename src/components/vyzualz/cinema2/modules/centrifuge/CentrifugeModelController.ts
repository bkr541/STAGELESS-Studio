import type * as Three from 'three'
import type {Cinema2ThreeLibrary} from '../three/Cinema2ThreeLibrary'
import {CentrifugePerformance} from './CentrifugePerformance'
import {createCentrifugeEnvironment,type CentrifugeEnvironment} from './CentrifugeEnvironment'
import {CENTRIFUGE_LIGHTING_GLSL,evaluateCentrifugeLight} from './CentrifugeLighting'
import type {Cinema2ModuleUpdateContext,Cinema2ModuleCreateContext} from '../Cinema2ModuleContracts'
import type {Cinema2DispatchedTargetAction} from '../../parameters/Cinema2TargetRuntime'

export class CentrifugeModelController {
 readonly performance:CentrifugePerformance
 private roots=new Set<Three.Object3D>()
 private rotors:Three.Object3D[]=[];private gimbals:Three.Object3D[]=[];private hub:Three.Object3D|null=null
 private readonly uniforms:{cfTime:{value:Three.Vector4};cfControl:{value:Three.Vector4};cfDrops:{value:Float32Array};cfWeights:{value:Float32Array};cfImpulses:{value:Float32Array};cfDropIntensity:{value:number};cfSilence:{value:number};cfColor:{value:Three.Color}}
 private spills:Three.PointLight[]=[]
 private environments=new Map<Three.Object3D,CentrifugeEnvironment>()
 private emitterCount=0;private badAttributes=0
 constructor(private library:Cinema2ThreeLibrary,context:Pick<Cinema2ModuleCreateContext,'randomness'>){
  this.performance=new CentrifugePerformance(i=>context.randomness.sample('centrifuge-program-order',i))
  const T=library.THREE,p=this.performance
  this.uniforms={cfTime:{value:new T.Vector4()},cfControl:{value:new T.Vector4()},cfDrops:{value:p.dropAges},cfWeights:{value:p.weights},cfImpulses:{value:p.impulses},cfDropIntensity:{value:1},cfSilence:{value:0},cfColor:{value:new T.Color()}}
 }
 attach(root:Three.Object3D){
  this.roots.add(root)
  for(const name of ['outer','middle','inner']){const rotor=root.getObjectByName(`centrifuge-ring-${name}`),gimbal=root.getObjectByName(`centrifuge-gimbal-${name}`);if(rotor&&gimbal){this.rotors.push(rotor);this.gimbals.push(gimbal)}}
  this.hub=root.getObjectByName('centrifuge-hub')??null
  // The room modelled into the machine file is replaced by the test pit built in code. It is added before the material pass
  // below, so the pit's light strips run the same musical programs as the machine.
  const room=root.getObjectByName('centrifuge-room')
  if(room&&!this.environments.has(root)){const environment=createCentrifugeEnvironment(this.library);room.visible=false;root.add(environment.group);this.environments.set(root,environment)}
  // Keep the existing three-light quality budget; attach the first two to
  // actual moving geometry so energy follows the hub and foreground ring.
  const outer=root.getObjectByName('centrifuge-ring-outer')
  const spillSpecs=[{parent:this.hub??root,position:this.hub?[0,0,.85]:[0,5.6,2.1]},{parent:outer??root,position:outer?[0,3.9,.85]:[3,5.6,2.6]},{parent:root,position:[0,.75,2.0]}]
  for(const [i,{parent,position}] of spillSpecs.entries()){const light=new this.library.THREE.PointLight(0xffffff,0,8,2);light.name=`centrifuge-local-spill-${i}`;light.position.set(position[0]!,position[1]!,position[2]!);parent.add(light);this.spills.push(light)}
  const authoredMaterials=new Set<Three.Material>()
  root.traverse(object=>{
   const mesh=object as Three.Mesh;if(!mesh.isMesh)return
   const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material]
   for(const material of materials){const m=material as Three.MeshStandardMaterial
    if(m.name!=='energy'&&m.name!=='utility'){
     if(!authoredMaterials.has(m)&&['titanium','steel','chrome','bolts'].includes(m.name)){
      authoredMaterials.add(m)
      const previous=m.onBeforeCompile
      m.onBeforeCompile=(shader,renderer)=>{
       previous.call(m,shader,renderer)
       shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vCfMetalUv;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCfMetalUv=uv;')
       shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vCfMetalUv;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        // Low-amplitude directional machining grain, filtered at distance.
        float cfGrainPhase=vCfMetalUv.y*280.0+sin(vCfMetalUv.x*43.0)*.8;
        float cfGrain=sin(cfGrainPhase)*(1.0-smoothstep(.4,2.0,fwidth(cfGrainPhase)));
        float cfMottle=sin(vCfMetalUv.x*37.0+vCfMetalUv.y*13.0)*sin(vCfMetalUv.y*23.0);
        roughnessFactor=clamp(roughnessFactor+cfGrain*.025+cfMottle*.035,.12,.85);
        diffuseColor.rgb*=1.0+cfGrain*.018+cfMottle*.025;
       `)
      }
      m.customProgramCacheKey=()=> 'centrifuge-machined-metal-v2';m.needsUpdate=true
     }
     continue
    }
    if(!mesh.geometry.getAttribute('_centrifuge')){this.badAttributes++;continue}
    this.emitterCount++
    if(authoredMaterials.has(m))continue
    authoredMaterials.add(m)
    const previous=m.onBeforeCompile
    m.onBeforeCompile=(shader,renderer)=>{
     previous.call(m,shader,renderer);Object.assign(shader.uniforms,this.uniforms)
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 _centrifuge;varying vec4 vCentrifuge;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCentrifuge=_centrifuge;')
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+CENTRIFUGE_LIGHTING_GLSL).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float level=cfLight(vCentrifuge.y,vCentrifuge.z,vCentrifuge.w);
      bool utility=vCentrifuge.x<-.5;
      bool core=abs(vCentrifuge.y)<.1&&abs(vCentrifuge.w-.03125)<.0001;
      vec3 energy=mix(cfColor,vec3(1.),core?.88:.16);
      // Neutral architectural lights remain white and readable at rest.
      totalEmissiveRadiance=utility?vec3(.91,.95,1.)*(1.9+min(level,1.5)*.65):energy*level*(core?15.0:7.5);
     `)
    }
    m.customProgramCacheKey=()=> 'centrifuge-local-topology-v2';m.needsUpdate=true
   }
  })
 }
 update(context:Cinema2ModuleUpdateContext){this.performance.update(context)}
 handleAction(action:string,event:Readonly<Cinema2DispatchedTargetAction>){this.performance.handleAction(action,event)}
 beforeDraw(quality:import('../../contracts/Cinema2NativePresetManifest').Cinema2RenderQualityLevel){
  const p=this.performance,u=this.uniforms
  u.cfTime.value.set(p.beat,p.energy,p.build*p.master,p.vocal)
  u.cfControl.value.set(p.master,p.density,p.width,p.flicker)
  u.cfDropIntensity.value=p.dropIntensity;u.cfSilence.value=p.silence
  const c=p.energyColor;u.cfColor.value.setRGB(c[0]??0,c[1]??1,c[2]??.7,this.library.THREE.SRGBColorSpace)
  for(let i=0;i<this.spills.length;i++){const light=this.spills[i]!;light.visible=quality==='high'||quality==='medium'&&i!==1||i===2;light.color.copy(u.cfColor.value);light.intensity=Math.min(18,2.2+evaluateCentrifugeLight(p,i===0?0:i===1?3:6,.2+i*.3,.3+i*.2)*10)}
  for(let i=0;i<this.rotors.length;i++){this.rotors[i]!.rotation.z=p.angles[i]!;const g=this.gimbals[i]!;g.rotation.set(i===1?p.tilts[i]!:0,i!==1?p.tilts[i]!:0,0)}
  if(this.hub)this.hub.rotation.z=p.angles[2]!*.42
  for(const environment of this.environments.values()){environment.setTime(p.beat);for(const part of environment.detail)part.visible=quality!=='low'}
 }
 detach(root:Three.Object3D){
  this.roots.delete(root)
  this.environments.get(root)?.dispose();this.environments.delete(root)
  this.spills=this.spills.filter(light=>{let node:Three.Object3D|null=light;while(node&&node!==root)node=node.parent;if(node===root){light.removeFromParent();light.shadow.dispose();return false}return true})
  this.rotors=[];this.gimbals=[];this.hub=null
 }
 dispose(){for(const environment of this.environments.values())environment.dispose();this.environments.clear();for(const light of this.spills){light.removeFromParent();light.shadow.dispose()}this.spills=[];this.roots.clear();this.rotors=[];this.gimbals=[];this.hub=null;this.performance.reset()}
 getDiagnostics(){return this.badAttributes?[{code:'CINEMA2_CENTRIFUGE_ATTRIBUTES',message:'Emitter geometry lacks required _CENTRIFUGE attributes.'}]:[]}
 inspect(){return {...this.performance.inspect(),rotorCount:this.rotors.length,gimbalCount:this.gimbals.length,emitterMeshes:this.emitterCount,invalidEmitterMeshes:this.badAttributes}}
}
