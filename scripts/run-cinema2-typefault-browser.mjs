/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// One short review pass: the six views, the eight patterns, typed text and a drop, with a contact sheet of each set.
// Needs a dev server (default http://localhost:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/typefault'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.typefaultReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.typefaultReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const capture = async name => writeFile(`${output}/${name}.png`, Buffer.from((await api('capture')).split(',')[1], 'base64'))
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5191'}/src/test/browser/cinema2-typefault.html`)
  await page.waitForFunction(() => window.typefaultReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 300) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  const sheet = async (file, names) => {
    const tiles = await Promise.all(names.map(async (name, i) => ({ input: await sharp(`${output}/${name}.png`).resize(800, 450).toBuffer(), left: (i % 2) * 800, top: Math.floor(i / 2) * 450 })))
    await sharp({ create: { width: 1600, height: Math.ceil(names.length / 2) * 450, channels: 3, background: '#400' } }).composite(tiles).png().toFile(`${output}/${file}.png`)
  }
  await set('camera-motion', false)
  const views = ['rupture', 'impact', 'aftershock', 'faultline', 'undercut', 'overlook']
  for (const view of views) { await set('camera-view', view); await shot(view, 1.6) }
  await sheet('views', views)
  await set('camera-view', 'faultline')
  const patterns = ['faultline', 'relay', 'spell', 'counter', 'surge', 'shatter', 'ignition', 'spectrum']
  for (const pattern of patterns) { await set('pattern', pattern); await shot(`pattern-${pattern}`, 1.7) }
  await sheet('patterns', patterns.map(p => `pattern-${p}`))
  await set('pattern', 'ignition'); await set('letters', 'Bass Drop'); await shot('typed-text', 1.5)
  await api('drop'); await shot('drop', 0.3)
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors: errors.slice(0, 5), diagnostics: report.moduleDiagnostics, views: views.map(v => report[v].view) }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
  assert.deepEqual(views.map(v => report[v].view), views)
} finally { await browser.close() }
