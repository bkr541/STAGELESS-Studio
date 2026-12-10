import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendBrainDrainPose, BRAIN_DRAIN_PALETTE, clamp01 } from './BrainDrainDomain'
import { brainDrainHoseRoute, brainDrainHoseRadius } from './BrainDrainHoses'
import { smoothBrainDrainSurfaceNormals } from './BrainDrainSurface'
import type { BrainDrainPerformance } from './BrainDrainPerformance'

const MAX_CABLES=12, STEPS=128, RADIAL=16, PACKETS=4, RING_SEGMENTS=96, TAU=Math.PI*2
interface Cable { curve:Three.CubicBezierCurve3; mesh:Three.Mesh<Three.BufferGeometry,Three.MeshPhysicalMaterial>;liner:Three.Mesh<Three.BufferGeometry,Three.MeshStandardMaterial>;port:Three.Group }
const BARS=72,BAR_BANDS=['sub','bass','mid','high','air'] as const
/** Scene content only; all rendering, camera, authored lighting and effects use the standard Three bridge. */
export class BrainDrainScene {
 private readonly geometry=new Set<Three.BufferGeometry>();private readonly materials=new Set<Three.Material>();private readonly skeletons=new Set<Three.Skeleton>()
 private readonly hero:Three.Group;private readonly body:Three.MeshPhysicalMaterial[]=[]
 private readonly bones=new Map<string,Three.Object3D>();private readonly cables:Cable[]=[]
 private readonly linerMaterial:Three.MeshStandardMaterial;private readonly connectorMaterial:Three.MeshStandardMaterial;private readonly cableMaterial:Three.MeshPhysicalMaterial;private readonly core:Three.Group
 private readonly coreMaterial:Three.MeshBasicMaterial;private readonly housing:Three.MeshStandardMaterial
 private readonly packets:Three.InstancedMesh<Three.SphereGeometry,Three.MeshBasicMaterial>;private readonly ring:Three.InstancedMesh<Three.TorusGeometry,Three.MeshBasicMaterial>
 private readonly coreLight:Three.PointLight;private readonly headLight:Three.PointLight
 private readonly reactorRings:Three.Mesh[]=[]
 private readonly bars:Three.InstancedMesh<Three.BoxGeometry,Three.MeshBasicMaterial>;private readonly shockwave:Three.Mesh<Three.TorusGeometry,Three.MeshBasicMaterial>;private shockAge=9;private wasHit=false;private lastAmbient=0
 private readonly surface:{titanium:{value:Three.Color};gunmetal:{value:Three.Color};void:{value:Three.Color};polish:{value:number};eyes:{value:Three.Color}}
 private readonly dummy:Three.Object3D;private readonly point:Three.Vector3;private readonly tangent:Three.Vector3;private readonly normal:Three.Vector3;private readonly binormal:Three.Vector3;private readonly up:Three.Vector3;private readonly color:Three.Color
 private readonly previousTangent:Three.Vector3;private readonly transportRotation:Three.Quaternion
 private disposed=false;private count=10;private riggedMeshes=0
 constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,model:Three.Object3D){
  // The prepared android already faces +Z, toward the preset camera.
  const T=lib.THREE;this.hero=new T.Group();this.hero.name='brain-drain-android';root.add(this.hero);this.hero.add(model);model.scale.setScalar(3.3);model.rotation.y=0
  this.dummy=new T.Object3D();this.point=new T.Vector3();this.tangent=new T.Vector3();this.normal=new T.Vector3();this.binormal=new T.Vector3();this.up=new T.Vector3(0,0,1);this.color=new T.Color();this.previousTangent=new T.Vector3();this.transportRotation=new T.Quaternion();this.surface={titanium:{value:new T.Color()},gunmetal:{value:new T.Color()},void:{value:new T.Color()},polish:{value:.20},eyes:{value:new T.Color()}}
  model.traverse(o=>{if(o.name.startsWith('drain-'))this.bones.set(o.name,o);const mesh=o as Three.Mesh;if(!mesh.isMesh)return;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
   // The source color texture supplies a spatial surface mask and retained wear detail.
   // It does not tint all armor and joints with the same green diffuse treatment.
   const clone=(m:Three.Material)=>{const source=m as Three.MeshStandardMaterial;const material=this.mat(new T.MeshPhysicalMaterial({map:source.map,aoMap:source.aoMap,color:0xffffff,metalness:.94,roughness:.20,clearcoat:.12,clearcoatRoughness:.18}));
    material.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,{uBrainTitanium:this.surface.titanium,uBrainGunmetal:this.surface.gunmetal,uBrainVoid:this.surface.void,uBrainPolish:this.surface.polish,uBrainEyes:this.surface.eyes})
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBrainSourcePosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBrainSourcePosition=position;')
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBrainTitanium;uniform vec3 uBrainGunmetal;uniform vec3 uBrainVoid;uniform float uBrainPolish;uniform vec3 uBrainEyes;varying vec3 vBrainSourcePosition;')
      .replace('#include <map_fragment>',`#include <map_fragment>
       float brainLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
       float brainArmor=smoothstep(.008,.065,brainLuma);
       diffuseColor.rgb=mix(mix(uBrainVoid,uBrainGunmetal,smoothstep(.005,.10,brainLuma)),uBrainTitanium,brainArmor)*(.88+.12*clamp(brainLuma*2.,0.,1.));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=mix(.49,uBrainPolish,brainArmor);
       #ifdef USE_MAP
        roughnessFactor+=(1.-brainArmor)*.025*sin(vMapUv.y*900.)/(1.+fwidth(vMapUv.y)*900.);
       #endif`)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(.78,.94,brainArmor);')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
       vec2 brainEyeUv=vec2((abs(vBrainSourcePosition.x)-.049)/.031,(vBrainSourcePosition.y-.842)/.022);
       float brainEyeMask=(1.-smoothstep(.75,1.,dot(brainEyeUv,brainEyeUv)))*(1.-smoothstep(.07,.22,brainLuma))*smoothstep(.08,.11,vBrainSourcePosition.z);
       totalEmissiveRadiance+=uBrainEyes*brainEyeMask;`)
    };material.customProgramCacheKey=()=> 'brain-drain-titanium-v1';this.body.push(material);return material}
   // Clone only geometry we reshape, so cached assets and other instances remain untouched.
   mesh.geometry=this.geo(mesh.geometry.clone());const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal')
   for(let i=0;i<positions.count;i++){const y=positions.getY(i),t=clamp01((-.83-y)/.1),angle=t*t*(3-2*t)*.92;if(!angle)continue;const dy=y+.86,z=positions.getZ(i)-.015,c=Math.cos(angle),sn=Math.sin(angle);positions.setY(i,-.86+dy*c-z*sn);positions.setZ(i,.015+dy*sn+z*c);if(normals){const ny=normals.getY(i),nz=normals.getZ(i);normals.setY(i,ny*c-nz*sn);normals.setZ(i,ny*sn+nz*c)}}
   smoothBrainDrainSurfaceNormals(mesh.geometry);mesh.geometry.computeBoundingSphere()
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(clone):clone(mesh.material)
   const skinned=mesh as Three.SkinnedMesh;if(skinned.isSkinnedMesh){this.riggedMeshes++;this.skeletons.add(skinned.skeleton)}
  })
  if(this.bones.size<12||this.riggedMeshes!==2)throw Error('BRAIN DRAIN requires the prepared 12-joint, two-mesh android.')
  this.core=new T.Group();this.core.position.set(0,1.36,.48);this.core.name='brain-drain-chest-core';this.hero.add(this.core)
  this.housing=this.mat(new T.MeshStandardMaterial({color:0x102418,metalness:.1,roughness:.65}))
  const plate=new T.Mesh(this.geo(new T.CylinderGeometry(.46,.42,.11,96)),this.housing);plate.rotation.x=Math.PI/2;this.core.add(plate)
  const bevel=new T.Mesh(this.geo(new T.TorusGeometry(.427,.035,12,96)),this.mat(new T.MeshStandardMaterial({color:0xa8b4b8,metalness:.94,roughness:.20})));bevel.position.z=.055;this.core.add(bevel)
  this.coreMaterial=this.mat(new T.MeshBasicMaterial({color:0x22ff44}))
  for(const [radius,width,z]of [[.365,.014,.077],[.265,.012,.084],[.155,.009,.090]]){const ring=new T.Mesh(this.geo(new T.TorusGeometry(radius!,width!,10,128)),this.coreMaterial);ring.position.z=z!;this.core.add(ring);this.reactorRings.push(ring)}
  const lens=new T.Mesh(this.geo(new T.SphereGeometry(.075,32,20)),this.coreMaterial);lens.position.z=.105;lens.scale.z=.4;this.core.add(lens)
  for(const [y,length]of [[1.98,.43],[.32,1.25]]){const axis=new T.Mesh(this.geo(new T.CylinderGeometry(.006,.006,length,8)),this.coreMaterial);axis.position.set(0,y,.565);this.hero.add(axis)}
  const head=this.bones.get('drain-head')!
  for(const side of [-1,1]){
   const ear=new T.Group();ear.position.set(side*.117,.09,.005);ear.rotation.y=side*Math.PI/2;head.add(ear)
   const socket=new T.Mesh(this.geo(new T.CylinderGeometry(.051,.051,.025,48)),this.housing);socket.rotation.x=Math.PI/2;ear.add(socket)
   const optic=new T.Mesh(this.geo(new T.TorusGeometry(.036,.004,8,48)),this.coreMaterial);optic.position.z=.016;ear.add(optic)
  }
  this.coreLight=new T.PointLight(0x22ff44,1.2,4,2);this.coreLight.position.set(0,.02,.28);this.core.add(this.coreLight)
  this.headLight=new T.PointLight(0x88ff99,.2,2,2);this.headLight.position.set(0,.14,.27);head.add(this.headLight)
  this.linerMaterial=this.mat(new T.MeshStandardMaterial({color:0x087c30,metalness:.12,roughness:.34,emissive:0x087c30,emissiveIntensity:.35}))
  this.connectorMaterial=this.mat(new T.MeshStandardMaterial({color:0x252c30,metalness:.88,roughness:.30}))
  // Physical transmission provides one solid tinted jacket, rather than overlapping alpha-blended ribbons.
  this.cableMaterial=this.mat(new T.MeshPhysicalMaterial({color:0x087c30,metalness:0,roughness:.30,transmission:.38,thickness:.055,ior:1.40,attenuationColor:0x087c30,attenuationDistance:.45,clearcoat:.24,clearcoatRoughness:.2}))
  const socketGeometry=this.geo(new T.CylinderGeometry(.115,.13,.075,32)),nutGeometry=this.geo(new T.CylinderGeometry(.101,.101,.105,6)),sleeveGeometry=this.geo(new T.CylinderGeometry(.084,.092,.22,32)),ribGeometry=this.geo(new T.TorusGeometry(.083,.009,8,32)),boltGeometry=this.geo(new T.CylinderGeometry(.018,.018,.018,6))
  for(let i=0;i<MAX_CABLES;i++){
   const curve=new T.CubicBezierCurve3(new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3())
   const makeTube=()=>{const g=this.geo(new T.BufferGeometry());g.setAttribute('position',new T.BufferAttribute(new Float32Array((STEPS+1)*(RADIAL+1)*3),3).setUsage(T.DynamicDrawUsage));g.setAttribute('normal',new T.BufferAttribute(new Float32Array((STEPS+1)*(RADIAL+1)*3),3).setUsage(T.DynamicDrawUsage));const indices:number[]=[];for(let j=0;j<STEPS;j++)for(let k=0;k<RADIAL;k++){const a=j*(RADIAL+1)+k,b=a+RADIAL+1;indices.push(a,a+1,b,a+1,b+1,b)}g.setIndex(indices);return g}
   const mesh=new T.Mesh(makeTube(),this.cableMaterial);mesh.frustumCulled=false;mesh.castShadow=true;mesh.name=`brain-drain-cable-${i}`;root.add(mesh)
   const liner=new T.Mesh(makeTube(),this.mat(this.linerMaterial.clone()));liner.frustumCulled=false;liner.name=`brain-drain-hose-liner-${i}`;root.add(liner)
   const port=new T.Group();port.name=`brain-drain-back-coupling-${i}`
   const socket=new T.Mesh(socketGeometry,this.connectorMaterial);port.add(socket)
   const nut=new T.Mesh(nutGeometry,this.connectorMaterial);nut.position.y=.07;port.add(nut)
   const sleeve=new T.Mesh(sleeveGeometry,this.connectorMaterial);sleeve.position.y=.19;port.add(sleeve)
   for(let j=0;j<5;j++){const rib=new T.Mesh(ribGeometry,this.connectorMaterial);rib.rotation.x=Math.PI/2;rib.position.y=.12+j*.035;port.add(rib)}
   for(const side of [-1,1]){const bolt=new T.Mesh(boltGeometry,this.connectorMaterial);bolt.position.set(side*.097,.044,0);port.add(bolt)}
   root.add(port);this.cables.push({curve,mesh,liner,port})
  }
  this.packets=new T.InstancedMesh(this.geo(new T.SphereGeometry(.023,8,6)),this.mat(new T.MeshBasicMaterial({color:0xffffff})),MAX_CABLES*PACKETS);this.packets.frustumCulled=false;this.packets.name='brain-drain-cable-packets';this.packets.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(this.packets)
  this.ring=new T.InstancedMesh(this.geo(new T.TorusGeometry(2.72,.018,10,6,TAU/RING_SEGMENTS*1.003)),this.mat(new T.MeshBasicMaterial({color:0xffffff})),RING_SEGMENTS);this.ring.frustumCulled=false;this.ring.position.set(0,.38,-.82);this.ring.name='brain-drain-rear-ring';root.add(this.ring)
  // Audio-reactive spectrum crown: radial bars outside the rear ring, each driven by the shared band channels (sub..air mirrored left/right).
  this.bars=new T.InstancedMesh(this.geo(new T.BoxGeometry(.045,1,.03).translate(0,.5,0)),this.mat(new T.MeshBasicMaterial({color:0xffffff})),BARS);this.bars.frustumCulled=false;this.bars.instanceMatrix.setUsage(T.DynamicDrawUsage);this.bars.position.set(0,.38,-.84);this.bars.name='brain-drain-spectrum-crown';root.add(this.bars)
  // A kick/drop shockwave that expands outward from the rear ring and fades.
  this.shockwave=new T.Mesh(this.geo(new T.TorusGeometry(2.72,.03,8,128)),this.mat(new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false})));this.shockwave.position.set(0,.38,-.86);this.shockwave.visible=false;this.shockwave.name='brain-drain-shockwave';root.add(this.shockwave)

 }
 private geo<G extends Three.BufferGeometry>(g:G):G{this.geometry.add(g);return g}
 private mat<M extends Three.Material>(m:M):M{this.materials.add(m);return m}
 private tint(color:Three.Color,p:BrainDrainPerformance,key:keyof typeof BRAIN_DRAIN_PALETTE){const c=p.color(key);color.setRGB(c[0]!,c[1]!,c[2]!,this.lib.THREE.SRGBColorSpace)}
 apply(p:BrainDrainPerformance,quality:string){
  if(this.disposed)return
  const n=(k:string,f:number,min=0,max=1)=>p.n(k,f,min,max),a=(k:string)=>p.response[k]??0,phase=p.phase,pose=blendBrainDrainPose(p.weights,phase),motion=p.safety*n('movement',.55),joint=motion*n('articulation',.7),restraint=1-.5*a('vocal')
  const gain=n('intensity',.72)*(1-.96*a('silence')),hit=clamp01(a('kick')*.45+a('downbeat')*.35+a('drop')*.8),build=a('build')
  this.hero.visible=p.on('model-visible');this.hero.scale.setScalar(n('model-scale',1,.75,1.12));const amb=p.ambient,dt=Math.min(.1,Math.max(0,amb-this.lastAmbient));this.lastAmbient=amb
  // Beat-driven body motion plus a free-running idle layer: the android drifts, turns and sways even between beats and while paused.
  this.hero.position.set(motion*(.3*Math.sin(amb*.31)+.09*Math.sin(amb*.83+1)),motion*(.065*Math.sin(phase*.28)+.1*Math.sin(amb*.52)+.05*Math.sin(amb*1.3)+.1*a('bass')),motion*.18*Math.sin(amb*.27+1))
  this.hero.rotation.set(joint*(.035*a('bass')-.06*build+.06*Math.sin(amb*.43)),joint*(.13*Math.sin(phase*.12)+.16*a('phrase')+.34*Math.sin(amb*.29)+.12*Math.sin(amb*.77)),joint*(.035*Math.sin(phase*.25)*a('energy')+.07*Math.sin(amb*.37+1)))
  this.tint(this.surface.titanium.value,p,'metal');this.tint(this.surface.gunmetal.value,p,'gunmetal');this.tint(this.surface.void.value,p,'void');this.surface.polish.value=.31-.10*n('reflection',.35)
  this.tint(this.housing.color,p,'void');this.tint(this.cableMaterial.color,p,'secondary');this.cableMaterial.attenuationColor.copy(this.cableMaterial.color);this.cableMaterial.color.multiplyScalar(.65);this.tint(this.connectorMaterial.color,p,'gunmetal');this.tint(this.linerMaterial.color,p,'secondary');this.tint(this.linerMaterial.emissive,p,'primary');this.linerMaterial.emissiveIntensity=0
  const head=this.bones.get('drain-head')!;head.scale.set(.94,1.05,1);head.rotation.set(-.23+joint*(pose.head-.14*build+.08*a('vocal')+.12*Math.sin(amb*.5)-.06*a('kick')),joint*(.18*Math.sin(phase*.18)+.32*Math.sin(amb*.41+.7)+.12*Math.sin(amb*1.1)),joint*(.04*Math.sin(phase*.3)+.07*Math.sin(amb*.36+2)))
  for(const side of [-1,1]){
   const shoulder=this.bones.get(`drain-shoulder-${side}`)!,elbow=this.bones.get(`drain-elbow-${side}`)!,wrist=this.bones.get(`drain-wrist-${side}`)!
   shoulder.rotation.set(joint*(.13*Math.sin(phase*.65+side)+.16*a('bass')-.18*build+.26*a('drop')+.14*Math.sin(amb*.5+side*2)),side*joint*(.16*a('energy')+.22*build+.1*Math.sin(amb*.43+side)),side*(n('arm-spread',.68)+joint*restraint*((pose.arms-.35)*.6+.32*a('drop')-.24*build+.09*Math.sin(phase*.5)+.14*Math.sin(amb*.6+side*1.3))))
   elbow.rotation.set(joint*(.18*a('bass')+.28*build-.15*a('drop')+.12*Math.sin(amb*.7+side)),joint*(.16*Math.sin(phase*.4+side)+.12*Math.sin(amb*.55+side*2)),side*joint*(.12*Math.sin(phase*.3)+.24*a('snare')+.15*build+.1*Math.sin(amb*.62)))
   wrist.rotation.set(-.75+joint*(.28*a('snare')+.12*Math.sin(phase*.4)+.16*Math.sin(amb*.9+side)),side*(.2+joint*(.18*pose.arms+.14*Math.sin(amb*.8+side*2))),side*(.45+joint*(.18*a('energy')-.25*build+.15*a('drop'))))
   this.bones.get(`drain-hip-${side}`)!.rotation.set(.025+joint*(.08*Math.sin(phase*.25+side)+.07*a('bass')+.07*Math.sin(amb*.45+side*1.5)),0,-side*.13+side*joint*(.04*Math.sin(phase*.2)+.08*a('drop')+.05*Math.sin(amb*.4+side)));this.bones.get(`drain-knee-${side}`)!.rotation.x=joint*(.10*a('bass')+.16*build+.04*Math.sin(phase*.3+side)+.06*(.5+.5*Math.sin(amb*.5+side*1.4)))
  }
  this.core.scale.setScalar(.85+motion*(.015*pose.core+.025*hit));this.tint(this.coreMaterial.color,p,'primary');this.coreMaterial.color.multiplyScalar(gain*n('core-energy',.75)*(2.8+pose.core+hit*1.5));this.core.visible=n('core-energy',.75)>0;for(const [i,ring]of this.reactorRings.entries())ring.scale.setScalar(1+motion*(.055*Math.sin(phase*(.65+i*.13)-i)+hit*.06))
  this.tint(this.surface.eyes.value,p,'accent');this.surface.eyes.value.multiplyScalar(gain*n('eye-light',.7)*(4+.4*a('high')+hit*.5))
  this.tint(this.coreLight.color,p,'primary');this.coreLight.intensity=this.hero.visible?gain*n('light-spill',.6)*n('core-energy',.75)*(1.6+hit):0
  this.tint(this.headLight.color,p,'primary');this.headLight.intensity=this.hero.visible?gain*n('light-spill',.6)*n('eye-light',.7)*.08:0
  // The number of hoses never changes with the music or pattern: patterns change the energy inside them instead (see `energy` below).
  const count=Math.min(quality==='low'?8:MAX_CABLES,Math.round(n('cable-count',MAX_CABLES,2,MAX_CABLES)));this.count=count;const packets=quality==='low'?2:PACKETS;this.packets.count=count*packets
  for(let i=0;i<MAX_CABLES;i++){
   const cable=this.cables[i]!,cue=blendBrainDrainPose(p.weights,phase,i),rest=blendBrainDrainPose(p.weights,0,i)
   cable.mesh.visible=cable.liner.visible=cable.port.visible=i<count;if(i>=count)continue
   // Pattern fan = how far the charge reaches along the crown; every hose stays present, the outer ones just carry less energy.
   const energy=Math.max(.12,Math.min(1,2.2*(.34+.66*cue.fan)-1.1*i/Math.max(1,count-1)+.3*a('energy')))*(.8+.2*Math.sin(amb*1.6+i*1.7))
   const lm=cable.liner.material;lm.color.copy(this.linerMaterial.color);lm.emissive.copy(this.linerMaterial.emissive);lm.emissiveIntensity=gain*(.04+.3*energy*(.6+.4*hit+.5*a('mid')))
   const moving=motion*n('cable-motion',.75)*restraint,spread=n('cable-spread',.85)*(.82+rest.spread*.18+(cue.spread-rest.spread)*moving)
   const route=brainDrainHoseRoute(i,cue,spread,moving,build,a('drop'))
   for(const [point,index]of [[cable.curve.v0,0],[cable.curve.v1,1],[cable.curve.v2,2],[cable.curve.v3,3]]as const){point.fromArray(route[index]);point.applyEuler(this.hero.rotation).multiplyScalar(this.hero.scale.x);point.x+=this.hero.position.x;point.y+=this.hero.position.y;point.z+=this.hero.position.z}
   cable.port.position.copy(cable.curve.v0);cable.port.scale.setScalar(this.hero.scale.x);cable.curve.getTangent(0,this.tangent);cable.port.quaternion.setFromUnitVectors(this.dummy.up,this.tangent)
   const position=cable.mesh.geometry.getAttribute('position'),normal=cable.mesh.geometry.getAttribute('normal'),innerPosition=cable.liner.geometry.getAttribute('position'),innerNormal=cable.liner.geometry.getAttribute('normal')
   // Parallel transport keeps the circular hose frame continuous through the upward bend.
   this.normal.crossVectors(this.tangent,this.up).normalize();this.previousTangent.copy(this.tangent)
   for(let j=0;j<=STEPS;j++){
    const t=j/STEPS;cable.curve.getPoint(t,this.point);cable.curve.getTangent(t,this.tangent)
    if(j){this.transportRotation.setFromUnitVectors(this.previousTangent,this.tangent);this.normal.applyQuaternion(this.transportRotation).normalize()}
    this.binormal.crossVectors(this.tangent,this.normal).normalize();this.previousTangent.copy(this.tangent)
    const r=brainDrainHoseRadius(t)*this.hero.scale.x,innerRadius=.023*this.hero.scale.x
    for(let k=0;k<=RADIAL;k++){const angle=k*TAU/RADIAL,c=Math.cos(angle),s=Math.sin(angle),index=j*(RADIAL+1)+k;const x=this.normal.x*c+this.binormal.x*s,y=this.normal.y*c+this.binormal.y*s,z=this.normal.z*c+this.binormal.z*s;position.setXYZ(index,this.point.x+x*r,this.point.y+y*r,this.point.z+z*r);normal.setXYZ(index,x,y,z);innerPosition.setXYZ(index,this.point.x+x*innerRadius,this.point.y+y*innerRadius,this.point.z+z*innerRadius);innerNormal.setXYZ(index,x,y,z)}
   }
   position.needsUpdate=normal.needsUpdate=innerPosition.needsUpdate=innerNormal.needsUpdate=true
   for(let k=0;k<packets;k++){
    const t=((cue.packet+k/packets)%1+1)%1;cable.curve.getPoint(t,this.dummy.position);cable.curve.getTangent(t,this.tangent);this.dummy.quaternion.setFromUnitVectors(this.dummy.up,this.tangent);this.dummy.scale.set(.70*this.hero.scale.x,5*this.hero.scale.x,.70*this.hero.scale.x);this.dummy.updateMatrix();const index=i*packets+k;this.packets.setMatrixAt(index,this.dummy.matrix)
    this.tint(this.color,p,k%3?'primary':'accent');this.color.multiplyScalar(gain*n('packet-energy',.7)*energy*(.6+cue.core+hit+(i%2?a('snare')*.7:0))*(.6+.4*restraint));this.packets.setColorAt(index,this.color)
   }
  }
  this.packets.visible=n('packet-energy',.7)>0;this.packets.instanceMatrix.needsUpdate=true;if(this.packets.instanceColor)this.packets.instanceColor.needsUpdate=true
  for(let i=0;i<RING_SEGMENTS;i++){
   const angle=i*TAU/RING_SEGMENTS;this.dummy.position.set(0,0,0);this.dummy.rotation.set(0,0,angle);this.dummy.scale.setScalar(1+motion*.035*(pose.spread-.5));this.dummy.updateMatrix();this.ring.setMatrixAt(i,this.dummy.matrix)
   const chase=.8+.2*Math.pow(.5+.5*Math.cos(angle-phase*.35-amb*.4),3);this.tint(this.color,p,'primary');this.color.multiplyScalar(gain*n('ring-light',.6)*(.8+pose.ring+hit)*chase*3.5);this.ring.setColorAt(i,this.color)
  }
  this.ring.visible=n('ring-light',.6)>0;this.ring.instanceMatrix.needsUpdate=true;if(this.ring.instanceColor)this.ring.instanceColor.needsUpdate=true
  // Spectrum crown: bar length follows the band channels mirrored around the ring (bass at the bottom, air at the top), with a small idle shimmer.
  const barLight=n('ring-light',.6);this.bars.visible=barLight>0
  for(let i=0;i<BARS;i++){
   const angle=i*TAU/BARS,u=Math.abs(Math.cos(angle/2))*(BAR_BANDS.length-1)*.999,lo=Math.floor(u),level=a(BAR_BANDS[lo]!)*(1-(u-lo))+a(BAR_BANDS[lo+1]!)*(u-lo)
   const length=(.1+(1.9*level+.5*a('energy')*(.5+.5*Math.sin(amb*2.4+i*.9)))*(.55+.45*Math.sin(amb*1.9+i*2.3)**2))
   this.dummy.position.set(Math.sin(angle)*2.9,Math.cos(angle)*2.9,0);this.dummy.rotation.set(0,0,-angle);this.dummy.scale.set(1,length,1);this.dummy.updateMatrix();this.bars.setMatrixAt(i,this.dummy.matrix)
   this.tint(this.color,p,i%6===0?'accent':'primary');this.color.multiplyScalar(gain*barLight*(1.2+3*level+hit));this.bars.setColorAt(i,this.color)
  }
  this.bars.instanceMatrix.needsUpdate=true;if(this.bars.instanceColor)this.bars.instanceColor.needsUpdate=true
  // Shockwave: starts on a kick/downbeat/drop edge, expands and fades over about a second.
  const striking=hit>.45;if(striking&&!this.wasHit)this.shockAge=0;this.wasHit=striking;this.shockAge+=dt
  const life=1-clamp01(this.shockAge/1.1);this.shockwave.visible=life>0&&barLight>0&&this.hero.visible&&p.safety>0
  if(this.shockwave.visible){this.shockwave.scale.setScalar(1+.5*(1-life)*(1-life*.4));this.tint(this.shockwave.material.color,p,'primary');this.shockwave.material.color.multiplyScalar(gain*barLight*3);this.shockwave.material.opacity=life*life*.8}

 }
 inspect(){return {model:'supplied-cc-by-android',riggedMeshes:this.riggedMeshes,joints:this.bones.size,cableCount:this.count,jointPose:Array.from(this.bones.values()).flatMap(b=>b.rotation.toArray().slice(0,3)),cableTargets:this.cables.slice(0,this.count).flatMap(c=>c.curve.v1.toArray()),core:true,selectiveLighting:true,surfacePalette:{titanium:this.surface.titanium.value.getHexString(),gunmetal:this.surface.gunmetal.value.getHexString(),void:this.surface.void.value.getHexString()},tubeTransmission:this.cableMaterial.transmission,hoseMount:'back',hoseRoutes:this.cables.slice(0,this.count).map(c=>[c.curve.v0,c.curve.v1,c.curve.v2,c.curve.v3].map(v=>v.toArray())),sceneryObjects:0,eyeTreatment:'source-surface-emission',reactorRadii:this.reactorRings.map(r=>r.scale.x)}}
 dispose(){if(this.disposed)return;this.disposed=true;this.packets.dispose();this.ring.dispose();for(const skeleton of this.skeletons)skeleton.dispose();for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
