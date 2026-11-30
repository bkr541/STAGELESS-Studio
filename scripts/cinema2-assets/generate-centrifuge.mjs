// Deterministic original geometry; no external model/texture inputs.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as THREE from 'three'
import {quantize,reorder,dedup} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import {EXTMeshoptCompression} from '@gltf-transform/extensions'
import {createIo} from './asset-tools/io.mjs'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {writeGlb} from './cinema2-tube-kit.mjs'
import {CENTRIFUGE_LAYOUT as L} from './centrifuge-layout.mjs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
export const MATERIALS={
  titanium:{baseColorFactor:[.27,.32,.39,1],metallicFactor:.92,roughnessFactor:.30},
  chrome:{baseColorFactor:[.44,.49,.56,1],metallicFactor:1,roughnessFactor:.20},
  cavity:{baseColorFactor:[.035,.048,.058,1],metallicFactor:.55,roughnessFactor:.68},
  steel:{baseColorFactor:[.11,.15,.20,1],metallicFactor:.88,roughnessFactor:.36},
  bolts:{baseColorFactor:[.42,.46,.5,1],metallicFactor:1,roughnessFactor:.27},
  energy:{baseColorFactor:[.12,.22,.20,1],metallicFactor:0,roughnessFactor:.36,emissiveFactor:[.1,.4,.28]},
  utility:{baseColorFactor:[.3,.34,.36,1],metallicFactor:0,roughnessFactor:.4,emissiveFactor:[.7,.8,.85]},
}
export async function generateCentrifuge(output,low=false,compressed=true){
 const buckets=new Map(),parents=new Map(),transforms=new Map(),rolls=new Map(),groups=[]
 const group=(name,parent=null,translation=null)=>{if(!parents.has(name)){groups.push(name);parents.set(name,parent);if(translation)transforms.set(name,translation)}return name}
 const machine=group('centrifuge-machine',null,L.center),stator=group('centrifuge-stator',machine),rotorRig=group('centrifuge-rotor-rig',machine,[0,0,L.rotorForward]),room=group('centrifuge-room')
 const matrix=(p=[0,0,0],r=[0,0,0])=>new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(1,1,1))
 const add=(node,mat,geometry,transform=new THREE.Matrix4(),route=-1,role=2,segment=0)=>{
  const g=geometry.index?geometry.toNonIndexed():geometry
  const original=g.getAttribute('position'),floorAngles=route===6?Array.from({length:original.count},(_,i)=>((Math.atan2(original.getY(i),original.getX(i))/(Math.PI*2))%1+1)%1):null
  g.applyMatrix4(transform)
  const positions=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv')
  // No material uses a texture. Normalize primitive UVs before packing so their
  // precision can be encoded efficiently without changing the rendered surface.
  let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity
  if(uv)for(let i=0;i<uv.count;i++){minU=Math.min(minU,uv.getX(i));maxU=Math.max(maxU,uv.getX(i));minV=Math.min(minV,uv.getY(i));maxV=Math.max(maxV,uv.getY(i))}
  const normalizeUV=uv&&(minU<0||minV<0||maxU>1||maxV>1)
  const key=node+'|'+mat;let b=buckets.get(key)
  if(!b){b={node,mat,p:[],n:[],uv:[],a:[],phase:[]};buckets.set(key,b)}
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
   b.p.push(x,y,z);b.n.push(normal.getX(i),normal.getY(i),normal.getZ(i));b.uv.push(uv?(normalizeUV?(uv.getX(i)-minU)/Math.max(1e-9,maxU-minU):uv.getX(i)):0,uv?(normalizeUV?(uv.getY(i)-minV)/Math.max(1e-9,maxV-minV):uv.getY(i)):0)
   const along=(mat==='energy'||mat==='utility')?(floorAngles?.[i]??(route===5?segment:((Math.atan2(y,x)/(Math.PI*2))%1+1)%1)):0
   b.phase.push(along);b.a.push(mat==='utility'?-1:role,Math.max(0,route),along,segment)
  }
  if(g!==geometry)g.dispose();geometry.dispose()
 }
 const ring=(r,w,d,from=0,to=Math.PI*2)=>{
  const steps=Math.max(2,Math.ceil((to-from)*(low?14:26))),b=Math.min(w,d)*.16
  const cross=[[-w/2+b,-d/2],[w/2-b,-d/2],[w/2,-d/2+b],[w/2,d/2-b],[w/2-b,d/2],[-w/2+b,d/2],[-w/2,d/2-b],[-w/2,-d/2+b]]
  const p=[],n=[],uv=[]
  for(let j=0;j<steps;j++)for(let k=0;k<8;k++){
   const a=cross[k],c=cross[(k+1)%8],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz)
   for(const [step,q] of [[j,a],[j+1,a],[j+1,c],[j,a],[j+1,c],[j,c]]){
    const theta=from+(to-from)*step/steps,cs=Math.cos(theta),sn=Math.sin(theta)
    p.push((r+q[0])*cs,(r+q[0])*sn,q[1]);n.push(dz/len*cs,dz/len*sn,-dx/len);uv.push(step/steps,k/8)
   }
  }
  // Closed end caps on segmented windows, with actual axial normals.
  if(to-from<Math.PI*2-.001)for(const [theta,sign] of [[from,-1],[to,1]]){
   for(let k=0;k<8;k++)for(const q of [[0,0],cross[k],cross[(k+1)%8]]){
    p.push((r+q[0])*Math.cos(theta),(r+q[0])*Math.sin(theta),q[1]);n.push(-Math.sin(theta)*sign,Math.cos(theta)*sign,0);uv.push(q[0]/w+.5,q[1]/d+.5)
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  // Match winding to the explicitly authored normals, including end caps.
  const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),v=new THREE.Vector3(),a=new THREE.Vector3(),c=new THREE.Vector3(),nn=new THREE.Vector3()
  for(let i=0;i<pos.count;i+=3){a.fromBufferAttribute(pos,i);c.fromBufferAttribute(pos,i+1).sub(a);v.fromBufferAttribute(pos,i+2).sub(a);nn.crossVectors(c,v);if(nn.dot(new THREE.Vector3().fromBufferAttribute(norm,i))<0)for(const attr of Object.values(g.attributes))for(let k=0;k<attr.itemSize;k++){const x=attr.array[(i+1)*attr.itemSize+k];attr.array[(i+1)*attr.itemSize+k]=attr.array[(i+2)*attr.itemSize+k];attr.array[(i+2)*attr.itemSize+k]=x}}
  return g
 }
 const box=(w,h,d)=>{
  const b=Math.min(w,h,d)*.13,s=new THREE.Shape();s.moveTo(-w/2+b,-h/2+b);s.lineTo(w/2-b,-h/2+b);s.lineTo(w/2-b,h/2-b);s.lineTo(-w/2+b,h/2-b);s.closePath()
  const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:low?1:2,steps:1});g.translate(0,0,-d/2+b);return g
 }
 // Two logical sectors per long physical diffuser preserve the 24-sector
 // choreography while removing the small repeated dashboard-like windows.
 const windows=(node,r,z,route,role=2,count=L.sectors,white=false,transform=null,faceWidth=.095,logicalPerWindow=1)=>{
  for(let i=0;i<count;i++){
   const pitch=2*Math.PI/count,from=(i+.09)*pitch,to=(i+.83)*pitch
   const m=(transform??new THREE.Matrix4()).clone().multiply(matrix([0,0,z]))
   add(node,'cavity',ring(r,faceWidth+.06,.045,from-.008,to+.008),m)
   for(let j=0;j<logicalPerWindow;j++){
    const a=from+(to-from)*j/logicalPerWindow,b=from+(to-from)*(j+1)/logicalPerWindow
    add(node,white?'utility':'energy',ring(r,faceWidth,.032,a,b),m.clone().multiply(matrix([0,0,.025])),route,role,(i*logicalPerWindow+j)/(count*logicalPerWindow))
   }
  }
 }
 // Broad segmented metal fascia, a lower black channel and narrow machined lip.
 // The LED channel is physically stepped back from the surrounding metal.
 const band=(node,r,w,d,route,role,count)=>{
  add(node,'steel',ring(r,w,d-.22),matrix([0,0,-.07]))
  add(node,'cavity',ring(r-w*.21,w*.49,.16),matrix([0,0,d/2-.10]))
  for(let i=0;i<12;i++){
   const a=(i+.012)*Math.PI/6,b=(i+.988)*Math.PI/6
   add(node,'titanium',ring(r+w*.22,w*.53,.24,a,b),matrix([0,0,d/2-.12]))
  }
  add(node,'chrome',ring(r+w*.43,w*.085,.07),matrix([0,0,d/2-.045]))
  add(node,'steel',ring(r-w*.43,w*.12,.21),matrix([0,0,d/2-.095]))
  windows(node,r-w*.20,d/2-.052,route,role,count,false,null,w*.32,2)
 }
 band(stator,L.stator.radius,L.stator.width,L.stator.depth,4,0,12)
 // Six long neutral utility arcs sit on the stator's outer shoulder.
 windows(stator,L.stator.radius+.32,L.stator.depth/2+.026,4,0,6,true,null,.13,2)
 let parent=rotorRig
 for(let index=0;index<L.rings.length;index++){
  const spec=L.rings[index],carrier=group(`centrifuge-axis-${spec.name}`,parent),gimbal=group(`centrifuge-gimbal-${spec.name}`,carrier),spin=group(`centrifuge-ring-${spec.name}`,gimbal)
  rolls.set(carrier,spec.roll)
  band(spin,spec.radius,spec.width,spec.depth,3-index,2,12)
  for(let i=0;i<6;i++){
   const t=i/6*Math.PI*2,r=spec.radius
   add(spin,'steel',box(.44,spec.width+.06,spec.depth+.08),matrix([r*Math.cos(t),r*Math.sin(t),0],[0,0,t+Math.PI/2]))
   for(const sign of [-1,1])for(const side of [-1,1]){
    const x=(r+sign*spec.width*.25)*Math.cos(t)-side*.13*Math.sin(t),y=(r+sign*spec.width*.25)*Math.sin(t)+side*.13*Math.cos(t)
    add(spin,'bolts',new THREE.CylinderGeometry(.032,.032,.028,low?6:8),matrix([x,y,spec.depth/2+.052],[Math.PI/2,0,0]))
   }
  }
  const yoke=group(`centrifuge-yoke-${spec.name}`,carrier)
  for(const sign of [-1,1]){
   const axis=spec.axis==='y'?[0,sign,0]:[sign,0,0],r=spec.radius+spec.width/2+.10
   const rot=spec.axis==='y'?[0,0,0]:[0,0,Math.PI/2]
   add(yoke,'steel',box(.54,.16,spec.depth+1.10),matrix(axis.map(v=>v*r),rot))
   add(yoke,'chrome',new THREE.CylinderGeometry(.18,.18,.16,low?12:24),matrix(axis.map(v=>v*(r+.09)),rot))
   // Fork straps bridge the reserved radial gap; the spin rim runs inside the collar.
   for(const z of [-(spec.depth/2+.4),spec.depth/2+.4])add(yoke,'titanium',box(.15,.35,.07),matrix([axis[0]*r,axis[1]*r,z],rot))
  }
  parent=gimbal
 }
 const hub=group('centrifuge-hub',rotorRig)
 add(hub,'cavity',new THREE.CylinderGeometry(2.10,2.10,.23,low?48:96),matrix([0,0,-.49],[Math.PI/2,0,0]))
 add(hub,'steel',ring(2.04,.11,.28),matrix([0,0,-.34]))
 add(hub,'cavity',new THREE.CylinderGeometry(1.12,1.12,.64,low?48:96),matrix([0,0,.02],[Math.PI/2,0,0]))
 add(hub,'titanium',ring(1.02,.19,.24),matrix([0,0,.34]));add(hub,'steel',ring(.70,.18,.16),matrix([0,0,.43]))
 windows(hub,.89,.49,0,1,16,false,null,.13)
 add(hub,'energy',new THREE.CylinderGeometry(.36,.36,.12,low?32:64),matrix([0,0,.48],[Math.PI/2,0,0]),0,1,.03125)
 for(let i=0;i<L.blades;i++){
  const node=group(`centrifuge-blade-${String(i).padStart(2,'0')}`,hub),t=i/L.blades*Math.PI*2
  // Swept, tapered fan blade with a pitched face and a real dark inter-blade cavity.
  const shape=new THREE.Shape();shape.moveTo(1.06,-.075);shape.quadraticCurveTo(1.52,-.20,L.bladeRadius,-.14);shape.lineTo(L.bladeRadius,.27);shape.quadraticCurveTo(1.56,.34,1.10,.16);shape.closePath()
  const g=new THREE.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:low?1:2,steps:1,curveSegments:low?4:8})
  const pos=g.getAttribute('position');for(let j=0;j<pos.count;j++)pos.setZ(j,pos.getZ(j)+pos.getY(j)*.72+(pos.getX(j)-1.06)*.12)
  g.computeVertexNormals()
  add(node,i%2?'titanium':'steel',g,matrix([0,0,-.28],[0,0,t]))
  add(node,'energy',box(.50,.035,.025),matrix([1.52*Math.cos(t+.07),1.52*Math.sin(t+.07),.11],[0,0,t+.07]),0,1,i/L.blades)
 }
 // Recessed rear ribs and frame are real metal, set behind the entire rotor envelope.
 const rear=group('centrifuge-rear-frame',room,[0,L.center[1],-1.7])
 add(rear,'steel',ring(5.45,.76,.54));add(rear,'cavity',ring(4.86,.40,.42))
 add(rear,'titanium',ring(6.02,.48,.48),matrix([0,0,-.27]))
 for(let i=0;i<16;i++){
  const t=i/16*Math.PI*2
  add(rear,'steel',box(.34,1.00,.36),matrix([5.15*Math.cos(t),5.15*Math.sin(t),-.12],[0,0,t-Math.PI/2]))
  const a=(i+.025)*Math.PI/8,b=(i+.975)*Math.PI/8
  add(rear,'titanium',ring(5.68,.40,.21,a,b),matrix([0,0,.32]))
 }
 for(const side of [-1,1]){
  const pylon=group(`centrifuge-pylon-${side<0?'left':'right'}`,room,[side*7.1,5.4,0])
  add(pylon,'steel',box(1.65,10.8,1.1));add(pylon,'titanium',box(.26,10.5,1.18),matrix([-side*.66,0,0]))
  for(let i=0;i<5;i++){
   const y=-3.6+i*1.8;add(pylon,'cavity',box(1.05,1.22,.19),matrix([0,y,.62]))
   for(let j=0;j<4;j++)add(pylon,'energy',box(.11,i%2?.85:1.0,.065),matrix([-.33+j*.22,y,.75]),5,0,(i*4+j)/20)
   add(pylon,'titanium',box(1.68,.22,1.4),matrix([0,y-.76,0]))
  }
  // Wall-to-stator load path, with a stepped bearing housing and heavy gussets.
  add(room,'steel',box(3.35,.88,1.45),matrix([side*6.75,L.center[1],-.05]))
  add(room,'titanium',box(3.25,.23,1.50),matrix([side*6.75,L.center[1]+.48,-.05]))
  add(room,'cavity',box(2.75,.25,1.20),matrix([side*6.75,L.center[1]-.47,-.05]))
  add(room,'steel',box(.66,1.38,1.72),matrix([side*5.87,L.center[1],.03]))
  add(room,'titanium',box(.38,1.52,1.78),matrix([side*6.78,L.center[1],.03]))
  for(const y of [-.48,.48])for(const x of [5.87,6.78])add(room,'bolts',new THREE.CylinderGeometry(.065,.065,.06,low?6:12),matrix([side*x,L.center[1]+y,.94],[Math.PI/2,0,0]))
 }
 // Tangent quarter-circle corners join the rear plane to the forward side
 // walls. Surface normals and physical datum rails remain continuous at both ends.
 const W=L.wallCurve
 const curvedShell=(side,bottom,top,radius=W.radius,thickness=W.thickness)=>{
  const positions=[],normals=[],uvs=[],steps=low?20:40
  const point=(t,y,r)=>[side*(W.startX+r*Math.sin(t)),y,W.centerZ-r*Math.cos(t)]
  const face=(points,ns,uv)=>{
   const a=new THREE.Vector3(...points[1]).sub(new THREE.Vector3(...points[0])),b=new THREE.Vector3(...points[2]).sub(new THREE.Vector3(...points[0]))
   const reverse=new THREE.Vector3().crossVectors(a,b).dot(new THREE.Vector3(...ns[0]))<0
   for(const i of reverse?[0,2,1,0,3,2]:[0,1,2,0,2,3]){positions.push(...points[i]);normals.push(...ns[i]);uvs.push(...uv[i])}
  }
  const uv=[[0,0],[1,0],[1,1],[0,1]]
  for(let i=0;i<steps;i++){
   const a=i/steps*Math.PI/2,b=(i+1)/steps*Math.PI/2
   const normal=(t,sign=1)=>[-side*Math.sin(t)*sign,0,Math.cos(t)*sign]
   for(const [r,sign] of [[radius,1],[radius+thickness,-1]])face([point(a,bottom,r),point(b,bottom,r),point(b,top,r),point(a,top,r)],[normal(a,sign),normal(b,sign),normal(b,sign),normal(a,sign)],uv)
   for(const [y,sign] of [[bottom,-1],[top,1]])face([point(a,y,radius),point(a,y,radius+thickness),point(b,y,radius+thickness),point(b,y,radius)],Array(4).fill([0,sign,0]),uv)
  }
  for(const [t,sign] of [[0,-1],[Math.PI/2,1]])face([point(t,bottom,radius),point(t,bottom,radius+thickness),point(t,top,radius+thickness),point(t,top,radius)],Array(4).fill([side*Math.cos(t)*sign,0,Math.sin(t)*sign]),uv)
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));return g
 }
 for(const side of [-1,1]){
  const wall=group(`centrifuge-wall-${side<0?'left':'right'}`,room)
  add(wall,'cavity',curvedShell(side,0,L.room[1]))
  add(room,'cavity',box(W.thickness,L.room[1],W.frontZ-W.centerZ),matrix([side*(W.sideX+W.thickness/2),L.room[1]/2,(W.frontZ+W.centerZ)/2]))
  for(let i=1;i<6;i++){
   const t=i/6*Math.PI/2,n=[-side*Math.sin(t),0,Math.cos(t)]
   add(wall,'steel',box(.13,L.room[1],.20),matrix([side*(W.startX+W.radius*Math.sin(t))+n[0]*.06,L.room[1]/2,W.centerZ-W.radius*Math.cos(t)+n[2]*.06],[0,-side*t,0]))
  }
  for(const y of [2,5.6,9]){
   add(wall,'steel',curvedShell(side,y-.075,y+.075,W.radius-.14,.16))
   add(room,'steel',box(.16,.15,W.frontZ-W.centerZ),matrix([side*(W.sideX-.06),y,(W.frontZ+W.centerZ)/2]))
  }
  add(room,'steel',box(.25,.15,3.6),matrix([side*5.8,L.room[1]-.18,1.7],[0,side*.30,0]))
  add(room,'utility',box(.14,.065,3.3),matrix([side*5.8,L.room[1]-.27,1.7],[0,side*.30,0]),5,0,side<0?.2:.7)
 }
 for(const y of [2,5.6,9])add(room,'steel',box(W.startX*2,.15,.16),matrix([0,y,W.backZ+.06]))
 add(room,'cavity',box(18,.15,12),matrix([0,L.room[1]-.05,-1]))
 add(room,'cavity',box(18,.12,16),matrix([0,-.08,0]));add(room,'cavity',box(W.startX*2,L.room[1],.16),matrix([0,L.room[1]/2,W.backZ-.08]))
 const floor=group('centrifuge-floor',room,[0,.12,.40])
 // Solid foundation with concentric plate courses and a recessed luminous race.
 add(floor,'steel',new THREE.CylinderGeometry(5.38,5.45,.23,low?64:128),matrix([0,.005,0]))
 add(floor,'cavity',new THREE.CylinderGeometry(5.16,5.16,.10,low?64:128),matrix([0,.15,0]))
 add(floor,'titanium',ring(5.26,.24,.19),matrix([0,.16,0],[Math.PI/2,0,0]))
 add(floor,'steel',new THREE.CylinderGeometry(4.65,4.72,.14,low?64:128),matrix([0,.24,0]))
 add(floor,'chrome',ring(4.65,.085,.06),matrix([0,.31,0],[Math.PI/2,0,0]))
 for(let i=0;i<12;i++){
  const a=(i+.012)*Math.PI/6,b=(i+.988)*Math.PI/6
  add(floor,'titanium',ring(3.70,1.52,.055,a,b),matrix([0,.32,0],[Math.PI/2,0,0]))
 }
 windows(floor,4.95,.23,6,2,12,false,matrix([0,0,0],[-Math.PI/2,0,0]),.23,2)
 const meshes=[...buckets.values()].map(b=>{
  const g=new THREE.BufferGeometry()
  for(const [name,array,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['_centrifuge',b.a,4],['_phase',b.phase,1]])g.setAttribute(name,new THREE.Float32BufferAttribute(array,size))
  const welded=mergeVertices(g,1e-6),get=name=>welded.getAttribute(name).array
  return{name:b.node+'.'+b.mat,part:b.mat,positions:get('position'),normals:get('normal'),uvs:get('uv'),indices:new Uint32Array(welded.index.array),phases:get('_phase'),attributes:b.mat==='energy'||b.mat==='utility'?{_CENTRIFUGE:{array:get('_centrifuge'),type:'VEC4'}}:{}}
 })
 mkdirSync(dirname(output),{recursive:true});writeGlb(output,meshes,MATERIALS,'STAGELESS original generate-centrifuge.mjs','CENTRIFUGE')
 // Preserve articulated local-space pivots using the existing GLB writer's data.
 const bytes=readFileSync(output),jsonLength=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+jsonLength).toString()),bin=bytes.subarray(20+jsonLength)
 const map=new Map();for(const name of groups){map.set(name,json.nodes.length);json.nodes.push({name,children:[],...(transforms.has(name)?{translation:transforms.get(name)}:{}),...(rolls.has(name)?{rotation:[0,0,Math.sin(rolls.get(name)/2),Math.cos(rolls.get(name)/2)]}:{})})}
 for(let i=0;i<meshes.length;i++)json.nodes[map.get([...buckets.values()][i].node)].children.push(i)
 const roots=[];for(const name of groups){const parent=parents.get(name),id=map.get(name);if(parent)json.nodes[map.get(parent)].children.push(id);else roots.push(id)}
 json.scenes[0].nodes=roots
 const text=Buffer.from(JSON.stringify(json)),pad=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]),header=Buffer.alloc(20)
 header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(20+pad.length+bin.length,8);header.writeUInt32LE(pad.length,12);header.writeUInt32LE(0x4e4f534a,16)
 writeFileSync(output,Buffer.concat([header,pad,bin]))
 if(compressed){const io=await createIo(),doc=await io.read(output);
  // Higher-effort lossless Meshopt encoding: same decoded vertices/attributes,
  // supported by the shipped decoder, without reducing model fidelity.
  io.registerDependencies({'meshopt.encoder':{...MeshoptEncoder,encodeGltfBuffer(source,count,size,mode){return mode==='ATTRIBUTES'?MeshoptEncoder.encodeVertexBufferLevel(source,count,size,3,1):MeshoptEncoder.encodeGltfBuffer(source,count,size,mode)}}});await doc.transform(quantize({pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/,quantizePosition:16,quantizeNormal:14,quantizeTexcoord:16}),reorder({encoder:MeshoptEncoder,target:'size'}),dedup({propertyTypes:['Accessor']}));doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});writeFileSync(output,await io.writeBinary(doc))}
 const triangles=meshes.reduce((s,m)=>s+m.indices.length/3,0);return{triangles,bytes:readFileSync(output).length,nodes:json.nodes.length,meshCount:meshes.length,emitters:3*24+24+12+16+1+16+40+24+2}
}
if(process.argv[1]===fileURLToPath(import.meta.url))for(const low of [false,true]){
 const path=resolve(root,`public/cinema2/models/centrifuge${low?'-low':''}.glb`);console.log(path,await generateCentrifuge(path,low))
}
