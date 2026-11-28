import type { Track } from '../../../types'
import type { TrackIntelligenceAnalysis, TrackSectionMI } from '../types'
import type { MotifInput } from './types'

export function sourceSnapshot(track: Track, analysis: TrackIntelligenceAnalysis, sections: TrackSectionMI[]): MotifInput {
  const curves: MotifInput['curves'] = {}
  for (const group of ['energyCurves', 'spectralCurves'] as const) for (const [key, value] of Object.entries(analysis[group] ?? {})) {
    if (Array.isArray(value)) curves[`${group}.${key}`] = value.filter(p => Number.isFinite(p.timeSec) && Number.isFinite(p.value)).map(p => ({ time: p.timeSec, value: p.value }))
  }
  for (const metric of ['overallTransientDensity', 'lowFrequencyOnsetDensity', 'midFrequencyOnsetDensity', 'highFrequencyOnsetDensity', 'harmonicChange', 'silenceRatio'] as const) {
    curves[`barFeatures.${metric}`] = (analysis.barFeatures ?? []).filter(b => Number.isFinite(b.startSec) && Number.isFinite(b[metric])).map(b => ({ time: b.startSec, value: b[metric] }))
  }
  const seed = track.importedAnalysisSeed, source = analysis.rekordboxSourceData
  return {
    trackId: track.id, revision: '', durationSec: analysis.durationMs / 1000, analysis, sections,
    gridStale: track.analysisRuntime.gridStale || analysis.gridStale || false,
    effectiveGrid: track.analysisRuntime.effectiveBeatGrid ?? analysis.beatGrid,
    effectiveBpm: track.analysisRuntime.bpmOverride ?? analysis.bpmUsedForGrid ?? analysis.bpm,
    originalGrid: seed?.beatGrid ?? [],
    phrases: track.importedRekordboxPhrases?.length ? track.importedRekordboxPhrases : seed?.rekordboxPhrases?.length ? seed.rekordboxPhrases : source?.phrases ?? [],
    integrity: seed?.rekordboxPssiIntegrity ?? source?.pssiIntegrity, curves,
  }
}
