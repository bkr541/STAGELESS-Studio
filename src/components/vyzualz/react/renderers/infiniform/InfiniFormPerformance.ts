import type {SharedPerformanceContext} from '../../../../../features/performanceCore'
import {resolveSharedPerformanceTransportTransition} from '../../../../../features/performanceCore/transport'
import {resolveMutagenMusicalEvents,resolveMutagenMotionPosition,resolveMutagenTriggerEventIdentity} from '../mutagen/MutagenPerformanceController'
import {resolveInfiniFormPose} from './InfiniFormCamera'
import {INFINIFORM_FLASHING_TRANSITIONS,INFINIFORM_IMPACT,infiniFormCameraBaseline,INFINIFORM_GEOMETRIES,type CanvasInfiniFormSettings,type InfiniFormGeometry,type InfiniFormTransition} from './InfiniFormSettings'

const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo))
/** Radians of camera phase per unit of the shared motion clock (about seconds at 120 BPM): one push/pull loop takes about 5.7 s at Speed 1. */
export const INFINIFORM_PHASE_RATE=.65
/** Geometry change a section type calls for under Auto Performance. */
export function infiniFormSectionGeometry(section:string|null|undefined):InfiniFormGeometry{
 return section==='drop'?'fracture':section==='build'?'vortex':section==='preDrop'?'torsion':section==='breakdown'||section==='outro'?'floating':section==='bridge'?'elastic':'corridor'
}
/**
 * What a transition drives at progress p (0..1). The geometry swaps at p = 0.5, so each channel is at (or near) its extreme there and
 * returns to rest at p = 1: slam (camera hit), invert (smooth negative), sweep (media scan), fold (tunnel morph twist), space (chamber scale:
 * collapse, expansion, elastic snap), mirror (spatial inversion: the chamber turns through itself, left and right swap), flip (panel flip wave), shatter (fragments), roll (rotational cut, radians),
 * flowKick (UV flow burst, a whole number of tiles), copies (recursive multiply) and rate (motion clock rate; freeze and release).
 */
export interface InfiniFormChannels{slam:number;invert:number;sweep:number;fold:number;space:number;mirror:number;flip:number;shatter:number;roll:number;flowKick:number;copies:number;rate:number}
export const INFINIFORM_REST_CHANNELS:InfiniFormChannels={slam:0,invert:0,sweep:0,fold:0,space:1,mirror:1,flip:0,shatter:0,roll:0,flowKick:0,copies:1,rate:1}
export function infiniFormTransitionChannels(type:InfiniFormTransition|null,p:number):InfiniFormChannels{
 const x=clamp(p),arc=Math.sin(x*Math.PI),ease=x*x*(3-2*x),c={...INFINIFORM_REST_CHANNELS}
 switch(type){
  case 'slam':c.slam=arc;break
  case 'negative':c.invert=arc*arc;break
  case 'scan':c.sweep=x;break
  case 'tunnel-morph':c.fold=arc;break
  case 'inversion':c.mirror=1-2*arc;break
  case 'collapse':c.space=1-.92*arc;break
  case 'expansion':c.space=1+2.2*arc;break
  case 'snap':c.space=1+.9*Math.exp(-2*x)*Math.sin(x*Math.PI*3);break
  case 'flip':c.flip=x;break
  case 'shatter':c.shatter=arc;break
  case 'cut':c.roll=ease*Math.PI*2;break
  case 'flow':c.flowKick=4*ease+.5*arc;break
  case 'multiply':c.copies=1+Math.round(arc*3);break
  case 'freeze':c.rate=x<.5?0:Math.min(1,(x-.5)*2);break
  case null:break
 }
 return c
}
/** The transition actually run for a setting: Reduced Flash swaps the high-luminance-change transitions for a camera slam. */
export const infiniFormEffectiveTransition=(type:InfiniFormTransition,reducedFlash:boolean):InfiniFormTransition=>reducedFlash&&INFINIFORM_FLASHING_TRANSITIONS.includes(type)?'slam':type

/**
 * INFINIFORM's musical controller (owns no analysis; events come from the shared performance context with canonical identities).
 * Pattern is the chamber geometry. A kick pushes the camera, a drop hits it hard, snares add a light flash, a build pulls the camera deeper.
 * A geometry change runs a transition state machine (idle, active, completed; reset cancels). Quiet music never stops free-running motion.
 */
