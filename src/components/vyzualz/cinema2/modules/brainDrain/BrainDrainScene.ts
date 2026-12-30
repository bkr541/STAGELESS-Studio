import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { brainDrainBody, BrainDrainBodySmoother } from './BrainDrainChoreography'
import { createBrainDrainChamber } from './BrainDrainChamber'
import { createBrainDrainHandTurner, curlBrainDrainClaw } from './BrainDrainHands'
import { createBrainDrainReactor } from './BrainDrainReactor'
import { blendBrainDrainPose, BRAIN_DRAIN_HERO_LIFT, BRAIN_DRAIN_HERO_SIZE, BRAIN_DRAIN_PALETTE, clamp01 } from './BrainDrainDomain'
import { brainDrainHoseRoute, brainDrainHoseRadius, brainDrainHoseCoreRadius } from './BrainDrainHoses'
import { smoothBrainDrainSurfaceNormals } from './BrainDrainSurface'
import type { BrainDrainPerformance } from './BrainDrainPerformance'

const MAX_CABLES=12, STEPS=128, RADIAL=16, PACKETS=4, TAU=Math.PI*2
interface Cable { curve:Three.CubicBezierCurve3; mesh:Three.Mesh<Three.BufferGeometry,Three.MeshPhysicalMaterial>;liner:Three.Mesh<Three.BufferGeometry,Three.MeshStandardMaterial>;port:Three.Group }
/** Scene content only; all rendering, camera, authored lighting and effects use the standard Three bridge. */
export class BrainDrainScene {
 private readonly geometry=new Set<Three.BufferGeometry>();private readonly materials=new Set<Three.Material>();private readonly skeletons=new Set<Three.Skeleton>()
 private readonly hero:Three.Group;private readonly body:Three.MeshPhysicalMaterial[]=[]
 private readonly bones=new Map<string,Three.Object3D>();private readonly cables:Cable[]=[]
 private readonly linerMaterial:Three.MeshStandardMaterial;private readonly connectorMaterial:Three.MeshStandardMaterial;private readonly cableMaterial:Three.MeshPhysicalMaterial;private readonly core:Three.Group
 private readonly reactor:ReturnType<typeof createBrainDrainReactor>;private spin=0
 private readonly packets:Three.InstancedMesh<Three.SphereGeometry,Three.MeshBasicMaterial>
 private readonly coreLight:Three.PointLight;private readonly headLight:Three.PointLight
 private readonly chamber:ReturnType<typeof createBrainDrainChamber>;private lastAmbient=0
 private readonly surface:{titanium:{value:Three.Color};gunmetal:{value:Three.Color};void:{value:Three.Color};rim:{value:Three.Color};polish:{value:number};eyes:{value:Three.Color};iris:{value:Three.Color}}
 private readonly dummy:Three.Object3D;private readonly point:Three.Vector3;private readonly tangent:Three.Vector3;private readonly normal:Three.Vector3;private readonly binormal:Three.Vector3;private readonly up:Three.Vector3;private readonly color:Three.Color
 private readonly previousTangent:Three.Vector3;private readonly transportRotation:Three.Quaternion
 private disposed=false;private count=10;private riggedMeshes=0
 private readonly dancer=new BrainDrainBodySmoother()
 private readonly turnHand:ReturnType<typeof createBrainDrainHandTurner>;private readonly palm:Three.Vector3
 constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,model:Three.Object3D,chamberModel:Three.Object3D){
  // The prepared android already faces +Z, toward the preset camera.
  const T=lib.THREE;this.hero=new T.Group();this.hero.name='brain-drain-android';root.add(this.hero);this.hero.add(model);model.scale.setScalar(3.3);model.rotation.y=0
  this.dummy=new T.Object3D();this.point=new T.Vector3();this.tangent=new T.Vector3();this.normal=new T.Vector3();this.binormal=new T.Vector3();this.up=new T.Vector3(0,0,1);this.color=new T.Color();this.previousTangent=new T.Vector3();this.transportRotation=new T.Quaternion();this.surface={titanium:{value:new T.Color()},gunmetal:{value:new T.Color()},void:{value:new T.Color()},rim:{value:new T.Color()},polish:{value:.20},eyes:{value:new T.Color()},iris:{value:new T.Color()}}
  model.traverse(o=>{if(o.name.startsWith('drain-'))this.bones.set(o.name,o);const mesh=o as Three.Mesh;if(!mesh.isMesh)return;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
   // The source color texture supplies a spatial surface mask and retained wear detail.
   // It does not tint all armor and joints with the same green diffuse treatment.
   const clone=(m:Three.Material)=>{const source=m as Three.MeshStandardMaterial;const material=this.mat(new T.MeshPhysicalMaterial({map:source.map,aoMap:source.aoMap,color:0xffffff,metalness:.94,roughness:.20,clearcoat:.12,clearcoatRoughness:.18}));
    material.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,{uBrainTitanium:this.surface.titanium,uBrainGunmetal:this.surface.gunmetal,uBrainVoid:this.surface.void,uBrainRim:this.surface.rim,uBrainPolish:this.surface.polish,uBrainEyes:this.surface.eyes,uBrainIris:this.surface.iris})
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBrainSourcePosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBrainSourcePosition=position;')
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBrainTitanium;uniform vec3 uBrainGunmetal;uniform vec3 uBrainVoid;uniform vec3 uBrainRim;uniform float uBrainPolish;uniform vec3 uBrainEyes;uniform vec3 uBrainIris;varying vec3 vBrainSourcePosition;')
      .replace('#include <map_fragment>',`#include <map_fragment>
       vec3 brainSource=diffuseColor.rgb;
       float brainLuma=dot(brainSource,vec3(.2126,.7152,.0722));
       // The face is paint on a smooth sculpt: eyes, nostrils and mouth exist only in the color texture.
       float brainHead=smoothstep(.70,.74,vBrainSourcePosition.y);
       // The painted irises: strongly blue (the white face is only faintly so) and only inside the two eye areas.
       vec2 brainEyeAt=vec2((abs(vBrainSourcePosition.x)-.058)/.034,(vBrainSourcePosition.y-.836)/.023);
       float brainEye=smoothstep(.35,.6,(brainSource.b-brainSource.r)/(brainSource.b+.004))*(1.-smoothstep(.8,1.,dot(brainEyeAt,brainEyeAt)))*smoothstep(.05,.08,vBrainSourcePosition.z);
       float brainArmor=smoothstep(.008,.065,brainLuma);
       diffuseColor.rgb=mix(mix(uBrainVoid,uBrainGunmetal,smoothstep(.005,.10,brainLuma)),uBrainTitanium,brainArmor)*(.88+.12*clamp(brainLuma*2.,0.,1.));
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(uBrainVoid,uBrainTitanium*.7,smoothstep(.02,.3,brainLuma)),brainHead);
       diffuseColor.rgb=mix(diffuseColor.rgb,uBrainVoid,brainEye);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=mix(.49,uBrainPolish,brainArmor);
       roughnessFactor=mix(roughnessFactor,uBrainPolish+.2,brainHead*(1.-brainEye));
       #ifdef USE_MAP
        roughnessFactor+=(1.-brainArmor)*.025*sin(vMapUv.y*900.)/(1.+fwidth(vMapUv.y)*900.);
       #endif`)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(mix(.78,.94,brainArmor),.42,brainHead);')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
       // Iris rings and pupil come from the paint, so the eyes read as eyes instead of two lamps.
       totalEmissiveRadiance+=mix(uBrainIris,uBrainEyes,smoothstep(.12,.45,brainLuma))*brainEye*(.12+clamp(brainLuma*5.,0.,1.));
       // A thin edge light draws the whole silhouette, the dark mechanical parts hardest, against the black behind it.
       totalEmissiveRadiance+=uBrainRim*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5)*(1.6-.6*brainArmor);`)
    };material.customProgramCacheKey=()=> 'brain-drain-titanium-v3';this.body.push(material);return material}
   // Clone only geometry we reshape, so cached assets and other instances remain untouched.
   mesh.geometry=this.geo(mesh.geometry.clone());const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal')
   for(let i=0;i<positions.count;i++){const y=positions.getY(i),t=clamp01((-.83-y)/.1),angle=t*t*(3-2*t)*.92;if(!angle)continue;const dy=y+.86,z=positions.getZ(i)-.015,c=Math.cos(angle),sn=Math.sin(angle);positions.setY(i,-.86+dy*c-z*sn);positions.setZ(i,.015+dy*sn+z*c);if(normals){const ny=normals.getY(i),nz=normals.getZ(i);normals.setY(i,ny*c-nz*sn);normals.setZ(i,ny*sn+nz*c)}}
   // The head keeps its authored normals; recomputed ones leave the smooth face lumpy.
   const authored=normals?.clone();smoothBrainDrainSurfaceNormals(mesh.geometry)
   if(authored){const smoothed=mesh.geometry.getAttribute('normal');for(let i=0;i<positions.count;i++)if(positions.getY(i)>.72)smoothed.setXYZ(i,authored.getX(i),authored.getY(i),authored.getZ(i))}
   mesh.geometry.computeBoundingSphere()
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(clone):clone(mesh.material)
   const skinned=mesh as Three.SkinnedMesh;if(skinned.isSkinnedMesh){this.riggedMeshes++;this.skeletons.add(skinned.skeleton)}
  })
  if(this.bones.size<12||this.riggedMeshes!==2)throw Error('BRAIN DRAIN requires the prepared 12-joint, two-mesh android.')
  this.turnHand=createBrainDrainHandTurner(T);this.palm=new T.Vector3()
  model.traverse(o=>{const skinned=o as Three.SkinnedMesh;if(!skinned.isSkinnedMesh)return;for(const side of [-1,1]){
   const rest=new T.Vector3();for(const name of ['root',`shoulder-${side}`,`elbow-${side}`,`wrist-${side}`])rest.add(this.bones.get(`drain-${name}`)!.position)
   curlBrainDrainClaw(T,skinned.geometry,skinned.skeleton.bones.findIndex(bone=>bone.name===`drain-wrist-${side}`),rest,side)
  }})
  this.core=new T.Group();this.core.position.set(0,1.36,.48);this.core.name='brain-drain-chest-core';this.hero.add(this.core)
  this.reactor=createBrainDrainReactor(T,g=>this.geo(g),m=>this.mat(m));this.core.add(this.reactor.group)
  this.coreLight=new T.PointLight(0x22ff44,1.2,4*BRAIN_DRAIN_HERO_SIZE,2);this.coreLight.position.set(0,.02,.46);this.core.add(this.coreLight)
  const head=this.bones.get('drain-head')!
  this.headLight=new T.PointLight(0x88ff99,.2,2*BRAIN_DRAIN_HERO_SIZE,2);this.headLight.position.set(0,.14,.27);head.add(this.headLight)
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
  this.chamber=createBrainDrainChamber(T,chamberModel,g=>this.geo(g),m=>this.mat(m));root.add(this.chamber.group)
 }
 private geo<G extends Three.BufferGeometry>(g:G):G{this.geometry.add(g);return g}
 private mat<M extends Three.Material>(m:M):M{this.materials.add(m);return m}
 private tint(color:Three.Color,p:BrainDrainPerformance,key:keyof typeof BRAIN_DRAIN_PALETTE){const c=p.color(key);color.setRGB(c[0]!,c[1]!,c[2]!,this.lib.THREE.SRGBColorSpace)}
 apply(p:BrainDrainPerformance,quality:string){
  if(this.disposed)return
  const n=(k:string,f:number,min=0,max=1)=>p.n(k,f,min,max),a=(k:string)=>p.response[k]??0,phase=p.phase,pose=blendBrainDrainPose(p.weights,phase),motion=p.safety*n('movement',.55),joint=motion*n('articulation',.7),restraint=1-.5*a('vocal')
  const gain=n('intensity',.72)*(1-.96*a('silence')),hit=clamp01(a('kick')*.45+a('downbeat')*.35+a('drop')*.8),build=a('build')
  this.hero.visible=p.on('model-visible');this.hero.scale.setScalar(n('model-scale',1,.75,1.12)*BRAIN_DRAIN_HERO_SIZE);const amb=p.ambient,dt=Math.min(.1,Math.max(0,amb-this.lastAmbient));this.lastAmbient=amb
  // The pattern's ritual, taken over by the music and eased, over a slow levitation that continues between beats and while paused.
  const body=this.dancer.step(brainDrainBody(p.weights,phase,p.response),dt),shudder=motion*body.tremble*.5*(Math.sin(amb*61)+Math.sin(amb*47+1))
  // The choreography is authored at full size: the default Movement and Articulation play it as written, and the sliders scale from there.
  const travel=Math.min(1.4,motion/.55),limb=travel*Math.min(1.4,n('articulation',.7)/.7)
  const surge=1+.9*body.charge+1.5*body.release
  this.hero.position.set(travel*body.sway+motion*.04*Math.sin(amb*.23)+shudder*.012,travel*body.bob+motion*.05*Math.sin(amb*.4),travel*body.surge).multiplyScalar(BRAIN_DRAIN_HERO_SIZE).y+=BRAIN_DRAIN_HERO_LIFT
  this.hero.rotation.set(limb*body.pitch,limb*body.yaw+joint*.05*Math.sin(amb*.21),limb*body.roll+shudder*.008)
  this.tint(this.surface.titanium.value,p,'metal');this.tint(this.surface.gunmetal.value,p,'gunmetal');this.tint(this.surface.void.value,p,'void');this.surface.polish.value=.31-.10*n('reflection',.35)
  this.tint(this.surface.rim.value,p,'primary');this.tint(this.color,p,'accent');this.surface.rim.value.lerp(this.color,.55).multiplyScalar(gain*n('rim-light',.55)*1.5)
  this.tint(this.reactor.steel.color,p,'metal');this.tint(this.reactor.dark.color,p,'gunmetal');this.tint(this.cableMaterial.color,p,'secondary');this.cableMaterial.attenuationColor.copy(this.cableMaterial.color);this.cableMaterial.color.multiplyScalar(.28);this.tint(this.connectorMaterial.color,p,'gunmetal');this.tint(this.linerMaterial.color,p,'secondary');this.tint(this.linerMaterial.emissive,p,'primary');this.linerMaterial.emissiveIntensity=0
  const head=this.bones.get('drain-head')!
  head.rotation.set(-.05+limb*body.headNod,limb*body.headTurn+joint*.05*Math.sin(amb*.31+.7),limb*body.headTilt+shudder*.025)
  for(const side of [-1,1]){
   const shoulder=this.bones.get(`drain-shoulder-${side}`)!,elbow=this.bones.get(`drain-elbow-${side}`)!,wrist=this.bones.get(`drain-wrist-${side}`)!,arm=side<0?'l':'r'
   const idle=.035*Math.sin(amb*.37+side*1.3),jitter=shudder*.022*side
   // Swing first, then lift: the other order spins a lifted arm on its own axis and the swing is lost.
   shoulder.rotation.order='ZYX';shoulder.rotation.set(-(limb*body[`${arm}Swing`]+joint*idle)*1.2,0,side*(n('arm-spread',.68)*.55+limb*body[`${arm}Raise`]*1.4+joint*idle)+jitter)
   elbow.rotation.order='ZYX';elbow.rotation.set(-limb*body[`${arm}Elbow`]*.95+jitter,0,side*limb*body[`${arm}Flare`])
   // Palms cup the reactor while it gathers, and turn up and out at the viewer as it lets go.
   const out=body.release;this.turnHand(shoulder,elbow,wrist,side,this.palm.set(side*(out*.1-(1-out)),.55*out,.85*out-.25*(1-out)),limb*(.2*body[`${arm}Wrist`]-.4*out))
   this.bones.get(`drain-hip-${side}`)!.rotation.set(.025+limb*body[`${arm}Hip`]+joint*.025*Math.sin(amb*.29+side*1.5),0,-side*.13+side*limb*.06*body.knees)
   this.bones.get(`drain-knee-${side}`)!.rotation.x=limb*body.knees+joint*.02*(.5+.5*Math.sin(amb*.33+side*1.4))
  }
  // The reactor's rings turn faster as it fills, its clamps vent on release, and the orb swells with the energy it holds.
  this.spin+=dt*motion*(.6+3*body.charge+6*body.release)
  this.core.scale.setScalar(.85+motion*(.01*pose.core+.015*hit+.03*body.release));this.core.visible=n('core-energy',.75)>0
  const power=gain*n('core-energy',.75)*(1+.4*pose.core+.4*hit)*(1+.45*body.charge+.8*body.release)
  this.reactor.update({spin:this.spin,open:motion/.55*(body.release-.3*body.charge),pulse:motion*(.07*body.release+.035*hit+.03*body.charge*Math.sin(amb*19)),time:amb*(1+motion)})
  this.tint(this.reactor.glow.color,p,'primary');this.reactor.glow.color.multiplyScalar(power*.6)
  this.tint(this.reactor.orb.uOrbColor.value,p,'primary');this.tint(this.reactor.orb.uOrbHot.value,p,'accent');this.reactor.orb.uOrbPower.value=Math.min(1.15,power*1.2)
  const eyeLevel=gain*n('eye-light',.7)*(1.7+.5*a('high')+hit*.6+1.1*body.charge+1.8*body.release)
  this.tint(this.surface.iris.value,p,'primary');this.surface.iris.value.multiplyScalar(eyeLevel);this.tint(this.surface.eyes.value,p,'accent');this.surface.eyes.value.multiplyScalar(eyeLevel*.75)
  this.tint(this.coreLight.color,p,'primary');this.coreLight.intensity=this.hero.visible?BRAIN_DRAIN_HERO_SIZE**2*gain*n('light-spill',.6)*n('core-energy',.75)*(.9+.6*hit)*surge:0
  this.tint(this.headLight.color,p,'primary');this.headLight.intensity=this.hero.visible?BRAIN_DRAIN_HERO_SIZE**2*gain*n('light-spill',.6)*n('eye-light',.7)*.025:0
  // The number of hoses never changes with the music or pattern: patterns change the energy inside them instead (see `energy` below).
  const count=Math.min(quality==='low'?8:MAX_CABLES,Math.round(n('cable-count',MAX_CABLES,2,MAX_CABLES)));this.count=count;const packets=quality==='low'?2:PACKETS;this.packets.count=count*packets
  for(let i=0;i<MAX_CABLES;i++){
   const cable=this.cables[i]!,cue=blendBrainDrainPose(p.weights,phase,i),rest=blendBrainDrainPose(p.weights,0,i)
   cable.mesh.visible=cable.liner.visible=cable.port.visible=i<count;if(i>=count)continue
   // Pattern fan = how far the charge reaches along the crown; every hose stays present, the outer ones just carry less energy.
   const energy=Math.max(.12,Math.min(1,2.2*(.34+.66*cue.fan)-1.1*i/Math.max(1,count-1)+.3*a('energy')))*(.8+.2*Math.sin(amb*1.6+i*1.7))
   const lm=cable.liner.material;lm.color.copy(this.linerMaterial.color);lm.emissive.copy(this.linerMaterial.emissive);lm.emissiveIntensity=gain*(.01+.1*energy*(.6+.4*hit+.5*a('mid'))+.07*body.charge+.16*body.release)
   const moving=motion*n('cable-motion',.75)*restraint,spread=n('cable-spread',.85)*(.82+rest.spread*.18+(cue.spread-rest.spread)*moving)
   const route=brainDrainHoseRoute(i,cue,spread,moving,build,a('drop'))
   for(const [point,index]of [[cable.curve.v0,0],[cable.curve.v1,1]]as const){point.fromArray(route[index]);point.applyEuler(this.hero.rotation).multiplyScalar(this.hero.scale.x).add(this.hero.position)}
   cable.curve.v2.fromArray(route[2]);cable.curve.v3.fromArray(route[3])
   cable.port.position.copy(cable.curve.v0);cable.port.scale.setScalar(this.hero.scale.x);cable.curve.getTangent(0,this.tangent);cable.port.quaternion.setFromUnitVectors(this.dummy.up,this.tangent)
   const position=cable.mesh.geometry.getAttribute('position'),normal=cable.mesh.geometry.getAttribute('normal'),innerPosition=cable.liner.geometry.getAttribute('position'),innerNormal=cable.liner.geometry.getAttribute('normal')
   // Parallel transport keeps the circular hose frame continuous through the upward bend.
   this.normal.crossVectors(this.tangent,this.up).normalize();this.previousTangent.copy(this.tangent)
   for(let j=0;j<=STEPS;j++){
    const t=j/STEPS;cable.curve.getPoint(t,this.point);cable.curve.getTangent(t,this.tangent)
    if(j){this.transportRotation.setFromUnitVectors(this.previousTangent,this.tangent);this.normal.applyQuaternion(this.transportRotation).normalize()}
    this.binormal.crossVectors(this.tangent,this.normal).normalize();this.previousTangent.copy(this.tangent)
    const r=brainDrainHoseRadius(t)*this.hero.scale.x,innerRadius=brainDrainHoseCoreRadius(t)*this.hero.scale.x
    for(let k=0;k<=RADIAL;k++){const angle=k*TAU/RADIAL,c=Math.cos(angle),s=Math.sin(angle),index=j*(RADIAL+1)+k;const x=this.normal.x*c+this.binormal.x*s,y=this.normal.y*c+this.binormal.y*s,z=this.normal.z*c+this.binormal.z*s;position.setXYZ(index,this.point.x+x*r,this.point.y+y*r,this.point.z+z*r);normal.setXYZ(index,x,y,z);innerPosition.setXYZ(index,this.point.x+x*innerRadius,this.point.y+y*innerRadius,this.point.z+z*innerRadius);innerNormal.setXYZ(index,x,y,z)}
   }
   position.needsUpdate=normal.needsUpdate=innerPosition.needsUpdate=innerNormal.needsUpdate=true
   for(let k=0;k<packets;k++){
    const t=((cue.packet+k/packets)%1+1)%1;cable.curve.getPoint(t,this.dummy.position);cable.curve.getTangent(t,this.tangent);this.dummy.quaternion.setFromUnitVectors(this.dummy.up,this.tangent);const girth=brainDrainHoseRadius(t)/.023*.92*this.hero.scale.x;this.dummy.scale.set(girth,7*this.hero.scale.x,girth);this.dummy.updateMatrix();const index=i*packets+k;this.packets.setMatrixAt(index,this.dummy.matrix)
    this.tint(this.color,p,k%3?'primary':'accent');this.color.multiplyScalar(gain*n('packet-energy',.7)*energy*(.6+cue.core+hit+(i%2?a('snare')*.7:0))*(.6+.4*restraint)*(1+.8*body.charge+body.release));this.packets.setColorAt(index,this.color)
   }
  }
  this.packets.visible=n('packet-energy',.7)>0;this.packets.instanceMatrix.needsUpdate=true;if(this.packets.instanceColor)this.packets.instanceColor.needsUpdate=true
  // The chamber's arms work on the android to the same pattern and music.
  this.chamber.arms.update({weights:p.weights,beat:phase,response:p.response,charge:body.charge,release:body.release},limb,dt)
  // The chamber answers the same music as the android; the pattern's lighting program raises and lowers it.
  this.chamber.update({gain,light:n('ring-light',.6)*(.75+.4*pose.ring),charge:body.charge,release:body.release,hit,energy:a('energy'),bass:a('bass'),mid:a('mid'),high:a('high'),time:amb},(target,tone)=>this.tint(target,p,tone))
 }
 inspect(){return {model:'supplied-cc-by-android',riggedMeshes:this.riggedMeshes,joints:this.bones.size,cableCount:this.count,jointPose:Array.from(this.bones.values()).flatMap(b=>b.rotation.toArray().slice(0,3)),cableTargets:this.cables.slice(0,this.count).flatMap(c=>c.curve.v1.toArray()),core:true,selectiveLighting:true,surfacePalette:{titanium:this.surface.titanium.value.getHexString(),gunmetal:this.surface.gunmetal.value.getHexString(),void:this.surface.void.value.getHexString()},tubeTransmission:this.cableMaterial.transmission,hoseMount:'back',hoseRoutes:this.cables.slice(0,this.count).map(c=>[c.curve.v0,c.curve.v1,c.curve.v2,c.curve.v3].map(v=>v.toArray())),chamberMeshes:this.chamber.meshes,armPieces:this.chamber.arms.pieces,armPose:this.chamber.arms.inspect(),eyeTreatment:'source-surface-emission',reactorRadii:this.reactor.radii()}}
 dispose(){if(this.disposed)return;this.disposed=true;this.packets.dispose();for(const mesh of this.reactor.instances)mesh.dispose();for(const skeleton of this.skeletons)skeleton.dispose();for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
