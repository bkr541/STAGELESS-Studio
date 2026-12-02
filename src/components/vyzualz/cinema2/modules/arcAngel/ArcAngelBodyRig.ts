import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

type Binding = { bone: Three.Bone; rest: Three.Vector3; target: Three.Object3D; role: 'torso'|'head'|'shoulder'|'elbow'|'wrist'|'hip'|'knee'|'foot'; side: number }
export type ArcAngelBodyTargets = { axis: Three.Group; head: Three.Group; arms: readonly {shoulder:Three.Group;elbow:Three.Group;wrist:Three.Group;side:number}[]; legs: readonly {hip:Three.Group;knee:Three.Group;side:number}[] }
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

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
      const side=arm.side,upper=bind('shoulder',arm.shoulder,[side*.142,1.31,0],torso,side)
      const lower=bind('elbow',arm.elbow,[side*.188,1.08,0],upper,side)
      const hand=bind('wrist',arm.wrist,[side*.273,.88,0],lower,side)
      armBindings.set(side,[upper,lower,hand])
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
    let armMasks=Float32Array.from({length:positions.count},(_,i)=>{
      const x=Math.abs(positions.getX(i)),y=positions.getY(i),z=positions.getZ(i)
      const threshold=y<.92?.215:y<1.04?.215-(y-.92)*.07/.12:y<1.12?.145-(y-1.04)*.03/.08:.09
      const branch=smooth(-.020,.025,x+.5*(1.30-y)-.19)*smooth(threshold-.01,threshold+.01,x)
      const chestGuard=1-smooth(.045,.085,z)*smooth(1.14,1.18,y)*(1-smooth(1.30,1.36,y))
      return branch*chestGuard*smooth(.65,.75,y)*(1-smooth(1.35,1.405,y))
    })
    // Diffuse only the shoulder transition on the actual connected surface; keep chest and arm interiors pinned.
    const pinned=Uint8Array.from(armMasks,w=>w<.01||w>.99?1:0)
    for(let iteration=0;iteration<24;iteration++){
      const next=armMasks.slice()
      for(let i=0;i<next.length;i++)if(!pinned[i]){let sum=0;for(const neighbor of adjacency[i]!)sum+=armMasks[neighbor]!;next[i]=sum/adjacency[i]!.size}
      armMasks=next
    }
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),side=x<0?-1:1,weights=new Map<number,number>()
      const add=(index:number,weight:number)=>{if(weight>0)weights.set(index,(weights.get(index)??0)+weight)}
      const armMask=armMasks[i]!,legMask=(1-armMask)*(1-smooth(.78,.94,y)),headMask=(1-armMask)*(1-legMask)*smooth(1.34,1.40,y)
      const [upper,lower,hand]=armBindings.get(side)!,elbow=smooth(1.035,1.125,y),wrist=1-smooth(.84,.91,y)
      add(upper!,armMask*elbow);add(lower!,armMask*(1-elbow)*(1-wrist));add(hand!,armMask*(1-elbow)*wrist)
      const [thigh,shin,foot]=legBindings.get(side)!,knee=smooth(.43,.53,y),ankle=1-smooth(.08,.15,y)
      add(thigh!,legMask*knee);add(shin!,legMask*(1-knee)*(1-ankle));add(foot!,legMask*(1-knee)*ankle)
      add(head,headMask);add(torso,Math.max(0,1-armMask-legMask-headMask))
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
    for(const binding of this.bindings){
      const {bone,target,role,side}=binding,r=target.rotation
      switch(role){
        case 'torso':bone.rotation.set(0,0,0);break
        case 'head':bone.rotation.set(r.x-.08,r.y,r.z);break
        case 'shoulder':bone.rotation.set(r.x,r.y*side,side*.48+r.z+side*.72);break
        case 'elbow':bone.rotation.set(r.x,r.y*side,(r.z+.33)*side);break
        case 'wrist':bone.rotation.set(r.x-.06,r.y*side,side*.58+r.z*side);break
        case 'hip':bone.rotation.set(target.parent!.rotation.x+r.x,r.y,r.z+target.parent!.rotation.z);break
        case 'knee':bone.rotation.set(target.parent!.rotation.x+r.x,r.y,r.z);break
        case 'foot':bone.rotation.set(.95,0,0);break
      }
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
