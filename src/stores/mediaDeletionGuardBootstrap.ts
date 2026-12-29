import { createPixGridDeckMediaDeletionGuard } from '../components/vyzualz/react/pixGrid/PixGridDeckMediaDeletion'
import { registerMediaDeletionGuard } from './mediaStore'
import { cinema2MediaDeletionGuard } from './cinema2MediaDeletion'
import { libraryMediaDeletionGuard } from './libraryMediaDeletion'
import { composeMediaDeletionGuards } from './mediaDeletionGuards'
import { useReactStore } from './reactStore'

// Media Manager can be reached before the lazy React/Show Manager workspaces.
// Register the project-aware guard from the eager application entry path so a
// canonical media deletion can never bypass persisted authoring references.
const pixGridDeckGuard = createPixGridDeckMediaDeletionGuard(() => useReactStore.getState())

registerMediaDeletionGuard(composeMediaDeletionGuards(
  pixGridDeckGuard,
  cinema2MediaDeletionGuard,
  libraryMediaDeletionGuard,
))
