/* global window */
// Focused HAUMEA runtime review. Evidence is ignored under artifacts/haumea/.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { chromium } from '@playwright/test'
const port = 49900 + process.pid % 1000, out = path.resolve('artifacts/haumea')
const url = `http://127.0.0.1:${port}/src/test/browser/cinema2-haumea.html`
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
  await page.waitForFunction(() => window.haumeaReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 90000 })
  const api = (method, value) => page.evaluate(([m, v]) => window.haumeaReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.haumeaReview.set(n, v), [name, value])
  const state = async () => (await api('snapshot')).modules.modules[0].inspection
  const shot = async name => { const b = Buffer.from((await api('capture')).split(',')[1], 'base64'); await writeFile(path.join(out, `${name}.png`), b) }
  await api('advance',1);await shot('01-default')
  const idle=await state();assert.equal(idle.sourceMeshes,3);assert.equal(idle.sourceRingPoints,58923);assert.deepEqual(idle.sourceClips,['HaumeaSystem']);assert(idle.animationSeconds>0);assert.equal(idle.starCount,0)
  const homeStart=(await api('snapshot')).camera.position;await api('advance',5);assert.notDeepEqual((await api('snapshot')).camera.position,homeStart,'Home must perform the authored crescent pass')
  const defaultPng=Buffer.from((await api('capture')).split(',')[1],'base64');
  const {data,info}=await sharp(defaultPng).removeAlpha().raw().toBuffer({resolveWithObject:true});let minX=info.width,maxX=0,black=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const i=(y*info.width+x)*info.channels;const light=Math.max(data[i],data[i+1],data[i+2]);if(light>180){minX=Math.min(minX,x);maxX=Math.max(maxX,x)}if(light<18)black++}
  const composition={brightWidth:(maxX-minX)/info.width,blackFraction:black/(info.width*info.height)};
  assert(composition.brightWidth>.9,'The reference ring must span the frame');assert(composition.blackFraction>.55,'The night side and space must stay dark');
  const artwork=await page.evaluate(async()=>{const {captureCinema2PeakArtwork}=await import('/src/components/vyzualz/react/captureCinema2PresetArtwork.ts');return captureCinema2PeakArtwork('drmvyz.cinema2.haumea')});
  await writeFile(path.join(out,'reference-drop.png'),Buffer.from(artwork.png.split(',')[1],'base64'));
  await writeFile(path.join(out,'thumbnail-report.json'),JSON.stringify({...artwork,png:undefined},null,2));
  const patterns=[]
  for(const pattern of ['axial-drift','ring-sweep','lunar-relay','polar-turn','tidal-build','solar-release']){await set('pattern',pattern);await api('advance',1);patterns.push({pattern,...await state()});await shot(`pattern-${pattern}`)}
  assert.equal(new Set(patterns.map(p=>JSON.stringify(p.program))).size,6)
  await api('music',{energy:.7,bass:.6});await api('advance',1)
  await api('music',{energy:.8,build:1});await api('advance',2);const build=await state();assert(build.response.build>0)
  await api('music',{energy:1,build:0});await api('event','drop');let peak=0
  for(let i=0;i<10;i++){await api('advance',.1);peak=Math.max(peak,(await state()).response.drop??0)}assert(peak>0)
  for(const mode of ['pause','lockoff','zero']){
    if(mode==='pause')await api('timing',{paused:true});if(mode==='lockoff')await set('motion-safety','lockoff');if(mode==='zero')await set('movement',0)
    await api('advance',.1);const held=await state();await api('advance',.5);const later=await state();assert.equal(later.animationSeconds,held.animationSeconds,mode);assert.equal(later.motionPhase,held.motionPhase,mode);assert.equal(later.ringBrightness,held.ringBrightness,mode)
    await api('timing',{paused:false});await set('motion-safety','full');await set('movement',.6)
  }
  const bpmRates=[]
  for(const sync of [false,true])for(const bpm of [120,180]){
    await api('timing',{bpm,sync});await set('bpm-sync',sync);await api('restart');await page.waitForFunction(()=>window.haumeaReview.snapshot().modules.modules[0]?.inspection?.renderReady);await api('advance',.2);const before=await state();await api('advance',1);bpmRates.push({sync,bpm,rate:(await state()).animationSeconds-before.animationSeconds})
  }
  assert(Math.abs(bpmRates[0].rate-bpmRates[1].rate)<.04);assert(bpmRates[3].rate>bpmRates[2].rate*1.3)
  await api('timing',{bpm:120,sync:true});await set('bpm-sync',true)
  await api('seek',0);await api('advance',.1);assert((await state()).animationSeconds<1)
  await set('ring-light',0);await set('star-count',0);await api('advance',.1);assert.equal((await state()).ringBrightness,0);assert.equal((await state()).starCount,0);await shot('zero-particles')
  await set('ring-light',1.15);await set('star-count',320)
  for(const [name,max] of [['intensity',2],['movement',1],['animation-speed',2],['moon-light',1.5],['star-drift',1],['key-light',10],['rim-light',3],['bounce-light',.15],['ring-sweep',1],['star-light',1],['atmosphere',.3],['bloom',1],['finish',1]]){const def=(await api('snapshot')).definitions.find(d=>d.id===`haumea-${name}`);await set(name,def.min);await api('advance',.05);await set(name,max);await api('advance',.05);await set(name,def.defaultValue)}
  await set('star-count',512);await set('ring-size',.02);await api('advance',.1);await shot('maximum-particles');await set('ring-size',.003);await api('advance',.1);await shot('minimum-ring-size');await set('ring-size',.008);await set('star-count',320)
  for(const [name,value] of [['background',[.08,.01,.02,1]],['key',[1,.1,.05,1]],['rim',[.1,1,.1,1]],['ring',[1,.1,.3,1]],['stars',[.1,1,.3,1]]]){await set(name,value);await api('advance',.1);await shot(`palette-${name}`)}
  for(const [name,value] of [['background',[0,0,0,1]],['key',[.94,.97,1,1]],['rim',[.72,.83,1,1]],['bounce',[1,.26,.09,1]],['ring',[.96,.98,1,1]],['stars',[.72,.82,1,1]]])await set(name,value)
  await set('camera-mode','orbit');const cameras=[];for(let i=0;i<2;i++){await api('advance',3);cameras.push((await api('snapshot')).camera)}assert.notDeepEqual(cameras[0].position,cameras[1].position)
  await set('camera-motion',false);await api('advance',.1);const cam=(await api('snapshot')).camera;await api('advance',1);assert.deepEqual((await api('snapshot')).camera.position,cam.position)
  await set('camera-motion',true);await set('camera-mode','manual');await set('camera-heading',20);await set('camera-elevation',8);await set('camera-distance',1.7);await api('advance',.1);await shot('manual-camera')
  await set('camera-mode','home');await set('pattern','axial-drift');await set('auto-performance',true);await api('advance',2);await api('showInspector',true);await page.screenshot({path:path.join(out,'inspector.png')});await api('showInspector',false)
  await set('auto-performance',false);await api('timing',{paused:true});await set('pattern','polar-turn');await api('advance',.1);assert.equal((await state()).activePattern,'polar-turn');await api('timing',{paused:false})
  await page.setViewportSize({width:540,height:960});await api('advance',.2);await shot('portrait')
  await api('restart');await api('advance',.5);await page.waitForFunction(()=>window.haumeaReview.snapshot().modules.modules[0]?.inspection?.renderReady);assert.equal((await state()).sourceRingPoints,58923)
  const final=await api('snapshot');assert.equal(final.modules.failedModuleCount,0);assert.deepEqual(errors,[])
  const resources=await api('dispose');assert.equal(resources.activeLeaseCount,0)
  await page.goto(url+'?quality=low');await page.waitForFunction(()=>window.haumeaReview?.snapshot().modules.modules[0]?.inspection?.renderReady);await api('advance',.2);const low=await state();assert.equal(low.ringPoints,18000);assert.equal(low.starCount,0);await set('star-count',320);await api('advance',.1);assert.equal((await state()).starCount,96);await shot('low-quality');await api('dispose')
  await writeFile(path.join(out,'report.json'),JSON.stringify({idle,composition,patterns,build,peak,bpmRates,cameras,resources,errors,low},null,2));console.log('HAUMEA GPU: original model/animation, six patterns, audio build/drop, zero/pause/lockoff, palette controls, camera modes/permission, portrait, quality, re-entry and disposal passed')

} finally { await browser?.close(); server.kill() }
