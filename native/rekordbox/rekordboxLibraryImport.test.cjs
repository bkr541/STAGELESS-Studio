'use strict'

const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const { DatabaseSync } = require('node:sqlite')
const { decryptSqlcipher4, readDeviceLibraryPlus, RESERVE_BYTES, KDF_ITERATIONS } = require('./rekordboxDeviceLibrary.cjs')
const { parseAnlzBuffer } = require('./rekordboxUsbBridge.cjs')
const { compactBeatGrid, identityFor, joinLibraryAndAnalysis, sourceKeyFor } = require('./rekordboxLibraryImport.cjs')
const { createRekordboxIndexStore } = require('./rekordboxIndexStore.cjs')

const PAGE = 4096

/** Builds a small device-library database whose pages keep the 80 reserved bytes SQLCipher needs. */
async function plainDeviceLibrary(dir) {
  const file = path.join(dir, 'plain.db')
  // An empty one-page database whose header already reserves 80 bytes per page; SQLite keeps that for every later page.
  const empty = Buffer.alloc(PAGE)
  empty.write('SQLite format 3\0', 0, 'latin1')
  empty.writeUInt16BE(PAGE, 16)
  empty[18] = 1; empty[19] = 1; empty[20] = RESERVE_BYTES; empty[21] = 64; empty[22] = 32; empty[23] = 32
  empty.writeUInt32BE(1, 24) // change counter
  empty.writeUInt32BE(1, 28) // pages
  empty.writeUInt32BE(4, 44) // schema format
  empty.writeUInt32BE(1, 56) // UTF-8
  empty.writeUInt32BE(1, 92) // version-valid-for = change counter
  empty.writeUInt32BE(3045000, 96)
  empty[100] = 0x0d // empty leaf table b-tree (sqlite_schema)
  empty.writeUInt16BE(PAGE - RESERVE_BYTES, 105) // cell content starts at the end of the usable area
  await fs.writeFile(file, empty)
  const db = new DatabaseSync(file)
  db.exec(`
    create table artist(artist_id integer primary key, name text);
    create table key(key_id integer primary key, name text);
    create table content(content_id integer primary key, title text, artist_id_artist integer, key_id integer, bpmx100 integer, length integer,
      path text, fileName text, masterDbId integer, masterContentId integer, analysisDataFilePath text);
    create table playlist(playlist_id integer primary key, sequenceNo integer, name text, attribute integer, playlist_id_parent integer);
    create table playlist_content(playlist_id integer, content_id integer, sequenceNo integer);
    create table property(deviceName text, dbVersion text, numberOfContents integer, createdDate text, myTagMasterDBID integer);
    insert into artist values (1, 'Deezy');
    insert into key values (1, '9A');
    insert into content values (1, 'Black Ice', 1, 1, 11426, 189, '/Contents/a.wav', 'a.wav', 458729171, 195523623, '/PIONEER/USBANLZ/P001/0001/ANLZ0000.DAT');
    insert into content values (2, 'No Master', null, null, 14000, 200, '/Contents/b.wav', 'b.wav', null, null, null);
    insert into playlist values (4, 0, 'Open Decks', 0, 0);
    insert into playlist_content values (4, 2, 0), (4, 1, 1);
    insert into property values ('', '1000', 2, '2026-11-06', 1470868683);
  `)
  db.exec('vacuum')
  db.close()
  return fs.readFile(file)
}

/** The inverse of decryptSqlcipher4, with SQLCipher 4 defaults, so the reader can be tested without a real USB export. */
function encryptSqlcipher4(plain, passphrase) {
  const salt = crypto.randomBytes(16)
  const key = crypto.pbkdf2Sync(Buffer.from(passphrase, 'utf8'), salt, KDF_ITERATIONS, 32, 'sha512')
  const hmacKey = crypto.pbkdf2Sync(key, Buffer.from(salt.map(byte => byte ^ 0x3a)), 2, 32, 'sha512')
  const out = Buffer.alloc(plain.length)
  for (let index = 0; index < plain.length / PAGE; index++) {
    const page = plain.subarray(index * PAGE, (index + 1) * PAGE)
    const start = index === 0 ? 16 : 0
    const end = PAGE - RESERVE_BYTES
    const iv = crypto.randomBytes(16)
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv)
    cipher.setAutoPadding(false)
    const encrypted = Buffer.concat([cipher.update(page.subarray(start, end)), cipher.final()])
    const target = out.subarray(index * PAGE, (index + 1) * PAGE)
    if (index === 0) salt.copy(target, 0)
    encrypted.copy(target, start)
    iv.copy(target, end)
    const pageNumber = Buffer.alloc(4)
    pageNumber.writeUInt32LE(index + 1)
    crypto.createHmac('sha512', hmacKey).update(target.subarray(start, end + 16)).update(pageNumber).digest().copy(target, end + 16)
  }
  return out
}

