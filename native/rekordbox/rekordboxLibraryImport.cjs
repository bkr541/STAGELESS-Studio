'use strict'

// Rekordbox library import (desktop): scan a Rekordbox-prepared USB, read its device library, parse its analysis
// files and hand the renderer one normalized track per Rekordbox track, keyed by a stable identity. The renderer
// stores the result in the user's cloud library. Progress is reported per stage so Settings can show where it is.
//
// Identity, strongest first:
//   m:<masterDbId>:<masterContentId>  the track's id in the Rekordbox library it was exported from (stable across exports)
//   c:<sourceKey>:<contentId>         the track's id inside this USB's device library
//   p:<sourceKey>:<device path>       the audio path on the USB (export.pdb-only or analysis-only USBs)
//
// Everything is read-only: the USB is never written, and the decrypted database copy is deleted after reading.

const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const zlib = require('node:zlib')
const { readDeviceLibraryPlus } = require('./rekordboxDeviceLibrary.cjs')
const {
  parseAnlzLibrary,
  parsePdbIfParserAvailable,
  listFiles,
  fileExists,
  normalizeDevicePath,
  inferBpmFromBeatGrid,
} = require('./rekordboxUsbBridge.cjs')

const IMPORT_FORMAT_VERSION = 1
const ANLZ_EXT_RE = /\.(DAT|EXT)$/i // .2EX holds only colour waveforms, which are not imported
const MAX_ANLZ_FILES = 50000
const IMPORT_STAGES = Object.freeze(['scanning', 'reading', 'parsing', 'uploading', 'complete'])

const lower = value => normalizeDevicePath(value).toLowerCase()
const sha1 = value => crypto.createHash('sha1').update(value).digest('hex')

function sourceKeyFor(rootName, property) {
  const parts = [rootName || 'usb', property?.createdDate || '', property?.myTagMasterDbId ?? '']
  return sha1(parts.join('|')).slice(0, 20)
}

function identityFor(track, sourceKey) {
  if (track.masterDbId && track.masterContentId) return `m:${track.masterDbId}:${track.masterContentId}`
  if (track.contentId) return `c:${sourceKey}:${track.contentId}`
  return `p:${sourceKey}:${lower(track.devicePath || track.location || track.filename || '')}`
}

/** Beat grid as compact parallel arrays: times in ms, the indexes of downbeats, and tempo changes as [beatIndex, bpm]. */
function compactBeatGrid(beats) {
  if (!Array.isArray(beats) || beats.length === 0) return null
  const timesMs = []
  const downbeats = []
  const tempo = []
  let lastBpm = null
  beats.forEach((beat, index) => {
    timesMs.push(Math.round(beat.timeSec * 1000))
    if (beat.isDownbeat) downbeats.push(index)
    const bpm = typeof beat.bpm === 'number' ? Math.round(beat.bpm * 100) / 100 : null
    if (bpm !== null && bpm !== lastBpm) { tempo.push([index, bpm]); lastBpm = bpm }
  })
  return { timesMs, downbeats, tempo }
}

function stripCue(cue) {
  const { trackId: _trackId, ...rest } = cue
  return rest
}

/** Matches device-library rows to parsed analysis tracks by the analysis file they name, then by audio path. */
function joinLibraryAndAnalysis(rows, analysisTracks, rootPath) {
  const byAnalysisFile = new Map()
  const byLocation = new Map()
  for (const track of analysisTracks) {
    for (const file of track.analysisFilePaths || []) {
      const relative = lower(`/${path.relative(rootPath, file)}`).replace(/\.(ext|2ex)$/, '.dat')
      byAnalysisFile.set(relative, track)
    }
    if (track.location) byLocation.set(lower(track.location), track)
  }
  const used = new Set()
  const joined = rows.map(row => {
    const analysis = (row.analysisDataFilePath && byAnalysisFile.get(lower(row.analysisDataFilePath)))
      || (row.devicePath && byLocation.get(lower(row.devicePath)))
      || null
    if (analysis) used.add(analysis)
    return { row, analysis }
  })
  const unmatched = analysisTracks.filter(track => !used.has(track))
  return { joined, unmatched }
}

