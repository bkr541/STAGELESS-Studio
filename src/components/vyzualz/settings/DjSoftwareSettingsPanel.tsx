import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { AppIcon } from '../../shared/icons/AppIcon'
import { DreamVizTextInput } from '../react/controls/DreamVizTextInput'
import { IconChipButton } from '../react/controls/IconChipButton'
import { ConfirmDialog } from '../react/controls/ConfirmDialog'
import { DrawerNotice } from '../shared/DrawerNotice'
import { StatusBadge } from '../react/controls/StatusBadge'
import { SelectRow, type SelectOption } from '../react/ReactControlRows'
import {
  getNativeRekordboxBridge,
  type RekordboxImportStage,
  type RekordboxImportSummary,
  type RekordboxIndexStatus,
  type RekordboxSourceChange,
} from '../../../features/rekordboxImport/nativeBridge'
import type { RekordboxCloudCounts } from '../../../features/rekordboxLibrary/rekordboxLibraryCloud'
import {
  REKORDBOX_IMPORT_STEPS,
  attachRekordboxLibraryListeners,
  useRekordboxLibraryStore,
  type RekordboxImportPhase,
} from '../../../features/rekordboxLibrary/rekordboxLibraryStore'
import { createLogger } from '../../../lib/logger'
import { useNotifyCurrentPage } from '../../../stores/notificationStore'
import type { RekordboxLibraryEntry } from '../../../features/rekordboxLibrary/rekordboxLibraryCloud'
import { REKORDBOX_VERSIONS, readRekordboxVersion, writeRekordboxVersion } from '../../../features/stagelessLink/stagelessLinkSettings'

export type DjSoftware = 'rekordbox' | 'serato' | 'virtualdj' | 'traktor' | 'engine-dj'

const DJ_SOFTWARE_STORAGE_KEY = 'drmvyz.settings.djSoftware.v1'
const djSoftwareLog = createLogger('react', 'DjSoftwareSettings')
const DJ_SOFTWARE_OPTIONS: SelectOption[] = [
  { value: 'rekordbox', label: 'Rekordbox' },
  { value: 'serato', label: 'Serato DJ Pro', description: 'Coming soon' },
  { value: 'virtualdj', label: 'VirtualDJ', description: 'Coming soon' },
  { value: 'traktor', label: 'Traktor Pro', description: 'Coming soon' },
  { value: 'engine-dj', label: 'Engine DJ', description: 'Coming soon' },
]

function readSelectedSoftware(): DjSoftware {
  try {
    const stored = window.localStorage.getItem(DJ_SOFTWARE_STORAGE_KEY)
    if (stored === 'serato' || stored === 'virtualdj' || stored === 'traktor' || stored === 'engine-dj') return stored
  } catch {
    // Keep the production default when storage is unavailable.
  }
  return 'rekordbox'
}

function formatSyncDate(value?: string | null): string {
  if (!value) return 'Not imported yet'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString()
}