export class InfiniFormPerformance {
 private previous:SharedPerformanceContext|null=null;private settings:CanvasInfiniFormSettings|null=null;private time:number|null=null;private clock:number|null=null
 private seen=new Set<string>();private wasPaused=false;private wasActive=false
 private selected:InfiniFormGeometry='corridor';private target:InfiniFormGeometry|null=null;private shown:InfiniFormGeometry='corridor'
 private transition:{type:InfiniFormTransition;p:number;duration:number;switched:boolean}|null=null
 private pending:{type:InfiniFormTransition;duration:number;since:number}|null=null
 private motion=0;private bass=0;private impact=0;private flash=0;private build=0
 reset(){this.previous=null;this.settings=null;this.time=this.clock=null;this.seen.clear();this.wasPaused=this.wasActive=false;this.selected=this.shown='corridor';this.target=null;this.transition=null;this.pending=null;this.motion=this.bass=this.impact=this.flash=this.build=0}
 update(s:CanvasInfiniFormSettings,c:SharedPerformanceContext|null,time:number,delta:number,paused:boolean,audioActive:boolean){
  const fresh=c!==this.previous,transport=fresh&&c?resolveSharedPerformanceTransportTransition(this.previous,c):null
  const elapsed=this.time===null?0:time-this.time
  const reset=this.time===null||elapsed<-.00001||elapsed>.5||Boolean(fresh&&c&&(c.boundaries.timingDiscontinuity||c.seekDetected||c.loopWrapDetected||c.trackReplacementDetected||transport?.timingDiscontinuity))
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
  if(s.patternChange&&eventsActive&&id&&!already)this.selected=INFINIFORM_GEOMETRIES[(INFINIFORM_GEOMETRIES.indexOf(this.selected)+1)%INFINIFORM_GEOMETRIES.length]!
  else if(!s.patternChange&&s.autoPerformance&&enabled>0&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(!paused||edited))this.selected=infiniFormSectionGeometry(c.sectionType??c.macroSectionType)
  else if(!s.patternChange&&(!s.autoPerformance||enabled===0))this.selected=s.pattern
  // Geometry change: immediate when there is no transition, when paused, or on reset; otherwise a transition swaps it at its midpoint.
  // Automatic changes (Pattern Change, Auto Performance) wait for the next beat when the beat grid is reliable; manual edits start at once.
  const effectiveType=infiniFormEffectiveTransition(s.transition,s.reducedFlash)
  if(this.target===null){this.target=this.shown=this.selected;this.transition=null;this.pending=null}
  else if(this.selected!==this.target){
   this.target=this.selected
   if(s.transitionDuration===0||paused){this.shown=this.target;this.transition=null;this.pending=null}
   else if(!this.transition||this.transition.switched){
    const quantized=s.quantize&&grid&&!edited&&!authorityChanged
    if(quantized)this.pending={type:effectiveType,duration:Math.max(.2,s.transitionDuration),since:time}
    else{this.transition={type:effectiveType,p:0,duration:Math.max(.2,s.transitionDuration),switched:false};this.pending=null}
   }
  }
  if(this.pending&&!this.transition&&(events.beat||time-this.pending.since>2||!grid)){
   this.transition={type:this.pending.type,p:0,duration:this.pending.duration,switched:false};this.pending=null
  }
  if(this.pending&&this.shown===this.target){this.pending=null}
  const clock=resolveMutagenMotionPosition(c,s.bpmSync&&grid,time)
  if(reset||this.clock===null)this.motion=0
  else if(!paused&&!resume&&!activeChanged)this.motion+=Math.max(0,Math.min(.25,clock-this.clock))*s.speed*infiniFormTransitionChannels(this.transition?.type??null,this.transition?.p??0).rate
  if(!paused){
   this.impact*=Math.exp(-dt*6);this.flash*=Math.exp(-dt*9)
   const sections=Boolean(c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15)
   this.build+=((sections&&c?enabled*clamp(c.buildProgress):0)-this.build)*(1-Math.exp(-dt/.5))
   this.bass+=((audioActive&&c?enabled*clamp(c.bass):0)-this.bass)*(1-Math.exp(-dt/.08))
   if(events.kick)this.impact=Math.max(this.impact,enabled*INFINIFORM_IMPACT*clamp(c?.kickStrength??1)*.35)
   if(events.snare)this.flash=Math.max(this.flash,enabled*.5)
   if(events.drop){this.impact=enabled*INFINIFORM_IMPACT;this.flash=enabled*INFINIFORM_IMPACT}
  }
  if(enabled===0){this.impact=this.flash=this.build=this.bass=0}
  if(!paused&&this.transition){
    this.transition.p=Math.min(1,this.transition.p+dt/this.transition.duration)
    if(this.transition.p>=.5&&!this.transition.switched){this.transition.switched=true;this.shown=this.target??this.shown;if(this.transition.type==='freeze')this.impact=Math.max(this.impact,.8*INFINIFORM_IMPACT)}
    if(this.transition.p>=1)this.transition=null
  }
  const channels=infiniFormTransitionChannels(this.transition?.type??null,this.transition?.p??0)
  const phase=this.motion*INFINIFORM_PHASE_RATE
  const pose=resolveInfiniFormPose({camera:s.camera,geometry:this.shown,phase,beat:this.bass,impact:this.impact,slam:channels.slam,cut:channels.roll,build:this.build,...infiniFormCameraBaseline(s),roll:s.roll,depth:s.chamberDepth})
  this.previous=c;this.settings=s;this.time=time;this.clock=clock;this.wasPaused=paused;this.wasActive=audioActive
  return{geometry:this.shown,pattern:this.selected,motion:this.motion,phase,pose,bass:this.bass,impact:this.impact,flashLevel:clamp(Math.max(this.flash,this.impact,this.bass*.4))*(s.reducedFlash?.25:1),
   invert:s.negative?1-channels.invert:channels.invert,channels,transitioning:Boolean(this.transition),transitionState:this.transition?'active' as const:this.pending?'scheduled' as const:'idle' as const,
   /** Share of the fitted original drawn over the chamber: Transformation 0 or Source Mix 1 leaves only the original. */
   original:1-s.amount*(1-s.sourceMix),reset,paused}
 }
}
export type InfiniFormFrame=ReturnType<InfiniFormPerformance['update']>
