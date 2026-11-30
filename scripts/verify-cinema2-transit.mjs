/* global window */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {createServer} from 'vite'
import sharp from 'sharp'
const out='artifacts/transit';await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser;const checks=[],errors=[]
try{
 await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:900,height:560}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|CONTEXT_LOST_WEBGL/.test(m.text()))errors.push(m.text())})
 const api=(method,...args)=>page.evaluate(({method,args})=>window.__transit[method](...args),{method,args})
 const healthy=s=>{assert.equal(s.snapshot.phase,'running');assert.equal(s.modules.failedModuleCount,0,JSON.stringify(s.modules));assert.equal(s.effects.failedEffectCount,0)}
 const open=async(auto=false,inspector=false)=>{
  await page.goto(`${base}/src/test/browser/cinema2-submerge-production.html?preset=transit&auto=${auto?'on':'off'}${inspector?'&inspector':''}`)
  await page.waitForFunction(()=>window.__transit);const s=await api('prepare');healthy(s);return s
 }
 const values=s=>JSON.parse(s.authored).values
 const inspection=s=>s.modules.modules[0].inspection
 const set=async patch=>{const s=await api('setParameters',patch);healthy(s);return s}
 const frame=async name=>{const png=await page.locator('canvas').first().screenshot();if(name)await writeFile(`${out}/${name}.png`,png);return sharp(png).removeAlpha().raw().toBuffer()}
 const delta=(a,b)=>{assert.equal(a.length,b.length);let d=0;for(let i=0;i<a.length;i++)d+=Math.abs(a[i]-b[i]);return d/a.length}
 const changed=(name,a,b,min=.005)=>{const d=delta(a,b);assert(d>min,`${name}: no visible response (${d})`);checks.push({name,difference:d})}
 if(!process.argv.includes('--media-events-only')) {
 const initial=await open();const defaults=values(initial)
 assert.equal(defaults['transit-auto-performance'],false)
 const first=await frame('default');assert(first.some(v=>v>180),'Display hero must have visible highlights')
 const patterns=['arrival-wave','platform-relay','express','mechanical-reveal','signal-cascade','station-hold','departure','night-service'],tiles=[],frames=[]
 for(const pattern of patterns){await set({pattern});const png=await page.locator('canvas').first().screenshot();frames.push(await sharp(png).removeAlpha().raw().toBuffer());tiles.push(await sharp(png).resize(300,187).png().toBuffer())}
 for(let i=0;i<frames.length;i++)for(let j=0;j<i;j++)changed(`${patterns[j]} / ${patterns[i]}`,frames[j],frames[i])
 await sharp({create:{width:1200,height:374,channels:3,background:'#000'}}).composite(tiles.map((input,i)=>({input,left:i%4*300,top:Math.floor(i/4)*187}))).png().toFile(`${out}/patterns.png`)
 await set({pattern:'arrival-wave'})
 for(const [name,min,max] of [['width',2.4,3.3],['roll',0,1],['density',.05,.85],['intensity',0,2.5],['fin-angle',0,1],['mechanical-reveal',0,1],['edge-light',0,2.5],['guide-light',0,2.5],['status-activity',0,2],['bloom',0,1.2],['haze',0,1]]){
  await set({[name]:min});const low=await frame();await set({[name]:max});changed(name,low,await frame());await set({[name]:defaults[`transit-${name}`]})
 }
 for(const name of ['void','wall','amber','hot','markings']){await set({[name]:[0,0,0,1]});const low=await frame();await set({[name]:[.7,.15,.9,1]});changed(`palette ${name}`,low,await frame());await set({[name]:defaults[`transit-${name}`]})}
 console.log('PASS: eight distinct rendered programs; physical, lighting, finishing and five palette controls.')
 await api('setMusic',{active:true,bpm:72,energy:.6,event:null})
 const travel=async(sync,rate)=>{await open();await api('setMusic',{active:true,bpm:72,energy:.6,event:null});await set({'bpm-sync':sync,transit:rate});await api('seek',0);const start=inspection(await api('status')).travel;return inspection(await api('advanceBy',.4)).travel-start}
 const synced=await travel(true,.65),free=await travel(false,.65),fast=await travel(true,2.4)
 assert(free>synced*1.15,JSON.stringify({synced,free,fast}));assert(fast>synced*2,JSON.stringify({synced,free,fast}));checks.push({name:'BPM Sync and Travel Rate change actual travel',synced,free,fast})
 await set({'bpm-sync':true,motion:0});const held=await frame();await api('advanceBy',.3);assert(delta(held,await frame())<.03)
 await set({motion:.75});const before=await frame();await api('advanceBy',.3);changed('playback travel',before,await frame())
 await api('setMusic',{paused:true});const paused=await frame();await api('advanceBy',.3);assert(delta(paused,await frame())<.03)
 await api('setMusic',{paused:false});await set({'auto-performance':true});await api('setMusic',{energy:.9,bass:.85,high:.6,build:.8,sectionBuild:true})
 const build=await api('advanceBy',.8);assert(inspection(build).extensionBuild>.1)
 await api('setMusic',{event:'drop',eventId:85,build:0,sectionBuild:false},.05);const drop=await api('advanceBy',.15);assert(inspection(drop).drop>.3);await frame('drop');assert.equal(drop.authored,build.authored)
 await api('setMusic',{event:null,energy:0,bass:0,high:0});const silence=await api('advanceBy',1.2);assert.equal(inspection(silence).effectivePatternChange,false)
 await api('seek',0);assert.equal(inspection(await api('status')).drop,0)
 for(const [w,h,name] of [[600,600,'square'],[450,800,'portrait']]){await page.setViewportSize({width:w,height:h});await api('resize',w,h);assert((await frame(name)).some(v=>v>85))}
 await api('restoreContext');healthy(await api('status'))
 checks.push({name:'motion zero, pause/resume, build/drop, silence, seek, aspects and context recovery'})
 await page.setViewportSize({width:1100,height:680});await open(false,true)
 const inspector=page.locator('#transit-inspector')
 await expect(inspector.locator('[data-cinema2-control-id="transit-pattern"] select, [data-cinema2-control-id="transit-pattern"] [role="combobox"]')).toBeEnabled()
 await expect(inspector.locator('[data-cinema2-control-id="transit-trigger"]')).toHaveCount(0)
 await set({'pattern-change':true,'auto-performance':true});await api('setMusic',{active:true,energy:.8,bass:.5,build:.6});await api('advanceBy',.65)
 await expect(inspector.locator('[data-cinema2-control-id="transit-pattern"] select, [data-cinema2-control-id="transit-pattern"] [role="combobox"]')).toBeDisabled()
 await expect(inspector.locator('[data-cinema2-control-id="transit-bpm-sync"]').getByRole('switch')).toBeEnabled()
 await expect(inspector.locator('[data-live-policy="true"]').first()).toBeVisible();await inspector.screenshot({path:`${out}/inspector.png`})
 checks.push({name:'rendered shared Inspector lock, conditional Trigger and live policy'})
 console.log('PASS: timing, audio, transport, aspects, context and Inspector.')
 }
 // Media, explicit canonical events and saved-state re-entry use the existing
 // release harness and the same production registry/runtime.
 await page.setViewportSize({width:900,height:560})
 await page.goto(`${base}/src/test/browser/cinema2-quality-review.html?preset=drmvyz.cinema2.transit&mode=manual&release=1`)
 await page.waitForFunction(()=>window.__cinema2QualityReview)
 const q=(method,...args)=>page.evaluate(({method,args})=>window.__cinema2QualityReview[method](...args),{method,args})
 const capture=async(stage='idle',frames=1,explicit=null)=>{const result=await q('capture',stage,frames,'none',explicit);assert.equal(result.diagnostics.modules.failedModuleCount,0);assert.equal(result.diagnostics.glError,0);return result}
 await capture();const inv=await q('inventory');assert.equal(inv.sharedTriggers.length,11)
 let id=100
 for(const trigger of inv.sharedTriggers){
  await q('set','transit-pattern-change',false);await q('set','transit-pattern','arrival-wave');await q('set','transit-trigger',trigger);await capture('build');await q('set','transit-pattern-change',true)
  const kind=trigger.startsWith('bar')?'bar':['kick','snare','downbeat','phrase','drop'].includes(trigger)?trigger:'beat'
  // Arm on a known earlier boundary; then publish a fresh qualifying one.
  await capture('build',1,{trigger,kind:null,beat:32,id:++id})
  const previous=(await q('diagnostics')).modules.modules[0].inspection.activePattern
  const hit=await capture('build',1,{trigger,kind,beat:64,id:++id})
  const next=hit.diagnostics.modules.modules[0].inspection.activePattern
  assert.notEqual(next,previous,`${trigger} advances on a fresh event`)
  const replay=await capture('build',1,{trigger,kind,beat:64,id,replay:true});assert.equal(replay.diagnostics.modules.modules[0].inspection.activePattern,next,`${trigger} deduplicates`)
  await q('set','transit-pattern','express');const manual=await capture('build',1,{trigger,kind,beat:64,id,replay:true});assert.equal(manual.diagnostics.modules.modules[0].inspection.activePattern,'express');assert.equal(JSON.parse(await q('saved')).values['transit-pattern-change'],true)
 }
 await q('set','transit-pattern-change',false)
 const pixel=r=>sharp(Buffer.from(r.png.split(',')[1],'base64')).removeAlpha().raw().toBuffer()
 for(const [kind,variant] of [['image','chart'],['image','tall'],['svg','svg'],['video','video']]){const m=await q('mediaFixture',false,kind,variant);assert.equal(m.slots[0].status,'ready');const r=await capture();if(variant==='chart')await writeFile(`${out}/media.png`,Buffer.from(r.png.split(',')[1],'base64'))}
 await q('mediaFixture',false,'image','chart');await q('set','transit-screen-power',true);await q('set','transit-hero-readability',false);const dim=await pixel(await capture());await q('set','transit-screen-power',false);changed('screen power toggle',dim,await pixel(await capture()))
 await q('set','transit-screen-power',true);await q('set','transit-hero-readability',true);changed('hero readability toggle',dim,await pixel(await capture()))
 await q('mediaPool',true);await capture('build',4);const pool=(await q('diagnostics')).modules.modules[0].inspection;assert(pool.poolMediaCount>0)
 const saved=await q('saved');await q('switchPreset','drmvyz.cinema2.corridor','high');await q('capture','idle',1)
 await q('switchPreset','drmvyz.cinema2.transit','high',saved);await capture();assert.equal(await q('saved'),saved)
 checks.push({name:'all eleven triggers, duplicate suppression, manual Pattern authority, image/portrait/SVG/video, pool, power/readability toggles, saved re-entry'})
 const artwork=await page.evaluate(async()=>{const {captureCinema2PresetArtwork}=await import('/src/components/vyzualz/react/captureCinema2PresetArtwork.ts');return captureCinema2PresetArtwork('drmvyz.cinema2.transit')})
 await sharp(Buffer.from(artwork.split(',')[1],'base64')).webp({quality:88}).toFile('public/preset-artwork/drmvyz.cinema2.transit.webp')
 assert.deepEqual(errors,[])
 console.log(`TRANSIT production browser passed ${checks.length} checks; evidence: ${out}`)
}finally{await writeFile(`${out}/review.json`,JSON.stringify({checks,errors},null,2));await browser?.close();await server.close()}
