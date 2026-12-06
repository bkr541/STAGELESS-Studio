import { useMemo, useRef } from 'react'
import { useReactStore } from '../../../stores/reactStore'
import { useRgbWaveformStore } from '../../../features/waveform/rgbWaveformStorage'
import { useSharedAudio } from '../../../context/AudioEngineContext'
import { LIVE_INPUT_DEFAULT_NOISE_GATE, LIVE_INPUT_DEFAULT_SENSITIVITY } from '../../../hooks/useAudioEngine'
import { MusicIntelligenceDiagnosticsPanel } from '../modulation/MusicIntelligenceDiagnosticsPanel'
import { LaserDmxRendererDiagnosticsPanel } from './LaserDmxRendererDiagnosticsPanel'
import { LaserDmxRuntimeCueInspectorPanel } from './LaserDmxRuntimeCueInspectorPanel'
import { SharedPerformanceDiagnosticsPanel } from './SharedPerformanceDiagnosticsPanel'
import { SliderRow } from './ReactControlRows'
import { XyScopeInstrumentIntelligencePanel } from './xyScope/XyScopeInstrumentIntelligencePanel'
import { TrackInfoGrid, useTrackPositionReadout } from './trackTimeline/TrackInfoGrid'
import { buildTrackTimelineModel } from './trackTimeline/trackTimelineModel'
import { useCurrentTrackAnalysis } from './useCurrentTrackAnalysis'

export function ReactAudioPanel() {
  const audio = useSharedAudio()
  const isLaserDmx = useReactStore(state => state.activeReactEngineId === 'laserDmx')
  const isCanvas = useReactStore(state => state.activeReactEngineId === 'canvas')
  const isXyScope = useReactStore(state => state.activeReactEngineId === 'xyScope')
  const liveInputActive = audio.source === 'microphone' && audio.liveInputActive

  // The loaded track's analysis, so this tab shows the same Audio Intelligence as the Track Timeline: the Track section, and the grid, phrase,
  // measurement and structure rows that only the saved analysis can fill. Live Input has no loaded track, so it keeps its live view.
  const { effectiveTrackAnalysis, resolvedTrackSections } = useCurrentTrackAnalysis()
  const track = audio.currentTrack
  const trackAnalysis = liveInputActive ? null : effectiveTrackAnalysis ?? null
  const rgbWaveform = useRgbWaveformStore(state => {
    const key = track?.analysisRuntime.analysisKey
    return key ? state.waveforms[key]?.analysis : undefined
  })
  const filename = track?.displayName ?? track?.name ?? 'Track'
  const channels = track ? audio.getDecodedBuffer(track.id)?.numberOfChannels ?? track.persistedMetadata?.channels ?? null : null
  const effectiveGrid = audio.currentEffectiveBeatGrid
  const trackModel = useMemo(() => (
    trackAnalysis && rgbWaveform
      ? buildTrackTimelineModel({ analysis: trackAnalysis, rgbWaveform, filename, channels, resolvedSections: resolvedTrackSections, effectiveGrid: effectiveGrid ?? trackAnalysis.beatGrid })
      : null
  ), [trackAnalysis, rgbWaveform, filename, channels, resolvedTrackSections, effectiveGrid])
  const positionRef = useRef<HTMLSpanElement>(null)
  useTrackPositionReadout(positionRef, trackModel?.durationSec ?? 0)

  return (
    <div className="rv-audio-analysis-panel">
      {liveInputActive && (
        <section className="rv-ctrl-section" aria-label="Live Input master analysis controls">
          <div className="rv-ctrl-section-label">Live Input Analysis</div>
          <SliderRow
            id="live-input-analysis-sensitivity"
            label="Input Sensitivity"
            value={audio.liveInputSensitivity}
            min={0.25}
            max={4}
            step={0.05}
            resetValue={LIVE_INPUT_DEFAULT_SENSITIVITY}
            onChange={audio.setLiveInputSensitivity}
            description="Shapes the shared analysis signal only; Live Input remains inaudible."
          />
          <SliderRow
            id="live-input-analysis-noise-gate"
            label="Noise Gate"
            value={audio.liveInputNoiseGate}
            min={0}
            max={0.2}
            step={0.005}
            resetValue={LIVE_INPUT_DEFAULT_NOISE_GATE}
            onChange={audio.setLiveInputNoiseGate}
            description="Suppresses low-level room noise before shared realtime feature analysis."
          />
        </section>
      )}
      <MusicIntelligenceDiagnosticsPanel
        liveInputActive={liveInputActive}
        beatGridAnalysis={trackAnalysis}
        beatGridStale={track?.analysisRuntime.gridStale ?? trackAnalysis?.gridStale ?? false}
        headerRowLabel="Track"
        headerRow={trackModel ? (
          <TrackInfoGrid
            model={trackModel}
            trackTitle={track?.title ?? track?.displayName ?? track?.name ?? null}
            artistName={track?.artist ?? track?.externalMetadata?.artist ?? null}
            positionRef={positionRef}
          />
        ) : undefined}
      />
      {isCanvas && <SharedPerformanceDiagnosticsPanel engine="canvas" variant="audioIntelligence" />}
      {isXyScope && <XyScopeInstrumentIntelligencePanel />}
      {isLaserDmx && <SharedPerformanceDiagnosticsPanel engine="laserDmx" label="Shared Core Diagnostics" variant="audioIntelligence" twoColumn />}
      {isLaserDmx && <LaserDmxRuntimeCueInspectorPanel />}
      {isLaserDmx && <LaserDmxRendererDiagnosticsPanel />}
    </div>
  )
}
