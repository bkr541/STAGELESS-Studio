import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { LilBoyPerformance } from './LilBoyPerformance'
import { LilBoySentinelLasers, type LilBoyWorldCamera } from './LilBoySentinelLasers'

type Point=readonly [number,number]
interface Sentinel {root:Three.Group;actor:Three.Group;bezel:Three.Object3D;core:Three.MeshBasicMaterial;jet:Three.MeshBasicMaterial;highlight:Three.MeshBasicMaterial;led:Three.MeshBasicMaterial;halo:Three.ShaderMaterial;source:Three.PointLight;side:number}
export interface LilBoySentinelMaterials {body:Three.Material;trim:Three.Material;armor:Three.Material}
const TAU=Math.PI*2
const polygon=(radius:number,count=8):Point[]=>Array.from({length:count},(_,i)=>{const a=Math.PI/8+i*TAU/count;return[Math.cos(a)*radius,Math.sin(a)*radius]as const})

/** Original scene content, sharing the preset's existing material identity and musical phase. */
export class LilBoySentinels {
 private readonly geometry=new Set<Three.BufferGeometry>();private readonly materials=new Set<Three.Material>();private readonly sentinels:Sentinel[]=[]
 private readonly lasers:LilBoySentinelLasers;private readonly origin:Three.Vector3;private readonly identity:Three.Quaternion;private readonly aimRotation:Three.Quaternion;private readonly target:Three.Vector3
 private readonly tint:Three.Color;private readonly white:Three.Color;private disposed=false
 constructor(private readonly lib:Cinema2ThreeLibrary,parent:Three.Object3D,shared:LilBoySentinelMaterials){
  const T=lib.THREE;this.tint=new T.Color();this.white=new T.Color(1,1,1);this.origin=new T.Vector3();this.identity=new T.Quaternion();this.aimRotation=new T.Quaternion();this.target=new T.Vector3();this.lasers=new LilBoySentinelLasers(lib,parent)
  const shape=(outline:readonly Point[],holes:readonly (readonly Point[])[]=[])=>{const s=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));for(const hole of holes)s.holes.push(new T.Path(hole.map(([x,y])=>new T.Vector2(x,y))));return s}
  const slab=(outline:readonly Point[],depth:number,bevel=.04,holes:readonly (readonly Point[])[]=[])=>{const g=new T.ExtrudeGeometry(shape(outline,holes),{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:1});g.translate(0,0,-depth/2);return this.geo(g)}
  const bodyGeo=slab(polygon(.96),.48,.055,[polygon(.51)])
  const bezelGeo=slab(polygon(.69),.14,.035,[polygon(.48)])
  const plateGeo=slab([[.68,.15],[1.18,.4],[.82,1.05],[.53,.70]],.24,.045)
  const topGeo=slab([[-.48,0],[.48,0],[.36,.38],[-.36,.38]],.34,.035)
  const sideGeo=slab([[-.16,-.35],[.16,-.28],[.16,.28],[-.16,.35]],.30,.025)
  const coreGeo=this.geo(new T.CylinderGeometry(.30,.34,.15,8));coreGeo.rotateX(Math.PI/2)
  const highlightGeo=this.geo(new T.CircleGeometry(.19,8)),backGeo=this.geo(new T.CircleGeometry(.54,8))
  const unitBox=this.geo(new T.BoxGeometry(1,1,1)),neckGeo=this.geo(new T.CylinderGeometry(.24,.27,.20,12))
  const cuffGeo=this.geo(new T.TorusGeometry(.255,.015,6,48))
  const jetGeo=this.geo(new T.ConeGeometry(.23,.58,8));jetGeo.rotateX(Math.PI);jetGeo.translate(0,-.29,0)
  const innerJetGeo=this.geo(new T.ConeGeometry(.12,.48,8));innerJetGeo.rotateX(Math.PI);innerJetGeo.translate(0,-.24,0)
  const padGeo=this.geo(new T.CylinderGeometry(1.24,1.30,.055,48)),padRingGeo=this.geo(new T.TorusGeometry(.99,.018,6,96))
  const outerPadGeo=this.geo(new T.TorusGeometry(1.21,.018,6,96)),haloGeo=this.geo(new T.PlaneGeometry(1.35,1.35))
  const cavity=this.mat(new T.MeshStandardMaterial({color:0x050506,roughness:.85,metalness:.1}))
  const mesh=(g:Three.BufferGeometry,m:Three.Material,p:Three.Object3D,x=0,y=0,z=0,name?:string)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;if(name)o.name=name;p.add(o);return o}
  for(const side of [-1,1]){
   const root=new T.Group();root.name=`lil-boy-sentinel-${side<0?'left':'right'}`;parent.add(root)
   const actor=new T.Group();actor.name='lil-boy-sentinel-body';root.add(actor)
   const led=this.mat(new T.MeshBasicMaterial({toneMapped:false})),core=this.mat(new T.MeshBasicMaterial({toneMapped:false})),highlight=this.mat(new T.MeshBasicMaterial({toneMapped:false}))
   mesh(bodyGeo,shared.body,actor,0,0,0,'lil-boy-sentinel-housing')
   mesh(backGeo,cavity,actor,0,0,.025)
   const bezel=mesh(bezelGeo,shared.armor,actor,0,0,.31,'lil-boy-sentinel-bezel')
   mesh(coreGeo,core,actor,0,0,.18,'lil-boy-sentinel-core');mesh(highlightGeo,highlight,actor,0,0,.263)
   for(let i=0;i<4;i++){
    mesh(plateGeo,shared.armor,actor,0,0,.04,'lil-boy-sentinel-armor').rotation.z=i*Math.PI/2
    const a=Math.PI/4+i*Math.PI/2,x=Math.cos(a)*.43,y=Math.sin(a)*.43
    const dash=mesh(unitBox,led,actor,x,y,.425);dash.scale.set(.22,.05,.018);dash.rotation.z=a+Math.PI/2
    const edge=mesh(unitBox,led,actor,Math.cos(a)*1.08,Math.sin(a)*1.08,.225);edge.scale.set(.39,.026,.02);edge.rotation.z=a+Math.PI/2
   }
   mesh(topGeo,shared.trim,actor,0,.76,.10,'lil-boy-sentinel-top-panel')
   for(let i=-1;i<=1;i++){const bar=mesh(unitBox,led,actor,i*.22,.97,.312);bar.scale.set(.10,.23,.018);bar.rotation.z=.1}
   for(const sign of [-1,1]){mesh(sideGeo,shared.trim,actor,sign*.98,0,.12);const bar=mesh(unitBox,led,actor,sign*.99,0,.315);bar.scale.set(.075,.38,.018)}
   const vent=mesh(unitBox,led,actor,0,-.88,.32);vent.scale.set(.43,.055,.018)
   mesh(neckGeo,shared.trim,actor,0,-1.12,0);mesh(cuffGeo,led,actor,0,-1.245,0).rotation.x=Math.PI/2
   const outer=this.mat(new T.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false,toneMapped:false}))
   mesh(jetGeo,outer,actor,0,-1.26,0,'lil-boy-sentinel-thruster');mesh(innerJetGeo,highlight,actor,0,-1.26,.015)
   // The outer jet follows the red core without adding a separate user color role.
   const pad=new T.Group();pad.name='lil-boy-sentinel-pad';pad.position.y=-2.05;root.add(pad)
   mesh(padGeo,shared.trim,pad);mesh(padRingGeo,led,pad,0,.035).rotation.x=Math.PI/2;mesh(outerPadGeo,shared.body,pad,0,.03).rotation.x=Math.PI/2
   for(let i=0;i<8;i++){const a=i*TAU/8,bar=mesh(unitBox,led,pad,Math.cos(a)*1.19,.04,Math.sin(a)*1.19);bar.scale.set(.15,.02,.06);bar.rotation.y=-a}
   const halo=this.mat(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tint:{value:new T.Color()},gain:{value:0}},vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUV;uniform vec3 tint;uniform float gain;void main(){vec2 q=(vUV-.5)*2.;float r=length(q);gl_FragColor=vec4(tint,gain*exp(-r*r*5.)*(1.-smoothstep(.6,1.,r)));\n#include <colorspace_fragment>\n}'}))
   const glow=mesh(haloGeo,halo,actor,0,0,.43);glow.castShadow=false;glow.receiveShadow=false
   const source=new T.PointLight(0xff0010,.25,1.5,2);source.position.set(0,0,.46);actor.add(source)
   this.sentinels.push({root,actor,bezel,core,jet:outer,highlight,led,halo,source,side})
  }
 }
 private geo<G extends Three.BufferGeometry>(g:G):G{this.geometry.add(g);return g}
 private mat<M extends Three.Material>(m:M):M{this.materials.add(m);return m}
 apply(p:LilBoyPerformance,camera?:LilBoyWorldCamera){
  const color=p.color('glow');this.tint.setRGB(color[0]!,color[1]!,color[2]!,this.lib.THREE.SRGBColorSpace)
  const scale=p.n('sentinel-scale',.60,.45,.70),spread=p.n('sentinel-spread',3.75,3.45,3.95),motion=p.n('sentinel-motion',.6)*p.safety,gain=p.n('intensity',.85)*p.n('sentinel-lights',.75),phase=p.phase
  for(const [index,s] of this.sentinels.entries()){
   const attack=this.lasers.aim(index,p,s.side,camera),cue=p.program,r=p.response
   s.root.visible=p.on('sentinels-visible');s.root.position.set(s.side*Math.max(3.45,Math.min(3.95,spread+motion*cue.spread)),-.05,-.65+motion*cue.depth);s.root.scale.setScalar(scale);s.root.rotation.y=-s.side*.10
   const enabled=p.on('sentinel-lasers')&&p.on('sentinels-visible')&&p.n('laser-power',.75)>0&&gain>0,fire=enabled?attack.fire:0
   s.actor.position.set(motion*.22*Math.sin(phase/12*TAU+s.side),motion*(.35*cue.hover*Math.sin((phase/8+s.side*.18)*TAU)+cue.escortLift+.10*(r.bass??0)+.08*(r.drop??0)),motion*(1.5*Math.sin(phase/24*TAU+s.side*.7)-.12*fire))
   s.actor.rotation.set(0,0,0);s.root.updateWorldMatrix(true,true)
   s.actor.lookAt(s.root.parent!.localToWorld(this.target.copy(attack.target)))
   this.aimRotation.copy(s.actor.quaternion);s.actor.quaternion.slerpQuaternions(this.identity,this.aimRotation,Math.min(1,motion*3));s.actor.rotateZ(motion*(.07*Math.sin(phase*.5+s.side)+cue.bank*s.side))
   s.bezel.rotation.z=motion*.035*Math.sin(phase*.4+s.side)
   const pulse=.75+.25*Math.sin((phase/2+s.side*.25)*TAU),level=s.root.visible?gain*cue.emission*(pulse+.10*(r.high??0)*Math.sin(phase*5)+(enabled?attack.charge*.4+fire*.65:0)):0
   s.core.color.copy(this.tint).multiplyScalar(level*2.6);s.led.color.copy(this.tint).multiplyScalar(level*2.2)
   s.highlight.color.copy(this.tint).lerp(this.white,.18).multiplyScalar(level*1.9)
   ;s.jet.color.copy(this.tint).multiplyScalar(level*2)
   ;(s.halo.uniforms.tint!.value as Three.Color).copy(this.tint);s.halo.uniforms.gain!.value=level*p.n('bloom',.26)*.65
   s.source.color.copy(this.tint);s.source.intensity=level*.35
   s.actor.updateWorldMatrix(true,false);this.origin.set(0,0,.46);s.actor.localToWorld(this.origin);s.root.parent!.worldToLocal(this.origin);this.lasers.draw(index,p,this.origin)
  }
 }
 clipLasers(p:LilBoyPerformance,blocker:Three.Box3){this.lasers.clipAgainst(p,blocker)}
 inspectLasers(){return this.lasers.inspect()}
 inspect(){return this.sentinels.map(s=>({side:s.side,visible:s.root.visible,position:s.root.position.toArray(),scale:s.root.scale.x,hover:s.actor.position.y,drift:s.actor.position.x,depth:s.actor.position.z,coreLevel:s.core.color.r+s.core.color.g+s.core.color.b}))}
 dispose(){if(this.disposed)return;this.disposed=true;this.lasers.dispose();for(const s of this.sentinels)s.root.removeFromParent();for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose()}
}
