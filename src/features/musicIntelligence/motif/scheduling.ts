import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import type { Track } from '../../../types'
import { adaptMIAnalysis, resolveTrackSections } from '../../trackIntelligence/trackMapAdapter'
import { useReactStore } from '../../../stores/reactStore'
import { MOTIF_VERSION, type MotifInput, type MotifState } from './types'
import { sourceSnapshot } from './sourceSnapshot'
import { readMotif, validMotif, writeMotif } from './storage'
import type { TrackIntelligenceAnalysis, TrackSectionMI } from '../types'

export const useMotifStore = create<MotifState & { input: MotifInput | null; nativeSections: TrackSectionMI[] | null; retry: number }>(() => ({
  trackId: null, revision: '', status: 'not_analyzed', stage: '', progress: 0, result: null, error: null, input: null, nativeSections: null, retry: 0,
}))
export const retryMotifAnalysis = () => useMotifStore.setState(s => ({ retry: s.retry + 1 }))
/** One selected-track job; termination cancels CPU work immediately and publication is generation guarded. */
export function useMotifScheduling(track: Track | null, analysis: TrackIntelligenceAnalysis | null, getBuffer: (id: string) => AudioBuffer | undefined) {
  const manual = useReactStore(s => track ? s.manualTrackSectionsByTrackId[track.id] : undefined)
  const suppressed = useReactStore(s => track ? s.suppressedAutoSectionsByTrackId[track.id] : undefined)
  const retry = useMotifStore(s => s.retry)
  const previousRetry = useRef(retry)
  useEffect(() => {
    const force = retry !== previousRetry.current
    previousRetry.current = retry
    let cancelled = false, worker: Worker | null = null, timer: ReturnType<typeof setTimeout> | undefined
    if (!track || !analysis) { useMotifStore.setState({ trackId: track?.id ?? null, revision: '', input: null, nativeSections: null, result: null, status: 'not_analyzed', stage: '', progress: 0, error: null }); return }
    const publish = (patch: Partial<MotifState>) => { if (!cancelled) useMotifStore.setState(patch) }
    useMotifStore.setState({ trackId: track.id, revision: '', input: null, nativeSections: null, result: null, status: 'pending', stage: 'Preparing source snapshot', progress: 0, error: null })
    const sections: TrackSectionMI[] = resolveTrackSections({
      analyzedSections: adaptMIAnalysis(analysis), manualSections: manual ?? [], suppressedIds: suppressed ?? [], durationSec: analysis.durationMs / 1000,
    }).map(s => ({ ...s, intensity: s.intensity ?? .5, confidence: s.confidence ?? 1, source: s.source === 'auto' ? 'analysis' : s.source === 'imported' ? 'rekordbox' : 'manual' }))
    const input = sourceSnapshot(track, analysis, sections)
    void (async () => {
      const identity = JSON.stringify({ version: MOTIF_VERSION, input, audio: { url: track.sourceFile ? null : track.url, key: track.analysisRuntime.analysisKey, storage: track.storagePath, size: track.sourceFile?.size, modified: track.sourceFile?.lastModified } })
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity))
      input.revision = Array.from(new Uint8Array(hash), v => v.toString(16).padStart(2, '0')).join('')
      if (cancelled) return
      useMotifStore.setState({ input, revision: input.revision })
      const cached = force ? null : await readMotif(input.revision)
      if (cancelled) return
      if (cached) { publish({ result: cached, status: 'complete', stage: 'Cached analysis', progress: 1 }); return }
      worker = new Worker(new URL('./motifAnalysis.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = event => { if (!cancelled && event.data.nativeSections) useMotifStore.setState({ nativeSections: event.data.nativeSections }) }
      worker.postMessage({ input, comparisonOnly: true })
      let attempts = 0
      const start = () => {
        if (cancelled) return
        const buffer = getBuffer(track.id)
        if (!buffer) {
          if (++attempts < 80) { publish({ stage: 'Waiting for decoded audio' }); timer = setTimeout(start, 250); return }
          publish({ status: 'unavailable', stage: 'Source audio unavailable', error: 'Decoded source audio is unavailable. Source comparison remains available.' }); return
        }
        try {
          if (input.durationSec > 1200) { publish({ status: 'unavailable', stage: 'Track exceeds motif analysis limit', error: 'Motif analysis currently supports tracks up to 20 minutes. Source comparison and playback remain available.' }); return }
          if (buffer.length * buffer.numberOfChannels * 4 > 256 * 1024 * 1024) { publish({ status: 'unavailable', stage: 'Source exceeds motif memory budget', error: 'Decoded motif source exceeds the 256 MiB transfer budget. Source comparison and playback remain available.' }); return }
          worker ??= new Worker(new URL('./motifAnalysis.worker.ts', import.meta.url), { type: 'module' })
          worker.onmessage = event => {
            if (cancelled) return
            const { result, error, stage, progress, nativeSections } = event.data
            if (nativeSections) { useMotifStore.setState({ nativeSections }); return }
            if (error) { publish({ status: 'failed', error, stage: 'Motif analysis failed' }); worker?.terminate() }
            else if (result) {
              if (!validMotif(result) || result.trackId !== track.id || result.revision !== input.revision) { publish({ status: 'failed', error: 'Invalid or stale motif result.', stage: 'Motif analysis failed' }); worker?.terminate(); return }
              publish({ result, status: 'complete', progress: 1, stage: 'Analysis ready' }); worker?.terminate()
              void writeMotif(result).then(saved => { if (!saved && !cancelled) publish({ result: { ...result, warnings: [...result.warnings, 'Persistent motif cache unavailable; results are available for this session.'] } }) })
            } else publish({ stage, progress })
          }
          worker.onerror = event => { publish({ status: 'failed', error: event.message || 'Motif worker failed.', stage: 'Motif analysis failed' }); worker?.terminate() }
          const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i).slice())
          worker.postMessage({ input, channels, sampleRate: buffer.sampleRate }, channels.map(c => c.buffer))
        } catch (error) { publish({ status: 'failed', error: error instanceof Error ? error.message : String(error), stage: 'Motif analysis failed' }) }
      }
      start()
    })().catch(error => publish({ status: 'failed', error: String(error), stage: 'Motif analysis failed' }))
    return () => { cancelled = true; if (timer) clearTimeout(timer); worker?.terminate() }
    // The buffer accessor is stable in meaning but recreated with the engine facade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, analysis, manual, suppressed, retry])
}
