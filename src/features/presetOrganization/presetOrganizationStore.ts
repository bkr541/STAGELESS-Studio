import { useCallback, useEffect } from 'react'
import { create } from 'zustand'
import { supabase, supabaseConfigured } from '../../lib/supabase'
import {
  loadPresetOrganizations,
  savePresetOrganization,
  type PresetOrganization,
} from './presetOrganizationDb'

export interface PresetOrganizationError {
  action: 'load' | 'save'
  /** What the database, network or sign-in actually reported. */
  reason: string
  /** The scene whose save failed. A failed load is not about one scene. */
  sceneName?: string
}

interface PresetOrganizationState {
  records: Record<string, PresetOrganization>
  /** Only `ready` records may be edited: saving over records that never loaded would erase a scene's tags and collections. */
  status: 'idle' | 'loading' | 'ready' | 'failed'
  error: PresetOrganizationError | null
  load(): Promise<void>
  update(presetKey: string, organization: PresetOrganization, sceneName?: string): Promise<boolean>
}

export const EMPTY_PRESET_ORGANIZATION: PresetOrganization = { tags: [], collectionIds: [] }

export const SCENE_DISPLAY_NAME_MAX = 80

/** What to save for a typed display name: nothing when it is blank or the scene's own name, so the card follows the scene's name again. */
export function normalizeSceneDisplayName(input: string, sceneName: string): string | null {
  const name = input.trim().slice(0, SCENE_DISPLAY_NAME_MAX).trim()
  return name && name !== sceneName ? name : null
}

const LOAD_RETRY_DELAYS_MS = [2_000, 10_000, 30_000]

let retryTimer: ReturnType<typeof setTimeout> | undefined
let retries = 0

function cancelRetry() {
  clearTimeout(retryTimer)
  retryTimer = undefined
}

/** Supabase query errors are plain objects, not `Error` instances, so the message is read off whatever was thrown. */
function errorReason(error: unknown): string {
  const message = typeof error === 'string' ? error : (error as { message?: unknown } | null)?.message
  return typeof message === 'string' && message.trim() ? message.trim() : 'No reason was given.'
}

let authSubscribed = false
let loadedUserId: string | null | undefined

/** These records belong to one account: another account signing in (or signing out) reads them again. */
function followSignedInUser() {
  if (authSubscribed || !supabaseConfigured) return
  authSubscribed = true
  supabase.auth.onAuthStateChange((event, session) => {
    const userId = session?.user.id ?? null
    const changed = loadedUserId !== undefined && loadedUserId !== userId
    loadedUserId = userId
    if (!changed && event !== 'SIGNED_OUT') return
    // Reading the database inside this callback can deadlock the auth client, so it waits a turn.
    queueMicrotask(() => {
      cancelRetry()
      retries = 0
      usePresetOrganizationStore.setState({ records: {}, status: 'idle', error: null })
      if (userId) void usePresetOrganizationStore.getState().load()
    })
  })
}

export const usePresetOrganizationStore = create<PresetOrganizationState>((set, get) => ({
  records: {},
  status: 'idle',
  error: null,
  async load() {
    followSignedInUser()
    if (get().status === 'loading' || get().status === 'ready') return
    cancelRetry()
    // A previous failure stays on screen while it is retried, so its notice does not blink.
    set({ status: 'loading' })
    try {
      set({ records: await loadPresetOrganizations(), status: 'ready', error: null })
      retries = 0
    } catch (error) {
      set({ status: 'failed', error: { action: 'load', reason: errorReason(error) } })
      // After the last timed retry, opening a screen that needs these records still tries again.
      if (retries < LOAD_RETRY_DELAYS_MS.length) retryTimer = setTimeout(() => { void get().load() }, LOAD_RETRY_DELAYS_MS[retries++])
    }
  },
  async update(presetKey, organization, sceneName) {
    if (get().status !== 'ready') return false
    const next: PresetOrganization = {
      tags: [...organization.tags], collectionIds: [...organization.collectionIds],
      ...(organization.displayName ? { displayName: organization.displayName } : {}),
    }
    set(state => ({ records: { ...state.records, [presetKey]: next }, error: null }))
    try {
      const saved = await savePresetOrganization(presetKey, next)
      if (!saved) set({ error: { action: 'save', sceneName, reason: 'Sign in to save scene names, tags and collections.' } })
      return saved
    } catch (error) {
      set({ error: { action: 'save', sceneName, reason: errorReason(error) } })
      return false
    }
  },
}))

/**
 * The name each scene card shows: the signed-in user's display name for `<engine>:<scene id>`, else the name passed in. A card with no owning
 * engine keeps the name passed in.
 */
export function useSceneDisplayNames(): (engineId: string | undefined, sceneId: string, name: string) => string {
  const records = usePresetOrganizationStore(state => state.records)
  const load = usePresetOrganizationStore(state => state.load)
  useEffect(() => { void load() }, [load])
  return useCallback((engineId, sceneId, name) => (engineId && records[`${engineId}:${sceneId}`]?.displayName) || name, [records])
}
