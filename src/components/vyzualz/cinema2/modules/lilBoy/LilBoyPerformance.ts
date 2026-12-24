import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { LIL_BOY_PATTERNS, lilBoyPatternWeights, lilBoyProgram, type LilBoyPattern } from './LilBoyPatterns'
import { LIL_BOY_TAUNTS, lilBoyTauntBlend, lilBoyTauntTime, type LilBoyTaunt } from './LilBoyTaunt'
import { LIL_BOY_PALETTE, lilBoyPose, type LilBoyColor, type LilBoyPose } from './LilBoyDomain'

export class LilBoyPerformance {
  private readonly clock=new Cinema2BeatClock()
  private readonly resolver=new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller:Cinema2MainframePatternController<LilBoyPattern>
  private readonly auto=new Cinema2PatternAutoPerformance<LilBoyPattern>({buildPattern:'overload',dropPattern:'redline',dropBeats:8,mood:{options:{calm:['patrol','lock-on','siege'],driving:['crossfire','rotor-barrage','lift-off'],tense:['overload','siege','lock-on'],peak:['redline','crossfire','rotor-barrage']}}})
  private identity='';private lastTime:number|null=null;private lastBeat:number|null=null;private lastPattern:LilBoyPattern|null=null;private wasPlaying=false
  private lastRevision:number|null=null;private lastAuto=false;private suppressEvent:string|null=null;private lastSavedChange=false;private lastSavedTrigger:Cinema2AfterhoursTriggerId='bar4'
  previousPattern:LilBoyPattern='patrol';patternBlend=1;private fromWeights:readonly number[]|undefined
  private params:Cinema2ModuleParameterReadFacet|null=null
  phase=0;routePhase=0;pattern:LilBoyPattern='patrol';basePattern:LilBoyPattern='patrol'
  constructor(sample:(i:number)=>number=(i)=>i/LIL_BOY_PATTERNS.length){this.controller=new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample,LIL_BOY_PATTERNS.map(p=>p.value)),'patrol')}
  n(key:string,fallback:number,min=0,max=1){const v=this.params?.get(key);return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback}
  text(key:string,fallback:string){const v=this.params?.get(key);return typeof v==='string'?v:fallback}
  on(key:string){return this.params?.get(key)!==false}
  color(key:LilBoyColor):readonly number[]{const v=this.params?.get(key);return Array.isArray(v)&&v.length===4&&v.every(c=>typeof c==='number'&&Number.isFinite(c))?v:LIL_BOY_PALETTE[key]}
  get safety(){const value=this.text('motion-safety','full');return value==='lockoff'?0:value==='reduced'?.65:1}
  get weights(){return lilBoyPatternWeights(this.pattern,this.previousPattern,this.patternBlend,this.fromWeights)}
  get program(){return lilBoyProgram(this.weights)}
  /** Phase at which each pattern last took over; its taunts are timed from there. */
  private readonly since=new Map<LilBoyPattern,number>()
  /** The close-up LIL BOY is performing right now. Lock Off has none. */
  get taunt():LilBoyTaunt{return lilBoyTauntBlend(this.safety===0?[]:this.weights,this.phase,pattern=>this.since.get(pattern)??0)}
  /** True while it is at or heading for the lens, when every ray holds fire. */
  get taunting(){const t=this.taunt;return t.approach>.02||t.duck>.02}
  get musicActive(){return this.wasPlaying}
  musicPresent=false
  time=0
  performing=false
  get running(){return this.wasPlaying}
  /** Musical channels are resolved by choreography. At pause the last pose remains held. */
  get response(){return this.audioResponse}
  private audioResponse:Record<string,number>={}
  epoch=0
  update({frame,parameters}:Cinema2ModuleUpdateContext){
    this.params=parameters;this.musicPresent=frame.transport?.sourcePresent===true
    const time=frame.transport?.timeSec??frame.audio?.upstream.timeSec??frame.elapsedTimeSec
    const identity=JSON.stringify([frame.contextGeneration,frame.transport?.trackId,frame.audio?.upstream.sourceId,frame.audio?.upstream.publisherId,frame.audio?.discontinuity.generation,frame.audio?.upstream.analysisRevision,frame.audio?.upstream.timelineRevision])
    const levelEvidence=[frame.audio?.features.overallEnergy,frame.audio?.features.rms].some(s=>s?.available&&typeof s.value==='number'&&Number.isFinite(s.value)&&s.value>0)
    const active=frame.transport?.sourcePresent===true&&frame.transport.playing&&frame.transport.animationActive&&!frame.transport.paused&&levelEvidence&&(frame.mood?.silence??0)<.5
    this.performing=active
    const delta=Math.min(.1,Math.max(0,frame.deltaTimeSec))
    const reset=identity!==this.identity||(this.lastTime!=null&&(time<this.lastTime-.035||time-this.lastTime>Math.max(1,frame.deltaTimeSec*6)))
    if(reset){this.epoch++;this.clock.reset();this.resolver.reset();this.controller.reset();this.auto.reset();this.lastBeat=null;this.phase=0;this.time=0;this.routePhase=0;this.suppressEvent=null;this.patternBlend=1;this.fromWeights=undefined;this.since.clear()}
    const timingFrame={...frame,deltaTimeSec:active?delta:0,...(frame.transport?{transport:{...frame.transport,animationActive:active}}:{})}
    const beat=this.clock.update(timingFrame,parameters.get('bpm-sync')!==false&&frame.transport?.bpmSync!==false,100).beats
    const authored=LIL_BOY_PATTERNS.find(p=>p.value===parameters.get('pattern'))?.value??'patrol'
    const revision=parameters.getEditRevision?.('pattern')??0
    const changed=this.lastPattern!==null&&(authored!==this.lastPattern||revision!==this.lastRevision)
    const trigger=CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t=>t===parameters.get('trigger'))??'bar4'
    const savedChange=parameters.get('pattern-change')===true
    const automatic=parameters.get('auto-performance')===true&&this.n('reactivity',.75)>0&&frame.transport?.sourcePresent===true&&frame.mood!=null&&(active||frame.transport.paused)
    const controls=this.resolver.update({saved:{patternChange:savedChange,trigger},mood:frame.mood,autoPerformance:automatic})
    const silence=!active&&!frame.transport?.paused
    if(active||reset||!frame.transport?.paused||this.n('reactivity',.75)===0){for(const key of ['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop','bar','section'])this.audioResponse[key]=active&&this.n('reactivity',.75)>0?this.n(key,0):0}
    if(!frame.transport?.paused||reset)this.audioResponse.silence=this.n('reactivity',.75)>0?(frame.mood?.silence??0):0
    const resume=active&&!this.wasPlaying
    const rawEvent=active&&(!silence||controls.trigger==='drop')?resolveCinema2AfterhoursTriggerEventIdentity(frame,controls.trigger,reset||resume?null:this.lastTime):null
    if(resume)this.suppressEvent=rawEvent
    if(rawEvent!==null&&rawEvent!==this.suppressEvent)this.suppressEvent=null
    const event=rawEvent===this.suppressEvent?null:rawEvent
    const drop=active&&!resume?resolveCinema2AfterhoursTriggerEventIdentity(frame,'drop',reset?null:this.lastTime):null
    const manual=changed||savedChange!==this.lastSavedChange||trigger!==this.lastSavedTrigger||automatic!==this.lastAuto
    // Keep the current effective pose through silence or pause, unless a user changes authority or a fresh drop arrives.
    const hold=this.safety===0&&!changed&&!reset?true:(silence||frame.transport?.paused===true)&&!manual&&!reset&&!drop
    if(!hold){
      this.basePattern=this.controller.update({authoredPattern:authored,patternChange:controls.patternChange,trigger:controls.trigger,absoluteBeat:beat,reset,reselect:changed,triggerEventId:event}).activePattern
      const override=this.auto.update({enabled:automatic,absoluteBeat:beat,buildCharge:silence?0:this.n('build',0),dropEventId:drop,patternEdited:changed,reset,mood:frame.mood,deltaTimeSec:delta,basePattern:this.basePattern,patternChange:controls.patternChange,seed:identity})
      const next=override.pattern??this.basePattern
      // A drop during Redline sends it charging again, unless a charge is already under way.
      if(drop&&next===this.pattern&&LIL_BOY_TAUNTS[next]?.first===0&&lilBoyTauntTime(next,this.phase,this.since.get(next)??0)===null)this.since.set(next,this.phase)
      if(changed&&next===this.pattern){this.patternBlend=1;this.fromWeights=undefined}
      if(next!==this.pattern){
        this.fromWeights=lilBoyPatternWeights(this.pattern,this.previousPattern,this.patternBlend,this.fromWeights)
        this.previousPattern=this.pattern;this.pattern=next;this.since.set(next,this.phase)
        // Automatic changes catch up over 400 ms; explicit manual selection is immediate.
        // While paused, an explicit user edit still previews the selected program immediately.
        this.patternBlend=reset||changed||(!active)||this.safety===0?1:0
      }
    }
    if(this.lastBeat!==null&&this.safety>0&&active){
      const beatDelta=Math.max(0,Math.min(1,beat-this.lastBeat));this.phase+=beatDelta*this.n('animation-rate',1,.25,2);this.time+=delta;this.routePhase=(this.routePhase+beatDelta*.25)%1
      this.patternBlend=Math.min(1,this.patternBlend+delta*2.5);if(this.patternBlend===1)this.fromWeights=undefined
    }
    this.lastRevision=revision;this.lastAuto=automatic;this.lastSavedChange=savedChange;this.lastSavedTrigger=trigger
    this.identity=identity;this.lastTime=time;this.lastBeat=beat;this.lastPattern=authored;this.wasPlaying=active
  }
  pose():LilBoyPose {
    const r=this.safety>0?this.response:{}, cue=this.program, safety=this.safety
    const controls={hover:this.n('hover',.6),sway:this.n('sway',.5),gunSpin:this.n('gun-spin',.6),recoil:this.n('recoil',.6),flameLength:this.n('flame-length',1,.3,1.6),eyeGlow:this.n('eye-glow',.6)}
    const pose=lilBoyPose(this.phase,controls,{energy:Math.min(1,(r.energy??0)+.25*(r.sub??0)),kick:r.kick??0,snare:r.snare??0,drop:r.drop??0})
    return {...pose,lateral:safety*pose.lateral,depth:safety*pose.depth,pitch:safety*pose.pitch,lift:safety*(pose.lift*cue.hover+controls.hover*(cue.lift+.08*(r.bass??0))),yaw:safety*pose.yaw*cue.yaw,roll:safety*pose.roll,
      spin:safety*pose.spin*cue.spin,recoilUpper:safety*pose.recoilUpper*cue.recoil*(1+.25*(r.impact??0)),recoilLower:safety*pose.recoilLower*cue.recoil*(1+.25*(r.impact??0)),
      chomp:safety*pose.chomp*this.n('grin',1),flame:Math.min(1.9,pose.flame*cue.thrust),eyes:pose.eyes,pad:pose.pad}
  }
  inspect(){return {...this.resolver.inspect(),activePattern:this.pattern,basePattern:this.basePattern,patternBlend:this.patternBlend,performing:this.performing,phase:this.phase,time:this.time,epoch:this.epoch,routePhase:this.routePhase,response:{...this.audioResponse},program:this.program}}
}
