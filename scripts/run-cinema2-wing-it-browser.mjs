/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// One short review pass: each flight pattern with review motifs, live input without motifs, and a drop.
// Needs a dev server (default http://127.0.0.1:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/wing-it'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.wingItReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.wingItReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const capture = async name => writeFile(`${output}/${name}.png`, Buffer.from((await api('capture')).split(',')[1], 'base64'))
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5191'}/src/test/browser/cinema2-wing-it.html`)
  await page.waitForFunction(() => window.wingItReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 200) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  await set('camera-motion', false)
  for (const pattern of ['free-flight', 'migration', 'vortex', 'species-rings', 'bloom', 'cascade', 'murmuration', 'mandala']) { await set('pattern', pattern); await shot(pattern, 3.4) }
  await set('pattern', 'free-flight'); await api('advance', 3); await api('drop'); await shot('drop', 0.3)
  await api('motifs', false); await shot('live-input', 5)
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  const last = report['mandala']
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors, diagnostics: report.moduleDiagnostics, drawn: last.drawn, roaming: last.roaming, motifDriven: last.motifDriven, motifEvents: last.motifEvents, formations: last.formations, arrivals: last.arrivals, liveMotifDriven: report['live-input'].motifDriven }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
  assert.ok(last.roaming >= 40); assert.ok(last.motifEvents > 0)
} finally { await browser.close() }
