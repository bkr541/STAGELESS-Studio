'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { parseRekordboxSnapshot } = require('./link/rekordboxLinkParser.cjs')
const { createRekordboxLinkReader, PAUSE_AFTER_MS, HOLD_OTHER_WINDOW_MS } = require('./link/rekordboxLinkReader.cjs')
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

test('a reader that dies while Link is on is started again, with longer waits while it keeps dying; stopping cancels it', () => {
  const procs = [], timers = []
  let clock = 1000
  const spawn = (_bin, args) => {
    const proc = new EventEmitter(); proc.stdout = new EventEmitter(); proc.stdin = { end() {} }; proc.kill = () => {}; proc.args = args
    procs.push(proc); return proc
  }
  const reader = createRekordboxLinkReader({
    platform: 'darwin', binaryPath: '/x/rbax', exists: () => true, now: () => clock, spawn,
    setTimer: (run, ms) => { const timer = { run, ms, cancelled: false }; timers.push(timer); return timer },
    clearTimer: timer => { timer.cancelled = true },
  })
  reader.start()
  procs[0].emit('exit', null, 'SIGSEGV')
  assert.equal(reader.getState().message, 'The reader stopped (SIGSEGV). Restarting…')
  assert.equal(timers[0].ms, 1000)
  timers[0].run()
  assert.equal(procs.length, 2); assert.deepEqual(procs[1].args, ['stream']) // no second permission prompt
  procs[1].stdout.emit('data', Buffer.from('{"type":"status","status":"running"}\n'))
  assert.equal(reader.getState().status, 'connected')
  procs[1].emit('exit', 1, null); assert.equal(timers[1].ms, 2000)
  timers[1].run(); clock += 60_000
  procs[2].emit('exit', 1, null); assert.equal(timers[2].ms, 1000) // it had run steadily, so the waits start over
  reader.stop()
  assert.equal(timers[2].cancelled, true); assert.equal(reader.getState().status, 'off'); assert.equal(procs.length, 3)
})

test('ignores partial and broken lines, and joins a line split across reads', () => {
  const { reader, proc } = fakeReader()
  reader.start(); proc.stdout.emit('data', Buffer.from('not json\n{"type":"status",')); proc.stdout.emit('data', Buffer.from('"status":"not-running"}\n'))
  assert.equal(reader.getState().status, 'not-running')
})

test('the opt-in test log records status, state and (raw only) snapshots, and does nothing unless enabled', () => {
  const os = require('node:os'); const fsx = require('node:fs'); const pathx = require('node:path')
  const { createLinkTrace } = require('./rekordboxLinkBridge.cjs')
  const dir = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'link-log-'))
  const app = { getPath: () => dir }
  assert.equal(createLinkTrace({ env: {}, app }), null)
  assert.equal(createLinkTrace({ env: { STAGELESS_LINK_LOG: '0' }, app }), null)
  const run = async env => {
    const trace = createLinkTrace({ env, app })
    const { reader, send } = fakeReader({ trace: entry => trace.write(entry) })
    reader.start(); send({ type: 'status', status: 'running' }); send(fixture); trace.close()
    await new Promise(resolve => setTimeout(resolve, 50))
    const files = fsx.readdirSync(pathx.join(dir, 'stageless-link-logs')).sort()
    return fsx.readFileSync(pathx.join(dir, 'stageless-link-logs', files[files.length - 1]), 'utf8').trim().split('\n').map(line => JSON.parse(line))
  }
  return run({ STAGELESS_LINK_LOG: '1' }).then(async lines => {
    assert.deepEqual(lines.map(line => line.kind), ['session', 'status', 'start', 'status', 'state'])
    assert.equal(lines.at(-1).decks[0].title, 'Ayesha Er__ica - Yummy [CHOMP Remix]')
    await new Promise(resolve => setTimeout(resolve, 5))
    const raw = await run({ STAGELESS_LINK_LOG: 'raw' })
    assert.ok(raw.some(line => line.kind === 'snapshot' && line.elements.length > 100))
  })
})

