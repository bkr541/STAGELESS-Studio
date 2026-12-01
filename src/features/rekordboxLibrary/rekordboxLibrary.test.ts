// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RekordboxImportTrack, RekordboxLibraryImportSession } from '../rekordboxImport/nativeBridge'

const upload = vi.hoisted(() => ({ uploadRekordboxImport: vi.fn() }))
vi.mock('./rekordboxLibraryCloud', async importOriginal => ({ ...(await importOriginal<typeof import('./rekordboxLibraryCloud')>()), ...upload }))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: 'user-a' } } } })) } } }))

import { classifyTrack, playlistMembership, toTrackRow, waveformStoragePath } from './rekordboxLibraryCloud'
import { attachRekordboxLibraryListeners, useRekordboxLibraryStore } from './rekordboxLibraryStore'

const track = (patch: Partial<RekordboxImportTrack> = {}): RekordboxImportTrack => ({
  identityKey: 'm:1:2', contentId: 1, masterDbId: 1, masterContentId: 2, title: 'Black Ice', artist: 'Deezy', remixer: null, originalArtist: null,
  album: null, genre: null, label: null, key: '9A', color: null, bpm: 114.26, durationSec: 189, rating: 0, comment: null, releaseYear: null,
  dateAdded: null, devicePath: '/Contents/a.wav', fileName: 'a.wav', fileSize: 1, fileType: 11, bitrate: 1411, bitDepth: 16, sampleRate: 44100,
  isrc: null, analysisPath: '/PIONEER/USBANLZ/P001/0001/ANLZ0000.DAT', cues: [], beatGrid: { timesMs: [100], downbeats: [0], tempo: [[0, 114.26]] },
  phrases: [], pssiIntegrity: null, waveformPreview: null, hasWaveform: true, fingerprint: 'f1', waveformObjectName: 'abc.gz', waveformGzip: null,
  ...patch,
})

const session: RekordboxLibraryImportSession = {
  sessionId: 'session-1',
  summary: {
    rootName: 'REVERIE', rootPath: '/Volumes/REVERIE', sourceKey: 'src', parserMode: 'device-library', deviceName: null, dbVersion: '1000',
    dbCreatedDate: '2026-11-06', masterDbId: 1, exportModifiedAt: null, trackCount: 360, playlistCount: 3, cueCount: 145, waveformCount: 360,
    analysisFileCount: 720, warnings: [], elapsedMs: 2600,
  },
  playlists: [],
}

describe('Rekordbox cloud library mapping', () => {
  it('writes only new or changed tracks', () => {
    const existing = new Map([['m:1:2', { id: 't1', fingerprint: 'f1' }]])
    expect(classifyTrack(existing, track())).toBe('unchanged')
    expect(classifyTrack(existing, track({ fingerprint: 'f2' }))).toBe('updated')
    expect(classifyTrack(existing, track({ identityKey: 'm:1:3' }))).toBe('added')
  })

  it('maps a track to its row with the stable identity and a user-scoped waveform path', () => {
    const row = toTrackRow(track(), 'user-a')
    expect(row).toMatchObject({ user_id: 'user-a', identity_key: 'm:1:2', master_db_id: 1, master_content_id: 2, musical_key: '9A', waveform_path: 'user-a/waveforms/abc.gz', fingerprint: 'f1' })
    expect(toTrackRow(track({ waveformObjectName: null }), 'user-a').waveform_path).toBeNull()
    expect(waveformStoragePath('u', 'x.gz')).toBe('u/waveforms/x.gz')
  })

  it('resolves playlist membership in order and skips tracks that are not in the library', () => {
    const [entry] = playlistMembership([{ playlistId: 4, parentId: null, name: 'Open Decks', sortOrder: 0, attribute: 0, isFolder: false, trackIdentityKeys: ['m:1:3', 'missing', 'm:1:2'] }], new Map([['m:1:2', 'a'], ['m:1:3', 'b']]))
    expect(entry!.trackIds).toEqual(['b', 'a'])
  })
})

