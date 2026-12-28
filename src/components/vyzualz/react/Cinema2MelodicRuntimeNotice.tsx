import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import type { MelodicState } from '../../../features/musicIntelligence/melodic/types'
import { useMelodicStore } from '../../../features/musicIntelligence/melodic/scheduling'
import { DrawerNotice } from '../shared/DrawerNotice'

/** Plain wording for someone who has never heard of the analysis behind it: what is missing, and what to do. */
export function cinema2MelodicNotice(state: Pick<MelodicState,'status'|'result'|'trackId'> & { allowDuringPlayback?: boolean }): string|null {
 if(state.result&&(state.status==='complete'||state.status==='partial'))return state.result.notes.length?null:'No clear notes were found in this track, so there are no note effects. The rest of the scene works as normal.'
 if(state.status==='analyzing')return 'STAGELESS is finding the notes in this track. The note effects start when it finishes.'
 if(state.status==='failed')return 'STAGELESS could not find the notes in this track. To try again, open the Track Timeline and press the retry button under Melodic Intelligence.'
 if(state.status==='unavailable'||state.status==='not_analyzed')return state.trackId
  ? 'STAGELESS cannot read the notes in this file. It may be longer than 20 minutes, very large, or a kind of file STAGELESS cannot read.'
  : 'This scene can move and light up with the notes in your music. Load a music file to turn this on. It does not work with Live Input or demo audio.'
 if(state.status==='queued'&&state.allowDuringPlayback)return 'STAGELESS will find the notes in this track once it finishes other work on it and you are not casting or recording.'
 const waiting='STAGELESS has not found the notes in this track yet. It does this while the music is paused and you are not casting or recording.'
 // Matches the card's button below; the button is an icon, so the text has to say what it does.
 return state.status==='queued'&&state.trackId!=null&&state.allowDuringPlayback===false?`${waiting} To let it work while the music plays, press the button on the right. This uses more of your computer's power.`:waiting
}
/** Availability belongs in the existing Notifications drawer; never fabricate notes to fill a silent scene. */
export function Cinema2MelodicRuntimeNotice({runtime}:{runtime:Cinema2Runtime|null}){
 const state=useMelodicStore()
 if(!runtime?.getCompiledPresetPlan().manifest.capabilities?.some(c=>c.id==='audio.melodic'))return null
 const message=cinema2MelodicNotice(state)
 const allowAnalysis=state.status==='queued'&&state.trackId!=null&&!state.allowDuringPlayback
 return message?<DrawerNotice tone="info" title="Note effects" role="status" onOpen={allowAnalysis?()=>useMelodicStore.setState({allowDuringPlayback:true}):undefined} openLabel={allowAnalysis?'Analyze while playing':undefined}>{message}</DrawerNotice>:null
}
