'use strict'

/**
 * Electron silently refuses to close a window whose page blocks unload (unsaved work). This tells the page, so it can ask the person with its own
 * dialog, and finishes the close or the quit once the page says nothing is unsaved. A blocked reload or navigation is left as it is.
 */
function installCloseGuard({ app, window, ipcMain, log, onQuitCancelled }) {
  const contents = window.webContents
  let closing = false
  let quitting = false
  let held = null

  const onBeforeQuit = () => { quitting = true }
  app.on('before-quit', onBeforeQuit)
  window.on('close', () => { closing = true })
  contents.on('will-prevent-unload', () => {
    // Without preventDefault() here the page's block stands.
    if (!closing) return
    held = quitting ? 'quit' : 'close'
    if (quitting) onQuitCancelled?.()
    closing = false
    quitting = false
    log?.info('close held for unsaved changes', { held })
    if (window.isMinimized()) window.restore()
    window.focus()
    contents.send('drmvyz:app-close:blocked')
  })

  const proceed = event => {
    if (event.sender !== contents || !held) return
    const next = held
    held = null
    if (next === 'quit') app.quit()
    else window.close()
  }
  ipcMain.on('drmvyz:app-close:proceed', proceed)
  window.on('closed', () => {
    app.removeListener('before-quit', onBeforeQuit)
    ipcMain.removeListener('drmvyz:app-close:proceed', proceed)
  })
}

module.exports = { installCloseGuard }
