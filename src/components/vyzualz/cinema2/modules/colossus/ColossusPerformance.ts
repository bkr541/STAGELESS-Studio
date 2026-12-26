import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { DEFAULT_MODEL_BINDING } from '../../model/Cinema2ModelBinding'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { COLOSSUS_PALETTE, COLOSSUS_PATTERNS, colossusPatternWeights, type ColossusPattern } from './ColossusGeometry'

export class ColossusPerformance {
  private readonly clock=new Cinema2BeatClock()
  private readonly resolver=new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller:Cinema2MainframePatternController<ColossusPattern>
  private readonly auto=new Cinema2PatternAutoPerformance<ColossusPattern>({buildPattern:'ripple',dropPattern:'finale',dropBeats:8,mood:{options:{calm:['lights','wave'],driving:['wave','stunt'],tense:['ripple','bounce'],peak:['finale','bounce']}}})
  private identity='';private lastTime:number|null=null;private lastBeat:number|null=null;private lastPattern:ColossusPattern|null=null;private wasPlaying=false
  private lastTimestamp:number|null=null;private lastRevision:number|null=null;private lastAuto=false;private suppressEvent:string|null=null;private lastSavedChange=false;private lastSavedTrigger:Cinema2AfterhoursTriggerId='bar4'
  previousPattern:ColossusPattern='lights';patternBlend=1;private fromWeights:readonly number[]|undefined
  private params:Cinema2ModuleParameterReadFacet|null=null
  phase=0;pattern:ColossusPattern='lights';basePattern:ColossusPattern='lights'
  /** Seconds of running picture: drives sway, boards and confetti, and holds while the transport is paused. */
  time=0;private burstAt:number|null=null;private lastDrop=0
  /** Seconds since the confetti cannons last fired; negative before they ever have. */
  get confettiAge(){return this.burstAt===null?-1:this.time-this.burstAt}
  constructor(sample:(i:number)=>number){this.controller=new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample,COLOSSUS_PATTERNS.map(p=>p.value)),'lights')}
  n(key:string,fallback:number,min=0,max=1){const v=this.params?.get(key);return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback}
  text(key:string,fallback:string){const v=this.params?.get(key);return typeof v==='string'?v:fallback}
  on(key:string){return this.params?.get(key)!==false}
  color(key:keyof typeof COLOSSUS_PALETTE):readonly number[]{const v=this.params?.get(key);return Array.isArray(v)&&v.length===4&&v.every(c=>typeof c==='number'&&Number.isFinite(c))?v:COLOSSUS_PALETTE[key]}
  get model(){return this.params?.get('userModel')??DEFAULT_MODEL_BINDING}
  get safety(){const value=this.text('motion-safety','reduced');return value==='lockoff'?0:value==='reduced'?.45:1}
  get inputs(){return {pattern:this.pattern,previousPattern:this.previousPattern,blend:this.patternBlend,fromWeights:this.fromWeights,lights:this.n('crowd-lights',.55),motion:this.n('crowd-motion',.55),sweep:this.n('beam-sweep',.5),high:(this.n('high',0)+this.n('air',0))*.5,release:this.n('drop-release',.65)*this.n('drop',0)*(.7+.3*this.n('impact',0)),kick:this.n('kick',0)*this.n('intensity',.75),snare:this.n('snare',0)*this.n('intensity',.75),bass:(this.n('sub',0)+this.n('bass',0))*.5,mid:this.n('mid',0),build:this.n('build',0),vocal:this.n('vocal',0),safety:this.safety}}
  update({frame,parameters}:Cinema2ModuleUpdateContext){
    this.params=parameters
    const time=frame.transport?.timeSec??frame.audio?.upstream.timeSec??frame.elapsedTimeSec
    const identity=JSON.stringify([frame.contextGeneration,frame.transport?.trackId,frame.audio?.upstream.sourceId,frame.audio?.upstream.publisherId,frame.audio?.discontinuity.generation,frame.audio?.upstream.analysisRevision,frame.audio?.upstream.timelineRevision])
    const active=frame.transport?.playing===true&&frame.transport.animationActive&&!frame.transport.paused
    const idle=!frame.transport?.sourcePresent&&!frame.transport?.paused
    const delta=Math.min(.1,Math.max(0,idle&&this.lastTimestamp!==null?(frame.timestampMs-this.lastTimestamp)/1000:frame.deltaTimeSec))
    this.lastTimestamp=frame.timestampMs
    const reset=identity!==this.identity||(this.lastTime!=null&&(time<this.lastTime-.035||time-this.lastTime>Math.max(1,frame.deltaTimeSec*6)))
    if(reset){this.clock.reset();this.resolver.reset();this.controller.reset();this.auto.reset();this.lastBeat=null;this.phase=0;this.burstAt=null;this.lastDrop=0;this.suppressEvent=null;this.patternBlend=1;this.fromWeights=undefined}
    const timingFrame={...frame,deltaTimeSec:active||idle?delta:0,...(frame.transport?{transport:{...frame.transport,animationActive:active||idle}}:{})}
    const beat=this.clock.update(timingFrame,parameters.get('bpm-sync')!==false&&frame.transport?.bpmSync!==false,90).beats
    const authored=COLOSSUS_PATTERNS.find(p=>p.value===parameters.get('pattern'))?.value??'lights'
    const revision=parameters.getEditRevision?.('pattern')??0
    const changed=this.lastPattern!==null&&(authored!==this.lastPattern||revision!==this.lastRevision)
    const trigger=CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t=>t===parameters.get('trigger'))??'bar4'
    const savedChange=parameters.get('pattern-change')===true
    const automatic=parameters.get('auto-performance')===true&&this.n('reactivity',.75)>0&&frame.transport?.sourcePresent===true&&frame.mood!=null&&(active||frame.transport.paused)
    const controls=this.resolver.update({saved:{patternChange:savedChange,trigger},mood:frame.mood,autoPerformance:automatic})
    const silence=(frame.mood?.silence??0)>.5
    const resume=active&&!this.wasPlaying
    const rawEvent=active&&(!silence||controls.trigger==='drop')?resolveCinema2AfterhoursTriggerEventIdentity(frame,controls.trigger,reset||resume?null:this.lastTime):null
    if(resume)this.suppressEvent=rawEvent
    if(rawEvent!==null&&rawEvent!==this.suppressEvent)this.suppressEvent=null
    const event=rawEvent===this.suppressEvent?null:rawEvent
    const drop=active&&!resume?resolveCinema2AfterhoursTriggerEventIdentity(frame,'drop',reset?null:this.lastTime):null
    const manual=changed||savedChange!==this.lastSavedChange||trigger!==this.lastSavedTrigger||automatic!==this.lastAuto
    // Keep the current effective pose through silence or pause, unless a user changes authority or a fresh drop arrives.
    const hold=(silence||frame.transport?.paused===true)&&!manual&&!reset&&!drop
    if(!hold){
      this.basePattern=this.controller.update({authoredPattern:authored,patternChange:controls.patternChange,trigger:controls.trigger,absoluteBeat:beat,reset,reselect:changed,triggerEventId:event}).activePattern
      const override=this.auto.update({enabled:automatic,absoluteBeat:beat,buildCharge:silence?0:this.n('build',0),dropEventId:drop,patternEdited:changed,reset,mood:frame.mood,deltaTimeSec:delta,basePattern:this.basePattern,patternChange:controls.patternChange,seed:identity})
      const next=override.pattern??this.basePattern
      if(next!==this.pattern){
        this.fromWeights=colossusPatternWeights(this.pattern,this.previousPattern,this.patternBlend,this.fromWeights)
        this.previousPattern=this.pattern;this.pattern=next
        // Selection/authority changes now; the house catches up over 400 ms.
        // While paused, an explicit user edit still previews the selected program immediately.
        this.patternBlend=reset||(!active&&!idle)||this.safety===0?1:0
      }
    }
    if(this.lastBeat!==null&&this.safety>0&&(active||idle)){
      const beatDelta=Math.max(0,Math.min(1,beat-this.lastBeat));this.phase+=beatDelta*this.n('motion-rate',1,.25,2)*(active?1:.67)
      this.patternBlend=Math.min(1,this.patternBlend+delta*2.5);if(this.patternBlend===1)this.fromWeights=undefined
    }
    if(this.safety>0&&(active||idle))this.time+=delta
    const hit=this.n('drop',0);if(hit>.35&&this.lastDrop<=.35&&this.safety>0)this.burstAt=this.time;this.lastDrop=hit
    this.lastRevision=revision;this.lastAuto=automatic;this.lastSavedChange=savedChange;this.lastSavedTrigger=trigger
    this.identity=identity;this.lastTime=time;this.lastBeat=beat;this.lastPattern=authored;this.wasPlaying=active
  }
  inspect(){return {...this.resolver.inspect(),activePattern:this.pattern,basePattern:this.basePattern,patternBlend:this.patternBlend,phase:this.phase,confettiAge:this.confettiAge}}
}