export function DjSoftwareSettingsPanel() {
  const [software, setSoftware] = useState<DjSoftware>(readSelectedSoftware)
  const [version, setVersion] = useState<string>(readRekordboxVersion)
  const library = useRekordboxLibraryStore(useShallow(state => ({
    status: state.status,
    loadingStatus: state.loadingStatus,
    selecting: state.selecting,
    phase: state.phase,
    stage: state.stage,
    completed: state.completed,
    total: state.total,
    failedStage: state.failedStage,
    error: state.error,
    summary: state.summary,
    counts: state.counts,
    pendingChange: state.pendingChange,
    cancelling: state.cancelling,
    deleting: state.deleting,
    libraries: state.libraries,
    loadingLibraries: state.loadingLibraries,
  })))
  const bridge = getNativeRekordboxBridge()
  const notify = useNotifyCurrentPage()
  const previousPhase = useRef(library.phase)

  // An import's outcome is reported in the page's Notifications (the header bell), not drawn beside the inputs.
  useEffect(() => {
    const before = previousPhase.current
    previousPhase.current = library.phase
    if (before !== 'running' || library.phase === 'running') return
    const { summary, counts, error, failedStage } = library
    if (library.phase === 'succeeded' && summary && counts) {
      notify({ tone: 'success', title: `${summary.rootName} imported`, message: importResultText(summary, counts) })
      if (summary.warnings.length > 0) {
        notify({ tone: 'warning', title: `${summary.warnings.length.toLocaleString()} import ${summary.warnings.length === 1 ? 'warning' : 'warnings'}`, message: summary.warnings.slice(0, 5).join(' · ') })
      }
    } else if (library.phase === 'failed') {
      const failedStep = REKORDBOX_IMPORT_STEPS.find(step => step.stage === failedStage)
      notify({ tone: 'error', title: failedStep ? `Import failed while ${failedStep.label.toLowerCase()}` : 'Import failed', message: `${error ?? 'Something went wrong.'} Nothing on your USB was changed.` })
    } else if (library.phase === 'cancelled') {
      notify({ tone: 'info', title: 'Import cancelled', message: 'Tracks already uploaded stay in your library. Run the import again to continue; unchanged tracks are skipped.' })
    }
  }, [library, notify])

  useEffect(() => {
    attachRekordboxLibraryListeners()
    void useRekordboxLibraryStore.getState().loadStatus()
    void useRekordboxLibraryStore.getState().loadLibraries()
  }, [])

  const handleSoftwareChange = (value: string) => {
    const next = value as DjSoftware
    setSoftware(next)
    try { window.localStorage.setItem(DJ_SOFTWARE_STORAGE_KEY, next) } catch { /* optional preference */ }
    djSoftwareLog.info('DJ software selected', { software: next })
  }

  const nativeIndexAvailable = Boolean(bridge?.getIndexStatus && bridge.selectIndexDirectory && bridge.importLibrary)

  return (
    <DjSoftwareSettingsView
      software={software}
      onSoftwareChange={handleSoftwareChange}
      version={version}
      onVersionChange={value => { setVersion(value); writeRekordboxVersion(value) }}
      {...library}
      nativeIndexAvailable={nativeIndexAvailable}
      onChooseDirectory={() => void useRekordboxLibraryStore.getState().chooseDirectory()}
      onImport={rootPath => void useRekordboxLibraryStore.getState().runImport(rootPath)}
      onCancelImport={() => useRekordboxLibraryStore.getState().cancelImport()}
      onDeleteLibrary={async library => {
        const deleted = await useRekordboxLibraryStore.getState().deleteLibrary(library.sourceKey)
        if (deleted) notify({ tone: 'success', title: 'Library deleted', message: `${library.name} was removed from your STAGELESS library.` })
        else notify({ tone: 'error', title: 'Library not deleted', message: useRekordboxLibraryStore.getState().error ?? 'Something went wrong.' })
        return deleted
      }}
      onDismissChange={() => useRekordboxLibraryStore.getState().dismissChange()}
    />
  )
}

function stepState(step: RekordboxImportStage, phase: RekordboxImportPhase, stage: RekordboxImportStage | null, failedStage: RekordboxImportStage | null) {
  const order = REKORDBOX_IMPORT_STEPS.map(entry => entry.stage as RekordboxImportStage)
  const index = order.indexOf(step)
  if (phase === 'succeeded') return 'done'
  if (phase === 'failed') {
    const failedIndex = failedStage ? order.indexOf(failedStage) : -1
    return index < failedIndex ? 'done' : index === failedIndex ? 'error' : 'pending'
  }
  const current = stage === 'complete' ? order.length : stage ? order.indexOf(stage) : -1
  return index < current ? 'done' : index === current ? 'active' : 'pending'
}

const STEP_STATE_LABEL = { done: 'Done', active: 'In progress', error: 'Failed', pending: 'Waiting' } as const

