/* global window */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
const port = 49900 + process.pid % 1000, out = path.resolve('artifacts/crystal-dust-enhancements')
const url = `http://127.0.0.1:${port}/src/test/browser/cinema2-crystal-dust.html`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] })
let log = '', browser
server.stdout.on('data', v => log += v); server.stderr.on('data', v => log += v)
try {
  await mkdir(out, { recursive: true })
  let ready = false
  for (let i = 0; i < 100; i++) { if (server.exitCode !== null) throw Error(log); try { if ((await fetch(url)).ok) { ready = true; break } } catch { /* starting */ } await new Promise(r => setTimeout(r, 100)) }
  assert(ready, log)
  browser = await chromium.launch({ headless: true, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = []
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.crystalDustReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.crystalDustReview.set(n, v), [name, value])
  const state = async () => (await api('snapshot')).modules.modules[0].inspection
  const shot = async name => writeFile(path.join(out, `${name}.png`), Buffer.from((await api('capture')).split(',')[1], 'base64'))
  await page.goto(url)
  await page.waitForFunction(() => window.crystalDustReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 60000 })
  await set('camera-motion', false); await set('logo-rotation', 'off')
  await api('music', { energy: .5, build: 0 }); await api('advance', .2)
  await set('dust-currents', 0); await set('surface-shedding', 0); await set('shockwave-strength', 0)
  await shot('01-scattered-baseline')
  await set('dust-currents', .85); await set('surface-shedding', .7); await set('shockwave-strength', .7); await api('advance', 3)
  const drift = await state(); assert.equal(drift.batches, 3); assert.equal(drift.shedding.samples, 2048); assert(drift.shedding.live > 0); assert.equal(drift.shedding.problem, null)
  await shot('02-currents-and-shedding')
  await api('music', { energy: .8, build: 1 }); await api('advance', 1)
  const build = await state(); assert(build.current > 0); assert(build.shedding.emitted > drift.shedding.emitted)
  await shot('03-build-wisps')
  await api('music', { energy: .9, build: 0 }); await api('event', 'kick'); await api('advance', .25)
  const kick = await state(); assert(kick.shockwaves > 0, 'Canonical kick creates a local dust front')
  await api('event', 'drop'); await api('advance', .35)
  const drop = await state(); assert(drop.waveFronts.some(w => w[1] > .6), 'Drop front is stronger than a kick')
  await shot('04-drop-front')
  const heldState = s => ({ phase: s.phase, effectPhase: s.effectPhase, waveFronts: s.waveFronts, emitted: s.shedding.emitted })
  for (const mode of ['pause', 'zero', 'lockoff']) {
    if (mode === 'pause') await api('timing', { paused: true })
    if (mode === 'zero') await set('movement', 0)
    if (mode === 'lockoff') await set('motion-safety', 'lockoff')
    await api('advance', .1); const held = heldState(await state()); await api('advance', .3); assert.deepEqual(heldState(await state()), held, mode)
    await api('timing', { paused: false }); await set('movement', .65); await set('motion-safety', 'full')
  }
  await set('dust-currents', 0); await set('surface-shedding', 0); await set('shockwave-strength', 0)
  const disabled = await state(); assert.equal(disabled.dustCurrents, 0); assert.equal(disabled.shedding.enabled, false); assert.equal(disabled.shockwaveStrength, 0)
  await set('dust-currents', .85); await set('surface-shedding', .7); await set('shockwave-strength', .7)
  await set('camera-motion', true); await api('advance', .5); await page.setViewportSize({ width: 540, height: 960 }); await api('advance', .1); await shot('05-portrait-orbit')
  const beforeSeek = await state(); await api('seek', 0); await api('advance', .01); assert((await state()).effectPhase < beforeSeek.effectPhase)
  const resources = await api('dispose'); assert.equal(resources.activeLeaseCount, 0)
  await page.goto(`${url}?quality=low`)
  await page.waitForFunction(() => window.crystalDustReview?.snapshot().modules.modules[0]?.inspection?.renderReady)
  await api('advance', 1); const low = await state(); assert.equal(low.shedding.capacity, 384); assert.equal(low.crystals, 1200); assert(low.shedding.live <= 384)
  const lowResources = await api('dispose'); assert.equal(lowResources.activeLeaseCount, 0); assert.deepEqual(errors, [])
  await writeFile(path.join(out, 'report.json'), JSON.stringify({ drift, build, kick, drop, disabled, low, resources, lowResources, errors }, null, 2))
  console.log('CRYSTAL DUST enhancements: currents, sampled shedding, canonical kick/drop fronts, hard zeros, pause/zero/lockoff, seek, portrait/orbit, low quality and disposal passed; no shader errors.')
} finally { await browser?.close(); server.kill() }
