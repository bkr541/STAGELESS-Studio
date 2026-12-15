#!/usr/bin/env node
/* global window */
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { cpus, platform, arch } from 'node:os'
import assert from 'node:assert/strict'
const execute = promisify(execFile), output = 'artifacts/melodic-acceptance'
await mkdir(output, { recursive: true })
await writeFile(`${output}/performance.html`, '<!doctype html><html><head><base href="/"><meta charset="utf-8"><style>body{background:#090d0f;color:#e8eef0}canvas{display:block}video{width:240px}</style></head><body><canvas id="scene" width="960" height="540"></canvas><canvas id="roll" width="960" height="260"></canvas><script type="module" src="/src/test/browserMelodicAcceptance.entry.ts"></script></body></html>')
await writeFile(`${output}/policy.html`, '<!doctype html><html><head><base href="/"><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="/src/test/browserMelodic.entry.tsx"></script></body></html>')
const server = await createServer({ server: { host: '127.0.0.1', port: 5199 }, logLevel: 'error' }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1024, height: 900 } }), errors = []
page.on('pageerror', e => errors.push(e.message))
const origin = server.resolvedUrls.local[0], rootCdp = await browser.newBrowserCDPSession(), pageCdp = await page.context().newCDPSession(page)
async function rendererRss() {
  const { processInfo } = await rootCdp.send('SystemInfo.getProcessInfo'), pids = processInfo.filter(p => p.type === 'renderer').map(p => p.id)
  if (!pids.length) throw new Error('Renderer process memory unavailable.')
  const { stdout } = await execute('ps', ['-p', pids.join(','), '-o', 'rss='])
  return stdout.trim().split(/\s+/).reduce((a, b) => a + Number(b) * 1024, 0)
}
async function inference(label) {
  await pageCdp.send('HeapProfiler.collectGarbage')
  const baselineBytes = await rendererRss(), memory = [baselineBytes]
  let stopped = false, pending = Promise.resolve(), timer
  const poll = () => { pending = rendererRss().then(bytes => memory.push(bytes)).finally(() => { if (!stopped) timer = setTimeout(poll, 100) }) }
  poll()
  const result = await page.evaluate(() => window.melodicAcceptance.transcribe())
  stopped = true; clearTimeout(timer); await pending
  return { label, ...result, memory: { baselineBytes, observedPeakBytes: Math.max(...memory), observedAdditionalBytes: Math.max(...memory) - baselineBytes, samples: memory.length, method: 'Sum of Chromium renderer RSS sampled every 100ms after decoded-source allocation; includes the real dedicated worker, excludes browser/GPU processes. Observed peak, not a guaranteed allocation trace.' } }
}
try {
  await page.goto(`${origin}artifacts/melodic-acceptance/policy.html`)
  await page.waitForFunction(() => Boolean(window.__melodicHarness))
  await page.evaluate(() => { window.__melodicHarness.outputActivity(true, false); window.__melodicHarness.load() })
  await page.waitForFunction(() => window.__melodicHarness.state().base === 'complete', { timeout: 60000 })
  await page.waitForFunction(() => window.__melodicHarness.state().melodic.status === 'queued')
  await page.evaluate(() => window.__melodicHarness.outputActivity(false, true))
  assert.equal(await page.evaluate(() => window.__melodicHarness.state().melodic.result), null)
  await page.evaluate(() => window.__melodicHarness.outputActivity(false, false))
  await page.waitForFunction(() => window.__melodicHarness.state().melodic.status === 'complete', { timeout: 60000 })
  await page.goto(`${origin}artifacts/melodic-acceptance/performance.html`)
  await page.waitForFunction(() => Boolean(window.melodicAcceptance), { timeout: 60000 })
  const source = await page.evaluate(() => window.melodicAcceptance.prepare())
  const idle = await inference('five-minute stereo, Cinema idle')
  await page.evaluate(() => window.melodicAcceptance.cinema(false))
  await page.waitForFunction(() => window.melodicAcceptance.stats().frames >= 90, { timeout: 30000 })
  const legacy = await page.evaluate(() => window.melodicAcceptance.stats()); assert.equal(legacy.signalAvailable, false)
  await page.evaluate(() => window.melodicAcceptance.cinema(true))
  await page.waitForFunction(() => window.melodicAcceptance.stats().frames >= 90, { timeout: 30000 })
  const populated = await page.evaluate(() => window.melodicAcceptance.stats()); assert.equal(populated.signalAvailable, true)
  await page.evaluate(() => window.melodicAcceptance.output())
  await page.waitForFunction(() => window.melodicAcceptance.stats().rtcStates.every(s => s === 'connected') && window.melodicAcceptance.stats().recordedBytes > 0, { timeout: 30000 })
  const active = await inference('explicit forced benchmark: Cinema + real MediaRecorder + local WebRTC; production policy defers this work')
  const outputStats = await page.evaluate(() => window.melodicAcceptance.stats())
  await page.screenshot({ path: `${output}/cinema-output-performance.png` })
  await pageCdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const throttled = await page.evaluate(() => window.melodicAcceptance.sampleBenchmark())
  await pageCdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  await page.evaluate(() => window.melodicAcceptance.dispose())
  const report = { environment: { node: process.version, browser: browser.version(), cpu: cpus()[0]?.model, platform: platform(), arch: arch() }, policy: 'Real shared-owner jobs deferred while cast and recording activity was set; completed after release.', source, idle, legacy, populated, active, outputStats, throttled: { ...throttled, limitation: 'Four-times CPU throttling is a development stress proxy, not a physical lower-tier device.' }, errors }
  await writeFile(`${output}/performance.json`, JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [])
  assert.ok(idle.memory.observedAdditionalBytes <= 256 * 1024 * 1024, `Idle worker exceeded observed 256 MiB budget: ${idle.memory.observedAdditionalBytes}`)
  assert.ok(populated.canvasP95Ms <= 2, `Canvas exceeded desktop p95 2ms: ${populated.canvasP95Ms}`)
  assert.ok(throttled.p95Ms <= 1, `Throttled sample exceeded p95 1ms: ${throttled.p95Ms}`)
  console.log(`Memory/output/policy/canvas checks passed; report: ${output}/performance.json`)
} finally { await browser.close(); await server.close() }
