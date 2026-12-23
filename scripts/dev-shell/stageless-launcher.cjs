'use strict'

// What the isolated "STAGELESS Studio.app" development shell does when it is opened with no application path, which is what a Dock or
// Finder click does. Without this, Electron shows its own "To run a local app, execute the following on the command line" page.
// scripts/run-electron-dev.mjs copies this file into the shell's Resources/default_app.asar and patches that asar's main.js to call
// launch() in place of the welcome page. Electron's default app is also what loads `Electron .`, so every launch that names an
// application (the launcher's own, and any other) keeps going through Electron's unchanged code.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { app, dialog } = require('electron')

const { repoRoot } = JSON.parse(fs.readFileSync(path.join(__dirname, 'stageless-launcher.json'), 'utf8'))
const logDirectory = path.join(os.homedir(), 'Library', 'Logs', 'STAGELESS')
const logFile = path.join(logDirectory, 'dev-launch.log')

function fail(message) {
  dialog.showErrorBox('STAGELESS Studio could not start', `${message}\n\nLog: ${logFile}`)
  app.quit()
}

function start() {
  const launcher = path.join(repoRoot, 'launch.command')
  if (!fs.existsSync(launcher)) return fail(`The STAGELESS Studio checkout was not found at ${repoRoot}. Run "npm run electron:dev" from the new location to rebuild this shell.`)
  fs.mkdirSync(logDirectory, { recursive: true })
  const log = fs.openSync(logFile, 'w')
  fs.writeSync(log, `[${new Date().toISOString()}] Dock launch: running ${launcher}\n`)
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  // Detached, so it keeps running after this shell closes: the launcher closes this very process (it matches the shell's path) before it
  // starts the real window.
  const child = spawn('/bin/bash', [launcher], { cwd: repoRoot, detached: true, stdio: ['ignore', log, log], env })
  child.unref()
  child.once('error', error => fail(error.message))
  child.once('exit', code => { if (code) fail(`The launcher stopped with exit code ${code}.`) })
  // Safety net: the launcher normally closes this process within seconds.
  setTimeout(() => app.quit(), 120_000).unref()
}

/** Called by the patched default app in place of the welcome page; returns true so that page is skipped. */
exports.launch = () => {
  app.whenReady().then(start)
  return true
}
