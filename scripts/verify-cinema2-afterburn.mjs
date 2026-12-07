#!/usr/bin/env node
/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'
const output=resolve('artifacts/cinema2-afterburn')
await mkdir(output,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser
const checks=[],errors=[]
try {
  await server.listen()
  browser=await chromium.launch({headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|CONTEXT_LOST_WEBGL/.test(m.text())){errors.push(m.text());console.error(m.text())}})
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=afterburn&auto=off&reviewFps=4`)
  await page.waitForFunction(()=>window.__afterburn,null,{timeout:20000})
  const api=async(method,...args)=>{
    const status=await page.evaluate(([method,args])=>window.__afterburn[method](...args),[method,args])
    assert.equal(status.modules.failedModuleCount,0,JSON.stringify(status.modules))
    assert.equal(status.effects.failedEffectCount,0,JSON.stringify(status.effects))
    return status
  }
  const capture=async name=>{const png=await page.screenshot();await writeFile(join(output,`${name}.png`),png);return sharp(png).removeAlpha().raw().toBuffer()}
  const delta=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
  const different=(name,a,b,min=.008)=>{const d=delta(a,b);assert(d>min,`${name}: pixel delta ${d}`);checks.push({name,delta:d})}
  let status=await api('prepare')
  const inspect=()=>status.modules.modules[0].inspection
  await writeFile(join(output,'initial-status.json'),JSON.stringify(status,null,2))
  const hero=await capture('hero')
  assert(Math.max(...(await sharp(hero,{raw:{width:960,height:540,channels:3}}).stats()).channels.map(c=>c.max))>60)
  if(process.argv.includes('--budgets')) {
    const budgets={high:status}
    for(const quality of ['medium','low']){
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=afterburn&auto=off&reviewFps=4&quality=${quality}`)
      await page.waitForFunction(()=>window.__afterburn)
      budgets[quality]=await api('prepare')
      await capture(`quality-${quality}`)
    }
    assert.equal(errors.length,0,errors.join('\n'))
    await writeFile(join(output,'budgets.json'),JSON.stringify(budgets,null,2))
    console.log('AFTERBURN quality tiers rendered')
  } else if(process.argv.includes('--hero')) {
    const defaults=JSON.parse(status.authored).values
    for(const control of ['reflection','shadow']) {
      const before=await capture(`floor-${control}-before`)
      await api('setParameters',{[control]:0});different(`floor ${control}`,before,await capture(`floor-${control}-off`),.001)
      await api('setParameters',{[control]:defaults[`afterburn-${control}`]})
    }
    await writeFile(join(output,'floor-checks.json'),JSON.stringify(checks,null,2))
    await page.setViewportSize({width:1600,height:900});status=await api('resize',1600,900);await capture('hero-1600')
    await writeFile(join(output,'hero-1600-status.json'),JSON.stringify(status,null,2))
    await sharp(join(output,'hero-1600.png')).resize(480,270).webp({quality:86}).toFile('public/preset-artwork/drmvyz.cinema2.afterburn.webp')
    assert.equal(errors.length,0,errors.join('\n'));console.log('AFTERBURN 1600 x 900 production hero captured')
  } else if(process.argv.includes('--smoke')){console.log('AFTERBURN rendered',JSON.stringify(status.modules));process.exitCode=errors.length?1:0}
  else {
    const defaults=JSON.parse(status.authored).values
    const restore=()=>api('setParameters',Object.fromEntries(Object.entries(defaults).filter(([k])=>k.startsWith('afterburn-')).map(([k,v])=>[k.slice(10),v])))
    for(const pattern of ['ignition','combustion','thermal-wave','flashpoint','meltdown','cooldown','forge','heat-sink','temper','afterglow']) {
      await api('setParameters',{pattern});await api('advanceBy',.8)
      const pixels=await capture(`pattern-${pattern}`)
      if(pattern!=='ignition')different(pattern,hero,pixels)
      console.log('Rendered',pattern)
    }
    await restore();await api('setParameters',{emission:0,bloom:0,embers:0,haze:0});await capture('cold')
    await restore();status=await api('setMusic',{active:true,bpm:120,energy:.45,bass:.5});
    const rebuilds=inspect().rebuilds
    status=await api('advanceBy',1);await capture('ignition-heating')
    assert.equal(inspect().rebuilds,rebuilds);checks.push({name:'apparatus and audio do not rebuild geometry'})
    await api('setParameters',{pattern:'meltdown'});await api('setMusic',{energy:1,bass:1});await api('advanceBy',3);await capture('peak')
    await api('setParameters',{pattern:'cooldown'});await api('advanceBy',.8);await capture('cooling')
    await restore();await api('setMusic',{active:false})
    for(const text of ['A','DVYDRM','SAY IT','STAGELESS STUDIO','B8O0','Bass 2026!','A LONG ARTIST NAME 2026','Été','   ','']){
      await api('setParameters',{text});await page.waitForTimeout(110);await api('advanceBy',.05)
      status=await api('status');assert(!JSON.stringify(status.camera).includes('null'),'finite camera')
      await capture(`text-${text.trim().replace(/[^a-z0-9]/gi,'_')||'empty'}`)
    }
    for(const layout of ['unified','depth','offset','sequential','orbit']){
      await api('setParameters',{text:'STAGELESS STUDIO',layout});await page.waitForTimeout(110);await api('advanceBy',.05);await capture(`layout-${layout}`)
    }
    await api('setParameters',{'camera-amount':1});await api('setMusic',{active:true});await api('advanceBy',2);await capture('oblique');await api('setMusic',{active:false})
    await api('setParameters',{font:'anton'});await page.waitForTimeout(110);status=await api('advanceBy',.05);assert(inspect().glyphVertices>0,'Anton must have real contour geometry');await capture('font-anton')
    await restore();await page.waitForTimeout(110);await api('advanceBy',.05)
    for(const name of ['background','structural','primary','secondary','accent']){
      if(name==='accent')await api('setParameters',{embers:1})
      const before=await capture(`palette-${name}-before`)
      await api('setParameters',{[name]:[.08,.7,.98,1]});different(name,before,await capture(`palette-${name}`),.001)
      await api('setParameters',{[name]:defaults[`afterburn-${name}`]})
    }
    await api('setMusic',{active:true,bpm:150,energy:.8,bass:.8,sectionType:'build',build:.9})
    await api('advanceBy',2);await capture('heating')
    await api('setParameters',{'auto-performance':true});await api('advanceBy',2)
    await api('setMusic',{event:'drop',eventId:42,sectionType:'drop'},.25);await api('advanceBy',.5);await capture('impact')
    await api('setParameters',{'camera-amount':0});const zero=(await api('advanceBy',.25)).camera
    assert.deepEqual((await api('advanceBy',.5)).camera.position,zero.position);checks.push({name:'camera amount zero restores stable fitted hero'})
    await api('setParameters',{'camera-amount':.28,'camera-motion':false});const off=(await api('advanceBy',.25)).camera
    assert.deepEqual((await api('advanceBy',.5)).camera.position,off.position);checks.push({name:'shared camera hard disable'})
    await api('setMusic',{paused:true,event:undefined});const frozen=await capture('paused');await api('advanceBy',1);assert.equal(delta(frozen,await capture('paused-later')),0);checks.push({name:'pause freezes surface, vents, particles and camera'})
    await api('setMusic',{paused:false});await api('setParameters',{reactivity:0,embers:0,haze:0});status=await api('advanceBy',.25);assert.equal(inspect().storedHeat,0);await capture('effects-off')
    await api('setParameters',{'master-intensity':0});await capture('intensity-zero')
    await restore();await api('setMusic',{active:false,paused:false});await page.waitForTimeout(110);await api('advanceBy',.05)
    for(const safety of ['reduced','lockoff']) {await api('setParameters',{'motion-safety':safety,'flash-accents':false});await capture(`safety-${safety}`)}
    await restore();await api('advanceBy',.05)
    await api('seek',0);await capture('stop-seek')
    await page.setViewportSize({width:540,height:960});await api('resize',540,960);await capture('portrait')
    await api('restoreContext');await capture('context-restored')
    await page.setViewportSize({width:960,height:540});await api('resize',960,540);await capture('landscape-restored')
    for(let activation=0;activation<3;activation++){
      await page.reload();await page.waitForFunction(()=>window.__afterburn);status=await api('prepare');assert.equal(status.modules.activeResourceLeaseCount,1)
    }
    checks.push({name:'three runtime disposal/recreation cycles keep one native lease'})
    assert.equal(errors.length,0,errors.join('\n'))
    status=await api('status')
    await writeFile(join(output,'results.json'),JSON.stringify({checks,status,errors,renderer:'Chromium SwiftShader; not a hardware FPS claim'},null,2))
    await sharp(join(output,'hero.png')).resize(480,270).webp({quality:86}).toFile('public/preset-artwork/drmvyz.cinema2.afterburn.webp')
    console.log(`AFTERBURN: ${checks.length} rendered checks passed; evidence in ${output}`)
  }
} finally {await browser?.close();await server.close()}
