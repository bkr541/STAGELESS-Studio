export const MELODIC_SCHEMA_VERSION = 1 as const
export const MELODIC_ALGORITHM_VERSION = 'melodic-2' as const
export type MelodicRole = 'bass' | 'lead' | 'harmony' | 'vocal' | 'other' | 'unknown'
export type MelodicEvidence = 'mix-polyphonic' | 'mix-dominant' | 'low-register-heuristic' | 'isolated-stem'
export interface MelodicNote {
  readonly id: string
  readonly startSec: number
  readonly endSec: number
  readonly midi: number
  readonly strength: number
  readonly pitchConfidence: number | null
  readonly role: MelodicRole
  readonly roleConfidence: number | null
  readonly evidence: MelodicEvidence
  readonly streamId: string
  readonly pitchEvidence?: Readonly<{ method: 'pcm-fundamental-v1'; fundamentalRatio: number; stable: boolean }>
  readonly bends?: readonly { readonly offsetSec: number; readonly cents: number }[]
}
export interface MelodicArtifact {
  schemaVersion: 1
  algorithmVersion: string
  revision: string
  contentKey: string
  createdAt: string
  durationSec: number
  model: { id: string; version: string; sha256: string | null; backend: string; configHash: string }
  mode: 'polyphonic' | 'heuristic' | 'separated'
  streams: readonly { id: string; evidence: MelodicEvidence; stem?: 'bass' | 'vocals' | 'other' }[]
  notes: readonly MelodicNote[]
  coverage: { startSec: number; endSec: number; complete: boolean }
  diagnostics: {
    warningCodes: readonly string[]; rejectedNotes: number; mergedNotes: number; noteCount: number
    processingMs: number; pitchMin: number | null; pitchMax: number | null; roleMethod: string
    truncated: boolean; timingResolutionSec: number | null
  }
}
export type MelodicStatus = 'not_analyzed' | 'queued' | 'analyzing' | 'complete' | 'partial' | 'failed' | 'unavailable' | 'cancelled'
export interface MelodicState {
  trackId: string | null; contentKey: string | null; revision: string | null
  status: MelodicStatus; stage: string | null; progress: number; error: string | null
  result: MelodicArtifact | null; cached: boolean; persistent: boolean
}
export interface MelodicActiveNote extends MelodicNote {
  readonly progress: number; readonly elapsedSec: number; readonly remainingSec: number; readonly currentCents: number | null
}
export interface MelodicBoundaryEvent {
  readonly id: string; readonly noteId: string; readonly type: 'onset' | 'release'
  readonly timeSec: number; readonly midi: number; readonly role: MelodicRole; readonly strength: number
}
export interface MelodicFrame {
  readonly trackId: string; readonly sourceId: string; readonly revision: string; readonly contentKey: string
  readonly timeSec: number; readonly mode: MelodicArtifact['mode']; readonly epoch: number; readonly playing: boolean
  readonly zeroOnsetsEmitted: boolean
  readonly active: readonly MelodicActiveNote[]; readonly recent: readonly MelodicNote[]; readonly upcoming: readonly MelodicNote[]
  readonly events: readonly MelodicBoundaryEvent[]
  readonly window: Readonly<{ historySec: number; lookaheadSec: number; complete: boolean; overflow: boolean }>
  readonly roles: Readonly<Record<MelodicRole, Readonly<{ available: boolean; activeCount: number; dominantMidi: number | null; confidence: number | null }>>>
  readonly polyphony: number; readonly pitchRange: Readonly<{ min: number; max: number }> | null
  readonly discontinuity: boolean; readonly coverageComplete: boolean
}
export interface MelodicWorkerRequest {
  jobId: number; trackId: string; scope: string; modelUrl: string; force?: boolean; channels: Float32Array[]; sampleRate: number; durationSec: number
  sourceSamples?: number; channelCount?: number; streaming?: boolean
}
export interface MelodicPcmChunk { type: 'pcm-chunk'; jobId: number; startSample: number; channels: Float32Array[] }
export type MelodicWorkerResponse =
  | { jobId: number; contentKey: string; stage: 'cache' }
  | { jobId: number; stage: string; progress: number }
  | { jobId: number; result: MelodicArtifact; cached: boolean; persistent: boolean }
  | { jobId: number; error: string }
  | { jobId: number; requestPcm: { startSample: number; endSample: number; channel: number | null } }
