#!/usr/bin/env node
/* global window, Worker */
import { _electron } from '@playwright/test'
import { listPackage, extractFile } from '@electron/asar'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const output = resolve('artifacts/melodic-acceptance'), archive = resolve(process.argv[2] || `${output}/package/mac-arm64/STAGELESS.app/Contents/Resources/app.asar`)
await mkdir(output, { recursive: true })
const files = listPackage(archive), workerPath = files.find(p => /\/dist\/assets\/melodic\.worker-[^/]+\.js$/.test(p))
assert.ok(workerPath, 'Production worker is packaged')
const model = extractFile(archive, 'dist/models/melodic/nmp.onnx')
assert.equal(createHash('sha256').update(model).digest('hex'), '2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec')
const isolated = await mkdtemp(join(tmpdir(), 'stageless-asar-melodic-')), bootstrap = join(isolated, 'bootstrap.cjs')
// Use the actual archived main/protocol/CSP and archived renderer/worker/model.
// Bootstrap only isolates profile paths before the existing migration code runs.
await writeFile(bootstrap, `const {app}=require('electron');const path=require('node:path');const root=${JSON.stringify(isolated)};for(const key of ['home','appData','userData','sessionData'])app.setPath(key,root);app.setAppPath(${JSON.stringify(archive)});require(${JSON.stringify(`${archive}/electron/main.cjs`)});`)
const app = await _electron.launch({ args: [bootstrap, '--production', '--mute-audio'], timeout: 60000 }), errors = []
try {
  const page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message))
  await page.waitForURL('drmvyz-app://app/index.html', { timeout: 60000 })
  const notes = JSON.parse(await readFile('src/test/fixtures/melodic/basic-pitch-reference.json', 'utf8')).notes
  const result = await page.evaluate(async ({ workerUrl }) => {
    const run = force => new Promise((resolve, reject) => {
      const worker = new Worker(workerUrl, { type: 'module' }), rate = 22050, pcm = new Float32Array(rate * 4)
      const add = (midi, start, end) => { for (let i = Math.round(start * rate); i < Math.round(end * rate); i++) { const t = i / rate; pcm[i] += .22 * Math.max(0, Math.min(1, (t - start) / .005, (end - t) / .005)) * Math.sin(2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) * t) } }
      add(45, .3, 1.9); add(64, .7, .8); for (const m of [60, 64, 67]) add(m, 2.2, 3.2)
      const timer = setTimeout(() => { worker.terminate(); reject(new Error('Packaged inference timed out')) }, 60000)
      worker.onerror = e => { clearTimeout(timer); worker.terminate(); reject(new Error(e.message)) }
      worker.onmessage = ({ data }) => { if (data.error || data.result) { clearTimeout(timer); worker.terminate(); if (data.error) reject(new Error(data.error)); else resolve(data) } }
      worker.postMessage({ jobId: 1, trackId: 'package-smoke', scope: 'isolated-package-test', force, modelUrl: new URL('/models/melodic/nmp.onnx', window.location.href).href, channels: [pcm], sampleRate: rate, durationSec: 4 }, [pcm.buffer])
    })
    return { fresh: await run(true), cached: await run(false), origin: window.location.href, secure: window.isSecureContext }
  }, { workerUrl: workerPath.replace('/dist', '') })
  assert.ok(result.secure); assert.equal(result.cached.cached, true); assert.equal(result.cached.persistent, true)
  assert.deepEqual(result.fresh.result.notes, result.cached.result.notes)
  assert.equal(result.fresh.result.notes.length, notes.length)
  assert.deepEqual(result.fresh.result.notes.map(n => n.midi), notes.map(n => n.midi))
  notes.forEach((n, i) => { assert.ok(Math.abs(result.fresh.result.notes[i].startSec - n.startSec) < 1e-6); assert.ok(Math.abs(result.fresh.result.notes[i].endSec - n.endSec) < 1e-6) })
  assert.deepEqual(errors, [])
  await page.screenshot({ path: `${output}/packaged-login.png` })
  await writeFile(`${output}/package-smoke.json`, JSON.stringify({ archive, workerPath, origin: result.origin, secure: result.secure, notes: result.fresh.result.notes.length, persistentCache: result.cached.persistent, errors, limitation: 'Archived main and production assets launched with an isolated profile bootstrap using the installed Electron binary; unsigned directory package, not a signed installer or authenticated UI flow.' }, null, 2))
  console.log('Packaged ASAR main/protocol/CSP/worker/model/inference/cache passed.')
} finally { await app.close() }
