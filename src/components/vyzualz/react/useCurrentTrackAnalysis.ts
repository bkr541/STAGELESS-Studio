import { useMemo } from 'react'
import { useSharedAudio } from '../../../context/AudioEngineContext'
import { resolvePositiveDuration } from '../../../features/timeline/timelineViewport'
import { adaptMIAnalysis, resolveTrackSections } from '../../../features/trackIntelligence/trackMapAdapter'
import { useReactStore } from '../../../stores/reactStore'

/**
 * The loaded track's analysis exactly as the Track Map, the Track Timeline and Show Director read it.
 *
 * - `effectiveTrackAnalysis` is the saved analysis with any manual BPM override applied to the grid.
 * - `resolvedTrackSections` is the track's sections with the user's own sections merged in and removed ones left out.
 *
 * React view and the Inspector's Analysis tab both call this, so a change here shows in both.
 */
export function useCurrentTrackAnalysis() {
  const engine = useSharedAudio()
  const manualTrackSectionsByTrackId = useReactStore(state => state.manualTrackSectionsByTrackId)
  const suppressedAutoSectionsByTrackId = useReactStore(state => state.suppressedAutoSectionsByTrackId)
  const { currentTrackId, currentAnalysis, currentEffectiveBeatGrid, currentEffectiveBpm } = engine
  // Timeline math needs a finite positive duration; a new or decoding track can briefly report 0.
  const durationSec = resolvePositiveDuration(engine.duration, 180)

  const effectiveTrackAnalysis = useMemo(() => {
    if (!currentAnalysis || !currentEffectiveBeatGrid || currentEffectiveBpm == null || currentEffectiveBpm <= 0) return currentAnalysis
    return {
      ...currentAnalysis,
      bpmUsedForGrid: currentEffectiveBpm,
      beatGridOffsetSec: currentEffectiveBeatGrid[0]?.timeSec ?? currentAnalysis.beatGridOffsetSec,
      beatGrid: currentEffectiveBeatGrid,
      downbeats: currentEffectiveBeatGrid.filter(marker => marker.isDownbeat),
    }
  }, [currentAnalysis, currentEffectiveBeatGrid, currentEffectiveBpm])

  const resolvedTrackSections = useMemo(() => resolveTrackSections({
    analyzedSections: currentAnalysis ? adaptMIAnalysis(currentAnalysis) : [],
    manualSections: currentTrackId ? (manualTrackSectionsByTrackId[currentTrackId] ?? []) : [],
    durationSec,
    suppressedIds: currentTrackId ? (suppressedAutoSectionsByTrackId[currentTrackId] ?? []) : [],
  }), [currentTrackId, currentAnalysis, manualTrackSectionsByTrackId, suppressedAutoSectionsByTrackId, durationSec])

  return { effectiveTrackAnalysis, resolvedTrackSections }
}
