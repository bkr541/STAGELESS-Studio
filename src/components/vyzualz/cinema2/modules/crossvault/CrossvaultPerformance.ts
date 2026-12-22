import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { DEFAULT_MODEL_BINDING } from '../../model/Cinema2ModelBinding'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { CROSSVAULT_PALETTE, CROSSVAULT_PATTERNS, CV_FACES, type CrossvaultPattern } from './CrossvaultGeometry'
import { CROSSVAULT_MUSICAL_AUTHORING } from './CrossvaultMusicalAuthoring'

export const CROSSVAULT_PRESET_KEY='drmvyz.cinema2.crossvault'

const MECHANICAL_BASES = new Set(['arm-articulation','armor-deployment','armor-articulation','jaw-opening','rear-travel'])

export class CrossvaultPerformance {
  private readonly clock=new Cinema2BeatClock()
  private readonly resolver=new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller:Cinema2MainframePatternController<CrossvaultPattern>
  private readonly auto=new Cinema2PatternAutoPerformance<CrossvaultPattern>({buildPattern:'compression',dropPattern:'breakout',dropBeats:3,mood:{options:{calm:['docked','service','throat'],driving:['crossfire','relay'],tense:['compression','counterphase'],peak:['breakout','compression']}}})
  private identity='';private lastTime:number|null=null;private lastBeat:number|null=null;private lastPattern:CrossvaultPattern|null=null;private wasPlaying=false
  private lastTimestamp:number|null=null;private lastRevision:number|null=null;private lastAuto=false;private suppressEvent:string|null=null;private lastSavedChange=false;private lastSavedTrigger:Cinema2AfterhoursTriggerId='bar4'
  previousPattern:CrossvaultPattern='docked';patternBlend=1
  private params:Cinema2ModuleParameterReadFacet|null=null
  musical:MusicalPerformance|null=null;melodicAvailable=false;engage=0
  private readonly heldNotes=new Float32Array(CV_FACES)
  phase=0;routePhase=0;pattern:CrossvaultPattern='docked';basePattern:CrossvaultPattern='docked'
  constructor(sample:(i:number)=>number){this.controller=new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample,CROSSVAULT_PATTERNS.map(p=>p.value)),'docked')}
  n(key:string,fallback:number,min=0,max=1){const locked=this.params?.get('motion-safety')==='lockoff'&&MECHANICAL_BASES.has(key);const v=locked?this.params?.getAuthored(key):this.params?.get(key);return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback}
  /** Arrangement-score level (0..1) for a target id, scaled by how engaged the loaded-file analysis is. */
  level(id:string){return Math.max(0,Math.min(1,(this.musical?.targetLevels[id]??0)*this.engage))}
  /** Strength of the note currently sounding on a strut (a pitch class maps to one of eight faces). */
  held(index:number){return this.heldNotes[index]??0}
  reset(){this.heldNotes.fill(0);this.musical=null;this.engage=0}
  text(key:string,fallback:string){const v=this.params?.get(key);return typeof v==='string'?v:fallback}
  on(key:string){return this.params?.get(key)!==false}
  color(key:keyof typeof CROSSVAULT_PALETTE):readonly number[]{const v=this.params?.get(key);return Array.isArray(v)&&v.length===4&&v.every(c=>typeof c==='number'&&Number.isFinite(c))?v:CROSSVAULT_PALETTE[key]}
  get model(){return this.params?.get('userModel')??DEFAULT_MODEL_BINDING}
  get safety(){const value=this.text('motion-safety','reduced');return value==='lockoff'?0:value==='reduced'?.35:1}
  get inputs(){const intensity=this.n('intensity',.75);return {phase:this.phase,routePhase:this.routePhase,pattern:this.pattern,previousPattern:this.previousPattern,blend:this.patternBlend,articulation:this.n('arm-articulation',.45),deployment:this.n('armor-deployment',.35),armor:this.n('armor-articulation',.3),jaw:this.n('jaw-opening',.25),rear:this.n('rear-travel',.35),amount:Math.min(1,this.n('motion-amount',.55)*(1+.45*this.n('energy',0))),kick:this.n('kick',0)*intensity,snare:this.n('snare',0)*intensity,bass:(this.n('sub',0)+this.n('bass',0))*.5*intensity,mid:this.n('mid',0)*intensity,build:this.n('build',0)*intensity,drop:this.n('drop',0)*intensity*(.7+.3*this.n('impact',0)),vocal:this.n('vocal',0),safety:this.safety}}

  update({frame,parameters}:Cinema2ModuleUpdateContext){
    this.params=parameters
    const time=frame.transport?.timeSec??frame.audio?.upstream.timeSec??frame.elapsedTimeSec
    const identity=JSON.stringify([frame.contextGeneration,frame.transport?.trackId,frame.audio?.upstream.sourceId,frame.audio?.upstream.publisherId,frame.audio?.discontinuity.generation,frame.audio?.upstream.analysisRevision,frame.audio?.upstream.timelineRevision])
    const active=frame.transport?.playing===true&&frame.transport.animationActive&&!frame.transport.paused
    const idle=!frame.transport?.sourcePresent&&!frame.transport?.paused
    const delta=Math.min(.1,Math.max(0,idle&&this.lastTimestamp!==null?(frame.timestampMs-this.lastTimestamp)/1000:frame.deltaTimeSec))
    this.lastTimestamp=frame.timestampMs
    const reset=identity!==this.identity||(this.lastTime!=null&&(time<this.lastTime-.035||time-this.lastTime>Math.max(1,frame.deltaTimeSec*6)))
    if(reset){this.clock.reset();this.resolver.reset();this.controller.reset();this.auto.reset();this.lastBeat=null;this.phase=0;this.routePhase=0;this.suppressEvent=null;this.patternBlend=1}
    const timingFrame={...frame,deltaTimeSec:active||idle?delta:0,...(frame.transport?{transport:{...frame.transport,animationActive:active||idle}}:{})}
    const beat=this.clock.update(timingFrame,parameters.get('bpm-sync')!==false&&frame.transport?.bpmSync!==false,90).beats
    const authored=CROSSVAULT_PATTERNS.find(p=>p.value===parameters.get('pattern'))?.value??'docked'
    const revision=parameters.getEditRevision?.('pattern')??0
    const changed=this.lastPattern!==null&&(authored!==this.lastPattern||revision!==this.lastRevision)
    const trigger=CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t=>t===parameters.get('trigger'))??'bar4'
    const savedChange=parameters.get('pattern-change')===true
    const automatic=parameters.get('auto-performance')===true&&this.n('reactivity',.75)>0&&frame.transport?.sourcePresent===true&&frame.mood!=null&&frame.audio?.rhythm.beatIndex?.available===true&&(active||frame.transport.paused)
    const reactivity=this.n('reactivity',.75)
    const musical=resolveMusicalPerformance(frame,CROSSVAULT_MUSICAL_AUTHORING,CROSSVAULT_PRESET_KEY,automatic,parameters.get('bpm-sync')!==false)
    this.musical=musical?.performance??null
    if(musical)publishMusicalPerformance(musical)
    this.engage=this.musical&&reactivity>0&&(active||frame.transport?.paused===true)?reactivity:0
    this.applyNotes(frame,active&&this.engage>0)
    const controls=this.resolver.update({saved:{patternChange:savedChange,trigger},mood:frame.mood,autoPerformance:automatic})
    const silence=(frame.mood?.silence??0)>.5
    const resume=active&&!this.wasPlaying
    const rawEvent=active&&(!silence||controls.trigger==='drop')?resolveCinema2AfterhoursTriggerEventIdentity(frame,controls.trigger,reset||resume?null:this.lastTime):null
    if(resume||reset||changed||savedChange!==this.lastSavedChange||trigger!==this.lastSavedTrigger)this.suppressEvent=rawEvent
    if(rawEvent!==null&&rawEvent!==this.suppressEvent)this.suppressEvent=null
    const event=rawEvent===this.suppressEvent?null:rawEvent
    const drop=active&&!resume?resolveCinema2AfterhoursTriggerEventIdentity(frame,'drop',reset?null:this.lastTime):null
    const manual=changed||savedChange!==this.lastSavedChange||trigger!==this.lastSavedTrigger||automatic!==this.lastAuto
    // Keep the current effective pose through silence or pause, unless a user changes authority or a fresh drop arrives.
    const hold=(silence||frame.transport?.paused===true)&&!manual&&!reset&&!drop
    if(!hold){
      this.basePattern=this.controller.update({authoredPattern:authored,patternChange:controls.patternChange,trigger:controls.trigger,absoluteBeat:beat,reset:reset||changed,triggerEventId:manual||reset?null:event}).activePattern
      const override=this.auto.update({enabled:automatic,absoluteBeat:beat,buildCharge:silence?0:this.n('build',0),dropEventId:drop,patternEdited:changed,reset,mood:frame.mood,deltaTimeSec:delta,basePattern:this.basePattern,patternChange:controls.patternChange,seed:identity})
      const next=override.pattern??this.basePattern
      if(next!==this.pattern){this.previousPattern=this.pattern;this.pattern=next;this.patternBlend=manual||reset?1:0}
    }
    if(this.lastBeat!==null&&this.safety>0&&(active||idle)){
      const beatDelta=Math.max(0,Math.min(1,beat-this.lastBeat));this.phase+=beatDelta*this.n('motion-rate',1,.25,2)*(active?1:.67);this.routePhase=(this.routePhase+beatDelta*this.n('relay-rate',1,.25,2)*.25)%1
      this.patternBlend=Math.min(1,this.patternBlend+delta*2.5)

    }
    this.lastRevision=revision;this.lastAuto=automatic;this.lastSavedChange=savedChange;this.lastSavedTrigger=trigger
    this.identity=identity;this.lastTime=time;this.lastBeat=beat;this.lastPattern=authored;this.wasPlaying=active
  }
  private applyNotes(frame:Cinema2ModuleUpdateContext['frame'],engaged:boolean){
    const selected=frame.transport?selectCinema2MelodicAudio(frame.audio,frame.transport):null
    const melodic=selected?.melodic?.value??null
    this.melodicAvailable=!!melodic;this.heldNotes.fill(0)
    if(!melodic||!engaged)return
    for(const note of melodic.active){const face=Math.floor((((Math.round(note.midi)%12)+12)%12)*CV_FACES/12);this.heldNotes[face]=Math.max(this.heldNotes[face]!,Math.max(.6,Math.min(1,note.strength)))*this.engage}
  }
  inspect(){return {...this.resolver.inspect(),activePattern:this.pattern,basePattern:this.basePattern,patternBlend:this.patternBlend,phase:this.phase,routePhase:this.routePhase,melodicAvailable:this.melodicAvailable,musicalChapter:this.musical?.chapterId??null}}
}
