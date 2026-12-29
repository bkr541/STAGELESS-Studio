import type { RekordboxLibrary } from './types'
import type { NativeOutputBridge } from '../../native/outputBridge'
import type { NativeDiagnosticsBridge } from '../../native/diagnosticsBridge'
import type { NativeSystemBridge } from '../../native/systemMetricsBridge'
import type { NativeCameraBridge } from '../../native/cameraAccessBridge'
import type { NativeAppCloseBridge } from '../../native/appCloseBridge'
import type { NativeRecoveryBridge } from '../../native/recoveryBridge'

export interface NativeRekordboxUsbScanResult {
  cancelled: boolean
  library: RekordboxLibrary | null
  warnings: string[]
  detectedPdbFiles: number
  detectedAnlzFiles: number
  scannedRootName?: string
  scannedRootPath?: string
  parserMode?: 'rekordbox-parser' | 'anlz-lite' | 'hybrid' | 'unavailable'
  diagnostics?: {
    discoveryMs?: number
    metadataParseMs?: number
    libraryAssemblyMs?: number
    nativeTotalMs?: number
    nativeCompletedAtEpochMs?: number
    ipcPreparedAtEpochMs?: number
  }
}

export interface NativeRekordboxBridge {
  /** Open a native directory picker and parse the selected Rekordbox USB root. */
  selectUsbRootAndParse?: () => Promise<NativeRekordboxUsbScanResult>
  /** Parse a known absolute USB root path without opening another picker. */
  scanUsbRoot?: (rootPath: string) => Promise<NativeRekordboxUsbScanResult>
  getIndexStatus?: () => Promise<RekordboxIndexStatus>
  selectIndexDirectory?: () => Promise<RekordboxIndexStatus & { cancelled?: boolean }>
  syncIndex?: () => Promise<RekordboxIndexStatus>
  lookupIndexedTracks?: (filePaths: string[]) => Promise<RekordboxIndexLookupResult>
  /** Library import (desktop): parse the selected USB, then pull its tracks in batches while uploading. */
  importLibrary?: (rootPath?: string | null) => Promise<RekordboxLibraryImportSession>
  getImportBatch?: (sessionId: string, offset: number, limit: number) => Promise<{ tracks: RekordboxImportTrack[]; total: number }>
  finishImport?: (sessionId: string, outcome: { succeeded: boolean }) => Promise<RekordboxIndexStatus | null>
  checkSources?: () => Promise<boolean>
  /** A library was deleted from the account: clears the "in your library" mark of the USB it came from (mounted or not). */
  forgetLibrary?: (sourceKey: string) => Promise<RekordboxIndexStatus | null>
  /** Reads a Rekordbox library track's audio from whichever indexed USB is mounted; null when none has it. */
  readTrackFile?: (identityKey: string) => Promise<{ fileName: string; rootName: string; mimeType: string; bytes: Uint8Array } | null>
  onImportProgress?: (callback: (progress: RekordboxImportProgress) => void) => () => void
  onSourceChanged?: (callback: (change: RekordboxSourceChange) => void) => () => void
}

export type RekordboxImportStage = 'scanning' | 'reading' | 'parsing' | 'uploading' | 'complete'

export interface RekordboxImportProgress {
  sessionId?: string
  stage: RekordboxImportStage
  completed: number
  total: number
  message?: string
}

export interface RekordboxSourceChange {
  rootPath: string
  rootName: string
  exportModifiedAt: string
}

export interface RekordboxImportSummary {
  rootName: string
  rootPath: string
  sourceKey: string
  parserMode: 'device-library' | 'export-pdb' | 'analysis-only'
  deviceName: string | null
  dbVersion: string | null
  dbCreatedDate: string | null
  masterDbId: number | null
  exportModifiedAt: string | null
  trackCount: number
  playlistCount: number
  cueCount: number
  waveformCount: number
  analysisFileCount: number
  warnings: string[]
  elapsedMs: number
}

export interface RekordboxImportPlaylist {
  playlistId: number
  parentId: number | null
  name: string
  sortOrder: number
  attribute: number
  isFolder: boolean
  trackIdentityKeys: string[]
}

export interface RekordboxLibraryImportSession {
  sessionId: string
  summary: RekordboxImportSummary
  playlists: RekordboxImportPlaylist[]
}

/** One normalized Rekordbox track from an import session (see native/rekordbox/rekordboxLibraryImport.cjs). */
export interface RekordboxImportTrack {
  identityKey: string
  contentId: number | null
  masterDbId: number | null
  masterContentId: number | null
  title: string
  artist: string | null
  remixer: string | null
  originalArtist: string | null
  album: string | null
  genre: string | null
  label: string | null
  key: string | null
  color: string | null
  bpm: number | null
  durationSec: number | null
  rating: number | null
  comment: string | null
  releaseYear: number | null
  dateAdded: string | null
  devicePath: string | null
  fileName: string | null
  fileSize: number | null
  fileType: number | null
  bitrate: number | null
  bitDepth: number | null
  sampleRate: number | null
  isrc: string | null
  analysisPath: string | null
  cues: unknown[]
  beatGrid: { timesMs: number[]; downbeats: number[]; tempo: [number, number][] } | null
  phrases: unknown[]
  pssiIntegrity: unknown | null
  waveformPreview: string | null
  hasWaveform: boolean
  fingerprint: string
  waveformObjectName: string | null
  waveformGzip: Uint8Array | null
}

