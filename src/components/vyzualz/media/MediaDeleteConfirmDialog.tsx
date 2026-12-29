import { ConfirmDialog } from '../react/controls/ConfirmDialog'

interface MediaDeleteConfirmDialogProps {
  /** Number of media items the pending delete would remove. */
  count: number
  busy?: boolean
  /** PixGrid Decks that cannot survive this deletion. Confirming deletes them and their Scenes too. */
  deletedDeckNames?: readonly string[]
  onCancel: () => void
  onConfirm: () => void
}

/** Media-specific wrapper around the canonical ConfirmDialog — just supplies
 * the count-based title/message so both the library's right-click Delete
 * action and the inspector's Delete Media button stay identical. */
export function MediaDeleteConfirmDialog({ count, busy = false, deletedDeckNames = [], onCancel, onConfirm }: MediaDeleteConfirmDialogProps) {
  const message = count > 1
    ? <>Are you sure you're wanting to delete all <span className="dv-confirm-count-danger">{count}</span> media items?</>
    : "Are you sure you're wanting to delete this media item?"

  return (
    <ConfirmDialog
      title={count > 1 ? 'Delete Media Items' : 'Delete Media Item'}
      message={message}
      notice={<>
        Deleted media will not be available to use within STAGELESS. Anywhere that the deleted media was present will be removed.
        {deletedDeckNames.length > 0 && ` This also deletes ${deletedDeckNames.length === 1 ? 'the PixGrid Deck' : 'the PixGrid Decks'} ${deletedDeckNames.map(name => `“${name}”`).join(', ')} and ${deletedDeckNames.length === 1 ? 'its Scene' : 'their Scenes'}, which cannot keep fewer than two images.`}
      </>}
      busy={busy}
      busyLabel="Deleting…"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  )
}
