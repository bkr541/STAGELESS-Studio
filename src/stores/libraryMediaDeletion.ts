import type { MediaDeletionGuard } from './mediaStore'
import { useReactStore } from './reactStore'
import { useCanvasV2Store } from '../components/vyzualz/react/canvasV2/canvasV2Store'
import { useBrandKitStore } from '../features/personalization/brandKitStore'

/** Removes a deleted library item from everywhere it was placed, only once the deletion has been accepted. */
export const libraryMediaDeletionGuard: MediaDeletionGuard = item => ({
  allowed: true,
  commit: () => {
    useReactStore.getState().removeLibraryMediaReferences(item.id)
    useCanvasV2Store.getState().removeFromMediaBank(item.id)
    if (item.dbId) useBrandKitStore.getState().removeMediaReferences(item.dbId)
  },
})
