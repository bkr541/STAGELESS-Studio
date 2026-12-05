import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { GravityFieldPerformance } from './GravityFieldPerformance'
import { GravityFieldLightning, type GravityLightningClip } from './GravityFieldLightning'
import { GRAVITY_FRAGMENT_LIMITS, gravityFieldFit } from './GravityFieldDomain'

const random=(i:number)=>{let n=Math.imul(i+1202,374761393);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
interface Hero{root:T.Object3D;matrix:T.Matrix4;matrixAutoUpdate:boolean;visible:boolean;center:T.Vector3;size:T.Vector3}
/** Four instanced solid fragment batches; the hero mesh is never fractured or replaced. */
export class GravityFieldScene{
 private readonly group:T.Group
 private readonly lightning:GravityFieldLightning|null
 private readonly centers:T.Vector3[]
 private readonly rocks:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
 private readonly basePositions:Float32Array[]=[]
 private readonly lights:T.DirectionalLight[]=[]
 private readonly ambient:T.AmbientLight
 private readonly haze:T.FogExp2
 private fogScene:T.Scene|null=null
 private previousFog:T.Fog|T.FogExp2|null=null
 private readonly dummy:T.Object3D
 private readonly cameraAxis:T.Vector3
 private readonly point:T.Vector3
 private readonly tangent:T.Vector3
 private readonly color:T.Color
 private readonly environments=new Map<T.MeshStandardMaterial,number>()
 private hero:Hero|null=null
 private epoch=-1
 private lastPhase:number|null=null
 private phase=0
 private pull=0
 private release=0
 private poseSignature=''
 private distortion=-1
 private count=0
 private heroFit=1
 private heroRadius=1.4
 private clearances:number[]=[]
 private radii:number[]=[]
 private hazeDensity=.025
 private disposed=false
 constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:T.Object3D,lightningClip?:GravityLightningClip){
  const THREE=lib.THREE;this.group=new THREE.Group();this.group.name='GravityField';root.add(this.group)
  this.centers=Array.from({length:120},()=>new THREE.Vector3());this.lightning=lightningClip?new GravityFieldLightning(lib,lightningClip):null;if(this.lightning)this.group.add(this.lightning.group)
  this.dummy=new THREE.Object3D();this.cameraAxis=new THREE.Vector3(0,.5,7.5).normalize();this.point=new THREE.Vector3();this.tangent=new THREE.Vector3();this.color=new THREE.Color()
  for(let batch=0;batch<4;batch++){
   const geometry=batch%2?new THREE.IcosahedronGeometry(1,0):new THREE.DodecahedronGeometry(1,0)
   this.basePositions.push(new Float32Array(geometry.getAttribute('position').array))
   const material=new THREE.MeshStandardMaterial({color:0x363a40,metalness:batch<2?.85:.12,roughness:batch<2?.32:.23,flatShading:true})
   const mesh=new THREE.InstancedMesh(geometry,material,30);mesh.name=batch<2?`GravityMetal${batch}`:`GravityObsidian${batch}`;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
   for(let i=0;i<30;i++)mesh.setColorAt(i,this.color.setRGB(1,1,1));this.group.add(mesh);this.rocks.push(mesh)
  }
  this.ambient=new THREE.AmbientLight(0xc6c9cf,.12);this.group.add(this.ambient)
  for(let i=0;i<3;i++){const light=new THREE.DirectionalLight(0xffffff,1);light.name=`GravitySilverLight${i}`;this.group.add(light);this.lights.push(light)}
  this.haze=new THREE.FogExp2(0x010101,this.hazeDensity)
 }
 attachModel(root:T.Object3D){const THREE=this.lib.THREE;root.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty())return
  this.hero={root,matrix:root.matrix.clone(),matrixAutoUpdate:root.matrixAutoUpdate,visible:root.visible,center:bounds.getCenter(new THREE.Vector3()),size:bounds.getSize(new THREE.Vector3())};root.matrixAutoUpdate=false
  root.traverse(object=>{const mesh=object as T.Mesh;if(!mesh.isMesh)return;mesh.castShadow=mesh.receiveShadow=true
   for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){const m=material as T.MeshStandardMaterial;if(m.isMeshStandardMaterial)this.environments.set(m,m.envMapIntensity)}
  });this.poseSignature=''
 }
 detachModel(root:T.Object3D){if(!this.hero||this.hero.root!==root)return;root.matrix.copy(this.hero.matrix);root.matrixAutoUpdate=this.hero.matrixAutoUpdate;root.matrixWorldNeedsUpdate=true;root.visible=this.hero.visible;this.hero=null
  for(const [material,value] of this.environments)material.envMapIntensity=value;this.environments.clear();this.poseSignature=''
 }
 prepareRender(_renderer:T.WebGLRenderer,scene:T.Scene){if(this.fogScene!==scene){this.fogScene=scene;this.previousFog=scene.fog}scene.fog=this.hazeDensity>0?this.haze:null}
 private tint(color:T.Color,rgb:readonly number[]){color.setRGB(rgb[0]!,rgb[1]!,rgb[2]!,this.lib.THREE.SRGBColorSpace)}
 apply(p:GravityFieldPerformance,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>){
  if(this.disposed)return
  const n=(k:string,d:number,a=0,b=1)=>p.n(k,d,a,b),r=p.response,program=p.program,movement=n('movement',.65)*p.safety
  const epoch=p.epoch??0;if(epoch!==this.epoch||(this.lastPhase!==null&&p.phase<this.lastPhase)){this.phase=0;this.poseSignature='';this.epoch=epoch}
  const moving=p.running&&movement>0
  if(moving&&this.lastPhase!==null)this.phase+=clamp(p.phase-this.lastPhase,0,1)*movement*n('orbit-speed',.65,0,2)*program.speed
  this.lastPhase=p.phase
  if(moving){this.pull=clamp((r.build??0)*n('gravity-pull',.8),0,1)*movement;this.release=clamp((r.drop??0)*n('release-force',.8),0,1)*movement}
  const intensity=n('intensity',.8)*(1-.8*(r.silence??0)),roughness=n('roughness',.35),reflection=n('reflection',.25)
  this.group.visible=intensity>0
  this.tint(this.haze.color,p.color('background'));this.hazeDensity=n('haze',.025,0,.06);this.haze.density=this.hazeDensity
  if(this.hero){const hero=this.hero,THREE=this.lib.THREE,fit=gravityFieldFit(hero.size)*n('model-scale',1,.5,1.2);this.heroFit=fit;this.heroRadius=hero.size.length()*fit*.5
   const matrix=new THREE.Matrix4().compose(new THREE.Vector3(),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,n('model-yaw',0,-180,180)*Math.PI/180,0)),new THREE.Vector3(fit,fit,fit)).multiply(new THREE.Matrix4().makeTranslation(-hero.center.x,-hero.center.y,-hero.center.z)).multiply(hero.matrix)
   hero.root.matrix.copy(matrix);hero.root.matrixWorldNeedsUpdate=true;hero.root.visible=hero.visible&&intensity>0
  }
  for(const m of this.environments.keys())m.envMapIntensity=reflection*intensity*.45
  const q=quality==='low'||quality==='medium'?quality:'high',count=Math.min(GRAVITY_FRAGMENT_LIMITS[q],Math.round(n('fragment-count',72,12,120))),size=n('fragment-size',1,.4,1.8),clearance=n('clearance',.35,.15,1.2),spread=n('orbit-spread',1,.7,1.4),tilt=n('orbit-tilt',.5,0,1),distortion=n('distortion',.65)
  if(distortion!==this.distortion){this.distortion=distortion
   this.rocks.forEach((mesh,batch)=>{const attr=mesh.geometry.getAttribute('position') as T.BufferAttribute,base=this.basePositions[batch]!
    for(let i=0;i<attr.count;i++){const x=base[i*3]!,y=base[i*3+1]!,z=base[i*3+2]!,k=1+distortion*(Math.sin(x*4.1+y*3.3+z*6.7+batch)*.18+Math.cos(x*7.3-y*4.7+z*2.9)*.12);attr.setXYZ(i,x*k,y*k,z*k)}
    attr.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere()
   });this.poseSignature=''
  }
  this.count=count
  const signature=JSON.stringify([count,size,clearance,spread,tilt,distortion,this.heroRadius,n('model-yaw',0,-180,180),program])
  if(moving||signature!==this.poseSignature){this.poseSignature=signature;this.clearances=[];this.radii=[]
   if(camera)this.cameraAxis.fromArray(camera.position).normalize()
   for(let batch=0;batch<4;batch++)this.rocks[batch]!.count=Math.floor(count/4)+(batch<count%4?1:0)
   for(let i=0;i<count;i++){
    const batch=i%4,mesh=this.rocks[batch]!,slot=Math.floor(i/4),seed=random(i),scale=(.09+Math.pow(random(i+900),1.6)*.29)*size,bound=mesh.geometry.boundingSphere!.radius*scale*1.25
    const safe=this.heroRadius+bound+clearance,base=(3.0+seed*2.9)*spread*program.spread
    const radius=clamp(base-(this.pull+program.pull*.6)*1.25+(this.release+program.release*.5)*1.7,safe,Math.max(safe,6.1))
    const sign=i%2&&program.counter>.2?-1:1,angle=i*2.399963+this.phase*.20*sign,elevation=(random(i+400)-.5)*(tilt+program.tilt)*1.5+Math.sin(this.phase*.08+i)*.08
    this.point.set(Math.cos(angle)*Math.cos(elevation),Math.sin(elevation),Math.sin(angle)*Math.cos(elevation)).multiplyScalar(radius)
    // Keep near-side stones off the central silhouette; their depth remains real.
    const depth=this.point.dot(this.cameraAxis),projected=this.tangent.copy(this.point).addScaledVector(this.cameraAxis,-depth),projectedRadius=projected.length(),screenClear=this.heroRadius*.65+bound
    if(depth>0&&projectedRadius<screenClear){if(projectedRadius<1e-5)projected.set(1,0,0);projected.normalize();const sine=Math.min(.92,screenClear/radius);this.point.copy(projected).multiplyScalar(radius*sine).addScaledVector(this.cameraAxis,radius*Math.sqrt(1-sine*sine))}
    this.centers[i]!.copy(this.point)
    this.dummy.position.copy(this.point);this.dummy.rotation.set(seed*6.28+this.phase*.23*(random(i+20)+.2),random(i+30)*6.28+this.phase*.17*sign,random(i+40)*6.28+this.phase*.13);this.dummy.scale.set(scale,scale*(.7+random(i+50)*.3),scale*1.25);this.dummy.updateMatrix();mesh.setMatrixAt(slot,this.dummy.matrix)
    this.radii.push(radius);this.clearances.push(radius-bound-this.heroRadius)
   }
   for(const mesh of this.rocks)mesh.instanceMatrix.needsUpdate=true
  }
  this.rocks.forEach((mesh,batch)=>{
   this.tint(mesh.material.color,p.color(batch<2?'secondary':'primary'));mesh.material.color.multiplyScalar(batch<2?1.4:.65);mesh.material.roughness=clamp(roughness+(batch<2?0:-.08),.08,.9);mesh.material.envMapIntensity=reflection
   for(let i=0;i<mesh.count;i++){this.color.setRGB(1,1,1).multiplyScalar(.6+random(i*4+batch+1200)*.65);mesh.setColorAt(i,this.color)}if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  })
  this.lightning?.update(p,quality,p.time,this.centers,count,this.heroRadius,intensity)
  const key=n('key-light',.7)*intensity,rim=n('rim-light',.8)*intensity*program.rim*(1+.45*(r.kick??0)+.5*(r.drop??0))
  const eye=camera?.position??[0,.5,7.5];this.lights[0]!.position.set(eye[0],eye[1]+3,eye[2]);this.lights[0]!.intensity=key*1.8;this.tint(this.lights[0]!.color,p.color('accent'))
  this.lights[1]!.position.set(-5,3,-4);this.lights[2]!.position.set(4,-2,-3);for(const light of this.lights.slice(1)){light.intensity=rim*2.3;this.tint(light.color,p.color('accent'))}
  this.ambient.intensity=intensity*.1;this.tint(this.ambient.color,p.color('secondary'))
 }
 inspect(){return {heroAttached:!!this.hero,heroFit:this.heroFit,heroRadius:this.heroRadius,fragments:this.count,batches:4,minimumClearance:this.clearances.length?Math.min(...this.clearances):0,meanOrbitRadius:this.radii.length?this.radii.reduce((a,b)=>a+b,0)/this.radii.length:0,phase:this.phase,pull:this.pull,release:this.release,geometry:'independent-suspended-fragments',lightning:this.lightning?.inspect()??null}}
 estimateGpuBytes(){let bytes=this.lightning?.estimateGpuBytes()??0;for(const mesh of this.rocks){for(const attr of Object.values(mesh.geometry.attributes))bytes+=attr.array.byteLength;bytes+=mesh.instanceMatrix.array.byteLength+(mesh.instanceColor?.array.byteLength??0)+(mesh.geometry.index?.array.byteLength??0)}return bytes}
 dispose(){if(this.disposed)return;this.disposed=true;this.lightning?.dispose();if(this.hero)this.detachModel(this.hero.root);if(this.fogScene&&(this.fogScene.fog===this.haze||this.fogScene.fog===null))this.fogScene.fog=this.previousFog;for(const mesh of this.rocks){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}for(const light of this.lights)light.dispose();this.group.removeFromParent()}
}
