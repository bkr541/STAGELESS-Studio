'use strict'

const path = require('node:path')
const fs = require('node:fs')
const { spawn: nodeSpawn } = require('node:child_process')
const { parseRekordboxSnapshot, isMainWindowSnapshot } = require('./rekordboxLinkParser.cjs')

// Play/pause is not shown by Rekordbox's window. A deck is playing when its elapsed time moved since the previous reading and the
// reading is fresh; it is paused when the time held still for this long (observed: inferred within about 0.5 s).
const PAUSE_AFTER_MS = 600
// A reading of something other than Rekordbox's main window keeps the last values for this long before the decks are cleared.
const HOLD_OTHER_WINDOW_MS = 10_000
// A reader that dies while Link is on is started again. The wait grows while it keeps dying, and starts over after a run this long.
const RESTART_DELAYS_MS = [1_000, 2_000, 5_000, 15_000]
const STEADY_RUN_MS = 30_000

/** Where the compiled reader is: next to the source in development, in app.asar.unpacked in the built app. */
function resolveReaderBinary(baseDir = __dirname) {
  return path.join(baseDir, 'bin', 'rbax').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`)
}

const OFF = Object.freeze({ status: 'off', message: null, layout: '', mode: '', layoutSupported: false, master: null, decks: [], readMs: null, updatedAt: null })

/**
 * Runs the reader while STAGELESS Link is on and keeps the latest values.
 * status: off | starting | unsupported | missing-reader | permission-missing | not-running | connected | error
 */
function createRekordboxLinkReader({ platform = process.platform, binaryPath = resolveReaderBinary(), spawn = nodeSpawn, exists = fs.existsSync, now = Date.now, log = null, onState = () => {}, trace = null, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let child = null
  let restartTimer = null
  let restarts = 0
  let state = OFF
  let buffer = ''
  const tracking = new Map() // deck -> { elapsed, movedAt }

  const publish = next => { state = { ...state, ...next }; onState(state) }
  const reset = (status, message = null) => { tracking.clear(); state = { ...OFF, status, message }; onState(state); trace?.({ t: now(), kind: 'status', status, message }) }

  function inferPlaying(decks, at) {
    return decks.map(deck => {
      const seen = tracking.get(deck.deck)
      if (!deck.loaded || deck.elapsed === null) { tracking.delete(deck.deck); return { ...deck, playing: false } }
      if (!seen || seen.elapsed !== deck.elapsed) tracking.set(deck.deck, { elapsed: deck.elapsed, movedAt: seen && seen.elapsed !== deck.elapsed ? at : -Infinity })
      const moved = tracking.get(deck.deck).movedAt
      return { ...deck, playing: at - moved < PAUSE_AFTER_MS }
    })
  }

  function handleLine(line) {
    let message
    try { message = JSON.parse(line) } catch { return }
    if (message.type === 'status') {
      if (message.status === 'permission-missing') reset('permission-missing', 'Waiting for permission. Allow STAGELESS in System Settings → Privacy & Security → Accessibility; it connects as soon as you do.')
      else if (message.status === 'not-running') reset('not-running', 'Rekordbox is not running.')
      else if (message.status === 'running') { publish({ status: 'connected', message: null }); trace?.({ t: now(), kind: 'status', status: 'running', message: null }) }
    } else if (message.type === 'snapshot') {
      const at = now()
      const parsed = parseRekordboxSnapshot(message)
      trace?.({ t: at, kind: 'snapshot', readMs: message.readMs ?? null, window: message.window ?? null, elements: message.elements })
      if (!isMainWindowSnapshot(parsed) && state.updatedAt !== null && at - state.updatedAt < HOLD_OTHER_WINDOW_MS) return
      publish({ status: 'connected', message: null, layout: parsed.layout, mode: parsed.mode, layoutSupported: parsed.layoutSupported, master: parsed.master, decks: inferPlaying(parsed.decks, at), readMs: message.readMs ?? null, updatedAt: at })
      trace?.({ t: at, kind: 'state', layout: parsed.layout, mode: parsed.mode, layoutSupported: parsed.layoutSupported, master: parsed.master, readMs: message.readMs ?? null, decks: state.decks })
    }
  }

  const cancelRestart = () => { if (restartTimer !== null) { clearTimer(restartTimer); restartTimer = null } }

  function start({ prompt = true } = {}) {
    if (child) return state
    cancelRestart()
    if (platform !== 'darwin') { reset('unsupported', 'STAGELESS Link reads Rekordbox through macOS accessibility, so it is available on macOS only.'); return state }
    if (!exists(binaryPath)) { reset('missing-reader', 'The STAGELESS Link reader is not built. Run npm run build:rekordbox-link.'); return state }
    reset('starting')
    trace?.({ t: now(), kind: 'start', prompt })
    buffer = ''
    const proc = spawn(binaryPath, ['stream', ...(prompt ? ['--prompt'] : [])], { stdio: ['pipe', 'pipe', 'pipe'] })
    child = proc
    const startedAt = now()
    proc.stdout.on('data', chunk => {
      buffer += chunk.toString('utf8')
      let index
      while ((index = buffer.indexOf('\n')) >= 0) { const line = buffer.slice(0, index); buffer = buffer.slice(index + 1); if (line.trim()) handleLine(line) }
    })
    proc.stderr?.on('data', chunk => log?.warn?.('rekordbox link reader stderr', { text: chunk.toString('utf8').slice(0, 300) }))
    proc.on('error', error => { if (child === proc) { child = null; reset('error', error.message) } })
    proc.on('exit', (code, signal) => {
      if (child !== proc) return // stopped on purpose
      child = null
      if (now() - startedAt >= STEADY_RUN_MS) restarts = 0
      const delay = RESTART_DELAYS_MS[Math.min(restarts++, RESTART_DELAYS_MS.length - 1)]
      log?.warn?.('rekordbox link reader stopped; restarting', { code, signal, delay })
      reset('error', `The reader stopped (${signal ?? `exit ${code}`}). Restarting…`)
      restartTimer = setTimer(() => { restartTimer = null; start({ prompt: false }) }, delay)
    })
    return state
  }

  function stop() {
    cancelRestart()
    restarts = 0
    const proc = child
    child = null
    if (proc) { try { proc.stdin?.end() } catch { /* already closed */ } try { proc.kill() } catch { /* already gone */ } }
    reset('off')
    return state
  }

  return { start, stop, getState: () => state, handleLine }
}

module.exports = { createRekordboxLinkReader, resolveReaderBinary, PAUSE_AFTER_MS, HOLD_OTHER_WINDOW_MS }
