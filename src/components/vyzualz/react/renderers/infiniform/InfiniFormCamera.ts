import {INFINIFORM_DEFAULT_CAMERA,type InfiniFormCamera,type InfiniFormGeometry} from './InfiniFormSettings'

/**
 * Camera poses. Every mode is a local offset on the user's authored baseline (distance, offset, roll, pitch, FOV), driven by a continuous
 * phase and the smoothed bass envelope, then clamped so the eye stays inside the chamber and the FOV stays in a comfortable range.
 */
export type Vec3=[number,number,number]
export interface InfiniFormPoseInput{
 camera:InfiniFormCamera;geometry:InfiniFormGeometry;phase:number;beat:number;impact:number;slam:number;build:number
 distance:number;offset:number;roll:number;pitch:number;fov:number;depth:number
 /** Extra roll in radians (the Rotational Cut transition). */
 cut?:number
}
export interface InfiniFormPose{eye:Vec3;right:Vec3;up:Vec3;forward:Vec3;fov:number;mode:Exclude<InfiniFormCamera,'auto'>}
export const INFINIFORM_FOV_MIN=45,INFINIFORM_FOV_MAX=110
const rad=(x:number)=>x*Math.PI/180
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo))
const norm=(a:Vec3):Vec3=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const resolveInfiniFormCameraMode=(camera:InfiniFormCamera,geometry:InfiniFormGeometry)=>camera==='auto'?INFINIFORM_DEFAULT_CAMERA[geometry]:camera

export function resolveInfiniFormPose(i:InfiniFormPoseInput):InfiniFormPose{
 const mode=resolveInfiniFormCameraMode(i.camera,i.geometry),d=i.depth,phase=i.phase,sw=Math.sin(phase*1.5)
 let z=i.distance,x=i.offset,y=0,roll=rad(i.roll)+(i.cut??0),pitch=rad(i.pitch),yaw=0,fov=i.fov
 const travel=Math.max(1,d-7),saw=(rate:number)=>((phase*rate)%1+1)%1
 switch(mode){
  case 'push':z+=3.7*(1-Math.cos(phase*1.7))/2;roll+=.035*sw;break
  case 'forward':z+=(phase*2.5%travel+travel)%travel;break
  case 'reverse':z+=travel-(phase*2.5%travel+travel)%travel;break
  case 'hyper':{const k=saw(.42)**3;z+=k*(d-6);fov+=10*k;break}
  case 'cork':z+=2.5*(1-Math.cos(phase))/2;roll+=phase*.48;break
  case 'pendulum':x+=sw*1.1;y+=Math.cos(phase)*.25;roll+=sw*.15;yaw+=sw*.08;break
  case 'offset':x+=1.35+sw*.42;yaw-=.12;roll+=.08;break
  case 'corner':x+=Math.cos(phase)*1.45;y+=Math.sin(phase)*.65;yaw+=.17*Math.sin(phase);pitch+=.12*Math.cos(phase);break
  case 'orbit':x+=1.4*Math.sin(phase);y+=.65*Math.cos(phase);yaw-=x*.055;pitch-=y*.06;break
  case 'impact':z+=i.beat*2;break
  case 'dolly':z+=4*(1-Math.cos(phase))/2;fov+=z*1.1;break
  case 'locked':case 'free':break
 }
 // Audio and transition offsets sit on top of the movement (the authored baseline is never mutated).
 if(mode!=='locked')z+=i.impact*3+i.beat*1.1+i.build*1.2
 z+=i.slam*4
 z=clamp(z,-1.5,d-2.5);x=clamp(x,-2.65,2.65);y=clamp(y,-1.8,1.8)
 fov=clamp(fov,INFINIFORM_FOV_MIN,INFINIFORM_FOV_MAX)
 const forward=norm([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]),r0=norm(cross([0,1,0],forward)),u0=cross(forward,r0)
 const cr=Math.cos(roll),sr=Math.sin(roll)
 const right:Vec3=[r0[0]*cr+u0[0]*sr,r0[1]*cr+u0[1]*sr,r0[2]*cr+u0[2]*sr],up:Vec3=[u0[0]*cr-r0[0]*sr,u0[1]*cr-r0[1]*sr,u0[2]*cr-r0[2]*sr]
 return{eye:[x,y,z],right,up,forward,fov,mode}
}
