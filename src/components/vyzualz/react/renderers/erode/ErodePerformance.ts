import type {SharedPerformanceContext} from '../../../../../features/performanceCore'
import {resolveSharedPerformanceTransportTransition} from '../../../../../features/performanceCore/transport'
import {resolveMutagenMusicalEvents,resolveMutagenMotionPosition,resolveMutagenTriggerEventIdentity} from '../mutagen/MutagenPerformanceController'
import {ERODE_MAX_PIECES} from './ErodePieces'
import {ERODE_PATTERNS,type CanvasErodeSettings,type ErodePattern} from './ErodeSettings'

const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo))
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
/** Stable hash in [0, 1) for a piece, a step and the seed. */
export function erodeHash(seed:number,piece:number,step:number){let h=(seed^Math.imul(piece+1,374761393)^Math.imul(step+7,668265263))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return((h^(h>>>16))>>>0)/4294967296}

/** One piece's look for one program at a moment: visibility, erosion threshold, smear, ghost, offset (source units), scale, rotation. */
export interface ErodePieceState {visible:number;erosion:number;smear:number;ghost:number;dx:number;dy:number;scale:number;rotation:number}
const CLEAN:ErodePieceState={visible:1,erosion:0,smear:0,ghost:0,dx:0,dy:0,scale:1,rotation:0}

/** Pure per-program choreography: piece `i` at shared beat position `beats`, `sinceType` beats after the last re-type. */
export function erodeProgram(pattern:ErodePattern,i:number,beats:number,sinceType:number,s:Pick<CanvasErodeSettings,'erosion'|'jitter'|'dropDistance'|'smearLength'|'seed'>):ErodePieceState{
 const h=(k:number,step=0)=>erodeHash(s.seed,i,step*31+k)
 switch(pattern){
  case 'typeset':{const appear=i*.35,v=smooth(appear,appear+.18,sinceType);return{...CLEAN,visible:v,erosion:.35*(1-v),dy:-.01*(1-v)*s.jitter}}
  case 'erode':{const wave=.5+.5*Math.sin(beats*.5+h(1)*6.283);return{...CLEAN,erosion:s.erosion*wave,smear:.08*wave,dy:(h(2)-.5)*.004*s.jitter}}
  case 'stutter':{const tick=Math.floor(beats*2+h(3)*3),levels=[1,1,.7,.4,0],level=levels[Math.floor(h(4,tick)*levels.length)]!;return{...CLEAN,visible:level,smear:.25*h(5,tick),dy:(h(6,tick)-.5)*.03*s.jitter,erosion:.15*s.erosion}}
  case 'smear':{const tick=Math.floor(beats+h(7)*2);return{...CLEAN,visible:.85+.15*h(8,tick),smear:s.smearLength*(.35+.65*h(9,tick)),ghost:.55*h(10,tick),dy:(h(11,tick)-.5)*.012*s.jitter}}
  case 'scatter':{const out=Math.sin(((beats/8)%1)*Math.PI)**2*(.4+.6*h(12));return{...CLEAN,dy:-s.dropDistance*.22*out*(.4+.6*h(13)),dx:(h(14)-.5)*.06*out,scale:1-.35*out*h(15),rotation:(h(16)-.5)*.6*out,erosion:.15*out*s.erosion}}
  case 'signal':return{...CLEAN}
 }
}

/**
 * ERODE's musical controller (owns no analysis): events come from the shared performance context with canonical identities, time from the
 * shared motion clock. Kick: a burst of erosion and dropouts on a few pieces. Snare: an RGB-split spike. Transient: a film flicker. Bar:
 * re-type from the first piece. Build: erosion deepens. Drop: every piece scatters, then reassembles. A readability floor keeps a seeded
 * share of pieces legible. Pause holds; seeks and source changes reset.
 */
