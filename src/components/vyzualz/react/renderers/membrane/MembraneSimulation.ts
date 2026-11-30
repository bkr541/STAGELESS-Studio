import {membraneGrid,type CanvasMembraneSettings} from './MembraneSettings'
import type {MembraneFrame} from './MembranePerformance'
export const MEMBRANE_STEP=1/120
export const MEMBRANE_MAX_STEPS=8
interface Edge {a:number;b:number;length:number;kind:0|1|2}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
/** Connected rectangular PBD sheet: structural, diagonal shear and two-hop
 * bending distances. Alpha changes visibility only, never mesh topology. */
export class MembraneSimulation {
 readonly columns:number;readonly rows:number;readonly aspectX:number;readonly aspectY:number
 readonly rest:Float64Array;readonly positions:Float64Array;readonly previous:Float64Array;readonly indices:Uint16Array;readonly packed:Float32Array
 private before:Float64Array;private normals:Float64Array;private pins:Float64Array;private goals:Float64Array;private edges:Edge[]=[]
 private accumulator=0;private phase=0;private lastImpulse=0;private steps=0;private dropped=0;private version=0
 constructor(width:number,height:number,quality:CanvasMembraneSettings['meshDetail']){
  const grid=membraneGrid(width,height,quality);this.columns=grid.columns;this.rows=grid.rows;this.aspectX=grid.aspectX;this.aspectY=grid.aspectY
  const count=(this.columns+1)*(this.rows+1);this.rest=new Float64Array(count*3);this.positions=new Float64Array(count*3);this.previous=new Float64Array(count*3);this.before=new Float64Array(count*3);this.normals=new Float64Array(count*3);this.goals=new Float64Array(count*3);this.pins=new Float64Array(count);this.packed=new Float32Array(count*8)
  const idx=(x:number,y:number)=>y*(this.columns+1)+x,triangles:number[]=[]
  const edge=(a:number,b:number,kind:Edge['kind'])=>{const i=a*3,j=b*3;this.edges.push({a,b,kind,length:Math.hypot(this.rest[i]!-this.rest[j]!,this.rest[i+1]!-this.rest[j+1]!)})}
  for(let y=0;y<=this.rows;y++)for(let x=0;x<=this.columns;x++){const i=idx(x,y);this.rest[i*3]=(x/this.columns-.5)*this.aspectX;this.rest[i*3+1]=(y/this.rows-.5)*this.aspectY;this.packed[i*8+6]=x/this.columns;this.packed[i*8+7]=y/this.rows}
  for(let y=0;y<=this.rows;y++)for(let x=0;x<=this.columns;x++){const a=idx(x,y)
   if(x<this.columns)edge(a,idx(x+1,y),0);if(y<this.rows)edge(a,idx(x,y+1),0)
   if(x<this.columns&&y<this.rows){const b=idx(x+1,y),c=idx(x,y+1),d=idx(x+1,y+1);edge(a,d,1);edge(b,c,1);triangles.push(a,b,c,b,d,c)}
   if(x+2<=this.columns)edge(a,idx(x+2,y),2);if(y+2<=this.rows)edge(a,idx(x,y+2),2)
  }
  this.indices=new Uint16Array(triangles);this.reset()
 }
 reset(){this.positions.set(this.rest);this.previous.set(this.rest);this.goals.set(this.rest);this.pins.fill(0);this.accumulator=this.phase=this.lastImpulse=0;this.version++;this.pack()}
 advance(delta:number,s:CanvasMembraneSettings,f:MembraneFrame){
  if(f.reset)this.reset()
  if(f.paused)return false
  const dt=Number.isFinite(delta)?Math.max(0,delta):0,accepted=Math.min(dt,MEMBRANE_STEP*MEMBRANE_MAX_STEPS)
  this.dropped+=dt-accepted;this.accumulator=Math.min(this.accumulator+accepted,MEMBRANE_STEP*MEMBRANE_MAX_STEPS)
  let count=0
  while(this.accumulator+1e-9>=MEMBRANE_STEP&&count<MEMBRANE_MAX_STEPS){this.step(s,f);this.accumulator=Math.max(0,this.accumulator-MEMBRANE_STEP);count++}
  if(count){this.version++;this.pack()}return count>0
 }
 private step(s:CanvasMembraneSettings,f:MembraneFrame){
  const h=MEMBRANE_STEP,p=this.positions,r=this.rest,old=this.previous,w=this.columns+1
  this.phase+=h*clamp(f.rate,0,8);this.steps++
  const suspended=f.weights[0]!,impact=f.weights[1]!,tension=f.weights[2]!,torsion=f.weights[3]!,release=f.weights[4]!,flatten=f.weights[5]!
  const direction=s.windDirection*Math.PI/180,seed=(s.seed%997)/997,depth=.04+s.foldDepth*.34
  const taut=clamp(s.tension+tension*(.15+.15*Math.sin(this.phase*.65))+flatten*.5,0,1)
  const twist=s.torsion*(.12+torsion*.85+release*.15)*Math.sin(this.phase*.7+.35)*(1-flatten)
  const attenuation=Math.exp(-h*(1.2+s.damping*10+flatten*18)),pinBlend=1-Math.exp(-h*16)
  const newImpulse=f.impulseSerial!==this.lastImpulse&&f.impulseStrength>0
  if(newImpulse)this.lastImpulse=f.impulseSerial
  const origin=s.impactLocation==='left'?.24:s.impactLocation==='right'?.76:s.impactLocation==='center'?.5:f.impulseSerial%2?.28:.72
  for(let v=0;v<this.pins.length;v++){
   const i=v*3,x=v%w,y=Math.floor(v/w),u=x/this.columns,vv=y/this.rows
   const pinned=s.anchors==='corners'?(x===0||x===this.columns)&&(y===0||y===this.rows):s.anchors==='edges'?x===0||x===this.columns:s.anchors==='suspended'?y===this.rows&&Math.abs(u-.5)<.28:false
   this.pins[v]+=((pinned?1:0)-this.pins[v]!)*pinBlend
   const angle=(u-.5)*2*twist,slack=1-(1-taut)*.1,goalBlend=1-Math.exp(-h*3)
   this.goals[i]+=(r[i]!*slack-this.goals[i]!)*goalBlend;this.goals[i+1]+=(r[i+1]!*Math.cos(angle)-this.goals[i+1]!)*goalBlend;this.goals[i+2]+=(r[i+1]!*Math.sin(angle)-this.goals[i+2]!)*goalBlend
   this.before[i]=p[i]!;this.before[i+1]=p[i+1]!;this.before[i+2]=p[i+2]!
   const travel=(u*Math.cos(direction)+vv*Math.sin(direction))*9
   const field=Math.sin(travel-this.phase*1.5+seed*6)+.48*Math.sin(vv*11+u*3+this.phase*.9)
   const pressure=(1-flatten)*(s.wind*(14+suspended*10+release*20+f.energy*15)*field+release*3*Math.sin(u*12-this.phase*2))
   for(let a=0;a<3;a++){
    let velocity=clamp((p[i+a]!-old[i+a]!)/h,-2.5,2.5)*attenuation
    if(a===2&&newImpulse){const distance=(u-origin)**2+(vv-.5)**2;velocity+=Math.exp(-distance/.035)*f.impulseStrength*(.8+impact*2+release*2.5)*f.direction}
    const attraction=a===2?-(3+flatten*30)*p[i+a]!:-(s.anchors==='free'?10:3)*(p[i+a]!-r[i+a]!)
    p[i+a]+=clamp(velocity,-2.5,2.5)*h+(attraction+(a===2?pressure:0))*h*h
   }
  }
  const iterations=5
  for(let iteration=0;iteration<iterations;iteration++){
   for(const e of this.edges){
    const a=e.a*3,b=e.b*3,dx=p[b]!-p[a]!,dy=p[b+1]!-p[a+1]!,dz=p[b+2]!-p[a+2]!,length=Math.hypot(dx,dy,dz)
    if(length<1e-10)continue
    const wa=1-this.pins[e.a]!,wb=1-this.pins[e.b]!,sum=wa+wb;if(sum<1e-6)continue
    const limit=e.length*(1+s.stretchLimit),stiff=e.kind===2?s.bendResistance*.06:.25+s.stiffness*.65
    const target=length>limit&&e.kind!==2?limit:e.length
    const correction=(length-target)/length*(length>limit&&e.kind!==2?1:stiff)/sum
    for(let axis=0;axis<3;axis++){const d=axis===0?dx:axis===1?dy:dz;p[a+axis]+=d*correction*wa;p[b+axis]-=d*correction*wb}
   }
   for(let v=0;v<this.pins.length;v++){const i=v*3,pin=this.pins[v]!
    for(let a=0;a<3;a++)p[i+a]+=(this.goals[i+a]!-p[i+a]!)*pin
    p[i+2]=clamp(p[i+2]!,-depth,depth)
   }
  }
  // A final convex contraction toward the rest plane enforces the hard strain
  // ceiling even when finite PBD iterations leave coupled-edge overshoot.
  let contraction=1
  for(const e of this.edges)if(e.kind!==2){const a=e.a*3,b=e.b*3,rx=r[b]!-r[a]!,ry=r[b+1]!-r[a+1]!,rz=r[b+2]!-r[a+2]!,dx=p[b]!-p[a]!-rx,dy=p[b+1]!-p[a+1]!-ry,dz=p[b+2]!-p[a+2]!-rz,limit=e.length*(1+s.stretchLimit+1e-6)
   if(Math.hypot(rx+dx,ry+dy,rz+dz)>limit){const A=dx*dx+dy*dy+dz*dz,B=2*(rx*dx+ry*dy+rz*dz),C=e.length*e.length-limit*limit;if(A>1e-16)contraction=Math.min(contraction,clamp((-B+Math.sqrt(Math.max(0,B*B-4*A*C)))/(2*A),0,1))}
  }
  if(contraction<1)for(let i=0;i<p.length;i++)p[i]=r[i]!+(p[i]!-r[i]!)*contraction
  // Safety bounds prevent runaway velocities/positions, without image-derived
  // topology or a claim of self-collision. Rest attraction also bounds Soft Free.
  for(let i=0;i<p.length;i++){const bound=i%3===2?depth:.12+(i%3===0?this.aspectX:this.aspectY)*.52;p[i]=clamp(p[i]!,-bound,bound);if(!Number.isFinite(p[i])){this.reset();return}old[i]=p[i]!-clamp(p[i]!-this.before[i]!,-2.5*h,2.5*h)}
 }
 private pack(){
  const p=this.positions,n=this.normals;n.fill(0)
  for(let i=0;i<this.indices.length;i+=3){const a=this.indices[i]!*3,b=this.indices[i+1]!*3,c=this.indices[i+2]!*3,abx=p[b]!-p[a]!,aby=p[b+1]!-p[a+1]!,abz=p[b+2]!-p[a+2]!,acx=p[c]!-p[a]!,acy=p[c+1]!-p[a+1]!,acz=p[c+2]!-p[a+2]!
   const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx
   for(const j of [a,b,c]){n[j]+=nx;n[j+1]+=ny;n[j+2]+=nz}
  }
  for(let v=0;v<this.pins.length;v++){const i=v*3,j=v*8,l=Math.hypot(n[i]!,n[i+1]!,n[i+2]!)||1;for(let a=0;a<3;a++){this.packed[j+a]=p[i+a]!;this.packed[j+3+a]=n[i+a]!/l}}
 }
 inspect(){let strain=0,velocity=0,depth=0
  for(const e of this.edges)if(e.kind===0){const a=e.a*3,b=e.b*3;strain=Math.max(strain,Math.hypot(this.positions[a]!-this.positions[b]!,this.positions[a+1]!-this.positions[b+1]!,this.positions[a+2]!-this.positions[b+2]!)/e.length-1)}
  for(let i=0;i<this.positions.length;i++){velocity=Math.max(velocity,Math.abs(this.positions[i]!-this.previous[i]!)/MEMBRANE_STEP);if(i%3===2)depth=Math.max(depth,Math.abs(this.positions[i]!))}
  return{vertices:this.pins.length,triangles:this.indices.length/3,constraints:this.edges.length,steps:this.steps,droppedSeconds:this.dropped,phase:this.phase,version:this.version,maxStrain:strain,maxVelocity:velocity,maxDepth:depth,cpuBytes:this.rest.byteLength*6+this.normals.byteLength+this.pins.byteLength+this.packed.byteLength+this.indices.byteLength}
 }
}
