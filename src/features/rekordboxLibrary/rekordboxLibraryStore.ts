import { create } from 'zustand'
import { createLogger } from '../../lib/logger'
import { supabase } from '../../lib/supabase'
import {
  getNativeRekordboxBridge,
  type RekordboxImportStage,
  type RekordboxImportSummary,
  type RekordboxIndexStatus,
  type RekordboxSourceChange,
} from '../rekordboxImport/nativeBridge'
import { deleteRekordboxLibrary, RekordboxImportCancelled, throwIfCancelled, uploadRekordboxImport, type RekordboxCloudCounts } from './rekordboxLibraryCloud'

const log = createLogger('react', 'RekordboxLibrary')

/** The steps Settings shows during an import, in order. */
export const REKORDBOX_IMPORT_STEPS: ReadonlyArray<{ stage: Exclude<RekordboxImportStage, 'complete'>; label: string }> = [
  { stage: 'scanning', label: 'Scanning USB' },
  { stage: 'reading', label: 'Reading Rekordbox library' },
  { stage: 'parsing', label: 'Parsing analysis' },
  { stage: 'uploading', label: 'Importing to your library' },
]

export type RekordboxImportPhase = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled'

interface RekordboxLibraryState {
  status: RekordboxIndexStatus | null
  loadingStatus: boolean
  selecting: boolean
  phase: RekordboxImportPhase
  stage: RekordboxImportStage | null
  completed: number
  total: number
  /** The stage that was running when the import failed. */
  failedStage: RekordboxImportStage | null
  error: string | null
  summary: RekordboxImportSummary | null
  counts: RekordboxCloudCounts | null
  /** Cancel was pressed; the import stops at its next safe point. */
  cancelling: boolean
  deleting: boolean
  /** A synced USB that is mounted with a newer Rekordbox export than the one in the library. */
  pendingChange: RekordboxSourceChange | null
  loadStatus(): Promise<void>
  chooseDirectory(): Promise<void>
  /** Imports the selected USB, or `rootPath` when it is a USB that was synced before (the newer-export prompt). */
  runImport(rootPath?: string | null): Promise<boolean>
  /** Stops a running import at its next safe point (the native read cannot be interrupted; the upload stops before its next batch). */
  cancelImport(): void
  /** Deletes the selected USB's library from the account. Resolves true when it is gone. */
  deleteLibrary(): Promise<boolean>
  dismissChange(): void
}

let listenersAttached = false
let activeImport: AbortController | null = null

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

