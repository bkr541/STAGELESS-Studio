import type { NoticeCardTone } from '../react/controls/NoticeCard'
import { noticeCause } from '../shared/noticeCause'

/**
 * The wording of every Media Library and Media Manager problem card. Layout Lab renders from these too, so the study
 * cannot drift from the app. `name` is the item as `noticeName` writes it; `reported` is the recorded message, which the
 * card keeps under Show Details.
 */
export interface MediaNotice {
  tone: NoticeCardTone
  title: string
  message: string
  reported?: string | null
}

const sentences = (...parts: string[]) => parts.filter(Boolean).join(' ')

export const editConflictNotice = (name: string, reported?: string | null): MediaNotice => ({
  tone: 'warning', title: 'This item was changed somewhere else', reported,
  message: `${name} has a newer saved version. Your edits are still in the form. Use the server version, or reapply your edits.`,
})

export const editNotSavedNotice = (name: string, reason?: string | null): MediaNotice => ({
  tone: 'error', title: 'Media changes were not saved', reported: reason,
  message: sentences(`Your edits to ${name} are still in the form.`, noticeCause(reason), 'Then press Retry Save.'),
})

export const cutoutFailedNotice = (name: string, reason: string): MediaNotice => {
  // These two say only that the load failed, which the first sentence already does.
  const cause = /^The image (is unavailable|could not be loaded for editing)\.$/.test(reason) ? '' : noticeCause(reason)
  return { tone: 'error', title: 'Select & Remove could not open', reported: reason, message: sentences(`STAGELESS could not load ${name} for editing.`, cause) }
}

export const EDIT_UNSUPPORTED_TITLE = 'This item cannot be edited'

export const editFailedNotice = (name: string, reason: string, fromBackgroundRemoval = false): MediaNotice => ({
  tone: 'error', title: fromBackgroundRemoval ? 'The background was not removed' : 'Your edit was not saved', reported: reason,
  message: sentences(`${name} was not changed.`, noticeCause(reason)),
})

export const groupNotLoadedNotice = (group: string, reason: string): MediaNotice => ({
  tone: 'error', title: `${group} could not be loaded`, reported: reason, message: sentences(noticeCause(reason), 'Press Retry.'),
})

export const fontsNotLoadedNotice = (reason: string | null): MediaNotice => ({
  tone: 'error', title: 'Your fonts could not be loaded', reported: reason, message: sentences(noticeCause(reason), 'Press Retry.'),
})

export const libraryNotLoadedNotice = (reason: string): MediaNotice => ({
  tone: 'error', title: 'Your media library could not be loaded', reported: reason, message: sentences(noticeCause(reason), 'Press Retry.'),
})

export const downloadFailedNotice = (name: string, reason: string): MediaNotice => ({
  tone: 'error', title: 'Download failed', reported: reason, message: sentences(`${name} was not downloaded.`, noticeCause(reason)),
})

export const changesNotSavedNotice = (kind: 'Media' | 'Track' | 'Font', name: string, reason?: string | null): MediaNotice => ({
  tone: 'error', title: `${kind} changes were not saved`, reported: reason,
  message: sentences(`Your changes to ${name} are still here.`, noticeCause(reason), reason ? 'Then save again.' : 'Save again.'),
})

export const itemNotDeletedNotice = (name: string, reason?: string | null): MediaNotice => ({
  tone: 'error', title: `${name} was not deleted`, reported: reason, message: sentences(noticeCause(reason), 'Try deleting it again.'),
})

export const fontWarningNotice = (name: string, reported: string): MediaNotice => ({
  tone: 'warning', title: 'This font may not display correctly', reported,
  message: `STAGELESS could not read all of ${name}. Try another copy of the font file.`,
})

/** The preview has no file to show: still fetching it, or it could not be fetched. */
export const noSourceNotice = (name: string, fetching: boolean, reason?: string | null): MediaNotice => {
  if (fetching) return { tone: 'info', title: `Opening ${name}`, message: 'Getting the file from storage.' }
  if (!reason) return { tone: 'error', title: `${name} could not be opened`, message: 'STAGELESS has no file to show for this item. Upload it again if this keeps happening.' }
  const cause = /signed media URL/i.test(reason) ? '' : noticeCause(reason)
  return { tone: 'error', title: `${name} could not be opened`, reported: reason, message: sentences('STAGELESS could not get the file from storage.', cause, 'Upload it again if it was removed.') }
}

const reconnecting = (name: string): MediaNotice => ({ tone: 'info', title: `Reconnecting to ${name}`, message: 'Getting a new link to the file.' })

export const videoFailedNotice = (name: string, recovering: boolean): MediaNotice => recovering ? reconnecting(name) : ({
  tone: 'error', title: 'The video could not be played', message: `${name} did not load. Press Retry. If it still fails, upload the file again.`,
})

