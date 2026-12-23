import { spawn, execFileSync } from 'node:child_process'
import { constants, cpSync, readdirSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { selectDevServerUrl } from './electron-dev-port.mjs'
import { findDrmvyzProcesses } from './electron-dev-processes.mjs'

const require = createRequire(import.meta.url)
const stockElectronBinary = require('electron')
const asar = require('@electron/asar')
const electronVersion = require('electron/package.json').version
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const requestedDevUrl = process.env.DRMVYZ_VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173'
let devUrl = requestedDevUrl
const devPort = Number(new URL(devUrl).port || 5173)
const repoRoot = realpathSync(process.cwd())
const electronCacheRoot = path.join(repoRoot, 'node_modules', '.cache', 'drmvyz-electron')
const children = new Map()
let shuttingDown = false

function run(command, args) {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    // lsof exits non-zero when nothing matches.
    return ''
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function stopProcesses(pids, timeoutMs = 5_000) {
  for (const pid of pids) {
    try { process.kill(pid, 'SIGTERM') } catch { /* already gone */ }
  }
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline && pids.some(isAlive)) await new Promise(resolve => setTimeout(resolve, 100))
  for (const pid of pids.filter(isAlive)) {
    try { process.kill(pid, 'SIGKILL') } catch { /* already gone */ }
  }
}

/**
 * Stops a dev server and Electron shell left over from an earlier run of THIS repository, so a relaunch works.
 * A process is only touched when it provably belongs here: Vite must be listening on the dev port with this
 * repository as its working directory. STAGELESS app bundles and this repository's Electron shell are closed first.
 * Other applications' Vite or Electron processes are never stopped; occupied ports are skipped during startup.
 */
async function clearStaleRepoProcesses() {
  if (process.platform === 'win32') return

  console.error('[electron:dev] Checking for running STAGELESS instances...')
  const runningApps = findDrmvyzProcesses(execFileSync('ps', ['-axww', '-o', 'pid=,comm='], { encoding: 'utf8' }), {
    cacheRoot: electronCacheRoot,
    stockElectronBinary,
    isRepoStockElectron(pid) {
      const cwd = /^n(.+)$/m.exec(run('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']))?.[1]
      try { return Boolean(cwd) && realpathSync(cwd) === repoRoot } catch { return false }
    },
  })
  if (runningApps.length) {
    console.error(`[electron:dev] Closing running STAGELESS (${runningApps.length} process(es)) before relaunch.`)
    await stopProcesses(runningApps.map(app => app.pid))
    // Give forced exits time to be reaped before allowing a replacement shell.
    const deadline = Date.now() + 1_000
    while (Date.now() < deadline && runningApps.some(app => isAlive(app.pid))) await new Promise(resolve => setTimeout(resolve, 50))
    const remaining = runningApps.filter(app => isAlive(app.pid))
    if (remaining.length) throw new Error(`Could not close STAGELESS process(es): ${remaining.map(app => app.pid).join(', ')}. Quit STAGELESS and launch again.`)
  } else {
    console.error('[electron:dev] No running STAGELESS instance found.')
  }

  const listeners = run('lsof', ['-nP', `-iTCP:${devPort}`, '-sTCP:LISTEN', '-t']).split('\n').map(Number).filter(Boolean)
  const owned = []
  const foreign = []
  for (const pid of new Set(listeners)) {
    if (!isAlive(pid)) continue
    const cwd = /^n(.+)$/m.exec(run('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']))?.[1]
    const command = run('ps', ['-o', 'command=', '-p', String(pid)]).trim()
    let sameRepo = false
    try { sameRepo = Boolean(cwd) && realpathSync(cwd) === repoRoot } catch { /* cwd vanished */ }
    // A listener can exit between lsof and the metadata queries.
    if (!isAlive(pid)) continue
    ;(sameRepo && /\bvite\b/.test(command) ? owned : foreign).push({ pid, cwd, command })
  }
  if (foreign.length) {
    const details = foreign.map(item => `  pid ${item.pid} in ${item.cwd ?? 'unknown directory'}: ${item.command}`).join('\n')
    console.error(`[electron:dev] Port ${devPort} is occupied; leaving its listener(s) running and selecting an available port:\n${details}`)
  }
  if (owned.length) {
    console.error(`[electron:dev] Stopping STAGELESS Vite server left over on port ${devPort} (pid ${owned.map(item => item.pid).join(', ')}).`)
    await stopProcesses(owned.map(item => item.pid))
  }
}

