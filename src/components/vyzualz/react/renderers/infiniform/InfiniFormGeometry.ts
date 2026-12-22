import {INFINIFORM_GEOMETRIES,type InfiniFormGeometry} from './InfiniFormSettings'

/**
 * Procedural chamber meshes. Every vertex is 8 floats: position(3), uv(2), info(3) = surface role (0 left, 1 right, 2 floor, 3 ceiling, 4 hero, 5 frame, 6 accent), tint, side id.
 * Each geometry is a genuinely different topology (not a re-skin): a five-surface chamber, an octagonal twisting tunnel, detached panels,
 * a radial tube with ribs, nested frames, a subdivided wave grid, free planes and a hero portal.
 */
export const INFINIFORM_STRIDE=8
export const ROLE_LEFT=0,ROLE_RIGHT=1,ROLE_FLOOR=2,ROLE_CEILING=3,ROLE_HERO=4,ROLE_FRAME=5,ROLE_ACCENT=6
/** Role for a tube facet: facets alternate wall, band, wall, band; the radial tube makes every third facet a band. */
const facetRole=(k:number,radial:boolean)=>radial?(k%3===0?(Math.floor(k/3)%2===0?ROLE_FLOOR:ROLE_CEILING):(k%2===0?ROLE_LEFT:ROLE_RIGHT)):[ROLE_LEFT,ROLE_FLOOR,ROLE_RIGHT,ROLE_CEILING][k%4]!
export type InfiniFormUvPlan='tile'|'fit'|'continuous'
export interface InfiniFormMeshOptions{mode:InfiniFormGeometry;depth:number;twist:number;uv:InfiniFormUvPlan;quality:'low'|'balanced'|'high';seed:number}
export interface InfiniFormMesh{vertices:Float32Array;vertexCount:number;triangles:number}
/** The geometry index the vertex shader switches on. */
export const infiniFormModeIndex=(mode:InfiniFormGeometry)=>INFINIFORM_GEOMETRIES.indexOf(mode)

type V3=[number,number,number]
class Builder {
 readonly data:number[]=[]
 quad(a:V3,b:V3,c:V3,d:V3,group:number,tint:number,side:number,uv:[number,number,number,number]=[0,0,1,1]){
  const [u0,v0,u1,v1]=uv,vs=[a,b,c,d],ts=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]
  for(const j of [0,1,2,0,2,3])this.data.push(...vs[j]!,...ts[j]!,group,tint,side)
 }
 hero(z:number,w=8,h=5.4){this.quad([-w/2,-h/2,z],[w/2,-h/2,z],[w/2,h/2,z],[-w/2,h/2,z],ROLE_HERO,.94,4)}
 wall(o:InfiniFormMeshOptions,side:number,z0:number,z1:number,a0=0,a1=1,offset=0,tint=1){
  const x=4+offset,y=2.7+offset*.6,D=o.depth
  const cross=(a:number,z:number):V3=>side===0?[-x,-y+2*y*a,z]:side===1?[x,y-2*y*a,z]:side===2?[-x+2*x*a,-y,z]:[x-2*x*a,y,z]
  const group=side
  if(o.uv==='fit'){
   if(side<2)this.quad(cross(a0,z0),cross(a0,z1),cross(a1,z1),cross(a1,z0),group,tint,side,[(z0+3)/(D+3),a0,(z1+3)/(D+3),a1])
   else this.quad(cross(a0,z0),cross(a1,z0),cross(a1,z1),cross(a0,z1),group,tint,side,[a0,(z0+3)/(D+3),a1,(z1+3)/(D+3)])
   return
  }
  if(o.mode==='corridor'&&o.uv==='continuous'){
   const start=[0,13.4,26.8,13.4][side]!,span=side<2?5.4:-8
   this.quad(cross(a0,z0),cross(a0,z1),cross(a1,z1),cross(a1,z0),ROLE_LEFT,tint,side,[z0/3.25,(start+a0*span)/26.8*6,z1/3.25,(start+a1*span)/26.8*6])
   return
  }
  if(side<2)this.quad(cross(a0,z0),cross(a0,z1),cross(a1,z1),cross(a1,z0),group,tint,side,[z0/3.25,a0*2.7,z1/3.25,a1*2.7])
  else this.quad(cross(a0,z0),cross(a1,z0),cross(a1,z1),cross(a0,z1),group,tint,side,[a0,z0/3.25,a1,z1/3.25])
 }
 frame(z:number,w:number,h:number,thick=.34,role=ROLE_FRAME,tint=1,rot=0){
  const c=Math.cos(rot),s=Math.sin(rot),p=(x:number,y:number):V3=>[x*c-y*s,x*s+y*c,z],X=w/2,Y=h/2
  const bars:[number,number,number,number][]=[[-X,-Y,X,-Y+thick],[-X,Y-thick,X,Y],[-X,-Y+thick,-X+thick,Y-thick],[X-thick,-Y+thick,X,Y-thick]]
  for(const [x0,y0,x1,y1]of bars)this.quad(p(x0,y0),p(x1,y0),p(x1,y1),p(x0,y1),role,tint,4,[0,0,Math.max(1,(x1-x0)/1.5),Math.max(1,(y1-y0)/1.2)])
 }
 ring(n:number,z:number,rx:number,ry:number,angle:number):V3[]{return Array.from({length:n},(_,k)=>{const a=2*Math.PI*k/n+angle;return [rx*Math.cos(a),ry*Math.sin(a),z] as V3})}
 tube(o:InfiniFormMeshOptions,n:number,twist:number,rx:number,ry:number,radial:boolean){
  const D=o.depth,seg=Math.ceil(D/1.7)
  for(let j=0;j<seg;j++){
   const z0=-3+j*(D+3)/seg,z1=-3+(j+1)*(D+3)/seg
   const A=this.ring(n,z0,rx,ry,Math.PI/n+twist*z0/7),B=this.ring(n,z1,rx,ry,Math.PI/n+twist*z1/7)
   for(let k=0;k<n;k++){const l=(k+1)%n;this.quad(A[k]!,B[k]!,B[l]!,A[l]!,facetRole(k,radial),radial?.82+(k%3)*.08:.88+(k%2)*.12,k,[z0/2.8,k*.6,z1/2.8,(k+1)*.6])}
   if(radial&&j%2===0){
    const I=this.ring(n,z1-.025,rx*.87,ry*.87,Math.PI/n+twist*z1/7)
    for(let k=0;k<n;k++){const l=(k+1)%n;this.quad(B[k]!,B[l]!,I[l]!,I[k]!,ROLE_FRAME,.65,4,[0,0,1,1])}
   }
  }
 }
}

