'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawn: nodeSpawn, spawnSync } = require('node:child_process')

/**
 * Runs rbax-discover (the comprehensive discovery reader) during a test recording. It is a separate process from the live deck reader and
 * writes its data straight to the session folder: nothing it finds passes through the app, its IPC or its parser. Only short status lines
 * come back here.
 */

function resolveDiscoveryBinary(baseDir = path.join(__dirname, 'link')) {
  return path.join(baseDir, 'bin', 'rbax-discover').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`)
}

// Maximum Accessibility Discovery (STAGELESS_LINK_DISCOVERY_MAX=1): every mechanism, driven step by step by the test guide. Scans between
// steps are spaced out because each one is far larger. Activation attributes are only changed when the guide asks for it.
const MAXIMUM_ARGS = ['--max', '--allow-activation', '--interval-ms', '60000', '--min-gap-ms', '10000']

/** Who is running discovery and whether macOS trusts each process, read without prompting and without touching the permission database. */
function hostIdentity({ binaryPath, app = null, electron = null, run = spawnSync, now = Date.now } = {}) {
  let trusted = null
  try { trusted = (electron ?? require('electron')).systemPreferences?.isTrustedAccessibilityClient(false) ?? null } catch { /* not running inside Electron */ }
  const live = path.join(path.dirname(binaryPath), 'rbax')
  let liveReader = { executable: live, accessibilityTrusted: null }
  try {
    const result = run(live, ['check'], { encoding: 'utf8', timeout: 5000 })
    const parsed = JSON.parse(String(result.stdout).trim())
    liveReader = { executable: live, accessibilityTrusted: parsed.accessibility === true, rekordboxRunning: parsed.rekordbox === true }
  } catch (error) { liveReader.error = String(error?.message ?? error) }
  return {
    recordedAt: new Date(now()).toISOString(),
    electronMain: { pid: process.pid, executable: process.execPath, name: app?.getName?.() ?? null, version: app?.getVersion?.() ?? null, packaged: app?.isPackaged ?? null, accessibilityTrusted: trusted },
    liveReader,
    discoveryReader: { executable: binaryPath, note: 'Its own identity, parent processes and trust are in diagnostics/configuration.jsonl.' },
    rendererAndHelpers: 'The renderer, GPU, network and audio helper processes make no Accessibility calls.',
  }
}

// The app's development mode stops and starts the link at once on launch; a short delay keeps one discovery run across that.
const STOP_DELAY_MS = 3000
const KILL_AFTER_MS = 6000
const MAX_RESTARTS = 3

function createRekordboxDiscovery({ sessionDir, platform = process.platform, binaryPath = resolveDiscoveryBinary(), spawn = nodeSpawn, exists = fs.existsSync, env = process.env, log = null, stopDelayMs = STOP_DELAY_MS, app = null, identify = hostIdentity }) {
  const maximum = env.STAGELESS_LINK_DISCOVERY_MAX === '1'
  let child = null
  let stopTimer = null
  let paused = false
  let wanted = false
  let restarts = 0
  let buffer = ''

  const send = line => { try { child?.stdin?.write(`${line}\n`) } catch { /* the process is going away */ } }

  function launch() {
    // Budgets can be tuned for a run, e.g. STAGELESS_LINK_DISCOVERY_ARGS="--interval-ms 8000 --grid-step 32".
    const extra = String(env.STAGELESS_LINK_DISCOVERY_ARGS || '').split(/\s+/).filter(Boolean)
    const proc = spawn(binaryPath, ['--out', sessionDir, '--prompt', ...(maximum ? MAXIMUM_ARGS : []), ...extra], { stdio: ['pipe', 'pipe', 'pipe'] })
    child = proc
    buffer = ''
    proc.stdout?.on('data', chunk => {
      buffer += chunk.toString('utf8')
      let index
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index); buffer = buffer.slice(index + 1)
        try { const message = JSON.parse(line); if (message.type === 'discovery') log?.info?.(`discovery ${message.event}`, message) } catch { /* not a status line */ }
      }
      if (buffer.length > 65536) buffer = ''
    })
    proc.stderr?.on('data', chunk => log?.warn?.('rekordbox discovery stderr', { text: chunk.toString('utf8').slice(0, 500) }))
    proc.stdin?.on?.('error', () => {})
    const ended = reason => {
      if (child !== proc) return
      child = null
      if (!wanted) return
      if (restarts >= MAX_RESTARTS) { log?.warn?.('discovery stopped and will not be restarted again', { reason }); return }
      restarts += 1
      log?.warn?.('discovery stopped; restarting', { reason, restarts })
      launch()
      if (paused) send('pause')
    }
    proc.on('error', error => ended(error.message))
    proc.on('exit', code => ended(`exit ${code}`))
  }

  function start() {
    if (stopTimer) { clearTimeout(stopTimer); stopTimer = null }
    wanted = true
    if (child) return true
    if (platform !== 'darwin' || !exists(binaryPath)) { log?.warn?.('discovery unavailable', { platform, binaryPath }); return false }
    fs.mkdirSync(sessionDir, { recursive: true })
    try { fs.writeFileSync(path.join(sessionDir, 'accessibility-configuration.json'), `${JSON.stringify({ maximum, ...identify({ binaryPath, app }) }, null, 2)}\n`) } catch (error) { log?.warn?.('could not record the accessibility configuration', { error: error.message }) }
    restarts = 0
    launch()
    if (paused) send('pause')
    return true
  }

  function stopNow() {
    if (stopTimer) { clearTimeout(stopTimer); stopTimer = null }
    wanted = false
    const proc = child
    child = null
    if (!proc) return
    // Closing its input lets it finish the record it is writing; it is killed if it does not leave.
    try { proc.stdin?.end() } catch { /* already closed */ }
    const kill = setTimeout(() => { try { proc.kill('SIGKILL') } catch { /* already gone */ } }, KILL_AFTER_MS)
    kill.unref?.()
    proc.on('exit', () => clearTimeout(kill))
  }

  return {
    start,
    stop() {
      if (stopTimer || !child) { wanted = false; return }
      stopTimer = setTimeout(() => { stopTimer = null; stopNow() }, stopDelayMs)
      stopTimer.unref?.()
    },
    stopNow,
    pause() { paused = true; send('pause') },
    resume() { paused = false; send('resume') },
    requestSnapshot(reason) { send(`snapshot ${String(reason).replace(/\s+/g, '-')}`) },
    isRunning: () => child !== null,
  }
}

module.exports = { createRekordboxDiscovery, resolveDiscoveryBinary, hostIdentity, MAXIMUM_ARGS }
