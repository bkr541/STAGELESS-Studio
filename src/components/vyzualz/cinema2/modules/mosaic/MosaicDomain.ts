import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'

export const MOSAIC_PATTERNS = [
  {value:'aperture',label:'Aperture'}, {value:'uncoil',label:'Uncoil'},
  {value:'corkscrew',label:'Corkscrew'}, {value:'vortex',label:'Vortex'},
  {value:'torsion',label:'Torsion'}, {value:'pendulum',label:'Pendulum'},
  {value:'parallax',label:'Parallax'}, {value:'collapse',label:'Collapse'},
] as const
export type MosaicPattern = typeof MOSAIC_PATTERNS[number]['value']
export const MOSAIC_COLORS = {
  background:[8/255,12/255,23/255,1], structural:[39/255,52/255,69/255,1],
  primary:[114/255,228/255,212/255,1], secondary:[203/255,161/255,249/255,1], accent:[234/255,255/255,242/255,1],
} as const satisfies Record<string,Cinema2Color>
export const MOSAIC_CAPACITY=96
export const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v))
export const TAU=2*Math.PI
const legacy:Record<string,MosaicPattern>={mosaic:'aperture',extrusion:'uncoil',fragmentation:'corkscrew',wave:'vortex',reconstruction:'collapse','pixel-relay':'pendulum'}
export function mosaicPattern(value:unknown):MosaicPattern {
  return MOSAIC_PATTERNS.find(p=>p.value===value)?.value??(typeof value==='string'?legacy[value]:undefined)??'uncoil'
}
export interface MosaicGeometry {groups:number;bands:number;radius:number;opening:number;gap:number;frameWidth:number}
export function mosaicBand(g:MosaicGeometry,band:number){
  const width=(1-g.opening)/g.bands*g.radius
  const ri=g.radius*g.opening+band*width+g.gap/2,ro=ri+width-g.gap
  const half=Math.max(.025,Math.PI/g.groups-Math.min(.04,g.gap/(2*Math.max(.4,ri))))
  const center=(ri+ro)/2*Math.cos(half)
  const points=(inset=0)=>{
    const r0=ri+inset,r1=ro-inset,a=Math.max(.012,half-inset/Math.max(.4,ri))
    return [[r0*Math.cos(a)-center,-r0*Math.sin(a)],[r1*Math.cos(a)-center,-r1*Math.sin(a)],[r1*Math.cos(a)-center,r1*Math.sin(a)],[r0*Math.cos(a)-center,r0*Math.sin(a)]] as const
  }
  const border=Math.min(g.frameWidth,(ro-ri)*.22,ri*Math.sin(half)*.35)
  return {center,points:points(),face:points(border),border,ri,ro}
}
export function mosaicChannel(group:number,band:number,groups:number,grouping:string,grouped:boolean,channels:number,step:number){
  const index=!grouped?0:grouping==='rows'?band:grouping==='columns'?group:Math.floor(group/groups*2)
  return (index+step)%Math.max(1,channels)
}
export function mosaicReferenceUv(x:number,y:number,center:number,theta:number,radius:number){
  const c=Math.cos(theta),s=Math.sin(theta)
  return [.5+((x+center)*c-y*s)/(2*radius),.5+((x+center)*s+y*c)/(2*radius)] as const
}
export interface MosaicMotion extends MosaicGeometry {
  pattern:MosaicPattern;phase:number;extrusion:number;rotation:number;scatter:number;intensity:number;safe:boolean;locked:boolean;readability:boolean;vocal:number;kick:number;snare:number;drop:number;bass:number;mid:number;build:number;downbeat:number;phrase:number;impact:number;high:number;energy:number;beat:number;frameEmission:number;
  helix:number;height:number;vertical:number;torsion:number;structuralRotation:number;pendulum:number;depthSeparation:number;motionRange:number;momentum:number;bar:number;section:number;transitionProgress:number;reactivity:number;
}
export interface MosaicGroupPose {x:number;y:number;z:number;theta:number;spread:number;tilt:number;roll:number;light:number;extrude:number}
export function mosaicPose(group:number,p:MosaicMotion):MosaicGroupPose {
  const f=group/Math.max(1,p.groups-1),a=TAU*(group+.5)/p.groups,t=p.phase, wave=Math.sin(t*2-f*TAU),pulse=(1+wave)/2
  const m=p.locked?0:p.motionRange*(p.safe?.65:1),i=m*p.intensity, music=p.locked?0:i
  const helix=(.5-f)*p.helix-1.4, deployment=clamp(p.transitionProgress), spread=.22+.35*Math.sin(group*.72)**2
  let z=0,angle=0,x=0,y=0,r=0,tilt=0,roll=0,light=.25,extrude=0
  switch(p.pattern){
    case 'aperture': z=.28*Math.cos(a);r=.06*wave*i;light=.28+.25*pulse;break
    case 'uncoil': z=helix; x=.45*Math.sin(group*.55);y=.32*Math.cos(group*.45);r=spread;tilt=1;roll=.14*Math.sin(group*.7);light=.35+.45*pulse;break
    case 'corkscrew': z=helix+wave*.7*i;r=spread+.32*pulse*i;tilt=.8+.2*wave*i;angle=.14*wave*i;extrude=pulse*i;light=.2+.8*pulse;break
    case 'vortex': z=helix;angle=Math.sin(t*.55-f*1.4)*.55*p.structuralRotation*i;r=.30+.36*Math.sin(t+a)*i;tilt=.75;light=.25+.65*pulse;break
    case 'torsion': z=helix;angle=(1-2*f)*(.28+.32*Math.sin(t)*i)*p.torsion;tilt=.8;roll=(1-2*f)*.22*i;r=.3;light=group%2?.85:.28;break
    case 'pendulum': z=-.7+Math.cos(a)*.7; x=Math.sin(t*.65+group*Math.PI)*p.pendulum*.62*i;y=Math.cos(t*.65+group*Math.PI)*p.vertical*.38*i;angle=Math.sin(t*.65+group*Math.PI)*.12*i;tilt=.2;light=.28+.36*pulse;break
    case 'parallax': {const layer=group%3;z=(1-layer)*p.depthSeparation-1.4;angle=(layer-1)*(.10+.18*Math.sin(t*.5)*i)*p.structuralRotation;y=(layer-1)*.30;r=(layer-1)*.14;tilt=.45;light=.35+.45*(1+Math.sin(t-layer*2))/2;break}
    case 'collapse': {const q=p.locked?0:1-clamp(deployment*1.4-f*.4);z=helix*q;r=spread*q;tilt=q;light=.2+.5*q;break}
  }
  // Manual formation survives zero Music Reactivity and safety lockoff. Safety only removes dynamic contributions.
  const radiusRoom=Math.max(0,5.32-p.radius-Math.abs(p.height))
  r=clamp(r*p.scatter+music*(.24*p.bass+.26*p.kick*pulse+.18*p.drop*pulse),-.18,radiusRoom)
  y=clamp(y+music*p.vertical*(.15*p.snare*(group%2?1:-1)+.12*p.build),-radiusRoom,radiusRoom)
  z=clamp(z+music*(.55*p.build*(.5-f)+.4*p.impact*wave+.2*p.momentum*wave+.18*p.section*wave),-9.4,5.1)
  return {x:clamp(x,-.45,.45),y:y+p.height,z,theta:a+angle,spread:r,tilt:clamp(tilt,0,1),roll,extrude:clamp(p.extrusion*(.45+.55*extrude)+music*p.extrusion*(.25*p.kick+.2*p.bass),0,1),light:clamp((light+.22*p.high+.14*p.downbeat+.12*p.phrase+.12*p.bar*pulse+.14*p.section+.2*p.drop*pulse+.08*p.beat)*p.frameEmission*p.intensity)}
}
export function mosaicTileTilt(band:number,bands:number,pose:MosaicGroupPose,p:MosaicMotion){
  const reference=(19+14*band/Math.max(1,bands-1))/33
  const dynamic=(p.locked?0:p.intensity*p.motionRange)*(p.readability?.55:1)*(1-.65*p.vocal)
  return clamp(p.rotation*(reference*pose.tilt+.18*dynamic*(p.mid+p.snare*Math.sin(pose.theta*3))),-p.rotation,p.rotation)*Math.PI/180
}
export function mosaicBlend(dt:number,seconds:number,paused:boolean,reset:boolean){return reset?1:paused?0:1-Math.exp(-Math.max(0,dt)*4/Math.max(.08,seconds))}
