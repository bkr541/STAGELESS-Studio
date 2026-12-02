'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createRekordboxLinkReader } = require('./link/rekordboxLinkReader.cjs')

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
function createLinkTrace({ env = process.env, app, log, now = Date.now, fsApi = fs } = {}) {
  const mode = env.STAGELESS_LINK_LOG
  if (!mode || mode === '0' || !app?.getPath) return null
  const raw = mode === 'raw'
  let stream = null
  const open = () => {
    const dir = path.join(app.getPath('userData'), 'stageless-link-logs')
    fsApi.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, `link-${new Date(now()).toISOString().replace(/[:.]/g, '-')}.jsonl`)
    stream = fsApi.createWriteStream(file, { flags: 'a' })
    stream.write(`${JSON.stringify({ t: now(), kind: 'session', raw, platform: process.platform, electron: process.versions.electron })}\n`)
    log?.info?.('STAGELESS Link test log', { file, raw })
    return file
  }
  return {
    write(entry) {
      if (!stream) open()
      if (entry.kind === 'snapshot' && !raw) return
      stream.write(`${JSON.stringify(entry)}\n`)
    },
    close() { stream?.end(); stream = null },
  }
}

/** The STAGELESS Link reader for the renderer: start and stop (the Integration setting decides), and its values as they change. */
function installRekordboxLinkBridge({ ipcMain, BrowserWindow, app, log, createReader = createRekordboxLinkReader }) {
  const linkLog = log?.scope ? log.scope('rekordbox:link') : null
  const trace = createLinkTrace({ app, log: linkLog })
  let tracing = Boolean(trace) // recording is on from launch when the variable is set; the Settings switch can pause it
  const reader = createReader({
    log: linkLog,
    trace: trace ? entry => { if (tracing) trace.write(entry) } : null,
    onState: state => {
      for (const window of BrowserWindow?.getAllWindows?.() ?? []) {
        if (!window.isDestroyed()) window.webContents.send(CHANNELS.state, state)
      }
    },
  })
  ipcMain.handle(CHANNELS.start, async () => { linkLog?.info?.('start'); return reader.start() })
  ipcMain.handle(CHANNELS.stop, async () => { linkLog?.info?.('stop'); const state = reader.stop(); trace?.close(); return state })
  // The Settings switch pauses and resumes recording (resuming writes a new file). `available` says whether the variable is set.
  ipcMain.handle(CHANNELS.setTestLog, async (_event, enabled) => {
    if (!trace) return { available: false, active: false }
    tracing = enabled === true
    if (!tracing) trace.close()
    return { available: true, active: tracing }
  })
  ipcMain.handle(CHANNELS.getTestLog, async () => ({ available: Boolean(trace), active: tracing }))
  ipcMain.handle(CHANNELS.getState, async () => reader.getState())
  app?.on?.('will-quit', () => { reader.stop(); trace?.close() })
  return reader
}

module.exports = { installRekordboxLinkBridge, createLinkTrace, CHANNELS }
