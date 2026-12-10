import { HONEY_EXTENDER_MAX_ELEVATION,HONEY_MAX_ELEVATION,HONEY_MIN_ELEVATION,HONEY_MAX_ROTATION,HONEY_MAX_TILT,HONEY_MAX_SEPARATION,HONEY_FLOAT_START,honeyFloatingAuthority,honeySeed,type HoneyPose } from './Cinema2HoneyDomain'
import { constrainHoneyPose,type HoneyCell } from './Cinema2HoneyLayout'
import type { HoneyPatternSample } from './Cinema2HoneyPatterns'

export const HONEY_MOTION_DEFAULTS={motion:.72,rate:1,attack:.14,release:.55,rotation:.65,tilt:.65,separation:.65,elevation:1,coverage:.72,extenders:.55,width:1,delay:.125,transition:'1'} as const
export interface HoneyMotionControls {motion:number;rate:number;attack:number;release:number;rotation:number;tilt:number;separation:number;elevation:number;coverage:number;extenders:number;width:number;delay:number;transition:string;/** Beat-space spin phase, supplied by the orchestration for extenders. */spin?:number}
export interface HoneyVisualCell extends HoneyCell { pose:HoneyPose }
export interface HoneyCellState { current:HoneyVisualCell; target:HoneyVisualCell; velocity:HoneyPose }
const keys=['elevation','rotation','tiltX','tiltY','x','y'] as const
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
export function staticHoneyCell(cell:HoneyCell):HoneyVisualCell{return {...cell,pose:{elevation:cell.elevation,rotation:0,tiltX:0,tiltY:0,x:0,y:0}}}
export function blendHoneyCell(a:HoneyVisualCell,b:HoneyVisualCell,t:number):HoneyVisualCell{
  const p=a.pose,q=b.pose
  // This runs for each instanced cell on every frame. Avoid creating six
  // temporary tuples plus an intermediate mapped array before safety clipping.
  const pose=constrainHoneyPose({elevation:lerp(p.elevation,q.elevation,t),rotation:lerp(p.rotation,q.rotation,t),tiltX:lerp(p.tiltX,q.tiltX,t),tiltY:lerp(p.tiltY,q.tiltY,t),x:lerp(p.x,q.x,t),y:lerp(p.y,q.y,t)})
  return {...b,pose,elevation:pose.elevation,channels:[lerp(a.channels[0],b.channels[0],t),lerp(a.channels[1],b.channels[1],t),lerp(a.channels[2],b.channels[2],t)]}
}
/** Extenders sit on every third cell of one sublattice, so no two are ever adjacent and a spinning cap never reaches a neighbour's cap. */
export function isHoneyExtender(c:Pick<HoneyCell,'q'|'r'>,amount:number){
  return amount>0&&(((c.q-c.r)%3)+3)%3===0&&honeySeed(c.q,c.r,131)<amount*.6
}
export function targetHoneyCell(c:HoneyCell,s:HoneyPatternSample,k:HoneyMotionControls):HoneyVisualCell{
  const m=k.motion*k.elevation, seed=honeySeed(c.q,c.r,107), angle=honeySeed(c.q,c.r,109)*Math.PI*2
  const base=c.elevation+s.elevation*m*(s.elevation>=0?HONEY_MAX_ELEVATION-c.elevation:c.elevation-HONEY_MIN_ELEVATION)
  // Mechanical extender: when the program lifts this cell strongly it keeps climbing on its piston and spins on it.
  const extender=isHoneyExtender(c,k.extenders)&&k.motion>0
  const reach=extender?clamp((s.activation-.5)/.35):0,ext=reach*reach*(3-2*reach)*k.motion*k.elevation
  const reachTop=HONEY_EXTENDER_MAX_ELEVATION-1.1+1.1*honeySeed(c.q,c.r,137),height=extender?base+ext*(reachTop-base):base
  const turn=(honeySeed(c.q,c.r,139)<.5?-1:1)*(.6+.8*honeySeed(c.q,c.r,149))*Math.PI/5,spin=extender&&ext>.04?(((k.spin??0)*turn)%(Math.PI*2)):0
  // Angles and offsets only develop on caps clear of the sleeve. Retracted caps remain seated.
  const raised=honeyFloatingAuthority(height)*k.motion
  const pose=constrainHoneyPose({elevation:height,rotation:extender?spin:s.rotation*raised*k.rotation*HONEY_MAX_ROTATION,tiltX:s.tiltX*raised*k.tilt*HONEY_MAX_TILT*(1-ext),tiltY:s.tiltY*raised*k.tilt*HONEY_MAX_TILT*(1-ext),x:Math.cos(angle)*s.separation*raised*k.separation*HONEY_MAX_SEPARATION*(1-ext),y:Math.sin(angle)*s.separation*raised*k.separation*HONEY_MAX_SEPARATION*(1-ext)})
  const gate=clamp((k.coverage-seed)*8+.3), channels=[s.outer,s.inner,s.under].map((v,i)=>clamp(c.channels[i]!*.48+v*gate*.85+(extender?ext*(i===2?.4:.25):0))) as [number,number,number]
  return {...c,pose,elevation:pose.elevation,channels}
}
export function createHoneyCellState(c:HoneyCell):HoneyCellState{const current=staticHoneyCell(c);return {current,target:current,velocity:{elevation:0,rotation:0,tiltX:0,tiltY:0,x:0,y:0}}}
/** Exact first-order response for a constant target over dt, no overshoot. A descending cap aligns before entering the sleeve. */
export function advanceHoneyCell(state:HoneyCellState,target:HoneyVisualCell,dt:number,k:HoneyMotionControls){
  state.target=target
  if(dt<=0)return
  // Extenders spin many turns; a hex cap repeats every 2π, so take the short way round when the target's angle wraps or unwinds.
  if(Math.abs(state.current.pose.rotation)>Math.PI/2||Math.abs(target.pose.rotation)>Math.PI/2){const turns=Math.round((state.current.pose.rotation-target.pose.rotation)/(Math.PI*2));if(turns)state.current={...state.current,pose:{...state.current.pose,rotation:state.current.pose.rotation-turns*Math.PI*2}}}
  const prior=state.current, rising=target.pose.elevation>=prior.pose.elevation,alpha=1-Math.exp(-dt*3/Math.max(.025,rising?k.attack:k.release))
  const next=blendHoneyCell(prior,target,alpha)
  if(!rising&&target.pose.elevation<HONEY_FLOAT_START){
    const align=1-Math.exp(-dt*3/Math.max(.025,k.attack))
    for(const key of ['rotation','tiltX','tiltY','x','y'] as const)next.pose[key]=lerp(prior.pose[key],0,align)
    if(Math.max(Math.abs(next.pose.rotation),Math.abs(next.pose.tiltX),Math.abs(next.pose.tiltY),Math.abs(next.pose.x),Math.abs(next.pose.y))>.001)next.pose.elevation=Math.max(next.pose.elevation,Math.min(prior.pose.elevation,HONEY_FLOAT_START+.02))
    next.pose=constrainHoneyPose(next.pose);next.elevation=next.pose.elevation
  }
  if(k.motion===0){next.pose=prior.pose;next.elevation=prior.elevation}
  for(const key of keys)state.velocity[key]=(next.pose[key]-prior.pose[key])/dt
  state.current=next
}

/** Audio-only pose contribution, kept out of authored pattern state and transition snapshots. */
export function honeyAudioPose(base:HoneyVisualCell,k:HoneyMotionControls,kinetic:number,z:number,tilt:number,lateral:number):HoneyPose{
  if(k.motion===0||kinetic===0||(!z&&!tilt&&!lateral))return base.pose
  const elevation=Math.max(HONEY_MIN_ELEVATION,Math.min(base.pose.elevation>HONEY_MAX_ELEVATION?HONEY_EXTENDER_MAX_ELEVATION:HONEY_MAX_ELEVATION,base.pose.elevation+Math.max(-.72,Math.min(.90,z))*kinetic*k.elevation))
  const raised=honeyFloatingAuthority(elevation)
  return constrainHoneyPose({...base.pose,elevation,tiltX:base.pose.tiltX+Math.max(-.5,Math.min(.5,tilt))*kinetic*k.tilt*HONEY_MAX_TILT*raised,x:base.pose.x+lateral*kinetic*k.separation*raised})
}
