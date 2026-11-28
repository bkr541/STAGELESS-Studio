import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_INTERFACE_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('interface-native')
export const INTERFACE_PATTERNS=[
  {value:'standby',label:'Standby'}, {value:'scan',label:'Optical Scan'},
  {value:'relay',label:'Signal Relay'}, {value:'synchronization',label:'Synchronization'},
  {value:'charging',label:'Core Charging'}, {value:'interrogation',label:'Interrogation'},
  {value:'overload',label:'Overload'}, {value:'hibernation',label:'Hibernation'},
] as const
export type InterfacePattern=typeof INTERFACE_PATTERNS[number]['value']
export const INTERFACE_PALETTE={background:[.009,.011,.015,1],structural:[.30,.32,.36,1],primary:[1,.025,.018,1],secondary:[1,.13,.035,1],accent:[1,.035,.025,1],body:[.87,.91,.96,1]} as const
export const INTERFACE_CAMERA={position:[0,.2,10.6],target:[0,.35,.2],fovDegrees:42,minPosition:[-2,-.7,8.7],maxPosition:[2,1.5,12.5],minFovDegrees:39,maxFovDegrees:47} as const
export const clamp01=(x:number)=>Math.max(0,Math.min(1,x))
const wave=(v:number)=>.5+.5*Math.sin(v*Math.PI*2)
export function interfacePatternWeights(pattern:InterfacePattern,previous:InterfacePattern,blend:number,from?:readonly number[]):number[]{
  const t=clamp01(blend),k=t*t*(3-2*t)
  return INTERFACE_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))
}
export interface InterfaceCue {yaw:number;pitch:number;gaze:number;expression:number;flow:number;ring:number;light:number;bank:number}
/** Spatial choreography in shared beat-space. No independent beat or section inference. */
export function interfaceCue(pattern:InterfacePattern,p:number,lane=0):InterfaceCue{
  const w=wave(p/8),q=wave(p/4),side=lane%2?1:-1, offset=lane/6
  switch(pattern){
    case 'standby':return {yaw:.18*Math.sin(p*.2),pitch:.12*Math.sin(p*.13),gaze:.35*Math.sin(p*.31),expression:.15*w,flow:.35,ring:.15,light:.32+.26*w,bank:.4+.4*wave(p/8-offset)}
    case 'scan':return {yaw:.8*Math.sin(p*Math.PI/8),pitch:.16*Math.sin(p*.4),gaze:Math.sin(p*Math.PI/4+.6),expression:.35*q,flow:.6,ring:.32,light:.25+.7*Math.pow(wave(p/4-offset),3),bank:wave(p/4-offset)}
    case 'relay':return {yaw:.38*Math.sin(p*.35),pitch:-.16*q,gaze:.8*Math.sin(p*.7),expression:.5*q,flow:1,ring:.42,light:.25+.75*Math.pow(wave(p/2-offset),3),bank:wave(p/2-offset)}
    case 'synchronization':return {yaw:.46*Math.sin(p*.48),pitch:.4*Math.sin(p*.5),gaze:.65*Math.sin(p*.7),expression:.4*q,flow:.8,ring:.65,light:.35+.65*wave(p/2),bank:wave(p/2+side*.25)}
    case 'charging':return {yaw:.18*Math.sin(p*.25),pitch:-.5*w,gaze:.2*Math.sin(p*.5),expression:.65*w,flow:.9,ring:.8,light:.25+.75*Math.pow(wave(p/8-offset),2),bank:wave(p/8-offset)}
    case 'interrogation':return {yaw:.68*Math.sin(p*.24),pitch:.48*Math.sin(p*.19),gaze:.85*Math.sin(p*.47),expression:.75*q,flow:.48,ring:-.35,light:.2+.8*Math.pow(wave(p/4+side*.25),2),bank:wave(p/4+side*.25)}
    case 'overload':return {yaw:.42*Math.sin(p*.8),pitch:.42*Math.sin(p*.9),gaze:.65*Math.sin(p*1.1),expression:.8*q,flow:1,ring:1,light:.65+.35*wave(p/2-offset),bank:.6+.4*wave(p/2-offset)}
    case 'hibernation':return {yaw:.08*Math.sin(p*.15),pitch:-.22*w,gaze:.12*Math.sin(p*.17),expression:.08,flow:.12,ring:.05,light:.12+.18*w,bank:.15+.15*w}
  }
}
export function blendInterfaceCue(weights:readonly number[],phase:number,lane=0):InterfaceCue{
  const out:InterfaceCue={yaw:0,pitch:0,gaze:0,expression:0,flow:0,ring:0,light:0,bank:0}
  INTERFACE_PATTERNS.forEach(({value},i)=>{const cue=interfaceCue(value,phase,lane),w=weights[i]??0;for(const k of Object.keys(out) as (keyof InterfaceCue)[])out[k]+=w*cue[k]})
  return out
}
/** Original GLB has one static mesh. Weight head rigidly above chin and taper through the neck. */
export function interfaceNeckWeight(y:number):number{const t=clamp01((y+.23)/.27);return t*t*(3-2*t)}