const cache=new Map<string,InfiniFormMesh>()
const MAX_CACHED=6
const key=(o:InfiniFormMeshOptions)=>[o.mode,o.depth,o.mode==='torsion'||o.mode==='vortex'?o.twist.toFixed(3):'',o.uv,o.quality,o.mode==='fracture'||o.mode==='floating'?o.seed:''].join(':')

export function buildInfiniFormMesh(o:InfiniFormMeshOptions):InfiniFormMesh{
 const id=key(o),hit=cache.get(id);if(hit){cache.delete(id);cache.set(id,hit);return hit}
 const b=new Builder(),D=o.depth,phase=(o.seed%997)/997*Math.PI*2
 switch(o.mode){
  case 'corridor':{
   const N=Math.ceil((D+3)/3)
   for(let side=0;side<4;side++)for(let j=0;j<N;j++)b.wall(o,side,-3+j*(D+3)/N,-3+(j+1)*(D+3)/N,0,1,0,side<2?.84:1)
   b.hero(D);break
  }
  case 'torsion':b.tube(o,8,o.twist,4.6,3.45,false);b.hero(D-.01,4.1,2.75);break
  case 'fracture':{
   for(let j=0;j<Math.ceil((D+3)/2.5);j++){const z=-3+j*2.5
    for(let side=0;side<4;side++)for(let k=0;k<2;k++){const a0=k*.5+.028,a1=(k+1)*.5-.028;b.wall(o,side,z+.14,Math.min(D-.1,z+2.26),a0,a1,.1+Math.sin(j*1.4+side+phase)*.38,.75+(k%2)*.25)}}
   b.hero(D,7.3,4.9);break
  }
  case 'vortex':b.tube(o,20,o.twist*.18,4.45,3.55,true);b.hero(D-.02,3.3,2.2);break
  case 'recursion':{
   for(let j=0;j<8;j++){const z=1+j*(D-1)/8;b.frame(z,9.2-j*.31,6-j*.19,.65,j%2?ROLE_FRAME:ROLE_ACCENT,.95-j*.04,j%2?-.035:.035)}
   for(let side=0;side<4;side++)b.wall(o,side,-3,D,0,1,.7,.44)
   b.hero(D,6.7,4.45);break
  }
  case 'elastic':{
   const N=o.quality==='low'?28:o.quality==='high'?64:48,K=o.quality==='low'?6:10
   for(let side=0;side<4;side++)for(let j=0;j<N;j++)for(let k=0;k<K;k++)b.wall(o,side,-3+j*(D+3)/N,-3+(j+1)*(D+3)/N,k/K,(k+1)/K,0,side<2?.83:1)
   b.hero(D,8,5.4);break
  }
  case 'floating':{
   for(let j=0;j<9;j++){
    const z=1+j*(D-1)/9,r=(j-4)*.11
    b.frame(z,7.5+(j%3)*.65,5+(j%2)*.6,.28+(j%2)*.24,j%2?ROLE_FRAME:ROLE_ACCENT,.85,r)
    const x=(j%2?1:-1)*(3+(j%3)*.3),y=Math.sin(j*1.7+phase)*1.1
    b.quad([x-.78,y-1.35,z+.42],[x+.78,y-1.35,z+.8],[x+.78,y+1.35,z+.8],[x-.78,y+1.35,z+.42],ROLE_ACCENT,.88,4,[0,0,1,1])
   }
   b.hero(D,4.6,3.1);break
  }
  case 'vault':{
   b.hero(D,9.4,6.25)
   for(let j=0;j<5;j++)b.frame(3+j*(D-4)/5,11-j*.21,7-j*.16,.2+(j%2)*.18,ROLE_FRAME,.7+j*.04,0)
   for(let side=0;side<2;side++)for(let j=0;j<4;j++)b.wall(o,side,4+j*3,6.6+j*3,.13,.87,.6,.6)
   break
  }
 }
 const vertices=new Float32Array(b.data),mesh={vertices,vertexCount:vertices.length/INFINIFORM_STRIDE,triangles:vertices.length/INFINIFORM_STRIDE/3}
 cache.set(id,mesh);while(cache.size>MAX_CACHED)cache.delete(cache.keys().next().value!)
 return mesh
}
export const clearInfiniFormMeshCache=()=>cache.clear()
