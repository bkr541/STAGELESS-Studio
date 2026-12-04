import type * as T from 'three';
import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest';
import { createCinema2ThreeSceneModuleDefinition } from './Cinema2ThreeSceneModule';
import { Cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetRegistry';
import type { Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary';
import type { Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts';
import { Cinema2BeatClock } from './Cinema2BeatClock';
import { HeadcasePerformance, type HeadcaseField } from './headcase/HeadcasePerformance';
import { HeadcaseEnergy } from './headcase/HeadcaseEnergy';
import { HeadcaseEnvironment } from './headcase/HeadcaseEnvironment';
export const CINEMA2_HEADCASE_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('headcase-native');
export const headcaseAssetRegistry = new Cinema2ThreeAssetRegistry();
headcaseAssetRegistry.register({ id:'headcase-skull-review',url:'/cinema2/models/headcase-skull.glb',compression:'none',license:'CC-BY-NC-ND-4.0. Owner-supplied for local review; distribution clearance remains separate.',attribution:'Visible Interactive Human - Exploding skull, WitmerLab at Ohio University. https://sketchfab.com/3d-models/visible-interactive-human-exploding-skull-252887e2e755427c90d9e3d0c6d3025f' });
type Fragment={node:T.Object3D;original:T.Vector3;rotation:T.Quaternion;closed:T.Vector3;anchor:T.Vector3;end:T.Vector3;track:T.Interpolant|null;weight:number;amount:number;velocity:number};
export class Cinema2HeadcaseController {
 private rig:T.Group|null=null;
 private normalized:T.Group|null=null;
 private fragments:Fragment[]=[];
 private owned:T.MeshPhysicalMaterial[]=[];
 private originals=new Map<T.Mesh,T.Material|T.Material[]>();
 private source:T.Object3D[]=[];
 private root:T.Object3D|null=null;
 private clock=new Cinema2BeatClock();
 private performance=new HeadcasePerformance();
 private field:HeadcaseField|null=null;
 private params:Cinema2ModuleUpdateContext['parameters']|null=null;
 private time=0;private delta=0;private previousTime:number|null=null;private timestamp:number|null=null;private identity='';
 private center:T.Vector3;private zero:T.Vector3;private endpoints:T.Vector3[]=[];
 private energy:HeadcaseEnergy|null=null;
 private environment:HeadcaseEnvironment|null=null;
 private clipDuration=0;
 private authored=false;
 constructor(private library:Cinema2ThreeLibrary){this.center=new library.THREE.Vector3();this.zero=new library.THREE.Vector3();}
 attach(root:T.Object3D,_userModel?:boolean,animations:readonly T.AnimationClip[]=[]):void{
  const {THREE}=this.library;this.root=root;this.source=[...root.children];
  const clip=animations.find(a=>a.tracks.some(t=>t.name.endsWith('.position')));
  const targets: {node:T.Object3D;track:T.Interpolant|null}[]=[];
  if(clip){
   this.clipDuration=clip.duration;this.authored=true;
   for(const track of clip.tracks){
    const path=THREE.PropertyBinding.parseTrackName(track.name);
    const node=THREE.PropertyBinding.findNode(root,path.nodeName) as T.Object3D|null;
    if(!node||path.propertyName!=='position')continue;
    const interpolant=(track as T.KeyframeTrack&{createInterpolant():T.Interpolant}).createInterpolant();
    targets.push({node,track:interpolant});
   }
  }else root.traverse(node=>{if((node as T.Mesh).isMesh)targets.push({node,track:null});});
  // Snapshot originals before sampling the authoritative assembled pose.
  for(const {node,track} of targets){
   const original=node.position.clone(),rotation=node.quaternion.clone();
   if(track)node.position.fromArray(track.evaluate(0));
   this.fragments.push({node,original,rotation,closed:node.position.clone(),anchor:new THREE.Vector3(),end:new THREE.Vector3(),track,weight:1,amount:0,velocity:0});
  }
  root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());bounds.getCenter(this.center);
  for(const f of this.fragments){
   const box=new THREE.Box3().setFromObject(f.node),boneSize=box.getSize(new THREE.Vector3());
   box.getCenter(f.anchor);f.node.worldToLocal(f.anchor);f.weight=Math.max(.2,Math.min(1,boneSize.length()/size.length()*3));
  }
  this.rig=new THREE.Group();this.rig.name='headcase-skull-motion';this.normalized=new THREE.Group();
  const scale=3.8/Math.max(.001,size.y);this.normalized.scale.setScalar(scale);this.normalized.position.copy(this.center).multiplyScalar(-scale);
  this.rig.add(this.normalized);root.add(this.rig);for(const node of this.source)this.normalized.add(node);
  const looks=[{color:0x8996a5,metalness:.96,roughness:.25},{color:0xc2cbd3,metalness:1,roughness:.18},{color:0x20252b,metalness:.9,roughness:.34}];
  this.owned=looks.map((look,i)=>{const m=new THREE.MeshPhysicalMaterial({...look,clearcoat:.2,clearcoatRoughness:.22});m.name=['headcase-polished-titanium','headcase-liquid-chrome','headcase-graphite-chrome'][i]!;return m;});
  this.normalized.traverse(node=>{const mesh=node as T.Mesh;if(!mesh.isMesh)return;this.originals.set(mesh,mesh.material);mesh.material=this.owned[/teeth|mandible/i.test(mesh.name)?1:0]!;});
  this.endpoints=this.fragments.map(f=>f.end);
  this.energy=new HeadcaseEnergy(this.library,this.fragments.length);this.rig.add(this.energy.group);
  this.environment=new HeadcaseEnvironment(this.library);this.rig.add(this.environment.group);
 }
 update({frame,parameters}:Cinema2ModuleUpdateContext):void{
  this.params=parameters;const time=frame.audio?.upstream.timeSec??frame.transport?.timeSec??frame.elapsedTimeSec;
  const identity=JSON.stringify([frame.contextGeneration,frame.transport?.trackId,frame.audio?.discontinuity.generation]);
  const reset=identity!==this.identity||(this.previousTime!=null&&Math.abs(time-this.previousTime)>Math.max(1,frame.deltaTimeSec*4));
  if(reset)this.clock.reset();
  const delta=frame.transport?.sourcePresent?frame.deltaTimeSec:this.timestamp==null?0:Math.min(.1,Math.max(0,(frame.timestampMs-this.timestamp)/1000));
  const active=!frame.transport?.paused&&(!frame.transport?.sourcePresent||frame.transport.animationActive!==false);
  this.timestamp=frame.timestampMs;
  this.time=this.clock.update({...frame,elapsedTimeSec:time,deltaTimeSec:active?delta:0,...(frame.transport?{transport:{...frame.transport,animationActive:active}}:{})},parameters.get('bpmSync')!==false).beats/2;
  this.delta=active?delta*this.number('speed',.7,0,2):0;
  this.field=this.performance.update({frame,parameters},this.time*2*this.number('speed',.7,0,2),this.delta,reset);
  if(reset)for(const f of this.fragments){f.velocity=0;f.amount=0;f.node.position.copy(f.closed);f.node.quaternion.copy(f.rotation);}
  this.previousTime=time;this.identity=identity;
 }
 beforeDraw():void{
  if(!this.rig||!this.field)return;
  const time=this.time*this.number('speed',.7,0,2),motion=this.number('fragmentMotion',1,0,2),spread=this.number('spread',1.08,.6,2),field=this.field;
  this.rig.rotation.set(.035*Math.sin(time*.22),.12*Math.sin(time*.18),.018*Math.sin(time*.13));this.rig.position.y=.04*Math.sin(time*.35);
  for(const [index,f]of this.fragments.entries()){
   const delay=field.recall>0?(1-f.weight)*.06:0,target=field.blast<.001?0:Math.max(0,Math.min(1,field.blast-delay))*Math.min(1,motion);
   const dt=Math.min(.05,this.delta),k=(field.recall>.1?38:26)/(.5+f.weight),damping=2*Math.sqrt(k)*.96;
   if(dt>0){f.velocity+=((target-f.amount)*k-f.velocity*damping)*dt;f.amount=Math.max(0,Math.min(1.01,f.amount+f.velocity*dt));}
   if(target===0&&f.amount<.001&&Math.abs(f.velocity)<.003){f.amount=0;f.velocity=0;}
   if(f.track){
    // Clip 0 is the exact authored assembly; clip midpoint is the authored exploded pose.
    const sample=Math.min(1,f.amount*spread)*this.clipDuration*.5;
    f.node.position.fromArray(f.track.evaluate(sample));
   }else f.node.position.copy(f.closed);
   if(f.amount>0){
    const jitter=f.amount*.003*field.turbulence*(1.2-f.weight);
    f.node.position.x+=Math.sin(time*2+index)*jitter;
    f.node.position.y+=Math.cos(time*1.7+index)*jitter;
   }
   // The source's bones rotate around authored hierarchy pivots; no reparenting of anatomy.
   f.node.quaternion.copy(f.rotation);
  }
  this.rig.updateMatrixWorld(true);
  for(const f of this.fragments){f.end.copy(f.anchor);f.node.localToWorld(f.end);this.rig.worldToLocal(f.end);}
  const energyColor=this.params?.get('energyColor');
  this.energy?.update(time,this.number('energyIntensity',1,0,3),this.endpoints,this.zero,1,Array.isArray(energyColor)?energyColor.map(Number):[0,.85,1],field,{blue:this.params?.get('energyBlue'),nucleus:this.params?.get('nucleus'),filaments:this.params?.get('filaments')});
  this.environment?.update(time,field,{
   containment:this.params?.get('containmentRings')===false?0:1,scale:this.number('chamberScale',1,.65,1.5),
   magnetism:this.number('magneticField',1,0,2),storm:this.number('electricalStorm',1,0,2),intensity:this.number('energyIntensity',1,0,3),
   reflection:this.number('reflection',.9,0,3),roughness:this.number('roughness',.25,.1,.7),
   metal:this.color('titanium',[.5,.53,.57]),cyan:this.color('energyColor',[0,.85,1]),blue:this.color('energyBlue',[0,.48,1]),white:this.color('filaments',[.65,.96,1]),
  });
  this.owned.forEach((m,i)=>{const color=this.params?.get(['titanium','chrome','gunmetal'][i]!);if(Array.isArray(color))m.color.setRGB(Number(color[0]),Number(color[1]),Number(color[2]),this.library.THREE.SRGBColorSpace);m.roughness=Math.min(.7,this.number('roughness',.25,.1,.7)*(i===1?.72:i===2?1.35:1));m.envMapIntensity=this.number('reflection',.9,0,3);m.envMapRotation.y=time*.035;});
 }
 prepareRender(_renderer:T.WebGLRenderer,scene:T.Scene):void{for(const material of this.owned)material.envMap=scene.environment;this.environment?.prepareRender(scene);}
 private color(name:string,fallback:readonly number[]):readonly number[]{const value=this.params?.get(name);return Array.isArray(value)?value as number[]:fallback;}
 private number(name:string,fallback:number,min:number,max:number){const value=this.params?.get(name);return typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;}
 inspect(){return{time:this.time,pattern:this.field?.pattern,assemblyVerified:this.authored,sourceAnimationDuration:this.clipDuration,energy:this.energy?.inspect(),environment:this.environment?.inspect(),fragments:this.fragments.length,materials:this.owned.map(m=>({name:m.name,metalness:m.metalness,roughness:m.roughness})),skullRotation:this.rig?.rotation.toArray(),fragmentPositions:this.fragments.map(f=>f.node.position.toArray()),fragmentAmounts:this.fragments.map(f=>f.amount),fragmentNames:this.fragments.map(f=>f.node.name)};}
 dispose():void{
  this.energy?.dispose();this.energy=null;this.endpoints=[];
  this.environment?.dispose();this.environment=null;
  for(const f of this.fragments){f.node.position.copy(f.original);f.node.quaternion.copy(f.rotation);}
  for(const[mesh,material]of this.originals)mesh.material=material;
  if(this.root)for(const node of this.source)this.root.add(node);
  this.rig?.removeFromParent();this.owned.forEach(m=>m.dispose());this.fragments=[];this.originals.clear();this.owned=[];this.source=[];this.root=null;this.rig=null;this.normalized=null;this.clock.reset();
 }
}
export const cinema2HeadcaseModuleDefinition=createCinema2ThreeSceneModuleDefinition({typeId:CINEMA2_HEADCASE_MODULE_TYPE_ID,registry:headcaseAssetRegistry,resourceKey:'headcase-review:bridge',createModelController:library=>new Cinema2HeadcaseController(library)});
