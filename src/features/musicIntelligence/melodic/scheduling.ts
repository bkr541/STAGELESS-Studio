import { useEffect, useRef, useSyncExternalStore } from 'react'
import { create } from 'zustand'
import type { Track } from '../../../types'
import { getPersistenceAccount } from '../../../lib/accountScopedPersistence'
import { supabase } from '../../../lib/supabase'
import { isPerformanceOutputActive, subscribePerformanceOutputActivity } from '../../../lib/performanceTelemetry'
import { AudioFeatureBus } from '../AudioFeatureBus'
import { musicIntelligenceEngine } from '../MusicIntelligenceEngine'
import { useMotifStore } from '../motif/scheduling'
import { useArrangementStore } from '../arrangement/scheduling'
import { bindMelodicArtifact, clearMelodicBinding } from './runtime'
import { EMPTY_MELODIC_STATE, MelodicScheduler, ownMelodicUploads } from './scheduler'
import type { MelodicState } from './types'
export const useMelodicStore = create<MelodicState & { retry: number; allowDuringPlayback: boolean }>(() => ({ ...EMPTY_MELODIC_STATE, retry: 0, allowDuringPlayback: false }))
export const retryMelodicAnalysis = () => useMelodicStore.setState(s => ({ retry: s.retry + 1 }))
export function useMelodicScheduling(track: Track | null, tracks: readonly Track[], source: string, playing: boolean, getBuffer: (id: string) => AudioBuffer | undefined): MelodicScheduler {
  const accessor = useRef(getBuffer); accessor.current = getBuffer
  const selected = useRef<string | null>(null); selected.current = source === 'file' ? track?.id ?? null : null
  const sourceRef = useRef(source); sourceRef.current = source
  const schedulerRef = useRef<MelodicScheduler | null>(null)
  if (!schedulerRef.current) schedulerRef.current = new MelodicScheduler(state => {
    useMelodicStore.setState(state)
    const frame = AudioFeatureBus.getFrame()
    if (state.result && state.trackId === selected.current && sourceRef.current === 'file' && frame.trackId === state.trackId && frame.sourceId === state.trackId) {
      bindMelodicArtifact(state.result, state.trackId!, state.trackId!)
      musicIntelligenceEngine.refreshMelodicAtCurrentTime()
    }
  })
  const scheduler = schedulerRef.current, retry = useMelodicStore(s => s.retry), allow = useMelodicStore(s => s.allowDuringPlayback)
  const previousRetry = useRef(retry)
  const outputActive = useSyncExternalStore(subscribePerformanceOutputActivity, isPerformanceOutputActive, () => false)
  const motifBusy = useMotifStore(s => s.status === 'pending'), arrangementBusy = useArrangementStore(s => s.status === 'pending')
  const baseBusy = tracks.some(t => t.analysisRuntime.status === 'analyzing' || t.analysisRuntime.status === 'decoding' || t.analysisRuntime.status === 'queued')
  const trackId = track?.id ?? null, ready = track?.analysisRuntime.status === 'complete', candidate = track?.sourceFile ?? track?.url
  useEffect(() => {
    const releaseUploads = ownMelodicUploads(scheduler)
    let scope = getPersistenceAccount() ?? 'local'
    scheduler.setScope(scope)
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { const next = session?.user.id ?? 'local'; if (next !== scope) { scope = next; scheduler.setScope(scope); clearMelodicBinding(); useMelodicStore.setState(EMPTY_MELODIC_STATE) } })
    return () => { releaseUploads(); data.subscription.unsubscribe(); scheduler.dispose(); clearMelodicBinding(); useMelodicStore.setState(EMPTY_MELODIC_STATE) }
  }, [scheduler])
  useEffect(() => {
    clearMelodicBinding()
    musicIntelligenceEngine.refreshMelodicAtCurrentTime()
    scheduler.setSelected(source === 'file' ? trackId : null)
    const force = retry !== previousRetry.current; previousRetry.current = retry
    let cancelled = false
    if (source === 'file' && trackId && ready) queueMicrotask(() => { if (!cancelled) scheduler.enqueue(trackId, () => accessor.current(trackId), force) })
    return () => { cancelled = true; clearMelodicBinding() }
  }, [scheduler, source, trackId, candidate, ready, retry])
  useEffect(() => scheduler.setBlocked(source !== 'file' || outputActive || playing && !allow || baseBusy || motifBusy || arrangementBusy), [scheduler, source, playing, allow, outputActive, baseBusy, motifBusy, arrangementBusy])
  useEffect(() => scheduler.retain(new Set(tracks.map(t => t.id))), [scheduler, tracks])
  return scheduler
}
