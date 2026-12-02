'use strict'

const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')

const INDEX_SCHEMA_VERSION = 1

function rootKey(rootPath) {
  return crypto.createHash('sha1').update(path.resolve(rootPath)).digest('hex').slice(0, 16)
}

function normalizeLookupValue(value) {
  return String(value || '').trim().replace(/\\/g, '/').toLowerCase()
}

function buildTrackLookup(tracks) {
  const byLocation = Object.create(null)
  const byFilename = Object.create(null)
  tracks.forEach((track, index) => {
    const location = normalizeLookupValue(track.location)
    const filename = normalizeLookupValue(track.filename || (location ? path.posix.basename(location) : ''))
    if (location) byLocation[location] = index
    if (filename) (byFilename[filename] ||= []).push(index)
  })
  return { byLocation, byFilename }
}

function createRekordboxIndexStore({ baseDir }) {
  if (!baseDir) throw new Error('A Rekordbox index directory is required.')
  const manifestPath = path.join(baseDir, 'manifest.json')
  const payloadCache = new Map()

  async function readJson(filePath, fallback) {
    try {
      return JSON.parse(await fs.readFile(filePath, 'utf8'))
    } catch (error) {
      if (error?.code === 'ENOENT') return fallback
      throw error
    }
  }

  async function readManifest() {
    return readJson(manifestPath, { schemaVersion: INDEX_SCHEMA_VERSION, selectedRootPath: null, indexes: {} })
  }

  async function writeJson(filePath, value) {
    await fs.mkdir(baseDir, { recursive: true })
    await fs.writeFile(filePath, JSON.stringify(value), 'utf8')
  }

  function toStatus(manifest) {
    const selectedRootPath = manifest.selectedRootPath || null
    const selectedRootName = selectedRootPath ? path.basename(selectedRootPath) : null
    const indexed = selectedRootPath ? manifest.indexes?.[rootKey(selectedRootPath)] : null
    return {
      available: true,
      selectedRootPath,
      selectedRootName,
      hasIndex: Boolean(indexed),
      syncedAt: indexed?.syncedAt ?? null,
      parserMode: indexed?.parserMode ?? null,
      trackCount: indexed?.trackCount ?? 0,
      detectedPdbFiles: indexed?.detectedPdbFiles ?? 0,
      detectedAnlzFiles: indexed?.detectedAnlzFiles ?? 0,
      warningCount: indexed?.warningCount ?? 0,
      playlistCount: indexed?.playlistCount ?? 0,
      sourceKey: indexed?.sourceKey ?? null,
      exportModifiedAt: indexed?.exportModifiedAt ?? null,
      cloudSyncedAt: indexed?.cloudSyncedAt ?? null,
    }
  }

  async function getStatus() {
    return toStatus(await readManifest())
  }

  async function selectRoot(rootPath) {
    const resolvedRoot = path.resolve(rootPath)
    const manifest = await readManifest()
    manifest.schemaVersion = INDEX_SCHEMA_VERSION
    manifest.selectedRootPath = resolvedRoot
    manifest.indexes ||= {}
    await writeJson(manifestPath, manifest)
    return toStatus(manifest)
  }

  async function persistScan(rootPath, result) {
    if (!result?.library) throw new Error('The Rekordbox scan did not produce a library to index.')
    const resolvedRoot = path.resolve(rootPath)
    const key = rootKey(resolvedRoot)
    const syncedAt = new Date().toISOString()
    const payload = {
      schemaVersion: INDEX_SCHEMA_VERSION,
      rootPath: resolvedRoot,
      rootName: path.basename(resolvedRoot),
      syncedAt,
      library: result.library,
      lookup: buildTrackLookup(result.library.tracks),
    }
    await writeJson(path.join(baseDir, `${key}.json`), payload)
    payloadCache.set(key, payload)

    const manifest = await readManifest()
    manifest.schemaVersion = INDEX_SCHEMA_VERSION
    manifest.selectedRootPath = resolvedRoot
    manifest.indexes ||= {}
    manifest.indexes[key] = {
      syncedAt,
      parserMode: result.parserMode ?? null,
      trackCount: result.library.tracks.length,
      detectedPdbFiles: result.detectedPdbFiles ?? 0,
      detectedAnlzFiles: result.detectedAnlzFiles ?? 0,
      warningCount: result.warnings?.length ?? 0,
    }
    await writeJson(manifestPath, manifest)
    return toStatus(manifest)
  }

  /** Saves a library import's track-load index and what it was imported from; cloud sync is recorded separately. */
  async function persistLibraryImport(rootPath, { indexLibrary, summary }) {
    const resolvedRoot = path.resolve(rootPath)
    const key = rootKey(resolvedRoot)
    const syncedAt = new Date().toISOString()
    const payload = {
      schemaVersion: INDEX_SCHEMA_VERSION,
      rootPath: resolvedRoot,
      rootName: path.basename(resolvedRoot),
      syncedAt,
      library: indexLibrary,
      lookup: buildTrackLookup(indexLibrary.tracks),
    }
    await writeJson(path.join(baseDir, `${key}.json`), payload)
    payloadCache.set(key, payload)
    const manifest = await readManifest()
    manifest.schemaVersion = INDEX_SCHEMA_VERSION
    manifest.selectedRootPath = resolvedRoot
    manifest.indexes ||= {}
    const previous = manifest.indexes[key] || {}
    manifest.indexes[key] = {
      ...previous,
      rootPath: resolvedRoot,
      syncedAt,
      parserMode: summary.parserMode ?? null,
      trackCount: summary.trackCount ?? indexLibrary.tracks.length,
      playlistCount: summary.playlistCount ?? 0,
      detectedPdbFiles: indexLibrary.stats?.detectedPdbFiles ?? 0,
      detectedAnlzFiles: summary.analysisFileCount ?? 0,
      warningCount: summary.warnings?.length ?? 0,
      sourceKey: summary.sourceKey ?? null,
      pendingExportModifiedAt: summary.exportModifiedAt ?? null,
    }
    await writeJson(manifestPath, manifest)
    return toStatus(manifest)
  }

  /** Records a finished cloud upload: the export it came from is now the one known to be in the library. */
  async function markCloudSynced(rootPath) {
    const key = rootKey(path.resolve(rootPath))
    const manifest = await readManifest()
    const entry = manifest.indexes?.[key]
    if (!entry) return toStatus(manifest)
    entry.cloudSyncedAt = new Date().toISOString()
    entry.exportModifiedAt = entry.pendingExportModifiedAt ?? entry.exportModifiedAt ?? null
    delete entry.pendingExportModifiedAt
    await writeJson(manifestPath, manifest)
    return toStatus(manifest)
  }

  /** A library was deleted from the account: the USB it came from is no longer known to be in it (its scanned index stays for playback). Works whether or not that USB is mounted. */
  async function clearCloudSynced(sourceKey) {
    const manifest = await readManifest()
    let changed = false
    for (const entry of Object.values(manifest.indexes || {})) {
      if (entry?.sourceKey === sourceKey && (entry.cloudSyncedAt || entry.pendingExportModifiedAt)) {
        delete entry.cloudSyncedAt
        delete entry.pendingExportModifiedAt
        changed = true
      }
    }
    if (changed) await writeJson(manifestPath, manifest)
    return toStatus(manifest)
  }

  /** Every root that has finished a cloud sync, with the export time it was synced from. */
  async function listSyncedRoots() {
    const manifest = await readManifest()
    return Object.values(manifest.indexes || {})
      .filter(entry => entry?.rootPath && entry.cloudSyncedAt)
      .map(entry => ({ rootPath: entry.rootPath, exportModifiedAt: entry.exportModifiedAt ?? null }))
  }

  /**
   * Finds the audio file for a Rekordbox library track (by its identity key) on any indexed USB that is mounted now.
   * The path always comes from the index, never from the caller, and must stay inside that USB's root.
   */
  async function resolveTrackFile(identityKey) {
    const key = String(identityKey || '')
    if (!key) return null
    const manifest = await readManifest()
    for (const [indexKey, entry] of Object.entries(manifest.indexes || {})) {
      const rootPath = entry?.rootPath ? path.resolve(entry.rootPath) : null
      if (!rootPath) continue
      let payload = payloadCache.get(indexKey)
      if (!payload) {
        payload = await readJson(path.join(baseDir, `${indexKey}.json`), null)
        if (!payload?.library) continue
        payloadCache.set(indexKey, payload)
      }
      const track = payload.library.tracks.find(candidate => candidate.rekordboxIdentityKey === key)
      if (!track?.location) continue
      const filePath = path.resolve(rootPath, `.${String(track.location).replace(/\\/g, '/').startsWith('/') ? '' : '/'}${String(track.location).replace(/\\/g, '/')}`)
      const relative = path.relative(rootPath, filePath)
      if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) continue
      try {
        const stat = await fs.stat(filePath)
        if (stat.isFile()) return { filePath, rootName: path.basename(rootPath), size: stat.size }
      } catch {
        // Not mounted, or the file moved: try the next indexed USB.
      }
    }
    return null
  }

  async function lookupTracks(filePaths) {
    const manifest = await readManifest()
    const selectedRootPath = manifest.selectedRootPath ? path.resolve(manifest.selectedRootPath) : null
    if (!selectedRootPath) return { available: true, hasIndex: false, hitCount: 0, library: null }

    const key = rootKey(selectedRootPath)
    if (!manifest.indexes?.[key]) {
      return { available: true, hasIndex: false, hitCount: 0, library: null, selectedRootPath }
    }

    let payload = payloadCache.get(key)
    if (!payload) {
      payload = await readJson(path.join(baseDir, `${key}.json`), null)
      if (!payload?.library || !payload?.lookup) {
        return { available: true, hasIndex: false, hitCount: 0, library: null, selectedRootPath }
      }
      payloadCache.set(key, payload)
    }

    const matchedIndexes = new Set()
    for (const requestedPath of Array.isArray(filePaths) ? filePaths : []) {
      const resolvedPath = path.resolve(String(requestedPath || ''))
      const relativePath = path.relative(selectedRootPath, resolvedPath)
      if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) continue

      const normalizedFullPath = normalizeLookupValue(resolvedPath)
      const normalizedRelativePath = normalizeLookupValue(`/${relativePath}`)
      const directIndex = payload.lookup.byLocation[normalizedFullPath]
        ?? payload.lookup.byLocation[normalizedRelativePath]
        ?? payload.lookup.byLocation[normalizeLookupValue(relativePath)]
      if (Number.isInteger(directIndex)) {
        matchedIndexes.add(directIndex)
        continue
      }

      const filenameMatches = payload.lookup.byFilename[normalizeLookupValue(path.basename(resolvedPath))] || []
      if (filenameMatches.length === 1) matchedIndexes.add(filenameMatches[0])
    }

    const tracks = Array.from(matchedIndexes, index => payload.library.tracks[index]).filter(Boolean)
    return {
      available: true,
      hasIndex: true,
      hitCount: tracks.length,
      selectedRootPath,
      selectedRootName: path.basename(selectedRootPath),
      syncedAt: payload.syncedAt,
      library: tracks.length > 0 ? { ...payload.library, tracks } : null,
    }
  }

  return { getStatus, selectRoot, persistScan, persistLibraryImport, markCloudSynced, clearCloudSynced, listSyncedRoots, resolveTrackFile, lookupTracks }
}

module.exports = { createRekordboxIndexStore, buildTrackLookup, INDEX_SCHEMA_VERSION }