function buildTrack({ row, analysis, sourceKey }) {
  const base = row ?? {
    contentId: null, masterDbId: null, masterContentId: null,
    title: analysis?.name ?? null, artist: analysis?.artist ?? null, album: analysis?.album ?? null, genre: analysis?.genre ?? null,
    label: analysis?.label ?? null, key: analysis?.key ?? null, color: analysis?.color ?? null, bpm: analysis?.bpm ?? null,
    durationSec: analysis?.durationSec ?? null, rating: analysis?.rating ?? null, comment: analysis?.comments ?? null,
    devicePath: analysis?.location ?? null, fileName: analysis?.filename ?? null,
  }
  const beatGrid = analysis?.beatGrid ?? []
  const track = {
    identityKey: '',
    contentId: base.contentId ?? null,
    masterDbId: base.masterDbId ?? null,
    masterContentId: base.masterContentId ?? null,
    title: base.title || (base.fileName ? base.fileName.replace(/\.[^.]+$/, '') : null) || 'Untitled track',
    artist: base.artist ?? null,
    remixer: base.remixer ?? null,
    originalArtist: base.originalArtist ?? null,
    album: base.album ?? null,
    genre: base.genre ?? null,
    label: base.label ?? null,
    key: base.key ?? null,
    color: base.color ?? null,
    bpm: base.bpm ?? analysis?.bpm ?? inferBpmFromBeatGrid(beatGrid) ?? null,
    durationSec: base.durationSec ?? analysis?.durationSec ?? null,
    rating: base.rating ?? null,
    comment: base.comment ?? null,
    releaseYear: base.releaseYear || null,
    dateAdded: base.dateAdded ?? null,
    devicePath: normalizeDevicePath(base.devicePath || analysis?.location || '') || null,
    fileName: base.fileName ?? analysis?.filename ?? null,
    fileSize: base.fileSize ?? null,
    fileType: base.fileType ?? null,
    bitrate: base.bitrate ?? null,
    bitDepth: base.bitDepth ?? null,
    sampleRate: base.sampleRate ?? null,
    isrc: base.isrc ?? null,
    analysisPath: row?.analysisDataFilePath ?? null,
    cues: (analysis?.cues ?? []).map(stripCue),
    beatGrid: compactBeatGrid(beatGrid),
    phrases: analysis?.phrases ?? [],
    pssiIntegrity: analysis?.pssiIntegrity ?? null,
    waveformPreview: analysis?.waveformPreview ? Buffer.from(analysis.waveformPreview).toString('base64') : null,
    hasWaveform: Boolean(analysis?.waveformDetail?.length),
    fingerprint: '',
  }
  track.identityKey = identityFor({ ...track, location: analysis?.location }, sourceKey)
  return track
}

/** A content hash of everything stored for a track, so a re-sync skips tracks whose data did not change. */
function fingerprintTrack(track, waveformDetail) {
  const { fingerprint: _fingerprint, ...stored } = track
  const hash = crypto.createHash('sha1').update(JSON.stringify(stored))
  if (waveformDetail) hash.update(waveformDetail)
  return hash.digest('hex')
}

/** For the track-load index: a parsed track in the shape the existing lookup returns, with library metadata and identity. */
function toIndexTrack(analysis, track) {
  const { waveformDetail: _detail, waveformPreview: _preview, ...rest } = analysis ?? {}
  return {
    ...rest,
    trackId: rest.trackId ?? track.identityKey,
    name: track.title,
    artist: track.artist,
    album: track.album,
    genre: track.genre,
    label: track.label,
    key: track.key,
    color: track.color,
    rating: track.rating,
    comments: track.comment,
    bpm: track.bpm,
    durationSec: track.durationSec,
    location: rest.location || track.devicePath || '',
    filename: rest.filename || track.fileName,
    cues: rest.cues ?? [],
    phrases: rest.phrases ?? [],
    beatGrid: rest.beatGrid ?? [],
    downbeats: rest.downbeats ?? [],
    rekordboxIdentityKey: track.identityKey,
  }
}