export interface RekordboxIndexLookupResult {
  available: boolean
  hasIndex: boolean
  hitCount: number
  selectedRootPath?: string | null
  selectedRootName?: string | null
  syncedAt?: string | null
  lookupMs?: number
  library: RekordboxLibrary | null
}

export interface RekordboxIndexStatus {
  available: boolean
  selectedRootPath: string | null
  selectedRootName: string | null
  hasIndex: boolean
  syncedAt?: string | null
  parserMode?: string | null
  trackCount?: number
  detectedPdbFiles?: number
  detectedAnlzFiles?: number
  warningCount?: number
  playlistCount?: number
  sourceKey?: string | null
  exportModifiedAt?: string | null
  cloudSyncedAt?: string | null
}

export interface NativeFileBridge {
  /** Resolve the absolute path backing an Electron File object. */
  getPathForFile?: (file: File) => string | null
}

export interface DrmvyzNativeBridge {
  runtime?: {
    isElectron: boolean
    platform: string
  }
  files?: NativeFileBridge
  rekordbox?: NativeRekordboxBridge
  output?: NativeOutputBridge
  diagnostics?: NativeDiagnosticsBridge
  system?: NativeSystemBridge
  camera?: NativeCameraBridge
  recovery?: NativeRecoveryBridge
  appClose?: NativeAppCloseBridge
  recording?: import('../../native/recordingBridge').NativeRecordingBridge
  reviewNotes?: { capturePage: () => Promise<string | null> }
}

declare global {
  interface Window {
    drmvyzNative?: DrmvyzNativeBridge
  }
}

export function getNativeRekordboxBridge(): NativeRekordboxBridge | null {
  if (typeof window === 'undefined') return null
  const bridge = window.drmvyzNative?.rekordbox
  return bridge && (
    bridge.selectUsbRootAndParse
    || bridge.scanUsbRoot
    || bridge.getIndexStatus
    || bridge.selectIndexDirectory
    || bridge.syncIndex
    || bridge.lookupIndexedTracks
  ) ? bridge : null
}

export function isNativeRekordboxBridgeAvailable(): boolean {
  return getNativeRekordboxBridge() !== null
}

export function isElectronRuntime(): boolean {
  return typeof window !== 'undefined' && window.drmvyzNative?.runtime?.isElectron === true
}

export async function selectNativeRekordboxUsbRoot(): Promise<NativeRekordboxUsbScanResult | null> {
  const bridge = getNativeRekordboxBridge()
  if (!bridge?.selectUsbRootAndParse) return null
  return bridge.selectUsbRootAndParse()
}

export async function scanNativeRekordboxUsbRoot(rootPath: string): Promise<NativeRekordboxUsbScanResult | null> {
  const bridge = getNativeRekordboxBridge()
  if (!bridge?.scanUsbRoot) return null
  return bridge.scanUsbRoot(rootPath)
}

export async function lookupIndexedRekordboxTracks(files: File[]): Promise<RekordboxIndexLookupResult | null> {
  const bridge = getNativeRekordboxBridge()
  if (!bridge?.lookupIndexedTracks) return null
  const filePaths = files.map(getNativeFilePath).filter((value): value is string => Boolean(value))
  if (filePaths.length === 0) return null
  return bridge.lookupIndexedTracks(filePaths)
}

/**
 * Electron removed the legacy `File.path` augmentation. The preload bridge now
 * resolves the path with `webUtils.getPathForFile`, while the fallback keeps
 * compatibility with older Electron builds and tests.
 */
export function getNativeFilePath(file: File): string | null {
  if (typeof window !== 'undefined') {
    try {
      const bridgedPath = window.drmvyzNative?.files?.getPathForFile?.(file)
      if (typeof bridgedPath === 'string' && bridgedPath.trim().length > 0) {
        return bridgedPath.replace(/\\/g, '/')
      }
    } catch {
      // Continue to the legacy fallback below.
    }
  }

  const maybePath = (file as File & { path?: unknown }).path
  return typeof maybePath === 'string' && maybePath.trim().length > 0
    ? maybePath.replace(/\\/g, '/')
    : null
}

export function guessNativeUsbRootFromFile(file: File): string | null {
  const nativePath = getNativeFilePath(file)
  if (!nativePath) return null

  const macVolume = nativePath.match(/^(\/Volumes\/[^/]+)(?:\/|$)/)
  if (macVolume) return macVolume[1] ?? null

  const windowsDrive = nativePath.match(/^([A-Za-z]:\/)(?:.*)$/)
  if (windowsDrive) return windowsDrive[1] ?? null

  const linuxMedia = nativePath.match(/^(\/(?:media|mnt)\/[^/]+(?:\/[^/]+)?)(?:\/|$)/)
  if (linuxMedia) return linuxMedia[1] ?? null

  const runMedia = nativePath.match(/^(\/run\/media\/[^/]+\/[^/]+)(?:\/|$)/)
  if (runMedia) return runMedia[1] ?? null

  return null
}
