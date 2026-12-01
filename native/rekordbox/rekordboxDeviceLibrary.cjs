'use strict'

// Reads a Rekordbox Device Library Plus database (/PIONEER/rekordbox/exportLibrary.db) in the Electron main process.
// The file is SQLCipher 4 encrypted (PBKDF2-HMAC-SHA512, 256,000 iterations, AES-256-CBC pages, HMAC-SHA512 per page).
// Pages are decrypted here with node:crypto into a private temporary plaintext copy, which is opened read-only with the
// built-in node:sqlite module and deleted before returning. No native module is needed and the USB is never written.
//
// The passphrase is the fixed key Rekordbox uses for every exported device library. It is published by pyrekordbox
// (MIT License, https://github.com/dylanljones/pyrekordbox), whose DeviceLibraryPlus reader this module follows.

const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')

const DEVICE_LIBRARY_PASSPHRASE = Buffer.from(
  'cjhnZGRucjRrODQ3ODMwYXI2Y3F6YmtrMGVsNnF5dG1iM3RyYmJ4ODA1am03NHZlejY0aTVvOGZucnFyeXFscw==',
  'base64',
).toString('utf8')
const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'latin1')
const SALT_BYTES = 16
const KDF_ITERATIONS = 256000
const PAGE_SIZE_CANDIDATES = [4096, 1024, 2048, 8192, 16384, 32768, 65536]
const RESERVE_BYTES = 80 // 16-byte IV + 64-byte HMAC-SHA512

/**
 * Decrypts a SQLCipher 4 database buffer. Every page's HMAC is verified first, so a wrong key, a different cipher
 * configuration or a damaged file fails with a clear error instead of producing a garbage database.
 */
function decryptSqlcipher4(buffer, passphrase = DEVICE_LIBRARY_PASSPHRASE) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 1024) throw new Error('The Rekordbox device library is empty or truncated.')
  if (buffer.subarray(0, 16).equals(SQLITE_HEADER)) return Buffer.from(buffer) // already plaintext
  const salt = buffer.subarray(0, SALT_BYTES)
  const key = crypto.pbkdf2Sync(Buffer.from(passphrase, 'utf8'), salt, KDF_ITERATIONS, 32, 'sha512')
  const hmacKey = crypto.pbkdf2Sync(key, Buffer.from(salt.map(byte => byte ^ 0x3a)), 2, 32, 'sha512')
  const pageSize = PAGE_SIZE_CANDIDATES.find(size => buffer.length % size === 0 && verifyPage(buffer, 0, size, hmacKey))
  if (!pageSize) throw new Error('The Rekordbox device library could not be unlocked. It may come from an unsupported Rekordbox version.')
  const plain = Buffer.alloc(buffer.length)
  const pages = buffer.length / pageSize
  for (let index = 0; index < pages; index++) {
    if (!verifyPage(buffer, index, pageSize, hmacKey)) throw new Error(`The Rekordbox device library is damaged (page ${index + 1} failed its integrity check).`)
    const page = buffer.subarray(index * pageSize, (index + 1) * pageSize)
    const start = index === 0 ? SALT_BYTES : 0
    const end = pageSize - RESERVE_BYTES
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, page.subarray(end, end + 16))
    decipher.setAutoPadding(false)
    Buffer.concat([decipher.update(page.subarray(start, end)), decipher.final()]).copy(plain, index * pageSize + start)
  }
  SQLITE_HEADER.copy(plain, 0)
  return plain
}

function verifyPage(buffer, index, pageSize, hmacKey) {
  const page = buffer.subarray(index * pageSize, (index + 1) * pageSize)
  if (page.length !== pageSize) return false
  const start = index === 0 ? SALT_BYTES : 0
  const end = pageSize - RESERVE_BYTES
  const pageNumber = Buffer.alloc(4)
  pageNumber.writeUInt32LE(index + 1)
  const digest = crypto.createHmac('sha512', hmacKey).update(page.subarray(start, end + 16)).update(pageNumber).digest()
  return crypto.timingSafeEqual(digest, page.subarray(end + 16, end + RESERVE_BYTES))
}

function text(value) {
  if (value == null) return null
  const result = String(value).replace(/\u0000/g, '').trim()
  return result || null
}

function int(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.trunc(number) : null
}

