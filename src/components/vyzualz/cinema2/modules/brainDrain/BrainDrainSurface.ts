import type { BufferGeometry } from 'three'

/** Weld normal continuity across the source's UV splits, preserving hard armor edges. Geometry/UVs/skin weights are unchanged. */
export function smoothBrainDrainSurfaceNormals(geometry:BufferGeometry){
 geometry.computeVertexNormals()
 const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),groups=new Map<string,number[]>()
 for(let i=0;i<position.count;i++){
  const key=`${Math.round(position.getX(i)*1e5)},${Math.round(position.getY(i)*1e5)},${Math.round(position.getZ(i)*1e5)}`
  const indices=groups.get(key);if(indices)indices.push(i);else groups.set(key,[i])
 }
 const source=Float32Array.from({length:normal.count*3},(_,i)=>i%3===0?normal.getX(i/3):i%3===1?normal.getY((i-1)/3):normal.getZ((i-2)/3))
 for(const indices of groups.values())for(const i of indices){
  const nx=source[i*3]!,ny=source[i*3+1]!,nz=source[i*3+2]!;let x=0,y=0,z=0
  for(const j of indices)if(nx*source[j*3]!+ny*source[j*3+1]!+nz*source[j*3+2]!>.65){x+=source[j*3]!;y+=source[j*3+1]!;z+=source[j*3+2]!}
  const length=Math.hypot(x,y,z);if(length>1e-8)normal.setXYZ(i,x/length,y/length,z/length)
 }
 normal.needsUpdate=true
}
