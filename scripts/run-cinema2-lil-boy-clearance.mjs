/* global window, document */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import { Box3, Ray, Vector3 } from 'three'
const out='artifacts/lil-boy-clearance';await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal']})
const report={errors:[],frames:0,blocked:0,retreat:0,climb:0}
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))report.errors.push(m.text())})
 const api=(method,value)=>page.evaluate(([m,v])=>window.lilBoyReview[m](v),[method,value])
 const set=(name,value)=>page.evaluate(([n,v])=>window.lilBoyReview.set(n,v),[name,value])
 const state=async()=>(await api('snapshot')).modules.modules[0].inspection
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-lil-boy.html`)
 await page.waitForFunction(()=>window.lilBoyReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{}, {timeout:60000})
 await set('camera-motion',false);await set('motion-safety','full');await api('music',{energy:.7,bass:.6,high:.5});await api('advance',.1)
 for(const pattern of ['crossfire','siege','patrol']){
  await set('pattern',pattern)
  for(let i=0;i<50;i++){
   if(i%12===0)await api('event',i%24?'kick':'snare')
   await api('advance',.05);const s=await state();report.frames++
   if(s.clearance.offset[2]<-1)report.retreat++;if(s.clearance.mode==='climb'&&s.clearance.offset[1]>.25)report.climb++
   const box=new Box3(new Vector3().fromArray(s.clearance.bounds.min),new Vector3().fromArray(s.clearance.bounds.max))
   for(const l of s.lasers.slice(0,2).filter(l=>l.firing)){
    const origin=new Vector3().fromArray(l.origin),end=new Vector3().fromArray(l.target),direction=end.clone().sub(origin).normalize()
    const hit=new Ray(origin,direction).intersectBox(box,new Vector3())
    assert(!hit||origin.distanceTo(end)<origin.distanceTo(hit)-.001,'No side beam penetrates final moving hero bounds')
    if(l.blocked)report.blocked++
   }
  }
 }
 assert(report.retreat>10);assert(report.climb>0);report.clipTransitionCoverage='Focused unit case; GPU verifies every active side segment against final hero bounds'
 await api('timing',{paused:true});await api('advance',.1);const held=(await state()).clearance.offset;await api('advance',.3);assert.deepEqual((await state()).clearance.offset,held)
 await api('timing',{paused:false});await set('sentinel-lasers',false);await api('advance',3);assert(Math.abs((await state()).clearance.offset[2])<.01)
 await set('motion-safety','lockoff');await set('sentinel-lasers',true);await api('advance',.2);assert.deepEqual((await state()).clearance.offset,[0,0,0])
 await set('motion-safety','reduced');await set('pattern','crossfire');await api('advance',.4)
 for(const [width,height]of [[450,800],[1200,450],[1280,720]]){await page.setViewportSize({width,height});await api('advance',.1)}
 await set('sentinel-lasers',false);await api('advance',3)
 await page.evaluate(()=>{const chunks=[],recorder=new window.MediaRecorder(document.querySelector('canvas').captureStream(30),{mimeType:'video/webm;codecs=vp9'});const result=new Promise(resolve=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const reader=new window.FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new window.Blob(chunks,{type:'video/webm'}))}});window.lilBoyRecording={recorder,result};recorder.start()})
 await api('realtime',true);await page.waitForTimeout(300);await set('sentinel-lasers',true)
 await api('event','snare');await page.waitForTimeout(1800);await set('pattern','siege');await api('event','snare');await page.waitForTimeout(1800)
 report.image=`${out}/evasive-flight-${randomUUID()}.png`;await page.screenshot({path:report.image})
 await set('sentinel-lasers',false);await page.waitForTimeout(1700);await api('realtime',false)
 const video=await page.evaluate(async()=>{window.lilBoyRecording.recorder.stop();return await window.lilBoyRecording.result})
 report.video=`${out}/evasive-flight-${randomUUID()}.webm`;await writeFile(report.video,Buffer.from(video.split(',')[1],'base64'))
 const snapshot=await api('snapshot');assert.equal(snapshot.modules.failedModuleCount+snapshot.render.failedPassCount+snapshot.effects.failedEffectCount,0)
 assert.equal((await api('dispose')).activeLeaseCount,0);assert.deepEqual(report.errors,[])
 report.passed=true;await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}catch(error){await writeFile(`${out}/report.json`,JSON.stringify({...report,failure:String(error)},null,2));throw error}finally{await browser.close()}
