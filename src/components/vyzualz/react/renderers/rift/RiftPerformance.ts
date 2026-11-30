import type {SharedPerformanceContext} from '../../../../../features/performanceCore'
import {resolveSharedPerformanceTransportTransition} from '../../../../../features/performanceCore/transport'
import {resolveMutagenMusicalEvents,resolveMutagenMotionPosition,resolveMutagenTriggerEventIdentity} from '../mutagen/MutagenPerformanceController'
import {erodeHash} from '../erode/ErodePerformance'
import {RIFT_PATTERNS,type CanvasRiftSettings,type RiftPattern} from './RiftSettings'

const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo))
export const RIFT_MAX_CUTS=4

/** One program's shape at a moment: per-cut gap (0..1 of the authored gap), extrusion scale, outline reveal, camera zoom, front-face visibility. */
export interface RiftProgramState {gaps:[number,number,number,number];depth:number;reveal:number;zoom:number;front:number;leak:number}
export function riftProgram(pattern:RiftPattern,beats:number,cuts:number):RiftProgramState{
 const open=(phase:number)=>Math.max(0,Math.sin(phase))**2
 const gaps=[0,0,0,0] as [number,number,number,number]
 switch(pattern){
  case 'slice':gaps[0]=.35+.25*open(beats*Math.PI/4);return{gaps,depth:.8,reveal:1,zoom:0,front:1,leak:0}
  case 'shatter':for(let i=0;i<Math.max(2,cuts);i++)gaps[i]=.4+.5*open(beats*Math.PI/4+i*.9);return{gaps,depth:.7,reveal:1,zoom:.1,front:1,leak:0}
  case 'extrude':gaps[0]=.1;return{gaps,depth:.55+.45*(.5+.5*Math.sin(beats*Math.PI/4)),reveal:1,zoom:0,front:1,leak:0}
  case 'outline':return{gaps,depth:.9,reveal:(beats/4)%1,zoom:0,front:0,leak:0}
  case 'flythrough':gaps[0]=.25;return{gaps,depth:.8,reveal:1,zoom:1,front:1,leak:0}
  case 'leak':gaps[0]=.3*open(beats*Math.PI/2);return{gaps,depth:.7,reveal:1,zoom:.2,front:1,leak:.35+.35*open(beats*Math.PI/8)}
 }
}

/**
 * RIFT's musical controller (owns no analysis; events from the shared performance context with canonical identities). Kick snaps the cut
 * gaps open, snare re-angles the cuts and swaps the colour sides, transients flicker the streaks, build deepens the extrusion and pushes the
 * camera in, drop opens every cut with a light-leak flash. Pause holds; seeks and source changes reset.
 */