/**
 * Runs the local part of an import. `onProgress({ stage, completed, total, message })` is called as stages advance.
 * Waveforms are written gzip-compressed into `sessionDir`, one file per track, for the renderer to upload in batches.
 */
async function importRekordboxLibrary(rootPath, { sessionDir, workDir, onProgress, log } = {}) {
  const importLog = log ? log.scope('rekordbox:import') : null
  const root = path.resolve(String(rootPath || ''))
  const rootName = path.basename(root)
  const warnings = []
  const report = (stage, extra = {}) => onProgress?.({ stage, completed: 0, total: 0, ...extra })
  const startedAt = Date.now()

  report('scanning', { message: `Scanning ${rootName}` })
  const rekordboxDir = path.join(root, 'PIONEER', 'rekordbox')
  const deviceLibraryPath = path.join(rekordboxDir, 'exportLibrary.db')
  const exportPdbPath = path.join(rekordboxDir, 'export.pdb')
  const [hasDeviceLibrary, hasExportPdb, anlz] = await Promise.all([
    fileExists(deviceLibraryPath),
    fileExists(exportPdbPath),
    listFiles(path.join(root, 'PIONEER', 'USBANLZ'), file => ANLZ_EXT_RE.test(file), MAX_ANLZ_FILES),
  ])
  if (!hasDeviceLibrary && !hasExportPdb && anlz.files.length === 0) {
    throw new Error(`${rootName} is not a Rekordbox USB: no /PIONEER/rekordbox library or analysis files were found.`)
  }
  if (anlz.capped) warnings.push(`Analysis scan stopped after ${MAX_ANLZ_FILES.toLocaleString()} files.`)
  const exportStat = await fs.stat(hasDeviceLibrary ? deviceLibraryPath : hasExportPdb ? exportPdbPath : root).catch(() => null)

  report('reading', { message: hasDeviceLibrary ? 'Reading the Rekordbox device library' : 'Reading the Rekordbox export' })
  let library = null
  let parserMode = 'analysis-only'
  if (hasDeviceLibrary) {
    try {
      library = await readDeviceLibraryPlus(deviceLibraryPath, workDir || sessionDir)
      parserMode = 'device-library'
    } catch (error) {
      warnings.push(`exportLibrary.db could not be read (${error instanceof Error ? error.message : String(error)}). Falling back to export.pdb.`)
    }
  }
  let pdbTracks = []
  if (!library && hasExportPdb) {
    const pdb = await parsePdbIfParserAvailable(exportPdbPath)
    warnings.push(...pdb.warnings)
    pdbTracks = pdb.tracks
    if (pdbTracks.length > 0) parserMode = 'export-pdb'
  }
  const sourceKey = sourceKeyFor(rootName, library?.property)

  report('parsing', { completed: 0, total: anlz.files.length, message: 'Parsing analysis files' })
  const analysis = await parseAnlzLibrary(anlz.files, root, {
    collectWaveforms: true,
    onProgress: (completed, total) => {
      if (completed === total || completed % 25 === 0) report('parsing', { completed, total, message: 'Parsing analysis files' })
    },
  })
  warnings.push(...analysis.warnings.slice(0, 50))
  if (analysis.warnings.length > 50) warnings.push(`${analysis.warnings.length - 50} more analysis warnings were not listed.`)

  const rows = library ? library.tracks : pdbTracks.map(track => ({
    title: track.name, artist: track.artist, album: track.album, genre: track.genre, label: track.label, key: track.key,
    color: track.color, bpm: track.bpm, durationSec: track.durationSec, rating: track.rating, comment: track.comments,
    devicePath: track.location, fileName: track.filename,
  }))
  const { joined, unmatched } = joinLibraryAndAnalysis(rows, analysis.tracks, root)
  const entries = [...joined, ...unmatched.map(track => ({ row: null, analysis: track }))]

  await fs.mkdir(sessionDir, { recursive: true })
  const tracks = []
  const indexTracks = []
  const seen = new Map()
  for (const entry of entries) {
    const track = buildTrack({ ...entry, sourceKey })
    if (seen.has(track.identityKey)) continue // the same Rekordbox track exported twice onto one USB
    const detail = entry.analysis?.waveformDetail ?? null
    track.fingerprint = fingerprintTrack(track, detail)
    if (detail?.length) await fs.writeFile(path.join(sessionDir, `${sha1(track.identityKey)}.gz`), zlib.gzipSync(detail, { level: 9 }))
    seen.set(track.identityKey, track)
    tracks.push(track)
    if (entry.analysis || track.devicePath) indexTracks.push(toIndexTrack(entry.analysis, track))
  }
  const contentIdentity = new Map(tracks.filter(track => track.contentId).map(track => [track.contentId, track.identityKey]))
  const playlists = (library?.playlists ?? []).map(playlist => ({
    ...playlist,
    isFolder: playlist.attribute === 1,
    trackIdentityKeys: (library?.playlistTracks ?? [])
      .filter(member => member.playlistId === playlist.playlistId)
      .sort((a, b) => a.position - b.position)
      .map(member => contentIdentity.get(member.contentId))
      .filter(Boolean),
  }))

  const summary = {
    rootName,
    rootPath: root,
    sourceKey,
    parserMode,
    deviceName: library?.property?.deviceName ?? null,
    dbVersion: library?.property?.dbVersion ?? null,
    dbCreatedDate: library?.property?.createdDate ?? null,
    masterDbId: tracks.find(track => track.masterDbId)?.masterDbId ?? null,
    exportModifiedAt: exportStat ? exportStat.mtime.toISOString() : null,
    trackCount: tracks.length,
    playlistCount: playlists.filter(playlist => !playlist.isFolder).length,
    cueCount: tracks.reduce((sum, track) => sum + track.cues.length, 0),
    waveformCount: tracks.filter(track => track.hasWaveform).length,
    analysisFileCount: anlz.files.length,
    warnings,
    elapsedMs: Date.now() - startedAt,
  }
  importLog?.info('Rekordbox library parsed', { rootName, parserMode, trackCount: summary.trackCount, playlistCount: summary.playlistCount, elapsedMs: summary.elapsedMs })
  return {
    summary,
    tracks,
    playlists,
    indexLibrary: {
      id: `rekordbox-usb-native:${sourceKey}:${Date.now()}`,
      source: 'rekordbox_usb',
      importedAt: new Date().toISOString(),
      tracks: indexTracks,
      warnings,
      stats: {
        totalTracks: indexTracks.length,
        tracksWithCues: indexTracks.filter(track => track.cues.length > 0).length,
        cues: summary.cueCount,
        loops: 0,
        detectedPdbFiles: hasExportPdb ? 1 : 0,
        detectedAnlzFiles: anlz.files.length,
        tracksWithBeatGrids: indexTracks.filter(track => track.beatGrid.length > 0).length,
        beatGridBeats: indexTracks.reduce((sum, track) => sum + track.beatGrid.length, 0),
      },
    },
  }
}

/** Reads one track's compressed waveform from the session directory, or null when it has none. */
async function readSessionWaveform(sessionDir, identityKey) {
  try {
    return await fs.readFile(path.join(sessionDir, `${sha1(identityKey)}.gz`))
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  }
}

module.exports = {
  importRekordboxLibrary,
  readSessionWaveform,
  joinLibraryAndAnalysis,
  compactBeatGrid,
  identityFor,
  sourceKeyFor,
  waveformObjectName: identityKey => `${sha1(identityKey)}.gz`,
  IMPORT_STAGES,
  IMPORT_FORMAT_VERSION,
}
