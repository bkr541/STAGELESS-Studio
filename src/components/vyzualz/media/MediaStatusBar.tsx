import { noticeObject } from '../../../lib/noticeIdentity'
import { useShallow } from 'zustand/react/shallow'
import { useMediaStore } from '../../../stores/mediaStore'
import type { MediaMutationOperation, MediaUploadCleanupState } from '../../../stores/mediaStore'
import { useAudioStore } from '../../../stores/audioStore'
import { DrawerNotice } from '../shared/DrawerNotice'
import { IconChipButton } from '../react/controls/IconChipButton'

export function MediaStatusBar({ includeAudio = false }: { includeAudio?: boolean }) {
  const {
    items = [],
    collections = [],
    loading,
    loadError,
    deleteError,
    authRequired,
    storageAvailable,
    clearLoadError,
    clearDeleteError,
    mutationStates = {},
    collectionOrderMutations = {},
    deletionStates = {},
    uploadCleanupStates = {},
    retryMediaMutation,
    reapplyMediaMutation,
    clearMediaMutation,
    retryCollectionReorder,
    clearCollectionReorderError,
    retryDeletion,
    retryUploadCleanup,
  } = useMediaStore(useShallow(state => ({
    items: state.items,
    collections: state.collections,
    loading: state.loading,
    loadError: state.loadError,
    deleteError: state.deleteError,
    authRequired: state.authRequired,
    storageAvailable: state.storageAvailable,
    clearLoadError: state.clearLoadError,
    clearDeleteError: state.clearDeleteError,
    mutationStates: state.mutationStates,
    collectionOrderMutations: state.collectionOrderMutations,
    deletionStates: state.deletionStates,
    uploadCleanupStates: state.uploadCleanupStates,
    retryMediaMutation: state.retryMediaMutation,
    reapplyMediaMutation: state.reapplyMediaMutation,
    clearMediaMutation: state.clearMediaMutation,
    retryCollectionReorder: state.retryCollectionReorder,
    clearCollectionReorderError: state.clearCollectionReorderError,
    retryDeletion: state.retryDeletion,
    retryUploadCleanup: state.retryUploadCleanup,
  })))
  const audioError = useAudioStore(state => state.loadError)
  const clearAudioError = useAudioStore(state => state.clearError)

  const operationLabels: Record<MediaMutationOperation, string> = {
    edit: 'Media edit',
    role: 'Role update',
    favorite: 'Favorite update',
    tags: 'Tag update',
    'add-to-collection': 'Add to collection',
    'remove-from-collection': 'Remove from collection',
    metadata: 'Metadata update',
  }
  const mutationFailure = Object.values(mutationStates)
    .filter(state => state.status !== 'pending')
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const reorderFailure = Object.values(collectionOrderMutations)
    .filter(state => state.status !== 'pending')
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const deletionState = Object.values(deletionStates)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const uploadCleanupState = Object.values(uploadCleanupStates)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]

  if (loading) return (
    <DrawerNotice tone="info" role="status" title="Media library refresh">
      Reloading media library…
    </DrawerNotice>
  )

  if (!storageAvailable) return (
    <DrawerNotice tone="warning" role="status" title="Cloud storage unavailable">
      Storage not configured — files are local only
    </DrawerNotice>
  )

  if (mutationFailure) return (
    <DrawerNotice
      tone={mutationFailure.status === 'conflict' ? 'warning' : 'error'}
      role="alert"
      title={`${operationLabels[mutationFailure.operation]} needs attention`} subject={noticeObject('Media', mutationFailure.attempted.title || items.find(item => item.id === mutationFailure.itemId)?.title || items.find(item => item.id === mutationFailure.itemId)?.name, mutationFailure.itemId)}
      onDismiss={() => clearMediaMutation(mutationFailure.itemId, mutationFailure.operation)}
    >
      {operationLabels[mutationFailure.operation]}: {mutationFailure.message}{' '}
      <IconChipButton
        onClick={() => { void (mutationFailure.status === 'conflict'
          ? reapplyMediaMutation(mutationFailure.itemId, mutationFailure.operation)
          : retryMediaMutation(mutationFailure.itemId, mutationFailure.operation)) }}
      >
        {mutationFailure.status === 'conflict' ? 'Reapply' : 'Retry'}
      </IconChipButton>
    </DrawerNotice>
  )

  if (reorderFailure) return (
    <DrawerNotice
      tone={reorderFailure.status === 'conflict' ? 'warning' : 'error'}
      role="alert"
      title="Collection order needs attention" subject={noticeObject('Collection', collections.find(item => item.id === reorderFailure.collectionId)?.name, reorderFailure.collectionId)}
      onDismiss={() => clearCollectionReorderError(reorderFailure.collectionId)}
    >
      Collection order: {reorderFailure.message}{' '}
      <IconChipButton onClick={() => { void retryCollectionReorder(reorderFailure.collectionId) }}>Retry</IconChipButton>
    </DrawerNotice>
  )

  if (uploadCleanupState) {
    const notice = describeUploadCleanup(uploadCleanupState)
    return (
      <DrawerNotice tone={notice.tone} role="alert" title="Interrupted upload needs cleanup">
        {notice.body}{' '}
        <IconChipButton
          disabled={uploadCleanupState.retrying === true}
          onClick={() => { void retryUploadCleanup(uploadCleanupState.jobId) }}
        >
          {uploadCleanupState.retrying ? 'Retrying…' : 'Retry cleanup'}
        </IconChipButton>
      </DrawerNotice>
    )
  }

  if (deletionState) return (
    <DrawerNotice tone={deletionState.status === 'failed' ? 'error' : 'info'} role="status" title="Media deletion" subject={noticeObject('Media', items.find(item => item.id === deletionState.itemId)?.title || items.find(item => item.id === deletionState.itemId)?.name, deletionState.itemId)}>
      {deletionState.status === 'failed'
        ? `Media deletion cleanup needs attention: ${deletionState.message ?? 'Retry the remaining storage objects.'}`
        : `Deleting media safely (${deletionState.completedPaths.length}/${deletionState.storagePaths.length} objects)…`}
      {deletionState.status === 'failed' && (
        <> <IconChipButton onClick={() => { void retryDeletion(deletionState.itemId) }}>Retry</IconChipButton></>
      )}
    </DrawerNotice>
  )

  if (deleteError) return (
    <DrawerNotice tone="error" role="alert" title="Delete failed" onDismiss={clearDeleteError}>
      Delete failed: {deleteError}
    </DrawerNotice>
  )

  if (includeAudio && audioError) return (
    <DrawerNotice tone="error" role="alert" title="Audio library error" onDismiss={clearAudioError}>
      {audioError}
    </DrawerNotice>
  )

  if (loadError) return (
    <DrawerNotice tone="error" role="alert" title="Media library error" onDismiss={clearLoadError}>
      {loadError}
    </DrawerNotice>
  )

  if (authRequired) return (
    <DrawerNotice tone="info" role="status" title="Cloud sync unavailable">
      Sign in to sync media to cloud
    </DrawerNotice>
  )

  return null
}

