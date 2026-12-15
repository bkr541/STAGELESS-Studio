/* global window, document */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const output='artifacts/backrooms'
const reportPath=`${output}/${process.env.BACKROOMS_INSPECTOR_ONLY==='1'?`asset-decode-${process.env.BACKROOMS_QUALITY??'high'}`:'report'}.json`
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal']})
const report={passed:[],measurements:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:1000,height:650}})
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
 const api=(method,value)=>page.evaluate(([m,v])=>window.backroomsReview[m](v),[method,value])
 const set=(name,value)=>page.evaluate(([n,v])=>window.backroomsReview.set(n,v),[name,value])
 const snapshot=()=>api('snapshot'),advance=seconds=>api('advance',seconds)
 const inspect=async()=>(await snapshot()).modules.modules[0].inspection
 const ready=()=>page.waitForFunction(()=>window.backroomsReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{},{timeout:60000})
 const pixels=async()=>sharp(Buffer.from((await api('capture')).split(',')[1],'base64')).removeAlpha().raw().toBuffer()
 const difference=(a,b)=>{assert.equal(a.length,b.length);let n=0;for(let i=0;i<a.length;i++)n+=Math.abs(a[i]-b[i]);return n/a.length}
 const capture=async name=>writeFile(`${output}/${name}.png`,Buffer.from((await api('capture')).split(',')[1],'base64'))
 const pass=name=>{report.passed.push(name);console.log(`PASS ${name}`)}
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-backrooms.html?quality=${process.env.BACKROOMS_QUALITY??'high'}`)
 await ready();await set('camera-motion',false);await advance(.2)
 await capture('default')
 if(process.env.BACKROOMS_INSPECTOR_ONLY==='1'){
  await set('auto-performance',true);await api('music',{energy:.95,build:.9});await advance(1.2);assert.equal((await inspect()).patternControlsAutomatic,true);assert.equal(JSON.parse((await snapshot()).saved).values['backrooms-reactivity'],.75);await set('auto-performance',false);await capture('final');pass('Final gain exemption and baseline rendering')
 }else if(process.env.BACKROOMS_PREVIEW==='1'){
  console.log(JSON.stringify(await snapshot()));
  for(const pattern of ['corridor-chase','breach','cold-search','emergency-run']){await set('pattern',pattern);await advance(.6);await capture(pattern)}
 }else{
 const base=await pixels();let dark=0,visible=0
 for(let i=0;i<base.length;i+=3){const v=Math.max(base[i],base[i+1],base[i+2]);if(v<30)dark++;if(v>45)visible++}
 report.measurements.push({darkFraction:dark/(base.length/3),visibleFraction:visible/(base.length/3)})
 assert(dark/(base.length/3)>.5,'Predominantly dark environment');assert(visible/(base.length/3)>.01,'Actual illuminated environment visible')
 await set('intensity',0);const blackout=await pixels();assert(difference(base,blackout)>.3);await set('intensity',.72)
 pass('Original environment visible; selective darkness and hard master blackout')
 const definitions=(await snapshot()).definitions,defaults=Object.fromEntries(definitions.map(d=>[d.id.replace('backrooms-',''),d.defaultValue]))
 await api('timing',{paused:true});await advance(.1)
 await set('pattern','breach')
 for(const name of ['intensity','coverage','light-reach','light-spill','bloom','finish']){
  const d=definitions.find(d=>d.id===`backrooms-${name}`)
  await set(name,d.min);const a=await pixels();await set(name,d.defaultValue);const normal=await pixels();await set(name,d.max);const b=await pixels()
  const change=difference(a,b);report.measurements.push({control:name,change,normal:difference(a,normal)});assert(change>.003,`${name} visibly changes its output (${change})`);await set(name,d.defaultValue)
 }
 pass('Primary controls and effects minimum/default/maximum')
 const signatures=[]
 for(const {value}of definitions.find(d=>d.id==='backrooms-pattern').options){
  await set('pattern',value);const p=await pixels();assert(signatures.every(a=>difference(a,p)>.01),`${value} has its own lighting composition`);signatures.push(p);await capture(`pattern-${value}`)
 }
 pass('Eight distinct native pattern images')
 for(const [role,pattern]of [['primary','breach'],['secondary','emergency-run'],['accent','cold-search'],['background','breach']]){
  await set('pattern',pattern);const a=await pixels();await set(role,[.9,.05,.2,1]);const change=difference(a,await pixels());report.measurements.push({palette:role,change});assert(change>.003);await set(role,defaults[role])
 }
 pass('Independent fluorescent, emergency, cold-search and background palette consumers')
 await set('pattern','corridor-chase');await api('timing',{paused:false});await api('music',{energy:.15,bass:.05,high:.05});await advance(.3)
 const quiet=await pixels();await api('music',{energy:.95,bass:1,high:.9,build:.9});await advance(.4);const energetic=await pixels();assert(difference(quiet,energetic)>.1)
 await api('event','snare');await advance(.12);assert(difference(energetic,await pixels())>.01)
 await api('event','drop');await advance(.2);await capture('audio-drop')
 pass('Shared Audio Intelligence energy, bass, build, snare and drop change the production canvas')
 const rate=async(sync,bpm)=>{await set('bpm-sync',sync);await api('timing',{sync:true,bpm});await advance(.1);const a=(await inspect()).phase;await advance(.5);return (await inspect()).phase-a}
 const locked=await rate(true,180),free=await rate(false,180);assert(locked>free*1.5)
 await set('animation-rate',.25);const a=(await inspect()).phase;await advance(.3);const slow=(await inspect()).phase-a;await set('animation-rate',2);const b=(await inspect()).phase;await advance(.3);assert((await inspect()).phase-b>slow*3);await set('animation-rate',1)
 await set('reactivity',0);const unreactive=await pixels();await set('reactivity',1);assert(difference(unreactive,await pixels())>.003);await set('reactivity',.75)
 pass('BPM Sync, Animation Rate and Music Reactivity have real consumers')
 await api('timing',{bpm:120,sync:true});await set('bpm-sync',true);await set('pattern-change',true);await set('trigger','snare');await set('pattern','cold-search')
 await api('event','snare');await advance(.14);const triggered=(await inspect()).basePattern;assert.notEqual(triggered,'cold-search');await advance(.04);assert.equal((await inspect()).basePattern,triggered)
 await set('pattern','fault-line');assert.equal((await inspect()).basePattern,'fault-line');await advance(.04);assert.equal((await inspect()).basePattern,'fault-line');assert.equal(JSON.parse((await snapshot()).saved).values['backrooms-pattern-change'],true)
 await api('event','snare');await advance(.14);assert.notEqual((await inspect()).basePattern,'fault-line');await set('pattern-change',false)
 pass('Fresh triggers advance once; immediate manual base preserves Pattern Change')
 await api('timing',{paused:true});await advance(.05);const held=(await inspect()).phase;const pauseImage=await pixels();await advance(.3);assert.equal((await inspect()).phase,held);assert(difference(pauseImage,await pixels())<.1)
 await api('timing',{paused:false});await advance(.2);assert((await inspect()).phase>held)
 await api('seek',20);await advance(.1);await api('seek',0);await advance(.1);await api('music',{trackId:'backrooms-second-track',energy:.7});await advance(.2)
 pass('Pause/resume, seek, loop and track change')
 await set('camera-motion',true);await set('camera-amount',0);const fixed=(await snapshot()).camera.position;await advance(.5);assert.deepEqual((await snapshot()).camera.position,fixed)
 await set('camera-amount',1);await advance(.5);assert.notDeepEqual((await snapshot()).camera.position,fixed);await set('camera-motion',false)
 pass('Bounded shared camera with hard motion permission')
 const saved=JSON.parse((await snapshot()).saved).values
 await set('auto-performance',true);await api('music',{energy:.95,bass:.9,build:.9});await advance(1.2)
 const automatic=await snapshot();assert.equal((await inspect()).patternControlsAutomatic,true)
 for(const [key,value]of Object.entries(saved))if(key!=='backrooms-auto-performance')assert.deepEqual(JSON.parse(automatic.saved).values[key],value)
 assert(automatic.live.some(t=>t.parameterId==='backrooms-animation-rate'&&t.value>saved['backrooms-animation-rate']))
 await api('showInspector',true);await page.waitForTimeout(400)
 await page.evaluate(()=>{for(const b of document.querySelectorAll('#backrooms-inspector button[aria-expanded="false"]'))if(!b.closest('[data-cinema2-control-id]'))b.click()})
 await page.waitForTimeout(400)
 const row=page.locator('[data-cinema2-control-id="backrooms-animation-rate"]');assert(await row.locator('input').isDisabled())
 const height=(await row.boundingBox()).height,group=await page.locator('#backrooms-inspector').evaluate(el=>el.scrollHeight)
 assert(await page.locator('#backrooms-inspector [data-live-mark]').count()>0)
 assert.equal(await page.locator('[data-cinema2-control-id="backrooms-bpm-sync"] button').isDisabled(),false)
 const lockedState=(await snapshot()).saved;await row.locator('input').evaluate(el=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal((await snapshot()).saved,lockedState)
 await capture('inspector-auto');await set('auto-performance',false);await page.waitForTimeout(400);assert.equal(await row.locator('input').isDisabled(),false);assert(Math.abs((await row.boundingBox()).height-height)<.1);assert(Math.abs(await page.locator('#backrooms-inspector').evaluate(el=>el.scrollHeight)-group)<.1);await api('showInspector',false)
 pass('Auto Performance effective policy, saved-state authority, Inspector lock/live markers and no layout shift')
 await set('auto-performance',true);await api('event','drop');await advance(.25);assert.equal((await inspect()).activePattern,'breach')
 await api('music',{energy:.5,bass:.4,high:.4,build:0,event:null,sectionType:'verse'});await advance(5);assert.equal((await inspect()).activePattern,(await inspect()).basePattern)
 await api('music',{energy:0,bass:0,high:0,build:0,vocal:0,event:null,sectionType:'breakdown'});await advance(2);assert((await snapshot()).mood.silence>.7);assert.equal((await inspect()).effectivePatternChange,false)
 await api('event','drop');await advance(.25);assert((await snapshot()).mood.silence<.5)
 pass('Temporary drop override restores base; shared silence holds the show and drop releases it')
 await set('auto-performance',false);await api('music',{active:false});await set('pattern','breach')
 for(const [width,height]of [[450,800],[800,800],[1200,450]]){await page.setViewportSize({width,height});await advance(.1);await capture(`aspect-${width}x${height}`)}
 await api('restart');await ready();await advance(.2)
 const status=await snapshot();assert.equal(status.modules.failedModuleCount,0);assert.equal(status.effects.failedEffectCount,0);assert.equal(status.render.failedPassCount,0)
 await page.setViewportSize({width:1600,height:1000});await set('pattern','last-light');await advance(.2);await capture('final')
 const resources=await api('dispose');assert.equal(resources.activeLeaseCount,0);assert.deepEqual(report.errors,[])
 pass('Aspect ratios, re-entry, clean runtime and complete resource teardown')
 }
 await writeFile(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}catch(error){await writeFile(reportPath,JSON.stringify({...report,failure:String(error)},null,2));throw error}
finally{await browser.close()}
