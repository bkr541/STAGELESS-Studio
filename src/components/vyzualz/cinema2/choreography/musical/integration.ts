import { getArrangementArtifact } from '../../../../../features/musicIntelligence/arrangement/runtime'
import { getArrangementChoreographyEnabled } from '../../../../../lib/arrangementChoreography'
import type { Cinema2ModuleFrameReadContext } from '../../modules/Cinema2ModuleContracts'
import { musicalScore, sampleMusicalScore, validMusicalAuthoring } from './MusicalChoreography'
import type { MusicalChoreographyAuthoring, MusicalPerformance, MusicalScore } from './types'
let active: { score: MusicalScore; performance: MusicalPerformance } | null = null
const listeners = new Set<() => void>()
export const subscribeMusicalPerformance = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const getMusicalPerformance = () => active
export const getMusicalScoreSnapshot = () => active?.score ?? null
export function publishMusicalPerformance(value: typeof active) {
  const changed = value?.score.revision !== active?.score.revision
  active = value
  if (changed) for (const listener of listeners) listener()
}
export function resolveMusicalPerformance(frame: Readonly<Cinema2ModuleFrameReadContext>, authoring: MusicalChoreographyAuthoring | null, presetId: string, enabled: boolean, allowScheduled = frame.transport?.bpmSync !== false) {
  if (!getArrangementChoreographyEnabled() || !enabled || !authoring || !validMusicalAuthoring(authoring) || !frame.transport?.sourcePresent || (!frame.transport.playing && !frame.transport.paused) || !frame.audio?.arrangement) return null
  const artifact = getArrangementArtifact(frame.transport.trackId, frame.audio.upstream.analysisRevision)
  if (!artifact || artifact.revision !== frame.audio.arrangement.revision) return null
  const score = musicalScore(artifact, authoring, presetId), performance = sampleMusicalScore(score, authoring, frame.transport.timeSec, allowScheduled)
  return performance ? { score, performance } : null
}
