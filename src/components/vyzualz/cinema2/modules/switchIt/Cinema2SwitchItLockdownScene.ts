import type * as Three from 'three'
import { buildSwitchItHuman, buildSwitchItEyes } from './Cinema2SwitchItGeometry'
import { buildSwitchItMaskGeometry, SWITCH_IT_MASK_REGISTRATION } from './Cinema2SwitchItMask'
import { createSwitchItFlecks } from './Cinema2SwitchItFlecks'
import { lockdownRegion, LOCKDOWN_REGION_COUNT, resolveLockdownFrame } from './Cinema2SwitchItLockdownMotion'
import type { SwitchItPose, SwitchItVisualControls } from './Cinema2SwitchItMotion'

/** Native scene content, rendered by the existing Switch It renderer into the engine's world target. */
export class Cinema2SwitchItLockdownScene {
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.Material[] = []
  private readonly textures: Three.Texture[] = []
  private readonly character: Three.Group
  private readonly maskParts: Array<{ mesh: Three.Mesh; region: number }> = []
  private readonly maskMaterials: Three.MeshStandardMaterial[] = []
  private readonly fixtures: Array<{ material: Three.MeshStandardMaterial; order: number }> = []
  private readonly skin: Three.MeshStandardMaterial
  private readonly eyes: Three.MeshBasicMaterial
  private readonly cool: Three.DirectionalLight
  private readonly key: Three.SpotLight
  private readonly back: Three.PointLight
  private readonly ambient: Three.HemisphereLight
  private readonly relief = { value: 0 }
  private readonly flecks
  private readonly fleckUniforms

