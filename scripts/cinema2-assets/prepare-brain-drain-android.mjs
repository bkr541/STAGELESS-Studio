// Owner-supplied CC BY 4.0 android: preserve geometry and textures, add a small weighted rig and physical dark-surface lighting.
// node scripts/cinema2-assets/prepare-brain-drain-android.mjs /absolute/path/humanoid_robot_ai.glb
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { metalRough, prune } from '@gltf-transform/functions'
import { readAsset } from './asset-tools/io.mjs'
import { optimizeAsset } from './asset-tools/optimize.mjs'
const input=process.argv[2]
if(!input)throw Error('Pass the supplied humanoid_robot_ai.glb path.')
const source=await readAsset(input),doc=source.document,root=doc.getRoot()
await doc.transform(metalRough())
for(const m of root.listMaterials())m.setEmissiveFactor([0,0,0]).setEmissiveTexture(null).setMetallicFactor(.78).setRoughnessFactor(.32)
const specs=[
 ['drain-root',-1,[0,0,0]],['drain-head',0,[0,.72,-.06]],
 ['drain-shoulder--1',0,[-.25,.58,-.05]],['drain-elbow--1',2,[-.37,.27,-.07]],['drain-wrist--1',3,[-.40,.015,-.04]],
 ['drain-shoulder-1',0,[.25,.58,-.05]],['drain-elbow-1',5,[.37,.27,-.07]],['drain-wrist-1',6,[.40,.015,-.04]],
 ['drain-hip--1',0,[-.13,-.06,0]],['drain-knee--1',8,[-.14,-.50,0]],['drain-hip-1',0,[.13,-.06,0]],['drain-knee-1',10,[.14,-.50,0]],
]
const nodes=specs.map(([name,parent,pivot])=>{const origin=parent<0?[0,0,0]:specs[parent][2];return doc.createNode(name).setTranslation(pivot.map((v,i)=>v-origin[i]))})
for(let i=1;i<nodes.length;i++)nodes[specs[i][1]].addChild(nodes[i])
const meshNodes=root.listNodes().filter(n=>n.getMesh()),modelParent=meshNodes[0].getParentNode()
modelParent.addChild(nodes[0])
const bind=new Float32Array(specs.length*16)
for(let i=0;i<specs.length;i++){const m=i*16;bind[m]=bind[m+5]=bind[m+10]=bind[m+15]=1;bind.set(specs[i][2].map(v=>-v),m+12)}
const buffer=root.listBuffers()[0]
const skin=doc.createSkin('brain-drain-weighted-rig').setSkeleton(nodes[0]).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(bind).setBuffer(buffer))
nodes.forEach(n=>skin.addJoint(n))
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
for(const node of meshNodes){
 node.setSkin(skin)
 for(const p of node.getMesh().listPrimitives()){
  const position=p.getAttribute('POSITION'),a=position.getArray(),count=position.getCount(),joints=new Uint16Array(count*4),weights=new Float32Array(count*4)
  for(let i=0;i<count;i++){
   const x=a[i*3],y=a[i*3+1],side=x<0?-1:1,ax=Math.abs(x),w=[]
   const head=smooth(.66,.75,y),arm=smooth(y<.08?.268:.19,y<.08?.29:.28,ax)*(1-smooth(.63,.71,y))*(y>-.35?1:0)
   if(head>.001)w.push([1,head])
   else if(arm>.001){const shoulder=side<0?2:5,elbow=shoulder+1,wrist=shoulder+2,e=1-smooth(.20,.36,y),h=1-smooth(-.04,.07,y);w.push([shoulder,arm*(1-e)],[elbow,arm*e*(1-h)],[wrist,arm*e*h])}
   else if(y<-.05){const hip=side<0?8:10,knee=hip+1,k=1-smooth(-.58,-.43,y),leg=1-smooth(-.16,-.035,y);w.push([hip,leg*(1-k)],[knee,leg*k])}
   const total=w.reduce((s,[,v])=>s+v,0);w.push([0,1-total]);w.sort((a,b)=>b[1]-a[1])
   for(let k=0;k<Math.min(4,w.length);k++){joints[i*4+k]=w[k][0];weights[i*4+k]=w[k][1]}
  }
  p.setAttribute('JOINTS_0',doc.createAccessor().setType('VEC4').setArray(joints).setBuffer(buffer));p.setAttribute('WEIGHTS_0',doc.createAccessor().setType('VEC4').setArray(weights).setBuffer(buffer))
 }
}
await doc.transform(prune())
const budgets=JSON.parse(await readFile('assets/cinema2/budgets.json','utf8'))
const [result]=await optimizeAsset(source,{tiers:['high'],geometry:'meshopt',textures:'keep',simplify:false,maxTexture:{high:1024},budgets})
if(!result.ok)throw Error(result.failures.join('\n'))
await mkdir('public/cinema2/models',{recursive:true});await writeFile('public/cinema2/models/brain-drain-android.glb',result.bytes)
const sha256=createHash('sha256').update(result.bytes).digest('hex'),sourceSha256=createHash('sha256').update(source.bytes).digest('hex')
await writeFile('assets/cinema2/cinema2-brain-drain-android/preparation.json',JSON.stringify({sourceSha256,runtimeSha256:sha256,runtimeBytes:result.bytes.length,joints:specs.map(([name])=>name),triangles:175702,textureLimit:1024,losslessGeometry:true,notes:result.notes},null,2)+'\n')
console.log(JSON.stringify({bytes:result.bytes.length,sha256,sourceSha256,notes:result.notes}))
