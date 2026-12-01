import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendBrainDrainPose, BRAIN_DRAIN_PALETTE, clamp01 } from './BrainDrainDomain'
import type { BrainDrainPerformance } from './BrainDrainPerformance'

const MAX_CABLES=12, STEPS=48, RADIAL=6, PACKETS=4, RING_SEGMENTS=64, TAU=Math.PI*2
interface Cable { curve:Three.CubicBezierCurve3; mesh:Three.Mesh<Three.BufferGeometry,Three.MeshStandardMaterial> }
/** Scene content only; all rendering, camera, authored lighting and effects use the standard Three bridge. */
export class BrainDrainScene {
 private readonly geometry=new Set<Three.BufferGeometry>();private readonly materials=new Set<Three.Material>();private readonly skeletons=new Set<Three.Skeleton>()
 private readonly hero:Three.Group;private readonly model:Three.Object3D;private readonly body:Three.MeshStandardMaterial[]=[]
 private readonly bones=new Map<string,Three.Object3D>();private readonly cables:Cable[]=[]
 private readonly cableMaterial:Three.MeshStandardMaterial;private readonly core:Three.Group;private readonly eyeMaterial:Three.MeshBasicMaterial
 private readonly coreMaterial:Three.MeshBasicMaterial;private readonly housing:Three.MeshStandardMaterial
 private readonly packets:Three.InstancedMesh<Three.BoxGeometry,Three.MeshBasicMaterial>;private readonly ring:Three.InstancedMesh<Three.TorusGeometry,Three.MeshBasicMaterial>
 private readonly coreLight:Three.PointLight;private readonly headLight:Three.PointLight
 private readonly beam:Three.Mesh<Three.PlaneGeometry,Three.ShaderMaterial>;private readonly pool:Three.Mesh<Three.PlaneGeometry,Three.ShaderMaterial>
 private readonly dummy:Three.Object3D;private readonly point:Three.Vector3;private readonly tangent:Three.Vector3;private readonly normal:Three.Vector3;private readonly binormal:Three.Vector3;private readonly up:Three.Vector3;private readonly color:Three.Color
 private disposed=false;private count=10;private riggedMeshes=0
 constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,model:Three.Object3D){
  const T=lib.THREE;this.model=model;this.hero=new T.Group();this.hero.name='brain-drain-android';root.add(this.hero);this.hero.add(model);model.scale.setScalar(3.3);model.rotation.y=Math.PI
  this.dummy=new T.Object3D();this.point=new T.Vector3();this.tangent=new T.Vector3();this.normal=new T.Vector3();this.binormal=new T.Vector3();this.up=new T.Vector3(0,0,1);this.color=new T.Color()
  model.traverse(o=>{if(o.name.startsWith('drain-'))this.bones.set(o.name,o);const mesh=o as Three.Mesh;if(!mesh.isMesh)return;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
   const clone=(m:Three.Material)=>{const material=this.mat((m as Three.MeshStandardMaterial).clone());if(material.isMeshStandardMaterial){material.emissive.setRGB(0,0,0);material.emissiveMap=null;material.metalness=.78;material.roughness=.32;this.body.push(material)}return material}
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(clone):clone(mesh.material)
   const skinned=mesh as Three.SkinnedMesh;if(skinned.isSkinnedMesh){this.riggedMeshes++;this.skeletons.add(skinned.skeleton)}
  })
  if(this.bones.size<12||this.riggedMeshes!==2)throw Error('BRAIN DRAIN requires the prepared 12-joint, two-mesh android.')
  this.core=new T.Group();this.core.position.set(0,1.28,.65);this.core.name='brain-drain-chest-core';this.hero.add(this.core)
  this.housing=this.mat(new T.MeshStandardMaterial({color:0x102418,metalness:.85,roughness:.26}))
  const plate=new T.Mesh(this.geo(new T.CylinderGeometry(.36,.34,.10,48)),this.housing);plate.rotation.x=Math.PI/2;this.core.add(plate)
  this.coreMaterial=this.mat(new T.MeshBasicMaterial({color:0x22ff44}));const torus=this.geo(new T.TorusGeometry(.27,.022,8,96))
  const outer=new T.Mesh(torus,this.coreMaterial);outer.position.z=.085;this.core.add(outer);const inner=new T.Mesh(this.geo(new T.TorusGeometry(.20,.013,6,72)),this.coreMaterial);inner.position.z=.10;this.core.add(inner)
  const axis=new T.Mesh(this.geo(new T.BoxGeometry(.012,1.9,.015)),this.coreMaterial);axis.position.y=-.28;axis.position.z=.06;this.core.add(axis)
  this.eyeMaterial=this.mat(new T.MeshBasicMaterial({color:0xccffdd}));const head=this.bones.get('drain-head')!,eyeGeometry=this.geo(new T.SphereGeometry(.014,12,8))
  for(const side of [-1,1]){const eye=new T.Mesh(eyeGeometry,this.eyeMaterial);eye.position.set(side*.046,.142,-.126);eye.scale.set(1.6,.65,1);eye.name=`brain-drain-eye-${side}`;head.add(eye)}
  this.coreLight=new T.PointLight(0x22ff44,4,6,2);this.coreLight.position.set(0,.02,.24);this.core.add(this.coreLight)
  this.headLight=new T.PointLight(0x88ff99,.45,3,2);this.headLight.position.set(0,.14,-.22);head.add(this.headLight)
  this.cableMaterial=this.mat(new T.MeshStandardMaterial({color:0x122319,metalness:.8,roughness:.36}))
  for(let i=0;i<MAX_CABLES;i++){
   const curve=new T.CubicBezierCurve3(new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3())
   const geometry=this.geo(new T.BufferGeometry());geometry.setAttribute('position',new T.BufferAttribute(new Float32Array((STEPS+1)*(RADIAL+1)*3),3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array((STEPS+1)*(RADIAL+1)*3),3).setUsage(T.DynamicDrawUsage))
   const indices:number[]=[];for(let j=0;j<STEPS;j++)for(let k=0;k<RADIAL;k++){const a=j*(RADIAL+1)+k,b=a+RADIAL+1;indices.push(a,a+1,b,a+1,b+1,b)}geometry.setIndex(indices)
   const mesh=new T.Mesh(geometry,this.cableMaterial);mesh.frustumCulled=false;mesh.name=`brain-drain-cable-${i}`;root.add(mesh);this.cables.push({curve,mesh})
  }
  this.packets=new T.InstancedMesh(this.geo(new T.BoxGeometry(.035,.17,.035)),this.mat(new T.MeshBasicMaterial({color:0xffffff})),MAX_CABLES*PACKETS);this.packets.frustumCulled=false;this.packets.name='brain-drain-cable-packets';this.packets.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(this.packets)
  this.ring=new T.InstancedMesh(this.geo(new T.TorusGeometry(3.12,.016,6,5,TAU/RING_SEGMENTS*.90)),this.mat(new T.MeshBasicMaterial({color:0xffffff})),RING_SEGMENTS);this.ring.frustumCulled=false;this.ring.position.set(0,-.1,-.75);this.ring.name='brain-drain-rear-ring';root.add(this.ring)
  const glow=(radial:boolean)=>this.mat(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{tint:{value:new T.Color()},gain:{value:0}},vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 vUV;uniform vec3 tint;uniform float gain;void main(){vec2 q=(vUV-.5)*2.;float alpha=${radial?'exp(-dot(q,q)*4.)':'exp(-q.x*q.x*12.)*pow(max(0.,1.-abs(q.y)),.3)'};gl_FragColor=vec4(tint,alpha*gain);\n#include <colorspace_fragment>\n}`}))
  this.beam=new T.Mesh(this.geo(new T.PlaneGeometry(.85,12)),glow(false));this.beam.position.set(0,1,-1.5);this.beam.name='brain-drain-energy-column';root.add(this.beam)
  this.pool=new T.Mesh(this.geo(new T.PlaneGeometry(4,4)),glow(true));this.pool.position.set(0,-3.45,0);this.pool.rotation.x=-Math.PI/2;this.pool.name='brain-drain-foot-pool';root.add(this.pool)
 }
 private geo<G extends Three.BufferGeometry>(g:G):G{this.geometry.add(g);return g}
 private mat<M extends Three.Material>(m:M):M{this.materials.add(m);return m}
 private tint(color:Three.Color,p:BrainDrainPerformance,key:keyof typeof BRAIN_DRAIN_PALETTE){const c=p.color(key);color.setRGB(c[0]!,c[1]!,c[2]!,this.lib.THREE.SRGBColorSpace)}
 apply(p:BrainDrainPerformance,quality:string){
  if(this.disposed)return
  const n=(k:string,f:number,min=0,max=1)=>p.n(k,f,min,max),a=(k:string)=>p.response[k]??0,phase=p.phase,pose=blendBrainDrainPose(p.weights,phase),motion=p.safety*n('movement',.55),joint=motion*n('articulation',.7),restraint=1-.5*a('vocal')
  const gain=n('intensity',.72)*(1-.96*a('silence')),hit=clamp01(a('kick')*.45+a('downbeat')*.35+a('drop')*.8),build=a('build')
  this.hero.visible=p.on('model-visible');this.hero.scale.setScalar(n('model-scale',1,.75,1.12));this.hero.position.y=motion*(.065*Math.sin(phase*.28)+.08*a('bass'));this.hero.rotation.y=joint*.08*Math.sin(phase*.12)
  for(const material of this.body){this.tint(material.color,p,'metal');material.roughness=.48-.24*n('reflection',.05)}
  this.tint(this.housing.color,p,'metal');this.housing.color.multiplyScalar(.14);this.tint(this.cableMaterial.color,p,'secondary');this.cableMaterial.color.multiplyScalar(.18);this.tint(this.cableMaterial.emissive,p,'secondary');this.cableMaterial.emissiveIntensity=gain*.5
  const head=this.bones.get('drain-head')!;head.rotation.set(joint*(pose.head+.06*build),joint*.12*Math.sin(phase*.18),joint*.025*Math.sin(phase*.3))
  for(const side of [-1,1]){
   const shoulder=this.bones.get(`drain-shoulder-${side}`)!,elbow=this.bones.get(`drain-elbow-${side}`)!,wrist=this.bones.get(`drain-wrist-${side}`)!
   shoulder.rotation.set(joint*.06*Math.sin(phase*.3+side),joint*.08*build,side*(n('arm-spread',.65)*.80+joint*restraint*((pose.arms-.35)*.35+.15*a('drop')-.12*build)))
   elbow.rotation.set(joint*.12*a('bass'),joint*.12*Math.sin(phase*.4+side),side*joint*(.07*Math.sin(phase*.3)+.12*a('snare')))
   wrist.rotation.set(.05+joint*.12*a('snare'),joint*.12*pose.head,side*joint*.1*Math.sin(phase*.33))
   this.bones.get(`drain-hip-${side}`)!.rotation.set(joint*.025*Math.sin(phase*.2+side),0,-side*.045);this.bones.get(`drain-knee-${side}`)!.rotation.x=joint*.035*a('bass')
  }
  this.core.scale.setScalar(.95+motion*(.06*pose.core+.09*hit));this.tint(this.coreMaterial.color,p,'primary');this.coreMaterial.color.multiplyScalar(gain*n('core-energy',.75)*(2.8+pose.core+hit*1.5));this.core.visible=n('core-energy',.75)>0
  this.tint(this.eyeMaterial.color,p,'accent');this.eyeMaterial.color.multiplyScalar(gain*n('eye-light',.7)*(2.2+.4*a('high')+hit*.5));this.eyeMaterial.visible=n('eye-light',.7)>0
  this.tint(this.coreLight.color,p,'primary');this.coreLight.intensity=this.hero.visible?gain*n('light-spill',.6)*n('core-energy',.75)*(4+hit*3):0
  this.tint(this.headLight.color,p,'primary');this.headLight.intensity=this.hero.visible?gain*n('light-spill',.6)*n('eye-light',.7)*.35:0
  const count=Math.min(quality==='low'?8:MAX_CABLES,Math.round(n('cable-count',10,4,MAX_CABLES)));this.count=count;const packets=quality==='low'?2:PACKETS;this.packets.count=count*packets
  for(let i=0;i<MAX_CABLES;i++){
   const cable=this.cables[i]!,side=i%2?1:-1,u=Math.floor(i/2)/Math.max(1,Math.ceil(count/2)-1),cue=blendBrainDrainPose(p.weights,phase,i),rest=blendBrainDrainPose(p.weights,0,i)
   cable.mesh.visible=i<count;if(i>=count)continue
   const moving=motion*n('cable-motion',.75)*restraint,spread=n('cable-spread',.65)*(.45+rest.spread*.55+(cue.spread-rest.spread)*moving-.12*build*moving+.20*a('drop')*moving),twist=cue.twist*moving
   cable.curve.v0.set(side*(.55+u*.22),1.75,-.36).applyEuler(this.hero.rotation).multiplyScalar(this.hero.scale.x);cable.curve.v0.y+=this.hero.position.y
   cable.curve.v1.set(side*(1.0+u*2.0)*spread,2.3+u*.5,-.6+twist)
   cable.curve.v2.set(side*(1.1+u*2.8)*spread,4.4+u*.3,-1.2-twist)
   cable.curve.v3.set(side*(.25+u*3.3)*spread,5.9,-1.3)
   const position=cable.mesh.geometry.getAttribute('position'),normal=cable.mesh.geometry.getAttribute('normal')
   for(let j=0;j<=STEPS;j++){
    cable.curve.getPoint(j/STEPS,this.point);cable.curve.getTangent(j/STEPS,this.tangent);this.normal.crossVectors(this.tangent,this.up).normalize();this.binormal.crossVectors(this.tangent,this.normal).normalize()
    for(let k=0;k<=RADIAL;k++){const angle=k*TAU/RADIAL,c=Math.cos(angle),s=Math.sin(angle),r=.019+(i%3)*.004,index=j*(RADIAL+1)+k;const x=this.normal.x*c+this.binormal.x*s,y=this.normal.y*c+this.binormal.y*s,z=this.normal.z*c+this.binormal.z*s;position.setXYZ(index,this.point.x+x*r,this.point.y+y*r,this.point.z+z*r);normal.setXYZ(index,x,y,z)}
   }
   position.needsUpdate=normal.needsUpdate=true
   for(let k=0;k<packets;k++){
    const t=((cue.packet+k/packets)%1+1)%1;cable.curve.getPoint(t,this.dummy.position);cable.curve.getTangent(t,this.tangent);this.dummy.quaternion.setFromUnitVectors(this.dummy.up,this.tangent);this.dummy.scale.setScalar(1);this.dummy.updateMatrix();const index=i*packets+k;this.packets.setMatrixAt(index,this.dummy.matrix)
    this.tint(this.color,p,k%3?'primary':'accent');this.color.multiplyScalar(gain*n('packet-energy',.7)*(.6+cue.core+hit+(i%2?a('snare')*.7:0))*(.6+.4*restraint));this.packets.setColorAt(index,this.color)
   }
  }
  this.packets.visible=n('packet-energy',.7)>0;this.packets.instanceMatrix.needsUpdate=true;if(this.packets.instanceColor)this.packets.instanceColor.needsUpdate=true
  for(let i=0;i<RING_SEGMENTS;i++){
   const angle=i*TAU/RING_SEGMENTS;this.dummy.position.set(0,0,0);this.dummy.rotation.set(0,0,angle);this.dummy.scale.setScalar(1+motion*.035*(pose.spread-.5));this.dummy.updateMatrix();this.ring.setMatrixAt(i,this.dummy.matrix)
   const chase=.55+.45*Math.pow(.5+.5*Math.cos(angle-phase*.35),3);this.tint(this.color,p,i%8===0?'accent':'primary');this.color.multiplyScalar(gain*n('ring-light',.6)*(.8+pose.ring+hit)*chase*3.5);this.ring.setColorAt(i,this.color)
  }
  this.ring.visible=n('ring-light',.6)>0;this.ring.instanceMatrix.needsUpdate=true;if(this.ring.instanceColor)this.ring.instanceColor.needsUpdate=true
  for(const [mesh,amount]of [[this.beam,.9],[this.pool,2.4]]as const){this.tint(mesh.material.uniforms.tint!.value as Three.Color,p,'atmosphere');mesh.material.uniforms.gain!.value=gain*n('energy-column',.4)*amount*(.8+pose.core+hit);mesh.visible=n('energy-column',.4)>0}
 }
 inspect(){return {model:'supplied-cc-by-android',riggedMeshes:this.riggedMeshes,joints:this.bones.size,cableCount:this.count,jointPose:Array.from(this.bones.values()).flatMap(b=>b.rotation.toArray().slice(0,3)),cableTargets:this.cables.slice(0,this.count).flatMap(c=>c.curve.v1.toArray()),core:true,selectiveLighting:true}}
 dispose(){if(this.disposed)return;this.disposed=true;this.packets.dispose();this.ring.dispose();for(const skeleton of this.skeletons)skeleton.dispose();for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
