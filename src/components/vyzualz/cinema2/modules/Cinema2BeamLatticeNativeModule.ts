import type * as THREE from 'three'
import {cinema2StableId,type Cinema2ModuleTypeId} from '../contracts/Cinema2NativePresetManifest'
import type {Cinema2ModuleUpdateContext} from './Cinema2ModuleContracts'
import type {Cinema2ThreeLibrary} from './three/Cinema2ThreeLibrary'
import {createCinema2ThreeSceneModuleDefinition} from './Cinema2ThreeSceneModule'
import {Cinema2BeatClock} from './Cinema2BeatClock'
import {Cinema2PatternControlResolver} from '../conductor/Cinema2PatternControls'
import {Cinema2PatternAutoPerformance} from './mainframe/Cinema2PatternAutoPerformance'
import {Cinema2MainframePatternController,resolveCinema2MainframeTriggerEventIdentity} from './mainframe/Cinema2MainframePatternController'
import {Cinema2MainframeBeatClockResolver} from './mainframe/Cinema2MainframePatternEngine'
import {resolveCinema2AfterhoursTriggerEventIdentity,type Cinema2AfterhoursTriggerId} from './Cinema2AfterhoursNativeModule'
import {BEAM_LATTICE_PALETTE,BEAM_LATTICE_PATTERN_IDS,type BeamLatticePattern} from './beamLattice/BeamLatticePatterns'
import {BEAM_ROLES,BeamLatticeRig,beamLatticeMoves} from './beamLattice/BeamLatticeRig'
export const CINEMA2_BEAM_LATTICE_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('beam-lattice-original')
type BeamCameraPose=Readonly<{position:readonly [number,number,number];target?:readonly [number,number,number]}>
export class Cinema2BeamLatticeController {
 readonly afterVisibility=true
 private rig:BeamLatticeRig|null=null
 private thickness=2
 private triggerClock=new Cinema2MainframeBeatClockResolver()
 private previousTriggerBeat:number|null=null
 private context:Cinema2ModuleUpdateContext|null=null
 private clock=new Cinema2BeatClock()
 private selection=new Cinema2MainframePatternController<BeamLatticePattern>(BEAM_LATTICE_PATTERN_IDS,'reference-fan')
 private policy=new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
 private performance=new Cinema2PatternAutoPerformance<BeamLatticePattern>({buildPattern:'pressure-cage',dropPattern:'radial-release',buildMaxBeats:32,dropBeats:8,mood:{options:{calm:['reference-fan','iris-gate'],driving:['counter-sweep','bank-relay'],tense:['scissor-cross','pressure-cage'],peak:['radial-release','counter-sweep']}}})
 private weights:number[]=[1,0,0,0,0,0,0]
 private from=[...this.weights]
 private pattern:BeamLatticePattern='reference-fan'
 private overrideReason:string|null=null
 private transitionStart:number|null=null
 private previousTime:number|null=null
 private identity:string|null=null
 private lastBeat:number|null=null
 private lastTimestamp:number|null=null
 private phase=0
 private editRevision:number|null=null
 private autoWasEnabled=false
 private authored:BeamLatticePattern|null=null
 constructor(private readonly library:Cinema2ThreeLibrary){}
 /** The source model's four flat fans are taken out of this instance (the asset itself is untouched) and the rig is built in their place. */
 attach(root:THREE.Object3D){
  this.rig?.dispose()
  const source:THREE.Object3D[]=[];root.traverse(object=>{if((object as THREE.Mesh).isMesh)source.push(object)});source.forEach(mesh=>mesh.removeFromParent())
  this.rig=new BeamLatticeRig(this.library);root.add(this.rig.group)
 }
 update(context:Cinema2ModuleUpdateContext){
  this.context=context;const {frame,parameters}=context,time=frame.audio?.upstream.timeSec??frame.transport?.timeSec??frame.elapsedTimeSec
  const identity=JSON.stringify([frame.contextGeneration,frame.transport?.trackId,frame.audio?.upstream.sourceId,frame.audio?.upstream.analysisRevision,frame.audio?.upstream.timelineRevision,frame.audio?.discontinuity.generation])
  const reset=identity!==this.identity||(this.previousTime!=null&&time<this.previousTime-.01)
  if(reset){this.clock.reset();this.selection.reset();this.policy.reset();this.performance.reset();this.phase=Math.max(0,time);this.lastBeat=null;this.triggerClock.reset();this.previousTriggerBeat=null;this.transitionStart=null}
  const active=!frame.transport?.paused&&(!frame.transport?.sourcePresent||frame.transport.animationActive!==false)
  const idleDelta=this.lastTimestamp==null?0:Math.max(0,(frame.timestampMs-this.lastTimestamp)/1000)
  const dt=Math.min(.1,Math.max(0,frame.transport?.sourcePresent?frame.deltaTimeSec:idleDelta));this.lastTimestamp=frame.timestampMs
  const timingFrame={...frame,elapsedTimeSec:frame.audio?.upstream.timeSec??frame.elapsedTimeSec,deltaTimeSec:active?dt:0,...(frame.transport?{transport:{...frame.transport,animationActive:active}}:{})}
  const beats=this.clock.update(timingFrame,parameters.get('bpmSync')!==false).beats,delta=this.lastBeat==null?0:Math.max(0,beats-this.lastBeat)
  if(active)this.phase+=delta*this.number('motionRate',1,0,2)/2
  const authored=BEAM_LATTICE_PATTERN_IDS.includes(parameters.get('pattern') as BeamLatticePattern)?parameters.get('pattern') as BeamLatticePattern:'reference-fan',revision=parameters.getEditRevision?.('pattern')??0
  const edited=(this.editRevision!=null&&revision!==this.editRevision)||(this.authored!=null&&authored!==this.authored)
  const auto=parameters.get('autoPerformance')===true&&this.number('reactivity',.65,0,1)>0&&frame.transport?.sourcePresent===true&&(frame.transport.playing||frame.transport.paused)&&frame.mood!=null
  const authorityRestored=this.autoWasEnabled&&!auto;this.autoWasEnabled=auto
  const controls=this.policy.update({saved:{patternChange:parameters.get('patternChange')===true,trigger:(parameters.get('trigger')??'bar4') as Cinema2AfterhoursTriggerId},mood:frame.mood,autoPerformance:auto})
  const triggerTiming=this.triggerClock.resolve(timingFrame,true)
  const drop=resolveCinema2AfterhoursTriggerEventIdentity(frame,'drop',this.previousTime)
  const base=this.selection.update({authoredPattern:authored,patternChange:controls.patternChange,trigger:controls.trigger,triggerEventId:controls.trigger==='drop'?drop:resolveCinema2MainframeTriggerEventIdentity(frame,controls.trigger,this.previousTime,drop,{previousBeat:this.previousTriggerBeat,current:triggerTiming}),absoluteBeat:beats,reset:reset||edited})
  const performing=this.performance.update({enabled:auto,absoluteBeat:beats,buildCharge:frame.mood?.silence&&frame.mood.silence>.5?0:frame.director?.context.build.available?frame.director.context.build.value??0:0,dropEventId:drop,patternEdited:edited,reset,basePattern:base.activePattern,patternChange:controls.patternChange,mood:frame.mood,deltaTimeSec:active?dt:0,seed:identity})
  const next=performing.pattern??base.activePattern
  if(next!==this.pattern){this.from=[...this.weights];this.transitionStart=edited||reset||authorityRestored?null:beats;this.pattern=next}
  if(reset||edited||authorityRestored)this.transitionStart=null
  const t=this.transitionStart==null?1:Math.min(1,Math.max(0,beats-this.transitionStart)),blend=t*t*(3-2*t),index=BEAM_LATTICE_PATTERN_IDS.indexOf(this.pattern)
  if(active||reset||edited||authorityRestored)this.weights=this.from.map((value,i)=>value*(1-blend)+(i===index?blend:0));if(t>=1)this.transitionStart=null
  this.overrideReason=performing.reason;this.lastBeat=beats;this.previousTriggerBeat=triggerTiming.beats;this.previousTime=time;this.identity=identity;this.editRevision=revision;this.authored=authored
 }
 private number(name:string,fallback:number,min:number,max:number){const value=this.context?.parameters.get(name);return typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback}
 /** The camera's place and facing in the rig's own space, so the crowd scanners can pass it. */
 private viewer(camera?:BeamCameraPose){
  if(!camera?.target||!this.rig)return
  const T=this.library.THREE;this.rig.group.updateWorldMatrix(true,false)
  const toLocal=new T.Matrix4().copy(this.rig.group.matrixWorld).invert(),at=new T.Vector3(...camera.position).applyMatrix4(toLocal),forward=new T.Vector3(...camera.target).applyMatrix4(toLocal).sub(at).normalize()
  // Looking straight up or down leaves no "right" from world up; take it from the room's depth instead.
  const right=new T.Vector3().crossVectors(forward,Math.abs(forward.y)>.99?new T.Vector3(0,0,-1):new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(right,forward)
  return {at:at.toArray(),right:right.toArray(),up:up.toArray(),forward:forward.toArray()}
 }
 beforeDraw(quality?:unknown,camera?:BeamCameraPose){
  if(!this.context||!this.rig)return
  const p=this.context.parameters
  this.thickness=this.number('referenceBeamThickness',2,.25,4)
  this.rig.apply({
   phase:this.phase,weights:this.weights,viewer:this.viewer(camera),low:quality==='low',thickness:this.thickness,
   aperture:this.number('aperture',1,.65,1.35),travel:this.number('bankTravel',1,0,1.5),intensity:this.number('intensity',1,0,2),
   lighting:BEAM_ROLES.map(role=>this.number(role+'Lighting',1,0,2)),
   colors:BEAM_ROLES.map((role,i)=>{const value=p.get(role+'Color');return Array.isArray(value)&&value.length>=3?value.slice(0,3).map(Number):BEAM_LATTICE_PALETTE[i]!}),
  })
 }
 inspect(){return {beams:this.rig?.beams.length??0,visibleBeams:this.rig?.visibleBeams??0,referenceBeamThickness:this.thickness,timeSec:this.phase,phase:this.phase,moves:beamLatticeMoves(this.phase),...this.policy.inspect(),pattern:this.pattern,overrideReason:this.overrideReason,patternWeights:[...this.weights]}}
 dispose(){this.rig?.dispose();this.rig=null;this.context=null;this.clock.reset();this.selection.reset();this.policy.reset();this.performance.reset();this.triggerClock.reset()}
}
export const cinema2BeamLatticeModuleDefinition=createCinema2ThreeSceneModuleDefinition({typeId:CINEMA2_BEAM_LATTICE_MODULE_TYPE_ID,resourceKey:'beam-lattice-original:bridge',createModelController:library=>new Cinema2BeamLatticeController(library)})
