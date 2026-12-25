import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
export const CINEMA2_BRAIN_DRAIN_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('brain-drain-native')
export const BRAIN_DRAIN_ASSET_ID='cinema2-brain-drain-android'
export const BRAIN_DRAIN_CHAMBER_ASSET_ID='cinema2-brain-drain-chamber'
export const BRAIN_DRAIN_PATTERNS=[
 {value:'dormant-circuit',label:'Dormant Circuit'},{value:'neural-pulse',label:'Neural Pulse'},
 {value:'synaptic-cascade',label:'Synaptic Cascade'},{value:'cortex-bloom',label:'Cortex Bloom'},
 {value:'memory-loop',label:'Memory Loop'},{value:'feedback-spiral',label:'Feedback Spiral'},
 {value:'signal-collapse',label:'Signal Collapse'},{value:'reboot',label:'Reboot'},
] as const
export type BrainDrainPattern=typeof BRAIN_DRAIN_PATTERNS[number]['value']
/** Reference swatches are sRGB; the background behind the chamber is pure black, Void is reserved for cavities. */
export const BRAIN_DRAIN_PALETTE={background:[0,0,0,1],metal:[168/255,180/255,184/255,1],primary:[57/255,1,20/255,1],secondary:[8/255,124/255,48/255,1],gunmetal:[37/255,44/255,48/255,1],void:[3/255,5/255,4/255,1],accent:[.87,1,.84,1]} as const
/** The android's size and rest height in the scene. It stands this much larger than its prepared 6.6 units, so it fills the hero frame inside the chamber. */
export const BRAIN_DRAIN_HERO_SIZE=1.7
export const BRAIN_DRAIN_HERO_LIFT=.6
/** A point given in the android's frame, in scene units, for the resting body. */
export const brainDrainHeroPoint=(x:number,y:number,z:number)=>[x*BRAIN_DRAIN_HERO_SIZE,BRAIN_DRAIN_HERO_LIFT+y*BRAIN_DRAIN_HERO_SIZE,z*BRAIN_DRAIN_HERO_SIZE] as const
export const clamp01=(n:number)=>Math.max(0,Math.min(1,n))
export interface BrainDrainPose {spread:number;twist:number;arms:number;head:number;core:number;ring:number;packet:number;drain:number;fan:number}
const wave=(v:number)=>.5+.5*Math.sin(v*Math.PI*2)
export function brainDrainPose(pattern:BrainDrainPattern,phase:number,cable=0):BrainDrainPose {
 const u=cable/10,p=phase/8
 switch(pattern){
  case 'dormant-circuit':return {spread:.25,twist:.02,arms:.15,head:.03*Math.sin(p),core:.25+.15*wave(p),ring:.16,packet:phase/16-u,drain:0,fan:0}
  case 'neural-pulse':return {spread:.55+.08*wave(p),twist:0,arms:.35,head:0,core:.45+.55*wave(phase/4),ring:.5+.4*wave(phase/4-.3),packet:phase/4,drain:0,fan:0}
  case 'synaptic-cascade':return {spread:.58,twist:Math.sin(p+u*6)*.2,arms:.45+.1*Math.sin(phase*.3+cable%2),head:.12*Math.sin(p),core:.6,ring:.4,packet:phase/2-u*.7,drain:cable%2?.25:0,fan:1}
  case 'cortex-bloom':return {spread:.85+.15*wave(p),twist:.10,arms:.78,head:-.1,core:.75+.2*wave(p),ring:.85,packet:phase/4-u*.15,drain:0,fan:.85}
  case 'memory-loop':return {spread:.65,twist:.22*Math.sin(p),arms:.3,head:.15*Math.sin(p*.4),core:.55,ring:.85,packet:wave(phase/8+u),drain:.5,fan:.4}
  case 'feedback-spiral':return {spread:.7,twist:Math.sin(p+u*6)*.7,arms:.5,head:.12*Math.cos(p),core:.65,ring:.65,packet:phase/3+u*1.5,drain:cable%2?.8:0,fan:.7}
  case 'signal-collapse':return {spread:.12,twist:-.28,arms:.05,head:.15,core:.2+.25*wave(p),ring:.12,packet:-phase/5-u*.3,drain:1,fan:0}
  case 'reboot':return {spread:.95,twist:.18*Math.sin(phase*.4+u*6),arms:.85,head:-.05,core:.8+.2*wave(phase/2),ring:1,packet:phase/2-u*.3,drain:0,fan:1}
 }
}
export function brainDrainPatternWeights(pattern:BrainDrainPattern,previous:BrainDrainPattern,blend:number,from?:readonly number[]){const t=clamp01(blend),k=t*t*(3-2*t);return BRAIN_DRAIN_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))}
export function blendBrainDrainPose(weights:readonly number[],phase:number,cable=0):BrainDrainPose {
 const result:BrainDrainPose={spread:0,twist:0,arms:0,head:0,core:0,ring:0,packet:0,drain:0,fan:0}
 for(const [i,{value}]of BRAIN_DRAIN_PATTERNS.entries()){const w=weights[i]??0;if(!w)continue;const pose=brainDrainPose(value,phase,cable);for(const key of Object.keys(result)as(keyof BrainDrainPose)[])result[key]+=pose[key]*w}
 return result
}
