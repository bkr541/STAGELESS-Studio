import { create } from 'zustand'
import { isPersistenceAccount, whenPersistenceAccountReady } from '../../lib/accountScopedPersistence'
import { useSectionColorStore } from './sectionColors'
import { readSectionColors, saveSectionColors } from './sectionColorsDb'

/**
 * Keeps Track Section colors the same on every device and session of an account (`user_settings.section_colors`). The colors stay in
 * `useSectionColorStore` (saved locally, so they work offline); this store copies them to and from the account. The copy edited last
 * wins. It reconciles at sign-in, after every edit, and when the window regains focus or the network.
 */
interface SectionColorSyncState {
  currentUserId: string | null
  syncing: boolean
  error: string | null
  initializeForUser(userId: string): Promise<void>
  clearForSignedOut(): void
  sync(): Promise<void>
}

const SAVE_DELAY_MS = 400

let generation = 0
/** True once the account has been read: before that, an edit is not uploaded on its own. */
let accountRead = false
let applyingRemote = false
let saveTimer: ReturnType<typeof setTimeout> | null = null
/** Reconciliations run one at a time, so an older one can never finish after a newer one. */
let queue: Promise<void> = Promise.resolve()

const time = (value: string | null | undefined) => (value ? Date.parse(value) : -1)

function cancelPendingSave(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
}

async function reconcile(userId: string, current: number): Promise<void> {
  const stale = () => current !== generation
  if (!(await whenPersistenceAccountReady(userId)) || stale()) return
  useSectionColorSync.setState({ syncing: true })
  const remote = await readSectionColors(userId)
  if (stale()) return
  // A failed read uploads nothing, so it can never overwrite the account.
  if (remote.error || !isPersistenceAccount(userId)) {
    useSectionColorSync.setState({ syncing: false, error: remote.error })
    return
  }
  accountRead = true
  const { typeColors, names, changedAt } = useSectionColorStore.getState()
  let error: string | null = null
  if (remote.settings && time(remote.settings.changedAt) > time(changedAt)) {
    applyingRemote = true
    try { useSectionColorStore.setState(remote.settings) } finally { applyingRemote = false }
  } else if (changedAt && time(changedAt) > time(remote.settings?.changedAt)) {
    error = (await saveSectionColors(userId, { typeColors, names, changedAt })).error
    if (stale()) return
  }
  useSectionColorSync.setState({ syncing: false, error })
}

export const useSectionColorSync = create<SectionColorSyncState>((set, get) => ({
  currentUserId: null,
  syncing: false,
  error: null,

  async initializeForUser(userId) {
    if (get().currentUserId !== userId) {
      generation += 1
      accountRead = false
      cancelPendingSave()
      set({ currentUserId: userId, syncing: false, error: null })
    }
    await get().sync()
  },

  clearForSignedOut() {
    generation += 1
    accountRead = false
    cancelPendingSave()
    set({ currentUserId: null, syncing: false, error: null })
  },

  sync() {
    const userId = get().currentUserId
    if (!userId) return Promise.resolve()
    const current = generation
    queue = queue.then(() => reconcile(userId, current)).catch(cause => {
      if (current === generation) set({ syncing: false, error: cause instanceof Error ? cause.message : 'Section colors could not be synced.' })
    })
    return queue
  },
}))

useSectionColorStore.subscribe((state, previous) => {
  // A null time is a reset (sign-out or account switch), not an edit.
  if (applyingRemote || !accountRead || !state.changedAt || state.changedAt === previous.changedAt) return
  cancelPendingSave()
  saveTimer = setTimeout(() => {
    saveTimer = null
    void useSectionColorSync.getState().sync()
  }, SAVE_DELAY_MS)
})
