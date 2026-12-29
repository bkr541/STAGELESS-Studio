import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { registerAccountScopedStore, scopeStorageToAccount } from '../../../../lib/accountScopedPersistence'
import { CANVAS_V2_DEFAULT_SCENE_ID, isCanvasV2SceneId, type CanvasV2SceneId } from './CanvasV2Scenes'

/** The Media Bank is one row of the library's four-across grid. */
export const CANVAS_V2_MEDIA_BANK_CAPACITY = 4

export type AddToMediaBankResult = { ok: true } | { ok: false; reason: 'duplicate' | 'full' }

/** Adds `mediaId` to the end of the bank: refused when it is already there or the bank is full. Never mutates `ids`. */
export function addToMediaBankIds(ids: readonly string[], mediaId: string): { result: AddToMediaBankResult; ids: string[] } {
  if (ids.includes(mediaId)) return { result: { ok: false, reason: 'duplicate' }, ids: [...ids] }
  if (ids.length >= CANVAS_V2_MEDIA_BANK_CAPACITY) return { result: { ok: false, reason: 'full' }, ids: [...ids] }
  return { result: { ok: true }, ids: [...ids, mediaId] }
}

/** Why a Media Bank item is not showing: deleted, the library could not be asked, a bad file, or too slow. */
export type CanvasV2MediaProblem = 'missing' | 'unreachable' | 'file' | 'timeout'

export interface CanvasV2State {
  activeSceneId: CanvasV2SceneId
  /** Library media ids in the Media Bank, in the order they were added. */
  mediaBankIds: string[]
  /** What is wrong with bank items right now, by id. Never saved: it is found again on each load. */
  mediaProblems: Record<string, CanvasV2MediaProblem>
  selectScene: (sceneId: CanvasV2SceneId) => void
  addToMediaBank: (mediaId: string) => AddToMediaBankResult
  removeFromMediaBank: (mediaId: string) => void
  setMediaProblem: (mediaId: string, problem: CanvasV2MediaProblem | null) => void
}

export function normalizeCanvasV2Persisted(value: unknown): Pick<CanvasV2State, 'activeSceneId' | 'mediaBankIds'> {
  const raw = (value && typeof value === 'object' ? value : {}) as { activeSceneId?: unknown; mediaBankIds?: unknown }
  const ids = Array.isArray(raw.mediaBankIds)
    ? raw.mediaBankIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : []
  return {
    activeSceneId: isCanvasV2SceneId(raw.activeSceneId) ? raw.activeSceneId : CANVAS_V2_DEFAULT_SCENE_ID,
    mediaBankIds: [...new Set(ids)].slice(0, CANVAS_V2_MEDIA_BANK_CAPACITY),
  }
}

const STORAGE_NAME = 'drmvyz:canvas-v2'

/** Canvas V2's own saved state, per account. It shares nothing with the current CANVAS engine's state. */
export const useCanvasV2Store = create<CanvasV2State>()(
  persist(
    (set, get) => ({
      activeSceneId: CANVAS_V2_DEFAULT_SCENE_ID,
      mediaBankIds: [],
      mediaProblems: {},
      selectScene: activeSceneId => set({ activeSceneId }),
      removeFromMediaBank: mediaId => set({ mediaBankIds: get().mediaBankIds.filter(id => id !== mediaId) }),
      setMediaProblem: (mediaId, problem) => {
        const { [mediaId]: current, ...others } = get().mediaProblems
        if ((current ?? null) === problem) return
        set({ mediaProblems: problem ? { ...others, [mediaId]: problem } : others })
      },
      addToMediaBank: mediaId => {
        const { result, ids } = addToMediaBankIds(get().mediaBankIds, mediaId)
        if (result.ok) set({ mediaBankIds: ids })
        return result
      },
    }),
    {
      name: STORAGE_NAME,
      version: 1,
      storage: scopeStorageToAccount(createJSONStorage(() => localStorage)!),
      partialize: state => ({ activeSceneId: state.activeSceneId, mediaBankIds: state.mediaBankIds }),
      merge: (persisted, current) => ({ ...current, ...normalizeCanvasV2Persisted(persisted) }),
    },
  ),
)

registerAccountScopedStore(STORAGE_NAME, useCanvasV2Store)
