/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// One short review pass: the hero shot in each pattern, the four reference actions in their own views, a drop and its respawn, then idle.
// Needs a dev server (default http://127.0.0.1:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/bitcrush'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.bitcrushReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.bitcrushReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const png = async () => Buffer.from((await api('capture')).split(',')[1], 'base64')
  const capture = async name => { const data = await png(); await writeFile(`${output}/${name}.png`, data); return data }
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5191'}/src/test/browser/cinema2-bitcrush.html`)
  await page.waitForFunction(() => window.bitcrushReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 200) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  // Hero shot with the music stopped: the static idol, as the reference shows it.
  await set('camera-motion', false)
  await api('transport', { playing: false, sourcePresent: false }); await shot('hero-idle', 0.5)
  await api('transport', { playing: true, sourcePresent: true })
  await set('pattern', 'raster-ascent'); await set('camera-view', 'raster'); await shot('raster-ascent', 2.2)
  await set('pattern', 'jaw-snap'); await set('camera-view', 'jaw'); await shot('jaw-snap-a', 0.9); await shot('jaw-snap-b', 0.3)
  await set('camera-view', 'hero')
  for (const pattern of ['counter-code', 'clockwork-grid', 'core-exposure', 'packet-cascade', 'respawn']) { await set('pattern', pattern); await shot(pattern, 2.4) }
  await set('pattern', 'total-corruption'); await set('camera-view', 'corruption'); await shot('total-corruption', 3.0)
  await set('pattern', 'raster-ascent'); await set('camera-view', 'respawn')
  await api('advance', 1.0); await api('drop'); await shot('drop-burst', 0.6); await shot('drop-respawn', 1.4)
  await set('camera-view', 'hero'); await shot('hero-after', 3)
  await api('transport', { playing: false, sourcePresent: false }); await shot('idle', 1.5)
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors, diagnostics: report.moduleDiagnostics, ruptures: report['drop-respawn']?.ruptures, minorAttacks: report['drop-respawn']?.minorAttacks }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
  const stats = await sharp(`${output}/hero-after.png`).stats()
  console.log('hero-after channel means', stats.channels.slice(0, 3).map(c => c.mean.toFixed(1)).join(' '))
} finally { await browser.close() }
