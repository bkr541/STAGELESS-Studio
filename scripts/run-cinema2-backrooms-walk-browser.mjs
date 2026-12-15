/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output='artifacts/backrooms/walk'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal']})
const report={frames:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:640,height:400}})
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
 const api=(method,...args)=>page.evaluate(([m,a])=>window.backroomsReview[m](...a),[method,args])
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5189'}/src/test/browser/cinema2-backrooms.html?walk`)
 await page.waitForFunction(()=>window.backroomsReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{},{timeout:60000})
 await api('set','camera-amount',1);await api('set','walk-speed',1.6)
 const fixtures=new Set(),tiles=[]
 for(let i=0;i<18;i++){
  await api('advance',5)
  const s=await api('snapshot'),c=s.camera,inspection=s.modules.modules[0].inspection
  fixtures.add(inspection.nearestFixture)
  assert.equal(s.modules.failedModuleCount,0);assert.equal(s.render.failedPassCount,0)
  const bytes=Buffer.from((await api('capture')).split(',')[1],'base64')
  await writeFile(`${output}/pov-${String(i).padStart(2,'0')}.png`,bytes)
  const pixels=await sharp(bytes).removeAlpha().raw().toBuffer();let visible=0
  for(let k=0;k<pixels.length;k+=3)if(Math.max(pixels[k],pixels[k+1],pixels[k+2])>30)visible++
  report.frames.push({position:c.position,target:c.target,pathDistance:c.pathDistance,pathLoopLength:c.pathLoopLength,nearestFixture:inspection.nearestFixture,visibleFraction:visible/(pixels.length/3)})
  tiles.push({input:await sharp(bytes).resize(320,200).toBuffer(),left:(i%4)*320,top:Math.floor(i/4)*200})
  if(c.pathDistance>c.pathLoopLength+2)break
 }
 assert(report.frames.at(-1).pathDistance>report.frames.at(-1).pathLoopLength,'Complete production-camera loop')
 assert(fixtures.size>=8,'Lighting follows the walker across fixture banks')
 assert(report.frames.every(f=>f.visibleFraction>.005),'Environment remains readable throughout the walk')
 assert(Math.max(...report.frames.map(f=>f.position[0]))>0,'Walk reaches the eastern hallway')
 await api('set','camera-motion',false);const held=(await api('snapshot')).camera.position
 await api('advance',.5);assert.deepEqual((await api('snapshot')).camera.position,held)
 await api('set','camera-motion',true);await api('advance',.5);assert.notDeepEqual((await api('snapshot')).camera.position,held)
 // Repeat one stop/resume during active playback, and verify that audio does not reset the tour.
 await api('music',{active:true,energy:.6});await api('advance',.5)
 await api('timing',{paused:true});await api('advance',.1);const paused=(await api('snapshot')).camera.position
 await api('advance',.4);assert.deepEqual((await api('snapshot')).camera.position,paused)
 await api('timing',{paused:false});await api('advance',.5);assert.notDeepEqual((await api('snapshot')).camera.position,paused)
 const beforeSeek=(await api('snapshot')).camera;await api('seek',1);await api('advance',.1)
 const afterSeek=(await api('snapshot')).camera;assert(afterSeek.pathDistance>=beforeSeek.pathDistance,'Seek retains walking progress')
 await sharp({create:{width:1280,height:Math.ceil(tiles.length/4)*200,channels:3,background:'#000'}}).composite(tiles).png().toFile(`${output}/contact-sheet.png`)
 const resources=await api('dispose');assert.equal(resources.activeLeaseCount,0);assert.deepEqual(report.errors,[])
 report.passed=['Complete automatic idle traversal','Lighting follows the POV','Readable rooms and hallways','Motion permission and playback pause/resume','Clean render and resource teardown']
 console.log(JSON.stringify({passed:report.passed,frames:report.frames.length,loopLength:report.frames.at(-1).pathLoopLength,fixtureBanks:fixtures.size}))
}finally{await writeFile(`${output}/report.json`,JSON.stringify(report,null,2));await browser.close()}
