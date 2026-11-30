import {Cinema2BeatClock} from '../Cinema2BeatClock'
import {Cinema2PatternControlResolver} from '../../conductor/Cinema2PatternControls'
import {Cinema2MainframePatternController,createCinema2MainframePatternCycle} from '../mainframe/Cinema2MainframePatternController'
import {Cinema2PatternAutoPerformance} from '../mainframe/Cinema2PatternAutoPerformance'
import {readCinema2MainframeContinuous,resolveCinema2MainframeMusicalEvents,Cinema2MainframeDropCoordinator,type Cinema2MainframeMusicalEvent,type Cinema2MainframeMusicalCue} from '../mainframe/Cinema2MainframeMusicAdapter'
import {CINEMA2_AFTERHOURS_TRIGGER_IDS,resolveCinema2AfterhoursTriggerEventIdentity,type Cinema2AfterhoursTriggerId} from '../Cinema2AfterhoursNativeModule'
import type {Cinema2ModuleUpdateContext} from '../Cinema2ModuleContracts'
import type {Cinema2DispatchedTargetAction} from '../../parameters/Cinema2TargetRuntime'
export const CENTRIFUGE_PATTERNS=[
 {value:'counter-rotation',label:'Counter Rotation'},{value:'synchronize',label:'Synchronize'},
 {value:'torque',label:'Torque'},{value:'radial-sweep',label:'Radial Sweep'},
 {value:'differential',label:'Differential'},{value:'maximum-rpm',label:'Maximum RPM'},
] as const
export type CentrifugePattern=typeof CENTRIFUGE_PATTERNS[number]['value']
export const CENTRIFUGE_CUES=['kick','snare','transient','beat','downbeat','bar','phrase','section','drop'] as const
export type CentrifugeCue=typeof CENTRIFUGE_CUES[number]
export const CF_MAX_SPEED=.66,CF_MAX_ACCEL=.20,CF_MAX_TILTS=[.55,.55,.45] as const
export const CF_NEUTRAL_TILTS=[.42,-.48,.32] as const
const TAU=Math.PI*2
export const wrapAngle=(x:number)=>(x%TAU+TAU)%TAU
export const shortestAngle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
const clamp=(v:number,min=0,max=1)=>Math.min(max,Math.max(min,Number.isFinite(v)?v:0))
/** Exact constant-target bounded acceleration, invariant to frame partitioning. */
export function integrateCentrifugeRotor(angle:number,velocity:number,target:number,beats:number){
 const desired=clamp(target,-CF_MAX_SPEED,CF_MAX_SPEED),dt=Math.max(0,beats),sign=Math.sign(desired-velocity)
 const ramp=Math.min(dt,Math.abs(desired-velocity)/CF_MAX_ACCEL)
 const next=velocity+sign*CF_MAX_ACCEL*ramp
 return {angle:wrapAngle(angle+velocity*ramp+sign*.5*CF_MAX_ACCEL*ramp*ramp+desired*(dt-ramp)),velocity:next}
}
export class CentrifugePerformance {
 readonly angles=[.4,1.35,2.1];readonly velocities=[0,0,0];readonly tilts=[...CF_NEUTRAL_TILTS] as number[]
 readonly weights=new Float32Array([1,0,0,0,0,0]);readonly impulses=new Float32Array(9)
 readonly dropAges=new Float32Array([-1,-1,-1,-1])
 readonly clock=new Cinema2BeatClock();readonly policy=new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
 private readonly controller:Cinema2MainframePatternController<CentrifugePattern>
 private readonly auto=new Cinema2PatternAutoPerformance<CentrifugePattern>({buildPattern:'synchronize',dropPattern:'maximum-rpm',dropBeats:8,mood:{options:{calm:['radial-sweep','synchronize'],driving:['counter-rotation','differential'],tense:['torque','synchronize'],peak:['maximum-rpm','differential']}}})
 private pending:{kind:CentrifugeCue;id:string}[]=[];private seen=new Set<string>();private drops:number[]=[]
 private identity='';private previousTime:number|null=null;private previousBeat:number|null=null;private authored:CentrifugePattern='counter-rotation'
 private canonicalSeen=new Set<string>();private dropCoordinator=new Cinema2MainframeDropCoordinator()
 private reversal=1
 beat=0;pattern:CentrifugePattern='counter-rotation';basePattern:CentrifugePattern='counter-rotation';reason:string|null=null
 master=1;rotationSpeed=.45;axisMovement=.55;density=.55;width=.45;dropIntensity=1;flicker=.12
 energyColor:readonly number[]=[112/255,235/255,195/255,1]
 energy=0;build=0;vocal=0;high=0;silence=0;running=false;paused=false
 resetCount=0;acceptedCues=0;dropCount=0
 constructor(sample:(i:number)=>number){this.controller=new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample,CENTRIFUGE_PATTERNS.map(p=>p.value)),'counter-rotation')}
 handleAction(action:string,event:Readonly<Cinema2DispatchedTargetAction>){
  if(action!=='musicalCue'||!event.eventId||!event.payload||typeof event.payload!=='object'||Array.isArray(event.payload))return
  const kind=(event.payload as {kind?:unknown}).kind
  if(!CENTRIFUGE_CUES.includes(kind as CentrifugeCue)||this.seen.has(event.eventId))return
  this.seen.add(event.eventId);if(this.seen.size>128)this.seen.delete(this.seen.values().next().value!)
  if(this.pending.length<24)this.pending.push({kind:kind as CentrifugeCue,id:event.eventId})
 }
 reset(){this.clock.reset();this.policy.reset();this.controller.reset();this.auto.reset();this.pending=[];this.seen.clear();this.canonicalSeen.clear();this.dropCoordinator.reset();this.drops=[];this.impulses.fill(0);this.dropAges.fill(-1);this.previousBeat=null;this.angles.splice(0,3,.4,1.35,2.1);this.velocities.fill(0);this.tilts.splice(0,3,...CF_NEUTRAL_TILTS);this.reversal=1;this.resetCount++}
 update({frame,parameters}:Cinema2ModuleUpdateContext){
  const read=(key:string,fallback:number)=>{const v=parameters.get(key);return typeof v==='number'?clamp(v):fallback}
  this.master=read('master',1);this.rotationSpeed=read('rotationSpeed',.45);this.axisMovement=read('axisMovement',.55)
  this.density=read('routeDensity',.55);this.width=read('pulseWidth',.45);this.dropIntensity=read('dropIntensity',1);this.flicker=read('flicker',.12)
  const color=parameters.get('energyColor');if(Array.isArray(color)&&color.length===4)this.energyColor=color as number[]
  const id=JSON.stringify([frame.contextGeneration,frame.transport?.trackId,frame.transport?.sourcePresent,frame.audio?.upstream.sourceId,frame.audio?.upstream.publisherId,frame.audio?.upstream.analysisRevision,frame.audio?.upstream.timelineRevision,frame.audio?.discontinuity.generation])
  const time=frame.audio?.upstream.timeSec??frame.transport?.timeSec??frame.elapsedTimeSec
  const reset=id!==this.identity||(this.previousTime!==null&&(time<this.previousTime-.03||time-this.previousTime>Math.max(.85,frame.deltaTimeSec*6)))
  if(reset)this.reset()
  this.running=frame.transport?.sourcePresent===true&&frame.transport?.playing===true&&frame.transport.animationActive&&!frame.transport.paused
  this.paused=frame.transport?.paused===true&&!reset
  const dt=this.running?clamp(frame.deltaTimeSec,0,.25):0
  const beat=this.clock.update(frame,parameters.get('bpmSync')!==false&&frame.transport?.bpmSync!==false).beats
  const db=this.running&&this.previousBeat!==null?clamp(beat-this.previousBeat,0,2):0
  if(!this.paused){const c=readCinema2MainframeContinuous(this.running?frame.audio:null,this.running?frame.director:null);this.energy=c.overall;this.vocal=c.vocal;this.high=c.high;this.build=frame.director?.context.build.available?clamp(frame.director.context.build.value??0):0;this.silence=this.running?frame.mood?.silence??0:0}
  const desired=CENTRIFUGE_PATTERNS.find(p=>p.value===parameters.get('pattern'))?.value??'counter-rotation'
  const edited=desired!==this.authored
  const trigger=CINEMA2_AFTERHOURS_TRIGGER_IDS.find(t=>t===parameters.get('trigger'))??'bar4'
  const autoEnabled=parameters.get('auto')===true&&(this.running||this.paused)&&this.master>0
  const controls=this.policy.update({saved:{patternChange:parameters.get('patternChange')===true,trigger},mood:frame.mood,autoPerformance:autoEnabled})
  const selection=this.controller.update({authoredPattern:desired,patternChange:controls.patternChange,trigger:controls.trigger,triggerEventId:this.running?resolveCinema2AfterhoursTriggerEventIdentity(frame,controls.trigger,reset?null:this.previousTime):null,absoluteBeat:beat,reset})
  let dropEvent:string|null=null
  if(!this.paused){
   for(let i=0;i<9;i++)this.impulses[i]=this.running?Math.max(0,this.impulses[i]!-db/([.55,.5,.3,.4,1.2,2,3,4,4][i]!)):0
   const delivered=this.pending.map(c=>({kind:c.kind==='bar'?'fourBeat':c.kind,dispatchedEventId:c.id})) as Cinema2MainframeMusicalCue[]
   const resolved=frame.audio?resolveCinema2MainframeMusicalEvents(frame,delivered,'centrifuge'):this.pending.map(c=>({kind:c.kind==='bar'?'fourBeat':c.kind,id:c.id,timeSec:time,strength:1,confidence:1,source:'canonical-dispatch',upstreamIdentity:c.id,trackId:null,sourceId:null,analysisRevision:null,timelineRevision:null})) as Cinema2MainframeMusicalEvent[]
   const accepted=this.dropCoordinator.update(frame,resolved).events
   for(const event of accepted){const cue={kind:event.kind==='fourBeat'?'bar':event.kind,id:event.id};if(!CENTRIFUGE_CUES.includes(cue.kind as CentrifugeCue)||!this.running||this.master===0||reset||this.canonicalSeen.has(cue.kind+':'+cue.id))continue
    this.canonicalSeen.add(cue.kind+':'+cue.id);if(this.canonicalSeen.size>128)this.canonicalSeen.delete(this.canonicalSeen.values().next().value!)
    const i=CENTRIFUGE_CUES.indexOf(cue.kind as CentrifugeCue);this.impulses[i]=event.visualStrength??event.strength;this.acceptedCues++
    if(cue.kind==='drop'&&this.dropIntensity>0){dropEvent=cue.id;this.drops.push(this.beat);if(this.drops.length>4)this.drops.shift();this.dropCount++}
    if(cue.kind==='phrase'||cue.kind==='section'){this.reversal*=-1}
   }
   this.pending=[]
  }
  const automatic=this.auto.update({enabled:autoEnabled,absoluteBeat:beat,buildCharge:this.build,dropEventId:dropEvent,patternEdited:edited,reset,mood:frame.mood,deltaTimeSec:dt,basePattern:selection.activePattern,patternChange:controls.patternChange,seed:id})
  this.basePattern=selection.activePattern;this.pattern=automatic.pattern??selection.activePattern;this.reason=automatic.reason
  if(this.paused&&edited){for(let i=0;i<6;i++)this.weights[i]=Number(CENTRIFUGE_PATTERNS[i]!.value===this.pattern)}
  if(!this.paused){
   const p=CENTRIFUGE_PATTERNS.findIndex(x=>x.value===this.pattern),blend=1-Math.exp(-dt/.12)
   // A manual change at rest still produces the chosen authored look.
   for(let i=0;i<6;i++)this.weights[i]=dt>0?this.weights[i]!+(Number(i===p)-this.weights[i]!)*blend:Number(i===p)
   this.beat+=db
   if(this.master===0||this.dropIntensity===0)this.drops=[]
   this.drops=this.drops.filter(b=>this.beat-b<8)
   for(let i=0;i<4;i++)this.dropAges[i]=this.drops[i]===undefined?-1:this.beat-this.drops[i]!
   for(let i=0;i<3;i++){
    let speed=[.18,-.24,.30][i]!
    if(p===2)speed=[.18,-.27,.35][i]!*(1+this.impulses[0]!*.5+this.build*.45)
    if(p===3)speed=[.12,-.15,.18][i]!
    if(p===4)speed=[.13,-.31,.47][i]!*this.reversal
    if(p===5)speed=[.40,-.52,.60][i]!
    const response=(.35+.65*this.energy)*(1-.4*this.vocal)*(1-this.silence*.9)
    let target=speed*this.rotationSpeed*this.master*response
    const align=(p===1&&this.beat%16<12)||this.build>.1
    if(align)target=clamp(shortestAngle(-this.angles[i]!)*1.2,-CF_MAX_SPEED,CF_MAX_SPEED)*this.rotationSpeed*this.master
    if(this.master===0||this.rotationSpeed===0){this.velocities[i]=0}
    else{const integrated=integrateCentrifugeRotor(this.angles[i]!,this.velocities[i]!,target,db);this.angles[i]=integrated.angle;this.velocities[i]=integrated.velocity}
    const base=CF_NEUTRAL_TILTS[i]!,sway=Math.sin(this.beat*.15+i*2.1)*.10
    const targetTilt=base+this.axisMovement*(-base*this.build*.55+sway*this.master*(1-this.vocal*.6))
    if(dt>0&&this.master>0)this.tilts[i]=this.tilts[i]!+(clamp(targetTilt,-CF_MAX_TILTS[i]!,CF_MAX_TILTS[i]!)-this.tilts[i]!)*(1-Math.exp(-dt/.85))
    else if(reset)this.tilts[i]=base
   }
  }
  this.identity=id;this.previousTime=time;this.previousBeat=beat;this.authored=desired
 }
 inspect(){return{...this.policy.inspect(),activePattern:this.pattern,basePattern:this.basePattern,override:this.reason,angles:[...this.angles],velocities:[...this.velocities],tilts:[...this.tilts],weights:[...this.weights],beat:this.beat,dropAges:[...this.dropAges],dropCount:this.dropCount,acceptedCues:this.acceptedCues,pendingCues:this.pending.length,seenCues:this.seen.size,resetCount:this.resetCount,running:this.running,paused:this.paused,build:this.build}}
}
