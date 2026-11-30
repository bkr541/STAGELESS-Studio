import type {SharedPerformanceContext} from '../../../../../features/performanceCore'
import {resolveSharedPerformanceTransportTransition} from '../../../../../features/performanceCore/transport'
import {resolveMutagenMusicalEvents,resolveMutagenTriggerEventIdentity,resolveMutagenMotionPosition} from '../mutagen/MutagenPerformanceController'
import {INFLATE_PATTERNS,type CanvasInflateSettings,type InflatePattern} from './InflateSettings'
const clamp=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0))
export class InflatePerformance {
 private previous:SharedPerformanceContext|null=null;private settings:CanvasInflateSettings|null=null;private time:number|null=null;private clock:number|null=null
 private seen=new Set<string>();private wasPaused=false;private wasActive=false;private selected:InflatePattern='pressurize';private motion=0
 private settle=0;private hit=0;private accent=0;private energy=0
 private buildProgress:number|null=null;private patternAge=0;private impulseSerial=0;private impulseStrength=0
 private weights=new Float32Array([1,0,0,0,0,0]);private direction=1
 reset(){this.previous=null;this.settings=null;this.time=this.clock=null;this.seen.clear();this.wasPaused=this.wasActive=false;this.motion=this.settle=this.hit=this.accent=this.energy=this.impulseStrength=this.settle=0;this.weights.set([1,0,0,0,0,0]);this.selected='pressurize';this.direction=1;this.buildProgress=null;this.patternAge=this.impulseSerial=this.impulseStrength=0}
 update(s:CanvasInflateSettings,c:SharedPerformanceContext|null,time:number,delta:number,paused:boolean,audioActive:boolean){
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
  const previousPattern=this.selected
  const rawId=resolveMutagenTriggerEventIdentity(c,this.previous,s.trigger,fresh&&audioActive&&!reset&&!paused)
  const id=rawId?`${s.trigger}:${rawId}`:null,already=id?this.seen.has(id):false
  if(id){this.seen.add(id);if(this.seen.size>128)this.seen.delete(this.seen.values().next().value!)}
  if(s.patternChange&&eventsActive&&id&&!already)this.selected=INFLATE_PATTERNS[(INFLATE_PATTERNS.indexOf(this.selected)+1)%6]!
  else if(!s.patternChange&&s.autoPerformance&&enabled>0&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(!paused||edited)){
   const section=c.sectionType??c.macroSectionType
   this.selected=section==='preDrop'||section==='breakdown'||section==='outro'?'resolve':section==='build'?'pressurize':section==='drop'?'pulsation':'chrome'
  }else if(!s.patternChange&&(!s.autoPerformance||enabled===0))this.selected=s.pattern
  if(reset||edited||previousPattern!==this.selected)this.patternAge=0;else this.patternAge+=dt
  const previousMotion=this.motion
  const clock=resolveMutagenMotionPosition(c,s.bpmSync&&grid,time)
  if(reset||this.clock===null){this.motion=0}else if(!paused&&!resume&&!activeChanged)this.motion+=Math.max(0,Math.min(.25,clock-this.clock))*s.speed
  if(!paused){
   this.buildProgress=enabled>0&&s.autoPerformance&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(c.sectionType??c.macroSectionType)==='build'?clamp(c.buildProgress):null
   this.settle*=Math.exp(-dt*3)
   if(events.phrase)this.settle=enabled
   this.hit*=Math.exp(-dt*(2+12*s.recovery));this.accent*=Math.exp(-dt*8)
   const bands=Boolean(c?.capabilities.liveBands&&c.confidence.overall>.05),target=enabled*clamp((bands&&c?c.bass*.65+c.high*.15:0)+(c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15?c.buildProgress*.3:0))
   this.accent=Math.max(this.accent,enabled*clamp(bands&&c?c.high:0)*.08)
   this.energy+=(target-this.energy)*(1-Math.exp(-dt/(target > this.energy ? .08 : .35)))
   if(enabled===0){this.hit=this.accent=this.energy=this.impulseStrength=this.settle=0}
   if(events.bar||events.phrase)this.direction*=-1
   if(events.snare){this.direction*=-1;this.accent=enabled*s.impactStrength}
   if(events.transient)this.accent=Math.max(this.accent,enabled*.5*s.impactStrength)
   if(events.kick||events.drop||events.transient){this.impulseSerial++;this.impulseStrength=enabled*s.impactStrength*(events.drop?1:Math.max(c?.kickStrength??0,c?.transient??0));this.hit=enabled*s.impactStrength*(events.drop?1:clamp(c?.kickStrength??0))}
  }
  const index=INFLATE_PATTERNS.indexOf(this.selected),blend=s.transitionDuration===0||reset||(paused&&edited)?1:paused?0:1-Math.exp(-dt/Math.max(.001,s.transitionDuration/3))
  for(let i=0;i<6;i++)this.weights[i]=this.weights[i]!+(Number(i===index)-this.weights[i]!)*blend
  if(enabled===0){this.hit=this.accent=this.energy=this.impulseStrength=this.settle=0}
  const resolve=1-(this.weights[5]!>.99999?1:this.weights[5]!)*Math.min(1,this.patternAge/Math.max(.2,1.8-s.recovery))
  this.previous=c;this.settings=s;this.time=time;this.clock=clock;this.wasPaused=paused;this.wasActive=audioActive
  const phase=this.motion,progress=this.buildProgress!==null&&s.autoPerformance&&enabled>0?.1+.9*this.buildProgress:Math.min(1,this.patternAge/1.6),pressure=clamp(this.weights[0]!*progress+this.weights[1]!*.86+this.weights[2]!*(.58+.08*Math.sin(phase*1.2)+this.energy*.3+this.hit*.25)+this.weights[3]!*(1-s.compression*(.5+.5*Math.sin(phase*1.5))*(1-this.hit))+this.weights[4]!*.9+this.weights[5]!*.5)
  return{settle:this.settle,pressure,motion:this.motion,amount:s.amount*(1-s.sourceMix)*resolve,hit:this.hit,accent:this.accent,energy:this.energy,weights:new Float32Array(this.weights),rate:dt>0?Math.max(0,Math.min(8,(this.motion-previousMotion)/dt)):0,delta:dt,impulseSerial:this.impulseSerial,impulseStrength:enabled>0?this.impulseStrength:0,pattern:this.selected,reset,paused,direction:this.direction}
 }
}
export type InflateFrame=ReturnType<InflatePerformance['update']>
