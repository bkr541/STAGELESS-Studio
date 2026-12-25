import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

type Binding = { bone: Three.Bone; rest: Three.Vector3; target: Three.Object3D; role: 'torso'|'head'|'deltoid'|'shoulder'|'elbow'|'forearm'|'wrist'|'hip'|'knee'|'foot'; side: number; twist?: Three.Quaternion; untwistParent?: Three.Quaternion }
export type ArcAngelBodyTargets = { axis: Three.Group; head: Three.Group; arms: readonly {shoulder:Three.Group;elbow:Three.Group;wrist:Three.Group;side:number}[]; legs: readonly {hip:Three.Group;knee:Three.Group;side:number}[] }
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
/** Arm joints in source-mesh units, measured from the supplied body (x is mirrored per side). */
const SHOULDER=[.142,1.31,-.04] as const, ELBOW=[.19,1.08,-.06] as const, WRIST=[.27,.88,-.012] as const
/** Cumulative twist about each arm segment: the source hangs with palms to the thighs, the reference offers them upward. */
const TWIST={shoulder:.52,elbow:1.05,forearm:1.62,wrist:2.18} as const
/** Below this height the arm is a separate tube in the source mesh; the shoulder starts above it. */
const ARMPIT_Y=1.215

/**
 * How much of each vertex follows its arm. The boundary is the real shoulder (armpit to acromion), reached along the mesh surface
 * from the fingertips, so the whole deltoid leaves with the arm and the chest, ribs and hips never do.
 */
function armWeights(positions:Three.BufferAttribute|Three.InterleavedBufferAttribute,adjacency:readonly Set<number>[]) {
  const count=positions.count,weight=new Float32Array(count)
  const distance=(i:number)=>(Math.abs(positions.getX(i))-.118)*.977-(positions.getY(i)-1.225)*.215
  for(const side of [-1,1]){
    let tip=-1
    for(let i=0;i<count;i++)if(positions.getX(i)*side>0&&positions.getY(i)>.7&&positions.getY(i)<.9&&(tip<0||positions.getX(i)*side>positions.getX(tip)*side))tip=i
    if(tip<0)continue
    const arm=new Set([tip]),queue=[tip]
    const flood=(accept:(i:number)=>boolean)=>{while(queue.length)for(const next of adjacency[queue.pop()!]!)if(!arm.has(next)&&accept(next)){arm.add(next);queue.push(next)}}
    flood(i=>positions.getY(i)<ARMPIT_Y)
    queue.push(...arm)
    flood(i=>positions.getY(i)>=ARMPIT_Y&&positions.getY(i)<1.42&&distance(i)>-.028)
    for(const i of arm)weight[i]=smooth(-.028,.032,distance(i))
  }
  // Relax only the shoulder band, along connected triangles, so the joint bends as one surface.
  let current=weight
  const band=Array.from({length:count},(_,i)=>positions.getY(i)>1.17&&Math.abs(distance(i))<.045)
  for(let iteration=0;iteration<6;iteration++){
    const next=current.slice()
    for(let i=0;i<count;i++)if(band[i]&&adjacency[i]!.size){let sum=0;for(const neighbor of adjacency[i]!)sum+=current[neighbor]!;next[i]=(current[i]!+sum/adjacency[i]!.size)/2}
    current=next
  }
  return current
}

/** Continuous supplied anatomy, fitted once and deformed on the GPU by the existing choreography joints. */
export class ArcAngelBodyRig {
  readonly mesh: Three.SkinnedMesh
  private readonly bindings: Binding[]=[]
  private readonly skeleton: Three.Skeleton
  private readonly geometry: Three.BufferGeometry
  private disposed=false

