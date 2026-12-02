'use strict'

const { createRekordboxLinkReader } = require('./link/rekordboxLinkReader.cjs')

const CHANNELS = Object.freeze({
  start: 'drmvyz:rekordbox-link:start',
  stop: 'drmvyz:rekordbox-link:stop',
  getState: 'drmvyz:rekordbox-link:get-state',
  state: 'drmvyz:rekordbox-link:state',
})

/** The STAGELESS Link reader for the renderer: start and stop (the Integration setting decides), and its values as they change. */
function installRekordboxLinkBridge({ ipcMain, BrowserWindow, app, log, createReader = createRekordboxLinkReader }) {
  const linkLog = log?.scope ? log.scope('rekordbox:link') : null
  const reader = createReader({
    log: linkLog,
    onState: state => {
      for (const window of BrowserWindow?.getAllWindows?.() ?? []) {
        if (!window.isDestroyed()) window.webContents.send(CHANNELS.state, state)
      }
    },
  })
  ipcMain.handle(CHANNELS.start, async () => { linkLog?.info?.('start'); return reader.start() })
  ipcMain.handle(CHANNELS.stop, async () => { linkLog?.info?.('stop'); return reader.stop() })
  ipcMain.handle(CHANNELS.getState, async () => reader.getState())
  app?.on?.('will-quit', () => reader.stop())
  return reader
}

module.exports = { installRekordboxLinkBridge, CHANNELS }
