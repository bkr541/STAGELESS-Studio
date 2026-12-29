import type { MusicIntelligenceFrame, TrackIntelligenceAnalysis } from '../../../../features/musicIntelligence'

/** The tempo PIX GRID keeps while its BPM Sync is off. */
export const PIX_GRID_FIXED_BPM = 120

const fixedAnalyses = new WeakMap<TrackIntelligenceAnalysis, TrackIntelligenceAnalysis>()

/**
 * The tempo information PIX GRID builds its musical context from. With BPM Sync off the track's tempo and beat grid are
 * replaced by a steady grid; sections, levels and hits still come from the track.
 */
export function resolvePixGridTempoSource(
  bpmSync: boolean,
  frame: MusicIntelligenceFrame,
  analysis: TrackIntelligenceAnalysis | null,
): { frame: MusicIntelligenceFrame; analysis: TrackIntelligenceAnalysis | null } {
  if (bpmSync) return { frame, analysis }
  let fixed = analysis && fixedAnalyses.get(analysis)
  if (analysis && !fixed) {
    fixed = { ...analysis, bpm: PIX_GRID_FIXED_BPM, bpmUsedForGrid: PIX_GRID_FIXED_BPM, beatGrid: [], beatGridOffsetSec: 0 }
    fixedAnalyses.set(analysis, fixed)
  }
  return { frame: { ...frame, rhythm: { ...frame.rhythm, bpm: PIX_GRID_FIXED_BPM } }, analysis: fixed ?? null }
}