  constructor(private readonly T: typeof Three, scene: Three.Scene, source: Three.Object3D) {
    const character = this.character = new T.Group()
    scene.add(character)
    const own = <M extends Three.Material>(m: M): M => { this.materials.push(m); return m }
    const mesh = (g: Three.BufferGeometry, m: Three.Material, parent: Three.Object3D = scene) => {
      this.geometries.push(g)
      const object = new T.Mesh(g,m); parent.add(object); object.receiveShadow=true; return object
    }
    this.skin = own(new T.MeshStandardMaterial({ color:0x18212d, roughness:.58, metalness:.18, flatShading:true, side:T.DoubleSide }))
    this.skin.onBeforeCompile=shader=>{
      shader.uniforms.uLockRelief=this.relief
      shader.vertexShader='attribute float aSeed; uniform float uLockRelief;\n'+shader.vertexShader
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normal*uLockRelief*(.25+.75*aSeed);')
    }
    this.skin.customProgramCacheKey=()=> 'switch-it-lockdown-skin-v1'
    const human = buildSwitchItHuman(T)
    const body=mesh(human,this.skin,character);body.castShadow=true
    this.eyes=own(new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}))
    for(const g of buildSwitchItEyes(T))mesh(g,this.eyes,character)
    this.fleckUniforms={uReach:{value:0},uParticlePhase:{value:0},uFlecks:{value:0},uGesture:{value:0},uEnergy:{value:new T.Vector3(1,1,1)},uMaster:{value:1}}
    this.flecks=createSwitchItFlecks(T,human,this.fleckUniforms)
    character.add(this.flecks.mesh);this.geometries.push(this.flecks.geometry);this.materials.push(this.flecks.material)

    // Partition indexed triangles once, retaining all source UVs, tangent/normal data and material maps.
    // Full possession reunites the original exact topology; no screen-space mask overlay or random discard.
    const textureCopies=new Map<Three.Texture,Three.Texture>()
    for(const part of buildSwitchItMaskGeometry(T,source)){
      const material=own(part.material.clone());this.maskMaterials.push(material)
      const entries=material as unknown as Record<string,unknown>
      for(const [key,value] of Object.entries(entries))if((value as Three.Texture|null)?.isTexture){
        const original=value as Three.Texture
        let copy=textureCopies.get(original)
        if(!copy){copy=original.clone();copy.needsUpdate=true;textureCopies.set(original,copy);this.textures.push(copy)}
        entries[key]=copy
      }
      material.transparent=false;material.opacity=1;material.depthWrite=true;material.depthTest=true;material.side=T.FrontSide
      material.roughness=.44;material.metalness=.22
      material.emissiveMap=null
      const geometry=part.geometry,p=geometry.getAttribute('position'),indices=geometry.index
      const groups=Array.from({length:LOCKDOWN_REGION_COUNT},()=>[] as number[])
      const count=indices?.count??p.count
      for(let i=0;i<count;i+=3){
        const a=indices?indices.getX(i):i,b=indices?indices.getX(i+1):i+1,c=indices?indices.getX(i+2):i+2
        const r=lockdownRegion((p.getX(a)+p.getX(b)+p.getX(c))/3,(p.getY(a)+p.getY(b)+p.getY(c))/3)
        groups[r].push(a,b,c)
      }
      for(let region=0;region<groups.length;region++){
        if(!groups[region].length)continue
        const g=geometry.clone();g.clearGroups();g.setIndex(groups[region]);g.setDrawRange(0,groups[region].length)
        const object=mesh(g,material,character);object.position.z=SWITCH_IT_MASK_REGISTRATION.depthOffset;object.castShadow=true
        this.maskParts.push({mesh:object,region})
      }
      geometry.dispose()
    }

    // Dark machined containment: receding, tapered metal portals, integrated LED strips and real rear/floor surfaces.
    const noise=new Uint8Array(128*128*4);let seed=14921
    for(let i=0;i<noise.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=112+(seed>>>25);noise.set([v,v,v,255],i)}
    const grain=new T.DataTexture(noise,128,128);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,3);grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;this.textures.push(grain)
    const steel=own(new T.MeshStandardMaterial({color:0x141922,roughness:.78,metalness:.25,bumpMap:grain,bumpScale:.018}))
    const inner=own(new T.MeshStandardMaterial({color:0x281c1b,roughness:.72,metalness:.22,bumpMap:grain,bumpScale:.012}))
    const recess=own(new T.MeshStandardMaterial({color:0x0b0d12,roughness:.9,metalness:.08,bumpMap:grain,bumpScale:.012}))
    const box=(size:[number,number,number],position:[number,number,number],mat:Three.Material)=>{
      const o=mesh(new T.BoxGeometry(...size),mat);o.position.set(...position);return o
    }
    const beam=(a:Three.Vector3,b:Three.Vector3,width:number,depth:number,mat:Three.Material)=>{
      const o=mesh(new T.BoxGeometry(width,a.distanceTo(b),depth),mat)
      o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return o
    }
    const fixture=(order:number)=>{
      const mat=own(new T.MeshStandardMaterial({color:0x0c0807,emissive:0xff290e,emissiveIntensity:0,roughness:.44,metalness:.05}))
      this.fixtures.push({material:mat,order});return mat
    }
    for(let i=0;i<4;i++){
      const z=-1.18-i*.82, bottom=2.93-i*.06, top=1.87-i*.035
      for(const sign of [-1,1]){
        const a=new T.Vector3(sign*bottom,-1.94,z),b=new T.Vector3(sign*top,2.53,z)
        beam(a,b,.43,.48,steel)
        const inward=-sign*.135
        beam(a.clone().add(new T.Vector3(inward,0,.255)),b.clone().add(new T.Vector3(inward,0,.255)),.13,.08,inner)
        // Only the near pair has the prominent slanted light from the approved composition.
        if(i===0)beam(a.clone().lerp(b,.025).add(new T.Vector3(inward,0,.31)),a.clone().lerp(b,.97).add(new T.Vector3(inward,0,.31)),.062,.035,fixture(2))
      }
      const y=2.22-i*.055
      box([top*2+.42,.30,.42],[0,y,z],steel)
      if(i<3)box([top*2-.18,.048,.045],[0,y-.115,z+.23],fixture(i))
    }
    box([12,.20,13],[0,-2.05,-2.2],recess)
    box([9,7,.3],[0,.55,-4.82],recess)
    for(const sign of [-1,1])box([.3,6.7,8],[sign*4.2,.35,-2.3],steel)

    this.ambient=new T.HemisphereLight(0xa5b6d1,0x25110d,.13);scene.add(this.ambient)
    this.cool=new T.DirectionalLight(0xa7c7ff,1);this.cool.position.set(-3.6,1.7,4);scene.add(this.cool)
    this.key=new T.SpotLight(0xff3212,27,14,.65,.7,1.35);this.key.position.set(1.15,3.7,4.4);this.key.target.position.set(0,.2,.1);scene.add(this.key,this.key.target)
    this.key.shadow.camera.near=.3;this.key.shadow.camera.far=14;this.key.shadow.bias=-.00025;this.key.shadow.normalBias=.012
    this.back=new T.PointLight(0xff290f,8,9,1.4);this.back.position.set(0,1.35,-2.2);scene.add(this.back)
  }

  update(pose:SwitchItPose,c:SwitchItVisualControls,quality:'low'|'medium'|'high'):boolean {
    const f=resolveLockdownFrame(pose,c),T=this.T,master=c.master
    const color=(target:Three.Color,value:readonly[number,number,number])=>target.setRGB(...value,T.SRGBColorSpace)
    this.character.scale.setScalar(c.portraitScale)
    const head=c.headMotion??.65
    this.character.rotation.set(.022*Math.sin(f.phase*.5)*head,.065*Math.sin(f.phase*.25)*head*(1-.5*f.assembly),.009*Math.sin(f.phase*.5)*head)
    this.relief.value=c.relief*(.35+.65*(1-f.assembly))
    this.skin.color.setRGB(...c.shell);this.skin.color.multiplyScalar(.85)
    color(this.cool.color,c.rim);this.cool.intensity=master*(.42+.88*f.assembly)
    this.ambient.intensity=.12*master
    color(this.key.color,c.skull);this.key.intensity=master*(.55+f.illumination*45)
    color(this.back.color,c.column);this.back.intensity=master*c.columnIntensity*f.illumination*9
    color(this.eyes.color,c.energy);this.eyes.color.multiplyScalar(c.eyeIntensity*master);this.eyes.visible=c.eyesEnabled&&c.eyeIntensity>0&&master>0
    for(const mat of this.maskMaterials){
      color(mat.color,c.skull);mat.color.r=mat.color.r*.76+.24;mat.color.g=mat.color.g*.76+.24;mat.color.b=mat.color.b*.76+.24
      color(mat.emissive,c.skull);mat.emissiveIntensity=master*(.012+.035*f.impact+.10*(c.flareEnabled?c.flareStrength*Math.max(pose.flare,c.audioFlare):0))
    }
    for(const {mesh,region} of this.maskParts){
      const progress=f.regions[region],gap=(1-progress)*Math.min(.8,c.reach)*c.fragmentAmount*(.75+.25*Math.min(1,c.audioLift+c.audioCrest))
      const x=region===0?-1:region===1?1:0, y=region===2?1:region===3?-1:0
      mesh.visible=progress>.035&&master>0
      mesh.position.set(x*gap*.62,y*gap*.45,SWITCH_IT_MASK_REGISTRATION.depthOffset+gap*.28)
    }
    for(const {material,order} of this.fixtures){
      // Top fixtures charge in sequence, the near portal closes last; no random flicker.
      const charge=Math.max(0,Math.min(1,(f.illumination-order*.12)/(.66-order*.12)))
      color(material.emissive,c.column);material.emissiveIntensity=master*c.columnIntensity*charge*1.75
    }
    this.fleckUniforms.uReach.value=c.reach;this.fleckUniforms.uParticlePhase.value=c.particlePhase
    this.fleckUniforms.uFlecks.value=c.flecks*c.fragmentAmount;this.fleckUniforms.uGesture.value=Math.min(1,pose.peel+pose.crown+c.audioLift+c.audioCrest)
    this.fleckUniforms.uEnergy.value.fromArray(c.energy);this.fleckUniforms.uMaster.value=master
    this.flecks.mesh.visible=c.flecks>0&&c.reach>0&&c.fragmentAmount>0&&master>0
    this.flecks.geometry.setDrawRange(0,quality==='low'?40:quality==='medium'?96:160)
    const size=quality==='high'?1024:512
    this.key.castShadow=quality!=='low'&&master>0
    if(this.key.castShadow&&this.key.shadow.mapSize.x!==size){this.key.shadow.map?.dispose();this.key.shadow.map=null;this.key.shadow.mapPass?.dispose();this.key.shadow.mapPass=null;this.key.shadow.mapSize.set(size,size)}
    return this.key.castShadow
  }
  estimateGpuBytes():number {
    return this.geometries.reduce((sum,g)=>sum+(g.index?.array.byteLength??0)+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0),0)+this.textures.reduce((sum,t)=>{const image=t.image as {width?:number;height?:number}|undefined;return sum+(image?.width??0)*(image?.height??0)*4*4/3},0)+this.key.shadow.mapSize.x*this.key.shadow.mapSize.y*8
  }
  dispose(){
    this.key.shadow.map?.dispose();this.key.shadow.mapPass?.dispose()
    for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose()
  }
}
