/* global window */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
import sharp from 'sharp'
const alignmentOnly=process.argv.includes('--alignment-only')
const out='artifacts/centrifuge';await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser;const report={checks:[],errors:[],tiers:[],timed:[]}
try{
 await server.listen();browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:960,height:540}})
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|CONTEXT_LOST_WEBGL/.test(m.text()))report.errors.push(m.text())})
 const base=`http://127.0.0.1:${server.httpServer.address().port}`,preset='drmvyz.cinema2.centrifuge'
 const api=(method,...args)=>page.evaluate(({method,args})=>window.__cinema2QualityReview[method](...args),{method,args})
 const status=d=>{assert.equal(d.runtime.phase,'running');assert.equal(d.modules.failedModuleCount,0,JSON.stringify(d.modules));assert.equal(d.glError,0);return d.modules.modules[0].inspection}
 const open=async(quality='high',sync=true)=>{
  await page.goto(`${base}/src/test/browser/cinema2-quality-review.html?preset=${preset}&quality=${quality}&mode=manual&release=1&bpm=72`)
  await page.waitForFunction(()=>window.__cinema2QualityReview);for(let i=0;i<8;i++){const d=await api('prepare');status(d);if(d.modules.modules[0]?.inspection?.state==='ready')break}
  await api('set','centrifuge-camera-enabled',false);await api('set','centrifuge-bpm-sync',sync)
 }
 const capture=async(name=null,stage='breakdown',frames=1,mode='none',explicit=null)=>{
  const r=await api('capture',stage,frames,mode,explicit);status(r.diagnostics)
  if(name)await writeFile(`${out}/${name}.png`,Buffer.from(r.png.split(',')[1],'base64'))
  return r
 }
 const pixels=r=>sharp(Buffer.from(r.png.split(',')[1],'base64')).removeAlpha().raw().toBuffer()
 const difference=(a,b)=>{assert.equal(a.length,b.length);let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
 const changed=async(name,a,b,min=.008)=>{const delta=difference(await pixels(a),await pixels(b));assert(delta>min,`${name}: no visible response (${delta})`);report.checks.push({name,meanPixelDifference:delta})}
 const set=(name,value)=>api('set',`centrifuge-${name}`,value)
 const inspection=async()=>status(await api('diagnostics'))
 await open();const initial=await capture('rest','idle');assert((await pixels(initial)).some(v=>v>180));assert.equal((await inspection()).rotorCount,3);assert.equal((await inspection()).invalidEmitterMeshes,0)
 const inv=await api('inventory');assert.equal(inv.patterns.length,6);assert.equal(inv.mediaSlots.length,0);assert.equal(inv.sharedTriggers.length,11)
 if(!alignmentOnly){
 await capture(null,'breakdown',2);await set('rotation-speed',0);await set('axis-movement',0);await api('pause',true)
 const patterns=[]
 for(const {value}of inv.patterns){await set('pattern',value);const r=await capture(`pattern-${value}`);patterns.push([value,r])}
 for(let i=0;i<patterns.length;i++)for(let j=0;j<i;j++)await changed(`${patterns[j][0]} / ${patterns[i][0]}`,patterns[j][1],patterns[i][1])
 const tiles=await Promise.all(patterns.map(async([,r])=>sharp(Buffer.from(r.png.split(',')[1],'base64')).resize(320,180).png().toBuffer()))
 await sharp({create:{width:960,height:360,channels:3,background:'#000'}}).composite(tiles.map((input,i)=>({input,left:i%3*320,top:Math.floor(i/3)*180}))).png().toFile(`${out}/patterns.png`)
 await set('pattern','counter-rotation');for(const [key,def]of [['master-intensity',1],['route-density',.55],['pulse-width',.45],['flicker',.12]]){
  await set(key,0);const low=await capture();await set(key,1);await changed(key,low,await capture());await set(key,def)
 }
 await set('energy-color',[1,.08,.03,1]);const warm=await capture();await set('energy-color',[112/255,235/255,195/255,1]);await changed('Energy Color (emitters and spill)',warm,await capture())
 console.log('PASS: six spatial programs and rendered lighting/palette controls.')
 }
 // Timed musical sequence: gradual alignment, release, no entire-drop restart.
 await api('pause',false);await set('rotation-speed',.45);await set('axis-movement',.55);await set('auto-performance',true)
 const before=(await inspection()).angles;await capture('align-start','build',1,null);const aligned=await capture('align-end','build',210,null)
 const alignedPose=aligned.diagnostics.modules.modules[0].inspection
 const angularError=a=>a.reduce((sum,v)=>sum+Math.abs(Math.atan2(Math.sin(v),Math.cos(v))),0)
 assert(angularError(alignedPose.angles)<angularError(before)*.15);assert(alignedPose.angles.every(a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.2))
 report.timed.push({name:'build alignment',before,after:alignedPose.angles,beat:alignedPose.beat})
 const saved=await api('saved');await capture('drop-hub','drop',1,'none',{trigger:'drop',kind:'drop',beat:64,id:9001})
 const count=(await inspection()).dropCount
 for(const [name,frames]of [['drop-inner',8],['drop-outer',16],['afterglow',30]]){const r=await capture(name,'drop',frames,'none');report.timed.push({name,...r.diagnostics.modules.modules[0].inspection})}
 assert.equal((await inspection()).dropCount,count,'Kicks and the ongoing drop must not restart the signature')
 assert.equal(await api('saved'),saved,'Auto Performance must not overwrite authored values')
 await api('pause',true);await set('drop-intensity',0);const noDrop=await capture();await set('drop-intensity',1);await changed('Drop Intensity',noDrop,await capture())
 await api('pause',false);await set('auto-performance',false);await set('master-intensity',0);const held=await inspection();await capture(null,'breakdown',12);assert.deepEqual((await inspection()).angles,held.angles)
 await set('master-intensity',1);await set('rotation-speed',0);const stopped=await inspection();await capture(null,'breakdown',12);assert.deepEqual((await inspection()).angles,stopped.angles)
 await set('rotation-speed',1);const rotate=await capture(null,'breakdown',15);assert.notDeepEqual(rotate.diagnostics.modules.modules[0].inspection.angles,stopped.angles)
 if(!alignmentOnly){await set('axis-movement',0);await capture(null,'breakdown',90);const neutral=(await inspection()).tilts;await set('axis-movement',1);await capture(null,'build',60,null);assert((await inspection()).tilts.some((v,i)=>Math.abs(v-neutral[i])>.02))}
 console.log('PASS: timed alignment/discharge, hard zero controls, independent spin and tilt.')
 if(!alignmentOnly){
 // All canonical triggers and manual edits use the existing event latch.
 let eventId=10000
 for(const trigger of inv.sharedTriggers){
  await set('pattern-change',false);await set('pattern','counter-rotation');await set('trigger',trigger);await capture();await set('pattern-change',true)
  const kind=trigger.startsWith('bar')?'bar':['kick','snare','downbeat','phrase','drop'].includes(trigger)?trigger:'beat'
  await capture(null,'breakdown',1,'none',{trigger,kind:null,beat:32,id:++eventId})
  const prior=(await inspection()).activePattern
  await capture(null,'breakdown',1,'none',{trigger,kind,beat:64,id:++eventId});const next=(await inspection()).activePattern;assert.notEqual(next,prior,trigger)
  await capture(null,'breakdown',1,'none',{trigger,kind,beat:64,id:eventId,replay:true});assert.equal((await inspection()).activePattern,next)
  await set('pattern','differential');await capture(null,'breakdown',1,'none',{trigger,kind,beat:64,id:eventId,replay:true});assert.equal((await inspection()).activePattern,'differential');assert.equal(JSON.parse(await api('saved')).values['centrifuge-pattern-change'],true)
 }
 report.checks.push({name:'all eleven triggers, deduplication and manual Pattern / Pattern Change authority'})
 await set('pattern-change',false);await api('pause',true);const pausePose=await inspection();await capture(null,'breakdown',5);assert.deepEqual((await inspection()).angles,pausePose.angles)
 await api('seek',0);await capture();assert((await inspection()).dropAges.every(age=>age<0))
 await api('recoverContext');status(await api('prepare'))
 for(const [w,h,name]of [[720,720,'stage-square'],[540,960,'output-portrait'],[1280,720,'output-wide']]){await page.setViewportSize({width:w,height:h});await api('resize',w,h);await capture(name,'idle')}
 // Independent camera permissions, including event zoom and lockoff.
 await page.setViewportSize({width:800,height:450});await api('resize',800,450);await set('camera-enabled',false);const locked=await capture(null,'breakdown',4)
 await set('zoom-on-kick',true);await capture(null,'breakdown',1,'none',{trigger:'kick',kind:'kick',beat:80,id:++eventId});const noMove=await api('diagnostics');assert.deepEqual(noMove.camera.camera.position,locked.diagnostics.camera.camera.position)
 await set('camera-enabled',true);await set('motion-safety','full');await set('camera-movement',1);await capture(null,'breakdown',12);const movingCamera=(await api('diagnostics')).camera.camera
 assert.notDeepEqual(movingCamera.position,noMove.camera.camera.position)
 await set('motion-safety','lockoff');await capture(null,'breakdown',4);const offCamera=(await api('diagnostics')).camera.camera;await capture(null,'breakdown',6);assert.deepEqual((await api('diagnostics')).camera.camera.position,offCamera.position)
 report.checks.push({name:'pause, seek, context recovery, Stage/Output aspect framing, camera hard permission/safety'})
 const authored=await api('saved');const retired=await api('switchPreset','drmvyz.cinema2.conduit','high');assert.equal(retired.runtime.phase,'disposed');await api('prepare')
 await api('switchPreset',preset,'high',authored);await api('prepare');assert.equal(await api('saved'),authored)
 for(const quality of ['low','medium','high']){
  await api('switchPreset',preset,quality);for(let i=0;i<8;i++){const d=await api('prepare');status(d);if(d.modules.modules[0].inspection.state==='ready')break}
  await capture(`quality-${quality}`,'idle');const d=await api('diagnostics');assert.equal(d.modules.modules[0].inspection.rotorCount,3);assert.equal(d.modules.modules[0].inspection.emitterMeshes,26)
  const timing=await api('playback',300,1200);report.tiers.push({quality,frames:timing.measuredFrames,meanFrameMs:timing.intervals.reduce((a,b)=>a+b,0)/Math.max(1,timing.intervals.length),meanCpuMs:timing.cpu.reduce((a,b)=>a+b,0)/Math.max(1,timing.cpu.length),gpuSupported:timing.gpuSupported,gpuBytes:d.modules.estimatedGpuBytes})
 }
 // A 72 BPM track versus reference 120 BPM, from identical fresh sessions.
 const rate=async sync=>{await open('low',sync);await capture(null,'breakdown',2);const start=(await inspection()).beat;await capture(null,'breakdown',15);return(await inspection()).beat-start}
 const synced=await rate(true),free=await rate(false);assert(free>synced*1.3);report.checks.push({name:'BPM Sync uses 72 BPM versus reference 120 BPM',synced,free})
 report.checks.push({name:'quality tiers preserve all ring/emitter identities; CONDUIT switching restores authored state'})
 // Proposed artwork is review evidence only. Publication waits for human acceptance.
 const artwork=await page.evaluate(async()=>{const {captureCinema2PresetArtwork}=await import('/src/components/vyzualz/react/captureCinema2PresetArtwork.ts');return captureCinema2PresetArtwork('drmvyz.cinema2.centrifuge')})
 await sharp(Buffer.from(artwork.split(',')[1],'base64')).webp({quality:88}).toFile(`${out}/proposed-artwork.webp`)
 }
 assert.deepEqual(report.errors,[]);console.log(`CENTRIFUGE passed ${report.checks.length} production checks; human visual acceptance and hardware/CAST review remain pending.`)
}finally{await writeFile(`${out}/${alignmentOnly?'alignment-review':'review'}.json`,JSON.stringify(report,null,2));await browser?.close();await server.close()}
