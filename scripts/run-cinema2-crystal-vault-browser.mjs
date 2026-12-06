/* global window */
// Production Cinema runtime + Inspector acceptance. Temporary visual evidence is ignored.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {chromium} from '@playwright/test'
const port=48100+process.pid%1000,out=path.resolve('artifacts/crystal-vault'),manual=process.argv.includes('--manual')
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:['ignore','pipe','pipe']})
let log='',browser;server.stdout.on('data',v=>log+=v);server.stderr.on('data',v=>log+=v)
const checks=[],captures=[]
try{
 await mkdir(out,{recursive:true});const url=`http://127.0.0.1:${port}/src/test/browser/cinema2-crystal-vault.html`
 for(let i=0;i<150;i++){if(server.exitCode!==null)throw Error(log);try{if((await fetch(url)).ok)break}catch{/* starting */}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,args:['--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist']})
 const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url)
 const api=(method,value)=>page.evaluate(([m,v])=>window.crystalVaultReview[m](v),[method,value])
 const set=(key,value)=>page.evaluate(([k,v])=>window.crystalVaultReview.set(k,v),[key,value])
 const state=async()=> (await api('snapshot')).modules.modules[0].inspection
 const ready=()=>page.waitForFunction(()=>window.crystalVaultReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{}, {timeout:90000})
 await ready()
 const capture=async(name,save=false)=>{const bytes=Buffer.from((await api('capture')).split(',')[1],'base64');if(save){await writeFile(path.join(out,`${name}.png`),bytes);captures.push(name)}return bytes}
 const raw=async bytes=>sharp(bytes).removeAlpha().raw().toBuffer()
 const difference=async(a,b)=>{const [x,y]=await Promise.all([raw(a),raw(b)]);assert.equal(x.length,y.length);let sum=0,changed=0;for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-y[i]);sum+=d;if(d>2)changed++}return{mean:sum/x.length,fraction:changed/x.length}}
 const changed=async(name,a,b,threshold=.025)=>{const d=await difference(a,b);assert(d.mean>threshold,`${name} has no visible response: ${JSON.stringify(d)}`);checks.push({name,...d});return d}
 const restore=async()=>{await api('restart');await ready();await set('camera-motion',false);await api('timing',{paused:true});await api('advance',.1)}
 await restore();const baseline=await capture('native-baseline',true)
 const definitions=(await api('snapshot')).definitions
 const sliders=definitions.filter(p=>['float','integer'].includes(p.type)&&p.min!==undefined&&!['crystal-vault-reactivity','crystal-vault-speed','crystal-vault-movement','crystal-vault-levitation','crystal-vault-camera-amount'].includes(p.id))
 for(const p of sliders){const key=p.id.replace('crystal-vault-','');await set(key,p.min);const low=await capture();await set(key,p.defaultValue);const middle=await capture();await set(key,p.max);const high=await capture();await changed(`control:${key}:min/max`,low,high);checks.push({name:`control:${key}:default`,minDefault:(await difference(low,middle)).mean,defaultMax:(await difference(middle,high)).mean});await set(key,p.defaultValue)}
 await set('intensity',0);const black=await raw(await capture('master-zero',true));assert(black.reduce((s,x)=>s+x,0)/black.length<1,'Master zero must black out the scene');await set('intensity',.8)
 await api('timing',{paused:false});await api('advance',3);await api('timing',{paused:true})
 const patternFrames=[]
 for(const p of definitions.find(p=>p.id==='crystal-vault-pattern').options){await set('pattern',p.value);patternFrames.push([p.value,await capture(`pattern-${p.value}`,true)]);assert.equal((await state()).activePattern,p.value)}
 for(let i=1;i<patternFrames.length;i++)await changed(`pattern:${patternFrames[i][0]}`,patternFrames[0][1],patternFrames[i][1])
 for(const p of definitions.filter(p=>p.type==='color')){const key=p.id.replace('crystal-vault-',''),paletteBase=await capture();await set(key,[1,.025,.075,1]);await changed(`palette:${key}`,paletteBase,await capture());await set(key,p.defaultValue)}
 await api('timing',{paused:false});await set('pattern','split-poles');await api('advance',.3)
 const before=await capture();await api('advance',3);await changed('native-motion',before,await capture())
 for(const key of ['movement','speed','levitation','camera-amount']){
  await set('movement',.8);await set('speed',1);await set('camera-motion',key==='camera-amount');await set(key,0);await api('advance',.2);const a=await capture();await api('advance',2);const b=await capture();
  if(key==='movement'||key==='speed')assert((await difference(a,b)).mean<.05,`${key} zero must freeze native motion`)
  await set(key,key==='levitation'?.25:key==='speed'?2:1);const c=await capture();await api('advance',2);await changed(`motion-control:${key}`,c,await capture());
  await set(key,definitions.find(p=>p.id===`crystal-vault-${key}`).defaultValue)
 }
 await set('camera-motion',false);await api('timing',{paused:true});const paused=await state();await api('advance',1);assert.equal((await state()).phase,paused.phase)
 await api('timing',{paused:false});await set('motion-safety','lockoff');await api('advance',.1);const lock=(await state()).phase;await api('advance',1);assert.equal((await state()).phase,lock);await set('motion-safety','full')
 await api('music',{active:true,energy:0});await api('timing',{bpm:240});await set('bpm-sync',true);await api('advance',.3);const sync0=(await state()).phase;await api('advance',2);const syncRate=(await state()).phase-sync0
 await set('bpm-sync',false);await api('advance',2);const free0=(await state()).phase;await api('advance',2);const freeRate=(await state()).phase-free0;assert(syncRate>freeRate*1.3,'BPM Sync must alter real motion rate');checks.push({name:'bpm-sync',syncRate,freeRate})
 await api('music',{active:false});await api('timing',{bpm:120});await restore()
 if(!manual){
  // Musical/authority/Inspector acceptance is extended after the static and manual gate.
 }
 for(const size of [{width:540,height:960},{width:960,height:960},{width:1920,height:800}]){await page.setViewportSize(size);await api('advance',.1);await capture(`aspect-${size.width}x${size.height}`,true);assert((await state()).renderReady)}
 await page.setViewportSize({width:1280,height:720});await api('restart');await ready();await capture('native-reentry',true)
 assert.equal((await api('snapshot')).modules.failedModuleCount,0);assert.deepEqual(errors,[])
 const resources=await api('dispose');assert.equal(resources.activeLeaseCount,0)
 await writeFile(path.join(out,manual?'manual-report.json':'report.json'),JSON.stringify({checks,captures,resources,errors},null,2))
 console.log(`CRYSTAL VAULT ${manual?'manual':'full'} acceptance: ${checks.length} checks passed`)
}finally{await browser?.close();server.kill()}