export class ErodePerformance {
 private previous:SharedPerformanceContext|null=null;private settings:CanvasErodeSettings|null=null;private time:number|null=null;private clock:number|null=null
 private seen=new Set<string>();private wasPaused=false;private wasActive=false;private selected:ErodePattern='erode';private motion=0;private typeOrigin=0
 private bursts=new Float32Array(ERODE_MAX_PIECES);private kicks=0;private split=0;private flash=0;private scatter=0;private build=0;private energy=0
 private weights=new Float32Array(ERODE_PATTERNS.length).fill(0)
 constructor(){this.weights[1]=1}
 reset(){this.previous=null;this.settings=null;this.time=this.clock=null;this.seen.clear();this.wasPaused=this.wasActive=false;this.selected='erode';this.motion=this.typeOrigin=0;this.bursts.fill(0);this.kicks=0;this.split=this.flash=this.scatter=this.build=this.energy=0;this.weights.fill(0);this.weights[1]=1}
 update(s:CanvasErodeSettings,c:SharedPerformanceContext|null,time:number,delta:number,paused:boolean,audioActive:boolean){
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
  if(s.patternChange&&eventsActive&&id&&!already)this.selected=ERODE_PATTERNS[(ERODE_PATTERNS.indexOf(this.selected)+1)%ERODE_PATTERNS.length]!
  else if(!s.patternChange&&s.autoPerformance&&enabled>0&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(!paused||edited)){
   const section=c.sectionType??c.macroSectionType
   this.selected=section==='drop'?'scatter':section==='build'?'erode':section==='preDrop'?'stutter':section==='verse'?'smear':section==='intro'||section==='outro'?'typeset':'signal'
  }else if(!s.patternChange&&(!s.autoPerformance||enabled===0))this.selected=s.pattern
  const clock=resolveMutagenMotionPosition(c,s.bpmSync&&grid,time)
  if(reset||this.clock===null)this.motion=0
  else if(!paused&&!resume&&!activeChanged)this.motion+=Math.max(0,Math.min(.25,clock-this.clock))*s.speed
  if(edited&&s.pattern==='typeset')this.typeOrigin=this.motion
  if(!paused){
   const decay=Math.exp(-dt*(1.5+8*s.recovery))
   for(let i=0;i<this.bursts.length;i++)this.bursts[i]=this.bursts[i]!*decay
   this.split*=Math.exp(-dt*7);this.flash*=Math.exp(-dt*10);this.scatter*=Math.exp(-dt*(.6+1.6*s.recovery))
   const sections=Boolean(c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15)
   this.build+=((sections&&c?enabled*clamp(c.buildProgress):0)-this.build)*(1-Math.exp(-dt/.5))
   const bands=Boolean(c?.capabilities.liveBands&&c.confidence.overall>.05),target=enabled*clamp(bands&&c?c.bass*.6+c.high*.3:0)
   this.energy+=(target-this.energy)*(1-Math.exp(-dt/(target>this.energy?.08:.4)))
   if(events.kick){this.kicks++;const share=.12+.25*s.impactStrength;for(let i=0;i<ERODE_MAX_PIECES;i++)if(erodeHash(s.seed,i,9000+this.kicks)<share)this.bursts[i]=Math.max(this.bursts[i]!,enabled*s.impactStrength*clamp(c?.kickStrength??1))}
   if(events.snare)this.split=Math.max(this.split,enabled*s.impactStrength)
   if(events.transient)this.flash=Math.max(this.flash,enabled*.6)
   if(events.bar&&this.selected==='typeset')this.typeOrigin=this.motion
   if(events.drop)this.scatter=enabled*s.impactStrength
  }
  if(enabled===0){this.bursts.fill(0);this.split=this.flash=this.scatter=this.build=this.energy=0}
  const index=ERODE_PATTERNS.indexOf(this.selected),blend=s.transitionDuration===0||reset||(paused&&edited)?1:paused?0:1-Math.exp(-dt/Math.max(.001,s.transitionDuration/3))
  for(let i=0;i<ERODE_PATTERNS.length;i++)this.weights[i]=this.weights[i]!+(Number(i===index)-this.weights[i]!)*blend
  const pieceA=new Float32Array(ERODE_MAX_PIECES*4),pieceB=new Float32Array(ERODE_MAX_PIECES*4)
  const sinceType=this.motion-this.typeOrigin
  for(let i=0;i<ERODE_MAX_PIECES;i++){
   const mix:ErodePieceState={visible:0,erosion:0,smear:0,ghost:0,dx:0,dy:0,scale:0,rotation:0}
   ERODE_PATTERNS.forEach((pattern,k)=>{const w=this.weights[k]!;if(w<1e-4)return;const p=erodeProgram(pattern,i,this.motion,sinceType,s);for(const key of Object.keys(mix) as (keyof ErodePieceState)[])mix[key]+=p[key]*w})
   const burst=this.bursts[i]!,scatter=this.scatter*(.4+.6*erodeHash(s.seed,i,77))
   let visible=mix.visible*(1-.85*burst),erosion=clamp(mix.erosion+burst*.6+this.build*.35*s.erosion)
   // The readability floor: a seeded share of pieces always stays legible.
   if(erodeHash(s.seed,i,555)<s.readability){visible=Math.max(visible,.75);erosion=Math.min(erosion,.35)}
   pieceA.set([clamp(visible),erosion,clamp(mix.smear+burst*.3),clamp(mix.ghost)],i*4)
   pieceB.set([mix.dx+(erodeHash(s.seed,i,78)-.5)*.08*scatter,mix.dy-burst*.015-s.dropDistance*.2*scatter,mix.scale*(1-.3*scatter),mix.rotation+(erodeHash(s.seed,i,79)-.5)*.7*scatter],i*4)
  }
  this.previous=c;this.settings=s;this.time=time;this.clock=clock;this.wasPaused=paused;this.wasActive=audioActive
  return{motion:this.motion,amount:s.amount*(1-s.sourceMix),pieceA,pieceB,split:s.rgbSplit*(1+2*this.split)+.15*this.weights[5]!*(.5+.5*Math.sin(this.motion*Math.PI)),flash:this.flash,energy:this.energy,pattern:this.selected,reset,paused,weights:new Float32Array(this.weights)}
 }
}
export type ErodeFrame=ReturnType<ErodePerformance['update']>
