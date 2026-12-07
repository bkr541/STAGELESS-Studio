#!/usr/bin/env node
/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'
const rockReview=process.argv.includes('--rock') // Legacy CLI alias; no GLB is loaded by the default scene.
const output=resolve(process.argv.includes('--surface')?'artifacts/cinema2-faultline/rock-big':process.argv.includes('--refinement')?'artifacts/cinema2-faultline/refinement':rockReview?'artifacts/cinema2-faultline/rock-review':'artifacts/cinema2-faultline')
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
    let status=await page.evaluate(([method,args])=>window.__faultline[method](...args),[method,args])
    for(let attempt=0;method!=='dispose'&&status.modules.modules[0]?.inspection?.renderReady===false&&attempt<80;attempt++){
      await page.waitForTimeout(30);status=await page.evaluate(()=>window.__faultline.advanceBy(0))
    }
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
  assert.deepEqual(status.modules.modules[0].inspection.requiredAssetIds,['cinema2-faultline-rock-big'])
  const hero=await capture('hero')
  assert(hero.some(value=>value>60))
  if(process.argv.includes('--surface')){
    assert.equal(status.modules.modules[0].inspection.environmentSurface,'rock-big')
    assert.equal(status.modules.modules[0].inspection.surfaceMaterialLoaded,true)
    const defaults=JSON.parse(status.authored).values
    const restore=()=>api('setParameters',Object.fromEntries(Object.entries(defaults).filter(([k])=>k.startsWith('faultline-')).map(([k,v])=>[k.slice(10),v])))
    await api('setParameters',{'camera-motion':false});await capture('surface-hero')
    await api('setParameters',{emission:0,bloom:0});await capture('surface-unlit')
    await api('setParameters',{'structural':[.65,.28,.12,1]});await capture('surface-palette')
    await restore();await api('setMusic',{active:true,bpm:150,energy:.8,bass:.8,build:.5})
    await api('advanceBy',1);await api('setMusic',{paused:true,event:undefined})
    const paused=await capture('surface-paused');await api('advanceBy',.5)
    assert.equal(delta(paused,await capture('surface-pause-held')),0)
    const restored=await api('restoreContext');assert.equal(restored.modules.modules[0].inspection.surfaceMaterialLoaded,true);await capture('surface-restored')
    const retired=await api('dispose');assert.equal(retired.lifecycle.activeRuntimeCount,0)
    for(const shot of ['floor','architecture']){
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=faultline&auto=off&reviewFps=4&faultlineShot=${shot}`)
      await page.waitForFunction(()=>window.__faultline);await api('prepare');await capture(`surface-${shot}`);await api('dispose')
    }
    assert.equal(errors.length,0,errors.join('\n'))
    await writeFile(join(output,'surface-results.json'),JSON.stringify({initial:status,restored,errors,checks:['source material acquired','palette response rendered','exact pause pixels','context restoration','resource disposal','floor and rear-wall close-ups']},null,2))
    console.log('FAULTLINE Rock_big material checks passed')
  } else if(process.argv.includes('--refinement')) {
    const defaults=JSON.parse(status.authored).values
    const restore=()=>api('setParameters',Object.fromEntries(Object.entries(defaults).filter(([k])=>k.startsWith('faultline-')).map(([k,v])=>[k.slice(10),v])))
    const inspection=()=>status.modules.modules[0].inspection
    const navigation=async(quality='high',shot='')=>{
      const retired=await api('dispose');assert.equal(retired.lifecycle.activeRuntimeCount,0);assert.equal(retired.lifecycle.activeAnimationFrameCount,0);assert.equal(retired.lifecycle.activeWebGLContextCount,0)
      checks.push({name:'native activation disposed all owned lifecycle resources'})
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=faultline&auto=off&reviewFps=4&quality=${quality}${shot?`&faultlineShot=${shot}`:''}`)
      await page.waitForFunction(()=>window.__faultline)
      status=await api('prepare');assert.equal(inspection().groundPlates,34);assert.equal(inspection().stageFoundation,false)
    }
    const shot=async name=>{const pixels=await capture(name);await writeFile(join(output,`${name}-status.json`),JSON.stringify(await api('status'),null,2));console.log('Captured',name);return pixels}
    const original=status
    if(process.argv.includes('--states-only')){
      await restore();await api('setParameters',{'camera-motion':false,pattern:'reconstruction',reactivity:0})
      await api('setMusic',{active:true,bpm:150,energy:0,bass:0,high:0,build:0,event:undefined})
      await api('seek',100);status=await api('seek',5)
      assert(inspection().phase%1>.93&&inspection().phase%1<.995)
      await shot('02-reconstructed');await shot('12-reconstruction')
      await api('setParameters',{pattern:'rupture',reactivity:.7});await api('advanceBy',2)
      await api('setMusic',{energy:.85,bass:.9,build:.65,event:'drop',eventId:9301},.1);await api('advanceBy',.5)
      status=await api('status');assert.equal(inspection().weights[0],1);await shot('03-active-rupture')
      await api('setParameters',{'fracture-spread':1,shockwave:1,motion:1,'fragment-rotation':1,reactivity:1})
      await api('setMusic',{energy:1,bass:1,build:1,event:undefined});await api('advanceBy',1.5)
      await api('setMusic',{event:'drop',eventId:9302},.1);await api('advanceBy',.5)
      status=await api('status');assert.equal(inspection().pressure,1);await shot('04-maximum-floor-displacement')
      await api('setParameters',{pattern:'fault-wave','fracture-spread':.6,shockwave:.55,motion:.75,'fragment-rotation':.22,reactivity:.7})
      await api('advanceBy',2);status=await api('status');assert.equal(inspection().weights[8],1);await shot('11-active-fault-wave')
      await api('setParameters',{bloom:0});const energy=await shot('09-bloom-disabled')
      await api('setParameters',{emission:0});different('settled fracture energy without bloom',energy,await shot('10-emission-disabled'))
      assert.equal(errors.length,0,errors.join('\n'))
      await writeFile(join(output,'state-results.json'),JSON.stringify({checks,errors},null,2));await api('dispose')
      console.log('FAULTLINE settled state captures passed')
    }else{
    if(process.argv.includes('--resume-inspection')){
      const baseline=await sharp(join(output,'unlit-pattern-rupture.png')).removeAlpha().raw().toBuffer()
      for(const pattern of ['seismic','collapse','fragment','reconstruction','aftershock','shear','suspension','fault-wave','lockstep'])different(`${pattern} has a physical route with emission off`,baseline,await sharp(join(output,`unlit-pattern-${pattern}.png`)).removeAlpha().raw().toBuffer())
      different('visible fracture energy independent of bloom',await sharp(join(output,'09-bloom-disabled.png')).removeAlpha().raw().toBuffer(),await sharp(join(output,'10-emission-disabled.png')).removeAlpha().raw().toBuffer())
    }else{
    await shot('01-hero')
    assert.equal(inspection().stageFoundation,false);assert.equal(inspection().groundPlates,34)
    await api('setParameters',{'camera-motion':false,emission:0,bloom:0})
    await api('setMusic',{active:true,bpm:150,energy:.65,bass:.75,build:.35})
    let rupture
    for(const pattern of ['rupture','seismic','collapse','fragment','reconstruction','aftershock','shear','suspension','fault-wave','lockstep']){
      await api('setParameters',{pattern});await api('advanceBy',.8)
      const pixels=await shot(`unlit-pattern-${pattern}`)
      if(pattern==='rupture')rupture=pixels;else different(`${pattern} has a physical route with emission off`,rupture,pixels)
    }
    await restore();await api('setParameters',{'camera-motion':false,pattern:'reconstruction'})
    await api('setMusic',{active:true,bpm:150,energy:0,bass:0,high:0,build:0,event:undefined})
    await api('seek',100);await api('seek',4.06)
    await shot('02-reconstructed');await shot('12-reconstruction')
    await api('setParameters',{pattern:'rupture'})
    await api('setMusic',{energy:.85,bass:.9,build:.65,event:'drop',eventId:9001},.1);await api('advanceBy',.4)
    await shot('03-active-rupture')
    await api('setParameters',{'fracture-spread':1,shockwave:1,motion:1,'fragment-rotation':1})
    await api('setMusic',{energy:1,bass:1,build:1,event:'drop',eventId:9002},.1);await api('advanceBy',.3)
    await shot('04-maximum-floor-displacement')
    await api('setParameters',{pattern:'fault-wave','fracture-spread':.6,shockwave:.55,motion:.75,'fragment-rotation':.22});await api('advanceBy',.8)
    await shot('11-active-fault-wave')
    await api('setParameters',{bloom:0});const lit=await shot('09-bloom-disabled')
    await api('setParameters',{emission:0});different('visible fracture energy independent of bloom',lit,await shot('10-emission-disabled'))
    }
    for(const [name,view] of [['05-oblique-cavity','oblique'],['06-floor-close','floor'],['07-direct-grounding','grounding'],['08-architecture-close','architecture']]){
      await navigation('high',view);await api('setParameters',{'camera-motion':false,bloom:0})
      await shot(name)
    }
    const budgets={high:original}
    for(const quality of ['medium','low']){await navigation(quality);budgets[quality]=status;await shot(quality==='medium'?'13-medium':'14-low')}
    await navigation()
    for(const [text,font] of [['A','anton'],['A LONG ARTIST NAME 2026','anton'],['Bass 2026!','stageless'],['','anton']]){
      await api('setParameters',{text,font});await api('advanceBy',.15)
      const next=await api('status');assert(next.camera.position.every(Number.isFinite));checks.push({name:`editable text ${text||'empty'} / ${font}`})
    }
    for(const layout of ['unified','depth','offset','sequential','orbit']){
      await api('setParameters',{text:'STAGELESS STUDIO',font:'anton',layout});await api('advanceBy',.15);await shot(`layout-${layout}`)
    }
    await restore();await api('advanceBy',.15)
    for(const name of ['background','structural','primary','secondary','accent']){
      const before=await capture(`palette-${name}-before`);await api('setParameters',{[name]:[.9,.22,.08,1]})
      different(`independent palette ${name}`,before,await capture(`palette-${name}`),.001)
      await api('setParameters',{[name]:defaults[`faultline-${name}`]})
    }
    await api('setParameters',{'camera-motion':true,'camera-amount':0})
    await api('setMusic',{active:true,bpm:150,energy:.8,bass:.8,build:.6})
    const camera=(await api('advanceBy',.5)).camera;assert.deepEqual((await api('advanceBy',.5)).camera.position,camera.position)
    checks.push({name:'Camera Amount zero restores stable authored framing'})
    await api('setParameters',{'camera-motion':false})
    await api('seek',100);const seekA=await api('seek',2);await api('seek',100);const seekB=await api('seek',2)
    assert.equal(seekA.modules.modules[0].inspection.floorPoseHash,seekB.modules.modules[0].inspection.floorPoseHash)
    checks.push({name:'repeated seek restores identical structural transforms'})
    await api('setMusic',{paused:true,event:undefined});const paused=await capture('paused');await api('advanceBy',.5)
    assert.equal(delta(paused,await capture('pause-held')),0);checks.push({name:'pause freezes new floor, glyph support, seam energy and camera'})
    await api('setMusic',{paused:false});await api('advanceBy',.25)
    await api('setMusic',{active:false});assert.equal((await api('status')).modules.modules[0].inspection.phase,.18)
    checks.push({name:'resume and stop preserve transport authority'})
    await page.setViewportSize({width:540,height:960});await api('resize',540,960);await shot('mobile-portrait')
    const restored=await api('restoreContext');assert.equal(restored.modules.modules[0].inspection.groundPlates,34);await shot('context-restored')
    checks.push({name:'context restoration rebuilt all floor resources'})
    const retired=await api('dispose');assert.equal(retired.lifecycle.activeRuntimeCount,0)
    assert.equal(errors.length,0,errors.join('\n'))
    await writeFile(join(output,'refinement-results.json'),JSON.stringify({checks,errors,budgets,renderer:'Production CinemaRuntime in Chromium SwiftShader; inspection shots use test-only authored cameras through the shared CameraRuntime.'},null,2))
    console.log(`FAULTLINE refinement: ${checks.length} checks passed`)
    }
  } else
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
    assert.deepEqual(restored.modules.modules[0].inspection.requiredAssetIds,['cinema2-faultline-rock-big'])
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
