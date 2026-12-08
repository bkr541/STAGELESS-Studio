import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'

export const SPECTRUM_PATTERNS = [
  {value:'orbit',label:'Orbit'}, {value:'radial-sweep',label:'Convergence Sweep'},
  {value:'panorama',label:'Panorama'}, {value:'arena-pulse',label:'Surface Pulse'},
  {value:'circumference-relay',label:'Circumference Relay'}, {value:'surround',label:'Synchron'},
] as const
export type SpectrumPattern = typeof SPECTRUM_PATTERNS[number]['value']
export const SPECTRUM_COLORS = {
  background:[8/255,11/255,18/255,1], structural:[8/255,12/255,18/255,1],
  primary:[223/255,164/255,91/255,1], secondary:[80/255,133/255,166/255,1], accent:[245/255,223/255,180/255,1],
} as const satisfies Record<string,Cinema2Color>
export const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v))
export interface SpectrumMotion {
  pattern:SpectrumPattern;phase:number;opening:number;tilt:number;floorRelay:number;sweep:number;overhead:number;intensity:number;safe:boolean;readability:boolean;
  vocal:number;kick:number;snare:number;drop:number;bass:number;mid:number;build:number;downbeat:number;phrase:number;impact:number;high:number;energy:number;beat:number;
}
/** Surface-only choreography. No state can translate or deform the LED shell. */
export function spectrumSurfaceState(p:SpectrumMotion){
  const patternIndex=Math.max(0,SPECTRUM_PATTERNS.findIndex(v=>v.value===p.pattern))
  const restraint=(p.safe?.35:1)*(p.readability?.65:1)*(1-.3*p.vocal)*p.intensity
  const wave=.5+.5*Math.sin(p.phase),pulse=.5+.5*Math.cos(p.phase*2)
  let merge=0,warp=0,light=.2
  switch(p.pattern){
    case 'panorama':merge=1;light=.12;break
    case 'surround':merge=1;light=.45;break
    case 'orbit':merge=.12;warp=wave;light=.3;break
    case 'radial-sweep':merge=clamp(.15+.45*wave+.4*p.build);warp=1-merge;light=.5;break
    case 'arena-pulse':merge=.15+.35*pulse;warp=pulse;light=.65;break
    case 'circumference-relay':merge=.1;warp=.45;light=.75;break
  }
  merge=clamp(Math.max(merge,p.drop*(.8+.2*p.impact)))
  return {patternIndex,merge,warp:clamp((warp*p.opening*.13+(p.mid+p.snare)*p.tilt/25*.025)*restraint,0,.16),
    light:clamp((light*p.sweep+.15*p.high+.12*p.downbeat+.08*p.phrase+.08*p.energy)*p.intensity),
    relay:clamp((p.floorRelay*(.15+.35*pulse)+.2*p.bass+.28*p.kick+.14*p.beat+.15*p.drop*p.impact)*p.intensity*(1-.3*p.vocal)),
    overhead:clamp((p.overhead*.45+.15*p.high)*p.intensity),shading:1}
}
