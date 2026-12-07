#!/usr/bin/env node
/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'
const rockReview=process.argv.includes('--rock') // Legacy CLI alias; no GLB is loaded by the default scene.
const output=resolve(rockReview?'artifacts/cinema2-faultline/rock-review':'artifacts/cinema2-faultline')
await mkdir(output,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser
const checks=[],errors=[]
try {
  await server.listen()
  browser=await chromium.launch({headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|CONTEXT_LOST_WEBGL/.test(m.text())){errors.push(m.text());console.error(m.text())}})
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=faultline&auto=off&reviewFps=4`)
  await page.waitForFunction(()=>window.__faultline,null,{timeout:20000})
  const api=async(method,...args)=>{
    const status=await page.evaluate(([method,args])=>window.__faultline[method](...args),[method,args])
    assert.equal(status.modules.failedModuleCount,0,JSON.stringify(status.modules))
    assert.equal(status.effects.failedEffectCount,0,JSON.stringify(status.effects))
    return status
  }
  const capture=async name=>{const png=await page.screenshot();await writeFile(join(output,`${name}.png`),png);return sharp(png).removeAlpha().raw().toBuffer()}
  const delta=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
  const different=(name,a,b,min=.008)=>{const d=delta(a,b);assert(d>min,`${name}: pixel delta ${d}`);checks.push({name,delta:d})}
  let status=await api('prepare')
  await writeFile(join(output,'initial-status.json'),JSON.stringify(status,null,2))
  const initialModules=status.modules
  assert.equal(status.modules.modules[0].inspection.materialMode,'procedural-graphite')
  assert.deepEqual(status.modules.modules[0].inspection.requiredAssetIds,[])
  const hero=await capture('hero')
  assert(hero.some(value=>value>60))
  if(process.argv.includes('--visual')||rockReview) {
    assert.equal(status.modules.modules[0].inspection.materialMode,'procedural-graphite','native graphite material must be ready')
    await api('setParameters',{text:'TIPS',pattern:'rupture','camera-motion':false})
    await capture('refined-hero')
    await api('setParameters',{'fracture-spread':0,'seam-width':.14,pattern:'suspension'})
    await capture('refined-intact')
    await api('setParameters',{'fracture-spread':.60,pattern:'fragment'})
    await capture('refined-separated')
    await api('setParameters',{motion:0,'fracture-spread':.15,pattern:'suspension'})
    await api('setMusic',{active:true,bpm:150,energy:0,bass:0,high:0,build:0})
    await api('advanceBy',.3); const flowA=await capture('refined-flow-a')
    await api('advanceBy',.4); different('energy flows with structural motion held',flowA,await capture('refined-flow-b'),.002)
    await api('setParameters',{emission:0,bloom:0}); await capture('refined-unlit')
    if(rockReview) {
      const defaults=JSON.parse(status.authored).values
      await api('setParameters',{emission:.38,bloom:.20})
      for(const name of ['background','structural','primary','secondary','accent']) {
        const before=await capture(`material-${name}-before`)
        await api('setParameters',{[name]:[.9,.22,.08,1]})
        different(`artifact material palette ${name}`,before,await capture(`material-${name}`),.001)
        await api('setParameters',{[name]:defaults[`faultline-${name}`]})
      }
      await api('setMusic',{paused:true,event:undefined})
      const frozen=await capture('material-paused');await api('advanceBy',.5)
      assert.equal(delta(frozen,await capture('material-pause-held')),0)
      const restored=await api('restoreContext')
      assert.equal(restored.modules.modules[0].inspection.materialMode,'procedural-graphite')
      await capture('material-context-restored')
      checks.push({name:'imported material maps survive pause and context restoration'})
    }
    assert.equal(errors.length,0,errors.join('\n'))
    await writeFile(join(output,'visual-v2.json'),JSON.stringify({checks,status:await api('status'),errors},null,2))
    if(process.argv.includes('--update-artwork'))await sharp(join(output,'hero.png')).resize(480,270).webp({quality:86}).toFile('public/preset-artwork/drmvyz.cinema2.faultline.webp')
    console.log('FAULTLINE revised visual core rendered')
  } else if(process.argv.includes('--structural')) {
    if(!process.argv.includes('--flow-only')){
    await api('setParameters',{'camera-motion':false,text:'STAGELESS STUDIO',layout:'depth'})
    await capture('layout-depth-final')
    await api('setParameters',{text:'FAULTLINE',layout:'unified',emission:0,bloom:0,dust:0,debris:0,shockwave:0})
    await api('setMusic',{active:true,bpm:150,energy:.8,bass:.8,build:.9,event:'drop',eventId:991},.1)
    await api('advanceBy',.5)
    const quiet=await capture('shockwave-zero')
    await api('setParameters',{shockwave:1});await api('advanceBy',.2)
    different('shared structural shockwave',quiet,await capture('shockwave-one'))
    }
    await api('setMusic',{active:true,bpm:150,energy:0,bass:0,high:0,build:0,event:undefined})
    await api('setParameters',{'camera-motion':false,motion:0,reactivity:0,emission:0,bloom:0,finish:0,reflection:0,dust:0,debris:0,'fracture-spread':0,'seam-width':.06,pattern:'suspension'})
    await api('advanceBy',2)
    const coldFlow=await capture('isolated-flow-zero-a');await api('advanceBy',.4)
    const baseline=delta(coldFlow,await capture('isolated-flow-zero-b'))
    assert(baseline<.02,`held structural baseline drift: ${baseline}`)
    checks.push({name:'held structural baseline',delta:baseline})
    await api('setParameters',{emission:.38})
    const flow=await capture('isolated-flow-a');await api('advanceBy',.4)
    different('isolated seam flow with structure, camera and music response held',flow,await capture('isolated-flow-b'),Math.max(.002,baseline*3))
    assert.equal(errors.length,0,errors.join('\n'))
    await writeFile(join(output,'structural-results.json'),JSON.stringify({checks,errors,status:await api('status')},null,2))
    console.log('FAULTLINE final structural checks passed')
  } else if(process.argv.includes('--budgets')) {
    const budgets={high:status}
    for(const quality of ['medium','low']){
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=faultline&auto=off&reviewFps=4&quality=${quality}`)
      await page.waitForFunction(()=>window.__faultline)
      budgets[quality]=await api('prepare')
      await capture(`quality-${quality}`)
    }
    assert.equal(errors.length,0,errors.join('\n'))
    await writeFile(join(output,'budgets.json'),JSON.stringify(budgets,null,2))
    console.log('FAULTLINE quality tiers rendered')
  } else if(process.argv.includes('--smoke')){console.log('FAULTLINE rendered',JSON.stringify(status.modules));process.exitCode=errors.length?1:0}
  else {
    const defaults=JSON.parse(status.authored).values
    const restore=()=>api('setParameters',Object.fromEntries(Object.entries(defaults).filter(([k])=>k.startsWith('faultline-')).map(([k,v])=>[k.slice(10),v])))
    if(process.argv.includes('--resume-compatibility')){
      const rupture=await sharp(join(output,'pattern-rupture.png')).removeAlpha().raw().toBuffer()
      for(const pattern of ['seismic','collapse','fragment','reconstruction','aftershock','shear','suspension','fault-wave','lockstep'])different(`${pattern} remains distinct with emission and bloom disabled`,rupture,await sharp(join(output,`pattern-${pattern}.png`)).removeAlpha().raw().toBuffer())
    }else{
    await api('setParameters',{emission:0,bloom:0})
    let unlitRupture
    for(const pattern of ['rupture','seismic','collapse','fragment','reconstruction','aftershock','shear','suspension','fault-wave','lockstep']) {
      await api('setParameters',{pattern});await api('advanceBy',.8)
      const pixels=await capture(`pattern-${pattern}`)
      if(pattern==='rupture')unlitRupture=pixels
      else different(`${pattern} remains distinct with emission and bloom disabled`,unlitRupture,pixels)
      console.log('Rendered',pattern)
    }
    await restore();await api('setParameters',{emission:0,bloom:0,debris:0,dust:0,'fracture-spread':0,'seam-width':0});await capture('cold')
    await api('setParameters',{emission:.62,pattern:'fragment'});await api('advanceBy',.8);await capture('peak')
    await api('setParameters',{pattern:'reconstruction'});await api('advanceBy',.8);await capture('reconstruction')
    await restore()
    }
    for(const text of ['A','DVYDRM','SAY IT','STAGELESS STUDIO','B8O0','Bass 2026!','A LONG ARTIST NAME 2026','Été','   ','']){
      await api('setParameters',{text});await page.waitForTimeout(110);await api('advanceBy',.05)
      status=await api('status');assert(!JSON.stringify(status.camera).includes('null'),'finite camera')
      await capture(`text-${text.trim().replace(/[^a-z0-9]/gi,'_')||'empty'}`)
    }
    for(const layout of ['unified','depth','offset','sequential','orbit']){
      await api('setParameters',{text:'STAGELESS STUDIO',layout});await page.waitForTimeout(110);await api('advanceBy',.05);await capture(`layout-${layout}`)
    }
    await api('setParameters',{font:'stageless'});await page.waitForTimeout(110);await api('advanceBy',.05);await capture('font-stageless')
    await restore();await page.waitForTimeout(110);await api('advanceBy',.05)
    for(const name of ['background','structural','primary','secondary','accent']){
      if(name==='accent')await api('setParameters',{debris:1})
      const before=await capture(`palette-${name}-before`)
      await api('setParameters',{[name]:[.08,.7,.98,1]});different(name,before,await capture(`palette-${name}`),.001)
      await api('setParameters',{[name]:defaults[`faultline-${name}`]})
    }
    await api('setMusic',{active:true,bpm:150,energy:.8,bass:.8,sectionType:'build',build:.9})
    await api('advanceBy',2);await capture('build')
    await api('setParameters',{motion:0,'fracture-spread':.02,'seam-width':.06,pattern:'suspension'});const heldFlow=await capture('flow-held-a')
    await api('advanceBy',.4);different('stress flows with structural motion held',heldFlow,await capture('flow-held-b'),.001)
    await api('setParameters',{motion:.75,'fracture-spread':.6});
    await api('setParameters',{'auto-performance':true});await api('advanceBy',2)
    await api('setMusic',{event:'drop',eventId:42,sectionType:'drop'},.25);await api('advanceBy',.5);await capture('impact')
    const automatic=await api('status');assert.equal(automatic.modules.modules[0].inspection.patternControlsAutomatic,true)
    await api('setParameters',{'auto-performance':false,'camera-motion':false});const off=(await api('advanceBy',.25)).camera
    assert.deepEqual((await api('advanceBy',.5)).camera.position,off.position);checks.push({name:'shared camera hard disable'})
    await api('setMusic',{paused:true,event:undefined});const frozen=await capture('paused');await api('advanceBy',1);assert.equal(delta(frozen,await capture('paused-later')),0);checks.push({name:'pause freezes fragments, particles and camera'})
    await api('setParameters',{reactivity:0,debris:0,dust:0});await capture('effects-off')
    await page.setViewportSize({width:540,height:960});await api('resize',540,960);await capture('portrait')
    const restored=await api('restoreContext');await capture('context-restored')
    assert.deepEqual(restored.modules.modules[0].inspection.requiredAssetIds,[])
    const budgets={high:initialModules}
    await page.setViewportSize({width:1600,height:900})
    for(const quality of ['medium','low']){
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=faultline&auto=off&reviewFps=4&quality=${quality}`)
      await page.waitForFunction(()=>window.__faultline)
      const tier=await api('prepare');budgets[quality]=tier.modules
      assert.equal(tier.modules.modules[0].inspection.fragmentCount,quality==='low'?54:63)
      await capture(`quality-${quality}`)
    }
    await writeFile(join(output,'budgets.json'),JSON.stringify(budgets,null,2))
    assert.equal(errors.length,0,errors.join('\n'))
    status=await api('status')
    await writeFile(join(output,'results.json'),JSON.stringify({checks,status,errors,renderer:'Chromium SwiftShader; not a hardware FPS claim'},null,2))
    if(process.argv.includes('--update-artwork'))await sharp(join(output,'hero.png')).resize(480,270).webp({quality:86}).toFile('public/preset-artwork/drmvyz.cinema2.faultline.webp')
    console.log(`FAULTLINE: ${checks.length} rendered checks passed; evidence in ${output}`)
  }
} finally {await browser?.close();await server.close()}
