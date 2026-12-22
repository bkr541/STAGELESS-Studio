/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// One short review pass: the four reference views in the pattern that belongs to each, a few other patterns, then idle.
// Needs a dev server (default http://127.0.0.1:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/needle-array'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.needleArrayReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.needleArrayReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const png = async () => Buffer.from((await api('capture')).split(',')[1], 'base64')
  const capture = async name => { const data = await png(); await writeFile(`${output}/${name}.png`, data); return data }
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5191'}/src/test/browser/cinema2-needle-array.html`)
  await page.waitForFunction(() => window.needleArrayReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 200) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  await set('camera-movement', 0)
  await set('pattern', 'pounce'); await set('camera-mode', 'pounce')
  await shot('pounce-crouch', 1.5); await shot('pounce-leap', 0.75); await shot('pounce-land', 0.5)
  await set('pattern', 'overcharge'); await set('camera-mode', 'overcharge'); await shot('overcharge', 2.8)
  await set('pattern', 'convergence'); await set('camera-mode', 'convergence'); await shot('convergence', 1.0)
  await set('pattern', 'shockwave'); await set('camera-mode', 'shockwave'); await shot('shockwave', 1.2); await shot('shockwave-late', 0.6)
  await set('camera-mode', 'pounce')
  for (const pattern of ['bend', 'ripple', 'recoil']) { await set('pattern', pattern); await shot(pattern, 1.3) }
  await api('transport', { playing: false, sourcePresent: false }); await shot('idle', 1.5)
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors, diagnostics: report.moduleDiagnostics, triangles: report.idle?.triangles }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
  const stats = await sharp(`${output}/pounce-leap.png`).stats()
  console.log('pounce-leap channel means', stats.channels.slice(0, 3).map(c => c.mean.toFixed(1)).join(' '))
} finally { await browser.close() }
