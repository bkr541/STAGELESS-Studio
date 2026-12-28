import { useCallback, useEffect } from 'react'
import { create } from 'zustand'
import { supabase, supabaseConfigured } from '../../lib/supabase'
import {
  loadPresetOrganizations,
  savePresetOrganization,
  type PresetOrganization,
} from './presetOrganizationDb'

interface PresetOrganizationState {
  records: Record<string, PresetOrganization>
  status: 'idle' | 'loading' | 'ready'
  error: string | null
  load(): Promise<void>
  update(presetKey: string, organization: PresetOrganization): Promise<boolean>
}

export const EMPTY_PRESET_ORGANIZATION: PresetOrganization = { tags: [], collectionIds: [] }

export const SCENE_DISPLAY_NAME_MAX = 80

/** What to save for a typed display name: nothing when it is blank or the scene's own name, so the card follows the scene's name again. */
export function normalizeSceneDisplayName(input: string, sceneName: string): string | null {
  const name = input.trim().slice(0, SCENE_DISPLAY_NAME_MAX).trim()
  return name && name !== sceneName ? name : null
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
    if (get().status !== 'idle') return
    set({ status: 'loading', error: null })
    try {
      set({ records: await loadPresetOrganizations(), status: 'ready' })
    } catch (error) {
      set({ status: 'ready', error: error instanceof Error ? error.message : 'Scene organization could not be loaded.' })
    }
  },
  async update(presetKey, organization) {
    const next: PresetOrganization = {
      tags: [...organization.tags], collectionIds: [...organization.collectionIds],
      ...(organization.displayName ? { displayName: organization.displayName } : {}),
    }
    set(state => ({ records: { ...state.records, [presetKey]: next }, error: null }))
    try {
      const saved = await savePresetOrganization(presetKey, next)
      if (!saved) set({ error: 'Sign in to save scene names, tags and collections.' })
      return saved
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Scene details could not be saved.' })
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
