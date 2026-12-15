/* global window */
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const output='artifacts/accelerator-repair'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal','--autoplay-policy=no-user-gesture-required']})
const report={passed:[],errors:[],measurements:[]}
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 page.on('pageerror',e=>report.errors.push(e.message))
 const api=(method,value)=>page.evaluate(([m,v])=>window.acceleratorReview[m](v),[method,value])
 const set=(name,value)=>page.evaluate(([n,v])=>window.acceleratorReview.set(n,v),[name,value])
 const capture=async name=>writeFile(`${output}/${name}.png`,Buffer.from((await api('capture')).split(',')[1],'base64'))
 const state=()=>api('snapshot'),inspect=async()=>(await state()).modules.modules[0].inspection
 const ready=async()=>{for(let i=0;i<180;i++){if((await inspect()).renderReady)return;await api('draw');await page.waitForTimeout(50)}throw Error(JSON.stringify(await state()))}
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-accelerator.html?quality=${process.env.ACCELERATOR_LOW?'low':'high'}`)
 await page.waitForFunction(()=>window.acceleratorReview)
 await ready();await set('camera-movement',0);await api('seek',.4);await capture(process.env.ACCELERATOR_BASELINE?'baseline-active':'hero')
 if(process.env.ACCELERATOR_LOW){
  assert((await inspect()).melodicAvailable);assert((await inspect()).cartridges>0);await capture('low-quality');report.passed.push('Low quality retains the melodic mechanism')
 }else if(process.env.ACCELERATOR_BASELINE){
  report.active=await inspect();await api('seek',3.5);report.afterRelease=await inspect();await capture('baseline-released')
  await api('transport',{paused:true,analysisActive:false});report.paused=await inspect()
 }else{

  const pass=name=>{report.passed.push(name);console.log(`PASS ${name}`)}
  const pixels=async()=>sharp(Buffer.from((await api('capture')).split(',')[1],'base64')).removeAlpha().raw().toBuffer()
  const difference=(a,b)=>{let sum=0;assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
  const initial=await inspect();assert(initial.melodicAvailable);assert(initial.noteStates.some(n=>n.id==='short'&&n.active));assert(initial.noteStates.find(n=>n.id==='held').length>initial.noteStates.find(n=>n.id==='short').length*5)
  const lit=await pixels();await set('master-intensity',0);assert(difference(lit,await pixels())>.01);await set('master-intensity',.85)
  pass('Shared notes become visible cartridges, with duration and hard intensity authority')
  await api('seek',3.5);const transit=await inspect(),released=transit.noteStates.find(n=>n.id==='short');assert.equal(released.state,'transit');assert.equal(released.active,false);await capture('released-in-flight')
  await api('advance',.4);assert((await inspect()).noteStates.find(n=>n.id==='short').z<released.z)
  await api('transport',{paused:true,analysisActive:false});const held=await inspect();await api('advance',.5);assert.deepEqual((await inspect()).noteStates,held.noteStates)
  await api('seek',1.5);assert((await inspect()).noteStates.some(n=>n.id==='held'&&n.active));await capture('paused-seek')
  await api('seek',5.5);assert((await inspect()).noteStates.find(n=>n.id==='short').arriving)
  await api('seek',9);assert.equal((await inspect()).cartridges,0)
  pass('Released notes travel to real arrivals; pause, seek reconstruction and cleanup work')
  await api('seek',.4);const fixed=JSON.stringify((await inspect()).noteStates)
  for(const value of ['throughput','sequential-ignition','convergence','reverse-surge','split-bank','aperture-lock']){await set('pattern',value);assert.equal(JSON.stringify((await inspect()).noteStates),fixed)}
  await set('bpm-sync',false);await api('transport',{bpm:180});assert.equal(JSON.stringify((await inspect()).noteStates),fixed)
  pass('All six architectural patterns and BPM changes preserve pitch, timing and identity')
  await set('camera-mode','rail');await set('camera-movement',.65);await api('transport',{paused:false,analysisActive:true});await api('advance',.3);await capture('rail-side')
  await set('camera-mode','terminal');await api('advance',.4);await capture('terminal')
  await set('camera-mode','hero');await set('camera-movement',0)
  const analyzed=await api('transcribe');assert(analyzed.notes.length>0);report.measurements.push({generatedPcmDetectedNotes:analyzed.notes.length,pitches:[...new Set(analyzed.notes.map(n=>n.midi))]})
  await api('seek',.75);const detected=await inspect();assert(detected.melodicAvailable);assert(detected.noteStates.some(n=>n.active));await capture('actual-detection')
  pass('Bundled melodic worker detects generated audio and drives the production scene')
  await api('source','different-track');assert.equal((await inspect()).cartridges,0);await capture('idle')
  await api('reenter');await ready();assert.equal((await inspect()).cartridges,0);assert.equal((await state()).modules.failedModuleCount,0)
  assert.equal((await api('dispose')).activeLeaseCount,0)
  pass('Source change, idle world, re-entry and resource teardown')
  // Verify the actual loaded-file scheduling path, not only synthetic canonical note publications.
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-accelerator-loaded.html`)
  await page.waitForFunction(()=>window.acceleratorLoaded)
  await page.evaluate(()=>window.acceleratorLoaded.load())
  await page.waitForFunction(()=>['complete','partial','failed','unavailable'].includes(window.acceleratorLoaded.snapshot().melodic.status),{},{timeout:90000})
  const loaded=await page.evaluate(()=>window.acceleratorLoaded.snapshot());assert(['complete','partial'].includes(loaded.melodic.status),JSON.stringify({base:loaded.base,status:loaded.melodic.status,error:loaded.melodic.error}));assert(loaded.melodic.result.notes.length>0)
  await page.evaluate(()=>window.acceleratorLoaded.seek(.75));await page.waitForFunction(()=>window.acceleratorLoaded.snapshot().modules?.modules[0]?.inspection?.cartridges>0,{},{timeout:10000})
  await page.evaluate(()=>window.acceleratorLoaded.play());await page.waitForFunction(()=>window.acceleratorLoaded.snapshot().playing&&window.acceleratorLoaded.snapshot().modules?.modules[0]?.inspection?.noteStates?.some(n=>n.active),{},{timeout:10000})
  await page.screenshot({path:`${output}/loaded-file-playback.png`});await page.evaluate(()=>window.acceleratorLoaded.pause())
  pass('Loaded WAV → shared scheduler/worker → Audio Feature Bus → Cinema Stage → visible notes')
  assert.deepEqual(report.errors,[])

 }
 await writeFile(`${output}/${process.env.ACCELERATOR_LOW?'low-quality-report':process.env.ACCELERATOR_BASELINE?'baseline':'report'}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}catch(error){await writeFile(`${output}/failure.json`,JSON.stringify({...report,failure:String(error)},null,2));throw error}finally{await browser.close()}
