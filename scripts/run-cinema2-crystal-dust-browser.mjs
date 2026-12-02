/* global window */
// Focused CRYSTAL DUST runtime review. Evidence is ignored under artifacts/crystal-dust/.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
const port = 49900 + process.pid % 1000, out = path.resolve('artifacts/crystal-dust')
const url = `http://127.0.0.1:${port}/src/test/browser/cinema2-crystal-dust.html`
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
  await page.waitForFunction(() => window.crystalDustReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 90000 })
  const api = (method, value) => page.evaluate(([m, v]) => window.crystalDustReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.crystalDustReview.set(n, v), [name, value])
  const state = async () => (await api('snapshot')).modules.modules[0].inspection
  const shot = async name => { const b = Buffer.from((await api('capture')).split(',')[1], 'base64'); await writeFile(path.join(out, `${name}.png`), b) }
  await set('camera-motion',false);await api('advance',1);await shot('01-drift-embers')
  const idle=await state();assert(idle.heroAttached);assert.equal(idle.crystals,2800);assert.equal(idle.embers,240);assert(idle.depthTest)
  await set('ember-count',0);await shot('02-crystals-only');assert.equal((await state()).embers,0)
  await set('ember-count',240);await api('music',{energy:.7,bass:.6});await api('advance',1)
  await api('music',{energy:.8,build:1});await api('advance',2);await shot('03-circulation');const build=await state();assert(build.current>0)
  await api('music',{energy:1,build:0});await api('event','drop');let maxBurst=0
  for(let i=0;i<12;i++){await api('advance',.08);maxBurst=Math.max(maxBurst,(await state()).burst);if(i===3)await shot('04-radiance')}
  assert(maxBurst>0,'Drop drives particle dispersal')
  for(const pattern of ['crosswind','ember-veil','stillness']){await set('pattern',pattern);await api('advance',.6);await shot(`pattern-${pattern}`)}
  await api('timing',{paused:true});await api('advance',.1);const paused=await state();await api('advance',.5);assert.equal((await state()).phase,paused.phase)
  await api('timing',{paused:false});await set('motion-safety','lockoff');await api('advance',.1);const lock=await state();await api('advance',.5);assert.equal((await state()).phase,lock.phase)
  await set('motion-safety','full');await set('movement',0);await api('advance',.1);const zero=await state();await api('advance',.4);assert.equal((await state()).phase,zero.phase);await set('movement',.65)
  await set('crystal-count',6000);await set('ember-count',640);await set('particle-size',2);await api('advance',.2);await shot('extreme-budget')
  await set('crystal-count',2800);await set('ember-count',240);await set('particle-size',1)
  await set('pattern','drift');await set('camera-motion',true);await set('camera-amount',1)
  const cameras=[];for(let i=0;i<3;i++){await api('advance',8);cameras.push((await api('snapshot')).camera);await shot(`orbit-${i}`)}
  const span=a=>Math.max(...a)-Math.min(...a);assert(span(cameras.map(c=>c.position[1]))<1e-5);assert(span(cameras.map(c=>Math.hypot(c.position[0],c.position[2])))<1e-4)
  await page.setViewportSize({width:540,height:960});await api('advance',.2);await shot('portrait')
  await api('restart');await api('advance',.5);await page.waitForFunction(()=>window.crystalDustReview.snapshot().modules.modules[0]?.inspection?.renderReady)
  assert((await state()).heroAttached)
  const final=await api('snapshot');assert.equal(final.modules.failedModuleCount,0);assert.deepEqual(errors,[])
  const resources=await api('dispose');assert.equal(resources.activeLeaseCount,0)
  await writeFile(path.join(out,'report.json'),JSON.stringify({idle,build,maxBurst,cameras,resources,errors},null,2));console.log('CRYSTAL DUST GPU: model, depth, crystals/embers, build/drop, patterns, zero/pause/lockoff, stable orbit, portrait, re-entry and disposal passed')

} finally { await browser?.close(); server.kill() }
