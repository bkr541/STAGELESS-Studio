import type { ArrangementArtifact, ArrangementChapter } from '../../../../../features/musicIntelligence/arrangement/types'
export type MusicalRole = 'primary' | 'secondary' | 'accent' | 'atmosphere' | 'camera' | 'impact'
export type MusicalSequence = 'forward' | 'reverse' | 'alternating' | 'opposing' | 'center_out' | 'edges_in' | 'all'
export interface MusicalGestureBinding {
  id: string; role: MusicalRole; targetIds: readonly string[]; targetKind: 'light' | 'node' | 'camera' | 'effect' | 'target'
  lanes: readonly ('low' | 'percussion' | 'tonal')[]; supportedSequences: readonly MusicalSequence[]
  intensityMin: number; intensityMax: number; attackSec: number; releaseSec: number
  blend: 'max' | 'add' | 'multiply' | 'replace'; priority: number; allowRestSuppression: boolean
}
export interface MusicalChoreographyAuthoring {
  version: 1; autoPerformanceParameterId: string; bindings: readonly MusicalGestureBinding[]
  defaultPatternHoldBars: number; beatsPerBar: number
  preferredParentPatternsByRole: Partial<Record<ArrangementChapter['role'], readonly string[]>>
  safeFallback: 'existing-runtime'
  camera?: { id: string; maxDolly: number; maxOrbitDegrees: number }
}
export interface MusicalCue {
  id: string; startSec: number; endSec: number; role: MusicalRole; familyId: string | null; motifId: string | null
  targetIds: string[]; strength: number; source: 'detected_onset' | 'scheduled_subdivision' | 'semantic_impact'; sourceId: string
  bindingId: string; sequence: MusicalSequence
}
export interface MusicalScore {
  authoringVersion: 1; roleBindings: readonly MusicalGestureBinding[]
  camera: { targetId: string; maxDolly: number; maxOrbitDegrees: number; intents: {startSec: number; endSec: number; mode: 'hold' | 'dolly_in' | 'reveal' | 'orbit'; evidence: string}[] } | null
  maxCueDuration: number; version: 'musical-score-1'; revision: string; trackId: string; presetId: string; cues: MusicalCue[]
  patterns: { startSec: number; endSec: number; pattern: string; chapterId: string }[]
  bindings: { familyId: string; role: MusicalRole; bindingId: string; sequence: MusicalSequence }[]
  artifact: ArrangementArtifact
}
export interface MusicalPerformance {
  timeSec: number; revision: string; chapterId: string; role: ArrangementChapter['role']; pattern: string | null
  development: number; targetLevels: Readonly<Record<string, number>>; rest: boolean; restStartSec: number | null
  impact: number; cameraDolly: number; cameraOrbitDegrees: number; activeCueIds: string[]; motifIds: string[]
}
