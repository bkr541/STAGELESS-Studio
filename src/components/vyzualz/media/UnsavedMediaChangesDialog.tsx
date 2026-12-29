import { useEffect } from 'react'
import { ConfirmDialog } from '../react/controls/ConfirmDialog'
import { selectMediaEditNeedsGuard, useMediaEditStore } from '../../../stores/mediaEditStore'

interface UnsavedMediaChangesDialogProps {
  open: boolean
  /** Stay where you are; edits are kept. */
  onCancel: () => void
  /** Carry on to the requested destination — after Discard, or once a Save has succeeded. */
  onProceed: () => void
}

/**
 * The Media Manager counterpart of UnsavedLyricChangesDialog. It owns the
 * decision, never the navigation: Save only lets the caller proceed once the
 * real save has persisted, and a failed save keeps the dialog (and the edits) open.
 */
export function UnsavedMediaChangesDialog({ open, onCancel, onProceed }: UnsavedMediaChangesDialogProps) {
  const busy = useMediaEditStore(state => state.busy !== 'idle')
  const error = useMediaEditStore(state => state.error)
  // Counts an open Select & Remove with a selection: that is unsaved work too.
  const unsaved = useMediaEditStore(selectMediaEditNeedsGuard)

  // A save that finished (from this dialog, or one that was already running)
  // leaves nothing to lose, so the requested navigation can go ahead.
  useEffect(() => {
    if (open && !unsaved) onProceed()
  }, [open, unsaved, onProceed])

  if (!open) return null
  return (
    <UnsavedMediaChangesView
      busy={busy}
      error={error}
      onCancel={onCancel}
      onDiscard={() => { useMediaEditStore.getState().discard() }}
      onSave={() => { void useMediaEditStore.getState().save() }}
    />
  )
}

/** The dialog's markup. Layout Lab mounts it with placeholder state instead of the media edit store. */
export function UnsavedMediaChangesView({ busy, error, onCancel, onDiscard, onSave }: {
  busy: boolean
  error: string | null
  onCancel: () => void
  /** Discarding leaves nothing to lose, which is what lets the dialog's owner proceed. */
  onDiscard: () => void
  onSave: () => void
}) {
  return (
    <ConfirmDialog
      title="Unsaved changes"
      message="You have unsaved media changes. If you continue, those changes will be lost."
      confirmLabel="Save"
      busyLabel="Saving…"
      busy={busy}
      allowCancelWhileBusy
      danger={false}
      confirmTone="primary"
      secondary={{ label: 'Discard', danger: true, onClick: onDiscard }}
      notice={error ?? undefined}
      noticeTone="error"
      noticeTitle="Save failed"
      onCancel={onCancel}
      onConfirm={onSave}
    />
  )
}
