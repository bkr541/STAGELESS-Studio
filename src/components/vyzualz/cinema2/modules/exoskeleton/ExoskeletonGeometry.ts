import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_EXOSKELETON_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('exoskeleton-native')
export const EXOSKELETON_PATTERNS=[
  {value:'armor',label:'Counterspin'}, {value:'deployment',label:'Radial Impact'},
  {value:'retraction',label:'Phase Shift'}, {value:'exposure',label:'Lockstep'},
  {value:'mechanical-relay',label:'Mechanical Relay'}, {value:'full-assembly',label:'Convergence'},
] as const
export type ExoskeletonPattern=typeof EXOSKELETON_PATTERNS[number]['value']
export const EXOSKELETON_PALETTE={background:[8/255,12/255,18/255,1],structural:[42/255,52/255,64/255,1],primary:[0,216/255,1,1],secondary:[250/255,175/255,50/255,1],accent:[232/255,241/255,1,1]} as const
export const HERO_RADIUS=2.55
export const HERO_OFFSET=.18
export const BANKS=['rear','middle','front'] as const
export type Bank=typeof BANKS[number]
export const clamp01=(x:number)=>Math.min(1,Math.max(0,x))
export function armorBankCounts(count:number):readonly number[]{return count===12?[4,4,4]:count===24?[8,8,8]:[6,6,6]}
export function armorHalfExtent(half:number,largest:number,clearance:number){return Math.max(.35,half+Math.max(.12,largest*Math.max(.12,Math.min(.4,clearance)))+.05)}
export interface ArmorInput {pattern:ExoskeletonPattern;previousPattern?:ExoskeletonPattern;blend?:number;phase:number;routePhase:number;orbitPhase?:number;opening:number;travel:number;kick:number;snare:number;bass:number;mid:number;build:number;drop:number;vocal:number;safety:number}
export interface ArmorPose {angle:number;travel:number;pulse:number}
function pose(index:number,bank:number,p:ArmorInput):ArmorPose{
  // Each stable ID owns a different mechanical sequence, not a different light color.
  const w=p.phase*Math.PI/4, stagger=index*.65+bank*.85
  const wave=.5+.5*Math.sin(w-stagger), cycle=.5+.5*Math.cos(w*.5)
  const latch=clamp01((cycle-.18)*1.45), ordered=clamp01((cycle*1.8-(index*.12+bank*.07)))
  let opening=0,travel=0,relay=0
  switch(p.pattern){
    case 'armor': // counterspin: nested, gently breathing arms
      opening=-.65+.12*wave;travel=-.48+.08*wave;relay=.10*wave;break
    case 'deployment': // radial impact: alternating banks recoil in a pressure wave
      opening=.24+.34*wave;travel=.34+.38*wave;relay=wave;break
    case 'retraction': // phase shift: staged collapse and re-extension
      opening=.36-.95*latch;travel=.42-.92*clamp01((latch-.25)/.75);relay=.15*(1-latch);break
    case 'exposure': // lockstep: all banks articulate in unison
      opening=.24+.18*cycle;travel=.38+.12*cycle;relay=cycle;break
    case 'mechanical-relay': // articulated drive: short alternating hinge/piston strokes
      opening=.54*Math.pow(wave,3)-.22;travel=.48*Math.pow(.5+.5*Math.sin(w-stagger-.7),3)-.18;relay=Math.pow(wave,4);break
    case 'full-assembly': // convergence: reach grows sequentially toward the hero
      opening=.35-.88*ordered;travel=.35-.75*clamp01((ordered-.2)/.8);relay=ordered;break
  }
  const motion=p.safety*(1-.3*clamp01(p.vocal));const kick=index%2===bank%2?p.kick:0
  const amount=clamp01(p.opening+motion*(opening+.15*p.mid+.25*kick-.20*p.build+.65*p.drop))
  const distance=clamp01(p.travel+motion*(travel+.20*p.bass+.48*p.drop))
  const packet=((p.routePhase-index*.11-bank*.16)%1+1)%1
  return {angle:amount*65*Math.PI/180,travel:distance*.60,pulse:clamp01(.4*relay+.6*Math.max(0,1-packet*5)+.20*p.snare*(index%2===bank%2?1:0)+.45*p.drop)}
}
export function armorPose(index:number,bank:number,p:ArmorInput):ArmorPose{
  const to=pose(index,bank,p);if(!p.previousPattern||p.previousPattern===p.pattern||p.blend===undefined||p.blend>=1)return to
  const from=pose(index,bank,{...p,pattern:p.previousPattern}),t=clamp01(p.blend),k=t*t*(3-2*t)
  return {angle:from.angle+(to.angle-from.angle)*k,travel:from.travel+(to.travel-from.travel)*k,pulse:from.pulse+(to.pulse-from.pulse)*k}
}

/** Signed bank travel is integrated in Performance, not reconstructed from changing audio gains.
 * Rate changes are continuous; persisted pattern IDs retain backwards compatibility. */
export function cyclotronOrbitRate(pattern:ExoskeletonPattern):number{
  switch(pattern){case 'armor':return 1;case 'deployment':return 1.45;case 'retraction':return .42;case 'exposure':return .66;case 'mechanical-relay':return 1.15;case 'full-assembly':return .84}
}

/** Preserve counter-rotation in every pattern. Formation corrections are bounded and periodic,
 * so pattern blending never teleports a carriage across a guideway seam. */
export function cyclotronBankAngle(bank:number,orbit:number,p:ArmorInput,count:number):number{
  const base=[.10,.77,.38][bank]!+(bank===1?-1:1)*orbit*[.82,1,.66][bank]!
  const correction=(pattern:ExoskeletonPattern)=>{
    if(pattern==='full-assembly')return -.75*Math.sin((base-(.10+orbit*.82))*count)/count
    if(pattern==='retraction')return .15*Math.sin(p.phase*Math.PI/8+bank*2.1)
    return 0
  }
  const mix=clamp01(p.blend??1),t=mix*mix*(3-2*mix)
  return base+p.safety*(correction(p.previousPattern??p.pattern)*(1-t)+correction(p.pattern)*t)
}
/** Keep the innermost gripper envelope outside the conservative hero radius.
 * The fitted hero and authored offsets leave room for the minimum shoulder stroke. */
export function cyclotronArmReach(radius:number,requested:number,keepOut:number):number{
  return Math.max(1.11,Math.min(2.88,requested,radius-keepOut))
}
