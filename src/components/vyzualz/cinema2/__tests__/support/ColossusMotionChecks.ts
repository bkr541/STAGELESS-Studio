import { strict as assert } from 'node:assert'
import { Cinema2AudioIntelligenceBridge } from '../../audio/Cinema2AudioIntelligenceBridge'
import { Cinema2MoodConductor } from '../../conductor/Cinema2MoodConductor'
import { Cinema2VisualDirector } from '../../director/Cinema2VisualDirector'
import { Cinema2CameraRuntime } from '../../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../../spatial/Cinema2SpatialRuntime'
import { cinema2StableId, type Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../../modules/Cinema2ModuleContracts'
import { COLOSSUS_CAMERA_BOUNDS, COLOSSUS_PATTERNS, COLOSSUS_VIEWS, colossusPatternWeights, colossusShowPose, type ColossusInput, type ColossusPose, type ColossusView } from '../../modules/colossus/ColossusGeometry'
import { ColossusPerformance } from '../../modules/colossus/ColossusPerformance'
import { CINEMA2_COLOSSUS_PRESET_MANIFEST as manifest } from '../../presets/Cinema2ColossusPreset'
import { humMusicFrame } from './Cinema2HumNFrameFactory'
import { moodStage } from './MoodMigrationHarness'

export const colossusInput:ColossusInput={pattern:'lights',phase:2.3,lights:.55,motion:.55,sweep:.5,kick:0,snare:0,bass:0,mid:0,high:0,build:0,vocal:0,release:0,safety:1}
const pid=(name:string)=>cinema2StableId<Cinema2ParameterId>(`colossus-${name}`)
const gap=(a:ColossusPose,b:ColossusPose)=>Math.max(...(Object.keys(a) as (keyof ColossusPose)[]).map(key=>Math.abs(a[key]-b[key])))

export function checkColossusProgramSeparation(){
  for(const [i,a] of COLOSSUS_PATTERNS.entries())for(const b of COLOSSUS_PATTERNS.slice(i+1)){
    const difference=gap(colossusShowPose({...colossusInput,pattern:a.value}),colossusShowPose({...colossusInput,pattern:b.value}))
    assert.ok(difference>.25,`${a.value} and ${b.value}: ${difference}`)
  }
  const mid={...colossusInput,pattern:'finale' as const,previousPattern:'lights' as const,blend:.43}
  const from=colossusPatternWeights(mid.pattern,mid.previousPattern,mid.blend)
  const retargeted=colossusShowPose({...mid,pattern:'stunt',previousPattern:'finale',fromWeights:from,blend:0})
  assert.ok(gap(colossusShowPose(mid),retargeted)<1e-9)
}

function music(){
  let serial=0,source=humMusicFrame({frameId:0,timeSec:0})
  const bridge=new Cinema2AudioIntelligenceBridge({getFrame:()=>source,getPublicationMeta:()=>({sequence:serial,publishedAtMs:source.timeSec*1000,publisherId:'colossus-test',kind:'frame' as const})})
  const director=new Cinema2VisualDirector(),mood=new Cinema2MoodConductor()
  const drops=[{id:'drop-1',timeSec:2},{id:'drop-2',timeSec:8}]
  return (timeSec:number,build=0,paused=false)=>{
    source=humMusicFrame({frameId:++serial,timeSec,energy:.6,buildProgress:build,buildConfidence:build,dropMoments:drops,beat:true})
    const audio=bridge.capture(serial),d=director.capture(audio)
    return {frameId:serial,timestampMs:serial*1000/30,elapsedTimeSec:timeSec,deltaTimeSec:1/30,contextGeneration:1,viewport:{width:1280,height:720,dpr:1},audio,director:d,mood:mood.capture(audio,d,1/30),transport:{sourcePresent:true,trackId:source.trackId,timeSec,playing:!paused,paused,animationActive:!paused,bpm:120,bpmSync:true}} as unknown as Cinema2ModuleFrameReadContext
  }
}

export function checkColossusCamera(){
  function sample(view:ColossusView,mode:string,enabled=true,amount=.65){
    const stage=moodStage(manifest),next=music(),{plan,state,resolver,choreography}=stage
    state.setPersistentValue(pid('camera-view'),view);state.setPersistentValue(pid('motion-safety'),mode);state.setPersistentValue(pid('camera-motion'),enabled);state.setPersistentValue(pid('camera-amount'),amount)
    const camera=new Cinema2CameraRuntime(plan,state,resolver,new Cinema2SpatialRuntime(plan.scene,plan.targets.targets,resolver))
    let travel=0
    for(let i=0;i<=180;i++){
      const t=i/30,frame=next(t,t<2?.7:0);choreography.update(frame);const pose=camera.update(frame)
      travel=Math.max(travel,Math.hypot(...pose.position.map((v,k)=>v-COLOSSUS_VIEWS[view].position[k]!)))
      assert.ok(pose.position.every((v,k)=>v>=COLOSSUS_CAMERA_BOUNDS.min[k]!-1e-8&&v<=COLOSSUS_CAMERA_BOUNDS.max[k]!+1e-8),`${view}: ${pose.position}`)
      assert.ok(pose.viewMatrix.every(Number.isFinite))
    }
    assert.deepEqual(choreography.getSnapshot().diagnostics,[])
    return travel
  }
  for(const view of Object.keys(COLOSSUS_VIEWS) as ColossusView[]){
    assert.ok(sample(view,'full')>.1,`${view} should move with Camera Motion on`)
    for(const [mode,enabled,amount] of [['full',false,.65],['lockoff',true,.65]] as const)assert.ok(sample(view,mode,enabled,amount)<1e-6,`${view} ${mode} ${enabled} should hold`)
  }
}

export function checkColossusTriggerAuthority(){
  const perf=new ColossusPerformance(i=>(i%7)/7),next=music()
  const values:Record<string,unknown>={pattern:'lights','pattern-change':true,trigger:'drop','auto-performance':false,'bpm-sync':true}
  const step=(t:number,paused=false)=>perf.update({frame:next(t,0,paused),parameters:{get:(key:string)=>values[key]}} as unknown as Cinema2ModuleUpdateContext)
  for(let i=0;i<60;i++)step(i/30)
  step(2);const first=perf.basePattern;assert.notEqual(first,'lights')
  step(2+1/30);assert.equal(perf.basePattern,first)
  values.pattern='bounce';step(2+2/30);assert.equal(perf.basePattern,'bounce');assert.equal(values['pattern-change'],true)
  const phase=perf.phase,time=perf.time;step(2+3/30,true);assert.equal(perf.phase,phase);assert.equal(perf.time,time)
  for(let i=64;i<240;i++)step(i/30)
  assert.equal(perf.basePattern,'bounce');step(8);assert.notEqual(perf.basePattern,'bounce')
  const second=perf.basePattern;step(8+1/30);assert.equal(perf.basePattern,second)
  step(.5);assert.equal(perf.basePattern,'bounce');assert.equal(perf.phase,0)
  assert.equal(values.pattern,'bounce');assert.equal(values.trigger,'drop')
}

export function checkColossusAutoPerformance(){
  const stage=moodStage(manifest),next=music(),perf=new ColossusPerformance(i=>(i%7)/7)
  stage.state.setPersistentValue(pid('auto-performance'),true)
  stage.state.setPersistentValue(pid('pattern'),'stunt')
  stage.state.setPersistentValue(pid('pattern-change'),false)
  stage.state.setPersistentValue(pid('trigger'),'bar4')
  const step=(t:number,build=0)=>{
    const frame=next(t,build);stage.choreography.update(frame)
    perf.update({frame,parameters:{get:(key:string)=>stage.resolver.resolve(stage.target('colossus-machine',key).id).value}} as unknown as Cinema2ModuleUpdateContext)
  }
  // Start before the build so the shared auto helper observes a new episode.
  for(let i=0;i<60;i++)step(i/30,i<10?0:.95)
  assert.equal(perf.pattern,'ripple')
  step(2);assert.equal(perf.pattern,'finale')
  for(let i=61;i<120;i++)step(i/30)
  assert.equal(perf.pattern,'finale')
  // Auto OFF immediately releases authority; the saved controls were never rewritten.
  stage.state.setPersistentValue(pid('auto-performance'),false);step(4)
  assert.equal(perf.pattern,'stunt');assert.equal(stage.state.getValue(pid('pattern-change')),false);assert.equal(stage.state.getValue(pid('trigger')),'bar4')
  for(let i=121;i<240;i++)step(i/30)
  step(8);assert.equal(perf.pattern,'stunt')
  assert.equal(stage.state.getValue(pid('pattern')),'stunt')
}