function setPlistValue(plistPath, key, value) {
  execFileSync('/usr/bin/plutil', ['-replace', key, '-string', value, plistPath])
}

// macOS only exposes an iPhone (Continuity Camera) to an app whose bundle declares this key, and the capture
// runs in the helper processes, so the main app and every helper must carry it.
const CONTINUITY_CAMERA_KEY = 'NSCameraUseContinuityCameraDeviceType'

function hasContinuityCameraKey(plistPath) {
  try {
    execFileSync('/usr/bin/plutil', ['-extract', CONTINUITY_CAMERA_KEY, 'raw', plistPath], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const APP_ICON_PNG = path.join(process.cwd(), 'electron', 'assets', 'app-icon.png')

/** True while the shell's icon file is still Electron's own, so a shell built before the STAGELESS icon was applied is rebuilt once. */
function hasStockElectronIcon(appPath) {
  try {
    const stockIcns = path.join(path.dirname(path.dirname(path.dirname(stockElectronBinary))), 'Contents', 'Resources', 'electron.icns')
    return readFileSync(path.join(appPath, 'Contents', 'Resources', 'electron.icns')).equals(readFileSync(stockIcns))
  } catch {
    return false
  }
}

/**
 * Replaces the shell's icon file with the STAGELESS app icon. macOS shows the bundle's own icon whenever the app is not running
 * (a pinned Dock item) and while it starts; `app.dock.setIcon` in main.cjs only applies once the app is ready.
 */
function applyAppIcon(appPath) {
  const work = mkdtempSync(path.join(tmpdir(), 'stageless-icon-'))
  try {
    const iconset = path.join(work, 'AppIcon.iconset')
    mkdirSync(iconset)
    for (const size of [16, 32, 128, 256, 512]) {
      execFileSync('/usr/bin/sips', ['-z', String(size), String(size), APP_ICON_PNG, '--out', path.join(iconset, `icon_${size}x${size}.png`)], { stdio: 'ignore' })
      execFileSync('/usr/bin/sips', ['-z', String(size * 2), String(size * 2), APP_ICON_PNG, '--out', path.join(iconset, `icon_${size}x${size}@2x.png`)], { stdio: 'ignore' })
    }
    const icns = path.join(work, 'AppIcon.icns')
    execFileSync('/usr/bin/iconutil', ['-c', 'icns', iconset, '-o', icns], { stdio: 'ignore' })
    cpSync(icns, path.join(appPath, 'Contents', 'Resources', 'electron.icns'))
  } catch (error) {
    console.error(`[electron:dev] Could not apply the STAGELESS icon to the development shell (${error instanceof Error ? error.message : error}); it keeps Electron's icon.`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

const LSREGISTER = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'

/**
 * macOS remembers the icon it first saw at a bundle's path, so a rebuilt shell at the same path kept showing Electron's icon in the Dock
 * once the app quit. Touching the bundle and registering it again makes LaunchServices read the new icon file.
 */
function refreshIconRegistration(appPath) {
  try {
    const now = new Date()
    utimesSync(appPath, now, now)
    execFileSync(LSREGISTER, ['-f', appPath], { stdio: 'ignore' })
  } catch (error) {
    console.error(`[electron:dev] Could not refresh the development shell's icon registration (${error instanceof Error ? error.message : error}).`)
  }
}

const SHELL_NAME = 'STAGELESS Studio'
const LEGACY_SHELL_NAMES = ['STAGELESS Dev', 'DRMVYZ Dev']
const SHELL_LAUNCHER_SOURCE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dev-shell')

/**
 * True while the shell's default app is the STAGELESS launcher for this checkout. Opening the shell without an application path (a Dock
 * click) then starts the development launcher instead of Electron's "To run a local app" page.
 */
function hasShellLauncher(appPath) {
  try {
    const launcher = path.join(appPath, 'Contents', 'Resources', 'stageless-launcher.json')
    return JSON.parse(readFileSync(launcher, 'utf8')).repoRoot === repoRoot
  } catch {
    return false
  }
}

/**
 * Adds the launcher to the shell's default app. Electron's default app is also the code that loads `Electron .`, so it is patched, not
 * replaced: only the branch that shows the welcome page changes, and the patch must apply or the shell keeps the stock default app.
 */
async function installShellLauncher(appPath) {
  const resources = path.join(appPath, 'Contents', 'Resources')
  const work = mkdtempSync(path.join(tmpdir(), 'stageless-launcher-'))
  try {
    const source = path.join(work, 'default_app')
    await asar.extractAll(path.join(resources, 'default_app.asar'), source)
    const main = path.join(source, 'main.js')
    const original = readFileSync(main, 'utf8')
    const welcomeBranch = 'else {\n    if (!option.noHelp) {'
    if (original.split(welcomeBranch).length !== 2) throw new Error(`Electron ${electronVersion}'s default app no longer has the expected welcome branch`)
    writeFileSync(main, `import { createRequire as stagelessCreateRequire } from 'node:module';\n${original.replace(welcomeBranch, `else if (stagelessCreateRequire(import.meta.url)('./stageless-launcher.cjs').launch()) {\n}\n${welcomeBranch}`)}`)
    cpSync(path.join(SHELL_LAUNCHER_SOURCE, 'stageless-launcher.cjs'), path.join(source, 'stageless-launcher.cjs'))
    writeFileSync(path.join(source, 'stageless-launcher.json'), JSON.stringify({ repoRoot }))
    await asar.createPackage(source, path.join(resources, 'default_app.asar'))
    writeFileSync(path.join(resources, 'stageless-launcher.json'), JSON.stringify({ repoRoot }))
  } catch (error) {
    console.error(`[electron:dev] Could not add the Dock launcher to the development shell (${error instanceof Error ? error.message : error}); a Dock click will show Electron's own page.`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

/** Removes shells built under an earlier name (and the Dock item they leave behind points at nothing, so it has to be pinned again). */
function removeLegacyShells() {
  try {
    for (const version of readdirSync(electronCacheRoot)) for (const name of LEGACY_SHELL_NAMES) rmSync(path.join(electronCacheRoot, version, `${name}.app`), { recursive: true, force: true })
  } catch { /* no cache yet */ }
}

async function resolveElectronBinary() {
  if (process.platform !== 'darwin') return stockElectronBinary

  // Electron's downloaded development shell identifies every project as
  // com.github.Electron. macOS can consequently treat unrelated dev apps as
  // the same application and terminate one when another launches. Use an APFS
  // clone with STAGELESS-specific bundle identifiers while leaving node_modules'
  // stock Electron distribution untouched.
  const stockApp = path.dirname(path.dirname(path.dirname(stockElectronBinary)))
  const cacheRoot = path.join(process.cwd(), 'node_modules', '.cache', 'drmvyz-electron', electronVersion)
  const appPath = path.join(cacheRoot, `${SHELL_NAME}.app`)
  const binaryPath = path.join(appPath, 'Contents', 'MacOS', 'Electron')
  // A shell prepared before the Continuity Camera key existed is rebuilt once.
  if (existsSync(binaryPath) && hasContinuityCameraKey(path.join(appPath, 'Contents', 'Info.plist')) && !hasStockElectronIcon(appPath) && hasShellLauncher(appPath)) { removeLegacyShells(); return binaryPath }

  mkdirSync(cacheRoot, { recursive: true })
  const stagingPath = path.join(cacheRoot, `${SHELL_NAME}.app.preparing-${process.pid}`)
  rmSync(stagingPath, { recursive: true, force: true })
  console.error('[electron:dev] Preparing the isolated STAGELESS macOS development shell...')
  cpSync(stockApp, stagingPath, {
    recursive: true,
    mode: constants.COPYFILE_FICLONE,
    verbatimSymlinks: true,
  })

  const bundleIds = new Map([
    ['Contents/Info.plist', 'com.stageless.app.dev'],
    ['Contents/Frameworks/Electron Helper.app/Contents/Info.plist', 'com.stageless.app.dev.helper'],
    ['Contents/Frameworks/Electron Helper (GPU).app/Contents/Info.plist', 'com.stageless.app.dev.helper.GPU'],
    ['Contents/Frameworks/Electron Helper (Plugin).app/Contents/Info.plist', 'com.stageless.app.dev.helper.Plugin'],
    ['Contents/Frameworks/Electron Helper (Renderer).app/Contents/Info.plist', 'com.stageless.app.dev.helper.Renderer'],
  ])
  for (const [relativePlistPath, bundleId] of bundleIds) {
    setPlistValue(path.join(stagingPath, relativePlistPath), 'CFBundleIdentifier', bundleId)
    execFileSync('/usr/bin/plutil', ['-replace', CONTINUITY_CAMERA_KEY, '-bool', 'true', path.join(stagingPath, relativePlistPath)])
  }
  const mainPlist = path.join(stagingPath, 'Contents', 'Info.plist')
  setPlistValue(mainPlist, 'CFBundleName', SHELL_NAME)
  setPlistValue(mainPlist, 'CFBundleDisplayName', SHELL_NAME)
  applyAppIcon(stagingPath)
  await installShellLauncher(stagingPath)

  rmSync(appPath, { recursive: true, force: true })
  renameSync(stagingPath, appPath)
  refreshIconRegistration(appPath)
  removeLegacyShells()
  return binaryPath
}

function spawnChild(name, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: process.cwd(),
    stdio: 'inherit',
    ...options,
  })
  children.set(child, name)
  child.once('exit', (code, signal) => {
    children.delete(child)
    console.error(`[electron:dev] ${name} exited (code=${code ?? 'none'}, signal=${signal ?? 'none'}).`)
  })
  return child
}

async function waitForDevServer(url, timeoutMs = 60_000) {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url, { method: 'HEAD' })
      if (response.ok) return
    } catch {
      // Vite has not bound the port yet.
    }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error(`Vite did not become reachable at ${url} within ${timeoutMs / 1000} seconds.`)
}

function shutdown(exitCode = 0, reason = 'shutdown requested') {
  if (shuttingDown) return
  shuttingDown = true
  console.error(`[electron:dev] ${reason}; stopping ${children.size} child process(es).`)
  for (const [child] of children) {
    if (child.killed) continue
    child.kill('SIGTERM')
  }
  setTimeout(() => process.exit(exitCode), 250).unref()
}

// SIGHUP is what closing the Terminal window sends; without it Vite is orphaned and keeps the port.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => shutdown(0, `supervisor received ${signal}`))
}
// Last resort if the supervisor exits any other way: never leave this run's children behind.
process.on('exit', () => {
  for (const [child] of children) {
    try { child.kill('SIGTERM') } catch { /* already gone */ }
  }
})

try {
  await clearStaleRepoProcesses()
  const selected = await selectDevServerUrl(requestedDevUrl)
  devUrl = selected.href
  if (devUrl !== new URL(requestedDevUrl).href) console.error(`[electron:dev] Using ${devUrl} because the requested port is occupied.`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

const selectedDevUrl = new URL(devUrl)
const selectedDevPort = selectedDevUrl.port || (selectedDevUrl.protocol === 'https:' ? '443' : '80')
const vite = spawnChild('Vite', npmCommand, ['run', 'dev', '--', '--host', selectedDevUrl.hostname, '--port', selectedDevPort, '--strictPort'])
vite.once('exit', (code, signal) => {
  if (!shuttingDown) shutdown(code || 1, `Vite stopped unexpectedly (code=${code ?? 'none'}, signal=${signal ?? 'none'})`)
})

try {
  await waitForDevServer(devUrl)
  const electronBinary = await resolveElectronBinary()
  const electron = spawnChild('Electron', electronBinary, ['.'], {
    env: {
      ...process.env,
      DRMVYZ_VITE_DEV_SERVER_URL: devUrl,
    },
  })
  electron.once('exit', (code, signal) => shutdown(code || 0, `Electron stopped (code=${code ?? 'none'}, signal=${signal ?? 'none'})`))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  shutdown(1, 'startup failed')
}