/** The import's steps (Scanning → Reading → Parsing → Importing), with counts on the step that has them. */
export function RekordboxImportSteps({ phase, stage, completed, total, failedStage }: {
  phase: RekordboxImportPhase
  stage: RekordboxImportStage | null
  completed: number
  total: number
  failedStage: RekordboxImportStage | null
}) {
  return (
    <ol className="vsm-dj-import-steps" aria-label="Import progress">
      {REKORDBOX_IMPORT_STEPS.map(step => {
        const state = stepState(step.stage, phase, stage, failedStage)
        const counted = state === 'active' && total > 0 && (step.stage === 'parsing' || step.stage === 'uploading')
        const unit = step.stage === 'parsing' ? 'files' : 'tracks'
        return (
          <li key={step.stage} className={`vsm-dj-import-step vsm-dj-import-step--${state}`} aria-current={state === 'active' ? 'step' : undefined}>
            <span className="vsm-dj-import-step-label">{step.label}</span>
            <span className="vsm-dj-import-step-detail">
              {counted
                ? `${completed.toLocaleString()} / ${total.toLocaleString()} ${unit}`
                : state === 'done'
                  ? <span className="vsm-dj-import-step-done" role="img" aria-label="Done"><AppIcon kind="checkCircle" size={14} color="currentColor" /></span>
                  : STEP_STATE_LABEL[state]}
            </span>
            {counted && (
              <span className="vsm-dj-import-step-bar" role="progressbar" aria-label={`${step.label} progress`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
                <span style={{ width: `${Math.min(100, (completed / total) * 100)}%` }} />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function importResultText(summary: RekordboxImportSummary, counts: RekordboxCloudCounts) {
  const tracks = `${summary.trackCount.toLocaleString()} tracks (${counts.added.toLocaleString()} new, ${counts.updated.toLocaleString()} updated, ${counts.unchanged.toLocaleString()} unchanged)`
  return `${tracks} · ${summary.playlistCount.toLocaleString()} playlists · ${summary.cueCount.toLocaleString()} cues · ${summary.waveformCount.toLocaleString()} waveforms`
}

/** The DJ Software tab's markup, driven by props so it can be rendered without the native Rekordbox bridge. */
export function DjSoftwareSettingsView({
  software, onSoftwareChange, version = '7.2.17', onVersionChange = () => undefined, status, loadingStatus, selecting, phase, stage, completed, total, failedStage,
  error, pendingChange, nativeIndexAvailable, cancelling = false, deleting = null, libraries = [], loadingLibraries = false, onChooseDirectory, onImport, onCancelImport = () => undefined,
  onDeleteLibrary = () => undefined, onDismissChange,
}: {
  software: DjSoftware
  onSoftwareChange: (value: string) => void
  version?: string
  onVersionChange?: (value: string) => void
  status: RekordboxIndexStatus | null
  loadingStatus: boolean
  selecting: boolean
  phase: RekordboxImportPhase
  stage: RekordboxImportStage | null
  completed: number
  total: number
  failedStage: RekordboxImportStage | null
  error: string | null
  /** Left over from earlier callers; the result is reported in Notifications, not drawn here. */
  summary?: RekordboxImportSummary | null
  counts?: RekordboxCloudCounts | null
  pendingChange: RekordboxSourceChange | null
  nativeIndexAvailable: boolean
  cancelling?: boolean
  /** Source key of the library being deleted. */
  deleting?: string | null
  /** Every library in the account; listed whether or not its USB is plugged in. */
  libraries?: readonly RekordboxLibraryEntry[]
  loadingLibraries?: boolean
  onChooseDirectory: () => void
  onImport: (rootPath?: string | null) => void
  onCancelImport?: () => void
  onDeleteLibrary?: (library: RekordboxLibraryEntry) => void | Promise<boolean>
  onDismissChange: () => void
}) {
  const rekordboxSelected = software === 'rekordbox'
  const running = phase === 'running'
  const imported = Boolean(status?.cloudSyncedAt)
  const [deleteTarget, setDeleteTarget] = useState<RekordboxLibraryEntry | null>(null)
  const [typedName, setTypedName] = useState('')
  const libraryName = deleteTarget?.name ?? ''

  return (
    <div className="vsm-dj-software">
      <section className="vsm-settings-group">
        <div className="vsm-settings-group-heading">
          <div>
            <h2>DJ Software</h2>
            <p>Select the DJ library provider STAGELESS should use for track metadata.</p>
          </div>
        </div>
        <div className="vsm-dj-provider-control">
          <SelectRow
            id="vsm-dj-software-select-trigger"
            label="Software"
            ariaLabel="DJ Software"
            value={software}
            options={DJ_SOFTWARE_OPTIONS}
            onChange={onSoftwareChange}
          />
          {rekordboxSelected && (
            <SelectRow
              id="vsm-dj-version-select-trigger"
              label="Version"
              ariaLabel="Rekordbox Version"
              value={version}
              options={REKORDBOX_VERSIONS.map(entry => ({ ...entry }))}
              menuSearch
              menuSearchPlaceholder="Search versions…"
              onChange={onVersionChange}
            />
          )}
        </div>
        {!rekordboxSelected && (
          <DrawerNotice title="Integration coming soon" tone="info" role="status">
            This integration is not available yet. Rekordbox is currently the only functional provider.
          </DrawerNotice>
        )}
      </section>

      {rekordboxSelected && (
        <section className="vsm-settings-group" aria-busy={running}>
          <div className="vsm-settings-group-heading">
            <div>
              <h2>Rekordbox Library</h2>
              <p>Import a Rekordbox USB into your STAGELESS library: tracks, playlists, cues, beat grids, phrases and waveforms, linked by their Rekordbox IDs.</p>
            </div>
          </div>

          <div className="vsm-settings-inline-row vsm-dj-directory-row">
            <div className="rv-ctrl-row vsm-dj-directory-control">
              <span className="rv-ctrl-label-cluster">
                <label className="rv-ctrl-label" htmlFor="vsm-dj-directory">Directory</label>
              </span>
              <DreamVizTextInput
                id="vsm-dj-directory"
                value={status?.selectedRootPath ?? ''}
                placeholder="No directory selected"
                title={status?.selectedRootPath ?? undefined}
                readOnly
                tabIndex={-1}
              />
            </div>
            <IconChipButton onClick={onChooseDirectory} disabled={!nativeIndexAvailable || selecting || running || loadingStatus}>
              {selecting ? 'Choosing…' : 'Choose Directory'}
            </IconChipButton>
            {status?.selectedRootPath && (
              <IconChipButton tone="primary" icon={<AppIcon kind="cloudUpload" size={16} color="currentColor" />} onClick={() => onImport(null)} disabled={!nativeIndexAvailable || selecting || running}>
                {running ? 'Importing…' : phase === 'failed' ? 'Try again' : imported ? 'Sync' : 'Import Library'}
              </IconChipButton>
            )}
          </div>

          <div className="vsm-dj-libraries" role="group" aria-label="Imported libraries">
            <span className="rv-ctrl-label">Imported libraries</span>
            {libraries.length === 0 ? (
              <span className="vsm-dj-libraries-empty">{loadingLibraries ? 'Loading…' : 'No library imported yet.'}</span>
            ) : (
              <ul className="vsm-dj-library-list">
                {libraries.map(library => (
                  <li key={library.sourceKey} className="vsm-dj-library-row">
                    <span className="vsm-dj-library-info">
                      <span className="vsm-dj-library-name">{library.name}</span>
                      <span className="vsm-dj-library-detail">
                        {library.trackCount.toLocaleString()} tracks · {library.playlistCount.toLocaleString()} playlists · Last import: {formatSyncDate(library.lastSyncedAt)}
                      </span>
                    </span>
                    <IconChipButton
                      className="dv-icon-chip--danger"
                      icon={<AppIcon kind="delete" size={16} color="currentColor" />}
                      title={`Delete ${library.name}`}
                      aria-label={`Delete ${library.name}`}
                      disabled={running || deleting !== null}
                      onClick={() => { setTypedName(''); setDeleteTarget(library) }}
                    >
                      {`Delete ${library.name}`}
                    </IconChipButton>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!nativeIndexAvailable && !loadingStatus && (
            <DrawerNotice title="Desktop app required" tone="warning" role="status">
              Importing a Rekordbox library requires the STAGELESS desktop app.
            </DrawerNotice>
          )}

          {pendingChange && !running && (
            <DrawerNotice
              title={`${pendingChange.rootName} has a newer Rekordbox export`}
              tone="info"
              role="status"
              onDismiss={onDismissChange}
              dismissLabel="Not now"
            >
              Sync to bring new and changed tracks and playlists into your library.
              <span className="vsm-settings-actions vsm-dj-change-actions">
                <IconChipButton tone="primary" onClick={() => onImport(pendingChange.rootPath)} disabled={!nativeIndexAvailable}>Sync now</IconChipButton>
              </span>
            </DrawerNotice>
          )}

          {error && phase !== 'failed' && (
            <DrawerNotice title="Rekordbox library unavailable" tone="error" role="alert">{error}</DrawerNotice>
          )}

          {status?.selectedRootPath && !running && (
            <div className="vsm-settings-inline-row vsm-dj-index-summary" aria-live="polite">
              <StatusBadge tone={imported ? 'loaded' : 'dirty'}>{imported ? 'In your library' : 'Not imported'}</StatusBadge>
              <span>
                Last import: {formatSyncDate(status.cloudSyncedAt)}
                {imported && <>{' · '}{(status.trackCount ?? 0).toLocaleString()} tracks{' · '}{(status.playlistCount ?? 0).toLocaleString()} playlists</>}
              </span>
            </div>
          )}
        </section>
      )}

      {running && (
        <ConfirmDialog
          title="Importing Rekordbox library"
          message="Keep STAGELESS open until the import finishes. You can cancel it here."
          danger={false}
          dismissible={false}
          hideConfirm
          busy={cancelling}
          busyLabel="Cancelling…"
          cancelLabel={cancelling ? 'Cancelling…' : 'Cancel upload'}
          onCancel={onCancelImport}
          onConfirm={() => undefined}
        >
          <RekordboxImportSteps phase={phase} stage={stage} completed={completed} total={total} failedStage={failedStage} />
        </ConfirmDialog>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Rekordbox library?"
          message={`This removes ${libraryName} and the tracks, playlists, cues, beat grids, phrases and waveforms imported from it from your STAGELESS account. Your USB and Rekordbox are not changed, and the USB does not need to be plugged in. You can import it again later.`}
          confirmLabel="Delete Library"
          busyLabel="Deleting…"
          busy={deleting === deleteTarget.sourceKey}
          confirmDisabled={typedName.trim() !== libraryName}
          onCancel={() => { if (!deleting) setDeleteTarget(null) }}
          onConfirm={() => { void Promise.resolve(onDeleteLibrary(deleteTarget)).then(deleted => { if (deleted !== false) setDeleteTarget(null) }) }}
        >
          <div className="rv-ctrl-row vsm-dj-delete-confirm">
            <span className="rv-ctrl-label-cluster">
              <label className="rv-ctrl-label" htmlFor="vsm-dj-delete-name">Type {libraryName} to confirm</label>
            </span>
            <DreamVizTextInput
              id="vsm-dj-delete-name"
              value={typedName}
              placeholder={libraryName}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              onChange={event => setTypedName(event.target.value)}
            />
          </div>
        </ConfirmDialog>
      )}
    </div>
  )
}