export class RiftPerformance {
 private previous:SharedPerformanceContext|null=null;private settings:CanvasRiftSettings|null=null;private time:number|null=null;private clock:number|null=null
 private seen=new Set<string>();private wasPaused=false;private wasActive=false;private selected:RiftPattern='slice';private motion=0
 private kick=0;private flash=0;private flicker=0;private build=0;private cutSeed=0;private swapped=false
 private weights=new Float32Array(RIFT_PATTERNS.length)
 constructor(){this.weights[0]=1}
 reset(){this.previous=null;this.settings=null;this.time=this.clock=null;this.seen.clear();this.wasPaused=this.wasActive=false;this.selected='slice';this.motion=0;this.kick=this.flash=this.flicker=this.build=0;this.cutSeed=0;this.swapped=false;this.weights.fill(0);this.weights[0]=1}
 update(s:CanvasRiftSettings,c:SharedPerformanceContext|null,time:number,delta:number,paused:boolean,audioActive:boolean){
  const fresh=c!==this.previous,transition=fresh&&c?resolveSharedPerformanceTransportTransition(this.previous,c):null
  const elapsed=this.time===null?0:time-this.time
  const reset=this.time===null||elapsed<-.00001||elapsed>.5||Boolean(fresh&&c&&(c.boundaries.timingDiscontinuity||c.seekDetected||c.loopWrapDetected||c.trackReplacementDetected||transition?.timingDiscontinuity))
  const old=this.settings,edited=Boolean(old&&old.pattern!==s.pattern),authorityChanged=Boolean(old&&(old.patternChange!==s.patternChange||old.autoPerformance!==s.autoPerformance||old.trigger!==s.trigger))
  if(reset)this.reset()
  const activeChanged=audioActive!==this.wasActive,resume=this.wasPaused&&!paused,dt=paused?0:Math.max(0,Math.min(.1,delta))
  const enabled=audioActive&&c?s.audioReactivity:0,grid=Boolean(audioActive&&c?.capabilities.beatGrid&&c.confidence.grid>.15)
  const eventsActive=fresh&&!reset&&!edited&&!authorityChanged&&!paused&&!resume&&!activeChanged&&enabled>0
  const events=resolveMutagenMusicalEvents(c,this.previous,eventsActive)
  if(reset||edited||authorityChanged)this.selected=s.pattern
  const rawId=resolveMutagenTriggerEventIdentity(c,this.previous,s.trigger,fresh&&audioActive&&!reset&&!paused)
  const id=rawId?`${s.trigger}:${rawId}`:null,already=id?this.seen.has(id):false
  if(id){this.seen.add(id);if(this.seen.size>128)this.seen.delete(this.seen.values().next().value!)}
  if(s.patternChange&&eventsActive&&id&&!already)this.selected=RIFT_PATTERNS[(RIFT_PATTERNS.indexOf(this.selected)+1)%RIFT_PATTERNS.length]!
  else if(!s.patternChange&&s.autoPerformance&&enabled>0&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(!paused||edited)){
   const section=c.sectionType??c.macroSectionType
   this.selected=section==='drop'?'shatter':section==='build'?'flythrough':section==='preDrop'?'extrude':section==='breakdown'||section==='outro'?'outline':section==='bridge'?'leak':'slice'
  }else if(!s.patternChange&&(!s.autoPerformance||enabled===0))this.selected=s.pattern
  const clock=resolveMutagenMotionPosition(c,s.bpmSync&&grid,time)
  if(reset||this.clock===null)this.motion=0
  else if(!paused&&!resume&&!activeChanged)this.motion+=Math.max(0,Math.min(.25,clock-this.clock))*s.speed
  if(!paused){
   this.kick*=Math.exp(-dt*(2+10*s.recovery));this.flash*=Math.exp(-dt*(1.2+2.5*s.recovery));this.flicker*=Math.exp(-dt*12)
   const sections=Boolean(c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15)
   this.build+=((sections&&c?enabled*clamp(c.buildProgress):0)-this.build)*(1-Math.exp(-dt/.5))
   if(events.kick)this.kick=Math.max(this.kick,enabled*s.impactStrength*clamp(c?.kickStrength??1))
   if(events.snare&&enabled>0){this.cutSeed++;this.swapped=!this.swapped}
   if(events.transient)this.flicker=Math.max(this.flicker,enabled*.7)
   if(events.drop){this.kick=enabled*s.impactStrength;this.flash=enabled*s.impactStrength;this.cutSeed++}
   if(events.bar&&this.selected==='leak')this.flash=Math.max(this.flash,enabled*.6)
  }
  if(enabled===0){this.kick=this.flash=this.flicker=this.build=0}
  const index=RIFT_PATTERNS.indexOf(this.selected),blend=s.transitionDuration===0||reset||(paused&&edited)?1:paused?0:1-Math.exp(-dt/Math.max(.001,s.transitionDuration/3))
  for(let i=0;i<RIFT_PATTERNS.length;i++)this.weights[i]=this.weights[i]!+(Number(i===index)-this.weights[i]!)*blend
  const mixed={gaps:[0,0,0,0],depth:0,reveal:0,zoom:0,front:0,leak:0}
  RIFT_PATTERNS.forEach((pattern,k)=>{const w=this.weights[k]!;if(w<1e-4)return;const p=riftProgram(pattern,this.motion,s.cuts);p.gaps.forEach((g,i)=>mixed.gaps[i]!+=g*w);mixed.depth+=p.depth*w;mixed.reveal+=p.reveal*w;mixed.zoom+=p.zoom*w;mixed.front+=p.front*w;mixed.leak+=p.leak*w})
  // Cuts: angle (radians), offset across the artwork, open gap and slide, in source units. Slot 0 follows the authored angle.
  const cuts=new Float32Array(RIFT_MAX_CUTS*4)
  for(let i=0;i<RIFT_MAX_CUTS;i++){
   const active=i<s.cuts||mixed.gaps[i]!>.001
   const angle=(s.cutAngle+(i===0?0:(erodeHash(s.seed,i,this.cutSeed)-.5)*150))*Math.PI/180
   const offset=(erodeHash(s.seed,i+10,this.cutSeed)-.5)*.5*(i===0?.4:1)
   const gap=active?s.gap*.18*clamp(mixed.gaps[i]!+this.kick*(i===0?1:.7)):0
   cuts.set([angle,offset,gap,gap*s.slide*(erodeHash(s.seed,i+20,this.cutSeed)<.5?-1:1)*1.4],i*4)
  }
  const zoom=1+s.zoom*1.5+mixed.zoom*1.2+this.build*.6
  const focus=[.5+Math.sin(this.motion*.11)*.35*s.drift*(1+mixed.zoom),.5+Math.cos(this.motion*.083)*.2*s.drift]
  this.previous=c;this.settings=s;this.time=time;this.clock=clock;this.wasPaused=paused;this.wasActive=audioActive
  return{motion:this.motion,amount:s.amount*(1-s.sourceMix),cuts,depth:s.depth*clamp(mixed.depth+this.build*.4,0,1.4),reveal:clamp(mixed.reveal),front:clamp(mixed.front),
   zoom,focus,leak:s.leak*clamp(mixed.leak+this.flash),flicker:this.flicker,swapped:this.swapped,pattern:this.selected,reset,paused,weights:new Float32Array(this.weights)}
 }
}
export type RiftFrame=ReturnType<RiftPerformance['update']>
