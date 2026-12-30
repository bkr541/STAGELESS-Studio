import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { createColossusStadium } from './ColossusStadium'
import { COLOSSUS_PALETTE, HERO_CENTER_Y, HERO_FLOOR_Y, HERO_OFFSET, HERO_SIZE, colossusShowPose, type ColossusInput } from './ColossusGeometry'

type Read = { n(key:string,fallback:number,min?:number,max?:number):number; text(key:string,fallback:string):string; on(key:string):boolean; color(key:keyof typeof COLOSSUS_PALETTE):readonly number[] }
interface Hero { root:T.Object3D; matrix:T.Matrix4; center:T.Vector3; fit:number; /** Height once fitted. */ height:number; materials:{material:T.MeshStandardMaterial; metalness:number; roughness:number; emissive:T.Color; emission:number}[] }
export type ColossusCameraPosition = readonly [number,number,number]
export interface ColossusClock { time:number; confettiAge:number; camera?:ColossusCameraPosition }
/** The hero and the stadium around it. Stadium geometry and materials are owned here; imported geometry/textures remain lease-owned. */
export class ColossusScene {
  private readonly geometries=new Set<T.BufferGeometry>()
  private readonly materials=new Set<T.Material>()
  private readonly stadium:ReturnType<typeof createColossusStadium>
  private readonly defaultHero:Hero
  private imported:Hero|null=null
  private readonly heroLight:T.PointLight
  private readonly v:T.Vector3
  private readonly quaternion:T.Quaternion
  private readonly transform:T.Matrix4
  private readonly translation:T.Matrix4
  private readonly rotation:T.Euler
  private readonly scale:T.Vector3
  private disposed=false
  constructor(private readonly library:Cinema2ThreeLibrary,root:T.Object3D){
    const {THREE}=library
    this.v=new THREE.Vector3();this.quaternion=new THREE.Quaternion();this.transform=new THREE.Matrix4();this.translation=new THREE.Matrix4();this.rotation=new THREE.Euler();this.scale=new THREE.Vector3()
    this.stadium=createColossusStadium(THREE,root)
    // An original open emblem with cutout and bevelled faces, rather than a third-party logo.
    const emblem=new THREE.Group();emblem.name='colossus-default-hero';root.add(emblem)
    const shape=new THREE.Shape();shape.moveTo(-2.65,-.78);shape.lineTo(-1.35,1.12);shape.lineTo(1.5,1.12);shape.lineTo(2.65,.05);shape.lineTo(1.35,-1.12);shape.lineTo(-1.5,-1.12);shape.closePath()
    const hole=new THREE.Path();hole.moveTo(-1.55,-.60);hole.lineTo(1.12,-.60);hole.lineTo(1.85,.05);hole.lineTo(1.22,.60);hole.lineTo(-1.1,.60);hole.lineTo(-1.78,-.52);hole.closePath();shape.holes.push(hole)
    const geo=this.geometry(new THREE.ExtrudeGeometry(shape,{depth:.40,bevelEnabled:true,bevelThickness:.09,bevelSize:.08,bevelSegments:2,steps:1,curveSegments:8}));geo.translate(0,0,-.2)
    const emblemMaterial=this.material(.67,.78,.27),sideMaterial=this.material(.19,.86,.29)
    const heroMesh=new THREE.Mesh(geo,[emblemMaterial,sideMaterial]);heroMesh.castShadow=true;heroMesh.receiveShadow=true;emblem.add(heroMesh)
    this.defaultHero=this.prepareHero(emblem)
    this.heroLight=new THREE.PointLight(0xeaf7ff,1,11,2);this.heroLight.position.set(0,2.5,4.7);root.add(this.heroLight)
  }
  private geometry<G extends T.BufferGeometry>(geo:G):G{this.geometries.add(geo);return geo}
  private material(color:number,metalness:number,roughness:number){const m=new this.library.THREE.MeshStandardMaterial({color:new this.library.THREE.Color().setScalar(color),metalness,roughness});this.materials.add(m);return m}
  private prepareHero(root:T.Object3D):Hero{
    const {THREE}=this.library;if(root.matrixAutoUpdate)root.updateMatrix();root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    const largest=Math.max(size.x,size.y,size.z),usable=Number.isFinite(largest)&&largest>1e-6
    const fit=usable?Math.min(HERO_SIZE.width/Math.max(size.x,1e-6),HERO_SIZE.height/Math.max(size.y,1e-6),HERO_SIZE.depth/Math.max(size.z,1e-6)):1
    const materials:Hero['materials']=[];const seen=new Set<T.Material>()
    root.traverse((object:T.Object3D)=>{const mesh=object as T.Mesh;if(!mesh.isMesh)return;mesh.castShadow=true;mesh.receiveShadow=true;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){const m=material as T.MeshStandardMaterial;if(m.isMeshStandardMaterial&&!seen.has(m)){seen.add(m);materials.push({material:m,metalness:m.metalness,roughness:m.roughness,emissive:m.emissive.clone(),emission:m.emissiveIntensity})}}})
    const matrix=root.matrix.clone();root.matrixAutoUpdate=false;return {root,matrix,center,fit,height:usable?size.y*fit:0,materials}
  }
  attachModel(root:T.Object3D){this.imported=this.prepareHero(root)}
  detachModel(root:T.Object3D){if(this.imported?.root===root)this.imported=null}
  private poseHero(hero:Hero,p:Read,phase:number,safety:number,energy:number,face:{yaw:number;pitch:number;scale:number}){
    const {THREE}=this.library;const motion=p.n('hero-motion',.2)*safety*(.7+.3*energy),grow=p.n('model-scale',1,.5,1.2)*face.scale,f=hero.fit*grow,rad=Math.PI/180
    // Idle motion is a slight left-right sway (yaw) only: no pitch, roll or vertical bob.
    this.rotation.set(face.pitch+p.n('model-pitch',0,-25,25)*rad,face.yaw+p.n('model-yaw',0,-180,180)*rad+.04*motion*Math.sin(phase*.4),p.n('model-roll',0,-20,20)*rad,'YXZ');this.quaternion.setFromEuler(this.rotation)
    this.v.set(p.n('model-x',0,-.2,.2)*HERO_OFFSET/.2,Math.max(HERO_CENTER_Y,HERO_FLOOR_Y+hero.height*grow/2)+p.n('model-y',0,-.2,.2)*HERO_OFFSET/.2,p.n('model-z',0,-.2,.2)*HERO_OFFSET/.2);this.scale.setScalar(f)
    this.transform.compose(this.v,this.quaternion,this.scale).multiply(this.translation.makeTranslation(-hero.center.x,-hero.center.y,-hero.center.z)).multiply(hero.matrix);hero.root.matrix.copy(this.transform);hero.root.matrixWorldNeedsUpdate=true
    const mode=p.text('material-mode','original'),accent=p.color('accent')
    for(const item of hero.materials){const m=item.material;m.metalness=mode==='brushed'?Math.max(.8,item.metalness):item.metalness;m.roughness=mode==='brushed'?.32:item.roughness;m.emissive.copy(item.emissive);m.emissiveIntensity=item.emission;if(mode==='edge'){m.emissive.setRGB(accent[0]!,accent[1]!,accent[2]!,THREE.SRGBColorSpace);m.emissiveIntensity=.25*p.n('hero-emission',.2)}}
  }
  apply(p:Read,input:Omit<ColossusInput,'phase'>,phase:number,quality:string,clock:ColossusClock={time:0,confettiAge:-1}){
    if(this.disposed)return
    const accent=p.color('accent'),energy=p.n('energy',0),intensity=p.n('intensity',.75)
    this.stadium.apply({
      background:p.color('background'),structural:p.color('structural'),primary:p.color('primary'),secondary:p.color('secondary'),accent,
      intensity,spill:p.n('spill',.3),floodlights:p.n('floodlights',.6),boards:p.n('led-boards',.6),confetti:p.n('confetti',.7),phase,time:clock.time,
      kick:input.kick,bass:input.bass,mid:input.mid,high:input.high,downbeat:p.n('downbeat',0),confettiAge:clock.confettiAge,quality,pose:colossusShowPose({...input,phase}),
    })
    this.heroLight.color.setRGB(accent[0]!,accent[1]!,accent[2]!,this.library.THREE.SRGBColorSpace);this.heroLight.intensity=p.n('hero-emission',.2)*22;this.heroLight.visible=p.on('model-visible')
    const [x,y,z]=clock.camera??[0,0,1]
    // Turn to the camera and lean toward a high or low one; hung larger when seen from far above.
    const elevation=Math.atan2(y,Math.hypot(x,z)),steep=Math.max(0,Math.min(1,(Math.abs(elevation)-.6)/.7))
    const face={yaw:Math.atan2(x,z),pitch:-elevation*(.5+.42*steep),scale:1+Math.max(0,Math.min(1,(Math.hypot(x,y,z)-20)/22))*.8}
    this.heroLight.position.set(Math.sin(face.yaw)*4.7,2.5,Math.cos(face.yaw)*4.7)
    this.defaultHero.root.visible=!this.imported&&p.on('model-visible');if(this.imported)this.imported.root.visible=p.on('model-visible');this.poseHero(this.imported??this.defaultHero,p,phase,input.safety,energy,face)
  }
  estimateAdditionalGpuBytes(){return this.stadium.estimateGpuBytes()}
  dispose(){if(this.disposed)return;this.disposed=true;this.stadium.dispose();this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.imported=null}
}
