import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output = 'artifacts/loudmouth'
mkdirSync(output, { recursive: true })
const report = { passed: [], measurements: [], errors: [], renderer: null }
const server = await createServer({ server: { host: '127.0.0.1', port: 5193, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => report.errors.push(e.message))
  const api = (method, value) => page.evaluate(([m, v]) => globalThis.loudmouthReview[m](v), [method, value])
  const set = async (name, value) => { const result = await page.evaluate(([n, v]) => globalThis.loudmouthReview.set(n, v), [name, value]); assert.ok(result.ok, `set ${name}: ${JSON.stringify(result)}`) }
  const snapshot = () => api('snapshot'), advance = seconds => api('advance', seconds)
  const ready = () => page.waitForFunction(() => globalThis.loudmouthReview?.snapshot().modules.modules[0]?.inspection.renderReady, {}, { timeout: 90000 })
  const pixels = async () => sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
  const diff = (a, b) => { assert.equal(a.length, b.length); let sum = 0; for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]); return sum / a.length }
  const capture = name => page.screenshot({ path: `${output}/${name}.png` })
  await page.goto('http://127.0.0.1:5193/src/test/browser/cinema2-loudmouth.html')
  await ready()
  if (process.env.LOUDMOUTH_STAGE === 'integration') {
    await verifyIntegration({page,api,set,advance,snapshot,ready,capture,report,pixels,diff})
    assert.equal((await api('dispose')).activeLeaseCount,0)
    assert.deepEqual(report.errors,[])
    console.log('LOUDMOUTH Inspector, atmosphere, PCM input and quality-tier checks passed')
  } else if (process.env.LOUDMOUTH_STAGE === 'rim') {
    await verifyRim({page,api,set,advance,snapshot,capture,report,pixels,diff})
    assert.equal((await api('dispose')).activeLeaseCount,0)
    assert.deepEqual(report.errors,[])
    console.log('LOUDMOUTH LED rim acceptance passed')
  } else {
  const initial = await snapshot(), defaults = initial.parameters.persistentValues
  report.renderer = await page.evaluate(() => { const c = globalThis.document.getElementById('scene'), gl = c.getContext('webgl2'), debug = gl.getExtension('WEBGL_debug_renderer_info'); return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) })
  const restore = name => set(name, defaults[`loudmouth-${name}`])
  await set('camera-motion', 0)
  await capture('baseline-640')
  assert.equal(initial.effects.activeEffectCount, 2, 'both authored postprocessing effects execute')
  assert.ok((await sharp(await page.screenshot()).stats()).channels.some(c => c.stdev > 20), 'structured visible room')
  report.passed.push('native production canvas, authored room and shared effects render without errors')

  // Every scalar control: compare its minimum, authored middle, and maximum
  // on the actual output, with appropriate musical/content conditions.
  await api('music', { active: true, energy: .65, bass: .8, high: .55, vocal: .2, event: null })
  await advance(.7)
  const controls = [
    ['intensity', 0, 2], ['reactivity', 0, 1], ['motion', 0, 1], ['size', .7, 1.35], ['separation', 0, 1],
    ['rotation', 0, 1.5], ['compression', 0, 1], ['piston', 0, 1], ['speaker', 0, 1], ['aperture', 0, 1], ['relay', 0, 1],
    ['camera-orbit', -5, 5], ['camera-distance', 8.7, 12.5], ['brightness', 0, 2], ['key', 0, 2], ['spill', 0, 1.5],
    ['radial-lighting', 0, 1.5], ['reactor-lighting', 0, 1.5], ['blackout-depth', 0, 1], ['roughness', .12, .9],
    ['reflection', 0, 1.5], ['detail', 0, 1], ['bloom', 0, 1.2], ['finish', 0, 1],
  ]
  await set('pattern', 'cone-cascade'); await advance(1.5)
  const selectedControls = process.env.LOUDMOUTH_CONTROLS ? controls.filter(([name]) => process.env.LOUDMOUTH_CONTROLS.split(',').includes(name)) : controls
  for (const [name, low, high] of selectedControls) {
    await set(name, low); const lo = await pixels()
    await restore(name); const middle = await pixels()
    await set(name, high); const hi = await pixels(), delta = diff(lo, hi)
    report.measurements.push({ control: name, difference: delta, middleDifference: diff(lo, middle) })
    assert.ok(delta > .003, `${name} visibly changes output (${delta})`)
    await restore(name)
    console.log(`Control ${name}: ${delta.toFixed(4)}`)
    if (name === 'rotation' || name === 'motion') await advance(.3)
  }
  report.passed.push(`${selectedControls.length} scalar controls change rendered output at min/default/max`)
  console.log('LOUDMOUTH: manual control render checks passed')

  for (const name of ['background', 'metal', 'titanium', 'carbon', 'core', 'conduit', 'rim', 'accent']) {
    if (name === 'accent') { await api('event', 'snare'); await advance(.12) }
    const before = await pixels(); await set(name, [.05, .75, .18, 1]); const delta = diff(before, await pixels())
    report.measurements.push({ palette: name, difference: delta }); assert.ok(delta > .001, `${name} palette is visible`); await restore(name)
  }
  report.passed.push('eight independent palette controls have visible consumers')

  const programs = []
  for (const pattern of ['call-response', 'cone-cascade', 'screen-fold', 'liquid-circuit', 'crowd-chant', 'stutter-step', 'open-wide', 'negative-space']) {
    await set('pattern', pattern); await advance(.3)
    assert.equal((await snapshot()).modules.modules[0].inspection.activePattern, pattern)
    const frame = await pixels(); assert.ok(programs.every(p => diff(p.frame, frame) > .015), `${pattern} distinct rendered program`); programs.push({ pattern, frame })
  }
  report.passed.push('eight independent rendered wall programs')

  // Paused frames freeze the same performance phase and resumed playback moves.
  await set('pattern', 'liquid-circuit'); await advance(.3); const moving = await pixels(); await advance(.4)
  assert.ok(diff(moving, await pixels()) > .01, 'visible frame-to-frame motion')
  await api('timing', { paused: true }); await advance(.1); const held = (await snapshot()).modules.modules[0].inspection.phase
  await advance(.4); assert.equal((await snapshot()).modules.modules[0].inspection.phase, held)
  await api('timing', { paused: false }); await advance(.2)
  report.passed.push('motion, pause and resume')

  await set('pattern-change', false); await set('pattern', 'call-response')
  const quiet = { active: true, energy: 0, bass: 0, high: 0, vocal: 0, build: 0, event: null }
  await api('music', quiet); await advance(.5); const calm = await pixels()
  await api('music', { ...quiet, energy: .9, bass: 1, high: .9, vocal: .8 }); await advance(.3)
  assert.ok(diff(calm, await pixels()) > .05, 'music changes room')
  for (const event of ['kick', 'snare', 'drop', 'phrase']) { await api('event', event); await advance(.12); const s = await snapshot(); assert.ok(s.audio, `${event} shared input available`) }
  report.passed.push('shared continuous Audio Intelligence and kick/snare/drop/phrase input')

  // Tempo and host permission affect the actual shared performance phase.
  const phaseAfter = async (bpm, sync, hostSync = true) => {
    await set('bpm-sync', sync); await api('restart'); await ready(); await api('timing', { bpm, hostSync, paused: false }); await api('music', { ...quiet, energy: .4 }); await advance(1)
    return (await snapshot()).modules.modules[0].inspection.phase
  }
  const fast = await phaseAfter(160, true), slow = await phaseAfter(60, true), offSlow = await phaseAfter(60, false), offFast = await phaseAfter(160, false), hostOff = await phaseAfter(60, true, false)
  assert.ok(fast > slow * 1.2, `BPM Sync (${fast} vs ${slow})`); assert.ok(Math.abs(offSlow - offFast) < .15); assert.ok(Math.abs(hostOff - offSlow) < .15)
  report.measurements.push({ bpm: { fast, slow, offSlow, offFast, hostOff } }); report.passed.push('BPM Sync and host gate')

  await api('timing', { bpm: 120, hostSync: true }); await set('pattern-change', true); await set('trigger', 'kick'); await set('pattern', 'call-response'); await api('event', 'kick'); await advance(.2)
  const changed = (await snapshot()).modules.modules[0].inspection.basePattern
  assert.notEqual(changed, 'call-response'); await advance(.2); assert.equal((await snapshot()).modules.modules[0].inspection.basePattern, changed)
  await set('pattern', 'screen-fold'); assert.equal((await snapshot()).modules.modules[0].inspection.basePattern, 'screen-fold'); assert.equal((await snapshot()).parameters.persistentValues['loudmouth-pattern-change'], true)
  await set('pattern-change', false); report.passed.push('fresh-event progression, duplicate suppression, manual base selection preserves Pattern Change')

  await api('inspector', true)
  const persistent = (await snapshot()).parameters.persistentValues
  await set('auto-performance', true); await api('music', { ...quiet, energy: .9, bass: .8, high: .7, build: .9, sectionBuild: true, tension: .8 }); await advance(1)
  const automatic = await snapshot(); assert.equal(automatic.modules.modules[0].inspection.patternControlsAutomatic, true)
  assert.equal(automatic.parameters.persistentValues['loudmouth-pattern'], persistent['loudmouth-pattern'])
  await capture('inspector-auto')
  await set('auto-performance', false); await api('inspector', false)
  report.passed.push('shared Mood Conductor, automatic pattern policy, saved-value preservation and Inspector capture')

  const url = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#002040"/><rect x="20" y="20" width="180" height="160" fill="#40d080"/><circle cx="300" cy="100" r="70" fill="#ff5020"/></svg>')
  await api('media', url); await set('mode', 'media'); await set('style', 'color'); const media = await pixels()
  await set('media-scale', .6); assert.ok(diff(media, await pixels()) > .01); await restore('media-scale')
  await set('media-rotation', 45); assert.ok(diff(media, await pixels()) > .01); await restore('media-rotation')
  await set('mode', 'text'); await set('text', 'LOUDMOUTH'); const text = await pixels(); await set('text', 'PRESSURE'); await advance(1.2); assert.ok(diff(text, await pixels()) > .01)
  await set('mode', 'procedural'); const modes = []
  for (const style of ['led', 'raster', 'color']) { await set('style', style); modes.push(await pixels()) }
  assert.ok(diff(modes[0], modes[1]) > .001); assert.ok(diff(modes[1], modes[2]) > .001)
  await api('media', null); await restore('mode'); await restore('style'); await restore('text')
  report.passed.push('managed source image, source scale/rotation, editable text and all display styles')

  await api('seek', .1); await advance(.1)
  const saved = (await snapshot()).parameters.persistentValues; await api('restart'); await ready()
  assert.deepEqual((await snapshot()).parameters.persistentValues, saved)
  report.passed.push('seek and full resource teardown/re-entry preserve authored values')

  await api('music', { active: false }); await set('pattern', 'call-response'); await restore('camera-motion')
  for (const [w, h] of [[1280, 720], [960, 600], [960, 720], [960, 640], [720, 720], [540, 960]]) { await page.setViewportSize({ width: w, height: h }); await capture(`aspect-${w}x${h}`); const s = await snapshot(); assert.equal(s.modules.failedModuleCount, 0); assert.equal(s.render.failedPassCount, 0); assert.equal(s.effects.failedEffectCount, 0) }
  report.passed.push('six production aspect ratios')
  await verifyIntegration({page,api,set,advance,snapshot,ready,capture,report,pixels,diff})
  const resources = await api('dispose'); assert.equal(resources.activeLeaseCount, 0)
  assert.deepEqual(report.errors, [])
  console.log(`LOUDMOUTH browser acceptance passed (${report.passed.length} groups). Renderer: ${report.renderer}`)
}
} catch (error) { report.errors.push(error.stack); throw error }
finally { writeFileSync(`${output}/${process.env.LOUDMOUTH_STAGE === 'rim' ? 'rim-report' : process.env.LOUDMOUTH_STAGE === 'integration' ? 'integration-report' : 'browser-report'}.json`, JSON.stringify(report, null, 2)); await browser.close(); await server.close() }


