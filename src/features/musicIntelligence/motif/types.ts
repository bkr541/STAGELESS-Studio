import type { BeatMarkerMI, TrackIntelligenceAnalysis, TrackSectionMI } from '../types'
import type { RekordboxPhrase, RekordboxPssiIntegrity } from '../../rekordboxImport/sourceTypes'

export const MOTIF_VERSION = 'v4-native-2'
export interface MotifInput {
  trackId: string
  revision: string
  durationSec: number
  analysis: TrackIntelligenceAnalysis
  sections: TrackSectionMI[]
  effectiveGrid: BeatMarkerMI[]
  effectiveBpm: number | null
  gridStale?: boolean
  originalGrid: BeatMarkerMI[]
  phrases: RekordboxPhrase[]
  integrity?: RekordboxPssiIntegrity | null
  curves: Record<string, { time: number; value: number }[]>
}
export type BoundaryKind = 'edge' | 'pssi' | 'fill' | 'stage' | 'phrase' | 'semantic' | 'stop' | 'supported' | 'acoustic'
export interface MotifBoundaryReason {
  label: string; kind: BoundaryKind; sourceConfidence: number | null; sourceTimeSec?: number; sourceId?: string
}
export interface MotifBoundary { timeSec: number; reasons: MotifBoundaryReason[] }
export interface MotifPassage {
  startSec: number; endSec: number; familyId: string | null
  role: 'recurrence_candidate' | 'unmatched' | 'rest'; durationBeats: number | null
  meanBroadEnergy: number; minWithinFamilySimilarity: number | null
  startBoundaryIndex: number; endBoundaryIndex: number; occurrenceCount?: number
}
export interface MotifSoundEvent {
  /** Compact measured descriptors for ordered arrangement matching; never a stem identity. */
  timbreDescriptor?: number[]; envelopeDescriptor?: number[]
  startSec: number; endSec: number; lane: 'low' | 'percussion' | 'tonal'; familyId: string | null
  midi: number | null; noteLabel: string | null; pitchProminence: number | null
  normalizedPeakLevel: number; prototypeSimilarity: number | null
}
export interface MotifAnalysis {
  schemaVersion: 1; algorithmVersion: string; trackId: string; revision: string; createdAt: string; durationSec: number
  gridReference: { source: 'effective' | 'rekordbox' | 'fallback'; bpm: number | null; confidence: number | null; authoritative: boolean; reason: string }
  boundaries: MotifBoundary[]; passages: MotifPassage[]
  low: MotifSoundEvent[]; percussion: MotifSoundEvent[]; tonal: MotifSoundEvent[]
  nativeSections: TrackSectionMI[]
  stats: { regions: number; matched: number; families: number; rests: number }
  warnings: string[]
}
export interface MotifState {
  trackId: string | null; revision: string; status: 'not_analyzed' | 'pending' | 'complete' | 'failed' | 'unavailable'
  stage: string; progress: number; result: MotifAnalysis | null; error: string | null
}
