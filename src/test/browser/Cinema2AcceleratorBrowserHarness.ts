import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_ACCELERATOR_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2AcceleratorPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { AudioFeatureBus } from '../../features/musicIntelligence/AudioFeatureBus'
import { bindMelodicArtifact, clearMelodicBinding, sampleMelodicAt } from '../../features/musicIntelligence/melodic/runtime'
import type { MelodicArtifact, MelodicWorkerResponse } from '../../features/musicIntelligence/melodic/types'
import { melodicFixture, note } from '../../features/musicIntelligence/melodic/__tests__/fixtures'
import { melodicSyntheticPcm } from '../fixtures/melodic/synthetic'
import { nightshiftMusicFixture } from '../support/NightshiftMusicFixture'

const canvas=document.querySelector<HTMLCanvasElement>('#scene')!
const query=new URLSearchParams(location.search)
let time=0,stamp=0,sequence=0,playing=true,sourcePresent=true,paused=false,analysisActive=true,callback:FrameRequestCallback|null=null
let track='accelerator-review',bpm=120,energy=.5,event: 'drop'|'downbeat'|'snare'|null=null,eventId=0
let artifact=await melodicFixture([note('short',45,.3,.45),note('held',64,.3,2.8),note('chord-a',60,2.2,3.2),note('chord-b',67,2.2,3.2)])
bindMelodicArtifact(artifact,track,track)
function publish(){
 const melodic=sourcePresent?sampleMelodicAt(track,track,time,playing&&!paused):null
 const base=nightshiftMusicFixture({timeSec:time,frameId:++sequence,trackId:track,energy,bass:energy,advanceBeatGrid:true,event,eventId,eventTime:time})
 AudioFeatureBus.setFrame({...base,sourceId:track,trackId:track,melodic,capabilities:{...base.capabilities!,melodicNotes:!!melodic},rhythm:{...base.rhythm,bpm,beatIndex:Math.floor(time*bpm/60),beatPhase:(time*bpm/60)%1}})
}
const create=(serializedParameterState?:string)=>Cinema2Runtime.create(canvas,{
 presetId:CINEMA2_ACCELERATOR_PRESET_ID,serializedParameterState,renderQuality:query.get('quality')==='low'?'low':'high',diagnosticsEnabled:true,
 randomness:{mode:'deterministic',seed:'accelerator-repair'},audioIntelligenceBridge:new Cinema2AudioIntelligenceBridge(),
 requestAnimationFrame:next=>{callback=next;return sequence},cancelAnimationFrame:()=>{callback=null},
 transportSource:{getState:()=>({sourcePresent,playing:playing&&!paused,paused,analysisActive,animationActive:!paused,timeSec:time,trackId:track,bpm,bpmSync:true})},
})
const first=create();if(!first.runtime)throw Error(JSON.stringify(first.error));let runtime=first.runtime
const resize=()=>runtime.resize({width:innerWidth,height:innerHeight,dpr:1});resize();runtime.start();addEventListener('resize',resize)
async function step(delta=0){stamp+=delta*1000;if(playing&&!paused)time+=delta;publish();const next=callback;if(!next)throw Error('Runtime stopped');next(stamp);await new Promise<void>(r=>requestAnimationFrame(()=>r()))}
await step()
Object.assign(window,{acceleratorReview:{
 async advance(seconds:number){for(let t=0;t<seconds-1e-7;t+=1/30)await step(Math.min(1/30,seconds-t));await step()},
 async draw(){await step()},
 async seek(seconds:number){time=seconds;await step()},
 async set(name:string,value:unknown){const result=runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`accelerator-${name}`),value);if(!result.ok)throw Error(JSON.stringify(result.diagnostics));await step()},
 async transport(value:{paused?:boolean;playing?:boolean;sourcePresent?:boolean;analysisActive?:boolean;bpm?:number;energy?:number}){({paused=paused,playing=playing,sourcePresent=sourcePresent,analysisActive=analysisActive,bpm=bpm,energy=energy}=value);await step()},
 async event(kind:typeof event){event=kind;eventId++;await step();event=null},
 async fixture(notes:Parameters<typeof melodicFixture>[0]){artifact=await melodicFixture(notes);artifact={...artifact,revision:`fixture-${++sequence}`};bindMelodicArtifact(artifact,track,track);await step()},
 async source(next:string){track=next;clearMelodicBinding();await step()},
 async reenter(){const saved=runtime.getParameterState().serialize();runtime.dispose();const result=create(saved);if(!result.runtime)throw Error(JSON.stringify(result.error));runtime=result.runtime;resize();runtime.start();await step()},
 snapshot:()=>({modules:runtime.getModuleRuntimeSnapshot(),effects:runtime.getEffectRuntimeSnapshot(),render:runtime.getRenderGraphExecutorSnapshot(),camera:runtime.getCameraRuntimeSnapshot().camera,saved:runtime.getParameterState().serialize(),audio:runtime.getAudioIntelligenceFrame(),resources:runtime.getResourceManagerSnapshot()}),
 capture:()=>{const next=callback;if(next)next(stamp);return canvas.toDataURL('image/png')},
 async transcribe(){
  artifact=await new Promise<MelodicArtifact>((resolve,reject)=>{
   const worker=new Worker(new URL('../../features/musicIntelligence/melodic/melodic.worker.ts',import.meta.url),{type:'module'})
   const timer=setTimeout(()=>{worker.terminate();reject(Error('Melodic worker timed out'))},60000)
   worker.onmessage=({data}:MessageEvent<MelodicWorkerResponse>)=>{if('result'in data||'error'in data){clearTimeout(timer);worker.terminate();if('error'in data)reject(Error(data.error));else resolve(data.result)}}
   worker.onerror=e=>{clearTimeout(timer);worker.terminate();reject(Error(e.message))}
   const pcm=melodicSyntheticPcm();worker.postMessage({jobId:1,trackId:track,scope:'accelerator-review',modelUrl:new URL(`${import.meta.env.BASE_URL}models/melodic/nmp.onnx`,document.baseURI).href,force:false,channels:[pcm],sampleRate:22050,durationSec:4},[pcm.buffer])
  });bindMelodicArtifact(artifact,track,track);await step();return artifact
 },
 dispose(){runtime.dispose();clearMelodicBinding();return runtime.getResourceManagerSnapshot()},
}})
