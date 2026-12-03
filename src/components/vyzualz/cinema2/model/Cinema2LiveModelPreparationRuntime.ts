import { supabase } from '../../../../lib/supabase'
import { useModelEditorStore } from '../../../../features/models/state/modelEditorStore'
import { cinema2LiveModelPreparation } from './Cinema2LiveModelPreparation'

/** The authenticated application owns preparation, never an inspector or a preset. */
export function startCinema2LiveModelPreparation(userId: string): () => void {
  const preparation = cinema2LiveModelPreparation
  preparation.setAccount(userId)
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user.id !== userId) preparation.setAccount(null)
  })
  const unsubscribe = useModelEditorStore.subscribe((next, previous) => {
    if (next.libraryRevision !== previous.libraryRevision) void preparation.refresh(true)
  })
  const refresh = () => { void preparation.refresh(true) }
  window.addEventListener('focus', refresh)
  window.addEventListener('online', refresh)
  const timer = window.setInterval(() => { void preparation.refresh() }, 30_000)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('focus', refresh)
    window.removeEventListener('online', refresh)
    data.subscription.unsubscribe()
    unsubscribe()
    preparation.setAccount(null)
  }
}
