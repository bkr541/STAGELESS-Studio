import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { AudioEngineProvider,useSharedAudio } from '../../context/AudioEngineContext'
import { Cinema2Stage } from '../../components/vyzualz/react/Cinema2Stage'
import { CINEMA2_ACCELERATOR_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2AcceleratorPreset'
import type { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { useMelodicStore } from '../../features/musicIntelligence/melodic/scheduling'
import { AudioFeatureBus } from '../../features/musicIntelligence/AudioFeatureBus'
import { melodicFixtureWav,melodicSyntheticPcm } from '../fixtures/melodic/synthetic'
import { NotificationPageProvider } from '../../stores/notificationStore'
let runtime:Cinema2Runtime|null=null
function Harness(){
 const engine=useSharedAudio()
 useEffect(()=>{Object.assign(window,{acceleratorLoaded:{
  load:()=>engine.addTracks([new File([melodicFixtureWav(melodicSyntheticPcm())],'generated-pitched-notes.wav',{type:'audio/wav'})]),
  play:()=>engine.play(),pause:()=>engine.pause(),seek:(time:number)=>engine.seek(time),
  snapshot:()=>({base:engine.currentAnalysisStatus,playing:engine.isPlaying,time:engine.getCurrentTime(),melodic:useMelodicStore.getState(),bus:AudioFeatureBus.getFrame().melodic,modules:runtime?.getModuleRuntimeSnapshot(),render:runtime?.getRenderGraphExecutorSnapshot()}),
 }})},[engine])
 return <NotificationPageProvider value="react"><Cinema2Stage presetId={CINEMA2_ACCELERATOR_PRESET_ID} isPlaying={engine.isPlaying} analysisActive={engine.analysisActive} isPaused={!!engine.currentTrackId&&!engine.isPlaying} analyser={engine.analyserMaster} audioIntelligenceTrackId={engine.currentTrackId} activeAudioTrackId={engine.currentAudioTrackId} getAudioTime={engine.getCurrentTime} onRuntimeReady={value=>{runtime=value}} /></NotificationPageProvider>
}
createRoot(document.getElementById('root')!).render(<AudioEngineProvider><Harness/></AudioEngineProvider>)
