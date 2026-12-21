/* global window, getComputedStyle */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'

const port = 48800 + process.pid % 1000
const out = path.resolve('artifacts/headliner-phantom')
const url = `http://127.0.0.1:${port}/src/test/browser/headliner-phantom.html`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] })
let log = '', browser
server.stdout.on('data', data => { log += data }); server.stderr.on('data', data => { log += data })
try {
  await mkdir(out, { recursive: true })
  let ready = false
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null) throw Error(log)
    try { if ((await fetch(url)).ok) { ready = true; break } } catch { /* startup */ }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert(ready, log)
  console.log('PHANTOM: launching Chromium')
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  const errors = []; page.on('pageerror', error => errors.push(error.message))
  console.log('PHANTOM: loading production fixture')
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => Boolean(window.phantomReview), {}, { timeout: 90000 })
  const api = (method, ...args) => {
    let timer
    return Promise.race([
      page.evaluate(([method, args]) => window.phantomReview[method](...args), [method, args]),
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error(`PHANTOM fixture timed out: ${method}`)), 20000) }),
    ]).finally(() => clearTimeout(timer))
  }
  const shot = async name => writeFile(path.join(out, `${name}.png`), Buffer.from((await api('capture')).split(',')[1], 'base64'))
  const split = await api('render', 6); await shot('01-split')
  const fragment = await api('render', 13.5); await shot('02-fragment')
  assert(fragment.fragmentation > split.fragmentation + 0.7)
  await api('render', 16); await shot('03-reconstructed')
  await api('render', 6, { masterIntensity: 0 }); assert.equal(await api('cleanDifference'), 0)
  await api('render', 6, { masterIntensity: 0.5 }); await shot('04-half-intensity')
  await api('render', 6, { headTracking: false, isolation: 'luminance' }); await shot('05-manual')
  await api('aspect', true); await shot('06-portrait'); await api('aspect', false)
  assert.equal(await api('camera', true), 'lost'); await shot('07-camera-lost')
  assert.equal(await api('camera', false), 'live')
  await api('clean'); assert.equal(await api('cleanDifference'), 0)
  await api('render', 6)
  const benchmark = await api('benchmark')
  // Broad regression guard, not a guarantee for a different machine or a real tracking workload.
  assert(benchmark.p95Ms < 50, JSON.stringify(benchmark))
  await page.locator('#controls').screenshot({ path: path.join(out, '08-design-controls.png') })
  const typography = await page.locator('#headliner-parameter-sliceCount').evaluate(element => ({ fontSize: getComputedStyle(element).fontSize, fontFamily: getComputedStyle(element).fontFamily }))
  await page.locator('#headliner-parameter-isolation').click()
  await page.screenshot({ path: path.join(out, '09-isolation-dropdown.png') })
  await page.keyboard.press('Escape')
  let tracking = null
  if (process.argv[2]) {
    await api('source', `data:image/png;base64,${(await readFile(process.argv[2])).toString('base64')}`)
    await api('render', 6, { headTracking: false, isolation: 'luminance', headCropY: 0.22, headCropSize: 0.3, blackPoint: 0.1 })
    await shot('10-reference-performer-crop')
    await api('render', 6)
    await api('realModels')
    await page.waitForFunction(() => { const t = window.phantomReview.tracking(); return t.maskReady && t.face === 'ready' }, {}, { timeout: 45000 })
    tracking = await api('tracking')
    await shot('11-reference-person-isolation')
  }
  assert.deepEqual(errors, [])
  await writeFile(path.join(out, 'report.json'), JSON.stringify({ split, fragment, benchmark, typography, tracking, errors, source: process.argv[2] ? 'synthetic plus user reference performer crop' : 'synthetic' }, null, 2))
  await api('stop')
  console.log(JSON.stringify({ captures: out, benchmark, errors }))
} finally {
  await browser?.close(); server.kill()
}