/** Opens the decrypted copy and reads tracks (with their names resolved), playlists and playlist membership. */
function readPlainDeviceLibrary(plainPath) {
  const { DatabaseSync } = require('node:sqlite')
  const db = new DatabaseSync(plainPath, { readOnly: true })
  try {
    const tables = new Set(db.prepare("select name from sqlite_master where type = 'table'").all().map(row => row.name))
    if (!tables.has('content')) throw new Error('This Rekordbox device library has no track table.')
    const names = table => tables.has(table)
      ? new Map(db.prepare(`select ${table}_id as id, name from "${table}"`).all().map(row => [row.id, text(row.name)]))
      : new Map()
    const artists = names('artist')
    const albums = names('album')
    const genres = names('genre')
    const labels = names('label')
    const keys = names('key')
    const colors = names('color')
    const property = tables.has('property') ? db.prepare('select * from property limit 1').get() ?? null : null
    const tracks = db.prepare('select * from content order by content_id').all().map(row => ({
      contentId: int(row.content_id),
      masterDbId: int(row.masterDbId),
      masterContentId: int(row.masterContentId),
      title: text(row.title),
      subtitle: text(row.subtitle),
      artist: artists.get(row.artist_id_artist) ?? null,
      remixer: artists.get(row.artist_id_remixer) ?? null,
      originalArtist: artists.get(row.artist_id_originalArtist) ?? null,
      composer: artists.get(row.artist_id_composer) ?? null,
      album: albums.get(row.album_id) ?? null,
      genre: genres.get(row.genre_id) ?? null,
      label: labels.get(row.label_id) ?? null,
      key: keys.get(row.key_id) ?? null,
      color: colors.get(row.color_id) ?? null,
      bpm: int(row.bpmx100) ? int(row.bpmx100) / 100 : null,
      durationSec: int(row.length),
      trackNo: int(row.trackNo),
      rating: int(row.rating),
      comment: text(row.djComment),
      releaseYear: int(row.releaseYear),
      releaseDate: text(row.releaseDate),
      dateAdded: text(row.dateAdded),
      devicePath: text(row.path),
      fileName: text(row.fileName),
      fileSize: int(row.fileSize),
      fileType: int(row.fileType),
      bitrate: int(row.bitrate),
      bitDepth: int(row.bitDepth),
      sampleRate: int(row.samplingRate),
      isrc: text(row.isrc),
      analysisDataFilePath: text(row.analysisDataFilePath),
      cueUpdateCount: int(row.cueUpdateCount),
      analysisDataUpdateCount: int(row.analysisDataUpdateCount),
      informationUpdateCount: int(row.informationUpdateCount),
    }))
    const playlists = tables.has('playlist')
      ? db.prepare('select * from playlist order by playlist_id_parent, sequenceNo, playlist_id').all().map(row => ({
          playlistId: int(row.playlist_id),
          parentId: int(row.playlist_id_parent) || null,
          name: text(row.name) ?? 'Untitled playlist',
          sortOrder: int(row.sequenceNo) ?? 0,
          attribute: int(row.attribute) ?? 0,
        }))
      : []
    const playlistTracks = tables.has('playlist_content')
      ? db.prepare('select * from playlist_content order by playlist_id, sequenceNo').all().map(row => ({
          playlistId: int(row.playlist_id),
          contentId: int(row.content_id),
          position: int(row.sequenceNo) ?? 0,
        }))
      : []
    return {
      property: property ? {
        deviceName: text(property.deviceName),
        dbVersion: text(property.dbVersion),
        createdDate: text(property.createdDate),
        numberOfContents: int(property.numberOfContents),
        myTagMasterDbId: int(property.myTagMasterDBID),
      } : null,
      tracks,
      playlists,
      playlistTracks,
    }
  } finally {
    db.close()
  }
}

/** Decrypts exportLibrary.db into `workDir`, reads it and always removes the plaintext copy. */
async function readDeviceLibraryPlus(dbPath, workDir) {
  const encrypted = await fs.readFile(dbPath)
  const plain = decryptSqlcipher4(encrypted)
  await fs.mkdir(workDir, { recursive: true })
  const plainPath = path.join(workDir, `device-library-${crypto.randomUUID()}.sqlite`)
  await fs.writeFile(plainPath, plain, { mode: 0o600 })
  try {
    return readPlainDeviceLibrary(plainPath)
  } finally {
    await fs.rm(plainPath, { force: true })
  }
}

module.exports = { decryptSqlcipher4, readDeviceLibraryPlus, readPlainDeviceLibrary, DEVICE_LIBRARY_PASSPHRASE, RESERVE_BYTES, KDF_ITERATIONS }
