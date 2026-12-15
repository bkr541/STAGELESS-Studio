/** Development-only native component/worker harness. Not a production entry or alternate audio owner. */
import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { AudioEngineProvider, useSharedAudio } from '../context/AudioEngineContext'
import { TrackTimelineMelodic } from '../components/vyzualz/react/trackTimeline/TrackTimelineMelodic'
import { useMelodicStore } from '../features/musicIntelligence/melodic/scheduling'
import type { MelodicWorkerResponse } from '../features/musicIntelligence/melodic/types'
import { melodicSyntheticPcm, melodicFixtureWav } from './fixtures/melodic/synthetic'
import '../styles/typography.css'
import '../components/vyzualz/react/trackTimeline/trackTimeline.css'
import { setPerformanceCastActive, setPerformanceRecordingActive } from '../lib/performanceTelemetry'
const recordingOwner = Symbol('melodic-policy-test')
function Harness() {
  const engine = useSharedAudio()
  useEffect(() => {
    Object.assign(window, { __melodicHarness: {
      load: () => engine.addTracks([new File([melodicFixtureWav(melodicSyntheticPcm())], 'generated-A2-E4-triad.wav', { type: 'audio/wav' })]),
      state: () => ({ melodic: useMelodicStore.getState(), base: engine.currentAnalysisStatus, trackId: engine.currentTrackId, source: engine.source, time: engine.getCurrentTime(), playing: engine.isPlaying }),
      seek: (time: number) => engine.seek(time), play: () => engine.play(), pause: () => engine.pause(),
      outputActivity: (cast: boolean, recording: boolean) => { setPerformanceCastActive(cast); setPerformanceRecordingActive(recordingOwner, recording) },
      worker: (force = false) => new Promise((resolve, reject) => {
        const worker = new Worker(new URL('../features/musicIntelligence/melodic/melodic.worker.ts', import.meta.url), { type: 'module' })
        const timer = setTimeout(() => { worker.terminate(); reject(new Error('Worker timed out.')) }, 60000)
        worker.onmessage = ({ data }: MessageEvent<MelodicWorkerResponse>) => {
          if ('result' in data || 'error' in data) { clearTimeout(timer); worker.terminate(); if ('error' in data) reject(new Error(data.error)); else resolve(data) }
        }
        worker.onerror = e => { clearTimeout(timer); worker.terminate(); reject(new Error(e.message)) }
        const pcm = melodicSyntheticPcm(); worker.postMessage({ jobId: 1, trackId: 'golden', scope: 'browser-test', modelUrl: new URL(`${import.meta.env.BASE_URL}models/melodic/nmp.onnx`, document.baseURI).href, force, channels: [pcm], sampleRate: 22050, durationSec: 4 }, [pcm.buffer])
      }),
    } })
  }, [engine])
  return <main className="ttv-app"><h1>Audio Intelligence · generated fixture</h1><TrackTimelineMelodic viewport={{ startSec: 0, endSec: 4 }} onSeek={engine.seek} /></main>
}
createRoot(document.getElementById('root')!).render(<AudioEngineProvider><Harness /></AudioEngineProvider>)