test('decrypts a SQLCipher 4 device library and reads tracks, identities and playlists', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'stageless-rb-devicelib-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const plain = await plainDeviceLibrary(dir)
  const { DEVICE_LIBRARY_PASSPHRASE } = require('./rekordboxDeviceLibrary.cjs')
  const encrypted = encryptSqlcipher4(plain, DEVICE_LIBRARY_PASSPHRASE)
  assert.notDeepEqual(encrypted.subarray(0, 16), plain.subarray(0, 16))
  const dbPath = path.join(dir, 'exportLibrary.db')
  await fs.writeFile(dbPath, encrypted)

  const library = await readDeviceLibraryPlus(dbPath, path.join(dir, 'work'))
  assert.equal(library.tracks.length, 2)
  assert.deepEqual(
    { title: library.tracks[0].title, artist: library.tracks[0].artist, key: library.tracks[0].key, bpm: library.tracks[0].bpm, master: [library.tracks[0].masterDbId, library.tracks[0].masterContentId] },
    { title: 'Black Ice', artist: 'Deezy', key: '9A', bpm: 114.26, master: [458729171, 195523623] },
  )
  assert.deepEqual(library.playlists.map(playlist => playlist.name), ['Open Decks'])
  assert.deepEqual(library.playlistTracks.map(member => member.contentId), [2, 1])
  assert.equal(library.property.createdDate, '2026-11-06')
  assert.deepEqual(await fs.readdir(path.join(dir, 'work')), [], 'the plaintext copy is deleted after reading')

  const tampered = Buffer.from(encrypted)
  tampered[PAGE + 100] ^= 0xff
  assert.throws(() => decryptSqlcipher4(tampered), /damaged/)
  assert.throws(() => decryptSqlcipher4(encrypted, 'not-the-key'), /could not be unlocked/)
})

function tag(fourcc, body, headerLen = 12) {
  const buffer = Buffer.alloc(headerLen + body.length)
  buffer.write(fourcc, 0, 'ascii')
  buffer.writeUInt32BE(headerLen, 4)
  buffer.writeUInt32BE(headerLen + body.length, 8)
  body.copy(buffer, headerLen)
  return buffer
}

test('reads the plain waveforms from analysis files and skips the colour ones', () => {
  const detail = Buffer.from([1, 2, 3, 4, 5, 6])
  const preview = Buffer.alloc(400, 7)
  const header = Buffer.alloc(28)
  header.write('PMAI', 0, 'ascii')
  header.writeUInt32BE(28, 4)
  const file = Buffer.concat([header, tag('PWV3', detail, 24), tag('PWAV', preview, 20), tag('PWV5', Buffer.alloc(10, 9), 24)])
  file.writeUInt32BE(file.length, 8)
  const parsed = parseAnlzBuffer(file, '/Volumes/X/PIONEER/USBANLZ/P001/0001/ANLZ0000.EXT')
  assert.deepEqual([...parsed.waveformDetail], [...detail])
  assert.equal(parsed.waveformPreview.length, 400)
})

test('keys tracks by their master library id, then device id, then path, and joins analysis by its file', () => {
  const sourceKey = sourceKeyFor('REVERIE', { createdDate: '2026-11-06', myTagMasterDbId: 1 })
  assert.equal(identityFor({ masterDbId: 4, masterContentId: 9, contentId: 1 }, sourceKey), 'm:4:9')
  assert.equal(identityFor({ contentId: 12 }, sourceKey), `c:${sourceKey}:12`)
  assert.equal(identityFor({ devicePath: '/Contents/A.WAV' }, sourceKey), `p:${sourceKey}:/contents/a.wav`)
  assert.notEqual(sourceKeyFor('REVERIE', { createdDate: '2026-12-01' }), sourceKey)

  const root = '/Volumes/REVERIE'
  const analysis = [
    { location: '/Contents/a.wav', analysisFilePaths: [`${root}/PIONEER/USBANLZ/P001/0001/ANLZ0000.DAT`, `${root}/PIONEER/USBANLZ/P001/0001/ANLZ0000.EXT`] },
    { location: '/Contents/b.wav', analysisFilePaths: [`${root}/PIONEER/USBANLZ/P002/0002/ANLZ0000.DAT`] },
    { location: '/Contents/orphan.wav', analysisFilePaths: [`${root}/PIONEER/USBANLZ/P003/0003/ANLZ0000.DAT`] },
  ]
  const { joined, unmatched } = joinLibraryAndAnalysis([
    { contentId: 1, analysisDataFilePath: '/PIONEER/USBANLZ/P001/0001/ANLZ0000.DAT', devicePath: '/Contents/renamed.wav' },
    { contentId: 2, analysisDataFilePath: null, devicePath: '/CONTENTS/B.WAV' },
  ], analysis, root)
  assert.equal(joined[0].analysis, analysis[0])
  assert.equal(joined[1].analysis, analysis[1])
  assert.deepEqual(unmatched, [analysis[2]])
})

