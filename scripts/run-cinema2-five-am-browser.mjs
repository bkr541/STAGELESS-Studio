/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// One short review pass for 5AM: the unlit hall, each pattern, and a drop, measured against the "10% illumination" reference stats.
// Needs a dev server (default http://127.0.0.1:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/five-am'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []

/** Display luma (Rec.709 weights on the sRGB-coded bytes, 0..1) at 800x450, the size the reference images were measured at. */
async function luma(file) {
  const { data, info } = await sharp(file).resize(800, 450, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const n = info.width * info.height, values = new Float32Array(n)
  let sum = 0
  for (let i = 0; i < n; i++) { const v = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255; values[i] = v; sum += v }
  const sorted = Float32Array.from(values).sort()
  const share = limit => values.reduce((c, v) => c + (v * 255 > limit ? 1 : 0), 0) / n
  return {
    mean: +(sum / n).toFixed(4), median: +sorted[n >> 1].toFixed(4), p99: +sorted[Math.floor(n * 0.99)].toFixed(4), max: +sorted[n - 1].toFixed(3),
    above15: +share(15).toFixed(3), above30: +share(30).toFixed(3), above60: +share(60).toFixed(3), below15: +(1 - share(15)).toFixed(3),
    below8: +(values.reduce((c, v) => c + (v * 255 < 8 ? 1 : 0), 0) / n).toFixed(3),
  }
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.fiveAmReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.fiveAmReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const png = async () => Buffer.from((await api('capture')).split(',')[1], 'base64')
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5191'}/src/test/browser/cinema2-five-am.html`)
  await page.waitForFunction(() => window.fiveAmReview, {}, { timeout: 120000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 400) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(100)
  }
  const report = {}
  const shot = async (name, seconds) => {
    await api('advance', seconds)
    const file = `${output}/${name}.png`
    await writeFile(file, await png())
    report[name] = { luma: await luma(file), inspection: await inspect() }
  }
  await set('camera-movement', 0)
  // Unlit: no source, transport stopped.
  await api('transport', { playing: false, sourcePresent: false }); await shot('idle', 1.5)
  await api('transport', { playing: true, sourcePresent: true })
  for (const pattern of ['breath', 'chase', 'converge', 'split', 'rehit', 'starfield', 'flood']) { await set('pattern', pattern); await shot(`pattern-${pattern}`, 2.2) }
  // The drop, in each camera that matters.
  await set('pattern', 'chase')
  for (const view of ['nave', 'aisle', 'truss', 'cross', 'rear']) {
    await set('camera-mode', view)
    await api('transport', { playing: false, sourcePresent: false }); await shot(`idle-${view}`, 0.8)
    await api('transport', { playing: true, sourcePresent: true }); await api('advance', 1)
    await api('force', 'drop'); await shot(`drop-${view}`, 0.35); await api('force', null)
  }
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  const table = Object.fromEntries(Object.entries(report).filter(([, v]) => v?.luma).map(([k, v]) => [k, v.luma]))
  console.table(table)
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors, diagnostics: report.moduleDiagnostics, triangles: report.idle?.inspection?.triangles }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
} finally { await browser.close() }
