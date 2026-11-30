import type {SharedPerformanceContext} from '../../../../../features/performanceCore'
import {resolveSharedPerformanceTransportTransition} from '../../../../../features/performanceCore/transport'
import {resolveMutagenMusicalEvents,resolveMutagenTriggerEventIdentity,resolveMutagenMotionPosition} from '../mutagen/MutagenPerformanceController'
import {CONTOUR_PATTERNS,type CanvasContourSettings,type ContourPattern} from './ContourSettings'
const clamp=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0))
export class ContourPerformance {
 private previous:SharedPerformanceContext|null=null;private settings:CanvasContourSettings|null=null;private time:number|null=null;private clock:number|null=null
 private seen=new Set<string>();private wasPaused=false;private wasActive=false;private selected:ContourPattern='outward';private motion=0;private age=0
 private hit=0;private accent=0;private energy=0;private echoes:{born:number;direction:number;strength:number}[]=[]
 private weights=new Float32Array([1,0,0,0,0,0]);private direction=1
 reset(){this.previous=null;this.settings=null;this.time=this.clock=null;this.seen.clear();this.wasPaused=this.wasActive=false;this.motion=this.age=this.hit=this.accent=this.energy=0;this.echoes=[];this.weights.set([1,0,0,0,0,0]);this.selected='outward';this.direction=1}
 update(s:CanvasContourSettings,c:SharedPerformanceContext|null,time:number,delta:number,paused:boolean,audioActive:boolean){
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
  if(s.patternChange&&eventsActive&&id&&!already)this.selected=CONTOUR_PATTERNS[(CONTOUR_PATTERNS.indexOf(this.selected)+1)%6]!
  else if(!s.patternChange&&s.autoPerformance&&enabled>0&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(!paused||edited)){
   const section=c.sectionType??c.macroSectionType
   this.selected=section==='preDrop'||section==='breakdown'||section==='outro'?'collapse':section==='build'?'topography':section==='drop'?'echo':section==='intro'?'inward':'alternate'
  }else if(!s.patternChange&&!s.autoPerformance)this.selected=s.pattern
  const clock=resolveMutagenMotionPosition(c,s.bpmSync&&grid,time)
  if(reset||this.clock===null){this.motion=0}else if(!paused&&!resume&&!activeChanged)this.motion+=Math.max(0,Math.min(.25,clock-this.clock))*s.speed*s.propagation
  if(!paused){
   this.age+=dt*(grid&&c?Math.max(20,Math.min(400,c.bpm??120))/60:1)
   this.hit*=Math.exp(-dt*(2+12*s.recovery));this.accent*=Math.exp(-dt*8)
   const bands=Boolean(c?.capabilities.liveBands&&c.confidence.overall>.05),target=enabled*clamp((bands&&c?c.bass*.65+c.high*.15:0)+(c?.capabilities.sections?c.buildProgress*.3:0))
   this.energy+=(target-this.energy)*(1-Math.exp(-dt/(target > this.energy ? .08 : .35)))
   if(enabled===0){this.hit=this.accent=this.energy=0;this.echoes=[]}
   if(events.bar||events.phrase)this.direction*=-1
   if(events.snare){this.direction*=-1;this.accent=enabled*s.impactStrength}
   if(events.transient)this.accent=Math.max(this.accent,enabled*.5*s.impactStrength)
   if(events.kick||events.drop){this.hit=enabled*s.impactStrength*(events.drop?1:clamp(c?.kickStrength??0));this.echoes.push({born:this.age,direction:events.drop?1:this.direction,strength:this.hit});if(this.echoes.length>8)this.echoes.shift()}
   this.echoes=this.echoes.filter(e=>this.age-e.born<=s.echoLifetime)
  }
  const index=CONTOUR_PATTERNS.indexOf(this.selected),blend=s.transitionDuration===0||reset||paused?1:1-Math.exp(-dt/Math.max(.001,s.transitionDuration/3))
  for(let i=0;i<6;i++)this.weights[i]=this.weights[i]!+(Number(i===index)-this.weights[i]!)*blend
  const echoData=new Float32Array(8*4);echoData.fill(-1)
  this.echoes.forEach((e,i)=>echoData.set([this.age-e.born,e.direction,e.strength,s.echoLifetime],i*4))
  this.previous=c;this.settings=s;this.time=time;this.clock=clock;this.wasPaused=paused;this.wasActive=audioActive
  return{motion:this.motion,amount:s.amount*(1-s.sourceMix),hit:this.hit,accent:this.accent,energy:this.energy,weights:new Float32Array(this.weights),echoes:echoData,pattern:this.selected,reset,paused,direction:this.direction}
 }
}
export type ContourFrame=ReturnType<ContourPerformance['update']>
