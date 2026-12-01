/* global window, document */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const out='artifacts/lil-boy-finish';await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal']})
const report={passed:[],measurements:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:800,height:450}})
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))report.errors.push(m.text())})
 const api=(method,value)=>page.evaluate(([m,v])=>window.lilBoyReview[m](v),[method,value])
 const set=(name,value)=>page.evaluate(([n,v])=>window.lilBoyReview.set(n,v),[name,value])
 const pixels=async()=>sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
 const diff=(a,b)=>{let sum=0;assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
 const ready=()=>page.waitForFunction(()=>window.lilBoyReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{},{timeout:60000})
 const save=()=>JSON.parse((report.saved)).values
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-lil-boy.html`);await ready();await api('advance',.15)
 report.renderer=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)})
 await api('timing',{paused:true});await api('advance',.1);report.saved=(await api('snapshot')).saved
 const baseline=await pixels();let red=0,dark=0
 for(let i=0;i<baseline.length;i+=3){if(baseline[i]>100&&baseline[i]>baseline[i+1]*2&&baseline[i]>baseline[i+2]*1.6)red++;if(Math.max(baseline[i],baseline[i+1],baseline[i+2])<60)dark++}
 assert(red>150,`Visible red sources (${red})`);assert(dark/(baseline.length/3)>.6,'Predominantly dark neutral composition')
 report.measurements.push({redPixels:red,darkFraction:dark/(baseline.length/3)});report.passed.push('Dark graphite body, neutral backdrop and visible saturated red sources')
 const inspection=async()=>(await api('snapshot')).modules.modules[0].inspection
 const initial=await inspection();assert.equal(initial.sentinels.length,2);assert(initial.sentinels.every(s=>s.visible));assert(initial.sentinels[0].position[0]<-3&&initial.sentinels[1].position[0]>3)
 await set('sentinels-visible',false);const hidden=await pixels()
 const regionDiff=(a,b,left,right)=>{let sum=0,count=0;for(let y=0;y<450;y++)for(let x=left;x<right;x++)for(let c=0;c<3;c++){const i=(y*800+x)*3+c;sum+=Math.abs(a[i]-b[i]);count++}return sum/count}
 const leftChange=regionDiff(baseline,hidden,0,200),rightChange=regionDiff(baseline,hidden,600,800)
 assert(leftChange>.2&&rightChange>.2,`Both actual side silhouettes visible: ${leftChange}, ${rightChange}`)
 report.measurements.push({leftSentinelDifference:leftChange,rightSentinelDifference:rightChange})
 assert((await inspection()).sentinels.every(s=>!s.visible&&s.coreLevel===0));await set('sentinels-visible',true)
 for(const [control,low,normal,high]of [['sentinel-scale',.45,.6,.7],['sentinel-spread',3.45,3.75,3.95],['sentinel-lights',0,.75,1]]){
  await set(control,low);const a=await pixels();await set(control,normal);const b=await pixels();await set(control,high);const c=await pixels();const change=diff(a,c);assert(change>.01,`${control} changes the production canvas (${change})`);assert(diff(a,b)>.003);report.measurements.push({control,change});await set(control,normal)
 }
 await set('sentinel-motion',0);await api('timing',{paused:false});await api('advance',.3);const still=(await inspection()).sentinels.map(s=>s.hover);await api('advance',.4);assert.deepEqual((await inspection()).sentinels.map(s=>s.hover),still)
 await set('sentinel-motion',1);await api('advance',.3);const moving=(await inspection()).sentinels.map(s=>s.hover);await api('advance',.4);assert.notDeepEqual((await inspection()).sentinels.map(s=>s.hover),moving)
 await set('sentinel-motion',.6);await api('timing',{paused:true});await api('advance',.1)
 report.passed.push('Two visible side sentinels; visibility OFF; size, spacing and lights min/default/max; zero and full motion')
 const defaults=save()
 for(const [role,value]of [['body',[.7,.35,.1,1]],['trim',[.45,.3,.15,1]],['glow',[.02,.8,1,1]],['flame',[.1,.6,.9,1]],['background',[.2,.08,.03,1]]]){
  const before=await pixels();await set(role,value);const change=diff(before,await pixels());assert(change>.01,`${role} changes its material role (${change})`);report.measurements.push({palette:role,change});await set(role,defaults[`lil-boy-${role}`])
 }
 report.passed.push('All five palette roles independently affect their intended surfaces')
 for(const [control,normal]of [['eye-glow',.6],['panel-lights',.7],['pad-light',.7],['reflection',.12],['bloom',.26],['finish',.6]]){
  await set(control,0);const low=await pixels();await set(control,normal);const mid=await pixels();await set(control,1);const change=diff(low,await pixels());assert(change>.003,`${control} changes actual output (${change})`);report.measurements.push({control,change,normalDifference:diff(low,mid)});await set(control,normal)
 }
 report.passed.push('Red source controls, pad light, reflection, bloom and grade: off/default/maximum')
 await set('flame-length',.3);const short=await pixels();await set('flame-length',1.6);assert(diff(short,await pixels())>.05,'Metal thruster extension remains a real control');await set('flame-length',1)
 const frozen=await pixels();await api('advance',.3);assert(diff(frozen,await pixels())<.08,'Paused material grain and cone surfaces remain stable')
 await api('timing',{paused:false});await api('advance',.4);assert(diff(frozen,await pixels())>.1,'Original mechanical movement remains visible')
 report.passed.push('Metal nozzle extension, stable held surfaces and retained original motion')
 await api('music',{active:true});await api('timing',{paused:false})
 const findSalvo=async camera=>{for(let i=0;i<120;i++){const state=await inspection();if(state.lasers.some(l=>l.firing&&l.camera===camera)&&state.phase%1>.4&&state.phase%1<.65)return state;await api('advance',.08)}throw new Error(`Missing ${camera?'camera':'environment'} salvo`)}
 const aimed=await findSalvo(true);await api('timing',{paused:true});await api('advance',.05)
 const shots=await pixels();await set('sentinel-lasers',false);const noShots=await pixels();const laserChange=diff(shots,noShots);assert(laserChange>.02,`World lasers change actual canvas (${laserChange})`)
 assert((await inspection()).lasers.every(l=>!l.visible));await set('sentinel-lasers',true)
 for(const [name,lo,normal,hi]of [['laser-power',0,.75,1],['laser-width',.35,1,2]]){
  await set(name,lo);const low=await pixels();await set(name,normal);const normalPixels=await pixels();await set(name,hi);const change=diff(low,await pixels());assert(change>.01,`${name} changes visible beams (${change})`);assert(diff(low,normalPixels)>.003);report.measurements.push({control:name,change});await set(name,normal)
 }
 await set('auto-performance',true);await set('sentinel-lasers',false);await set('laser-power',0);await api('timing',{paused:false});await api('advance',.4)
 assert((await inspection()).lasers.every(l=>!l.visible&&l.power===0),'Auto Performance respects permission OFF and power zero')
 await set('sentinel-lasers',true);await api('advance',.3);assert((await inspection()).lasers.every(l=>!l.visible),'Auto keeps zero laser power off')
 await set('auto-performance',false);await set('laser-power',.75)
 const world=await findSalvo(false);assert(world.lasers.some(l=>l.firing&&!l.camera&&l.target[2]<4))
 await api('timing',{paused:true});await api('advance',.05);const held=await pixels();await api('advance',.3);assert(diff(held,await pixels())<.08,'Paused aim, rays and impacts hold')
 report.measurements.push({laserDifference:laserChange,cameraSalvo:aimed.lasers,environmentSalvo:world.lasers})
 report.passed.push('Camera-directed and environment salvos on real canvas, laser OFF, power/width min/default/max, Auto OFF/zero authority and paused rays')
 await page.setViewportSize({width:1280,height:720});await api('timing',{paused:false});await api('advance',.1)
 await page.evaluate(()=>{
  const chunks=[],recorder=new window.MediaRecorder(document.querySelector('canvas').captureStream(30),{mimeType:'video/webm;codecs=vp9'})
  const result=new Promise(resolve=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const reader=new window.FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new window.Blob(chunks,{type:'video/webm'}))}})
  window.lilBoyRecording={recorder,result};recorder.start()
 })
 for(let i=0;i<40;i++)await api('advance',.25)
 const recording=await page.evaluate(async()=>{window.lilBoyRecording.recorder.stop();return await window.lilBoyRecording.result})
 report.video=`${out}/lil-boy-laser-salvos-${randomUUID()}.webm`;await writeFile(report.video,Buffer.from(recording.split(',')[1],'base64'))
 for(const [width,height]of [[450,800],[1200,450],[800,450]]){await page.setViewportSize({width,height});await api('advance',.1)}
 await api('restart');await ready();await api('advance',.2)
 const status=await api('snapshot');assert.equal(status.modules.failedModuleCount,0);assert.equal(status.render.failedPassCount,0);assert.equal(status.effects.failedEffectCount,0)
 await page.setViewportSize({width:1920,height:1080});await api('advance',.15)
 report.image=`${out}/lil-boy-laser-salvos-${randomUUID()}.png`;await writeFile(report.image,Buffer.from((await api('capture')).split(',')[1],'base64'))
 const disposed=await api('dispose');assert.equal(disposed.activeLeaseCount,0);assert.deepEqual(report.errors,[])
 report.passed.push('Portrait/ultrawide, re-entry and clean renderer/resource lifecycle')
 delete report.saved;await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}catch(e){await writeFile(`${out}/report.json`,JSON.stringify({...report,failure:String(e)},null,2));throw e}
finally{await browser.close()}
