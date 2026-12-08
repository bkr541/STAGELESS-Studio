import type * as T from 'three'
import { resolveCinema2ModelPresentation } from '../../model/Cinema2ModelPresentation'
import type { Cinema2LightingEnvironmentFrame } from '../../spatial/Cinema2LightingEnvironmentRuntime'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { EXOSKELETON_PALETTE, HERO_RADIUS, HERO_OFFSET, armorPose, cyclotronBankAngle, cyclotronArmReach, type ArmorInput } from './ExoskeletonGeometry'

type Read={n(key:string,fallback:number,min?:number,max?:number):number;text(key:string,fallback:string):string;on(key:string):boolean;color(key:keyof typeof EXOSKELETON_PALETTE):readonly number[]}
interface Hero {root:T.Object3D;matrix:T.Matrix4;center:T.Vector3;fit:number;box:T.Box3;materials:{material:T.MeshStandardMaterial;metalness:number;roughness:number;emissive:T.Color;emission:number}[]}
type Part = 'blade'|'rail'|'joint'|'fastener'|'energy'|'tip'|'housing'|'pin'|'wall'|'dark'
interface Batch {mesh:T.InstancedMesh;used:number}
interface Fixture {batch:Batch;index:number;bank:number;phase:number;kind:'primary'|'secondary'|'accent'|'dim'}
const NEUTRAL_LIGHT: Cinema2Color = [1,1,1,1]

/** The engine's spot/point powers scale with range squared. The long-range armor rig
 * overwhelms the studio IBL at the small fitted hero. Keep the same positions, shadow
 * settings and resolved control authority, but use a restrained neutral key/fill in
 * Original mode. Never modify the shared frame or the authored palette. */
export function exoskeletonOriginalLighting(frame: Readonly<Cinema2LightingEnvironmentFrame>): Cinema2LightingEnvironmentFrame {
  return {...frame,lights:frame.lights.map(light=>{
    if(light.id==='exoskeleton-fill')return {...light,color:NEUTRAL_LIGHT,intensity:light.intensity*.8}
    if(light.id==='exoskeleton-key')return {...light,color:NEUTRAL_LIGHT,intensity:light.intensity*.22}
    if(light.id==='exoskeleton-rim')return {...light,color:NEUTRAL_LIGHT,intensity:light.intensity*.16}
    return light
  })}
}

/** CYCLOTRON: fixed cylindrical guideways, independently travelling articulated carriages.
 * Scene-owned procedural resources only; the shared Three bridge owns model leases and rendering. */