test('stores beat grids compactly with downbeats and tempo changes', () => {
  assert.equal(compactBeatGrid([]), null)
  assert.deepEqual(compactBeatGrid([
    { timeSec: 0.1, isDownbeat: true, bpm: 128 },
    { timeSec: 0.56875, isDownbeat: false, bpm: 128 },
    { timeSec: 1.0375, isDownbeat: false, bpm: 130 },
  ]), { timesMs: [100, 569, 1038], downbeats: [0], tempo: [[0, 128], [2, 130]] })
})

test('index store records a library import and only marks the export synced after the cloud upload', async t => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stageless-rb-library-index-'))
  t.after(() => fs.rm(baseDir, { recursive: true, force: true }))
  const store = createRekordboxIndexStore({ baseDir })
  const indexLibrary = { id: 'x', source: 'rekordbox_usb', importedAt: '', warnings: [], stats: {}, tracks: [{ trackId: 'm:1:2', name: 'A', location: '/Contents/a.wav', filename: 'a.wav', rekordboxIdentityKey: 'm:1:2', cues: [], beatGrid: [] }] }
  const summary = { parserMode: 'device-library', trackCount: 1, playlistCount: 3, analysisFileCount: 2, warnings: [], sourceKey: 'abc', exportModifiedAt: '2026-11-29T07:45:26.000Z' }
  const imported = await store.persistLibraryImport('/Volumes/REVERIE', { indexLibrary, summary })
  assert.equal(imported.playlistCount, 3)
  assert.equal(imported.cloudSyncedAt, null)
  assert.deepEqual(await store.listSyncedRoots(), [])
  const synced = await store.markCloudSynced('/Volumes/REVERIE')
  assert.ok(synced.cloudSyncedAt)
  assert.equal(synced.exportModifiedAt, '2026-11-29T07:45:26.000Z')
  assert.deepEqual(await store.listSyncedRoots(), [{ rootPath: path.resolve('/Volumes/REVERIE'), exportModifiedAt: '2026-11-29T07:45:26.000Z' }])
  const hit = await store.lookupTracks(['/Volumes/REVERIE/Contents/a.wav'])
  assert.equal(hit.library.tracks[0].rekordboxIdentityKey, 'm:1:2')
  // Deleting that library from the account clears its mark by source key; the USB does not have to be selected or mounted.
  assert.equal((await store.clearCloudSynced('other')).cloudSyncedAt, synced.cloudSyncedAt)
  assert.equal((await store.clearCloudSynced('abc')).cloudSyncedAt, null)
  assert.deepEqual(await store.listSyncedRoots(), [])
})

test('resolves a library track to its audio file on a mounted USB, and never outside that USB', async t => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stageless-rb-resolve-index-'))
  const usb = await fs.mkdtemp(path.join(os.tmpdir(), 'stageless-rb-resolve-usb-'))
  t.after(() => Promise.all([fs.rm(baseDir, { recursive: true, force: true }), fs.rm(usb, { recursive: true, force: true })]))
  await fs.mkdir(path.join(usb, 'Contents'), { recursive: true })
  await fs.writeFile(path.join(usb, 'Contents', 'a.wav'), 'RIFF')
  const store = createRekordboxIndexStore({ baseDir })
  const tracks = [
    { trackId: 'a', name: 'A', location: '/Contents/a.wav', rekordboxIdentityKey: 'm:1:2', cues: [], beatGrid: [] },
    { trackId: 'b', name: 'B', location: '/../outside.wav', rekordboxIdentityKey: 'm:1:3', cues: [], beatGrid: [] },
    { trackId: 'c', name: 'C', location: '/Contents/missing.wav', rekordboxIdentityKey: 'm:1:4', cues: [], beatGrid: [] },
  ]
  await store.persistLibraryImport(usb, { indexLibrary: { tracks, stats: {} }, summary: { trackCount: 3, warnings: [] } })
  const found = await store.resolveTrackFile('m:1:2')
  assert.equal(found.filePath, path.join(usb, 'Contents', 'a.wav'))
  assert.equal(await store.resolveTrackFile('m:1:3'), null)
  assert.equal(await store.resolveTrackFile('m:1:4'), null)
  assert.equal(await store.resolveTrackFile('m:9:9'), null)
})
