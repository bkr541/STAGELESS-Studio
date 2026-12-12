/** Preset-owned deterministic morphology. Coordinates are in Cinema 2.0 world units. */
export const ORGANISM_PATTERNS = ['respiration','synaptic','bloom','vortex','pulse','entangle','colossus','dormancy'] as const
export type OrganismPattern = typeof ORGANISM_PATTERNS[number]
export const ORGANISM_PALETTE = {
  background: [.025,.037,.045,1], wall: [.18,.21,.24,1], metal: [.43,.52,.56,1],
  strand: [.20,1,.67,1], core: [.76,1,.82,1], hazeTint: [.27,.43,.42,1],
} as const
export const ORGANISM_DEFAULTS = {
  intensity:1, reactivity:1, motionAmount:.8, reach:1, bend:.65, growth:.8, motionRate:.7,
  strandThickness:.058, coreScale:1, projectionIntensity:.85, lightDistance:5.4,
  projectionSpeed:.6, shadowSoftness:1,
  overallEnergy:0, subAmount:0, bassPressure:0, lowMidAmount:0, midAmount:0, highsAmount:0, airAmount:0, fluxAmount:0, vocalPresence:0,
  directorIntensity:0, directorMomentum:0, buildAmount:0, directorImpact:0, variation:0,
  beatAccent:0, kickAccent:0, snareAccent:0, downbeatAccent:0, barAccent:0, phraseAccent:0, sectionAccent:0, dropAccent:0,
} as const
export type OrganismNumber = keyof typeof ORGANISM_DEFAULTS
export type OrganismValues = Record<OrganismNumber,number>
export type Point = readonly [number,number,number]
export type OrganismColor = readonly [number,number,number,number]
export interface OrganismState {
  values: OrganismValues; pattern: OrganismPattern; previous: OrganismPattern; transition: number
  phase: number; motion: number; flash: number; silence: number; projectionPhase: number
  palette: Record<keyof typeof ORGANISM_PALETTE,OrganismColor>
}
export const clamp = (v:number,min=0,max=1) => Math.max(min,Math.min(max,v))
const TAU = Math.PI*2
const mix = (a:number,b:number,t:number) => a+(b-a)*t
// reach, curl, child spread, illumination, wave, projection distance. Deliberately independent signatures.
export const ORGANISM_PATTERN_PROFILES: Readonly<Record<OrganismPattern,readonly [number,number,number,number,number,number]>> = {
  respiration:[1,.65,.75,.68,.3,1], synaptic:[.85,.5,.58,1,.1,1.05], bloom:[1.13,.35,1,.8,.45,1],
  vortex:[1,1.55,.7,.8,.4,1.1], pulse:[.95,.68,.7,.9,1.25,1], entangle:[.83,1.9,1,.68,.55,1.1],
  colossus:[1.12,.48,.92,.85,.35,.77], dormancy:[.57,.3,.36,.28,.1,1.22],
}
export function organismProfile(state:OrganismState):readonly number[] {
  return ORGANISM_PATTERN_PROFILES[state.previous].map((v,i)=>mix(v,ORGANISM_PATTERN_PROFILES[state.pattern][i]!,clamp(state.transition)))
}
/** ROOTSYSTEM's authored reactor coordinates. Shared by renderer, camera and geometry tests. */
export const ORGANISM_ROOTSYSTEM = { radius:15.5, floor:-6.4, ceiling:10, coreY:-2, pylonRadius:13, sectors:12 } as const
const smooth=(t:number)=>{const x=clamp(t);return x*x*(3-2*x)}
const pointMix=(a:Point,b:Point,t:number):Point=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const length=(p:Point)=>Math.hypot(...p)
const unit=(p:Point):Point=>{const l=length(p)||1;return [p[0]/l,p[1]/l,p[2]/l]}
const add=(a:Point,b:Point):Point=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const mul=(p:Point,k:number):Point=>[p[0]*k,p[1]*k,p[2]*k]
const cross=(a:Point,b:Point):Point=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const bound=(p:Point):Point=>{
  const radial=Math.hypot(p[0],p[2]),k=Math.min(1,14.45/Math.max(.001,radial))
  return [p[0]*k,clamp(p[1],-5.72,8.9),p[2]*k]
}
/** Interpolating spline with exact endpoints; clamps keep all truss centerlines inside the reactor. */
function spline(points:readonly Point[],t:number):Point {
  const x=clamp(t)*(points.length-1),i=Math.min(points.length-2,Math.floor(x)),u=x-i
  const a=points[Math.max(0,i-1)]!,b=points[i]!,c=points[i+1]!,d=points[Math.min(points.length-1,i+2)]!
  const axis=(j:0|1|2)=>.5*(2*b[j]+(-a[j]+c[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(-a[j]+3*b[j]-3*c[j]+d[j])*u*u*u)
  return bound([axis(0),axis(1),axis(2)])
}
export function organismBranchDirection(i:number):Point {
  const a=i*TAU/12+Math.PI/12
  return unit([Math.cos(a),i%3===0?.8:-.6,Math.sin(a)])
}
/** Reach is path progress, not uniform scaling. Floor roots crawl before climbing branches unfold. */
export function organismExtension(state:OrganismState,branch:number):number {
  const v=state.values,p=organismProfile(state),m=state.motion*(1-.86*state.silence)*(1-.38*clamp(v.vocalPresence))
  const climbing=branch%3===0
  const swell=.06*Math.sin(state.phase*.78-branch*.71)+.08*v.subAmount+.07*v.bassPressure+.05*v.beatAccent
  const growth=.17*v.buildAmount+.09*v.sectionAccent+.15*v.dropAccent+.06*v.directorImpact
  const staging=climbing?-.12+.18*smooth(v.buildAmount)+.08*v.dropAccent:0
  return clamp((.20+.66*p[0]!)*clamp(v.reach,.65,1.25)+m*(swell+growth+staging),.28,1)
}
export function organismBranchPoint(state:OrganismState,branch:number,t:number,child=0):Point {
  const v=state.values,p=organismProfile(state),m=state.motion*(1-.86*state.silence)*(1-.38*clamp(v.vocalPresence)),u=clamp(t)*organismExtension(state,branch)
  const climbing=branch%3===0,base=branch*TAU/12+Math.PI/12,dir=organismBranchDirection(branch),root=1.48*clamp(v.coreScale,.7,1.3)
  const bend=clamp(v.bend,0,1.2)*p[1]!,phase=state.phase
  const curve=(r:number,y:number,s:number):Point=>{
    const sweep=bend*(.13*Math.sin(branch*1.7+s*3)+m*(.12*Math.sin(phase*.85-branch*.7-s*5)+.13*v.lowMidAmount*(branch%2?1:-1)))
    const ripple=m*p[4]!*(.36*Math.sin(phase*1.8-s*TAU+branch*.6)+.5*v.kickAccent*Math.sin(s*Math.PI)-.34*v.snareAccent*Math.sin(s*Math.PI))
    const a=base+clamp(s*s*sweep,-.24+.17*s,.24-.17*s)
    return [Math.cos(a)*(r+ripple),y+(climbing?.35:.12)*m*Math.sin(phase-s*5+branch)*s,Math.sin(a)*(r+ripple)]
  }
  const start=add([0,ORGANISM_ROOTSYSTEM.coreY,0],mul(dir,root))
  const points:Point[]=[start,curve(4.25,-1.3,.25),curve(8.2,climbing?1.8:-5.05,.5),curve(12.1,climbing?5.5:-5.62,.75),curve(14.1,climbing?8.4:-5.65,1)]
  const point=spline(points,u)
  return child===0?point:bound(add(point,[0,child*.12*u,0]))
}
export function organismChildPoint(state:OrganismState,branch:number,child:-1|1,t:number):Point {
  const anchor=child===-1?1/3:2/3,start=organismBranchPoint(state,branch,anchor),ahead=organismBranchPoint(state,branch,anchor+.035)
  const direction=unit([ahead[0]-start[0],ahead[1]-start[1],ahead[2]-start[2]])
  const side=unit(cross(direction,Math.abs(direction[1])>.92?[1,0,0]:[0,1,0])),up=cross(side,direction)
  const v=state.values,m=state.motion*(1-.86*state.silence),p=organismProfile(state)
  const span=4.8*clamp(v.growth,0,1)*p[2]!*(.82+.18*organismExtension(state,branch)+m*(.16*v.midAmount+.15*v.buildAmount))
  const end=bound(add(start,add(mul(direction,span*.85),add(mul(side,child*span*.75),mul(up,Math.sin(branch*1.2+child)*span*.42)))))
  const control=bound(add(start,add(mul(direction,span*.33),mul(side,child*span*.27))))
  const curl=bound(add(pointMix(start,end,.68),mul(up,span*.24*Math.cos(branch+child+m*state.phase*.6))))
  return spline([start,control,curl,end],t)
}
export function organismLightPosition(state:OrganismState,index:number):Point {
  const v=state.values,p=organismProfile(state),angle=.75+index*Math.PI+state.projectionPhase
  const radius=clamp(v.lightDistance*p[5]!-.35*state.motion*v.directorImpact,3.5,7.5)
  return [Math.cos(angle)*radius,-.8+Math.sin(angle*1.7)*.75,Math.sin(angle)*radius]
}
/** Persistent low-level conduits with outward charge and independent inward recoil. */
export function organismIllumination(state:OrganismState,branch:number,t:number):number {
  const v=state.values,p=organismProfile(state),phase=state.phase,flash=state.flash
  const pulse=Math.pow(.5+.5*Math.cos(t*19-phase*3-branch*.7),state.pattern==='synaptic'?6:3)
  const outward=Math.exp(-Math.pow((t-(1-clamp(v.kickAccent)))/.16,2))*v.kickAccent
  const inward=Math.exp(-Math.pow((t-clamp(v.snareAccent))/.16,2))*v.snareAccent
  return clamp(p[3]!*(.18+.44*pulse+.36*t*v.buildAmount+.20*v.highsAmount+.16*t*v.airAmount+.12*v.fluxAmount+.22*v.dropAccent+flash*(.32*outward+.20*inward)),0,1.5)
}
/** Fixture power follows the matching root's progress, rather than an unrelated light loop. */
export function organismSectorPower(state:OrganismState,sector:number,radialFraction:number):number {
  const v=state.values,reach=organismExtension(state,sector),distance=clamp(radialFraction)
  const contact=smooth((reach-distance+.13)/.30),wave=Math.pow(.5+.5*Math.cos(distance*13-state.phase*2.1-sector*.68),3)
  const gain=clamp(v.intensity,0,1.6)*(1-.88*state.silence)
  return gain*clamp(.08+contact*(.18+.25*wave+.43*v.buildAmount+.17*v.overallEnergy+.12*v.barAccent+.1*v.phraseAccent+.18*v.dropAccent)+state.flash*(.13*v.downbeatAccent+.1*v.directorImpact),0,1.5)
}
