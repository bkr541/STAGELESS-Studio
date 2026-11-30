import type {CentrifugePerformance} from './CentrifugePerformance'
const fract=(x:number)=>x-Math.floor(x)
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const gaussian=(x:number,w:number)=>Math.exp(-Math.pow(x/w,2))
const distance=(a:number,b:number)=>Math.abs(fract(a-b+.5)-.5)
export function evaluateCentrifugeLight(p:Pick<CentrifugePerformance,'beat'|'energy'|'build'|'vocal'|'master'|'density'|'width'|'flicker'|'weights'|'dropAges'|'dropIntensity'|'impulses'|'silence'>,route:number,along:number,segment:number){
 const t=p.beat,width=.045+p.width*.18,seed=fract(segment*113.53+route*13.1)
 const recruit=.20+.80*smooth(1-p.density-.12,1-p.density+.12,seed)
 const dir=route%2<1?1:-1
 const chase=gaussian(distance(along,dir*t*.085+route*.19),width)
 const sync=gaussian(distance(along,t*.025),width*1.8)
 const torque=(.18+.82*p.impulses[0]!)*gaussian(distance(along,.25+dir*t*.032),width*1.4)
 const radial=gaussian(route-fract(t/8)*7,.35+p.width*.9)
 const differential=gaussian(distance(along,t*(.035+route*.021)+route*.27),width*(.7+route*.12))
 const max=gaussian(distance(along,dir*t*.16+route*.13),width*1.5)
 const programs=[chase,sync,torque,radial,differential,max]
 let level=programs.reduce((sum,v,i)=>sum+v*p.weights[i]!,0)*recruit*(.35+.65*p.energy)*(1-p.vocal*.45)
 level+=(p.impulses[5]!*.18+p.impulses[7]!*.22)*(route>=4?1:.15)
 level+=p.build*(route<1?.65:.25)*(.35+.65*recruit)
 level+=p.impulses[0]!*(route===0||route===3?.50:.03)+p.impulses[1]!*(route===1||route===2?.4:0)+p.impulses[2]!*(route===0?.15:.04)+p.impulses[4]!*.12+p.impulses[6]!*.1
 for(const age of p.dropAges){if(age<0)continue;const x=age-route*.4;level+=p.dropIntensity*(gaussian(x,.2+p.width*.45)*1.4+(x>=0?.22*Math.exp(-x/3):0))*Math.max(0,1-age/8)}
 const flutter=1-p.flicker*.45*smooth(.75,.95,fract(Math.sin(segment*41.7+route*12.3+Math.floor(t*4))*437.3))
 // Persistent fixture light is independent of the musical envelope.
 return .11+p.master*(.12+level*flutter*(1-p.silence*.9))
}
/** CPU counterpart above is tested against these same formulas and ranges. */
export const CENTRIFUGE_LIGHTING_GLSL=`
uniform vec4 cfTime,cfControl,cfDrops;
uniform float cfWeights[6],cfImpulses[9],cfDropIntensity,cfSilence;
uniform vec3 cfColor;
varying vec4 vCentrifuge;
float cfDistance(float a,float b){return abs(fract(a-b+.5)-.5);}
float cfGaussian(float x,float w){return exp(-pow(x/w,2.));}
float cfLight(float route,float along,float segment){
 float t=cfTime.x,width=.045+cfControl.z*.18;
 float seed=fract(segment*113.53+route*13.1);
 float recruit=.20+.80*smoothstep(1.-cfControl.y-.12,1.-cfControl.y+.12,seed);
 float dir=mod(route,2.)<1.?1.:-1.;
 float level=cfWeights[0]*cfGaussian(cfDistance(along,dir*t*.085+route*.19),width)
  +cfWeights[1]*cfGaussian(cfDistance(along,t*.025),width*1.8)
  +cfWeights[2]*( .18+.82*cfImpulses[0])*cfGaussian(cfDistance(along,.25+dir*t*.032),width*1.4)
  +cfWeights[3]*cfGaussian(route-fract(t/8.)*7.,.35+cfControl.z*.9)
  +cfWeights[4]*cfGaussian(cfDistance(along,t*(.035+route*.021)+route*.27),width*(.7+route*.12))
  +cfWeights[5]*cfGaussian(cfDistance(along,dir*t*.16+route*.13),width*1.5);
 level*=recruit*(.35+.65*cfTime.y)*(1.-cfTime.w*.45);
 level+=(cfImpulses[5]*.18+cfImpulses[7]*.22)*(route>=4.?1.:.15);
 level+=cfTime.z*(route<1.?.65:.25)*(.35+.65*recruit);
 level+=cfImpulses[0]*((route<.5||abs(route-3.)<.1)?.50:.03)
  +cfImpulses[1]*((abs(route-1.)<.1||abs(route-2.)<.1)?.4:0.)
  +cfImpulses[2]*(route<.5?.15:.04)+cfImpulses[4]*.12+cfImpulses[6]*.1;
 for(int i=0;i<4;i++){
  float age=cfDrops[i];if(age<0.)continue;
  float x=age-route*.4;
  level+=cfDropIntensity*(cfGaussian(x,.2+cfControl.z*.45)*1.4+(x>=0.?.22*exp(-x/3.):0.))*max(0.,1.-age/8.);
 }
 float flutter=1.-cfControl.w*.45*smoothstep(.75,.95,fract(sin(segment*41.7+route*12.3+floor(t*4.))*437.3));
 return .11+cfControl.x*(.12+level*flutter*(1.-cfSilence*.9));
}
`
