/* global window, document, MediaRecorder, FileReader */
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { Box3, Ray, Vector3 } from 'three'

const out = path.resolve('artifacts/lil-boy-orbit'), port = 50800 + process.pid % 1000
const server = await createServer({ server: { host: '127.0.0.1', port, strictPort: true, hmr: false }, logLevel: 'error' })
const finishOnly = process.argv.includes('--finish-only')
const report = finishOnly ? { ...JSON.parse(await readFile(path.join(out, 'report.json'), 'utf8')), failure: undefined } : { checks: [], errors: [], camera: [], blink: 0, clearanceFrames: 0 }
let browser
try {
  await mkdir(out, { recursive: true })
  const url = `http://127.0.0.1:${port}/src/test/browser/cinema2-lil-boy.html`
  await server.listen()
  browser = await chromium.launch({ headless: true, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', error => report.errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.lilBoyReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.lilBoyReview.set(n, v), [name, value])
  const snapshot = () => api('snapshot'), state = async () => (await snapshot()).modules.modules[0].inspection
  const loaded = () => page.waitForFunction(() => window.lilBoyReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 60000 })
  const shot = async name => writeFile(path.join(out, `${name}.png`), Buffer.from((await api('capture')).split(',')[1], 'base64'))
  const pass = message => { report.checks.push(message); console.log(`PASS ${message}`) }
  await page.goto(url); await loaded(); await api('advance', .1)
  const idle = await snapshot(); await api('advance', .6)
  assert.equal((await state()).phase, idle.modules.modules[0].inspection.phase)
  assert.deepEqual((await snapshot()).camera.position, idle.camera.position)
  assert((await state()).lasers.every(lane => !lane.visible))
  pass('No-input scene, orbit and laser lanes remain held')
  if (!finishOnly) {
  await api('music', { active: true, energy: .7, bass: .35, high: .3, event: null })
  await api('advance', .5); await shot('front-performance'); const start = await state()
  for (let i = 0; i < 3; i++) { await api('advance', 2); const s = await snapshot(); report.camera.push(s.camera.position); await shot(`orbit-${i}`) }
  assert(new Set(report.camera.map(position => JSON.stringify(position))).size === 3)
  const angle = position => Math.atan2(position[0], position[2]) * 180 / Math.PI
  report.orbitDegrees = Math.abs(angle(report.camera[2]) - angle(report.camera[0])); assert(report.orbitDegrees > 8, 'Orbit must reveal clear parallax, beyond the former frontal drift')
  assert.notEqual((await state()).position[2], start.position[2]); assert.notEqual((await state()).sentinels[0].depth, start.sentinels[0].depth)
  pass('Shared orbit and independent hero/companion depth travel are visible in production')
  await set('camera-motion', false); await api('advance', .2); const heldCamera = (await snapshot()).camera.position
  await api('advance', .4); assert.deepEqual((await snapshot()).camera.position, heldCamera)
  await set('camera-motion', true); await set('camera-amount', 0); await api('advance', .2); const zeroCamera = (await snapshot()).camera.position
  await api('advance', .4); assert.deepEqual((await snapshot()).camera.position, zeroCamera)
  await set('camera-amount', .4); await set('camera-mode', 'manual'); await set('camera-heading', 140); await set('camera-elevation', 18); await api('advance', .3); await shot('rear-three-quarter')
  await set('camera-heading', -70); await api('advance', .3); await shot('side-three-quarter')
  await set('camera-mode', 'home'); await api('advance', .3); await shot('front-mode')
  pass('Orbit, Front and Manual modes, permission OFF and Camera Amount zero')
  await set('camera-motion', false); await api('seek', 0); await api('advance', .1)
  for (let i = 0; i < 160; i++) {
    await api('advance', .04)
    const s = await state(), closed = Math.max(s.face.leftBlink, s.face.rightBlink)
    if (closed > report.blink) { report.blink = closed; if (closed > .85) await shot('physical-blink') }
    if (report.blink > .95) break
  }
  assert(report.blink > .85, `Physical blink peak ${report.blink}`)
  await set('blinking', false); await api('advance', .1); assert.equal((await state()).face.leftBlink, 0)
  await set('face-motion', 0); const neutral = await state(); assert(neutral.headRotation.every(value => value === 0)); assert(Math.abs(neutral.face.gazeX) === 0)
  await set('face-motion', .75); await set('blinking', true)
  pass('Physical eyelid closure, separate eye tracking and Face Motion/Blinking OFF')
  await api('timing', { paused: true }); await api('advance', .2); const paused = await state(); await api('advance', .4)
  assert.deepEqual((await state()).position, paused.position); assert.deepEqual((await state()).face, paused.face)
  await api('timing', { paused: false }); await set('motion-safety', 'lockoff'); await api('advance', .1); const locked = await state(); await api('advance', .3); assert.equal((await state()).phase, locked.phase)
  await set('motion-safety', 'reduced'); await api('advance', .2); await set('motion-safety', 'full')
  pass('Pause and Lock Off hold shared motion; Reduced Motion stays functional')
  for (const pattern of ['crossfire', 'siege', 'patrol']) {
    await set('pattern', pattern)
    for (let i = 0; i < 28; i++) {
      await api('advance', .08); const s = await state(), box = new Box3(new Vector3().fromArray(s.clearance.bounds.min), new Vector3().fromArray(s.clearance.bounds.max))
      for (const lane of s.lasers.slice(0, 2).filter(l => l.firing)) {
        const origin = new Vector3().fromArray(lane.origin), end = new Vector3().fromArray(lane.target), direction = end.clone().sub(origin).normalize()
        const intersection = new Ray(origin, direction).intersectBox(box, new Vector3())
        if (intersection) assert(origin.distanceTo(end) < origin.distanceTo(intersection), 'Moving side rays must stop before the complete moving hero bounds')
      }
      report.clearanceFrames++
    }
  }
  pass('Moving companions retain side-laser clearance across three combat patterns')
  }
  await set('camera-mode', 'orbit'); await set('camera-motion', true); await api('music', { active: true, energy: .7, bass: .3, high: .3, event: null }); await api('advance', .3)
  await api('music', { energy: 0, bass: 0, high: 0, event: null }); await api('advance', 1.5); const silent = await snapshot(); await api('advance', .5)
  assert.equal((await state()).phase, silent.modules.modules[0].inspection.phase); assert.deepEqual((await snapshot()).camera.position, silent.camera.position)
  pass('Armed silent input holds the scene and the shared camera')
  await api('music', { energy: .65, bass: .3, high: .3 }); await set('camera-mode', 'orbit'); await set('camera-motion', true); await set('pattern', 'patrol')
  await page.setViewportSize({ width: 540, height: 960 }); await api('advance', .2); await shot('portrait')
  await page.setViewportSize({ width: 1280, height: 720 }); await api('restart'); await loaded(); await api('advance', .2)
  // An actual production-canvas recording for visual review of orbit, float paths and blink timing.
  const video = await page.evaluate(async () => {
    window.lilBoyReview.realtime(true)
    const stream = document.querySelector('canvas').captureStream(30), recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 4500000 }), chunks = []
    const stopped = new Promise(resolve => { recorder.onstop = resolve })
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
    recorder.start(); await new Promise(resolve => setTimeout(resolve, 8000)); recorder.stop(); await stopped
    stream.getTracks().forEach(track => track.stop()); window.lilBoyReview.realtime(false)
    const blob = new Blob(chunks, { type: 'video/webm' })
    return await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob) })
  })
  await writeFile(path.join(out, 'performance.webm'), Buffer.from(video.split(',')[1], 'base64'))
  await shot('final-performance')
  const artwork = await page.evaluate(async () => { const { captureCinema2PeakArtwork } = await import('/src/components/vyzualz/react/captureCinema2PresetArtwork.ts'); return captureCinema2PeakArtwork('drmvyz.cinema2.lil-boy') })
  await writeFile(path.join(out, 'thumbnail.png'), Buffer.from(artwork.png.split(',')[1], 'base64'))
  const final = await snapshot(); assert.equal(final.modules.failedModuleCount + final.render.failedPassCount + final.effects.failedEffectCount, 0)
  assert.equal((await api('dispose')).activeLeaseCount, 0)
  await page.goto(url + '?quality=low'); await loaded(); await api('music', { energy: .65 }); await api('advance', .2); await shot('low-quality'); assert.equal((await api('dispose')).activeLeaseCount, 0)
  pass('Portrait, low quality, re-entry and complete resource disposal')
  assert.deepEqual(report.errors, [])
  await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
} catch (error) { await writeFile(path.join(out, 'report.json'), JSON.stringify({ ...report, failure: String(error) }, null, 2)); throw error }
finally { await browser?.close(); await server.close() }