test('with the variable set the bridge records from launch, writes a session header, and the Settings switch can pause it', async () => {
  const os = require('node:os'); const fsx = require('node:fs'); const pathx = require('node:path')
  const { installRekordboxLinkBridge } = require('./rekordboxLinkBridge.cjs')
  const dir = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'link-bridge-'))
  const handlers = {}
  let emit
  const previous = process.env.STAGELESS_LINK_LOG
  process.env.STAGELESS_LINK_LOG = '1'
  try {
    installRekordboxLinkBridge({
      ipcMain: { handle: (channel, fn) => { handlers[channel] = fn } },
      BrowserWindow: { getAllWindows: () => [] }, app: { getPath: () => dir, on() {} },
      createReader: ({ trace }) => { emit = entry => trace?.(entry); return { start: () => ({}), stop: () => ({}), getState: () => ({}) } },
    })
  } finally { if (previous === undefined) delete process.env.STAGELESS_LINK_LOG; else process.env.STAGELESS_LINK_LOG = previous }
  const files = () => { try { return fsx.readdirSync(pathx.join(dir, 'stageless-link-logs')).sort() } catch { return [] } }
  const read = file => fsx.readFileSync(pathx.join(dir, 'stageless-link-logs', file), 'utf8').trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(await handlers['drmvyz:rekordbox-link:get-test-log'](), { available: true, active: true }) // recording from launch
  emit({ t: 1, kind: 'status', status: 'running' })
  emit({ t: 2, kind: 'state', decks: [] })
  assert.deepEqual(await handlers['drmvyz:rekordbox-link:set-test-log'](null, false), { available: true, active: false }) // paused
  emit({ t: 3, kind: 'state', decks: [] }) // not written
  await new Promise(resolve => setTimeout(resolve, 50))
  assert.equal(files().length, 1)
  assert.deepEqual(read(files()[0]).map(line => line.kind), ['session', 'status', 'state'])
  await handlers['drmvyz:rekordbox-link:set-test-log'](null, true) // resumed
  emit({ t: 4, kind: 'state', decks: [] })
  await handlers['drmvyz:rekordbox-link:set-test-log'](null, false)
  await new Promise(resolve => setTimeout(resolve, 50))
  assert.equal(files().length, 2)
})

test('the test-log session is unavailable without the variable', async () => {
  const { installRekordboxLinkBridge } = require('./rekordboxLinkBridge.cjs')
  const handlers = {}
  const previous = process.env.STAGELESS_LINK_LOG
  delete process.env.STAGELESS_LINK_LOG
  try {
    installRekordboxLinkBridge({ ipcMain: { handle: (channel, fn) => { handlers[channel] = fn } }, BrowserWindow: { getAllWindows: () => [] }, app: { getPath: () => '/nowhere', on() {} }, createReader: () => ({ start() {}, stop() {}, getState() {} }) })
  } finally { if (previous !== undefined) process.env.STAGELESS_LINK_LOG = previous }
  assert.deepEqual(await handlers['drmvyz:rekordbox-link:set-test-log'](null, true), { available: false, active: false })
  assert.deepEqual(await handlers['drmvyz:rekordbox-link:get-test-log'](), { available: false, active: false })
})

test('Rekordbox messages in the title place are empty decks, and a missing playing tempo comes from the track BPM and pitch', () => {
  const withTitle = title => ({ ...fixture, elements: fixture.elements.map(el => el.v === 'Black Ice x My Humps - Rezz, Subtronics, and Black Eyed Peas' ? { ...el, v: title } : el) })
  for (const message of ['Not Loaded.', 'Initializing STEMS Engine. ', 'Reading Tracks....']) {
    const deck = parseRekordboxSnapshot(withTitle(message)).decks[1]
    assert.deepEqual([deck.loaded, deck.title, deck.trackBpm], [false, '', null], message)
  }
  // Deck 2 of the fixture shows no playing tempo: 114.26 BPM at -16.3% pitch.
  assert.equal(parseRekordboxSnapshot(fixture).decks[1].currentBpm, 95.64)
})

test('a tooltip or menu window keeps the last values instead of blanking the decks', () => {
  const { reader, send, tick } = fakeReader()
  reader.start(); send(fixture)
  const tooltip = { type: 'snapshot', window: { x: 0, y: 0, w: 154, h: 40 }, elements: [] }
  tick(2000); send(tooltip); assert.equal(reader.getState().decks[0].loaded, true)
  tick(HOLD_OTHER_WINDOW_MS); send(tooltip); assert.ok(reader.getState().decks.every(deck => !deck.loaded)) // but not forever
})

test('reads the mixer channels, switches and master section beside each deck', () => {
  const { decks, master } = parseRekordboxSnapshot(fixture)
  assert.deepEqual(master, { volume: 80, crossfader: 0, headphoneMix: 0, headphoneLevel: 50 })
  for (const deck of decks) {
    assert.equal(deck.syncMode, 'beat'); assert.equal(typeof deck.keySync, 'boolean'); assert.equal(typeof deck.headphoneCue, 'boolean')
    assert.equal(deck.mixer.fader, 100); assert.equal(deck.mixer.trim, 0); assert.equal(deck.mixer.killLow, false)
  }
  assert.ok(decks[0].hotCues.some(cue => cue.slot === 'A' && /^\d\d:\d\d$/.test(cue.time)))
})