export class ExoskeletonScene {
  private readonly geometries=new Set<T.BufferGeometry>()
  private readonly materials=new Set<T.Material>()
  private readonly batches=new Map<Part,Batch>()
  private readonly statics=new Map<Part,Batch>()
  private readonly fixtures:Fixture[]=[]
  private readonly dummy:T.Object3D
  private readonly direction:T.Vector3
  private readonly up:T.Vector3
  private readonly instanceColor:T.Color
  private readonly defaultHero:Hero
  private imported:Hero|null=null
  private readonly metal:T.MeshStandardMaterial
  private readonly dark:T.MeshStandardMaterial
  private readonly accent:T.MeshStandardMaterial
  private readonly wall:T.MeshStandardMaterial
  private readonly housing:T.MeshStandardMaterial
  private readonly heroLight:T.PointLight
  private readonly spillLights:T.PointLight[]=[]
  private readonly shell:T.Group
  private readonly v:T.Vector3
  private readonly quaternion:T.Quaternion
  private readonly transform:T.Matrix4
  private readonly translation:T.Matrix4
  private readonly rotation:T.Euler
  private readonly scale:T.Vector3
  private readonly bounds:T.Box3
  private readonly center:T.Vector3
  private readonly extent:T.Vector3
  private readonly fitTransform:T.Matrix4
  private disposed=false
  constructor(private readonly library:Cinema2ThreeLibrary,root:T.Object3D){
    const {THREE}=library
    this.v=new THREE.Vector3();this.quaternion=new THREE.Quaternion();this.transform=new THREE.Matrix4();this.translation=new THREE.Matrix4();this.rotation=new THREE.Euler();this.scale=new THREE.Vector3();this.bounds=new THREE.Box3();this.center=new THREE.Vector3();this.extent=new THREE.Vector3();this.fitTransform=new THREE.Matrix4()
    this.dummy=new THREE.Object3D();this.direction=new THREE.Vector3();this.up=new THREE.Vector3(0,1,0);this.instanceColor=new THREE.Color()
    // Chamfered machined components; unit extents are shared by both instance pools.
    const shape=new THREE.Shape();const e=.08;shape.moveTo(-.5+e,-.5);shape.lineTo(.5-e,-.5);shape.lineTo(.5,-.5+e);shape.lineTo(.5,.5-e);shape.lineTo(.5-e,.5);shape.lineTo(-.5+e,.5);shape.lineTo(-.5,.5-e);shape.lineTo(-.5,-.5+e);shape.closePath()
    const block=this.geometry(new THREE.ExtrudeGeometry(shape,{depth:.84,bevelEnabled:true,bevelThickness:.08,bevelSize:.025,bevelSegments:1,steps:1,curveSegments:1}));block.center();block.computeBoundingBox();const bs=block.boundingBox!.getSize(new THREE.Vector3());block.scale(1/bs.x,1/bs.y,1/bs.z)
    const panel=this.geometry(new THREE.BoxGeometry(1,1,1)),cylinder=this.geometry(new THREE.CylinderGeometry(1,1,1,20))
    this.metal=this.material(0x28323e,.62,.44);this.dark=this.material(0x111923,.42,.52);this.accent=this.material(0x65717c,.70,.42);this.wall=this.material(0x141923,.29,.72);this.housing=this.material(0x080d14,.35,.62)
    const energy=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});this.materials.add(energy)
    this.shell=new THREE.Group();this.shell.name='exoskeleton-adaptive-armor';root.add(this.shell)
    const environment=new THREE.Group();environment.name='cyclotron-cylindrical-vault';root.add(environment)
    const add=(pool:Map<Part,Batch>,parent:T.Object3D,part:Part,geo:T.BufferGeometry,mat:T.Material,capacity:number,dynamic:boolean,shadow=true)=>{
      const mesh=new THREE.InstancedMesh(geo,mat,capacity);mesh.name=dynamic?`exoskeleton-${part}`:`cyclotron-vault-${part}`;mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=shadow;mesh.instanceMatrix.setUsage(dynamic?THREE.DynamicDrawUsage:THREE.StaticDrawUsage);parent.add(mesh);pool.set(part,{mesh,used:0})
      if(mat===energy){mesh.setColorAt(0,this.instanceColor.setRGB(1,1,1));mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage)}
    }
    add(this.statics,environment,'wall',panel,this.wall,256,false,false);add(this.statics,environment,'dark',block,this.dark,512,false);add(this.statics,environment,'rail',block,this.metal,512,false);add(this.statics,environment,'joint',cylinder,this.accent,64,false);add(this.statics,environment,'housing',block,this.housing,512,false);add(this.statics,environment,'energy',block,energy,512,false,false)
    add(this.batches,this.shell,'blade',block,this.metal,384,true);add(this.batches,this.shell,'rail',cylinder,this.accent,192,true);add(this.batches,this.shell,'joint',cylinder,this.dark,192,true);add(this.batches,this.shell,'pin',cylinder,this.accent,192,true);add(this.batches,this.shell,'fastener',cylinder,this.housing,192,true,false);add(this.batches,this.shell,'housing',block,this.housing,192,true);add(this.batches,this.shell,'energy',block,energy,192,true,false);add(this.batches,this.shell,'tip',block,energy,96,true,false)
    this.buildVault()
    for(const b of this.statics.values()){b.mesh.count=b.used;b.mesh.instanceMatrix.needsUpdate=true;if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true}
    const core=new THREE.Group();core.name='exoskeleton-fallback-hero';root.add(core)
    const coreMesh=this.mesh(core,this.geometry(new THREE.IcosahedronGeometry(1.4,0)),this.material(0x65bccb,.62,.25));coreMesh.scale.set(.9,1.05,.72)
    const edgeMaterial=new THREE.LineBasicMaterial({color:0x48e8ff});const coreEdges=new THREE.LineSegments(this.geometry(new THREE.EdgesGeometry(coreMesh.geometry)),edgeMaterial);this.materials.add(edgeMaterial);coreEdges.scale.copy(coreMesh.scale).multiplyScalar(1.006);core.add(coreEdges)
    this.defaultHero=this.prepareHero(core)
    for(const x of [-3.2,3.2]){const lamp=new THREE.PointLight(0x48e8ff,1,8,2);lamp.name=`exoskeleton-spill-${x<0?'left':'right'}`;lamp.position.set(x,.8,2.2);root.add(lamp);this.spillLights.push(lamp)}
    this.heroLight=new THREE.PointLight(0xe8f1ff,1,9,2);this.heroLight.name='exoskeleton-hero-light';this.heroLight.position.set(0,2,4.5);root.add(this.heroLight)
  }
  private geometry<G extends T.BufferGeometry>(geo:G):G{this.geometries.add(geo);return geo}
  private material(color:number,metalness:number,roughness:number){const m=new this.library.THREE.MeshStandardMaterial({color,metalness,roughness});this.materials.add(m);return m}
  private mesh(parent:T.Object3D,geo:T.BufferGeometry,mat:T.MeshStandardMaterial):T.Mesh{const mesh=new this.library.THREE.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
  private point(a:number,r:number,z:number){return new this.library.THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,z)}
  private block(pool:Map<Part,Batch>,part:Part,p:T.Vector3,w:number,h:number,d:number,roll=0){const b=pool.get(part)!;this.dummy.position.copy(p);this.dummy.rotation.set(0,0,roll);this.dummy.scale.set(w,h,d);this.dummy.updateMatrix();return this.write(b)}
  private write(b:Batch){if(b.used>=b.mesh.instanceMatrix.count)throw new Error(`CYCLOTRON instance capacity exceeded: ${b.mesh.name}`);const i=b.used++;b.mesh.setMatrixAt(i,this.dummy.matrix);return i}
  private beam(pool:Map<Part,Batch>,part:Part,a:T.Vector3,b:T.Vector3,w:number,d=w){const batch=pool.get(part)!;this.direction.subVectors(b,a);const len=this.direction.length();this.dummy.position.copy(a).addScaledVector(this.direction,.5);this.dummy.quaternion.setFromUnitVectors(this.up,this.direction.normalize());this.dummy.scale.set(w,Math.max(.001,len),d);this.dummy.updateMatrix();return this.write(batch)}
  private fixture(pool:Map<Part,Batch>,a:T.Vector3,b:T.Vector3,w:number,normal:T.Vector3,kind:Fixture['kind'],bank:number,phase:number){
    this.beam(pool,'housing',a,b,w*2.1,w*1.3)
    const i=this.beam(pool,'energy',a.clone().addScaledVector(normal,w*(Math.abs(normal.z)>.5?.90:1.25)),b.clone().addScaledVector(normal,w*(Math.abs(normal.z)>.5?.90:1.25)),w*.70,w*.40)
    if(pool===this.statics)this.fixtures.push({batch:pool.get('energy')!,index:i,bank,phase,kind});return i
  }
  private buildVault(){
    const {THREE}=this.library,pool=this.statics,N=28,R=7.05,depths=[-15,-11,-7,-3,1,5,9,13],Z=new THREE.Vector3(0,0,1)
    for(let j=0;j<depths.length-1;j++){
      const z=depths[j]!,next=depths[j+1]!
      for(let i=0;i<N;i++){
        const a=(i+.5)*Math.PI*2/N,radial=this.point(a,1,0),inward=radial.clone().negate(),width=2*R*Math.tan(Math.PI/N)*.96
        // Panel tangents form a closed cylindrical vault, with genuine recessed seams.
        this.block(pool,'wall',this.point(a,R+.05,(z+next)/2),width,.18,(next-z)*.96,a-Math.PI/2)
        const u=this.point(i*Math.PI*2/N,R-.20,z),v=this.point((i+1)*Math.PI*2/N,R-.20,z)
        this.beam(pool,'dark',u,v,.48,.52)
        if(i%4===1)this.fixture(pool,u.clone().lerp(v,.16).addScaledVector(Z,.32),u.clone().lerp(v,.84).addScaledVector(Z,.32),.12,Z,j%3===0?'accent':'dim',j%3,i/N)
        if(i%4===0){const p=this.point(a,R-.25,z),q=this.point(a,R-.25,next);this.beam(pool,'dark',p,q,.44,.48);this.fixture(pool,p.clone().lerp(q,.15).addScaledVector(inward,.30),p.clone().lerp(q,.85).addScaledVector(inward,.30),.12,inward,'dim',j%3,i/N)}
      }
    }
    for(let i=0;i<18;i++){
      const a=i*Math.PI*2/18;this.block(pool,'dark',this.point(a,3.9,-15),1.15,3.5,.43,a-Math.PI/2)
      this.fixture(pool,this.point(a,4.55,-14.7),this.point(a+.11,2.8,-14.7),.08,Z,'dim',2,i/18)
    }
    for(let bank=0;bank<3;bank++){
      const R=5.1+.38*bank,z=[-6.5,-3.2,-.4][bank]!,N=36
      for(let i=0;i<N;i++){
        const a=i*Math.PI*2/N+.035*bank,b=a+Math.PI*2/N,p=this.point(a,R,z),q=this.point(b,R,z)
        this.beam(pool,'dark',p,q,.60,.58)
        for(const dr of [-.24,.24])this.beam(pool,'rail',this.point(a,R+dr,z+.30),this.point(b,R+dr,z+.30),.105,.14)
        if(i%4<2)this.fixture(pool,p.clone().lerp(q,.16).addScaledVector(Z,.40),p.clone().lerp(q,.84).addScaledVector(Z,.40),.09,Z,i%4===0?'primary':'dim',bank,i/N)
        if(i%4===0)this.beam(pool,'joint',p.clone().addScaledVector(Z,-.32),p.clone().addScaledVector(Z,.36),.14)
      }
      for(let i=0;i<6;i++){const a=i*Math.PI/3+.12;this.beam(pool,'dark',this.point(a,R,z),this.point(a,6.72,z),.48,.53)}
    }
  }
  private prepareHero(root:T.Object3D,imported=false):Hero{
    const {THREE}=this.library;if(root.matrixAutoUpdate)root.updateMatrix();root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());const radius=size.length()/2
    const fit=Number.isFinite(radius)&&radius>1e-6?Math.min(HERO_RADIUS/radius,4.25/Math.max(size.x,1e-6),4.25/Math.max(size.y,1e-6)):1
    const materials:Hero['materials']=[];const seen=new Set<T.Material>()
    root.traverse((object:T.Object3D)=>{const mesh=object as T.Mesh;if(!mesh.isMesh)return;const slots=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      // Three's ordinary depth shadow is opaque for blended/transmissive surfaces.
      // Keep opaque meshes and opaque alpha-tested cutouts as casters, not glass silhouettes.
      mesh.castShadow=!imported||slots.every(material=>!material.transparent&&((material as T.MeshPhysicalMaterial).transmission??0)===0);mesh.receiveShadow=true;for(const material of slots){const m=material as T.MeshStandardMaterial;if(m.isMeshStandardMaterial&&!seen.has(m)){seen.add(m);materials.push({material:m,metalness:m.metalness,roughness:m.roughness,emissive:m.emissive.clone(),emission:m.emissiveIntensity})}}})
    const matrix=root.matrix.clone();root.matrixAutoUpdate=false;return {root,matrix,center,fit,materials,box}
  }
  attachModel(root:T.Object3D){this.imported=this.prepareHero(root,true)}
  usesOriginalImportedLighting(mode:unknown){return this.imported!==null&&resolveCinema2ModelPresentation(mode)==='original'}
  detachModel(root:T.Object3D){if(this.imported?.root===root)this.imported=null}
  private tint(material:T.MeshStandardMaterial,color:readonly number[],emission=0){const {THREE}=this.library;material.color.setRGB(color[0]!,color[1]!,color[2]!,THREE.SRGBColorSpace);material.emissive.copy(material.color);material.emissiveIntensity=emission}

  private poseHero(hero:Hero,p:Read,phase:number,safety:number,energy:number){
    const {THREE}=this.library;const motion=p.n('hero-motion',.2)*safety*(.7+.3*energy),f=hero.fit*p.n('model-scale',1,.5,1.2),rad=Math.PI/180
    this.rotation.set(p.n('model-pitch',0,-25,25)*rad+.025*motion*Math.sin(phase*.6),p.n('model-yaw',0,-180,180)*rad+.065*motion*Math.sin(phase*.4),p.n('model-roll',0,-20,20)*rad+.02*motion*Math.cos(phase*.5));this.quaternion.setFromEuler(this.rotation)
    this.v.set(p.n('model-x',0,-.2,.2)*HERO_OFFSET/.2,p.n('model-y',0,-.2,.2)*HERO_OFFSET/.2+.12+.10*motion*Math.sin(phase*.7),1.35+p.n('model-z',0,-.2,.2)*HERO_OFFSET/.2);this.scale.setScalar(f)
    this.fitTransform.compose(this.v,this.quaternion,this.scale).multiply(this.translation.makeTranslation(-hero.center.x,-hero.center.y,-hero.center.z));hero.root.matrix.copy(this.transform.copy(this.fitTransform).multiply(hero.matrix));hero.root.matrixWorldNeedsUpdate=true
    const mode=p.text('material-mode','original'),accent=p.color('accent')
    for(const item of hero.materials){const m=item.material;m.metalness=mode==='brushed'?Math.max(.8,item.metalness):item.metalness;m.roughness=mode==='brushed'?.32:item.roughness;m.emissive.copy(item.emissive);m.emissiveIntensity=item.emission;if(mode==='edge'){m.emissive.setRGB(accent[0]!,accent[1]!,accent[2]!,THREE.SRGBColorSpace);m.emissiveIntensity=.25*p.n('hero-emission',.2)}}
  }
  private glow(color:readonly number[],gain:number){const {THREE}=this.library;return this.instanceColor.setRGB(color[0]!,color[1]!,color[2]!,THREE.SRGBColorSpace).multiplyScalar(gain)}
  private arm(bank:number,index:number,count:number,a:number,reach:number,bend:number,grip:number,thickness:number,gap:number,quality:string,color:readonly number[],accent:readonly number[],gain:number){
    const {THREE}=this.library,pool=this.batches,R=5.1+.38*bank,z=[-6.5,-3.2,-.4][bank]!,n=new THREE.Vector3(0,0,1),r=this.point(a,1,0),t=new THREE.Vector3(-r.y,r.x,0)
    const at=(radius:number,tangent:number,depth:number)=>this.point(a,radius,z+depth).addScaledVector(t,tangent)
    const root=at(R,0,0),shoulder=at(R-.83,0,.30)
    // Two coupled links with fixed planar lengths and an independently opening gripper.
    const distance=Math.max(.28,Math.min(2.05,reach-.83)),L=1.12,x=distance/2,h=Math.sqrt(Math.max(0,L*L-x*x))*Math.sign(bend)
    const elbow=at(R-.83-x,h,.58),wrist=at(R-.83-distance,0,.82)
    const width=Math.min(1,Math.max(.70,4/count)),s=width*(.88+thickness*2)
    this.block(pool,'housing',root.clone().addScaledVector(n,.08),1.05*s,.78,.92,a-Math.PI/2)
    this.block(pool,'blade',root.clone().addScaledVector(n,.55),.82*s,.66,.20,a-Math.PI/2)
    for(const sign of [-1,1]){const p=root.clone().addScaledVector(t,sign*.41*s);this.beam(pool,'pin',p.clone().addScaledVector(n,-.45),p.clone().addScaledVector(n,.48),.22*s);if(quality!=='low')this.beam(pool,'fastener',p.clone().addScaledVector(n,.47),p.clone().addScaledVector(n,.57),.16*s)}
    for(const [p,q] of [[root,shoulder],[shoulder,elbow],[elbow,wrist]] as const){
      const side=new THREE.Vector3().crossVectors(n,q.clone().sub(p)).normalize(),offset=(.20+gap)*s
      for(const sign of [-1,1])this.beam(pool,'blade',p.clone().addScaledVector(side,sign*offset),q.clone().addScaledVector(side,sign*offset),.29*s,.37)
      const start=p.clone().addScaledVector(n,-.35),end=q.clone().addScaledVector(n,-.35),mid=start.clone().lerp(end,.55)
      this.beam(pool,'joint',start,mid,.18*s);this.beam(pool,'rail',mid,end,.09*s)
      this.beam(pool,'joint',q.clone().addScaledVector(n,-.30),q.clone().addScaledVector(n,.34),.32*s)
      this.beam(pool,'pin',q.clone().addScaledVector(n,.33),q.clone().addScaledVector(n,.46),.23*s)
      if(quality!=='low')this.beam(pool,'fastener',q.clone().addScaledVector(n,.46),q.clone().addScaledVector(n,.50),.13*s)
      const i=this.fixture(pool,p.clone().lerp(q,.22).addScaledVector(n,.34),p.clone().lerp(q,.78).addScaledVector(n,.34),.105*s,n,'primary',bank,index/count)
      pool.get('energy')!.mesh.setColorAt(i,this.glow(color,gain))
    }
    for(const sign of [-1,1]){
      const q=wrist.clone().addScaledVector(r,-.35).addScaledVector(t,sign*(.26+.20*grip)*s).addScaledVector(n,.10),end=q.clone().addScaledVector(r,-.38).addScaledVector(t,-sign*.12*s)
      this.beam(pool,'blade',wrist,q,.28*s,.35);this.beam(pool,'blade',q,end,.23*s,.29)
      const i=this.beam(pool,'tip',q.clone().addScaledVector(n,.23),end.clone().addScaledVector(n,.23),.075*s,.07);pool.get('tip')!.mesh.setColorAt(i,this.glow(accent,gain*.85))
    }
    const i=this.fixture(pool,root.clone().addScaledVector(t,.32*s).addScaledVector(n,.66),root.clone().addScaledVector(t,-.32*s).addScaledVector(n,.66),.13*s,n,'primary',bank,index/count);pool.get('energy')!.mesh.setColorAt(i,this.glow(color,gain))
  }
  apply(p:Read,input:Omit<ArmorInput,'phase'|'routePhase'>,phase:number,routePhase:number,quality:string){
    if(this.disposed)return
    const {THREE}=this.library,primary=p.color('primary'),secondary=p.color('secondary'),accent=p.color('accent'),structural=p.color('structural'),intensity=p.n('intensity',.75),energy=p.n('energy',0),spill=p.n('spill',.3)
    this.tint(this.metal,structural);this.metal.color.multiplyScalar(.88);this.tint(this.dark,structural);this.dark.color.multiplyScalar(.42);this.tint(this.wall,structural);this.wall.color.multiplyScalar(.54);this.tint(this.housing,structural);this.housing.color.multiplyScalar(.18)
    for(const material of [this.wall,this.metal,this.dark,this.accent,this.housing])material.envMapIntensity=p.n('reflection',.25)*1.25
    const hero=this.imported??this.defaultHero;this.defaultHero.root.visible=!this.imported&&p.on('model-visible');if(this.imported)this.imported.root.visible=p.on('model-visible');this.poseHero(hero,p,phase,input.safety,energy)
    this.bounds.copy(hero.box).applyMatrix4(this.fitTransform);this.bounds.getCenter(this.center);this.bounds.getSize(this.extent).multiplyScalar(.5)
    if(this.bounds.isEmpty()||!Number.isFinite(this.extent.lengthSq())){this.center.set(0,.12,1.35);this.extent.set(1,1,1)}
    const count=Number(p.text('plate-count','12')),perBank=count===24?8:count===18?6:4,poseInput={...input,phase,routePhase},orbit=input.orbitPhase??phase*Math.PI/16*input.safety
    const aperture=p.n('front-aperture',.72,.5,1),clearance=p.n('shell-clearance',.2,.12,.4),thickness=p.n('plate-thickness',.05,.02,.12),gap=p.n('seam-gap',.035,.01,.1)
    const lightLevel=p.n('interior-emission',.55)*intensity,high=p.n('high',0),air=p.n('air',0),down=p.n('downbeat',0),phrase=p.n('phrase',0)
    for(const batch of this.batches.values())batch.used=0
    for(let bank=0;bank<3;bank++){
      const R=5.1+.38*bank,z=[-6.5,-3.2,-.4][bank]!
      // Guideways never move. Carriages share a bank angle, maintaining exact spacing.
      const bankAngle=cyclotronBankAngle(bank,orbit,poseInput,perBank)
      for(let i=0;i<perBank;i++){
        const pose=armorPose(i,bank,poseInput),a=bankAngle+i*Math.PI*2/perBank
        // Back banks are axially separated. For any overlapping bank, enforce a conservative
        // radial keep-out around the transformed hero, including gripper and bevel clearance.
        const overlaps=this.bounds.min.z<=z+1.25&&this.bounds.max.z>=z-.65
        const heroRadial=Math.min(Math.hypot(Math.abs(this.center.x)+this.extent.x,Math.abs(this.center.y)+this.extent.y),HERO_RADIUS*p.n('model-scale',1,.5,1.2)+Math.hypot(this.center.x,this.center.y))
        const keepOut=overlaps?heroRadial+Math.max(.12,Math.max(this.extent.x,this.extent.y,this.extent.z)*clearance)+.95:1.65
        const requested=2.0+.36*(i%2)+(.45-pose.travel)*.72+(pose.angle-.48)*.28+(1-aperture)*.25
        const reach=cyclotronArmReach(R,requested,keepOut)
        const gain=lightLevel*(1.65+1.25*pose.pulse+.40*high+.25*air+.50*down+.25*phrase)
        this.arm(bank,i,perBank,a,reach,i%2===0?1:-1,pose.angle/(65*Math.PI/180),thickness,gap,quality,bank===1?secondary:primary,accent,gain)
      }
    }
    for(const fixture of this.fixtures){const wave=.5+.5*Math.cos(2*Math.PI*(fixture.phase-routePhase*(fixture.bank===1?-1:1)));const c=fixture.kind==='accent'?accent:fixture.kind==='secondary'||fixture.bank===1&&fixture.kind!=='dim'?secondary:primary;const gain=lightLevel*(fixture.kind==='dim'?.38:1.15)*(1+.65*wave+.45*down+.35*input.drop+.20*high);fixture.batch.mesh.setColorAt(fixture.index,this.glow(c,gain))}
    for(const batch of this.batches.values()){batch.mesh.count=batch.used;batch.mesh.instanceMatrix.needsUpdate=true;if(batch.mesh.instanceColor)batch.mesh.instanceColor.needsUpdate=true}
    const staticEnergy=this.statics.get('energy')!.mesh;if(staticEnergy.instanceColor)staticEnergy.instanceColor.needsUpdate=true
    const original=this.usesOriginalImportedLighting(p.text('material-mode','original'))
    this.spillLights.forEach((light,i)=>{const c=original?NEUTRAL_LIGHT:i===0?primary:secondary;light.color.setRGB(c[0]!,c[1]!,c[2]!,THREE.SRGBColorSpace);light.intensity=spill*intensity*(original?1.8+.6*energy:6+4*energy)})
    const heroColor=original?NEUTRAL_LIGHT:accent;this.heroLight.color.setRGB(heroColor[0]!,heroColor[1]!,heroColor[2]!,THREE.SRGBColorSpace);this.heroLight.intensity=p.n('hero-emission',.2)*(original?4:14);this.heroLight.visible=p.on('model-visible')
  }
  estimateAdditionalGpuBytes(){let bytes=0;for(const pool of [this.batches,this.statics])for(const {mesh} of pool.values())bytes+=mesh.instanceMatrix.array.byteLength+(mesh.instanceColor?.array.byteLength??0);for(const geo of this.geometries){for(const attr of Object.values(geo.attributes))bytes+=attr.array.byteLength;bytes+=geo.index?.array.byteLength??0}return bytes}
  dispose(){if(this.disposed)return;this.disposed=true;for(const pool of [this.batches,this.statics])pool.forEach(b=>b.mesh.dispose());this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.imported=null;this.fixtures.length=0}
}
