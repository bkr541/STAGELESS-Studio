import type {SharedPerformanceContext} from '../../../../../features/performanceCore'
import {resolveSharedPerformanceTransportTransition} from '../../../../../features/performanceCore/transport'
import {resolveMutagenMusicalEvents,resolveMutagenMotionPosition,resolveMutagenTriggerEventIdentity} from '../mutagen/MutagenPerformanceController'
import {STRATA_PATTERNS,type CanvasStrataSettings,type StrataPalette,type StrataPattern} from './StrataSettings'

const clamp=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0))
/** Palettes a Swap cut moves through, starting from the selected one (the reference's maroon / crimson / aubergine / amber cuts). */
export function strataSwapCycle(palette:StrataPalette):StrataPalette[]{
 const set:StrataPalette[]=['ember','aubergine','amber','infrared']
 return palette==='custom'?['custom']:[palette,...set.filter(p=>p!==palette)]
}

/**
 * STRATA's musical controller. Owns no analysis: events come from the shared performance context (deduplicated by canonical identity), time
 * from the shared motion clock. Kick pumps the exposure and sends a depth wave front-to-back, snare flashes a brief near/far inversion, the
 * trigger (or each bar in Swap) cuts the palette, build drives the focal plane, and a drop surges. Pause holds, seeks and source changes reset.
 */
export class StrataPerformance {
 private previous:SharedPerformanceContext|null=null;private settings:CanvasStrataSettings|null=null;private time:number|null=null;private clock:number|null=null
 private seen=new Set<string>();private wasPaused=false;private wasActive=false;private selected:StrataPattern='glow';private motion=0;private age=0
 private pump=0;private inversion=0;private energy=0;private build=0;private waves:{born:number;strength:number}[]=[]
 private weights=new Float32Array([1,0,0,0,0,0]);private paletteStep=0;private paletteBlend=1;private lastPaletteStep=0
 reset(){this.previous=null;this.settings=null;this.time=this.clock=null;this.seen.clear();this.wasPaused=this.wasActive=false;this.selected='glow';this.motion=this.age=this.pump=this.inversion=this.energy=this.build=0;this.waves=[];this.weights.set([1,0,0,0,0,0]);this.paletteStep=this.lastPaletteStep=0;this.paletteBlend=1}
 update(s:CanvasStrataSettings,c:SharedPerformanceContext|null,time:number,delta:number,paused:boolean,audioActive:boolean){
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
  const triggered=Boolean(eventsActive&&id&&!already)
  if(s.patternChange&&triggered)this.selected=STRATA_PATTERNS[(STRATA_PATTERNS.indexOf(this.selected)+1)%STRATA_PATTERNS.length]!
  else if(!s.patternChange&&s.autoPerformance&&enabled>0&&c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15&&(!paused||edited)){
   const section=c.sectionType??c.macroSectionType
   this.selected=section==='drop'?'surge':section==='build'?'focus':section==='preDrop'?'strata':section==='bridge'?'swap':section==='verse'?'sonar':'glow'
  }else if(!s.patternChange&&(!s.autoPerformance||enabled===0))this.selected=s.pattern
  const clock=resolveMutagenMotionPosition(c,s.bpmSync&&grid,time)
  if(reset||this.clock===null)this.motion=0
  else if(!paused&&!resume&&!activeChanged)this.motion+=Math.max(0,Math.min(.25,clock-this.clock))*s.speed
  const swapping=this.selected==='swap'||this.selected==='surge'
  if(!paused){
   this.age+=dt*(grid&&c?Math.max(20,Math.min(400,c.bpm??120))/60:1)
   this.pump*=Math.exp(-dt*(2+10*s.recovery));this.inversion*=Math.exp(-dt*9)
   const bands=Boolean(c?.capabilities.liveBands&&c.confidence.overall>.05)
   const target=enabled*clamp(bands&&c?c.bass*.7+c.high*.2:0)
   this.energy+=(target-this.energy)*(1-Math.exp(-dt/(target>this.energy?.08:.4)))
   const sections=Boolean(c?.capabilities.sections&&Math.max(c.sectionConfidence,c.confidence.section)>.15)
   this.build+=((sections&&c?enabled*clamp(c.buildProgress):0)-this.build)*(1-Math.exp(-dt/.5))
   if(events.kick||events.drop){
    const strength=enabled*s.impactStrength*(events.drop?1:clamp(c?.kickStrength??0))
    this.pump=Math.max(this.pump,strength);this.waves.push({born:this.age,strength});if(this.waves.length>6)this.waves.shift()
   }
   if(events.snare)this.inversion=Math.max(this.inversion,enabled*s.impactStrength)
   // Palette cuts: the trigger in any program with Palette Cycling on, every bar while Swap or Surge leads.
   if(enabled>0&&s.paletteCycling&&((triggered&&!s.patternChange)||(swapping&&events.bar)||events.drop))this.paletteStep++
   this.waves=this.waves.filter(w=>this.age-w.born<=3)
  }
  if(enabled===0){this.pump=this.inversion=this.energy=this.build=0;this.waves=[]}
  const index=STRATA_PATTERNS.indexOf(this.selected),blend=s.transitionDuration===0||reset||(paused&&edited)?1:paused?0:1-Math.exp(-dt/Math.max(.001,s.transitionDuration/3))
  for(let i=0;i<STRATA_PATTERNS.length;i++)this.weights[i]=this.weights[i]!+(Number(i===index)-this.weights[i]!)*blend
  // Cuts are near-instant (about 60 ms) like the reference; a manual palette edit applies at once.
  if(this.paletteStep!==this.lastPaletteStep){this.paletteBlend=0;this.lastPaletteStep=this.paletteStep}
  this.paletteBlend=paused?this.paletteBlend:Math.min(1,this.paletteBlend+dt/.06)
  if(old&&old.palette!==s.palette){this.paletteStep=this.lastPaletteStep=0;this.paletteBlend=1}
  const waves=new Float32Array(6*2);waves.fill(-1)
  this.waves.forEach((w,i)=>waves.set([(this.age-w.born)/3,w.strength],i*2))
  const cycle=strataSwapCycle(s.palette)
  this.previous=c;this.settings=s;this.time=time;this.clock=clock;this.wasPaused=paused;this.wasActive=audioActive
  return{motion:this.motion,amount:s.amount*(1-s.sourceMix),pump:this.pump,inversion:this.inversion,energy:this.energy,build:this.build,
   weights:new Float32Array(this.weights),waves,pattern:this.selected,reset,paused,
   palette:cycle[this.paletteStep%cycle.length]!,previousPalette:cycle[(this.paletteStep+cycle.length-1)%cycle.length]!,paletteBlend:this.paletteBlend}
 }
}
export type StrataFrame=ReturnType<StrataPerformance['update']>
