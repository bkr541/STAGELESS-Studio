/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DjSoftwareSettingsPanel } from './DjSoftwareSettingsPanel'
import { RekordboxImportCancelled } from '../../../features/rekordboxLibrary/rekordboxLibraryCloud'

import { useRekordboxLibraryStore } from '../../../features/rekordboxLibrary/rekordboxLibraryStore'
import { NotificationPageProvider, useNotificationStore } from '../../../stores/notificationStore'

const upload = vi.hoisted(() => ({ uploadRekordboxImport: vi.fn(), deleteRekordboxLibrary: vi.fn() }))
vi.mock('../../../features/rekordboxLibrary/rekordboxLibraryCloud', async importOriginal => ({ ...(await importOriginal<typeof import('../../../features/rekordboxLibrary/rekordboxLibraryCloud')>()), ...upload }))
vi.mock('../../../lib/supabase', () => ({ supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: 'user-a' } } } })) } } }))

let root: Root
let host: HTMLDivElement
let importLibrary: ReturnType<typeof vi.fn>
let releaseImport: (() => void) | null
let progress: ((value: unknown) => void) | null
const initialStore = useRekordboxLibraryStore.getState()

const SUMMARY = {
  rootName: 'REVERIE', rootPath: '/Volumes/REVERIE', sourceKey: 'src', parserMode: 'device-library', deviceName: null, dbVersion: '1000',
  dbCreatedDate: '2026-11-06', masterDbId: 1, exportModifiedAt: null, trackCount: 360, playlistCount: 3, cueCount: 145, waveformCount: 360,
  analysisFileCount: 720, warnings: ['ANLZ0000.EXT: PSSI bank 9 is unknown'], elapsedMs: 2600,
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
}

const button = (label: string) => [...host.querySelectorAll('button')].find(candidate => candidate.textContent === label)

beforeEach(async () => {
  localStorage.clear()
  useRekordboxLibraryStore.setState(initialStore, true)
  upload.uploadRekordboxImport.mockReset()
  releaseImport = null
  progress = null
  useNotificationStore.setState({ events: { ...useNotificationStore.getState().events, react: [] } })
  importLibrary = vi.fn(() => new Promise(resolve => { releaseImport = () => resolve({ sessionId: 's1', summary: SUMMARY, playlists: [] }) }))
  window.drmvyzNative = {
    rekordbox: {
      getIndexStatus: vi.fn(async () => ({
        available: true,
        selectedRootPath: '/Volumes/REVERIE',
        selectedRootName: 'REVERIE',
        hasIndex: false,
        cloudSyncedAt: null,
      })),
      selectIndexDirectory: vi.fn(async () => ({
        available: true,
        selectedRootPath: '/Volumes/REVERIE',
        selectedRootName: 'REVERIE',
        hasIndex: false,
        cancelled: false,
      })),
      importLibrary,
      getImportBatch: vi.fn(),
      finishImport: vi.fn(async () => ({
        available: true, selectedRootPath: '/Volumes/REVERIE', selectedRootName: 'REVERIE', hasIndex: true,
        cloudSyncedAt: '2026-11-30T10:00:00.000Z', trackCount: 360, playlistCount: 3,
      })),
      onImportProgress: vi.fn(callback => { progress = callback; return () => { progress = null } }),
      onSourceChanged: vi.fn(() => () => undefined),
    } as never,
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root.render(<NotificationPageProvider value="react"><DjSoftwareSettingsPanel /></NotificationPageProvider>))
  await flush()
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  delete window.drmvyzNative
  vi.restoreAllMocks()
})

const events = () => useNotificationStore.getState().events.react
const dialog = () => host.querySelector('[role="alertdialog"]')

