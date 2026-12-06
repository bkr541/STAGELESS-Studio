#!/usr/bin/env node
/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'
const output = resolve('artifacts/cinema2-particle-dust')
await mkdir(output, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
const checks = [], errors = []
let browser
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|CONTEXT_LOST_WEBGL/.test(m.text())) errors.push(m.text()) })
  const api = async (method, ...args) => {
    const status = await page.evaluate(([method, args]) => window['__particle-dust'][method](...args), [method, args])
    assert.equal(status.modules.failedModuleCount, 0, JSON.stringify(status.modules))
    assert.equal(status.effects.failedEffectCount, 0, JSON.stringify(status.effects))
    return status
  }
  const open = async (quality = 'high', inspector = false) => {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=particle-dust&auto=off&quality=${quality}&reviewFps=4${inspector ? '&inspector' : ''}`)
    await page.waitForFunction(() => window['__particle-dust'], null, { timeout: 30000 })
    return api('prepare')
  }
  const pixels = async name => {
    const png = await page.screenshot()
    if (name) await writeFile(join(output, `${name}.png`), png)
    return sharp(png).removeAlpha().raw().toBuffer()
  }
  const delta = (a,b) => { assert.equal(a.length,b.length); let sum=0; for(let i=0;i<a.length;i++) sum+=Math.abs(a[i]-b[i]); return sum/a.length }
  const changed = (name,a,b,min=.015) => { const difference=delta(a,b); assert(difference>min, `${name}: ${difference}`); checks.push({name,difference}) }
  const inspectorOnly = process.argv.includes('--inspector')
  const initial = await open(inspectorOnly ? 'low' : 'high', inspectorOnly)
  const defaults = JSON.parse(initial.authored).values
  if(inspectorOnly) {
    const inspector = page.locator('#particle-dust-inspector')
    const row = name => inspector.locator(`[data-cinema2-control-id="particle-dust-${name}"]`)
    await expect(row('pattern').locator('select, [role="combobox"]')).toBeEnabled()
    await expect(row('trigger')).toHaveCount(0)
    await api('setParameters',{'pattern-change':true})
    await expect(row('trigger')).toBeVisible()
    const before = await row('haze').boundingBox()
    await api('setParameters',{'auto-performance':true})
    await api('setMusic',{active:true,bpm:120,energy:.95,bass:.85,high:.7,build:.8})
    await api('advanceBy',2)
    await expect(row('pattern').locator('select, [role="combobox"]')).toBeDisabled()
    await expect(row('bpm-sync').getByRole('switch')).toBeEnabled()
    await expect(row('auto-performance').getByRole('switch')).toBeEnabled()
    await expect(inspector.locator('[data-live-choice="true"]').first()).toBeVisible()
    await expect(row('haze').locator('[data-live-value]').first()).toBeVisible()
    const after = await row('haze').boundingBox()
    assert.equal(after.height,before.height,'Driven slider has no layout shift')
    await api('setParameters',{'auto-performance':false})
    await expect(row('pattern').locator('select, [role="combobox"]')).toBeEnabled()
    await expect(row('haze').locator('[data-live-value]')).toHaveCount(0)
    await inspector.screenshot({path:join(output,'inspector.png')})
    checks.push({name:'shared inspector: canonical triggers, automatic lock, live display and no slider layout shift'})
  } else {
  if (!process.argv.includes('--finish')) {
  await api('setParameters', { 'camera-motion': false })
  const baseline = await pixels('01-assembled')
  assert(baseline.some(x=>x>120),'Visible hero lettering')
  await api('setParameters', { text:'HELLO', 'line-2-text':'WORLD' })
  changed('two-line editable glyphs',baseline,await pixels('02-two-lines'))
  await api('setParameters', { text:'PARTICLE', 'line-2-text':'DUST' })
  await api('setMusic', {active:true, energy:.45, bass:.3, high:.2})
  await api('advanceBy',5.5)
  const cloud = await pixels('03-dissolved')
  changed('actual dissolve and flow',baseline,cloud,.1)
  const patterns=[]
  for(const pattern of ['dispersal','updraft','dust-globe','split-stream','curl-current','gravity-well']) {
    await api('setParameters',{pattern})
    await api('advanceBy',.9)
    // Restart the shared timeline and advance to the same flow checkpoint.
    await api('seek',0); await api('seek',5.5)
    const picture=await pixels(`pattern-${pattern}`)
    for(const [previous,image] of patterns) changed(`${previous} vs ${pattern}`,image,picture)
    patterns.push([pattern,picture])
  }
  await api('seek',0); await api('seek',11.9)
  const reformed = await pixels('04-reformed')
  changed('particles reform into solid text',cloud,reformed,.1)
  await api('setParameters', { motion:0, haze:0, bloom:0 })
  const solid = await pixels('04-effects-off')
  assert(solid.some(x=>x>100),'Solid letters remain visible with effects off')
  for (const [name, value] of Object.entries({chrome:[1,.15,.05,1], 'outline-color':[1,.3,.06,1], 'atmosphere-color':[.8,.1,.4,1],
    background:[.08,.01,.06,1], 'lightning-color':[1,.1,.03,1], haze:1, bloom:1.5, finish:1, roughness:1, density:.1, size:.06, turbulence:1, spread:0, storm:0})) {
    await api('setParameters',{motion:.8,haze:.45,bloom:.4, [name]:value})
    await api('seek',0); await api('seek',5.5)
    await pixels(`control-${name}`)
    await api('setParameters',{[name]:defaults[`particle-dust-${name}`]})
  }
  await api('setParameters', { 'auto-performance':false, 'pattern-change':true, trigger:'kick', pattern:'dispersal', motion:.8 })
  const patternId=s=>s.modules.modules[0].inspection.activePattern
  const kick={event:'kick',eventId:41,frameId:41001}
  const triggered=await api('setMusic',kick)
  assert.notEqual(patternId(triggered),'solid')
  assert.equal(patternId(await api('setMusic',kick)),patternId(triggered))
  const manual=await api('setParameters',{pattern:'curl-current'})
  assert.equal(patternId(manual),'center-wave')
  assert.equal(JSON.parse(manual.authored).values['particle-dust-pattern-change'],true)
  assert.equal(patternId(await api('setMusic',kick)),'center-wave')
  checks.push({name:'fresh triggers, duplicate suppression, manual pattern preserves Pattern Change'})
  await api('setMusic',{event:null})
  await api('setParameters',{'pattern-change':false,pattern:'dispersal','camera-motion':true})
  const quadrants=new Set()
  for(let i=0;i<9;i++) { const s=await api('advanceBy',8); const p=s.camera.position; quadrants.add(`${p[0]>=0}:${p[2]>=0}`); await pixels(`orbit-${i}`) }
  assert.equal(quadrants.size,4,'Shared camera completes all orbit quadrants')
  await api('setMusic',{paused:true})
  const paused=await pixels()
  await api('advanceBy',1)
  assert(delta(paused,await pixels())<.01,'Pause holds geometry and camera')
  }
  await api('setMusic',{active:true,paused:false,bpm:72})
  await api('setParameters',{'camera-motion':false,'cycle-seconds':8,'bpm-sync':true})
  await api('seek',0); await api('advanceBy',3)
  const synced=await pixels()
  await api('setParameters',{'bpm-sync':false}); await api('seek',0); await api('advanceBy',3)
  changed('BPM Sync changes dust cycle',synced,await pixels())
  // Final control proof, with identical deterministic timeline checkpoints.
  await api('setParameters',{'auto-performance':false,'pattern-change':false,pattern:'curl-current','bpm-sync':false,'cycle-seconds':12})
  const checkpoint = async (values, time=5.5) => {
    await api('setParameters',values); await api('seek',0); await api('seek',time); return pixels()
  }
  for(const [field,min,max,time] of [
    ['motion',0,1,5.5], ['spread',0,1,5.5], ['turbulence',0,1,5.5], ['density',.1,1,5.5], ['size',.008,.06,5.5],
    ['roughness',.04,1,0], ['haze',0,1,0], ['bloom',0,1.5,0], ['finish',0,1,0],
    ['tracking',-.15,.5,0], ['line-spacing',.85,1.2,0], ['glyph-scale',.35,1.5,0],
    ['chrome',[1,.1,.05,1],[.05,.3,1,1],0], ['outline-color',[1,.1,.05,1],[.05,.3,1,1],5.5],
    ['background',[0,0,0,1],[.08,.01,.1,1],0], ['atmosphere-color',[1,.1,.05,1],[.05,.3,1,1],0],
  ]) {
    if(field==='glyph-scale') await api('setParameters',{text:'HI','line-2-text':'OK'})
    const low=await checkpoint({[field]:min},time)
    const high=await checkpoint({[field]:max},time)
    changed(`${field} minimum to maximum`,low,high,.003)
    await api('setParameters',{[field]:defaults[`particle-dust-${field}`]})
    if(field==='glyph-scale') await api('setParameters',{text:'PARTICLE','line-2-text':'DUST'})
  }
  await api('seek',0); await api('seek',5.5); await pixels('07-final-flow')
  await api('setParameters',{'auto-performance':true,'bpm-sync':true})
  const saved=(await api('status')).authored
  await api('setMusic',{bpm:120,energy:.95,bass:.9,high:.7,build:.8,event:'drop',eventId:82,frameId:82001})
  await api('advanceBy',1)
  assert.equal((await api('status')).authored,saved,'Automatic show preserves saved values')
  await pixels('05-auto-drop')
  checks.push({name:'Auto Performance with shared music preserves authored controls'})
  for(const [width,height] of [[900,900],[540,960]]) { await page.setViewportSize({width,height}); await api('resize',width,height); await pixels(`aspect-${width}x${height}`) }
  await page.setViewportSize({width:640,height:400}); await api('resize',640,400)
  await open(); await pixels('06-reentry')
  for(const quality of ['low','medium']) { await open(quality); await pixels(`quality-${quality}`) }
  }
  assert.deepEqual(errors,[])
  await writeFile(join(output, inspectorOnly ? 'inspector-results.json' : 'results.json'),JSON.stringify({checks,errors},null,2))
  console.log(JSON.stringify({passed:true,checks:checks.length,output},null,2))
} finally { await browser?.close(); await server.close() }
