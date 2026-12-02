export const CRYSTAL_DUST_PATTERNS=[{value:'drift',label:'Drift'},{value:'circulation',label:'Circulation'},{value:'crosswind',label:'Crosswind'},{value:'radiance',label:'Radiance'},{value:'ember-veil',label:'Ember Veil'},{value:'stillness',label:'Stillness'}] as const
export type CrystalDustPattern=typeof CRYSTAL_DUST_PATTERNS[number]['value']
export interface CrystalDustProgram{speed:number;circulation:number;spread:number;wind:number;rise:number;glint:number}
const programs:Record<CrystalDustPattern,CrystalDustProgram>={
 drift:{speed:.6,circulation:.2,spread:1,wind:.2,rise:.7,glint:1},
 circulation:{speed:1.2,circulation:1,spread:.9,wind:.15,rise:.8,glint:1.1},
 crosswind:{speed:.9,circulation:.1,spread:1.1,wind:1,rise:.7,glint:.8},
 radiance:{speed:1,circulation:.6,spread:1.25,wind:.35,rise:1,glint:1.3},
 'ember-veil':{speed:.65,circulation:.4,spread:1.05,wind:.5,rise:1.7,glint:.7},
 stillness:{speed:.1,circulation:.05,spread:1,wind:.05,rise:.25,glint:.55},
}
export function crystalDustPatternWeights(pattern:CrystalDustPattern,previous:CrystalDustPattern,blend:number,from?:readonly number[]){const t=Math.max(0,Math.min(1,blend)),k=t*t*(3-2*t);return CRYSTAL_DUST_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))}
export function crystalDustProgram(weights:readonly number[]):CrystalDustProgram{const result={speed:0,circulation:0,spread:0,wind:0,rise:0,glint:0};for(const [i,{value}] of CRYSTAL_DUST_PATTERNS.entries())for(const key of Object.keys(result) as (keyof CrystalDustProgram)[])result[key]+=programs[value][key]*(weights[i]??0);return result}