describe('Rekordbox library import store', () => {
  const initial = useRekordboxLibraryStore.getState()
  let progress: ((value: unknown) => void) | null
  let sourceChanged: ((value: unknown) => void) | null
  const bridge = {
    getIndexStatus: vi.fn(async () => ({ available: true, selectedRootPath: '/Volumes/REVERIE', selectedRootName: 'REVERIE', hasIndex: true })),
    selectIndexDirectory: vi.fn(),
    importLibrary: vi.fn(async (_root?: string | null) => session),
    getImportBatch: vi.fn(),
    finishImport: vi.fn(async () => ({ available: true, selectedRootPath: '/Volumes/REVERIE', selectedRootName: 'REVERIE', hasIndex: true, cloudSyncedAt: '2026-11-30T00:00:00.000Z' })),
    checkSources: vi.fn(async () => true),
    onImportProgress: vi.fn((callback: (value: unknown) => void) => { progress = callback; return () => { progress = null } }),
    onSourceChanged: vi.fn((callback: (value: unknown) => void) => { sourceChanged = callback; return () => { sourceChanged = null } }),
  }
  let detach: () => void

  beforeEach(() => {
    Object.values(bridge).forEach(fn => fn.mockClear())
    upload.uploadRekordboxImport.mockReset()
    window.drmvyzNative = { rekordbox: bridge as never }
    useRekordboxLibraryStore.setState(initial, true)
    detach = attachRekordboxLibraryListeners()
  })
  afterEach(() => { detach(); delete window.drmvyzNative })

  it('walks the stages, uploads the session, and records the sync', async () => {
    upload.uploadRekordboxImport.mockImplementationOnce(async ({ onProgress }) => {
      expect(useRekordboxLibraryStore.getState().stage).toBe('uploading')
      onProgress({ stage: 'uploading', completed: 100, total: 360 })
      expect(useRekordboxLibraryStore.getState().completed).toBe(100)
      return { counts: { added: 360, updated: 0, unchanged: 0, waveformsUploaded: 360, playlists: 3 }, sourceId: 's' }
    })
    bridge.importLibrary.mockImplementationOnce(async () => {
      progress?.({ stage: 'parsing', completed: 25, total: 720 })
      expect(useRekordboxLibraryStore.getState()).toMatchObject({ phase: 'running', stage: 'parsing', completed: 25, total: 720 })
      return session
    })
    expect(await useRekordboxLibraryStore.getState().runImport()).toBe(true)
    expect(useRekordboxLibraryStore.getState()).toMatchObject({ phase: 'succeeded', stage: 'complete', counts: { added: 360 } })
    expect(useRekordboxLibraryStore.getState().status?.cloudSyncedAt).toBe('2026-11-30T00:00:00.000Z')
    expect(bridge.finishImport).toHaveBeenCalledWith('session-1', { succeeded: true })
    expect(upload.uploadRekordboxImport).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-a', session }))
  })

  it('reports the stage that failed and releases the session', async () => {
    upload.uploadRekordboxImport.mockRejectedValueOnce(new Error('Could not save tracks: offline'))
    expect(await useRekordboxLibraryStore.getState().runImport()).toBe(false)
    expect(useRekordboxLibraryStore.getState()).toMatchObject({ phase: 'failed', failedStage: 'uploading', error: 'Could not save tracks: offline' })
    expect(bridge.finishImport).toHaveBeenCalledWith('session-1', { succeeded: false })

    bridge.importLibrary.mockRejectedValueOnce(new Error('REVERIE is not connected, or it is not a Rekordbox USB.'))
    await useRekordboxLibraryStore.getState().runImport()
    expect(useRekordboxLibraryStore.getState()).toMatchObject({ phase: 'failed', failedStage: 'scanning' })
  })

  it('offers a sync when a synced USB has a newer export, and syncs that USB only when asked', async () => {
    sourceChanged?.({ rootPath: '/Volumes/LUMA', rootName: 'LUMA', exportModifiedAt: '2026-11-30T00:00:00.000Z' })
    expect(useRekordboxLibraryStore.getState().pendingChange?.rootName).toBe('LUMA')
    expect(bridge.importLibrary).not.toHaveBeenCalled()
    upload.uploadRekordboxImport.mockResolvedValueOnce({ counts: { added: 0, updated: 2, unchanged: 358, waveformsUploaded: 2, playlists: 3 }, sourceId: 's' })
    await useRekordboxLibraryStore.getState().runImport('/Volumes/LUMA')
    expect(bridge.importLibrary).toHaveBeenCalledWith('/Volumes/LUMA')
    expect(useRekordboxLibraryStore.getState().pendingChange).toBeNull()
  })
})
