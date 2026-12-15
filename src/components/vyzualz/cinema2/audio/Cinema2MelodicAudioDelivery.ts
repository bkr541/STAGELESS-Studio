import type { Cinema2AudioIntelligenceFrame } from './Cinema2AudioIntelligenceBridge'
import type { Cinema2TransportFrameState } from '../modules/Cinema2ModuleContracts'

/** Opt-in file-note delivery during pause/seek; realtime analysis activity is not note availability. */
export function selectCinema2MelodicAudio(audio: Readonly<Cinema2AudioIntelligenceFrame> | null, transport: Readonly<Cinema2TransportFrameState>): Readonly<Cinema2AudioIntelligenceFrame> | null {
 const melodic=audio?.melodic?.available?audio.melodic.value:null
 if(!audio||!melodic||!transport.sourcePresent||(!transport.playing&&!transport.paused)||!transport.trackId)return null
 if(audio.upstream.publicationKind==='reset'||melodic.trackId!==transport.trackId||melodic.trackId!==audio.upstream.trackId||melodic.sourceId!==audio.upstream.sourceId)return null
 if(!Number.isFinite(melodic.timeSec)||Math.abs(melodic.timeSec-transport.timeSec)>.25)return null
 return audio
}