describe('DjSoftwareSettingsPanel', () => {
  it('imports the chosen USB in a blocking dialog that shows each step, then reports the result in Notifications', async () => {
    expect(host.querySelector<HTMLInputElement>('#vsm-dj-directory')?.value).toBe('/Volumes/REVERIE')
    expect(host.textContent).toContain('Not imported')
    upload.uploadRekordboxImport.mockResolvedValueOnce({ counts: { added: 350, updated: 4, unchanged: 6, waveformsUploaded: 354, playlists: 3 }, sourceId: 'x' })

    await act(async () => button('Import Library')?.click())
    await act(async () => progress?.({ stage: 'parsing', completed: 300, total: 720 }))
    // The steps are in a dialog the user cannot click out of, with one action: Cancel upload. They are not beside the inputs.
    expect(dialog()?.textContent).toContain('Importing Rekordbox library')
    expect(host.querySelector('.vsm-dj-software > .vsm-settings-group .vsm-dj-import-steps')).toBeNull()
    const steps = [...dialog()!.querySelectorAll('.vsm-dj-import-step')]
    expect(steps.map(step => step.className.replace('vsm-dj-import-step vsm-dj-import-step--', ''))).toEqual(['done', 'done', 'active', 'pending'])
    expect(steps[2]?.textContent).toContain('300 / 720 files')
    expect(dialog()?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('300')
    expect([...dialog()!.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Cancel upload'])
    await act(async () => { document.querySelector<HTMLElement>('.dv-confirm-backdrop')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })) })
    expect(dialog()).not.toBeNull() // a click outside does not dismiss it

    await act(async () => releaseImport?.())
    await flush()
    expect(dialog()).toBeNull()
    expect(host.textContent).not.toContain('REVERIE imported') // no result card beside the inputs
    expect(events().map(event => event.title)).toEqual(expect.arrayContaining(['REVERIE imported', '1 import warning']))
    expect(events().find(event => event.title === 'REVERIE imported')?.message).toContain('360 tracks (350 new, 4 updated, 6 unchanged)')
    expect(host.textContent).toContain('In your library')
    expect(button('Sync')).toBeTruthy()
  })

  it('reports the failed step in Notifications and offers to try again', async () => {
    upload.uploadRekordboxImport.mockRejectedValueOnce(new Error('Could not save tracks: offline.'))
    await act(async () => button('Import Library')?.click())
    await act(async () => releaseImport?.())
    await flush()
    expect(dialog()).toBeNull()
    const failure = events().find(event => event.tone === 'error')
    expect(failure?.title).toBe('Import failed while importing to your library')
    expect(failure?.message).toContain('Could not save tracks: offline.')
    expect(host.textContent).not.toContain('Could not save tracks')
    expect(button('Try again')?.disabled).toBe(false)
  })

  it('cancels from the dialog: the upload stops and Notifications says so', async () => {
    upload.uploadRekordboxImport.mockImplementation(({ signal }: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new RekordboxImportCancelled()))
    }))
    await act(async () => button('Import Library')?.click())
    await act(async () => releaseImport?.())
    await flush()
    await act(async () => [...dialog()!.querySelectorAll('button')].find(b => b.textContent === 'Cancel upload')?.click())
    await flush()
    expect(dialog()).toBeNull()
    expect(useRekordboxLibraryStore.getState().phase).toBe('cancelled')
    expect(events().find(event => event.title === 'Import cancelled')?.tone).toBe('info')
    expect(events().some(event => event.tone === 'error')).toBe(false)
  })

  it('deletes the library only after its name is typed', async () => {
    useRekordboxLibraryStore.setState({ status: { available: true, selectedRootPath: '/Volumes/REVERIE', selectedRootName: 'REVERIE', hasIndex: true, cloudSyncedAt: '2026-11-30T10:00:00.000Z', sourceKey: 'src' } as never })
    await flush()
    upload.deleteRekordboxLibrary.mockResolvedValueOnce({ tracksDeleted: 360, tracksKept: 0 })
    ;(window.drmvyzNative!.rekordbox as { forgetLibrary?: unknown }).forgetLibrary = vi.fn(async () => ({ available: true, selectedRootPath: '/Volumes/REVERIE', selectedRootName: 'REVERIE', hasIndex: true, cloudSyncedAt: null }))
    await act(async () => button('Delete Library')?.click())
    const confirm = () => [...dialog()!.querySelectorAll('button')].find(b => b.textContent === 'Delete Library') as HTMLButtonElement
    expect(dialog()?.textContent).toContain('Type REVERIE to confirm')
    expect(confirm().disabled).toBe(true)
    const input = dialog()!.querySelector<HTMLInputElement>('#vsm-dj-delete-name')!
    const type = async (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await type('reverie'); expect(confirm().disabled).toBe(true)
    await type('REVERIE'); expect(confirm().disabled).toBe(false)
    await act(async () => confirm().click())
    await flush()
    expect(upload.deleteRekordboxLibrary).toHaveBeenCalledWith({ userId: 'user-a', sourceKey: 'src' })
    expect(dialog()).toBeNull()
    expect(events().some(event => event.title === 'Library deleted')).toBe(true)
    expect(host.textContent).toContain('Not imported')
    expect(button('Delete Library')).toBeUndefined()
  })

  it('offers non-functional DJ providers as coming-soon choices', async () => {
    const trigger = host.querySelector<HTMLButtonElement>('#vsm-dj-software-select-trigger')
    await act(async () => trigger?.click())
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(candidate => candidate.textContent?.includes('Serato DJ Pro'))
    await act(async () => option?.click())
    // The notice is a Notifications entry, not a card beside the inputs.
    expect(useNotificationStore.getState().pages.react.some(entry => entry.tone === 'info')).toBe(true)
    expect(host.textContent).not.toContain('not available yet')
    expect(host.textContent).not.toContain('Rekordbox Library')
  })
})
