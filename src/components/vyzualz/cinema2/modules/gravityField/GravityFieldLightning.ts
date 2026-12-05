import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { GravityFieldLightningSequence } from './GravityFieldLightningSequence'
import type { GravityFieldPerformance } from './GravityFieldPerformance'

export interface GravityLightningClip { fps:number; frames:readonly (readonly Float32Array[])[]; maxSegments:number }
/** The binary contains evaluated Blender curves, not a replacement noise generator. */
export function parseGravityLightningClip(buffer:ArrayBuffer):GravityLightningClip {
 const view=new DataView(buffer)
 if(view.byteLength<20||view.getUint32(0,true)!==0x52414647||view.getUint32(4,true)!==1)throw new Error('Invalid Gravity Field lightning asset')
 const fps=view.getUint32(8,true),frameCount=view.getUint32(12,true),arcCount=view.getUint32(16,true)
 if(fps!==24||frameCount!==48||arcCount!==14)throw new Error('Unexpected Gravity Field lightning format')
 const frames:Float32Array[][]=[];let offset=20,maxSegments=0
 for(let frame=0;frame<frameCount;frame++){
  const arcs:Float32Array[]=[];let segments=0
  for(let arc=0;arc<arcCount;arc++){
   const count=view.getUint32(offset,true);offset+=4
   if(count>128||offset+count*16>buffer.byteLength)throw new Error('Truncated Gravity Field lightning curves')
   const points=new Float32Array(buffer,offset,count*4);offset+=count*16
   if(!points.every(Number.isFinite))throw new Error('Non-finite Gravity Field lightning curve')
   arcs.push(points);segments+=Math.max(0,count-1)
  }
  frames.push(arcs);maxSegments=Math.max(maxSegments,segments)
 }
 if(offset!==buffer.byteLength)throw new Error('Unexpected Gravity Field lightning data')
 return {fps,frames,maxSegments}
}

const dischargeRandom=(seed:number)=>{let n=Math.imul(seed+1907,374761393);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}

