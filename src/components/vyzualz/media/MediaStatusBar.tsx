import { noticeObject } from '../../../lib/noticeIdentity'
import { useShallow } from 'zustand/react/shallow'
import { useMediaStore } from '../../../stores/mediaStore'
import type { MediaMutationOperation, MediaUploadCleanupState } from '../../../stores/mediaStore'
import { useAudioStore } from '../../../stores/audioStore'
import { noticeCause, noticeName } from '../shared/noticeCause'
import { MediaNoticeCard } from './MediaNoticeCard'
import {
  LIBRARY_REFRESHING, SIGNED_OUT, STORAGE_NOT_SET_UP, audioProblemNotice, changeNotSavedNotice, deleteRefusedNotice, deletingNotice,
  libraryProblemNotice, notFullyDeletedNotice, reorderNotSavedNotice, type MediaNotice,
} from './mediaNotices'
import { IconChipButton } from '../react/controls/IconChipButton'

export function MediaStatusBar({ includeAudio = false }: { includeAudio?: boolean }) {
  const {
    items = [],
    collections = [],
    loading,
    loadError,
    deleteError,
    queryError,
    pendingDeletionWarning,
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
    queryError: state.queryError,
    pendingDeletionWarning: state.pendingDeletionWarning,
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

  if (loading) return <MediaNoticeCard role="status" notice={LIBRARY_REFRESHING} />

  if (!storageAvailable) return <MediaNoticeCard role="status" notice={STORAGE_NOT_SET_UP} />

  if (mutationFailure) return (
    <MediaNoticeCard
      notice={changeNotSavedNotice(
        operationLabels[mutationFailure.operation],
        noticeName(mutationFailure.attempted.title || items.find(item => item.id === mutationFailure.itemId)?.title || items.find(item => item.id === mutationFailure.itemId)?.name, 'Media', mutationFailure.itemId),
        mutationFailure.status === 'conflict',
        mutationFailure.message ?? '',
      )}
      onDismiss={() => clearMediaMutation(mutationFailure.itemId, mutationFailure.operation)}
    >
      <IconChipButton
        onClick={() => { void (mutationFailure.status === 'conflict'
          ? reapplyMediaMutation(mutationFailure.itemId, mutationFailure.operation)
          : retryMediaMutation(mutationFailure.itemId, mutationFailure.operation)) }}
      >
        {mutationFailure.status === 'conflict' ? 'Reapply' : 'Retry'}
      </IconChipButton>
    </MediaNoticeCard>
  )

  if (reorderFailure) return (
    <MediaNoticeCard
      notice={reorderNotSavedNotice(reorderFailure.status === 'conflict', reorderFailure.message ?? '')}
      subject={noticeObject('Collection', collections.find(item => item.id === reorderFailure.collectionId)?.name, reorderFailure.collectionId)}
      onDismiss={() => clearCollectionReorderError(reorderFailure.collectionId)}
    >
      <IconChipButton onClick={() => { void retryCollectionReorder(reorderFailure.collectionId) }}>Retry</IconChipButton>
    </MediaNoticeCard>
  )

  if (uploadCleanupState) return (
    <MediaNoticeCard notice={describeUploadCleanup(uploadCleanupState)}>
      <IconChipButton
        disabled={uploadCleanupState.retrying === true}
        onClick={() => { void retryUploadCleanup(uploadCleanupState.jobId) }}
      >
        {uploadCleanupState.retrying ? 'Retrying…' : 'Retry cleanup'}
      </IconChipButton>
    </MediaNoticeCard>
  )

  if (deletionState) {
    const name = noticeName(items.find(item => item.id === deletionState.itemId)?.title || items.find(item => item.id === deletionState.itemId)?.name, 'Media', deletionState.itemId)
    const failed = deletionState.status === 'failed'
    return (
      <MediaNoticeCard role="status" notice={failed ? notFullyDeletedNotice(name, deletionState.message) : deletingNotice(name, deletionState.completedPaths.length, deletionState.storagePaths.length)}>
        {failed && <IconChipButton onClick={() => { void retryDeletion(deletionState.itemId) }}>Retry</IconChipButton>}
      </MediaNoticeCard>
    )
  }

  if (deleteError) return <MediaNoticeCard notice={deleteRefusedNotice(deleteError, Boolean(pendingDeletionWarning))} onDismiss={clearDeleteError} />

  if (includeAudio && audioError) return <MediaNoticeCard notice={audioProblemNotice(audioError)} onDismiss={clearAudioError} />

  if (loadError) return <MediaNoticeCard notice={libraryProblemNotice(loadError, loadError === queryError)} onDismiss={clearLoadError} />

  if (authRequired) return <MediaNoticeCard role="status" notice={SIGNED_OUT} />

  return null
}

/** The message the database stores on every upload while it runs (0024); it is not an error. */
const UNFINISHED_UPLOAD_MESSAGE = 'Upload has not been finalized.'

/** Names the upload (its title or file name, else its start date and file type) and says what state its cleanup is in. */
export function describeUploadCleanup(state: MediaUploadCleanupState): MediaNotice {
  const extension = state.storagePaths.map(path => /\/original\.([a-z0-9]+)$/i.exec(path)?.[1]).find(Boolean)
  const started = new Date(state.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  const unnamed = `upload started ${started}${extension ? ` (${extension.toUpperCase()} file)` : ''}`
  const name = state.displayName ? `“${state.displayName}”` : `The ${unnamed}`
  const reported = state.message && state.message !== UNFINISHED_UPLOAD_MESSAGE ? state.message : null
  if (state.retrying) return { tone: 'warning', title: 'Cleaning up an upload', message: `Removing what ${state.displayName ? name : `the ${unnamed}`} left in storage…` }
  if (state.status === 'failed') {
    return {
      tone: 'error', title: 'An upload could not be cleaned up', reported,
      message: [`${name} is not in your library, and its partial file is still in storage.`, noticeCause(reported), 'Press Retry cleanup.'].filter(Boolean).join(' '),
    }
  }
  return { tone: 'warning', title: 'An upload did not finish', reported, message: `${name} is not in your library. Press Retry cleanup to remove the partial file, then upload it again.` }
}
