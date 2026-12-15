// Derive navigation from shipped geometry, without changing the environment or loading it at runtime.
import { readAsset } from './asset-tools/io.mjs'
import { Matrix4, Vector3 } from 'three'

const STEP = .25, RADIUS = .38, MIN_X = -70, MIN_Z = -5, WIDTH = 310, HEIGHT = 84
const point = (x, z) => [MIN_X + x * STEP, MIN_Z + z * STEP]
const distanceToSegment = (p, a, b) => {
 const dx=b[0]-a[0], dz=b[1]-a[1], t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
}
function inside(p, poly) {
 let hit=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j]
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit
 }
 return hit
}
function clip(poly, height, above) {
 const out=[]
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],aa=above?a[1]>=height:a[1]<=height,bb=above?b[1]>=height:b[1]<=height
  if(aa)out.push(a)
  if(aa!==bb){const t=(height-a[1])/(b[1]-a[1]);out.push(a.map((v,k)=>v+(b[k]-v)*t))}
 }
 return out
}
export async function backroomsNavigation() {
 const floor=new Uint8Array(WIDTH*HEIGHT),blocked=new Uint8Array(floor.length)
 const obstacles=new Map()
 function raster(poly, mask, radius=0) {
  const x0=Math.max(0,Math.floor((Math.min(...poly.map(p=>p[0]))-radius-MIN_X)/STEP)),x1=Math.min(WIDTH-1,Math.ceil((Math.max(...poly.map(p=>p[0]))+radius-MIN_X)/STEP))
  const z0=Math.max(0,Math.floor((Math.min(...poly.map(p=>p[1]))-radius-MIN_Z)/STEP)),z1=Math.min(HEIGHT-1,Math.ceil((Math.max(...poly.map(p=>p[1]))+radius-MIN_Z)/STEP))
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
   const p=point(x,z)
   if(inside(p,poly)||radius>0&&poly.some((a,i)=>distanceToSegment(p,a,poly[(i+1)%poly.length])<=radius))mask[z*WIDTH+x]=1
  }
 }
 for(const part of [0,1]){
  const {document}=await readAsset(`public/cinema2/models/backrooms-${part}.glb`)
  for(const node of document.getRoot().listNodes()){
   if(!node.getMesh())continue
   const matrix=new Matrix4().fromArray(node.getWorldMatrix())
   for(const primitive of node.getMesh().listPrimitives()){
    const positions=primitive.getAttribute('POSITION').getArray(),indices=primitive.getIndices().getArray(),carpet=primitive.getMaterial()?.getName().startsWith('Moquette')
    for(let i=0;i<indices.length;i+=3){
     const triangle=[0,1,2].map(k=>new Vector3().fromArray(positions,indices[i+k]*3).applyMatrix4(matrix).toArray())
     if(carpet){raster(triangle.map(p=>[p[0],p[2]]),floor);continue}
     const clipped=clip(clip(triangle,.12,true),1.95,false)
     if(clipped.length<3)continue
     const poly=clipped.map(p=>[p[0],p[2]])
     for(let x=Math.floor((Math.min(...poly.map(p=>p[0]))-.5)*2);x<=Math.floor((Math.max(...poly.map(p=>p[0]))+.5)*2);x++)for(let z=Math.floor((Math.min(...poly.map(p=>p[1]))-.5)*2);z<=Math.floor((Math.max(...poly.map(p=>p[1]))+.5)*2);z++){
      const key=`${x}:${z}`;if(!obstacles.has(key))obstacles.set(key,[]);obstacles.get(key).push(poly)
     }
     raster(poly,blocked,RADIUS)
    }
   }
  }
 }
 const walkable=floor.map((v,i)=>v&&!blocked[i]?1:0)
 const neighbors=i=>[i-1,i+1,i-WIDTH,i+WIDTH].filter(j=>j>=0&&j<walkable.length&&Math.abs(j%WIDTH-i%WIDTH)+Math.abs(Math.floor(j/WIDTH)-Math.floor(i/WIDTH))===1&&walkable[j])
 const start= Math.round((11.8-MIN_Z)/STEP)*WIDTH+Math.round((-52.8-MIN_X)/STEP)
 if(!walkable[start])throw Error('Backrooms spawn is obstructed')
 const reachable=new Set([start]),queue=[start]
 for(let k=0;k<queue.length;k++)for(const j of neighbors(queue[k]))if(!reachable.has(j)){reachable.add(j);queue.push(j)}
 const toPoint=i=>point(i%WIDTH,Math.floor(i/WIDTH))
 const clear=(p,radius=.24)=>{
  const ix=Math.round((p[0]-MIN_X)/STEP),iz=Math.round((p[1]-MIN_Z)/STEP)
  if(ix<0||ix>=WIDTH||iz<0||iz>=HEIGHT||!floor[iz*WIDTH+ix])return false
  return !(obstacles.get(`${Math.floor(p[0]*2)}:${Math.floor(p[1]*2)}`)??[]).some(poly=>inside(p,poly)||poly.some((a,i)=>distanceToSegment(p,a,poly[(i+1)%poly.length])<radius))
 }
 return {step:STEP,width:WIDTH,height:HEIGHT,minX:MIN_X,minZ:MIN_Z,radius:RADIUS,floor,blocked,walkable,reachable,start,neighbors,toPoint,clear}
}
