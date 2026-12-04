/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output='artifacts/brain-drain-review',errors=[],report={shots:[],music:[],errors}
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-angle=metal']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text())})
 const api=(method,value)=>page.evaluate(([m,v])=>window.brainDrainReview[m](v),[method,value])
 const set=(name,value)=>page.evaluate(([n,v])=>window.brainDrainReview.set(n,v),[name,value])
 const advance=seconds=>api('advance',seconds),snapshot=()=>api('snapshot')
 const capture=async name=>{await page.screenshot({path:`${output}/enhanced-${name}.png`});report.shots.push(name)}
 await page.goto(`${process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:5173'}/src/test/browser/cinema2-brain-drain.html`)
 await page.waitForFunction(()=>window.brainDrainReview?.snapshot().modules.modules[0]?.inspection?.renderReady,{},{timeout:60000})
 await set('camera-shot','hero');await advance(.2);await capture('hero')
 const material=(await snapshot()).modules.modules[0].inspection
 assert.deepEqual(material.surfacePalette,{titanium:'a8b4b8',gunmetal:'252c30',void:'030504'})
 assert(material.tubeTransmission>.3&&material.tubeTransmission<.8,'Tubes transmit light')
 assert.equal(material.sceneryObjects,0)
 assert.equal(material.hoseMount,'back')
 assert(material.hoseRoutes.every(route=>route.every(p=>p[2]<-.55)),'Every hose is rear-mounted')
 const pixels=await sharp(`${output}/enhanced-hero.png`).removeAlpha().raw().toBuffer()
 for(const i of [0,(1440-1)*3,1440*(900-1)*3,(1440*900-1)*3])assert.deepEqual([...pixels.subarray(i,i+3)],[0,0,0],'Pure-black backdrop')
 await set('camera-shot','orbit');await advance(6);await capture('orbit')
 await set('camera-shot','hero');await set('pattern','synaptic-cascade');await advance(.5);await capture('cables')
 await set('camera-shot','face');await advance(.2);await capture('face')
 assert((await snapshot()).camera.position[2]<3,'Face study reaches an actual close camera position')
 await set('camera-shot','music-directed');await set('auto-performance',true)
 const saved=(await snapshot()).saved
 const passage=async(name,options,seconds)=>{await api('music',options);await advance(seconds);const s=await snapshot();assert.equal(s.saved,saved);report.music.push({name,camera:s.camera,pattern:s.modules.modules[0].inspection.activePattern});return s.camera}
 const quiet=await passage('quiet',{energy:.08,bass:0,vocal:0,build:0,sectionType:'intro'},4)
 const groove=await passage('groove',{energy:.9,bass:.7,sectionType:'chorus'},6)
 const build=await passage('build',{energy:.7,build:.95,sectionType:'build'},6)
 const vocal=await passage('vocal',{energy:.08,bass:0,build:0,vocal:1,sectionType:'breakdown'},10)
 assert(Math.abs(groove.position[0]-quiet.position[0])>.5,'Music produces a three-quarter view')
 assert(build.position[2]<quiet.position[2]-2,'Build approaches the android')
 assert(vocal.position[2]<quiet.position[2]-2,'Quiet vocal passage produces an intimate view')
 assert(vocal.target[1]>quiet.target[1]+.6,'Close camera reframes toward the face')
 await api('music',{energy:.95,bass:.9,build:0,vocal:0,sectionType:'drop'});await api('event','drop');await advance(1.2)
 assert.equal((await snapshot()).modules.modules[0].inspection.activePattern,'reboot')
 await set('auto-performance',false);await set('movement',0);await advance(.2)
 const locked=(await snapshot()).modules.modules[0].inspection.jointPose
 await api('music',{energy:.1,bass:0,build:0,vocal:1});await advance(.5)
 assert((await snapshot()).modules.modules[0].inspection.jointPose.every((v,i)=>Math.abs(v-locked[i])<1e-9),'Zero movement holds the rig despite new audio')
 await set('movement',.8);await advance(.2);const relaxed=(await snapshot()).modules.modules[0].inspection
 await api('music',{energy:.9,bass:.9,vocal:0,build:.9,sectionType:'build'});await advance(.6)
 const expressive=(await snapshot()).modules.modules[0].inspection
 assert(expressive.jointPose.some((v,i)=>Math.abs(v-relaxed.jointPose[i])>.02),'Audio choreographs the physical humanoid')
 assert(expressive.reactorRadii.some((v,i)=>Math.abs(v-relaxed.reactorRadii[i])>.005),'Concentric reactor rings animate')
 const pausedBefore=(await snapshot()).camera
 await api('timing',{paused:true});await advance(.2);const paused=(await snapshot()).camera;await advance(.5)
 assert.deepEqual((await snapshot()).camera.position,paused.position,'Pause holds camera')
 assert(pausedBefore.position.every(Number.isFinite))
 await api('timing',{paused:false});await set('camera-motion',false);await advance(.3)
 const off=(await snapshot()).camera;await advance(.7);assert.deepEqual((await snapshot()).camera.position,off.position,'Camera Motion OFF holds the authored view')
 await set('camera-shot','hero');await api('music',{active:false});await advance(.2)
 await page.setViewportSize({width:720,height:1080});await advance(.1);assert((await snapshot()).camera.viewMatrix.every(Number.isFinite));await page.screenshot({path:`${output}/enhanced-portrait.png`})
 const resources=await api('dispose');assert.equal(resources.activeLeaseCount,0,'Disposal releases GPU resource leases')
 assert.deepEqual(errors,[])
 const tiles=await Promise.all(['hero','orbit','cables','face'].map(async(name,i)=>({input:await sharp(`${output}/enhanced-${name}.png`).resize(720,450).toBuffer(),left:i%2*720,top:Math.floor(i/2)*450})))
 await sharp({create:{width:1440,height:900,channels:3,background:'#000'}}).composite(tiles).png().toFile(`${output}/cinematic-review.png`)
 console.log('PASS four reference compositions, Audio Intelligence camera/Auto responses, saved-state protection, pause, motion permission, portrait and disposal')
}finally{await writeFile(`${output}/cinematic-report.json`,JSON.stringify(report,null,2));await browser.close()}
