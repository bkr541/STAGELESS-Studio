import {contourEDT} from '../contour/ContourDistance'
import {inflateBudget,type CanvasInflateSettings} from './InflateSettings'
export interface InflateGeometryInput {pixels:Uint8ClampedArray;width:number;height:number;mask:CanvasInflateSettings['mask'];threshold:number;profile:CanvasInflateSettings['profile'];roundness:number;minimumIsland:number;detail:CanvasInflateSettings['geometryDetail']}
export interface InflateMesh {vertices:Float32Array;indices:Uint32Array;aspect:[number,number];bounds:[number,number,number,number,number];components:number;removedIslands:number;missedComponents:number;mask:string;opaque:boolean;analysis:[number,number];grid:[number,number];preparationMs:number}
/** Clip a consistent planar triangulation to the signed mask, then join curved
 * front/rear surfaces at shared zero-height seam vertices. Every seam edge is
 * incident to both shells: this is a closed volume, not an extrusion stack. */
export function buildInflateMesh(input:InflateGeometryInput):InflateMesh{
 const start=performance.now(),{width:sw,height:sh}=input,w=sw+2,h=sh+2,short=Math.min(sw,sh),count=w*h
 if(sw<1||sh<1||input.pixels.length!==sw*sh*4)throw Error('Invalid source dimensions')
 let opaque=true,covered=0
 for(let i=3;i<input.pixels.length;i+=4)if(input.pixels[i]!<254){opaque=false;break}
 const mode=input.mask==='alpha'&&opaque?'frame':input.mask,mask=new Uint8Array(count)
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const i=(y*sw+x)*4,a=input.pixels[i+3]!/255,l=(input.pixels[i]!*.2126+input.pixels[i+1]!*.7152+input.pixels[i+2]!*.0722)/255,c=mode==='frame'?1:mode==='alpha'?a:a*(mode==='inverted'?1-l:l);if(c>0&&c>=input.threshold){mask[(y+1)*w+x+1]=1;covered++}}
 const labels=new Int32Array(count),queue=new Int32Array(count),areas:number[]=[0];let components=0,removedIslands=0
 for(let i=0;i<count;i++)if(mask[i]&&!labels[i]){components++;let head=0,tail=1;queue[0]=i;labels[i]=components
  while(head<tail){const j=queue[head++]!,x=j%w;for(const k of [x>0?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(k>=0&&k<count&&mask[k]&&!labels[k]){labels[k]=components;queue[tail++]=k}}
  areas.push(tail);if(input.minimumIsland>0&&tail<covered*input.minimumIsland){removedIslands++;for(let j=0;j<tail;j++)mask[queue[j]!]=0}
 }
 const inside=contourEDT(mask,w,h,1),outside=contourEDT(mask,w,h,0),dist=new Float32Array(count),radii=new Float32Array(components+1)
 for(let i=0;i<count;i++){dist[i]=mask[i]?(Math.sqrt(outside.dist[i]!)-.5)/short:-(Math.sqrt(inside.dist[i]!)-.5)/short;if(!Number.isFinite(dist[i]))dist[i]=-1;if(mask[i])radii[labels[i]!]=Math.max(radii[labels[i]!]!,dist[i]!)}
 const budget=inflateBudget(input.detail),edge=mode==='frame'?Math.min(128,budget.edge):budget.edge,scale=Math.min(1,edge/Math.max(sw,sh)),nx=Math.max(2,Math.round(sw*scale)+2),ny=Math.max(2,Math.round(sh*scale)+2),nodes=(nx+1)*(ny+1)
 const values=new Float32Array(nodes),points=new Float32Array(nodes*2),region=new Int32Array(nodes),sampled=new Set<number>()
 const sample=(x:number,y:number)=>{const ix=Math.min(w-2,Math.max(0,Math.floor(x))),iy=Math.min(h-2,Math.max(0,Math.floor(y))),fx=x-ix,fy=y-iy;return (dist[iy*w+ix]!*(1-fx)+dist[iy*w+ix+1]!*fx)*(1-fy)+(dist[(iy+1)*w+ix]!*(1-fx)+dist[(iy+1)*w+ix+1]!*fx)*fy}
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const i=y*(nx+1)+x,px=x*(sw+1)/nx,py=y*(sh+1)/ny,d=sample(px,py);values[i]=Math.abs(d)<1e-7?-1e-7:d;points[i*2]=px;points[i*2+1]=py;const nearest=Math.round(py)*w+Math.round(px);region[i]=labels[mask[nearest]?nearest:Math.max(0,inside.nearest[nearest]!)]!;if(d>0)sampled.add(region[i]!)}
 const max=budget.vertices,vertexData=new Float32Array(max*8),indexData=new Uint32Array(max*6),front=new Int32Array(nodes).fill(-1),back=new Int32Array(nodes).fill(-1),seams=new Map<number,number>();let vc=0,ic=0
 const aspect:[number,number]=[sw/short,sh/short],bounds:[number,number,number,number,number]=[Infinity,-Infinity,Infinity,-Infinity,0]
 const add=(x:number,y:number,z:number)=>{if(vc>=max)throw Error('Geometry budget exceeded; choose a lower detail or simplify the explicit mask.');const i=vc*8,u=(x-.5)/sw,v=1-(y-.5)/sh,px=(u-.5)*aspect[0],py=(v-.5)*aspect[1];vertexData.set([px,py,z,0,0,0,u,v],i);bounds[0]=Math.min(bounds[0],px);bounds[1]=Math.max(bounds[1],px);bounds[2]=Math.min(bounds[2],py);bounds[3]=Math.max(bounds[3],py);bounds[4]=Math.max(bounds[4],Math.abs(z));return vc++}
 const height=(d:number,label:number)=>{const radius=Math.max(1/short,radii[label]??d),thin=Math.min(1,Math.sqrt(radius/.04)),t=Math.min(1,Math.max(0,d/(input.profile==='dome'?radius:input.profile==='slab'?.008+input.roundness*.065:.025+input.roundness*.13)))
  if(input.profile==='slab')return .19*thin*Math.sqrt(Math.max(0,t*(2-t)))
  if(input.profile==='dome')return .28*thin*Math.sqrt(Math.max(0,t*(2-t)))
  return .28*thin*Math.sqrt(Math.max(0,t))*(1-.14*t)
 }
 const vertex=(node:number,rear:boolean)=>{const cache=rear?back:front;if(cache[node]!>=0)return cache[node]!;const z=height(values[node]!,region[node]!)*(rear?-1:1),id=add(points[node*2]!,points[node*2+1]!,z);cache[node]=id;return id}
 const crossing=(a:number,b:number)=>{const key=Math.min(a,b)*nodes+Math.max(a,b),found=seams.get(key);if(found!==undefined)return found;const da=values[a]!,db=values[b]!,t=da/(da-db),id=add(points[a*2]!+(points[b*2]!-points[a*2]!)*t,points[a*2+1]!+(points[b*2+1]!-points[a*2+1]!)*t,0);seams.set(key,id);return id}
 const emit=(a:number,b:number,c:number)=>{if(ic+3>indexData.length)throw Error('Triangle budget exceeded; lower Geometry Detail.');indexData.set([a,b,c],ic);ic+=3}
 const clip=(tri:number[])=>{const face:number[]=[],rear:number[]=[]
  for(let j=0;j<3;j++){const a=tri[j]!,b=tri[(j+1)%3]!,ia=values[a]!>0,ib=values[b]!>0;if(ia){face.push(vertex(a,false));rear.push(vertex(a,true))}if(ia!==ib){const v=crossing(a,b);face.push(v);rear.push(v)}}
  for(let i=1;i+1<face.length;i++){emit(face[0]!,face[i]!,face[i+1]!);emit(rear[0]!,rear[i+1]!,rear[i]!)}
 }
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;clip([a,d,b]);clip([a,c,d])}
 for(let i=0;i<ic;i+=3){const a=indexData[i]!*8,b=indexData[i+1]!*8,c=indexData[i+2]!*8,abx=vertexData[b]!-vertexData[a]!,aby=vertexData[b+1]!-vertexData[a+1]!,abz=vertexData[b+2]!-vertexData[a+2]!,acx=vertexData[c]!-vertexData[a]!,acy=vertexData[c+1]!-vertexData[a+1]!,acz=vertexData[c+2]!-vertexData[a+2]!,nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;for(const j of [a,b,c]){vertexData[j+3]+=nx;vertexData[j+4]+=ny;vertexData[j+5]+=nz}}
 for(let i=0;i<vc;i++){const j=i*8,l=Math.hypot(vertexData[j+3]!,vertexData[j+4]!,vertexData[j+5]!)||1;for(let k=3;k<6;k++)vertexData[j+k]/=l}
 const missedComponents=areas.reduce((n,area,i)=>n+Number(i>0&&area>=covered*input.minimumIsland&&!sampled.has(i)),0)
 if(vc===0)bounds.fill(0)
 return{vertices:vertexData.slice(0,vc*8),indices:indexData.slice(0,ic),aspect,bounds,components,removedIslands,missedComponents,mask:mode,opaque,analysis:[sw,sh],grid:[nx,ny],preparationMs:performance.now()-start}
}
