export const GRAVITY_FIELD_PATTERNS=[{value:'drift',label:'Drift'},{value:'convergence',label:'Convergence'},{value:'counter-orbit',label:'Counter Orbit'},{value:'release',label:'Release'},{value:'polar-flow',label:'Polar Flow'},{value:'stillness',label:'Stillness'}] as const
export type GravityFieldPattern=typeof GRAVITY_FIELD_PATTERNS[number]['value']
export interface GravityFieldProgram{speed:number;spread:number;tilt:number;counter:number;pull:number;release:number;rim:number}
const programs:Record<GravityFieldPattern,GravityFieldProgram>={
 drift:{speed:.6,spread:1,tilt:.25,counter:0,pull:0,release:0,rim:.85},
 convergence:{speed:1.1,spread:.9,tilt:.35,counter:0,pull:.55,release:0,rim:1},
 'counter-orbit':{speed:1.3,spread:1.05,tilt:.45,counter:1,pull:0,release:0,rim:1.15},
 release:{speed:.8,spread:1.2,tilt:.5,counter:.5,pull:0,release:.4,rim:1.2},
 'polar-flow':{speed:.9,spread:1,tilt:1.25,counter:.3,pull:0,release:0,rim:1},
 stillness:{speed:.12,spread:1.12,tilt:.15,counter:0,pull:0,release:0,rim:.65},
}
export function gravityFieldPatternWeights(pattern:GravityFieldPattern,previous:GravityFieldPattern,blend:number,from?:readonly number[]){const t=Math.max(0,Math.min(1,blend)),k=t*t*(3-2*t);return GRAVITY_FIELD_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))}
export function gravityFieldProgram(weights:readonly number[]):GravityFieldProgram{const result={speed:0,spread:0,tilt:0,counter:0,pull:0,release:0,rim:0};for(const [i,{value}] of GRAVITY_FIELD_PATTERNS.entries())for(const key of Object.keys(result) as (keyof GravityFieldProgram)[])result[key]+=programs[value][key]*(weights[i]??0);return result}
