/* global window */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {chromium} from '@playwright/test'
import sharp from 'sharp'
const out='artifacts/lil-boy-input';await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal']});const report={passed:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))report.errors.push(m.text())})
 const api=(method,value)=>page.evaluate(([m,v])=>window.lilBoyReview[m](v),[method,value])
 const ready=()=>page.waitForFunction(()=>window.lilBoyReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{}, {timeout:60000})
 const state=async()=>(await api('snapshot')).modules.modules[0].inspection
 const pixels=async()=>sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
 const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)n+=Math.abs(a[i]-b[i]);return n/a.length}
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-lil-boy.html`);await ready()
 const old=JSON.parse((await api('snapshot')).saved);delete old.presetDefaultsVersion
 for(const [key,value]of Object.entries({background:[.2,.205,.215,1],body:[.72,.73,.75,1],trim:[.48,.5,.53,1],glow:[.92,.96,1,1],flame:[1,.98,.94,1]}))old.values[`lil-boy-${key}`]=value
 old.values['lil-boy-reflection']=.25;old.values['lil-boy-auto-performance']=false
 await api('restart',JSON.stringify(old));await ready();await api('advance',.2)
 const restored=JSON.parse((await api('snapshot')).saved);assert.equal(restored.presetDefaultsVersion,1);assert.deepEqual(restored.values['lil-boy-body'],[.17,.18,.2,1]);assert.deepEqual(restored.values['lil-boy-glow'],[1,.008,.025,1])
 const first=await pixels();let red=0;for(let i=0;i<first.length;i+=3)if(first[i]>100&&first[i]>first[i+1]*2&&first[i]>first[i+2]*2)red++
 assert(red>1000,'Restored launch renders actual red sources')
 assert.equal((await state()).performing,false);assert((await state()).lasers.every(l=>!l.visible&&!l.firing))
 const phase=(await state()).phase;await api('advance',1.2);assert.equal((await state()).phase,phase);assert(diff(first,await pixels())<.02,'No-input frame is static, including camera')
 report.passed.push('Actual saved white-stock launch restores charcoal/red; no-source image, clock and laser pools remain static')
 const custom={...old,presetDefaultsVersion:1};await api('restart',JSON.stringify(custom));await ready();await api('advance',.2);assert.deepEqual(JSON.parse((await api('snapshot')).saved).values['lil-boy-body'],[.72,.73,.75,1]);assert(diff(first,await pixels())>5)
 await api('restart',JSON.stringify(old));await ready();await api('advance',.1)
 report.passed.push('Versioned intentional white palette remains user-owned; legacy restore is idempotent')
 await api('music',{active:true,energy:.75,bass:.6,high:.5});await api('advance',.5);assert((await state()).performing);assert((await state()).phase>0)
 await api('event','snare');await api('advance',.2);assert((await state()).lasers.some(l=>l.firing));assert(diff(first,await pixels())>.1)
 report.passed.push('Real audio evidence starts character performance and musical laser firing')
 await api('timing',{paused:true});await api('advance',.2);const paused=(await state()).phase;assert((await state()).lasers.every(l=>!l.visible));await api('advance',.3);assert.equal((await state()).phase,paused)
 await api('timing',{paused:false});await api('advance',.3);assert((await state()).performing)
 await api('music',{active:false});await api('advance',.2);const stopped=await state(),stoppedImage=await pixels();await api('advance',.6);assert.equal((await state()).phase,stopped.phase);assert((await state()).lasers.every(l=>!l.visible));assert(diff(stoppedImage,await pixels())<.02)
 await api('music',{active:true,energy:0,bass:0,high:0,event:null});await api('advance',1.5);const quiet=await state(),quietImage=await pixels();await api('advance',.5);assert.equal((await state()).phase,quiet.phase);assert.equal((await state()).performing,false);assert((await state()).lasers.every(l=>!l.visible));assert(diff(quietImage,await pixels())<.03,'Armed silent input also holds camera and scene')
 report.passed.push('Pause, input removal and an armed zero-level input stop combat and all laser output')
 await api('music',{active:false});await api('advance',.2);report.image=`${out}/correct-launch-${randomUUID()}.png`;await page.screenshot({path:report.image})
 const s=await api('snapshot');assert.equal(s.modules.failedModuleCount+s.render.failedPassCount+s.effects.failedEffectCount,0);assert.equal((await api('dispose')).activeLeaseCount,0);assert.deepEqual(report.errors,[])
 report.redPixels=red;await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}catch(e){await writeFile(`${out}/report.json`,JSON.stringify({...report,failure:String(e)},null,2));throw e}finally{await browser.close()}
