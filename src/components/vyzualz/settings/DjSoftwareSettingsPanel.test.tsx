/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DjSoftwareSettingsPanel } from './DjSoftwareSettingsPanel'

import { useRekordboxLibraryStore } from '../../../features/rekordboxLibrary/rekordboxLibraryStore'

const upload = vi.hoisted(() => ({ uploadRekordboxImport: vi.fn() }))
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
  await act(async () => root.render(<DjSoftwareSettingsPanel />))
  await flush()
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  delete window.drmvyzNative
  vi.restoreAllMocks()
})

describe('DjSoftwareSettingsPanel', () => {
  it('imports the chosen USB, showing each step, then the result', async () => {
    expect(host.querySelector<HTMLInputElement>('#vsm-dj-directory')?.value).toBe('/Volumes/REVERIE')
    expect(host.textContent).toContain('Not imported')
    upload.uploadRekordboxImport.mockResolvedValueOnce({ counts: { added: 350, updated: 4, unchanged: 6, waveformsUploaded: 354, playlists: 3 }, sourceId: 'x' })

    await act(async () => button('Import Library')?.click())
    await act(async () => progress?.({ stage: 'parsing', completed: 300, total: 720 }))
    const steps = [...host.querySelectorAll('.vsm-dj-import-step')]
    expect(steps.map(step => step.className.replace('vsm-dj-import-step vsm-dj-import-step--', ''))).toEqual(['done', 'done', 'active', 'pending'])
    expect(steps[2]?.textContent).toContain('300 / 720 files')
    expect(host.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('300')
    expect(button('Importing…')?.disabled).toBe(true)

    await act(async () => releaseImport?.())
    await flush()
    expect([...host.querySelectorAll('.vsm-dj-import-step--done')]).toHaveLength(4)
    expect(host.textContent).toContain('REVERIE imported')
    expect(host.textContent).toContain('360 tracks (350 new, 4 updated, 6 unchanged)')
    expect(host.textContent).toContain('1 import warning')
    expect(host.textContent).toContain('In your library')
    expect(button('Sync')).toBeTruthy()
  })

  it('names the failed step and offers to try again', async () => {
    upload.uploadRekordboxImport.mockRejectedValueOnce(new Error('Could not save tracks: offline.'))
    await act(async () => button('Import Library')?.click())
    await act(async () => releaseImport?.())
    await flush()
    expect(host.querySelector('.vsm-dj-import-step--error')?.textContent).toContain('Importing to your library')
    expect(host.textContent).toContain('Import failed while importing to your library')
    expect(host.textContent).toContain('Could not save tracks: offline.')
    expect(button('Try again')?.disabled).toBe(false)
  })

  it('offers non-functional DJ providers as coming-soon choices', async () => {
    const trigger = host.querySelector<HTMLButtonElement>('#vsm-dj-software-select-trigger')
    await act(async () => trigger?.click())
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(candidate => candidate.textContent?.includes('Serato DJ Pro'))
    await act(async () => option?.click())
    expect(host.textContent).toContain('not available yet')
    expect(host.textContent).not.toContain('Rekordbox Library')
  })
})
