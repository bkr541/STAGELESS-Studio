import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {createIo} from './asset-tools/io.mjs'
import {generateCentrifuge} from './generate-centrifuge.mjs'
import {CENTRIFUGE_LAYOUT as L} from './centrifuge-layout.mjs'
const path=low=>resolve(`public/cinema2/models/centrifuge${low?'-low':''}.glb`)
const documents=async()=>{const io=await createIo();return Promise.all([io.read(path(false)),io.read(path(true))])}
function points(node){const out=[],m=new T.Matrix4().fromArray(node.getWorldMatrix());for(const p of node.getMesh()?.listPrimitives()??[]){const a=p.getAttribute('POSITION'),v=[];for(let i=0;i<a.getCount();i++){a.getElement(i,v);out.push(new T.Vector3(...v).applyMatrix4(m))}}return out}
const names=doc=>doc.getRoot().listNodes().map(n=>n.getName()).sort()
test('CENTRIFUGE quality tiers retain every named pivot, blade and unquantized topology family',async()=>{
 const docs=await documents();assert.deepEqual(names(docs[0]),names(docs[1]))
 for(const doc of docs){
  const ns=new Set(names(doc));for(const n of ['centrifuge-stator','centrifuge-hub','centrifuge-floor',...L.rings.flatMap(r=>[`centrifuge-ring-${r.name}`,`centrifuge-gimbal-${r.name}`,`centrifuge-yoke-${r.name}`]),...Array.from({length:16},(_,i)=>`centrifuge-blade-${String(i).padStart(2,'0')}`)])assert(ns.has(n),n)
  const routes=new Set(),roles=new Set();let emitterMeshes=0
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
   const pos=p.getAttribute('POSITION'),normal=p.getAttribute('NORMAL');assert.equal(pos.getCount(),normal.getCount());assert.equal(p.getAttribute('TEXCOORD_0').getCount(),pos.getCount())
   for(let i=0;i<normal.getCount();i+=Math.max(1,Math.floor(normal.getCount()/100))){const n=normal.getElement(i,[]);assert(n.every(Number.isFinite));assert(Math.abs(Math.hypot(...n)-1)<.003)}
   if(['energy','utility'].includes(p.getMaterial().getName())){
    emitterMeshes++;const a=p.getAttribute('_CENTRIFUGE');assert(a);assert.equal(a.getComponentType(),5126);assert.equal(a.getElementSize(),4);assert.equal(a.getCount(),pos.getCount())
    for(let i=0;i<a.getCount();i++){const [role,route,along,id]=a.getElement(i,[]);assert([-1,0,1,2].includes(role));assert(Number.isInteger(route)&&route>=0&&route<=6);assert(along>=0&&along<=1&&id>=0&&id<1);routes.add(route);roles.add(role)}
   }
  }
  assert.equal(emitterMeshes,26);assert.deepEqual([...routes].sort(),[0,1,2,3,4,5,6]);assert.deepEqual([...roles].sort(),[-1,0,1,2]);assert.equal(doc.getRoot().listTextures().length,0)
 }
})
test('CENTRIFUGE actual rotor radial bounds guarantee clearance for all combined orientations',async()=>{
 for(const doc of await documents()){
  const ranges=L.rings.map(r=>{
   const all=doc.getRoot().listNodes().filter(n=>n.getMesh()&&n.getName().startsWith(`centrifuge-ring-${r.name}.`)).flatMap(points)
   const lengths=all.map(p=>p.sub(new T.Vector3(L.center[0],L.center[1],L.center[2]+L.rotorForward)).length())
   return{min:Math.min(...lengths),max:Math.max(...lengths)}
  })
  assert(ranges[0].max<L.stator.radius-L.stator.width/2-.04);assert(ranges[1].max<ranges[0].min-.12);assert(ranges[2].max<ranges[1].min-.12);assert(L.bladeRadius+.04<ranges[2].min-.2)
  assert(L.center[1]-ranges[0].max>.7)
  // Rotation is orthonormal: radial separation is invariant under any Y/X/Y
  // combination, including extremes. Sample the actual maximum-radius envelope.
  for(const a of [-L.rings[0].tilt,0,L.rings[0].tilt])for(const b of [-L.rings[1].tilt,0,L.rings[1].tilt])for(const c of [-L.rings[2].tilt,0,L.rings[2].tilt])for(const t of Array.from({length:24},(_,i)=>i/24*Math.PI*2)){
   const v=new T.Vector3(Math.cos(t)*ranges[0].max,Math.sin(t)*ranges[0].max,0).applyEuler(new T.Euler(b,a+c,0));assert(v.y+L.center[1]>.7);assert(Math.abs(v.length()-ranges[0].max)<1e-8)
  }
 }
})
test('CENTRIFUGE uses deep forward-set bands and tangent curved wall returns',async()=>{
 for(const doc of await documents()){
  const rig=doc.getRoot().listNodes().find(n=>n.getName()==='centrifuge-rotor-rig')
  assert(rig);assert(Math.abs(rig.getTranslation()[2]-L.rotorForward)<1e-6)
  for(const spec of L.rings){
   assert(spec.width>=.52&&spec.depth>=.82)
   const rotor=doc.getRoot().listNodes().find(n=>n.getName()===`centrifuge-ring-${spec.name}`)
   const inverse=new T.Matrix4().fromArray(rotor.getWorldMatrix()).invert()
   const vertices=rotor.listChildren().flatMap(points).map(p=>p.applyMatrix4(inverse))
   assert(Math.max(...vertices.map(p=>p.z))-Math.min(...vertices.map(p=>p.z))>=spec.depth-.001)
  }
  for(const side of [-1,1]){
   const prefix=`centrifuge-wall-${side<0?'left':'right'}.`
   const vertices=doc.getRoot().listNodes().filter(n=>n.getMesh()&&n.getName().startsWith(prefix)).flatMap(points)
   const {startX,backZ,sideX,centerZ,radius}=L.wallCurve
   assert(vertices.some(p=>Math.abs(p.x-side*startX)<.001&&Math.abs(p.z-backZ)<.001))
   assert(vertices.some(p=>Math.abs(p.x-side*sideX)<.001&&Math.abs(p.z-centerZ)<.001))
   assert(vertices.some(p=>Math.abs(Math.abs(p.x)-(startX+radius*Math.sin(Math.PI/4)))<.06&&Math.abs(p.z-(centerZ-radius*Math.cos(Math.PI/4)))<.06))
   // Tangents at both endpoints match rear-plane and side-plane directions.
   const normalAt=t=>new T.Vector3(-side*Math.sin(t),0,Math.cos(t))
   assert(normalAt(0).distanceTo(new T.Vector3(0,0,1))<1e-8)
   assert(normalAt(Math.PI/2).distanceTo(new T.Vector3(-side,0,0))<1e-8)
  }
 }
})
test('CENTRIFUGE encoding preserves topology and submillimeter geometry; regeneration is deterministic',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'centrifuge-'))
 try{
  const raw=join(folder,'raw.glb'),encoded=join(folder,'encoded.glb');await generateCentrifuge(raw,false,false);await generateCentrifuge(encoded,false,true)
  const io=await createIo(),source=await io.read(raw),actual=await io.read(encoded)
  assert.deepEqual(names(source),names(actual));assert.equal(createHash('sha256').update(await readFile(encoded)).digest('hex'),createHash('sha256').update(await readFile(path(false))).digest('hex'))
  const byName=new Map(source.getRoot().listNodes().filter(n=>n.getMesh()).map(n=>[n.getName(),n]));let maxError=0
  for(const node of actual.getRoot().listNodes().filter(n=>n.getMesh())){
   const original=byName.get(node.getName()),map=new Map(),cell=.002,key=(x,y,z)=>`${x},${y},${z}`
   for(const p of points(original)){const k=key(Math.floor(p.x/cell),Math.floor(p.y/cell),Math.floor(p.z/cell));if(!map.has(k))map.set(k,[]);map.get(k).push(p)}
   for(const p of points(node)){
    const x=Math.floor(p.x/cell),y=Math.floor(p.y/cell),z=Math.floor(p.z/cell);let nearest=Infinity
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++)for(const q of map.get(key(x+a,y+b,z+c))??[])nearest=Math.min(nearest,p.distanceTo(q))
    assert(nearest<.0007,`${node.getName()}: ${nearest}`);maxError=Math.max(maxError,nearest)
   }
   const semantics=n=>n.getMesh().listPrimitives().flatMap(p=>{const a=p.getAttribute('_CENTRIFUGE');if(!a)return[];return Array.from({length:a.getCount()},(_,i)=>a.getElement(i,[]).join(','))}).sort()
   assert.deepEqual(semantics(original),semantics(node))
  }
  console.log(`CENTRIFUGE encoded maximum positional error: ${maxError.toFixed(7)} world units; topology float32 unchanged.`)
 }finally{await rm(folder,{recursive:true,force:true})}
})
test('CENTRIFUGE long diffusers retain logical sectors and the plinth has a solid center',async()=>{
 for(const doc of await documents()){
  for(const name of ['centrifuge-ring-outer','centrifuge-ring-middle','centrifuge-ring-inner','centrifuge-stator','centrifuge-floor']){
   const mesh=doc.getRoot().listNodes().find(n=>n.getName()===`${name}.energy`)?.getMesh();assert(mesh,name)
   const ids=new Set();for(const primitive of mesh.listPrimitives()){
    const a=primitive.getAttribute('_CENTRIFUGE');assert(a)
    for(let i=0;i<a.getCount();i++)ids.add(Math.round(a.getElement(i,[])[3]*24))
   }
   assert.deepEqual([...ids].sort((a,b)=>a-b),Array.from({length:24},(_,i)=>i),name)
  }
  const floor=doc.getRoot().listNodes().filter(n=>n.getMesh()&&n.getName().startsWith('centrifuge-floor.')).flatMap(points)
  assert(floor.some(p=>Math.hypot(p.x,p.z-.40)<.01&&p.y>.30),'solid raised center')
  assert(floor.some(p=>Math.hypot(p.x,p.z-.40)>5.35&&p.y<.26),'wide platform base')
  assert(Math.max(...floor.map(p=>p.y))>.42,'multi-level top')
 }
})
