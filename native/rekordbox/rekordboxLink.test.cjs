'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { parseRekordboxSnapshot } = require('./link/rekordboxLinkParser.cjs')
const { createRekordboxLinkReader, PAUSE_AFTER_MS } = require('./link/rekordboxLinkReader.cjs')
const fixture = require('./link/rekordboxLinkFixture.json')

// The fixture is Rekordbox 7.2.17's window (Performance mode, 2Deck Horizontal) from the 2026-12-01 recording; the expected values are
// what the screenshots taken at that moment showed.
test('reads both decks from a real Rekordbox window', () => {
  const parsed = parseRekordboxSnapshot(fixture)
  assert.equal(parsed.layout, '2Deck Horizontal'); assert.equal(parsed.layoutSupported, true); assert.equal(parsed.mode, 'PERFORMANCE')
  const [one, two] = parsed.decks
  assert.deepEqual([one.title, one.key, one.trackBpm, one.currentBpm, one.beatSync], ['Ayesha Er__ica - Yummy [CHOMP Remix]', '2A', 91, 95.56, true])
  assert.deepEqual([one.elapsed, one.remaining], [59, 104.5]) // screen: -01:44.5 and 00:59.0
  assert.equal(one.pitchPercent, 5.01) // not shown as a percentage on this deck; derived from the two BPMs
  assert.deepEqual([two.artist, two.key, two.pitchPercent, two.pitchRange], ['Deezy', '9A', -16.3, '±10'])
  assert.deepEqual([two.elapsed, two.remaining], [110, 79.8]) // screen: 01:50.0 and -01:19.8
})

test('an empty deck reads as not loaded, and a layout other than 2Deck Horizontal is flagged', () => {
  const emptyRight = { ...fixture, elements: fixture.elements.filter(el => !(el.x >= 864 && (el.w ?? 0) >= 300 && el.hh >= 16)) }
  assert.equal(parseRekordboxSnapshot(emptyRight).decks[1].loaded, false)
  const fourDeck = { ...fixture, elements: fixture.elements.map(el => el.v === '2Deck Horizontal' ? { ...el, v: '4Deck Horizontal' } : el) }
  assert.equal(parseRekordboxSnapshot(fourDeck).layoutSupported, false)
  assert.deepEqual(parseRekordboxSnapshot({ elements: [] }).decks, [])
})

function fakeReader(options = {}) {
  const proc = new EventEmitter(); proc.stdout = new EventEmitter(); proc.stderr = new EventEmitter(); proc.stdin = { end() {} }; proc.kill = () => { proc.killed = true }
  const states = []; let clock = 1000, args = null
  const reader = createRekordboxLinkReader({ platform: 'darwin', binaryPath: '/x/rbax', exists: () => true, now: () => clock, onState: s => states.push(s), spawn: (_bin, a) => { args = a; return proc }, ...options })
  return { reader, proc, states, tick: ms => { clock += ms }, args: () => args, send: object => proc.stdout.emit('data', Buffer.from(`${JSON.stringify(object)}\n`)) }
}

test('only runs on macOS, and says so when the reader is missing', () => {
  assert.equal(createRekordboxLinkReader({ platform: 'win32' }).start().status, 'unsupported')
  assert.equal(createRekordboxLinkReader({ platform: 'darwin', binaryPath: '/none', exists: () => false }).start().status, 'missing-reader')
})

test('infers play and pause from the elapsed time moving', () => {
  const { reader, send, tick, args } = fakeReader()
  reader.start(); assert.deepEqual(args(), ['stream', '--prompt'])
  send({ type: 'status', status: 'running' })
  const at = elapsed => ({ ...fixture, elements: fixture.elements.map(el => el.v === '00:59' ? { ...el, v: elapsed } : el) })
  send(at('00:59')); assert.equal(reader.getState().decks[0].playing, false) // first reading: nothing has moved yet
  tick(250); send(at('01:00')); assert.equal(reader.getState().decks[0].playing, true)
  tick(PAUSE_AFTER_MS + 100); send(at('01:00')); assert.equal(reader.getState().decks[0].playing, false)
  assert.equal(reader.getState().status, 'connected')
})

test('waits for a missing permission and connects when it is granted; reports a closed Rekordbox; stops its process', () => {
  const { reader, send, proc } = fakeReader()
  reader.start()
  send({ type: 'status', status: 'not-running' }); assert.equal(reader.getState().status, 'not-running')
  send({ type: 'status', status: 'permission-missing' }); assert.equal(reader.getState().status, 'permission-missing')
  assert.match(reader.getState().message, /Waiting for permission/)
  send({ type: 'status', status: 'running' }); assert.equal(reader.getState().status, 'connected') // granted: no restart or toggle needed
  proc.emit('exit', 1); assert.equal(reader.getState().status, 'error') // any exit while on is an error now, not a missing permission
  reader.start(); reader.stop(); assert.equal(reader.getState().status, 'off')
})

test('ignores partial and broken lines, and joins a line split across reads', () => {
  const { reader, proc } = fakeReader()
  reader.start(); proc.stdout.emit('data', Buffer.from('not json\n{"type":"status",')); proc.stdout.emit('data', Buffer.from('"status":"not-running"}\n'))
  assert.equal(reader.getState().status, 'not-running')
})