async function verifyIntegration({page,api,set,advance,snapshot,ready,capture,report,pixels,diff}) {
  await set('auto-performance',false); await api('music',{active:false}); await set('camera-motion',0)
  await set('reactor-lighting',0); const clear=await pixels(); await set('reactor-lighting',1)
  const atmosphere=diff(clear,await pixels());assert.ok(atmosphere>.1,'stage lighting visibly reveals beams and low haze')
  report.measurements.push({atmosphere});await set('reactor-lighting',.7)
  await page.setViewportSize({width:1280,height:720});await capture('loudmouth-preview')
  await page.setViewportSize({width:540,height:960});await capture('loudmouth-portrait')
  await page.setViewportSize({width:960,height:720});await set('pattern-change',true);await api('inspector',true)
  await page.evaluate(()=>{for(const b of globalThis.document.querySelectorAll('.drc-header[aria-expanded="false"]'))b.click()})
  await api('music',{active:true,energy:.7,bass:.6,high:.4,build:0,sectionBuild:false,event:null});await advance(.4)
  const layout=()=>page.locator('[data-cinema2-control-id]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>{const r=n.getBoundingClientRect();return [n.dataset.cinema2ControlId,[r.width,r.height]]})))
  const before=await layout();await set('auto-performance',true)
  await api('music',{active:true,energy:.95,bass:.9,high:.8,build:.9,sectionBuild:true,tension:.9});await advance(1)
  await page.waitForFunction(()=>globalThis.document.querySelector('[data-live-mark="true"]'))
  assert.ok(await page.locator('[data-live-value="true"]').count()>0)
  const after=await layout()
  for(const [id,rect] of Object.entries(before))if(after[id]&&rect[0]>0&&rect[1]>0)assert.deepEqual(after[id],rect,`${id} layout stays stable with live values`)
  const input=name=>page.locator(`[data-cinema2-control-id="loudmouth-${name}"] input`).first()
  assert.ok(await input('size').isDisabled());assert.ok(!await page.locator('[data-cinema2-control-id="loudmouth-auto-performance"] button').isDisabled())
  assert.ok(!await page.locator('[data-cinema2-control-id="loudmouth-bpm-sync"] button').isDisabled())
  assert.ok(await page.locator('[data-live-policy="true"]').count()>0)
  assert.equal(await page.locator('[data-cinema2-control-id="loudmouth-core"] input:disabled').count(),0)
  await capture('inspector-live-lock');await set('auto-performance',false);assert.ok(!await input('size').isDisabled());await api('inspector',false)
  report.passed.push('visible stage atmosphere, real Inspector live markers/choosing notes, lock permissions and no row-size changes')

  // Real decoded PCM through the standard analyser and Audio Feature Bus.
  const rate=22050,length=rate*3,pcm=Buffer.alloc(44+length*2)
  pcm.write('RIFF');pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(rate,24);pcm.writeUInt32LE(rate*2,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(length*2,40)
  for(let i=0;i<length;i++){const t=i/rate,beat=t%.5,value=Math.sin(t*2*Math.PI*55)*Math.exp(-beat*16)*.65+Math.sin(t*2*Math.PI*220)*.12+Math.sin(t*2*Math.PI*6100)*Math.exp(-(t%.25)*70)*.08;pcm.writeInt16LE(Math.round(value*30000),44+i*2)}
  await api('playAudio',pcm.toString('base64'));await page.waitForTimeout(800)
  const live=await snapshot();assert.ok(live.pump);assert.ok(live.audio?.upstream.publisherId==='loudmouth-reference-pcm',JSON.stringify(live.audio?.upstream))
  await capture('pcm-audio');await api('stopAudio');report.passed.push('real decoded PCM through the shared analyser and Audio Feature Bus')
  for(const quality of ['low','medium']){
    await page.goto(`http://127.0.0.1:5193/src/test/browser/cinema2-loudmouth.html?quality=${quality}`);await ready()
    const state=await snapshot();assert.equal(state.modules.failedModuleCount,0);assert.equal(state.effects.failedEffectCount,0);assert.equal(state.render.failedPassCount,0)
    report.measurements.push({quality:quality,resolved:state.runtime.performance.resolvedQuality});await capture(`quality-${quality}`)
  }
  report.passed.push('low and medium production quality tiers preserve the room and execute without render errors')
}


async function verifyRim({page,api,set,advance,snapshot,capture,report,pixels,diff}) {
  await set('camera-motion',0);await set('motion',0);await set('relay',0)
  await api('music',{active:true,energy:0,bass:0,high:0,vocal:0,build:0,event:null})
  await advance(.5)
  // Sample the actual emissive rim rather than the moving wall. Camera, hero
  // mechanics and liquid motion are held, with all scene finishing still on.
  const matrix=(await snapshot()).camera.viewProjectionMatrix
  const positions=Array.from({length:64},(_,i)=>{const a=(i+.5)/64*Math.PI*2,x=Math.cos(a)*2.08,y=2.8+Math.sin(a)*2.08,z=-3.8+.16;const w=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];return [Math.round(((matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])/w*.5+.5)*640),Math.round((.5-(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])/w*.5)*360)]})
  const sample=buffer=>Buffer.from(positions.flatMap(([x,y])=>Array.from({length:3},(_,c)=>buffer[(Math.min(359,Math.max(0,y))*640+Math.min(639,Math.max(0,x)))*3+c])))
  const programs=[]
  for(const pattern of ['call-response','cone-cascade','screen-fold','liquid-circuit','crowd-chant','stutter-step','open-wide','negative-space']){
    await set('pattern',pattern);await advance(.4);const first=sample(await pixels());await advance(.7);const second=sample(await pixels())
    assert.ok(diff(first,second)>.3,`${pattern} animates the rim`)
    assert.ok(programs.every(p=>diff(p.frame,second)>.5),`${pattern} has distinct rendered rim lighting`)
    programs.push({pattern,frame:second});await capture(`rim-${pattern}`)
  }
  await set('pattern','call-response');await set('radial-lighting',0);const dark=await pixels();await set('radial-lighting',.75);const lit=await pixels()
  assert.ok(diff(sample(dark),sample(lit))>15,'Structural Lighting controls prominent rim emission')
  await set('intensity',0);assert.ok(diff(sample(await pixels()),sample(lit))>15,'Master Intensity disables the rim');await set('intensity',.9)
  await api('timing',{paused:true});await advance(.1);const paused=sample(await pixels());await advance(.4);assert.ok(diff(paused,sample(await pixels()))<.1,'paused rim holds')
  await api('timing',{paused:false});await api('music',{active:true,energy:.8,bass:1,high:.8,event:null});await advance(.3);await capture('rim-audio')
  report.passed.push('all eight rim patterns animate distinctly; master/structural gains, paused hold and shared musical input')
  await api('music',{active:false});await set('pattern','call-response');await set('relay',.8);await set('motion',.7)
  for(const [w,h]of [[1280,720],[540,960]]){await page.setViewportSize({width:w,height:h});await capture(`rim-preview-${w}x${h}`);const s=await snapshot();assert.equal(s.modules.failedModuleCount,0);assert.equal(s.effects.failedEffectCount,0);assert.equal(s.render.failedPassCount,0)}
  await api('restart');await page.waitForFunction(()=>globalThis.loudmouthReview?.snapshot().modules.modules[0]?.inspection.renderReady)
  assert.equal((await snapshot()).modules.failedModuleCount,0);report.passed.push('landscape/portrait composition and resource re-entry')
}
