/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// One short review pass: the reference pose, each pattern, a user SVG as the suit, a drop, then clearing the SVG.
// Needs a dev server (default http://127.0.0.1:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/cardstorm'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
const bolt = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="260" viewBox="0 0 200 260"><path d="M120 0 20 150h65L60 260 180 95h-70L150 0z" fill="#000"/></svg>'
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.cardstormReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.cardstormReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const capture = async name => writeFile(`${output}/${name}.png`, Buffer.from((await api('capture')).split(',')[1], 'base64'))
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5191'}/src/test/browser/cinema2-cardstorm.html`)
  await page.waitForFunction(() => window.cardstormReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 200) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  await set('camera-motion', false)
  await set('motion', 0)
  await api('transport', { playing: false, sourcePresent: false }); await shot('reference-pose', 0.5)
  await set('motion', 0.65)
  await api('transport', { playing: true, sourcePresent: true })
  for (const pattern of ['void-drift', 'cyclone', 'card-rain', 'warp-rush', 'flip-wave', 'royal-fan', 'double-helix', 'dealer-wall']) { await set('pattern', pattern); await shot(pattern, 2.6) }
  await set('pattern', 'void-drift'); await api('advance', 2)
  await api('suit', bolt); await shot('custom-suit', 1.2)
  await set('pattern', 'royal-fan'); await shot('custom-suit-fan', 2.4)
  await set('pattern', 'void-drift'); await api('advance', 2); await api('drop'); await shot('drop', 0.25)
  await api('suit', null); await shot('suit-cleared', 2.5)
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors, diagnostics: report.moduleDiagnostics, customSuit: report['custom-suit']?.customSuit, cleared: report['suit-cleared']?.customSuit, bursts: report.drop?.bursts, flips: report.drop?.flips }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
  assert.equal(report['custom-suit'].customSuit, true); assert.equal(report['suit-cleared'].customSuit, false)
} finally { await browser.close() }
