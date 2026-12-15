import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import type { MelodicState } from '../../../features/musicIntelligence/melodic/types'
import { useMelodicStore } from '../../../features/musicIntelligence/melodic/scheduling'
import { DrawerNotice } from '../shared/DrawerNotice'

export function cinema2MelodicNotice(state: Pick<MelodicState,'status'|'result'>): string|null {
 if(state.result&&(state.status==='complete'||state.status==='partial'))return state.result.notes.length?null:'No pitched notes were detected in this file. The chamber lighting remains available.'
 if(state.status==='analyzing')return 'Melodic Intelligence is analyzing this file. Note cartridges will appear when note analysis is ready.'
 if(state.status==='failed')return 'Note analysis failed. Retry it in Track Timeline > Melodic Intelligence to enable pitched cartridges.'
 if(state.status==='unavailable'||state.status==='not_analyzed')return 'Pitched cartridges require a loaded audio file with completed Melodic Intelligence analysis. Live Input and demo audio do not supply note events.'
 return 'Note analysis is waiting. Pause playback to let it finish, or enable Analyze while playing (uses CPU) in Track Timeline > Melodic Intelligence. Lighting patterns remain available.'
}
/** Availability belongs in the existing Notifications drawer; never fabricate notes to fill a silent scene. */
export function Cinema2MelodicRuntimeNotice({runtime}:{runtime:Cinema2Runtime|null}){
 const state=useMelodicStore()
 if(!runtime?.getCompiledPresetPlan().manifest.capabilities?.some(c=>c.id==='audio.melodic'))return null
 const message=cinema2MelodicNotice(state)
 const allowAnalysis=state.status==='queued'&&state.trackId!=null&&!state.allowDuringPlayback
 return message?<DrawerNotice tone="info" title="Cinema note analysis" role="status" onOpen={allowAnalysis?()=>useMelodicStore.setState({allowDuringPlayback:true}):undefined} openLabel={allowAnalysis?'Analyze while playing':undefined}>{message}</DrawerNotice>:null
}