export const useRekordboxLibraryStore = create<RekordboxLibraryState>((set, get) => ({
  status: null,
  loadingStatus: false,
  selecting: false,
  phase: 'idle',
  stage: null,
  completed: 0,
  total: 0,
  failedStage: null,
  error: null,
  summary: null,
  counts: null,
  cancelling: false,
  deleting: false,
  pendingChange: null,

  async loadStatus() {
    const bridge = getNativeRekordboxBridge()
    if (!bridge?.getIndexStatus) return
    set({ loadingStatus: true })
    try {
      set({ status: await bridge.getIndexStatus() })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : String(error) })
    } finally {
      set({ loadingStatus: false })
    }
  },

  async chooseDirectory() {
    const bridge = getNativeRekordboxBridge()
    if (!bridge?.selectIndexDirectory || get().phase === 'running') return
    set({ selecting: true, error: null })
    try {
      const next = await bridge.selectIndexDirectory()
      if (!next.cancelled) set({ status: next, phase: 'idle', stage: null, summary: null, counts: null, failedStage: null })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : String(error) })
    } finally {
      set({ selecting: false })
    }
  },

  async runImport(rootPath = null) {
    const bridge = getNativeRekordboxBridge()
    if (get().phase === 'running') return false
    if (!bridge?.importLibrary || !bridge.getImportBatch || !bridge.finishImport) {
      set({ phase: 'failed', error: 'Importing a Rekordbox library requires the STAGELESS desktop app.', failedStage: null })
      return false
    }
    const controller = activeImport = new AbortController()
    set({ phase: 'running', stage: 'scanning', completed: 0, total: 0, error: null, failedStage: null, summary: null, counts: null, cancelling: false })
    const userId = await currentUserId()
    if (!userId) {
      set({ phase: 'failed', error: 'Sign in to import your Rekordbox library.', failedStage: 'scanning' })
      return false
    }
    let sessionId: string | null = null
    try {
      const session = await bridge.importLibrary(rootPath)
      sessionId = session.sessionId
      throwIfCancelled(controller.signal)
      set({ summary: session.summary, stage: 'uploading', completed: 0, total: session.summary.trackCount })
      const { counts } = await uploadRekordboxImport({
        session,
        bridge: { getImportBatch: bridge.getImportBatch },
        userId,
        signal: controller.signal,
        onProgress: progress => set({ stage: progress.stage, completed: progress.completed, total: progress.total }),
      })
      const status = await bridge.finishImport(sessionId, { succeeded: true })
      activeImport = null
      set({ phase: 'succeeded', stage: 'complete', counts, status: status ?? get().status, pendingChange: null, cancelling: false })
      log.info('Rekordbox library import completed', { rootName: session.summary.rootName, tracks: session.summary.trackCount, ...counts })
      return true
    } catch (error) {
      activeImport = null
      if (error instanceof RekordboxImportCancelled) {
        set({ phase: 'cancelled', stage: null, cancelling: false, error: null, failedStage: null })
        log.info('Rekordbox library import cancelled', { stage: get().stage })
        if (sessionId) await bridge.finishImport(sessionId, { succeeded: false }).catch(() => null)
        void get().loadStatus()
        return false
      }
      const message = error instanceof Error ? error.message : String(error)
      set({ phase: 'failed', error: message, failedStage: get().stage, cancelling: false })
      log.error('Rekordbox library import failed', { stage: get().stage, error: message })
      if (sessionId) await bridge.finishImport(sessionId, { succeeded: false }).catch(() => null)
      void get().loadStatus()
      return false
    }
  },

  cancelImport() {
    if (get().phase !== 'running' || !activeImport) return
    activeImport.abort()
    set({ cancelling: true })
  },

  async deleteLibrary() {
    const bridge = getNativeRekordboxBridge()
    const status = get().status
    if (get().deleting || get().phase === 'running' || !status?.sourceKey || !status.selectedRootPath) return false
    set({ deleting: true, error: null })
    try {
      const userId = await currentUserId()
      if (!userId) throw new Error('Sign in to delete your Rekordbox library.')
      await deleteRekordboxLibrary({ userId, sourceKey: status.sourceKey })
      const next = await bridge?.forgetLibrary?.(status.selectedRootPath)
      set({ status: next ?? { ...status, cloudSyncedAt: null }, phase: 'idle', stage: null, summary: null, counts: null, pendingChange: null })
      log.info('Rekordbox library deleted', { rootName: status.selectedRootName })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      set({ error: message })
      log.error('Rekordbox library delete failed', { error: message })
      return false
    } finally {
      set({ deleting: false })
    }
  },

  dismissChange() { set({ pendingChange: null }) },
}))

/** Wires native progress and USB-change events into the store once per renderer. Returns a cleanup for tests. */
export function attachRekordboxLibraryListeners(): () => void {
  const bridge = getNativeRekordboxBridge()
  if (listenersAttached || !bridge) return () => undefined
  listenersAttached = true
  const offProgress = bridge.onImportProgress?.(progress => {
    if (useRekordboxLibraryStore.getState().phase !== 'running') return
    useRekordboxLibraryStore.setState({ stage: progress.stage, completed: progress.completed, total: progress.total })
  })
  const offChange = bridge.onSourceChanged?.(change => {
    if (useRekordboxLibraryStore.getState().phase === 'running') return
    useRekordboxLibraryStore.setState({ pendingChange: change })
  })
  void bridge.checkSources?.()
  return () => {
    offProgress?.()
    offChange?.()
    listenersAttached = false
  }
}