/** Source-derived channels with rapid breakdown, restrikes, branching and short afterglow. */
export class GravityFieldLightning {
 readonly group:T.Group
 private readonly core:T.InstancedMesh<T.CylinderGeometry,T.MeshBasicMaterial>
 private readonly aura:T.InstancedMesh<T.CylinderGeometry,T.ShaderMaterial>
 private readonly lights:T.PointLight[]
 private readonly sequence=new GravityFieldLightningSequence()
 private readonly halo:T.InstancedMesh<T.CylinderGeometry,T.ShaderMaterial>
 private readonly dummy:T.Object3D
 private readonly start:T.Vector3
 private readonly end:T.Vector3
 private readonly axis:T.Vector3
 private readonly side:T.Vector3
 private readonly up:T.Vector3
 private readonly point:T.Vector3
 private readonly previous:T.Vector3
 private readonly direction:T.Vector3
 private readonly vertical:T.Vector3
 private readonly forks:readonly T.Vector3[]
 private readonly forkDirection:T.Vector3
 private readonly color:T.Color
 private readonly hot:T.Color
 private readonly blue:T.Color
 private readonly amber:T.Color
 private frame=0
 private activeArcs=0
 private minimumRadius=0
 private segments=0
 private branches=0
 private peak=0
 private route='drift'
 private readonly connections:[number,number][]=[]
 private time=0
 private lastTime:number|null=null
 private epoch=-1
 private readonly capacity:number
 constructor(private readonly lib:Cinema2ThreeLibrary,private readonly clip:GravityLightningClip){
  const {THREE}=lib;this.group=new THREE.Group();this.group.name='GravityFieldAuthoredLightning'
  const geometry=new THREE.CylinderGeometry(1,1,1,3,1,true)
  this.capacity=clip.maxSegments+14*12
  const glowGeometry=new THREE.CylinderGeometry(1,1,1,10,1,true)
  const glow=(opacity:number)=>new THREE.InstancedMesh(glowGeometry,new THREE.ShaderMaterial({
   transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,
   uniforms:{glowOpacity:{value:opacity}},
   vertexShader:`varying vec3 glowColor; varying vec3 viewNormal; varying vec3 viewDirection;
    void main(){vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.0);viewNormal=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);viewDirection=-view.xyz;glowColor=instanceColor;gl_Position=projectionMatrix*view;}`,
   fragmentShader:`uniform float glowOpacity; varying vec3 glowColor; varying vec3 viewNormal; varying vec3 viewDirection;
    void main(){float facing=abs(dot(normalize(viewNormal),normalize(viewDirection)));gl_FragColor=vec4(glowColor,glowOpacity*pow(facing,2.0));}`,
  }),this.capacity)
  this.core=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),this.capacity)
  this.halo=glow(.25);this.aura=glow(.055)
  this.aura.name='GravityFieldLightningAura'
  this.lights=Array.from({length:3},(_,i)=>{const light=new THREE.PointLight(0xaaaaff,0,2.5,2);light.name=`GravityFieldArcLight${i}`;light.castShadow=false;this.group.add(light);return light})
  this.core.name='GravityFieldLightningCore';this.halo.name='GravityFieldLightningHalo'
  this.color=new THREE.Color();this.hot=new THREE.Color();this.blue=new THREE.Color();this.amber=new THREE.Color()
  for(const mesh of [this.core,this.halo,this.aura]){mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);for(let i=0;i<this.capacity;i++)mesh.setColorAt(i,this.color);this.group.add(mesh)}
  this.dummy=new THREE.Object3D();this.start=new THREE.Vector3();this.end=new THREE.Vector3();this.axis=new THREE.Vector3();this.side=new THREE.Vector3();this.up=new THREE.Vector3();this.point=new THREE.Vector3();this.previous=new THREE.Vector3();this.direction=new THREE.Vector3();this.vertical=new THREE.Vector3(0,1,0)
  this.forks=[new THREE.Vector3(),new THREE.Vector3()];this.forkDirection=new THREE.Vector3()
 }
 private constrain(point:T.Vector3,heroRadius:number){
  const radius=point.length(),safe=heroRadius+.15
  if(radius<safe){if(radius<.00001)point.copy(this.start);point.setLength(safe)}else if(radius>6.6)point.setLength(Math.max(safe,6.6))
 }
 private emit(start:T.Vector3,end:T.Vector3,radius:number,heroRadius:number){
  this.direction.copy(end).sub(start);const span=this.direction.length()
  if(span<.00001||this.segments>=this.capacity)return
  const closest=Math.max(0,Math.min(1,-start.dot(this.direction)/(span*span)))
  if(this.dummy.position.copy(start).addScaledVector(this.direction,closest).length()<heroRadius+.1)return
  this.minimumRadius=Math.min(this.minimumRadius,start.length(),end.length())
  this.dummy.position.copy(start).add(end).multiplyScalar(.5);this.dummy.quaternion.setFromUnitVectors(this.vertical,this.direction.divideScalar(span))
  this.dummy.scale.set(radius,span,radius);this.dummy.updateMatrix();this.core.setMatrixAt(this.segments,this.dummy.matrix);this.core.setColorAt(this.segments,this.hot)
  this.dummy.scale.set(radius*3.8,span,radius*3.8);this.dummy.updateMatrix();this.halo.setMatrixAt(this.segments,this.dummy.matrix);this.halo.setColorAt(this.segments,this.color)
  this.dummy.scale.set(radius*10,span,radius*10);this.dummy.updateMatrix();this.aura.setMatrixAt(this.segments,this.dummy.matrix);this.aura.setColorAt(this.segments,this.color)
  this.segments++
 }
 update(p:GravityFieldPerformance,quality:string,seconds:number,centers:readonly T.Vector3[],count:number,heroRadius:number,intensity:number){
  const {THREE}=this.lib
  const strength=p.n('lightning',.65),width=p.n('arc-width',1,.3,2.5),speed=p.n('arc-speed',1,0,3)
  if(p.epoch!==this.epoch||(this.lastTime!==null&&seconds<this.lastTime)){this.epoch=p.epoch;this.time=0;this.lastTime=null;this.sequence.reset()}
  // Shared elapsed seconds, deliberately independent of orbit speed, program speed and BPM.
  if(this.lastTime!==null&&p.running&&p.safety>0&&p.n('movement',.65)>0)this.time+=Math.max(0,Math.min(.1,seconds-this.lastTime))*speed*p.safety
  const advancing=p.running&&p.safety>0&&p.n('movement',.65)>0&&speed>0
  this.lastTime=seconds
  for(const light of this.lights)light.intensity=0
  this.group.visible=strength>0&&intensity>0&&count>1
  this.segments=0;this.activeArcs=0;this.branches=0;this.peak=0;this.minimumRadius=Infinity;this.connections.length=0;this.route=p.pattern??'drift'
  this.frame=Math.floor(this.time*90+1e-6)%this.clip.frames.length
  if(this.group.visible){
   const limit=Math.min(Math.round(p.n('arc-count',10,1,14)),quality==='low'?4:quality==='medium'?8:14),stride=quality==='low'?4:quality==='medium'?2:1
   const blue=p.color('lightning-blue'),amber=p.color('lightning-amber')
   this.blue.setRGB(blue[0]!,blue[1]!,blue[2]!,THREE.SRGBColorSpace);this.amber.setRGB(amber[0]!,amber[1]!,amber[2]!,THREE.SRGBColorSpace)
   const power=strength*intensity*(4+2*(p.response.high??0)+3*(p.response.kick??0)+4*(p.response.drop??0))
   this.sequence.update(p,this.time,centers,count,limit,advancing)
   let lightIndex=0
   for(let arc=0;arc<limit;arc++){
    const strike=this.sequence.strikes[arc]!
    if(!strike.active)continue
    const age=this.time-strike.born,seed=strike.serial
    // A full channel ignites on the musical event; rapid local restrikes supply
    // electrical detail while the rock-to-rock route stays readable.
    const pulse=(.25+.75*Math.exp(-age*24))*(.8+.2*Math.sin(age*230+arc))
    const sample=(strike.serial*7+arc*11)%this.clip.frames.length,points=this.clip.frames[sample]![arc]!
    if(points.length<8)continue
    this.start.copy(centers[strike.from]!);this.end.copy(centers[strike.to]!)
    this.axis.copy(this.end).sub(this.start);const length=this.axis.length();this.axis.divideScalar(length)
    this.side.copy(this.axis).cross(Math.abs(this.axis.y)<.9?this.vertical:this.direction.set(1,0,0)).normalize();this.up.copy(this.axis).cross(this.side)
    const brightness=power*pulse,thickness=.032*width*(.85+.15*Math.sqrt(pulse))
    this.color.copy(this.blue).lerp(this.amber,strike.serial%4===0?.85:.04).multiplyScalar(brightness)
    this.hot.setRGB(1,1,1).lerp(strike.serial%4===0?this.amber:this.blue,.18).multiplyScalar(brightness*1.8)
    const lightLimit=quality==='low'?1:quality==='medium'?2:3
    for(let contact=0;contact<2&&lightIndex<lightLimit;contact++){
     const light=this.lights[lightIndex++]!
     light.position.copy(this.start).lerp(this.end,contact===0?.16:.84)
     light.color.setRGB(1,1,1).lerp(strike.serial%4===0?this.amber:this.blue,.5);light.intensity=brightness*3
    }
    const size=points.length/4
    let previousRadius=0
    for(let index=0;index<size;index=Math.min(size-1,index+stride)){
     const k=index*4,envelope=Math.sin(Math.PI*index/(size-1)),jitter=envelope*length*.008
     const detail=index*12.9898+arc*7.37+this.time*173
     this.point.copy(this.start).addScaledVector(this.axis,points[k+2]!*length).addScaledVector(this.side,points[k]!*length*.14+Math.sin(detail)*jitter).addScaledVector(this.up,points[k+1]!*length*.14+Math.sin(detail*1.73)*jitter)
     this.constrain(this.point,heroRadius)
     for(let fork=0;fork<2;fork++){const at=Math.floor(size*(fork===0?.32:.64));if(index>=at&&index<at+stride)this.forks[fork]!.copy(this.point)}
     const radius=thickness*(.3+.7*points[k+3]!)
     if(index>0)this.emit(this.previous,this.point,Math.max(.0004,(radius+previousRadius)*.5),heroRadius)
     this.previous.copy(this.point);previousRadius=radius
     if(index===size-1)break
    }
    const forkCount=strike.drive<.65||p.pattern==='stillness'||quality==='low'?0:quality==='medium'?1:2
    this.color.multiplyScalar(.35);this.hot.multiplyScalar(.4)
    for(let fork=0;fork<forkCount;fork++){
     const origin=this.forks[fork]!,sign=fork===0?1:-1,reach=Math.min(.7,length*(.14+dischargeRandom(seed+fork+41)*.14))
     this.forkDirection.copy(this.side).multiplyScalar(sign).addScaledVector(this.up,dischargeRandom(seed+fork+97)-.5).addScaledVector(this.axis,.2).normalize()
     this.previous.copy(origin)
     for(let step=1;step<=6;step++){
      const t=step/6
      this.point.copy(origin).addScaledVector(this.forkDirection,reach*t).addScaledVector(this.up,Math.sin(step*9.2+this.time*191+seed)*reach*.07*Math.sin(Math.PI*t));this.constrain(this.point,heroRadius)
      this.emit(this.previous,this.point,thickness*.28*(1-t*.9),heroRadius);this.previous.copy(this.point)
     }
     this.branches++
    }
    this.connections.push([strike.from,strike.to]);this.activeArcs++;this.peak=Math.max(this.peak,brightness)
   }
  }
  for(const mesh of [this.core,this.halo,this.aura]){mesh.count=this.segments;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
  if(!Number.isFinite(this.minimumRadius))this.minimumRadius=0
 }
 inspect(){return {source:'Lightning Arcs Generator',frame:this.frame,time:this.time,activeArcs:this.activeArcs,branches:this.branches,segments:this.core.count,pattern:this.route,connections:this.connections.map(pair=>[...pair]),trigger:this.sequence.lastTrigger,illumination:this.lights.reduce((sum,light)=>sum+light.intensity,0),minimumRadius:this.minimumRadius,peak:this.peak,visible:this.group.visible}}
 estimateGpuBytes(){return [this.core.geometry,this.halo.geometry].reduce((sum,geometry)=>sum+Object.values(geometry.attributes).reduce((total,attr)=>total+attr.array.byteLength,0)+(geometry.index?.array.byteLength??0),0)+3*(this.core.instanceMatrix.array.byteLength+(this.core.instanceColor?.array.byteLength??0))}
 dispose(){this.core.geometry.dispose();this.halo.geometry.dispose();for(const light of this.lights)light.dispose();for(const mesh of [this.core,this.halo,this.aura]){mesh.material.dispose();mesh.dispose()}this.group.removeFromParent()}
}
