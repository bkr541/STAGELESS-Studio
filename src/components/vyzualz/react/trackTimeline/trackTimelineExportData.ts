import { useArrangementStore } from '../../../../features/musicIntelligence/arrangement/scheduling'
import { getMusicalPerformance } from '../../cinema2/choreography/musical/integration'
import { useMotifStore } from '../../../../features/musicIntelligence/motif/scheduling'
import { AudioFeatureBus } from '../../../../features/musicIntelligence/AudioFeatureBus'
import type { TrackIntelligenceAnalysis } from '../../../../features/musicIntelligence/types'
import type { RgbWaveformAnalysis } from '../../../../features/waveform/rgbWaveformTypes'
import type { AudioEngine } from '../../../../hooks/useAudioEngine'
import { useReactStore } from '../../../../stores/reactStore'
import { useVisualStore } from '../../../../stores/visualStore'
import { cueMarkerBelongsToTrack } from '../../../../types/cue'
import type { ReactTrackSection } from '../ReactTypes'
import type { TrackTimelineModel } from './trackTimelineModel'

/** Capture the selected track and transport together before loading the ZIP exporter. */
export function captureTrackTimelineExport({ engine, analysis, rgbWaveform, model, resolvedSections }: {
  engine: AudioEngine
  analysis: TrackIntelligenceAnalysis
  rgbWaveform: RgbWaveformAnalysis
  model: TrackTimelineModel
  resolvedSections: readonly ReactTrackSection[]
}) {
  const track = engine.currentTrack
  const trackAnalysis = engine.currentAnalysis
  if (!track || !trackAnalysis || !rgbWaveform.binCount) throw new Error('Track analysis is unavailable.')
  if (analysis !== trackAnalysis && (analysis.sections !== trackAnalysis.sections || analysis.energyCurves !== trackAnalysis.energyCurves)) throw new Error('The selected track changed before export. Retry after its timeline is ready.')

  const state = useReactStore.getState()
  const frame = AudioFeatureBus.getFrame()
  const frameMatchesTrack = frame.trackId === track.id || frame.sourceId === track.id
  const { raw: _raw, ...playbackFrame } = frame
  const runtime = track.analysisRuntime
  const seed = track.importedAnalysisSeed ?? null
  const externalMetadata = track.externalMetadata ?? null
  const rekordboxSource = trackAnalysis.rekordboxSourceData ?? null
  const nativePhrases = track.importedRekordboxPhrases?.length
    ? track.importedRekordboxPhrases
    : seed?.rekordboxPhrases?.length ? seed.rekordboxPhrases : rekordboxSource?.phrases ?? []

  const motif = useMotifStore.getState()
  const motifMatches = motif.trackId === track.id && motif.input?.analysis === trackAnalysis
  const arrangement = useArrangementStore.getState()
  const arrangementMatches = motifMatches && arrangement.result?.trackId === track.id && arrangement.result.motifRevision === motif.revision
  const musical = getMusicalPerformance()
  const scoreMatches = arrangementMatches && musical?.score.artifact.revision === arrangement.result?.revision
  const effectiveBeats = engine.currentEffectiveBeatGrid ?? analysis.beatGrid
  return {
    arrangementAnalysis: arrangementMatches ? arrangement.result : null,
    arrangementAnalysisState: arrangementMatches ? arrangement.status : 'unavailable',
    musicalChoreography: scoreMatches && musical ? { score: { ...musical.score, artifact: undefined }, performance: musical.performance } : null,
    motifAnalysis: motifMatches ? motif.result : null,
    motifAnalysisState: motifMatches ? motif.status : 'not_analyzed',
    nativeComparisonSections: motifMatches ? motif.result?.nativeSections ?? motif.nativeSections ?? null : null,
    analyzedGrid: { bpm: trackAnalysis.bpmUsedForGrid ?? trackAnalysis.bpm, beatGrid: trackAnalysis.beatGrid, downbeats: trackAnalysis.downbeats },
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    track: {
      title: track.title?.trim() || track.displayName || track.name,
      displayName: track.displayName,
      filename: track.name,
      artist: track.artist?.trim() || externalMetadata?.artist || null,
      durationSec: model.durationSec,
      sampleRate: rgbWaveform.sampleRate,
      channels: model.meta.channels,
      persistedMetadata: track.persistedMetadata ?? null,
      isRekordbox: Boolean(track.isRekordbox || externalMetadata || seed || rekordboxSource),
    },
    transport: {
      positionSec: engine.getCurrentTime(),
      isPlaying: engine.isPlaying,
      effectiveBpm: engine.currentEffectiveBpm,
      analyzedBpm: engine.currentAnalyzedBpm,
      bpmConfidence: engine.currentBpmConfidence,
      bpmSource: engine.currentBpmSource,
      key: engine.currentKey,
      analysisStatus: engine.currentAnalysisStatus,
      runtime: {
        bpmOverride: runtime.bpmOverride,
        bpmOverrideSource: runtime.bpmOverrideSource,
        gridStale: runtime.gridStale,
        bpmReanalysisStatus: runtime.bpmReanalysisStatus,
      },
    },
    trackAnalysis,
    effectiveGrid: {
      bpm: engine.currentEffectiveBpm ?? analysis.bpmUsedForGrid ?? analysis.bpm,
      beatGridOffsetSec: analysis.beatGridOffsetSec,
      source: analysis.musicalGrid?.source ?? null,
      isOverride: engine.currentEffectiveBeatGrid !== null,
      beatGrid: effectiveBeats,
      downbeats: effectiveBeats.filter(beat => beat.isDownbeat),
    },
    rgbWaveform: {
      ...rgbWaveform,
      positivePeaks: Array.from(rgbWaveform.positivePeaks),
      negativePeaks: Array.from(rgbWaveform.negativePeaks),
      rms: Array.from(rgbWaveform.rms),
      lowEnergy: Array.from(rgbWaveform.lowEnergy),
      midEnergy: Array.from(rgbWaveform.midEnergy),
      highEnergy: Array.from(rgbWaveform.highEnergy),
    },
    timeline: model,
    rekordbox: {
      externalMetadata,
      cueMarkers: track.importedCueMarkers ?? [],
      cueRegions: track.importedCueRegions ?? [],
      pssiPhrases: nativePhrases,
      analysisSeed: seed,
      sourceAnalysis: rekordboxSource,
      diagnostics: trackAnalysis.analysisDiagnostics?.rekordbox ?? null,
    },
    trackMap: {
      resolvedSections,
      manualSections: state.manualTrackSectionsByTrackId[track.id] ?? [],
      suppressedSectionIds: state.suppressedAutoSectionsByTrackId[track.id] ?? [],
      manualCueMarkers: useVisualStore.getState().cueMarkers.filter(cue => cueMarkerBelongsToTrack(cue, track.id)),
      presetAutomationCues: state.presetAutomationCuesByTrackId[track.id] ?? [],
      pixGridActionCues: state.pixGridActionCuesByTrackId[track.id] ?? [],
    },
    playbackSnapshot: frameMatchesTrack ? playbackFrame : null,
  }
}

export type TrackTimelineExportData = ReturnType<typeof captureTrackTimelineExport>
