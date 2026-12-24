/* global window, document */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const out='artifacts/optical-rework-v4';await fs.mkdir(`${out}/motion`,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5192,strictPort:false},logLevel:'error'});await server.listen()
const browser=await chromium.launch({headless:true,args:process.env.OPTICAL_SOFTWARE==='1'?['--enable-unsafe-swiftshader']:['--use-angle=metal']})
const report={passed:[],errors:[],approaches:[]}
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
 await page.goto(new URL('src/test/browser/cinema2-optical.html',server.resolvedUrls.local[0]).href)
 await page.waitForFunction(()=>window.opticalReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{}, {timeout:60000})
 const api=(m,v)=>page.evaluate(([m,v])=>window.opticalReview[m](v),[m,v])
 const set=(k,v)=>page.evaluate(([k,v])=>window.opticalReview.set(k,v),[k,v])
 const capture=async name=>{const png=await page.locator('canvas').screenshot();await fs.writeFile(`${out}/${name}.png`,png);return sharp(png).removeAlpha().raw().toBuffer()}
 const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)n+=Math.abs(a[i]-b[i]);return n/a.length}
 const inspect=async()=>(await api('snapshot')).modules.modules[0].inspection
 report.renderer=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
 await set('camera-motion',false);await capture('default-closed-platform')
 assert.equal((await inspect()).openingProgress[0],0)
 await set('motion-safety','full');await set('movement',1)
 const seen=new Set(),closedSeen=new Set()
 for(let frame=0;frame<84;frame++){
  await api('advance',.1);const state=await inspect()
  for(let i=0;i<10;i++){
   const opensAt=['blade-iris','hex-cascade','vault-rings','interlock-jaws'].includes(state.gateStyles[i])?12.5:8.5
   if(state.gateDistances[i]>opensAt)assert.equal(state.openingProgress[i],0,'Distant platform must remain fully shut')
   const d=state.gateDistances[i],o=state.openingProgress[i],style=state.gateStyles[i]
   if(d>opensAt&&d<opensAt+2.5&&!closedSeen.has(style)){await capture(`${style}-closed`);closedSeen.add(style)}
   if(d>0&&o>.25&&o<.7&&!seen.has(style)){await capture(`${style}-opening`);seen.add(style);report.approaches.push({style,distance:d,opening:o,edgeLights:state.edgeLightCount,fixtures:state.stripCount})}
  }
  await page.locator('canvas').screenshot({path:`${out}/motion/${String(frame).padStart(3,'0')}.png`})
 }
 assert.equal(seen.size,10,'Each different mechanism must be encountered on a real forward passage')
 const lighting=await inspect();assert.equal(lighting.edgeLightCount,228);assert.equal(lighting.surfaceLightCount,2736);assert.equal(lighting.structuralLightCount,176);assert.equal(lighting.mechanicalLeaves,166)
 report.passed.push('Six SHUTTER/TORSION variants and four authored levels; 228 edge lights, 2736 addressable surface segments, 176 structural lights, plus projecting and level fixtures')
 // Pause travel at an opening to verify user control, real surface light, and lockoff independently.
 for(let i=0;i<25;i++){const s=await inspect();if(s.openingProgress.some((o,i)=>o>.3&&o<.7&&s.gateDistances[i]>0))break;await api('advance',.1)}
 await set('movement',0);await set('aperture',0);const closed=await capture('travel-control-closed')
 await set('aperture',1);const open=await capture('travel-control-open');assert(diff(closed,open)>1)
 await set('light-spill',0);const dark=await capture('spill-off');await set('light-spill',1);const lit=await capture('spill-on');assert(diff(dark,lit)>.2)
 report.passed.push('Maximum travel control and shared surface lights affect actual geometry/materials')
 await set('light-spill',.38);await set('beam-glow',0);await set('bloom',0);await set('atmosphere',0);await capture('geometry-no-post-glow')
 await set('beam-glow',.28);await set('bloom',.34);await set('atmosphere',.16);await set('movement',.65)
 await api('music',{energy:.7,bass:.8});await api('advance',.5);await api('timing',{paused:true});await api('advance',.2);const paused=await capture('paused');await api('advance',1);assert(diff(paused,await capture('paused-held'))<.01)
 report.passed.push('Transport pause holds pose and pixels')
 await api('timing',{paused:false});await set('motion-safety','lockoff');await api('advance',.1);const lock=await inspect();await api('advance',1);assert.equal((await inspect()).travel,lock.travel);assert.deepEqual((await inspect()).gatePositions,lock.gatePositions)
 report.passed.push('Motion lockoff freezes forward travel and shutters')
 await page.setViewportSize({width:540,height:960});await api('advance',.2);await capture('portrait')
 report.final=await api('snapshot');assert.equal(report.final.modules.failedModuleCount,0);assert.deepEqual(report.errors,[])
 report.resources=await api('dispose');assert.equal(report.resources.activeLeaseCount,0)
 report.passed.push('Portrait resize and teardown: zero render errors or retained resource leases')
 await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,errors:report.errors,renderer:report.renderer},null,2))
}catch(e){report.failure=String(e);await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));throw e}finally{await browser.close();await server.close()}
