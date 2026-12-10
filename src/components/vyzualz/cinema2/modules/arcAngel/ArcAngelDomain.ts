import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_ARC_ANGEL_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('arc-angel-native')
export const ARC_ANGEL_PATTERNS = [
  {value:'awakening',label:'Awakening'}, {value:'divine-orbit',label:'Divine Orbit'},
  {value:'communion',label:'Communion'}, {value:'ascension',label:'Ascension'},
  {value:'revelation',label:'Revelation'}, {value:'eclipse',label:'Eclipse'},
  {value:'judgment',label:'Judgment'}, {value:'transcendence',label:'Transcendence'},
  {value:'procession',label:'Procession'}, {value:'incantation',label:'Incantation'},
  {value:'cathedral',label:'Cathedral'}, {value:'dissolution',label:'Dissolution'},
] as const
export type ArcAngelPattern = typeof ARC_ANGEL_PATTERNS[number]['value']
export const ARC_ANGEL_PALETTE = {
  background:[.012,.025,.035,1], structural:[.16,.22,.25,1], primary:[1,.60,.28,1],
  secondary:[.26,.72,.9,1], accent:[1,.92,.8,1], body:[.62,.69,.72,1],
} as const
export const ARC_ANGEL_CAMERA = {
  position:[-2.8,-1.7,10.3], target:[-.35,.35,0], fovDegrees:48,
  // Wide enough for orbit routes that swing round to either side of the figure and push in close; the figure's front half-space is never left.
  minPosition:[-11.5,-3.4,4.2], maxPosition:[11.5,5,14.2], minFovDegrees:42,maxFovDegrees:58,
} as const
export const clamp01=(x:number)=>Math.max(0,Math.min(1,x))
const wave=(x:number)=>.5+.5*Math.sin(x*Math.PI*2)
export function arcAngelPatternWeights(pattern:ArcAngelPattern,previous:ArcAngelPattern,blend:number,from?:readonly number[]):number[]{
  const t=clamp01(blend),k=t*t*(3-2*t)
  return ARC_ANGEL_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))
}
export interface ArcAngelPose { ringTilt:number; ringSpeed:number; lift:number; emission:number; shock:number; trail:number }
/** Authored beat-space programs. Phase is delivered by the shared clock, never by a local beat detector. */
export function arcAngelPose(pattern:ArcAngelPattern,phase:number,arm:number,ring:number):ArcAngelPose {
  const r=ring/6,slow=wave(phase/16+arm*.035),pulse=wave(phase/4)
  switch(pattern){
    case 'awakening': return {ringTilt:.12*r,ringSpeed:.12, lift:.12*slow,emission:.18+.62*wave(phase/8-r),shock:.08,trail:.25}
    case 'divine-orbit': return {ringTilt:.32*Math.sin(phase*.15+ring),ringSpeed:(ring%2?-.52:.42),lift:.2*slow,emission:.22+.78*wave(phase/4-r),shock:.15,trail:.55}
    case 'communion': return {ringTilt:.15*Math.sin(phase*.2),ringSpeed:.14,lift:.12*pulse,emission:.24+.7*wave(phase/4-Math.abs(r-.5)),shock:.1,trail:.35}
    case 'ascension': return {ringTilt:.38*slow,ringSpeed:.24+.18*slow,lift:.45*slow,emission:.35+.65*wave(phase/8-r),shock:.3*slow,trail:.65}
    case 'revelation': return {ringTilt:.26*Math.sin(phase*.6+ring),ringSpeed:.65, lift:.16*pulse,emission:.12+.88*Math.pow(wave(phase/2-r*2),3),shock:.5*pulse,trail:.8}
    case 'eclipse': return {ringTilt:.68*slow,ringSpeed:-.16,lift:-.12*slow,emission:.05+.45*Math.pow(wave(phase/8-r),4),shock:.05,trail:.15}
    case 'judgment': return {ringTilt:.28*Math.sin(phase*.4+ring),ringSpeed:ring%2?-.72:.72,lift:.24*pulse,emission:.28+.72*Math.pow(wave(phase/2-r),2),shock:.8*pulse,trail:1}
    case 'transcendence': return {ringTilt:.42*Math.sin(phase*.18+ring),ringSpeed:.34,lift:.35*slow,emission:.45+.55*wave(phase/8-r),shock:.45*slow,trail:.9}
    case 'procession': return {ringTilt:.18*Math.sin(phase*.2-ring),ringSpeed:.27,lift:.18*slow,emission:.1+.9*Math.pow(wave(phase/4-r),4),shock:.2,trail:.75}
    case 'incantation': return {ringTilt:.38*Math.sin(phase*.4+ring*Math.PI/2),ringSpeed:-.38,lift:.16*pulse,emission:.16+.84*wave(phase/2+ring*.5),shock:.35*pulse,trail:.55}
    case 'cathedral': return {ringTilt:.08,ringSpeed:.08,lift:.06*slow,emission:.48+.42*wave(phase/16-r),shock:.1,trail:.2}
    case 'dissolution': return {ringTilt:.55*Math.sin(phase*.12+ring),ringSpeed:-.23,lift:-.24*slow,emission:.08+.6*(1-wave(phase/8-r)),shock:.12,trail:.45}
  }
}
export function blendArcAngelPose(weights:readonly number[],phase:number,arm=0,ring=0):ArcAngelPose {
  const result:ArcAngelPose={ringTilt:0,ringSpeed:0,lift:0,emission:0,shock:0,trail:0}
  for(const [i,{value}] of ARC_ANGEL_PATTERNS.entries()){
    const w=weights[i]??0;if(w<=0)continue
    const pose=arcAngelPose(value,phase,arm,ring)
    for(const key of Object.keys(result) as (keyof ArcAngelPose)[])result[key]+=pose[key]*w
  }
  return result
}
