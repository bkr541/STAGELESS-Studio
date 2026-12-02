/* global window */
// ION FIELD: one short production render pass. Idle, build, pre-drop blackout, drop with arcs, and Motion Safety. Captures go to artifacts/ion-field/.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
const port = 48900 + process.pid % 1000, out = path.resolve('artifacts/ion-field')
const url = `http://127.0.0.1:${port}/src/test/browser/cinema2-ion-field.html`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] })
let log = '', browser
server.stdout.on('data', v => log += v); server.stderr.on('data', v => log += v)
try {
  await mkdir(out, { recursive: true }); let ready = false
  for (let i = 0; i < 150; i++) { if (server.exitCode !== null) throw Error(log); try { if ((await fetch(url)).ok) { ready = true; break } } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 100)) }
  assert(ready, log)
  browser = await chromium.launch({ headless: true, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(url)
  await page.waitForFunction(() => window.ionFieldReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 90000 })
  const api = (method, value) => page.evaluate(([m, v]) => window.ionFieldReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.ionFieldReview.set(n, v), [name, value])
  const state = async () => (await api('snapshot')).modules.modules[0].inspection
  const shot = async name => { const b = Buffer.from((await api('capture')).split(',')[1], 'base64'); await writeFile(path.join(out, `${name}.png`), b) }
  await set('camera-motion', false); await set('motion-safety', 'full')
  await api('advance', 1.5); await shot('01-idle')
  const idle = await state(); assert(idle.heroAttached, 'the shipped logo is attached as the default model'); assert(idle.filaments > 0)
  await api('music', { energy: .55, bass: .5, high: .45 }); await api('advance', 2); await shot('02-verse')
  await api('music', { energy: .8, build: .7 }); await api('advance', 2); await shot('03-build')
  await api('music', { energy: .9, build: 1 }); await api('advance', 1); await shot('04-preDropBlackout')
  const built = await state(); assert(built.levels.blackout > .4, `build blackout engages (build ${built.levels.build})`)
  await api('music', { energy: 1, build: 0, bass: .9, high: .8 }); await api('event', 'drop')
  let maxArcs = 0, worst = 0, capturedStrike=false
  for (let i = 0; i < 24; i++) { await api('advance', .08); const s = await state(); maxArcs = Math.max(maxArcs, s.arcsActive); worst = Math.max(worst, s.arcsFiredLastSecond); if (s.arcsActive>0&&!capturedStrike){await shot('05-active-lightning');capturedStrike=true}if (i === 3) await shot('05-drop-a'); if (i === 9) await shot('06-drop-b') }
  assert(worst <= 3, `at most 3 arcs per rolling second (saw ${worst})`)
  await set('motion-safety', 'lockoff'); await api('event', 'kick'); await api('advance', 1)
  assert((await state()).arcsActive === 0, 'Lock Off shows no arcs'); await shot('07-lockoff')
  await set('motion-safety','full');await set('camera-motion',true);await set('camera-amount',1)
  const orbit=[];for(let i=0;i<4;i++){await api('advance',8);const snap=await api('snapshot');orbit.push(snap.camera);await shot(`08-orbit-${i}`)}
  await set('fog',0);await shot('09-fog-off');await set('fog',.7);await shot('10-fog-on')
  await writeFile(path.join(out,'orbit.json'),JSON.stringify(orbit,null,2))
  assert.deepEqual(errors, [])
  await writeFile(path.join(out, 'report.json'), JSON.stringify({ maxArcs, worst, idle }, null, 2)); console.log(`ION FIELD captures: ${out}; arcs max ${maxArcs}, worst per second ${worst}`)
} finally { await browser?.close(); server.kill() }
