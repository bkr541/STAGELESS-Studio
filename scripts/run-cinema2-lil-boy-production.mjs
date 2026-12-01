/* global window, document */
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output = 'artifacts/lil-boy-production'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: process.env.LIL_BOY_SOFTWARE === '1' ? ['--enable-unsafe-swiftshader'] : ['--use-angle=metal'] })
const report = (process.env.LIL_BOY_INSPECTOR_ONLY === '1'||process.env.LIL_BOY_VERIFY_FROM==='transport') ? { ...JSON.parse(await readFile(`${output}/report.json`, 'utf8')), failure: undefined } : { passed: [], measurements: [], errors: [], modelRequests: [] }
const W = 800, H = 450
try {
 const page = await browser.newPage({ viewport: { width: W, height: H } })
 page.on('pageerror', e => report.errors.push(e.message))
 page.on('console', m => { if (m.type() === 'error' && /shader|webgl|lil-boy/i.test(m.text())) report.errors.push(m.text()) })
 page.on('request', r => { if (!/[?&]import(?:&|$)/.test(r.url()) && /\.(glb|gltf)(\?|$)/.test(r.url())) report.modelRequests.push(r.url()) })
 const api = (method, value) => page.evaluate(([m, v]) => window.lilBoyReview[m](v), [method, value])
 const set = (name, value) => page.evaluate(([n, v]) => window.lilBoyReview.set(n, v), [name, value])
 const snapshot = () => api('snapshot'), advance = seconds => api('advance', seconds)
 const inspect = async () => (await snapshot()).modules.modules[0].inspection
 const ready = () => page.waitForFunction(() => window.lilBoyReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 60000 })
 const pixels = async () => sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
 const difference = (a, b) => { let sum = 0; assert.equal(a.length, b.length); for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]); return sum / a.length }
 const capture = name => page.screenshot({ path: `${output}/${name}.png` })
 const pass = name => { report.passed.push(name); console.log(`PASS ${name}`) }
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5189'}/src/test/browser/cinema2-lil-boy.html`)
 await ready(); await set('camera-motion', false); await advance(.15)
 report.renderer = await page.evaluate(() => { const gl = document.querySelector('canvas').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) })
 const definitions = (await snapshot()).definitions, defaults = Object.fromEntries(definitions.map(d => [d.id.replace('lil-boy-', ''), d.defaultValue]))
 if (process.env.LIL_BOY_INSPECTOR_ONLY !== '1') {
 if(process.env.LIL_BOY_VERIFY_FROM!=='transport'){
 assert.equal((await inspect()).sentinels.length,2);assert.equal((await inspect()).lasers.length,5)
 const base = await pixels(); await set('intensity', 0); const absent = await pixels(); assert(difference(base, absent) > 1, 'LED hero is visible independently of the background'); await set('intensity', defaults.intensity)
 pass('Visible main mech, two sentinels and five pooled world-space laser lanes')
 await set('motion-safety','full');await api('music',{energy:.65,bass:.7,high:.5});await advance(.6);await api('event','kick');await advance(.15);await api('event','snare');await advance(.15)
 // Hold simulated time between advance calls with audible input still authorized.
 // Pausing deliberately suppresses every ray, so it cannot test beam power/width.
 for (const d of definitions.filter(d => ['float', 'integer'].includes(d.type) && !['lil-boy-reactivity', 'lil-boy-animation-rate', 'lil-boy-sentinel-motion', 'lil-boy-camera-amount'].includes(d.id))) {
   const name = d.id.replace('lil-boy-', '')
   await set(name, d.min); const low = await pixels(); await set(name, d.defaultValue); const normal = await pixels(); await set(name, d.max); const high = await pixels()
   const change = difference(low, high)
   assert(change > .003, `${name} visibly changes its own output (${change})`)
   report.measurements.push({ control: name, change, defaultDifference: difference(low, normal) }); await set(name, d.defaultValue)
 }
 pass('Manual character, weapon, sentinel, laser, lighting and effect controls: minimum/default/maximum')
 const signatures = []
 for (const { value } of definitions.find(d => d.id === 'lil-boy-pattern').options) {
   await set('pattern', value); const image = await pixels()
   assert(signatures.every(previous => difference(previous, image) > .05), `${value} has distinct native geometry`)
   signatures.push(image); await capture(`pattern-${value}`)
 }
 pass('Eight distinct combat, formation and laser programs')
 for (const role of ['background','body','trim','glow','flame']) {
   const before = await pixels(); await set(role, [.9, .05, .18, 1]); const change = difference(before, await pixels())
   assert(change > .003, `${role} changes its independent visual role (${change})`)
   report.measurements.push({ palette: role, change }); await set(role, defaults[role])
 }
 pass('Five independent palette roles change their documented regions')
 await set('pattern', 'patrol'); await api('timing', { paused: false }); await api('music', { energy: .25, bass: .1, high: .1 }); await advance(.3)
 const quiet = await pixels(); await api('music', { energy: .9, bass: 1, high: .9, build: .9 }); await advance(.4)
 const energetic = await pixels(); assert(difference(quiet, energetic) > .3)
 await api('event', 'snare'); await advance(.2); const snare = await pixels(); assert(difference(energetic, snare) > .05)
 assert((await inspect()).response.snare>0);assert((await inspect()).lasers.slice(2).some(l=>l.firing),'Main gun lasers respond to the snare envelope')
 await api('event', 'drop'); await advance(.2); await capture('audio-drop')
 await api('music', { energy: .6, vocal: 1, build: 0 }); await advance(.25); await capture('audio-vocal')
 pass('Shared quiet, energetic build, snare, drop and vocal input reaches the production image')
 for (const [name, low, high] of [['sentinel-motion', 0, 1], ['animation-rate', .25, 2], ['reactivity', 0, 1]]) {
   await set(name, low); const a = await pixels(); await advance(.4); const first = difference(a, await pixels())
   await set(name, high); const b = await pixels(); await advance(.4); const second = difference(b, await pixels())
   assert(Math.abs(second - first) > .005, `${name} changes musical motion (${first}/${second})`); await set(name, defaults[name])
 }
 for(const name of ['sentinel-lasers','main-lasers','sentinels-visible']){await set(name,false);const state=await inspect();assert(state.lasers.slice(name==='main-lasers'?2:0,name==='main-lasers'?5:2).every(l=>!l.visible));await set(name,true)}
 await set('laser-power',0);assert((await inspect()).lasers.every(l=>!l.visible));await set('laser-power',defaults['laser-power'])
 pass('All main/sentinel laser authorizations and zero laser power remain hard OFF')
 }
 await api('music',{active:true,energy:.6,bass:.4,build:0,vocal:0});await set('motion-safety','full')
 const phaseDelta = async (preset, host, bpm) => { await set('bpm-sync', preset); await api('timing', { sync: host, bpm }); await api('restart');await ready();await advance(.2); const a = (await inspect()).phase; await advance(.5); return (await inspect()).phase - a }
 const synced = await phaseDelta(true, true, 180), free = await phaseDelta(false, true, 180), hostOff = await phaseDelta(true, false, 180)
 report.measurements.push({synced,free,hostOff});assert(synced > free * 1.5,JSON.stringify({synced,free,hostOff})); assert(Math.abs(free - hostOff) < .08)
 pass('BPM Sync has a real timing consumer and composes with Audio Dock authority')
 await api('timing', { bpm: 120, sync: true }); await set('bpm-sync', true)
 await set('pattern-change', true); await set('trigger', 'snare'); await set('pattern', 'crossfire')
 assert.equal((await inspect()).basePattern, 'crossfire')
 await api('event', 'snare'); await advance(.14); const triggered = (await inspect()).basePattern
 assert.notEqual(triggered, 'crossfire'); await advance(.04); assert.equal((await inspect()).basePattern, triggered)
 await set('pattern', 'overload'); assert.equal((await inspect()).basePattern, 'overload'); await advance(.04); assert.equal((await inspect()).basePattern, 'overload')
 assert.equal(JSON.parse((await snapshot()).saved).values['lil-boy-pattern-change'], true)
 await api('event', 'snare'); await advance(.14); assert.notEqual((await inspect()).basePattern, 'overload'); await set('pattern-change', false)
 pass('Fresh trigger advances once; manual selection holds with Pattern Change still on')
 await api('timing', { paused: true }); await advance(.05); const paused = await inspect(), pausedPixels = await pixels()
 await advance(.3); assert.equal((await inspect()).phase, paused.phase); assert(difference(pausedPixels, await pixels()) < .08)
 await api('timing', { paused: false }); await advance(.2); assert((await inspect()).phase > paused.phase)
 await set('motion-safety', 'lockoff'); const locked = (await inspect()).phase; await advance(.2); assert.equal((await inspect()).phase, locked)
 await set('motion-safety', 'full'); await api('seek', 20); await advance(.15); assert(Number.isFinite((await inspect()).phase))
 await api('seek', 0); await advance(.15); await api('music', { trackId: 'lil-boy-second-track', energy: .7 }); await advance(.2)
 pass('Pause/resume, lockoff, seek, loop and track change hold or reconstruct deterministically')
 await set('camera-motion', true); await set('camera-amount', 0); const fixed = (await snapshot()).camera.position; await advance(.5); assert.deepEqual((await snapshot()).camera.position, fixed)
 await set('camera-amount', 1); await advance(.5); const moved = (await snapshot()).camera.position; assert.notDeepEqual(moved, fixed); assert(moved[2] >= 7.65)
 await set('camera-motion', false); await advance(.2)
 pass('Shared camera permissions, amplitude and safe bounds')
 }
 await api('music', { energy: .9, bass: .9, high: .8, build: .9 }); await advance(.3)
 const saved = JSON.parse((await snapshot()).saved).values; await set('auto-performance', true); await api('music', { energy: .95, bass: .9, high: .8, build: .9 }); await advance(1.2)
 const auto = await snapshot(); assert.equal(auto.modules.modules[0].inspection.patternControlsAutomatic, true)
 for (const [key, value] of Object.entries(saved)) if (key !== 'lil-boy-auto-performance') assert.deepEqual(JSON.parse(auto.saved).values[key], value)
 assert(auto.live.some(t => t.parameterId === 'lil-boy-sentinel-motion' && t.value > saved['lil-boy-sentinel-motion']))
 pass('Shared Auto Performance changes effective controls without changing saved choices')
 await api('showInspector', true); await page.waitForTimeout(400)
 // Open all production group headers for lock/live and layout measurements.
 await page.evaluate(() => { for (const button of document.querySelectorAll('#lil-boy-inspector button[aria-expanded="false"]')) if (!button.closest('[data-cinema2-control-id]')) button.click() })
 await page.waitForTimeout(400)
 const row = page.locator('[data-cinema2-control-id="lil-boy-sentinel-motion"]')
 assert(await row.locator('input').isDisabled())
 const beforeHeight = (await row.boundingBox()).height
 const groupHeight = await page.locator('#lil-boy-inspector').evaluate(el => el.scrollHeight)
 assert(await page.locator('#lil-boy-inspector [data-live-mark]').count() > 0)
 assert(await page.locator('#lil-boy-inspector [data-live-choice]').count() > 0)
 assert((await page.locator('[data-cinema2-control-id="lil-boy-pattern-change"]').getAttribute('title')).includes('Auto Performance is choosing:'))
 const lockedState = (await snapshot()).saved
 await row.locator('input').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })) })
 assert.equal((await snapshot()).saved, lockedState, 'Attempted locked edit is refused')
 assert.equal(await page.locator('[data-cinema2-control-id="lil-boy-bpm-sync"] button').isDisabled(), false)
 await set('auto-performance', false); await page.waitForTimeout(400)
 assert.equal(await row.locator('input').isDisabled(), false)
 assert(Math.abs((await row.boundingBox()).height - beforeHeight) < .1)
 assert(Math.abs(await page.locator('#lil-boy-inspector').evaluate(el => el.scrollHeight) - groupHeight) < .1)
 await api('showInspector', false)
 pass('Real Inspector lock, live markers/policy and no slider/group layout shift')
 await set('auto-performance', true); await api('music', { energy: .9, bass: .8, high: .8, build: .95 }); await advance(1)
 await api('event', 'drop'); await advance(.25); assert.equal((await inspect()).activePattern, 'redline')
 await api('music', { energy: .5, bass: .4, high: .4, build: 0, event: null, sectionType: 'verse' }); await advance(5)
 assert.equal((await inspect()).activePattern, (await inspect()).basePattern, 'Temporary drop program returns to underlying scheduled pattern')
 await api('music', { energy: 0, bass: 0, high: 0, build: 0, vocal: 0, event: null, sectionType: 'breakdown' }); await advance(2)
 const silent = await snapshot(); assert(silent.mood.silence > .7); assert.equal(silent.modules.modules[0].inspection.effectivePatternChange, false)
 await capture('silent-stop')
 await api('event', 'drop'); await advance(.25); assert((await snapshot()).mood.silence < .5, 'Drop releases the shared silent stop')
 await set('auto-performance', false)
 pass('Temporary Auto build/drop program restores base; silence holds progression and drop releases it')
 for (const [width, height] of [[450, 800], [1200, 450], [800, 450]]) { await page.setViewportSize({ width, height }); await advance(.1); await capture(`aspect-${width}x${height}`) }
 await api('restart'); await ready(); await advance(.2)
 const status = await snapshot(); assert.equal(status.modules.failedModuleCount, 0); assert.equal(status.effects.failedEffectCount, 0); assert.equal(status.render.failedPassCount, 0)
 report.finalImage = `${output}/lil-boy-${randomUUID()}.png`; await page.setViewportSize({ width: 1920, height: 1080 }); await api('music', { active: false }); await set('motion-safety', 'reduced'); await set('pattern', 'patrol'); await advance(.4); await writeFile(report.finalImage, Buffer.from((await api('capture')).split(',')[1], 'base64'))
 await api('music',{active:true,energy:.7,bass:.65,high:.55,build:0});await set('pattern','crossfire');await api('timing',{paused:false});await advance(.2)
 await page.evaluate(()=>{const chunks=[],recorder=new window.MediaRecorder(document.querySelector('canvas').captureStream(30),{mimeType:'video/webm;codecs=vp9'});const result=new Promise(resolve=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const reader=new window.FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new window.Blob(chunks,{type:'video/webm'}))}});window.lilBoyRecording={recorder,result};recorder.start()})
 await api('realtime',true)
 for(let i=0;i<8;i++){await api('event',i%2?'snare':'kick');await page.waitForTimeout(500)}
 await api('event','drop');await page.waitForTimeout(1300);await api('realtime',false)
 const video=await page.evaluate(async()=>{window.lilBoyRecording.recorder.stop();return await window.lilBoyRecording.result})
 report.video=`${output}/lil-boy-production-${randomUUID()}.webm`;await writeFile(report.video,Buffer.from(video.split(',')[1],'base64'))
 const resources = await api('dispose'); assert.equal(resources.activeLeaseCount, 0)
 assert.deepEqual(report.errors, []); assert.deepEqual(report.modelRequests, [])
 pass('Portrait/ultrawide, re-entry, clean module/effect/render status and resource teardown')
 await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2))
} catch (error) { await writeFile(`${output}/report.json`, JSON.stringify({ ...report, failure: String(error) }, null, 2)); throw error }
finally { await browser.close() }
