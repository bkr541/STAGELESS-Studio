import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_TRUNK_RATTLE_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('trunk-rattle-native')
export const TRUNK_RATTLE_PATTERNS=[
  {value:'pressure',label:'Pressure Chamber'}, {value:'sweep',label:'Crosswall Sweep'},
  {value:'relay',label:'Cable Relay'}, {value:'alternator',label:'Bank Alternator'},
  {value:'charge',label:'Bass Charge'}, {value:'vortex',label:'Ring Vortex'},
  {value:'detonation',label:'Trunk Detonation'}, {value:'afterglow',label:'Afterglow'},
] as const
export type TrunkRattlePattern=typeof TRUNK_RATTLE_PATTERNS[number]['value']
export const TRUNK_RATTLE_PALETTE={background:[.014,.016,.019,1],structural:[.31,.33,.36,1],primary:[1,.24,.015,1],secondary:[1,.095,.006,1],accent:[1,.48,.045,1],cone:[.065,.067,.072,1]} as const
export const TRUNK_RATTLE_CAMERA={position:[0,0,10.6],target:[0,0,0],fovDegrees:42,minPosition:[-2,-1,8.7],maxPosition:[2,1.5,12.5],minFovDegrees:39,maxFovDegrees:47} as const
export const clamp01=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const wave=(v:number)=>.5+.5*Math.sin(v*Math.PI*2)
const fract=(x:number)=>x-Math.floor(x)
const pulse=(x:number,width=.15)=>Math.exp(-((Math.min(fract(x),1-fract(x))/width)**2))
// Reference composition normalized to a 14.4 x 8.1 frontal wall. Partial edge drivers are deliberate.
export const TRUNK_RATTLE_DRIVERS=[
  [-6.55,1.68,2.06],[-4.02,3.93,.82],[.36,3.25,2.39],[6.91,2.47,1.99],
  [-3.14,.12,2.18],[-.25,.27,.78],[3.70,-1.23,3.04],[-5.84,-1.10,.69],
  [-5.45,-3.35,1.61],[-1.27,-3.55,1.51],[7.02,-3.85,1.54],[.47,-5.02,1.13],
] as const
export const TRUNK_RATTLE_ROUTES=[
  [0,1],[1,2],[2,3],[2,5],[4,5],[5,6],[4,7],[7,8],[8,9],[9,6],[6,10],[9,11],
] as const
export function trunkRattlePatternWeights(pattern:TrunkRattlePattern,previous:TrunkRattlePattern,blend:number,from?:readonly number[]):number[]{
  const t=clamp01(blend),k=t*t*(3-2*t)
  return TRUNK_RATTLE_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))
}
export interface TrunkRattleCue {ring:number;driver:number;route:number;chassis:number}
/** Spatial beat-space programs; position, angle and route fraction are independent coordinates. */
export function trunkRattleCue(pattern:TrunkRattlePattern,p:number,x:number,y:number,angle:number,lane:number):TrunkRattleCue{
  const radius=Math.hypot(x,y), bank=(lane%2)*.5, w=wave(p/8)
  switch(pattern){
    case 'pressure':return {ring:.28+.64*wave(p/2-radius*.12),driver:.45+.55*wave(p/2-radius*.10),route:.24+.70*pulse(p/4-lane*.16-angle),chassis:.25+.4*w}
    case 'sweep':return {ring:.12+.88*pulse(p/8-x*.08+angle*.10,.19),driver:.25+.75*pulse(p/8-x*.08,.22),route:.12+.88*pulse(p/8-x*.08-angle*.3),chassis:.12+.88*pulse(p/8-x*.08)}
    case 'relay':return {ring:.18+.82*pulse(p/4-lane*.17-angle*.35),driver:.22+.78*pulse(p/4-lane*.17),route:.08+.92*pulse(p/2-lane*.19-angle),chassis:.16+.75*pulse(p/4-lane*.17)}
    case 'alternator':return {ring:.12+.88*wave(p/2+bank),driver:.20+.8*wave(p/2+bank),route:.18+.82*pulse(p/2+bank-angle),chassis:.14+.86*wave(p/2+bank)}
    case 'charge':return {ring:.15+.85*Math.pow(wave(p/8-radius*.07),2),driver:.25+.75*w,route:.1+.9*pulse(p/4+radius*.1-angle),chassis:.16+.84*w}
    case 'vortex':return {ring:.12+.88*pulse(p/2+angle+lane*.09,.20),driver:.25+.75*wave(p/4+lane*.14),route:.1+.9*pulse(p/2+angle+lane*.08),chassis:.18+.7*wave(p/4+y*.13)}
    case 'detonation':return {ring:.48+.52*pulse(p/2-radius*.16+angle*.1,.23),driver:.64+.36*wave(p/2-radius*.12),route:.32+.68*pulse(p/2-angle-radius*.12),chassis:.35+.65*wave(p/2-radius*.12)}
    case 'afterglow':return {ring:.12+.18*wave(p/8+angle*.3),driver:.12+.22*w,route:.07+.23*pulse(p/8-angle),chassis:.12+.14*w}
  }
}
export function blendTrunkRattleCue(weights:readonly number[],p:number,x:number,y:number,angle:number,lane:number):TrunkRattleCue{
  const out:TrunkRattleCue={ring:0,driver:0,route:0,chassis:0}
  TRUNK_RATTLE_PATTERNS.forEach(({value},i)=>{const c=trunkRattleCue(value,p,x,y,angle,lane),w=weights[i]??0;for(const k of Object.keys(out) as (keyof TrunkRattleCue)[])out[k]+=w*c[k]})
  return out
}
/** Bounded diaphragm travel, independent woofer/tweeter mapping and event-driven compression. */
export function trunkRattleExcursion(radius:number,phase:number,cue:number,response:Readonly<Record<string,number>>,amount:number,safety:number):number{
  const a=(key:string)=>clamp01(response[key]??0),small=radius<1
  const signal=small?.52*a('high')+.23*a('air')+.25*a('snare'):.42*a('sub')+.27*a('bass')+.23*a('kick')+.08*a('impact')
  return radius*.105*clamp01(amount)*clamp01(safety)*clamp01(cue)*clamp01(signal+.16*a('drop'))*Math.sin(phase*Math.PI*2*(small?2:1))
}
