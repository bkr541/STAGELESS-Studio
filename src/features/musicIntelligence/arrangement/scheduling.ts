import { useEffect } from 'react'
import { create } from 'zustand'
import { useMotifStore } from '../motif/scheduling'
import { ARRANGEMENT_VERSION, type ArrangementArtifact } from './types'
import { publishArrangement } from './runtime'
import { baseAnalysisRevision } from './analyzeArrangement'
import { readArrangement, validArrangement, writeArrangement } from './storage'
export const useArrangementStore = create<{ retry: number; status: 'pending' | 'complete' | 'unavailable' | 'failed'; result: ArrangementArtifact | null; error: string | null }>(() => ({ retry: 0, status: 'unavailable', result: null, error: null }))
export const retryArrangementAnalysis = () => useArrangementStore.setState(s => ({retry:s.retry+1}))
export function useArrangementScheduling() {
  const retry = useArrangementStore(s => s.retry)
  const input = useMotifStore(s => s.input), motif = useMotifStore(s => s.result)
  useEffect(() => {
    let cancelled = false, worker: Worker | null = null
    publishArrangement(null); useArrangementStore.setState({ result: null, status: motif ? 'pending' : 'unavailable', error: null })
    if (!input || !motif || input.revision !== motif.revision || input.trackId !== motif.trackId) return
    const complete = (result: ArrangementArtifact) => {
      if (cancelled) return
      if (!validArrangement(result) || result.motifRevision !== input.revision || result.trackId !== input.trackId) throw new Error('Invalid/stale arrangement artifact.')
      publishArrangement(result); useArrangementStore.setState({ result, status: 'complete', error: null }); worker?.terminate()
    }
    const fail = (error: unknown) => { if (!cancelled) { useArrangementStore.setState({ result: null, status: 'failed', error: String(error) }); publishArrangement(null) } worker?.terminate() }
    void (async () => {
      const cached = await readArrangement(`${motif.revision}:${ARRANGEMENT_VERSION}`)
      if (cancelled) return
      // Saved arrangements are shared by identical audio, so bind them to this track and this analysis.
      if (cached) { complete({ ...cached, trackId: input.trackId, baseAnalysisRevision: baseAnalysisRevision(input) }); return }
      worker = new Worker(new URL('./arrangement.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = event => {
        if (cancelled) return
        try { if (event.data.error) { fail(event.data.error); return }; complete(event.data.result); void writeArrangement(event.data.result).then(saved => { if (!saved && !cancelled) useArrangementStore.setState({ error: 'Arrangement persistence unavailable; this session remains usable.' }) }) } catch (error) { fail(error) }
      }
      worker.onerror = e => fail(e.message)
      worker.postMessage({ input, motif })
    })().catch(fail)
    return () => { cancelled = true; worker?.terminate(); publishArrangement(null) }
  }, [input, motif, retry])
}
