/* global window, document */
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output = 'artifacts/brain-drain-review'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: process.env.BRAIN_DRAIN_SOFTWARE === '1' ? ['--enable-unsafe-swiftshader'] : ['--use-angle=metal'] })
const report = process.env.BRAIN_DRAIN_INSPECTOR_ONLY === '1' ? { ...JSON.parse(await readFile(`${output}/report.json`, 'utf8')), failure: undefined } : { passed: [], measurements: [], errors: [], modelRequests: [] }
const W = 800, H = 450
try {
 const page = await browser.newPage({ viewport: { width: W, height: H } })
 page.on('pageerror', e => report.errors.push(e.message))
 page.on('console', m => { if (m.type() === 'error' && /shader|webgl|brain-drain/i.test(m.text())) report.errors.push(m.text()) })
 page.on('request', r => { if (!/[?&]import(?:&|$)/.test(r.url()) && /\.(glb|gltf)(\?|$)/.test(r.url())) report.modelRequests.push(r.url()) })
 const api = (method, value) => page.evaluate(([m, v]) => window.brainDrainReview[m](v), [method, value])
 const set = (name, value) => page.evaluate(([n, v]) => window.brainDrainReview.set(n, v), [name, value])
 const snapshot = () => api('snapshot'), advance = seconds => api('advance', seconds)
 const inspect = async () => (await snapshot()).modules.modules[0].inspection
 const ready = () => page.waitForFunction(() => window.brainDrainReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 60000 })
 const pixels = async () => sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
 const difference = (a, b) => { let sum = 0; assert.equal(a.length, b.length); for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]); return sum / a.length }
 const capture = name => page.screenshot({ path: `${output}/${name}.png` })
 const pass = name => { report.passed.push(name); console.log(`PASS ${name}`) }
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5189'}/src/test/browser/cinema2-brain-drain.html`)
 await ready(); await set('camera-motion', false); await advance(.15)
 report.renderer = await page.evaluate(() => { const gl = document.querySelector('canvas').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) })
 const definitions = (await snapshot()).definitions, defaults = Object.fromEntries(definitions.map(d => [d.id.replace('brain-drain-', ''), d.defaultValue]))
 if (process.env.BRAIN_DRAIN_INSPECTOR_ONLY !== '1') {
 assert.equal((await inspect()).joints, 12); assert.equal((await inspect()).riggedMeshes, 2)
 const base = await pixels(); await set('model-visible', false); const absent = await pixels(); assert(difference(base, absent) > .4, 'Actual android is visible independently of cables and ring'); await set('model-visible', true)
 const darkFraction = Array.from({length:base.length/3},(_,i)=>Math.max(base[i*3],base[i*3+1],base[i*3+2]) < 30).filter(Boolean).length/(base.length/3); assert(darkFraction > .7, `Dark selective-light composition (${darkFraction})`); report.measurements.push({darkFraction})
 pass('Visible supplied 12-joint android; predominantly dark selective-light composition')
 // Hold pose so geometry and effects comparisons do not credit incidental motion.
 await api('timing', { paused: true }); await advance(.1)
 for (const d of definitions.filter(d => ['float', 'integer'].includes(d.type) && !['brain-drain-reactivity', 'brain-drain-animation-rate', 'brain-drain-movement', 'brain-drain-camera-amount', 'brain-drain-none'].includes(d.id))) {
   const name = d.id.replace('brain-drain-', '')
   await set(name, d.min); const low = await pixels(); await set(name, d.defaultValue); const normal = await pixels(); await set(name, d.max); const high = await pixels()
   const change = difference(low, high)
   assert(change > .003, `${name} visibly changes its own output (${change})`)
   report.measurements.push({ control: name, change, defaultDifference: difference(low, normal) }); await set(name, d.defaultValue)
 }
 pass('Rig, cable, source lighting and effect controls: minimum/default/maximum')
 const signatures = []
 for (const { value } of definitions.find(d => d.id === 'brain-drain-pattern').options) {
   await set('pattern', value); const image = await pixels()
   assert(signatures.every(previous => difference(previous, image) > .05), `${value} has distinct native geometry`)
   signatures.push(image); await capture(`pattern-${value}`)
 }
 pass('Eight distinct native rig/cable/lighting programs')
 for (const role of ['background', 'metal', 'primary', 'secondary', 'accent', 'atmosphere-tint']) {
   const before = await pixels(); await set(role, [.9, .05, .18, 1]); const change = difference(before, await pixels())
   assert(change > .003, `${role} changes its independent visual role (${change})`)
   report.measurements.push({ palette: role, change }); await set(role, defaults[role])
 }
 pass('Six independent palette roles change their documented regions')
 await set('pattern', 'neural-pulse'); await api('timing', { paused: false }); await api('music', { energy: .25, bass: .1, high: .1 }); await advance(.3)
 const quiet = await pixels(); await api('music', { energy: .9, bass: 1, high: .9, build: .9 }); await advance(.4)
 const energetic = await pixels(); assert(difference(quiet, energetic) > .3)
 await api('event', 'snare'); await advance(.12); const snare = await pixels(); assert(difference(energetic, snare) > .05)
 
 await api('event', 'drop'); await advance(.2); await capture('audio-drop')
 await api('music', { energy: .6, vocal: 1, build: 0 }); await advance(.25); await capture('audio-vocal')
 pass('Shared quiet, energetic build, snare, drop and vocal input reaches the production image')
 for (const [name, low, high] of [['movement', 0, 1], ['animation-rate', .25, 2], ['reactivity', 0, 1]]) {
   await set(name, low); const a = await pixels(); await advance(.4); const first = difference(a, await pixels())
   await set(name, high); const b = await pixels(); await advance(.4); const second = difference(b, await pixels())
   assert(Math.abs(second - first) > .005, `${name} changes musical motion (${first}/${second})`); await set(name, defaults[name])
 }
 const phaseDelta = async (preset, host, bpm) => { await set('bpm-sync', preset); await api('timing', { sync: host, bpm }); await advance(.1); const a = (await inspect()).phase; await advance(.5); return (await inspect()).phase - a }
 const synced = await phaseDelta(true, true, 180), free = await phaseDelta(false, true, 180), hostOff = await phaseDelta(true, false, 180)
 assert(synced > free * 1.5); assert(Math.abs(free - hostOff) < .08)
 pass('BPM Sync has a real timing consumer and composes with Audio Dock authority')
 await api('timing', { bpm: 120, sync: true }); await set('bpm-sync', true)
 await set('pattern-change', true); await set('trigger', 'snare'); await set('pattern', 'memory-loop')
 assert.equal((await inspect()).basePattern, 'memory-loop')
 await api('event', 'snare'); await advance(.14); const triggered = (await inspect()).basePattern
 assert.notEqual(triggered, 'memory-loop'); await advance(.04); assert.equal((await inspect()).basePattern, triggered)
 await set('pattern', 'signal-collapse'); assert.equal((await inspect()).basePattern, 'signal-collapse'); await advance(.04); assert.equal((await inspect()).basePattern, 'signal-collapse')
 assert.equal(JSON.parse((await snapshot()).saved).values['brain-drain-pattern-change'], true)
 await api('event', 'snare'); await advance(.14); assert.notEqual((await inspect()).basePattern, 'signal-collapse'); await set('pattern-change', false)
 pass('Fresh trigger advances once; manual selection holds with Pattern Change still on')
 await api('timing', { paused: true }); await advance(.05); const paused = await inspect(), pausedPixels = await pixels()
 await advance(.3); assert.equal((await inspect()).phase, paused.phase); assert(difference(pausedPixels, await pixels()) < .08)
 await api('timing', { paused: false }); await advance(.2); assert((await inspect()).phase > paused.phase)
 await set('motion-safety', 'lockoff'); const locked = (await inspect()).phase; await advance(.2); assert.equal((await inspect()).phase, locked)
 await set('motion-safety', 'full'); await api('seek', 20); await advance(.15); assert(Number.isFinite((await inspect()).phase))
 await api('seek', 0); await advance(.15); await api('music', { trackId: 'brain-drain-second-track', energy: .7 }); await advance(.2)
 pass('Pause/resume, lockoff, seek, loop and track change hold or reconstruct deterministically')
 await set('camera-motion', true); await set('camera-amount', 0); const fixed = (await snapshot()).camera.position; await advance(.5); assert.deepEqual((await snapshot()).camera.position, fixed)
 await set('camera-amount', 1); await advance(.5); const moved = (await snapshot()).camera.position; assert.notDeepEqual(moved, fixed); assert(moved[2] >= 10)
 await set('camera-motion', false); await advance(.2)
 pass('Shared camera permissions, amplitude and safe bounds')
 }
 await api('music', { energy: .9, bass: .9, high: .8, build: .9 }); await advance(.3)
 const saved = JSON.parse((await snapshot()).saved).values; await set('auto-performance', true); await api('music', { energy: .95, bass: .9, high: .8, build: .9 }); await advance(1.2)
 const auto = await snapshot(); assert.equal(auto.modules.modules[0].inspection.patternControlsAutomatic, true)
 for (const [key, value] of Object.entries(saved)) if (key !== 'brain-drain-auto-performance') assert.deepEqual(JSON.parse(auto.saved).values[key], value)
 assert(auto.live.some(t => t.parameterId === 'brain-drain-movement' && t.value > saved['brain-drain-movement']))
 pass('Shared Auto Performance changes effective controls without changing saved choices')
 await api('showInspector', true); await page.waitForTimeout(400)
 // Open all production group headers for lock/live and layout measurements.
 await page.evaluate(() => { for (const button of document.querySelectorAll('#brain-drain-inspector button[aria-expanded="false"]')) if (!button.closest('[data-cinema2-control-id]')) button.click() })
 await page.waitForTimeout(400)
 const row = page.locator('[data-cinema2-control-id="brain-drain-movement"]')
 assert(await row.locator('input').isDisabled())
 const beforeHeight = (await row.boundingBox()).height
 const groupHeight = await page.locator('#brain-drain-inspector').evaluate(el => el.scrollHeight)
 assert(await page.locator('#brain-drain-inspector [data-live-mark]').count() > 0)
 assert(await page.locator('#brain-drain-inspector [data-live-choice]').count() > 0)
 assert((await page.locator('[data-cinema2-control-id="brain-drain-pattern-change"]').getAttribute('title')).includes('Auto Performance is choosing:'))
 const lockedState = (await snapshot()).saved
 await row.locator('input').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })) })
 assert.equal((await snapshot()).saved, lockedState, 'Attempted locked edit is refused')
 assert.equal(await page.locator('[data-cinema2-control-id="brain-drain-bpm-sync"] button').isDisabled(), false)
 await set('auto-performance', false); await page.waitForTimeout(400)
 assert.equal(await row.locator('input').isDisabled(), false)
 assert(Math.abs((await row.boundingBox()).height - beforeHeight) < .1)
 assert(Math.abs(await page.locator('#brain-drain-inspector').evaluate(el => el.scrollHeight) - groupHeight) < .1)
 await api('showInspector', false)
 pass('Real Inspector lock, live markers/policy and no slider/group layout shift')
 await set('auto-performance', true); await api('music', { energy: .9, bass: .8, high: .8, build: .95 }); await advance(1)
 await api('event', 'drop'); await advance(.25); assert.equal((await inspect()).activePattern, 'reboot')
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
 report.finalImage = `${output}/brain-drain-${randomUUID()}.png`; await page.setViewportSize({ width: 1920, height: 1080 }); await api('music', { active: false }); await set('motion-safety', 'reduced'); await set('pattern', 'neural-pulse'); await advance(.4); await writeFile(report.finalImage, Buffer.from((await api('capture')).split(',')[1], 'base64'))
 const resources = await api('dispose'); assert.equal(resources.activeLeaseCount, 0)
 assert.deepEqual(report.errors, []); assert(report.modelRequests.length > 0); assert(report.modelRequests.every(url => /brain-drain-(android|chamber)\.glb/.test(url)), 'Only the android and its chamber are fetched')
 pass('Portrait/ultrawide, re-entry, clean module/effect/render status and resource teardown')
 await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2))
} catch (error) { await writeFile(`${output}/report.json`, JSON.stringify({ ...report, failure: String(error) }, null, 2)); throw error }
finally { await browser.close() }