/** The message the database stores on every upload while it runs (0024); it is not an error. */
const UNFINISHED_UPLOAD_MESSAGE = 'Upload has not been finalized.'

/** Names the upload (its title or file name, else its start date and file type) and says what state its cleanup is in. */
export function describeUploadCleanup(state: MediaUploadCleanupState): { tone: 'warning' | 'error'; body: string } {
  const extension = state.storagePaths.map(path => /\/original\.([a-z0-9]+)$/i.exec(path)?.[1]).find(Boolean)
  const started = new Date(state.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  const unnamed = `n upload started ${started}${extension ? ` (${extension.toUpperCase()} file)` : ''}`
  const subject = state.displayName ? `“${state.displayName}”` : `A${unnamed}`
  const reason = state.message && state.message !== UNFINISHED_UPLOAD_MESSAGE ? state.message : null
  if (state.retrying) return { tone: 'warning', body: `Cleaning up ${state.displayName ? subject : `a${unnamed}`}…` }
  if (state.status === 'failed') return { tone: 'error', body: `${subject} could not be cleaned up: ${reason ?? 'the cleanup did not finish.'}` }
  return { tone: 'warning', body: `${subject} didn't finish uploading${reason ? ` (${reason})` : ''}. Retry cleanup removes anything it left in storage.` }
}
