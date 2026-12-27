#!/usr/bin/env node
/* global window */
// Runs real browser WASM in a worker, verifies cache parity, and captures the native UI.
import { build, createServer, preview } from 'vite'
import { chromium, _electron } from '@playwright/test'
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const output = resolve('artifacts/melodic-intelligence')
await mkdir(output, { recursive: true })
await writeFile(resolve(output, 'harness.html'), '<!doctype html><html><head><base href="/"><meta charset="utf-8"><style>body{margin:0;background:#090d0f;color:#e8eef0;font-family:Arial,sans-serif}main{margin:24px;--color-primary:#4ac7db;--color-secondary:#61d6aa;--color-border:#273338;--color-text-muted:#9baeb8}h1{font-size:16px}</style></head><body><div id="root"></div><script type="module" src="/src/test/browserMelodic.entry.tsx"></script></body></html>')
const production = process.argv.includes('--production'), electron = process.argv.includes('--electron')
const productionDir = resolve(output, 'production')
let server
if (production) {
  if (!process.argv.includes('--reuse-build')) {
    await build({ publicDir: false, logLevel: 'error', build: { outDir: productionDir, emptyOutDir: true, rollupOptions: { input: resolve(output, 'harness.html') } } })
    await cp(resolve('public/models/melodic'), resolve(productionDir, 'models/melodic'), { recursive: true })
  }
  server = await preview({ configFile: false, build: { outDir: productionDir }, preview: { host: '127.0.0.1', port: 0 } })
} else { server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' }); await server.listen() }
const address = server.httpServer.address()
let browser, page
if (electron) {
  assert.equal(production, true, 'Electron verification requires --production')
  const main = resolve(output, 'electron-main.cjs')
  const profile = await mkdtemp(resolve(output, 'electron-user-data-'))
  await writeFile(main, `const {app,BrowserWindow,protocol}=require('electron');const fs=require('node:fs/promises');const path=require('node:path');
const root=${JSON.stringify(productionDir)};app.setPath('userData',${JSON.stringify(profile)});
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
app.whenReady().then(()=>{protocol.handle('app',async request=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(request.url).pathname));if(!file.startsWith(root+path.sep))return new Response('',{status:403});if(globalThis.melodicModelUnavailable&&file.endsWith('/models/melodic/nmp.onnx'))return new Response('',{status:404});try{const ext=path.extname(file);return new Response(await fs.readFile(file),{headers:{'Content-Type':({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json'})[ext]||'application/octet-stream'}})}catch{return new Response('',{status:404})}});const win=new BrowserWindow({show:false,width:1280,height:800,webPreferences:{contextIsolation:true,sandbox:true,backgroundThrottling:false}});win.loadURL('app://studio/artifacts/melodic-intelligence/harness.html')});app.on('window-all-closed',()=>app.quit());`)
  browser = await _electron.launch({ args: [main, '--mute-audio'] }); page = await browser.firstWindow()
} else { browser = await chromium.launch({ headless: true }); page = await browser.newPage({ viewport: { width: 1280, height: 800 } }) }
const errors = []; page.on('pageerror', e => errors.push(e.message))
try {
  if (!electron) await page.goto(`http://127.0.0.1:${address.port}/artifacts/melodic-intelligence/harness.html`)
  await page.waitForFunction(() => Boolean(window.__melodicHarness), undefined, { timeout: 60000 })
  const started = performance.now()
  // Exercise actual base-ready / melodic-failed isolation and the native retry.
  // Electron's custom protocol needs fault injection in the test-only handler;
  // Playwright HTTP routing does not intercept that protocol's worker fetch.
  if (electron) await browser.evaluate(() => { globalThis.melodicModelUnavailable = true })
  else await page.route('**/models/melodic/nmp.onnx', route => route.fulfill({ status: 404, body: '' }))
  await page.evaluate(() => window.__melodicHarness.load())
  await page.waitForFunction(() => window.__melodicHarness.state().base === 'complete', undefined, { timeout: 90000 })
  await page.getByRole('button', { name: /^Melodic intelligence/i }).click()
  // Force bypass of a previous local cache, including a reused Electron profile.
  await page.getByRole('button', { name: 'Retry note analysis' }).click()
  await page.waitForFunction(() => window.__melodicHarness.state().base === 'complete' && window.__melodicHarness.state().melodic.status === 'failed', undefined, { timeout: 90000 })
  const isolatedFailure = await page.evaluate(() => window.__melodicHarness.state())
  assert.equal(isolatedFailure.melodic.result, null)
  if (electron) await browser.evaluate(() => { globalThis.melodicModelUnavailable = false })
  else await page.unroute('**/models/melodic/nmp.onnx')
  await page.getByRole('button', { name: 'Retry note analysis' }).click()
  await page.waitForFunction(() => window.__melodicHarness.state().melodic.status === 'complete', undefined, { timeout: 60000 })
  const result = await page.evaluate(() => window.__melodicHarness.worker(true))
  const cached = await page.evaluate(() => window.__melodicHarness.worker(false))
  assert.equal(cached.cached, true); assert.equal(cached.persistent, true)
  assert.deepEqual(cached.result.notes, result.result.notes)
  const reference = JSON.parse(await readFile('src/test/fixtures/melodic/basic-pitch-reference.json', 'utf8'))
  assert.equal(result.result.notes.length, reference.notes.length)
  reference.notes.forEach((n, i) => { const actual = result.result.notes[i]; assert.equal(actual.midi, n.midi); assert.ok(Math.abs(actual.startSec - n.startSec) < 1e-6); assert.ok(Math.abs(actual.endSec - n.endSec) < 1e-6); assert.ok(Math.abs(actual.strength - n.strength) < 1e-3) })
  await page.waitForFunction(() => ['complete', 'failed', 'unavailable'].includes(window.__melodicHarness.state().melodic.status), undefined, { timeout: 90000 })
  let state = await page.evaluate(() => window.__melodicHarness.state())
  assert.equal(state.melodic.status, 'complete', JSON.stringify(state.melodic))
  assert.equal(state.base, 'complete')
  await page.evaluate(() => window.__melodicHarness.seek(.75))
  await page.locator('canvas').screenshot({ path: resolve(output, 'native-piano-roll.png') })
  await page.screenshot({ path: resolve(output, 'native-panel.png') })
  await page.locator('canvas').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter')
  await page.evaluate(() => window.__melodicHarness.play())
  await page.waitForFunction(() => window.__melodicHarness.state().time > .4)
  await page.evaluate(() => window.__melodicHarness.pause())
  state = await page.evaluate(() => window.__melodicHarness.state())
  assert.equal(state.playing, false)
  const report = JSON.stringify({ environment: electron ? 'electron' : production ? 'hosted-production' : 'development', durationMs: performance.now() - started, errors, worker: result, baseStatus: state.base, isolatedModelFailure: { baseStatus: isolatedFailure.base, melodicStatus: isolatedFailure.melodic.status, error: isolatedFailure.melodic.error }, retryStatus: state.melodic.status, nativeStatus: state.melodic.status, actualPlaybackTimeSec: state.time }, null, 2)
  await writeFile(resolve(output, 'browser-result.json'), report)
  await writeFile(resolve(output, electron ? 'electron-result.json' : production ? 'hosted-result.json' : 'development-result.json'), report)
  assert.deepEqual(errors, [])
  console.log(`${electron ? 'Electron app protocol' : production ? 'Hosted production' : 'Browser development'} worker/reference/cache/native panel/playback/model-failure/retry passed. Evidence: ${output}`)
} finally { await browser.close(); if (production) await new Promise(resolve => server.httpServer.close(resolve)); else await server.close() }
