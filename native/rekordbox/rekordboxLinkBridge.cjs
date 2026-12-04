'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createRekordboxLinkReader } = require('./link/rekordboxLinkReader.cjs')
const { createRekordboxDiscovery } = require('./rekordboxDiscovery.cjs')

const CHANNELS = Object.freeze({
  start: 'drmvyz:rekordbox-link:start',
  stop: 'drmvyz:rekordbox-link:stop',
  getState: 'drmvyz:rekordbox-link:get-state',
  setTestLog: 'drmvyz:rekordbox-link:set-test-log',
  getTestLog: 'drmvyz:rekordbox-link:get-test-log',
  state: 'drmvyz:rekordbox-link:state',
})

/**
 * Opt-in test log. Start the app with STAGELESS_LINK_LOG=1 (see launch-link-test.command) and recording begins with the app: every reading
 * (status changes, each deck's values, the reader's read time) is written, timestamped, to a new file `link-<time>.jsonl` under
 * <userData>/stageless-link-logs/, for as long as the app runs. STAGELESS_LINK_LOG=raw also writes each snapshot's raw elements (large:
 * several MB a minute). Settings → STAGELESS Link → Integration then shows a "Record test log" switch, on, to pause it. Nothing is written
 * without that variable, and no window needs to be open. The file's path is written to the main log.
 */
function createLinkTrace({ env = process.env, app, log, now = Date.now, fsApi = fs, rotateBytes = 200_000_000 } = {}) {
  const mode = env.STAGELESS_LINK_LOG
  if (!mode || mode === '0' || !app?.getPath) return null
  const raw = mode === 'raw'
  // In a test session (launch_logging.command) the raw telemetry and the parsed deck values are written separately into the session folder;
  // otherwise both go into one new file under the app's data folder.
  const session = env.STAGELESS_LINK_SESSION_DIR ? path.join(env.STAGELESS_LINK_SESSION_DIR, 'link-log') : null
  const streams = new Map() // name -> { stream, bytes, part }

  const header = () => `${JSON.stringify({ t: now(), kind: 'session', raw, platform: process.platform, electron: process.versions.electron })}\n`
  function open(name, part) {
    const dir = session ?? path.join(app.getPath('userData'), 'stageless-link-logs')
    fsApi.mkdirSync(dir, { recursive: true })
    const base = session ? name : `link-${new Date(now()).toISOString().replace(/[:.]/g, '-')}`
    const file = path.join(dir, `${base}${part > 1 ? `.${String(part).padStart(3, '0')}` : ''}.jsonl`)
    const stream = fsApi.createWriteStream(file, { flags: 'a' })
    const first = header()
    stream.write(first)
    const entry = { stream, bytes: first.length, part }
    streams.set(name, entry)
    log?.info?.('STAGELESS Link test log', { file, raw })
    return entry
  }
  return {
    write(record) {
      const name = !session ? 'link' : record.kind === 'state' ? 'parsed-deck-state' : 'raw-telemetry'
      let entry = streams.get(name) ?? open(name, 1)
      if (record.kind === 'snapshot' && !raw) return
      if (entry.bytes >= rotateBytes) { entry.stream.end(); entry = open(name, entry.part + 1) }
      const line = `${JSON.stringify(record)}\n`
      entry.bytes += line.length
      entry.stream.write(line)
    },
    close() { for (const { stream } of streams.values()) stream.end(); streams.clear() },
  }
}

/** The comprehensive discovery run of a test session: only when STAGELESS_LINK_DISCOVERY=1 and the test log is available. */
function createSessionDiscovery({ env = process.env, app, log, trace, createDiscovery = createRekordboxDiscovery, now = Date.now } = {}) {
  if (!trace || env.STAGELESS_LINK_DISCOVERY !== '1') return null
  const sessionDir = env.STAGELESS_LINK_SESSION_DIR
    || path.join(app.getPath('userData'), 'stageless-link-logs', `discovery-${new Date(now()).toISOString().replace(/[:.]/g, '-')}`)
  log?.info?.('STAGELESS Link discovery run', { sessionDir })
  return createDiscovery({ sessionDir, env, log, app })
}

/** The STAGELESS Link reader for the renderer: start and stop (the Integration setting decides), and its values as they change. */
function installRekordboxLinkBridge({ ipcMain, BrowserWindow, app, log, createReader = createRekordboxLinkReader, createDiscovery = createRekordboxDiscovery }) {
  const linkLog = log?.scope ? log.scope('rekordbox:link') : null
  const trace = createLinkTrace({ app, log: linkLog })
  const discovery = createSessionDiscovery({ app, log: linkLog, trace, createDiscovery })
  let tracing = Boolean(trace) // recording is on from launch when the variable is set; the Settings switch can pause it
  let deckKey = null
  const reader = createReader({
    log: linkLog,
    trace: trace ? entry => { if (tracing) trace.write(entry) } : null,
    onState: state => {
      // A track loaded or unloaded, or a layout change, is worth a fresh full scan.
      if (discovery && state.status === 'connected') {
        const key = JSON.stringify([state.layout, (state.decks ?? []).map(deck => [deck.loaded, deck.title])])
        if (deckKey !== null && key !== deckKey) discovery.requestSnapshot('deck-change')
        deckKey = key
      }
      for (const window of BrowserWindow?.getAllWindows?.() ?? []) {
        if (!window.isDestroyed()) window.webContents.send(CHANNELS.state, state)
      }
    },
  })
  ipcMain.handle(CHANNELS.start, async () => {
    linkLog?.info?.('start')
    const state = reader.start()
    discovery?.start()
    if (discovery && !tracing) discovery.pause()
    return state
  })
  ipcMain.handle(CHANNELS.stop, async () => { linkLog?.info?.('stop'); const state = reader.stop(); trace?.close(); discovery?.stop(); return state })
  // The Settings switch pauses and resumes recording (resuming writes a new file). `available` says whether the variable is set.
  ipcMain.handle(CHANNELS.setTestLog, async (_event, enabled) => {
    if (!trace) return { available: false, active: false }
    tracing = enabled === true
    if (!tracing) trace.close()
    if (tracing) discovery?.resume(); else discovery?.pause()
    return { available: true, active: tracing }
  })
  ipcMain.handle(CHANNELS.getTestLog, async () => ({ available: Boolean(trace), active: tracing }))
  ipcMain.handle(CHANNELS.getState, async () => reader.getState())
  app?.on?.('will-quit', () => { reader.stop(); trace?.close(); discovery?.stopNow() })
  return reader
}

module.exports = { installRekordboxLinkBridge, createLinkTrace, createSessionDiscovery, CHANNELS }
