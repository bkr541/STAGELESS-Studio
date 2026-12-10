import { noticeObject } from '../../lib/noticeIdentity'
import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { DrawerNotice } from '../../components/vyzualz/shared/DrawerNotice'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import { REKORDBOX_IMPORT_STEPS, attachRekordboxLibraryListeners, useRekordboxLibraryStore } from './rekordboxLibraryStore'

/**
 * Offers to sync when a USB that is already in the library is plugged in with a newer Rekordbox export. It never starts
 * a sync on its own. Listed in the page's Notifications drawer, with the sync's progress and result while it runs.
 */
export function RekordboxSyncPrompt() {
  const { pendingChange, phase, stage, completed, total, error } = useRekordboxLibraryStore(useShallow(state => ({
    pendingChange: state.pendingChange,
    phase: state.phase,
    stage: state.stage,
    completed: state.completed,
    total: state.total,
    error: state.error,
  })))

  useEffect(() => { attachRekordboxLibraryListeners() }, [])

  if (phase === 'running') {
    const step = REKORDBOX_IMPORT_STEPS.find(entry => entry.stage === stage)
    return (
      <DrawerNotice tone="info" role="status" title="Syncing your Rekordbox library">
        {step ? step.label : 'Finishing'}{total > 0 && (stage === 'parsing' || stage === 'uploading') ? ` · ${completed.toLocaleString()} / ${total.toLocaleString()}` : ''}
      </DrawerNotice>
    )
  }
  if (!pendingChange) return null
  return (
    <>
      {phase === 'failed' && error && (
        <DrawerNotice tone="error" role="alert" title="Rekordbox sync failed" subject={noticeObject('Rekordbox library', pendingChange.rootName, pendingChange.rootPath)}>{error}</DrawerNotice>
      )}
      <DrawerNotice
        tone="info"
        role="status"
        title={`${pendingChange.rootName} has a newer Rekordbox export`}
        onDismiss={() => useRekordboxLibraryStore.getState().dismissChange()}
        dismissLabel="Not now"
        action={<IconChipButton tone="primary" icon={<AppIcon kind="sync" size={16} color="currentColor" />} onClick={() => void useRekordboxLibraryStore.getState().runImport(pendingChange.rootPath)}>Sync now</IconChipButton>}
      >
        Sync to bring new and changed tracks and playlists into your STAGELESS library.
      </DrawerNotice>
    </>
  )
}