export const imageFailedNotice = (name: string, recovering: boolean, backgroundRemoved = false): MediaNotice => {
  if (recovering) return reconnecting(name)
  if (backgroundRemoved) return { tone: 'error', title: 'The background-removed preview could not be shown', message: `${name} did not load. Your original image is unchanged.` }
  return { tone: 'error', title: 'The image could not be shown', message: `${name} did not load. Press Retry. If it still fails, upload the file again.` }
}

export const previewStoppedNotice = (name: string, reason: string): MediaNotice => ({
  tone: 'warning', title: 'The live preview stopped', reported: reason,
  message: sentences(`Your edits to ${name} are kept, but they cannot be previewed right now.`, noticeCause(reason)),
})

export const LIBRARY_REFRESHING: MediaNotice = { tone: 'info', title: 'Refreshing your media library', message: 'New and changed files will appear when it finishes.' }

export const STORAGE_NOT_SET_UP: MediaNotice = { tone: 'warning', title: 'Your files are not being saved', message: 'Cloud storage is not set up. Files you add are kept only while STAGELESS is open.' }

export const SIGNED_OUT: MediaNotice = { tone: 'info', title: 'Sign in to back up your media', message: 'Until then, files you add are kept only while STAGELESS is open.' }

export const changeNotSavedNotice = (operation: string, name: string, conflict: boolean, reason: string): MediaNotice => conflict
  ? { tone: 'warning', title: `${name} was changed somewhere else`, reported: reason, message: 'Press Reapply to save your change again.' }
  : { tone: 'error', title: `${operation} was not saved`, reported: reason, message: sentences(`The change to ${name} was not saved.`, noticeCause(reason), 'Press Retry.') }

export const reorderNotSavedNotice = (conflict: boolean, reason: string): MediaNotice => ({
  tone: conflict ? 'warning' : 'error', title: 'The new collection order was not saved', reported: reason,
  message: sentences(conflict ? 'The collection was changed somewhere else.' : noticeCause(reason), 'Press Retry.'),
})

export const deletingNotice = (name: string, removed: number, total: number): MediaNotice => ({
  tone: 'info', title: `Deleting ${name}`, message: `${removed} of ${total} files removed.`,
})

export const notFullyDeletedNotice = (name: string, reported?: string | null): MediaNotice => ({
  tone: 'error', title: `${name} was not fully deleted`, reported, message: 'Some of its files may still be in storage. Press Retry.',
})

/** `deleteError` carries the item in front of the reason (`Media “name”: reason`). `blocked`: STAGELESS itself refused, and the reason says why. */
export const deleteRefusedNotice = (deleteError: string, blocked: boolean): MediaNotice => {
  const parts = /^Media (“.*?”|\S+): ([\s\S]*)$/.exec(deleteError)
  const name = parts ? (parts[1].startsWith('“') ? parts[1] : `Media ${parts[1]}`) : null
  const reason = parts ? parts[2] : deleteError
  return {
    tone: 'error', title: name ? `${name} was not deleted` : 'Media was not deleted', reported: blocked ? null : reason,
    message: blocked ? reason : sentences(noticeCause(reason), 'Try deleting it again.'),
  }
}

/** Store messages that name what failed before the reason (`Collection update failed: reason`). */
const FAILED_STEPS: Record<string, string> = {
  'Track update failed': 'A track was not updated.',
  'Track deletion failed': 'A track was not deleted.',
  'Collections could not be loaded': 'Your collections could not be loaded.',
  'Collections could not be refreshed': 'Your collections could not be refreshed.',
  'Collection creation failed': 'The collection was not created.',
  'Collection update failed': 'The collection was not updated.',
  'Collection deletion failed': 'The collection was not deleted.',
  'Pending cleanup could not be loaded': 'Unfinished uploads and deletions could not be checked.',
}

function storeMessage(message: string): string {
  const parts = /^([^:]+): ([\s\S]+)$/.exec(message)
  const step = parts && FAILED_STEPS[parts[1]]
  return step ? sentences(step, noticeCause(parts![2])) : noticeCause(message)
}

export const audioProblemNotice = (message: string): MediaNotice => ({
  tone: 'error', title: 'Your audio library has a problem', reported: message, message: storeMessage(message),
})

export const libraryProblemNotice = (message: string, loadFailed: boolean): MediaNotice => {
  if (/^Thumbnail failed: |thumbnail could not be generated|generation failed\. Re-select/.test(message)) {
    return { tone: 'error', title: 'A preview image was not created', reported: message, message: 'The file was saved, but its preview image could not be made. Choose the original file again to retry.' }
  }
  return { tone: 'error', title: loadFailed ? 'Your media library could not be loaded' : 'Your media library could not be updated', reported: message, message: storeMessage(message) }
}

export const notCopiedNotice = (name: string, reason: string | null): MediaNotice => {
  const own = reason && /^(This kind of media|This browser cannot copy)/.test(reason)
  return {
    tone: 'warning', title: 'Not copied to the clipboard', reported: own ? null : reason,
    message: sentences(`${name} was not copied.`, own ? reason : 'Click the page, then try again.'),
  }
}