  constructor(private readonly library:Cinema2ThreeLibrary,source:Three.Object3D,private readonly targets:ArcAngelBodyTargets,material:Three.Material) {
    const T=library.THREE
    targets.axis.updateWorldMatrix(true,true)
    const sourceMeshes:Three.Mesh[]=[]
    source.updateWorldMatrix(true,true);source.traverse(o=>{if((o as Three.Mesh).isMesh)sourceMeshes.push(o as Three.Mesh)})
    if(sourceMeshes.length!==1)throw new Error('ARC ANGEL body requires its single continuous source mesh.')
    this.geometry=sourceMeshes[0]!.geometry.clone().applyMatrix4(sourceMeshes[0]!.matrixWorld)
    // Keep one common source space. Independent per-part fit matrices caused the prior torn silhouette.
    const scale=3.6, floor=-3.95
    const bind=(role:Binding['role'],target:Three.Object3D,at:readonly number[],parent?:number,side=0)=>{
      const bone=new T.Bone();bone.name=`arc-angel-skin-${role}-${side}`
      const rest=new T.Vector3(at[0]!*scale,at[1]!*scale+floor,at[2]!*scale)
      if(parent!==undefined){bone.position.copy(rest).sub(this.bindings[parent]!.rest);this.bindings[parent]!.bone.add(bone)}
      else{bone.position.copy(rest);targets.axis.add(bone)}
      this.bindings.push({bone,rest,target,role,side});return this.bindings.length-1
    }
    const torso=bind('torso',targets.axis,[0,1.15,0])
    const head=bind('head',targets.head,[0,1.365,0],torso)
    const armBindings=new Map<number,number[]>(),legBindings=new Map<number,number[]>()
    for(const arm of targets.arms){
      const side=arm.side,at=(joint:readonly number[])=>[side*joint[0]!,joint[1]!,joint[2]!]
      const deltoid=bind('deltoid',arm.shoulder,at(SHOULDER),torso,side)
      const upper=bind('shoulder',arm.shoulder,at(SHOULDER),torso,side)
      const lower=bind('elbow',arm.elbow,at(ELBOW),upper,side)
      const roll=bind('forearm',arm.elbow,at(ELBOW.map((v,i)=>(v+WRIST[i]!)/2)),lower,side)
      const hand=bind('wrist',arm.wrist,at(WRIST),roll,side)
      armBindings.set(side,[deltoid,upper,lower,roll,hand])
      const along=(from:number,to:number)=>this.bindings[to]!.rest.clone().sub(this.bindings[from]!.rest).normalize()
      const upperAxis=along(upper,lower),foreAxis=along(lower,hand)
      const twist=(index:number,axis:Three.Vector3,angle:number,parent?:number)=>{
        const binding=this.bindings[index]!
        binding.twist=new T.Quaternion().setFromAxisAngle(axis,-side*angle)
        binding.untwistParent=parent===undefined?new T.Quaternion():this.bindings[parent]!.twist!.clone().invert()
      }
      twist(upper,upperAxis,TWIST.shoulder);twist(lower,foreAxis,TWIST.elbow,upper);twist(roll,foreAxis,TWIST.forearm,lower);twist(hand,foreAxis,TWIST.wrist,roll)
    }
    for(const leg of targets.legs){
      const side=leg.side,thigh=bind('hip',leg.hip,[side*.075,.835,-.005],torso,side)
      const shin=bind('knee',leg.knee,[side*.112,.48,-.005],thigh,side)
      const foot=bind('foot',leg.knee,[side*.112,.105,-.045],shin,side)
      legBindings.set(side,[thigh,shin,foot])
    }
    const positions=this.geometry.getAttribute('position'),skinIndices=new Uint16Array(positions.count*4),skinWeights=new Float32Array(positions.count*4)
    const adjacency=Array.from({length:positions.count},()=>new Set<number>())
    for(let i=0;i<this.geometry.index!.count;i+=3){const ids=[this.geometry.index!.getX(i),this.geometry.index!.getX(i+1),this.geometry.index!.getX(i+2)];for(let j=0;j<3;j++){adjacency[ids[j]!]!.add(ids[(j+1)%3]!);adjacency[ids[(j+1)%3]!]!.add(ids[j]!)}}
    const armMasks=armWeights(positions,adjacency)
    const point=new T.Vector3(),offset=new T.Vector3()
    const armFrames=new Map([-1,1].map(side=>{
      const at=(joint:readonly number[])=>new T.Vector3(side*joint[0]!,joint[1]!,joint[2]!)
      const elbow=at(ELBOW),wrist=at(WRIST),upper=elbow.clone().sub(at(SHOULDER)).normalize(),fore=wrist.clone().sub(elbow),length=fore.length()
      fore.normalize()
      return [side,{elbow,wrist,fore,length,bend:upper.add(fore).normalize()}] as const
    }))
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),side=x<0?-1:1,weights=new Map<number,number>()
      const add=(index:number,weight:number)=>{if(weight>0)weights.set(index,(weights.get(index)??0)+weight)}
      const armMask=armMasks[i]!,legMask=(1-armMask)*(1-smooth(.78,.94,y)),headMask=(1-armMask)*(1-legMask)*smooth(1.34,1.40,y)
      const [deltoid,upper,lower,roll,hand]=armBindings.get(side)!,frame=armFrames.get(side)!
      point.set(x,y,z)
      const fore=smooth(-.04,.04,offset.subVectors(point,frame.elbow).dot(frame.bend))
      const rolled=smooth(.2,.75,offset.dot(frame.fore)/frame.length)
      const palm=smooth(-.025,.025,offset.subVectors(point,frame.wrist).dot(frame.fore))
      // Across the shoulder the weight steps torso -> half-turned deltoid -> upper arm, which keeps its volume when the arm lifts.
      const upperShare=1-fore,half=1-Math.abs(armMask*2-1)
      add(upper!,upperShare*Math.max(0,armMask*2-1));add(deltoid!,upperShare*half)
      add(lower!,armMask*fore*(1-palm)*(1-rolled));add(roll!,armMask*fore*(1-palm)*rolled);add(hand!,armMask*fore*palm)
      const [thigh,shin,foot]=legBindings.get(side)!,knee=smooth(.43,.53,y),ankle=1-smooth(.08,.15,y)
      add(thigh!,legMask*knee);add(shin!,legMask*(1-knee)*(1-ankle));add(foot!,legMask*(1-knee)*ankle)
      add(head,headMask)
      add(torso,Math.max(0,1-legMask-headMask-armMask*fore-upperShare*(Math.max(0,armMask*2-1)+half)))
      // Preserve the supplied facial, breast and abdominal anatomy instead of clamping them into planes.
      positions.setXYZ(i,x*scale,y*scale+floor,z*scale)
      const entries=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=entries.reduce((n,e)=>n+e[1],0)
      for(let j=0;j<entries.length;j++){skinIndices[i*4+j]=entries[j]![0];skinWeights[i*4+j]=entries[j]![1]/sum}
    }
    this.geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));this.geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4))
    this.geometry.computeVertexNormals();this.geometry.computeBoundingBox();this.geometry.computeBoundingSphere()
    targets.axis.updateWorldMatrix(true,true)
    this.skeleton=new T.Skeleton(this.bindings.map(b=>b.bone))
    this.skeleton.calculateInverses()
    this.mesh=new T.SkinnedMesh(this.geometry,material);this.mesh.name='arc-angel-continuous-body'
    this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=false
    targets.axis.add(this.mesh);this.mesh.bind(this.skeleton,targets.axis.matrixWorld)
    this.update()
  }
  update(){
    const T=this.library.THREE,euler=new T.Euler(),pose=new T.Quaternion()
    /** Retarget a choreography delta onto a twisted arm joint: the bend stays in the untwisted frame. */
    const arm=(binding:Binding,x:number,y:number,z:number)=>{
      pose.setFromEuler(euler.set(x,y,z))
      binding.bone.quaternion.copy(binding.untwistParent!).multiply(pose).multiply(binding.twist!)
    }
    for(const binding of this.bindings){
      const {bone,target,role,side}=binding,r=target.rotation
      // Signed so that positive always means "outward and up" on either arm; the neutral gesture reads as zero.
      switch(role){
        case 'torso':bone.rotation.set(0,0,0);break
        case 'head':bone.rotation.set(r.x-.08,r.y,r.z);break
        case 'shoulder':arm(binding,r.x,r.y*side,side*clamp(.62+(r.z*side+.72),.15,1.3));break
        case 'elbow':{
          const bend=r.z+.33
          // An elbow folds forward and never hyper-extends sideways.
          arm(binding,-clamp(.2+bend*.4,0,.55),r.y*side,side*clamp(.28+bend*.45,.08,.55))
          break
        }
        case 'forearm':arm(binding,0,0,0);break
        case 'wrist':arm(binding,clamp(r.x-.06,-.25,.25),r.y*side,side*clamp(.06+r.z*.5,-.12,.3));break
        case 'hip':bone.rotation.set(target.parent!.rotation.x+r.x,r.y,r.z+target.parent!.rotation.z);break
        case 'knee':bone.rotation.set(target.parent!.rotation.x+r.x,r.y,r.z);break
        case 'foot':bone.rotation.set(.95,0,0);break
      }
    }
    for(const binding of this.bindings)if(binding.role==='deltoid'){
      const upper=this.bindings.find(b=>b.role==='shoulder'&&b.side===binding.side)!.bone
      binding.bone.quaternion.identity().slerp(upper.quaternion,.5)
    }
    this.targets.axis.updateWorldMatrix(true,true);this.skeleton.update()
  }
  armSegments(){
    const segments:{start:Three.Bone;end:Three.Bone;radius:number}[]=[]
    for(const side of [-1,1]){
      const arm=this.bindings.filter(b=>b.side===side&&['shoulder','elbow','wrist'].includes(b.role))
      segments.push({start:arm[0]!.bone,end:arm[1]!.bone,radius:.22},{start:arm[1]!.bone,end:arm[2]!.bone,radius:.17})
    }
    return segments
  }
  inspect(){return{bodyTopology:'continuous-skinned',bodyVertices:this.geometry.getAttribute('position').count,bodyTriangles:(this.geometry.index?.count??this.geometry.getAttribute('position').count)/3,bodyBones:this.bindings.length}}
  dispose(){if(this.disposed)return;this.disposed=true;this.mesh.removeFromParent();for(const b of this.bindings)b.bone.removeFromParent();this.geometry.dispose();this.skeleton.dispose()}
}
