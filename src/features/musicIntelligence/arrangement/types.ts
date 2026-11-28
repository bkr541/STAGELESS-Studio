import type { MotifSoundEvent } from '../motif/types'
export const ARRANGEMENT_VERSION = 'ordered-arrangement-1'
export interface ArrangementSound extends MotifSoundEvent { id: string; beat: number | null; passageIndex: number }
export interface ArrangementMotif {
  id: string; lane: ArrangementSound['lane']; soundFamilyIds: string[]
  steps: { familyId: string | null; offsetSec: number; beatOffset: number | null; durationSec: number; pitchMidi: number | null; strength: number }[]
  occurrenceIds: string[]
}
export interface ArrangementOccurrence {
  id: string; motifId: string; lane: ArrangementSound['lane']; startSec: number; endSec: number
  soundEventIds: string[]; similarity: number; relation: 'same' | 'variant'; passageIndex: number
}
export interface ArrangementActivity {
  id: string; familyId: string; lane: ArrangementSound['lane']; startSec: number; endSec: number
  state: 'entry' | 'return'; occurrence: number; eventIds: string[]
}
export interface ArrangementChapter {
  id: string; startSec: number; endSec: number; role: 'intro' | 'groove' | 'build' | 'chorus' | 'drop' | 'contrast' | 'outro' | 'rest'
  source: string; confidence: number | null; passageFamilyId: string | null; development: number; occurrence: number
}
export interface ArrangementArtifact {
  schemaVersion: 1; algorithmVersion: string; revision: string; motifRevision: string; trackId: string
  baseAnalysisRevision: string; createdAt: string; durationSec: number
  sounds: ArrangementSound[]; motifs: ArrangementMotif[]; occurrences: ArrangementOccurrence[]; activity: ArrangementActivity[]
  changes: { id: string; timeSec: number; lane: ArrangementSound['lane']; familyId: string; state: 'entry' | 'return' | 'exit' | 'contrast' }[]
  chapters: ArrangementChapter[]
  rests: { id: string; startSec: number; endSec: number; kind: 'detected_stop' | 'quiet' | 'authored_visual_rest'; confidence: number | null }[]
  impacts: { id: string; timeSec: number; confidence: number; type: string; eligible: boolean }[]
  grid: { timeSec: number; beat: number }[]; gridConfidence: number | null
  diagnostics: string[]
}
export interface ArrangementFrame {
  trackId: string; revision: string; timeSec: number; chapter: ArrangementChapter | null
  activeLayerActivityIds: readonly string[];
  activeMotifIds: readonly string[]; activeOccurrenceIds: readonly string[]; activeRestIds: readonly string[]
  activeSoundEvents: readonly ArrangementSound[]; capability: 'offline'
}
