/* global window, document, Image, requestAnimationFrame, MediaRecorder */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import sharp from 'sharp'
const out='artifacts/canvas-membrane';await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});let browser
try{
 await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1000,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__membrane-review',r=>r.fulfill({contentType:'text/html',body:`<html><head><link rel="stylesheet" href="/src/styles.css"><link rel="stylesheet" href="/src/styles/reactView.css"><link rel="stylesheet" href="/src/styles/typography.css"><script type="module">import R from '/@react-refresh';R.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>t=>t;window.__vite_plugin_react_preamble_installed__=true;</script></head><body style="margin:0;background:#172126;color:white"></body></html>`}))
 await page.goto(`${base}/__membrane-review`);await page.waitForFunction(()=>window.__vite_plugin_react_preamble_installed__)
 await page.exposeFunction('__membraneCapture',async(name,png)=>writeFile(`${out}/${name}.png`,Buffer.from(png.split(',')[1],'base64')))
 const result=await page.evaluate(async()=>{
  const {MembraneRenderer}=await import('/src/components/vyzualz/react/renderers/membrane/MembraneRenderer.ts')
  const {MembranePerformance}=await import('/src/components/vyzualz/react/renderers/membrane/MembranePerformance.ts')
  const {DEFAULT_CANVAS_MEMBRANE_SETTINGS:defaults,MEMBRANE_PATTERNS,MEMBRANE_TRIGGERS}=await import('/src/components/vyzualz/react/renderers/membrane/MembraneSettings.ts')
  const {MorphRenderer}=await import('/src/components/vyzualz/react/renderers/morph/MorphRenderer.ts')
  const {DEFAULT_CANVAS_MORPH_SETTINGS}=await import('/src/components/vyzualz/react/renderers/morph/MorphSettings.ts')
  const {createSharedPerformanceFallbackContext}=await import('/src/features/performanceCore/index.ts')
  const captures=[],checks=[]
  const check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)}
  const make=(w=480,h=270)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
  const load=url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=url})
  const frames=async n=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r))}
  const wait=async(test,label)=>{for(let i=0;i<300;i++){if(test())return;await new Promise(r=>setTimeout(r,10))}throw Error(label)}
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><path fill="#efb84b" fill-rule="evenodd" d="M65 65h125v135H65zM91 91v83h73V91z"/><path fill="#00c7e8" d="M220 65h28v107h55v28h-83z"/><path fill="#ed59b2" d="M335 65h23v48h-23zM335 135h23v65h-23z"/></svg>'
  const alpha=await load('data:image/svg+xml,'+encodeURIComponent(svg))
  const thin=make();const thinCtx=thin.getContext('2d');thinCtx.strokeStyle='#f3ffff';thinCtx.lineWidth=3;thinCtx.strokeRect(68,65,90,140);thinCtx.beginPath();thinCtx.moveTo(195,205);thinCtx.lineTo(285,65);thinCtx.lineTo(375,205);thinCtx.stroke()
  const opaque=make(270,480);const oc=opaque.getContext('2d');const gradient=oc.createLinearGradient(0,0,270,480);gradient.addColorStop(0,'#1564ce');gradient.addColorStop(.5,'#e56235');gradient.addColorStop(1,'#291b36');oc.fillStyle=gradient;oc.fillRect(0,0,270,480);oc.fillStyle='#fed879';oc.fillRect(80,90,100,180)
  const multi=make();const mc=multi.getContext('2d');mc.fillStyle='#f04063';mc.beginPath();mc.arc(145,135,62,0,Math.PI*2);mc.fill();mc.clearRect(125,115,40,40);mc.fillStyle='#35e2ca';mc.fillRect(270,75,55,120);mc.fillStyle='rgba(55,100,255,.12)';mc.fillRect(350,75,45,120)
  const empty=await load(make().toDataURL());const sources=[['angular-svg',alpha],['thin-png',await load(thin.toDataURL())],['multicolor-png',await load(multi.toDataURL())],['portrait-artwork',await load(opaque.toDataURL('image/jpeg'))],['wide-wordmark',await load('/stageless_wordmark.png')]]
  const canvas=make();document.body.append(canvas);const renderer=MembraneRenderer.create(canvas),driver=new MembranePerformance(),gl=canvas.getContext('webgl2'),identity={scale:1,positionX:0,positionY:0,rotation:0}
  let source=alpha,settings={...defaults,quality:'low',transitionDuration:0},motion=0
  const raw=()=>{const a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
  const diff=(a,b)=>{if(a.length!==b.length)throw Error('Pixel dimensions');let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
  const frame=()=>{const f=driver.update(settings,null,motion+=1/60,1/60,false,false);return f}
  const render=(transform=identity,fitMode='contain',viewport={width:480,height:270})=>{check(renderer.render({source,settings,frame:frame(),fitMode,transform,viewport,dpr:1}),'drawable frame');check(gl.getError()===gl.NO_ERROR,'WebGL clean');return raw()}
  const prepare=async()=>{render()}
  const capture=name=>{const png=canvas.toDataURL('image/png');captures.push({name,png});window.__membraneCapture(name,png)}
  const settle=(steps=90)=>{for(let i=0;i<steps;i++)renderer.render({source,settings,frame:frame(),fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
  const restart=()=>{driver.reset();motion=0}
  const alphaMass=a=>{let total=0;for(let i=3;i<a.length;i+=4)total+=a[i];return total}
  const metrics=[]
  for(const [name,image]of sources){
   source=image;settings={...defaults,quality:'low',transitionDuration:0,amount:0};restart();const zero=render();capture(`${name}-clean`)
   settings={...settings,amount:.65,sourceMix:1};check(diff(zero,render())===0,'both exact restoration endpoints identical');settings={...settings,sourceMix:0}
   const results=[],physicalStates=[]
   for(const pattern of MEMBRANE_PATTERNS){settings={...defaults,quality:'low',transitionDuration:0,pattern};restart();const pixels=settle(pattern==='flatten'?30:90);results.push(pixels);physicalStates.push({pattern,simulation:renderer.inspect().simulation});capture(`${name}-${pattern}`)
    check(alphaMass(pixels)>0,name+' '+pattern+' source visible')
    check(diff(pixels,zero)>.005,name+' '+pattern+' uses actual source on mesh')
   }
   check(diff(results[0],results[3])>.01,name+' suspended versus torsion')
   if(name!=='portrait-artwork')check(results[0][3]===0&&results[0][results[0].length-1]===0,name+' no cutout backing')
   metrics.push({source:name,physicalStates,resources:renderer.inspect()})
  }
  source=alpha;settings={...defaults,quality:'low',transitionDuration:0};restart();const cutout=settle();capture('cutout-rest')
  check(cutout[((270-130)*480+127)*4+3]===0,'deformed logo keeps inner hole transparent')
  settings={...settings,presentation:'surface',amount:1};restart();const surface=settle();capture('surface-sheet');check(alphaMass(surface)>alphaMass(cutout)*2,'Surface explicitly exposes connected backing')
  settings={...settings,sourceMix:1};const restored=render();settings={...settings,amount:0,sourceMix:0};check(diff(restored,render())===0,'Surface reconstruction removes backing completely')
  const profiles=[['wind',0,1],['stiffness',0,1],['bendResistance',0,1],['stretchLimit',.005,.2],['tension',0,1],['windDirection',0,180],['foldDepth',0,1],['torsion',0,1],['cameraSway',0,30],['light',0,1],['roughness',.05,1]]
  for(const [key,low,high]of profiles){settings={...defaults,quality:'low',pattern:'torsion',transitionDuration:0,amount:1,identity:0,[key]:low};restart();const a=settle(60);settings={...settings,[key]:high};restart();check(diff(a,settle(60))>.001,'visible physical/material control '+key)}
  // Damping is a recovery control: compare the same injected impulse with wind
  // off, rather than comparing two already-constrained steady-state poses.
  const rebounds=[]
  for(const damping of [0,1]){settings={...defaults,quality:'low',transitionDuration:0,wind:0,damping,pattern:'impact',anchors:'free',amount:1,identity:0};restart();for(let i=0;i<18;i++){const f=frame();renderer.render({source,settings,frame:{...f,impulseSerial:1,impulseStrength:1},fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1})}rebounds.push(raw())}
  check(diff(rebounds[0],rebounds[1])>.001,'damping changes impulse recovery')
  for(const anchors of ['corners','edges','suspended','free']){settings={...defaults,quality:'low',anchors,amount:1,identity:.2};restart();settle();capture('anchors-'+anchors);check(renderer.inspect().simulation.maxStrain<=settings.stretchLimit+.0001,'hard strain limit '+anchors)}
  const uploads=renderer.inspect().uploads;settle(20);check(renderer.inspect().uploads===uploads,'unchanged still source texture cached')
  const snapshots=renderer.inspect();check(snapshots.simulation.vertices<=4455&&snapshots.programs===2&&snapshots.textures===1,'bounded mesh/resources')
  // Compare actual clean GPU path with existing MORPH's original-sampling path.
  const reference=make(),morph=MorphRenderer.create(reference)
  for(const fitMode of ['contain','cover','stretch'])for(const transform of [identity,{scale:.8,positionX:9,positionY:-8,rotation:23}]){
   settings={...defaults,amount:0,quality:'low'};const a=render(transform,fitMode)
   morph.render({source,settings:{...DEFAULT_CANVAS_MORPH_SETTINGS,quality:'low',feedback:0,glow:0},frame:{mode:0,amount:0,motion:0,hit:0,accent:0,energy:0,reset:true,delta:0,paused:true},fitMode,transform,viewport:{width:480,height:270},dpr:1})
   const mg=reference.getContext('webgl2'),b=new Uint8Array(a.length);mg.readPixels(0,0,480,270,mg.RGBA,mg.UNSIGNED_BYTE,b);check(diff(a,b)<.01,'exact existing clean fit/transform path')
  }
  morph.dispose()
  // Source replacement reconstructs deterministic rest state; video changes texture only.
  settings={...defaults,quality:'low',transitionDuration:0};source=alpha;restart();const a=settle(60);source=sources[1][1];restart();settle(4);source=alpha;restart();check(diff(a,settle(60))<.01,'A-B-A mesh, UV and source agree')
  source=empty;restart();settle(4);check(raw().every(x=>x===0),'empty cutout alpha stays empty')
  const videoSource=make(240,135),videoCtx=videoSource.getContext('2d');videoCtx.fillStyle='#e52c57';videoCtx.fillRect(0,0,240,135)
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=videoSource.captureStream(15);await video.play();await wait(()=>video.readyState>=2,'video drawable')
  source=video;settings={...defaults,quality:'low',transitionDuration:0};restart();settle(20)
  const frozen=driver.update(settings,null,motion,0,true,false),drawVideo=()=>{renderer.render({source,settings,frame:frozen,fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
  const before=renderer.inspect(),red=drawVideo();videoCtx.fillStyle='#245eee';videoCtx.fillRect(0,0,240,135);video.srcObject.getVideoTracks()[0]?.requestFrame?.();await wait(()=>diff(red,drawVideo())>1,'video decoded update');check(renderer.inspect().rebuilds===before.rebuilds,'video retains mesh');check(renderer.inspect().simulation.steps===before.simulation.steps,'paused video update retains physical state');video.pause();video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null
  source=alpha;settings={...defaults,quality:'low',transitionDuration:0};restart();settle(20)
  // Every canonical event advances the same production controller exactly once.
  for(const trigger of MEMBRANE_TRIGGERS){
   const controller=new MembranePerformance(),s={...defaults,trigger,patternChange:true},ctx=(t,patch={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,phraseIndex:1,sectionConfidence:1,capabilities:{...b.capabilities,beatGrid:true,rhythmEvents:true,sections:true,liveBands:true},confidence:{...b.confidence,grid:1,rhythm:1,overall:1,downbeat:1,phrase:1,semantics:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
   const first=ctx(0);controller.update(s,first,0,.05,false,true)
   const second=ctx(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...first.boundaries,beatBoundary:true,barBoundary:true,timingDiscontinuity:false}})
   const changed=controller.update(s,second,.05,.05,false,true);check(changed.pattern==='impact','fresh trigger '+trigger)
   check(controller.update(s,second,.06,.01,false,true).pattern==='impact','deduplicated trigger '+trigger)
  }
  {const controller=new MembranePerformance(),s={...defaults,pattern:'impact',transitionDuration:0},ctx=t=>{const b=createSharedPerformanceFallbackContext(t);return{...b,capabilities:{...b.capabilities,rhythmEvents:true,liveBands:true},confidence:{...b.confidence,rhythm:1,overall:1},boundaries:{...b.boundaries,timingDiscontinuity:false}}}
   settings=s;source=alpha;controller.update(s,ctx(0),0,.05,false,true)
   const impact=controller.update(s,{...ctx(.05),kick:true,kickStrength:1},.05,.05,false,true);check(impact.impulseSerial===1&&impact.impulseStrength>0,'canonical kick injects physical impulse')
   const draw=f=>{renderer.render({source,settings,frame:f,fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
   draw({...impact,reset:true});const quiet=raw();for(let i=2;i<12;i++)draw(controller.update(s,ctx(i*.05),i*.05,.05,false,true));check(diff(quiet,raw())>.01,'actual damped rebound follows impulse');capture('impact-rebound')
   settings={...s,pattern:'flatten'};let f;for(let i=12;i<60;i++)f=controller.update(settings,null,i*.05,.05,false,false)
   const recovered=draw(f);settings={...settings,amount:0};check(diff(recovered,render())===0,'Flatten exact original hold')
  }
  const audioStates=[]
  for(const [name,image]of sources.slice(0,3)){
   source=image;settings={...defaults,quality:'low',autoPerformance:true,transitionDuration:.1};await prepare();driver.reset()
   let clock=0,baseline=createSharedPerformanceFallbackContext(0)
   for(const [stage,steps]of [['verse',4],['build',12],['preDrop',6],['drop',8],['breakdown',10]]){
    for(let i=0;i<steps;i++){
     clock+=.05
     const c={...createSharedPerformanceFallbackContext(clock),bpm:120,absoluteBeat:clock*2,sectionType:stage,sectionConfidence:1,buildProgress:stage==='build'?i/steps:0,bass:stage==='drop'?.9:.25,high:.3,kick:stage==='drop'&&i===0,kickStrength:1,dropImpact:stage==='drop'&&i===0?1:0,capabilities:{...baseline.capabilities,beatGrid:true,rhythmEvents:true,liveBands:true,sections:true},confidence:{...baseline.confidence,grid:1,rhythm:1,overall:1,section:1,semantics:1,phrase:1},boundaries:{...baseline.boundaries,sectionEntry:i===0,timingDiscontinuity:false}}
     const f=driver.update(settings,c,clock,.05,false,true);renderer.render({source,settings,frame:f,fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1})
    }
    check(gl.getError()===gl.NO_ERROR,'audio state '+stage);capture(`${name}-audio-${stage}`);audioStates.push({source:name,stage,resources:renderer.inspect()})
   }
  }
  source=alpha;settings={...defaults,quality:'low'};await prepare()
  const samples=[];for(const size of [[480,270],[960,540],[1920,1080]]){const times=[];for(let i=0;i<4;i++){const start=performance.now();render(identity,'contain',{width:size[0],height:size[1]});gl.finish();times.push(performance.now()-start)}samples.push({logicalSize:size,actualSize:[canvas.width,canvas.height],meanMs:times.reduce((a,b)=>a+b,0)/times.length,resources:renderer.inspect()})}
  const extension=gl.getExtension('WEBGL_debug_renderer_info'),device=extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  renderer.dispose();check(renderer.inspect().simulation===null&&renderer.inspect().programs===0,'physical renderer disposed')
  // Mount the real CANVAS application surface and normal source library/store.
  const {default:React}=await import('/node_modules/.vite/deps/react.js'),{default:{createRoot}}=await import('/node_modules/.vite/deps/react-dom_client.js')
  const {CanvasEngineSurface}=await import('/src/components/vyzualz/react/ReactCanvasEngineShell.tsx')
  const {MembraneControls}=await import('/src/components/vyzualz/react/renderers/membrane/MembraneControls.tsx')
  const {useReactStore:store}=await import('/src/stores/reactStore.ts'),{useMediaStore:media}=await import('/src/stores/mediaStore.ts')
  const showDomain=await import('/src/components/vyzualz/showManager/CanvasShowManagerDomain.ts')
  await store.persist.rehydrate();store.getState().resetReactView()
  const asset={id:'membrane-test-a',name:'angular-source.svg',type:'image',mimeType:'image/svg+xml',url:alpha.src,metadata:{width:480,height:270},tags:[],collectionIds:[],revision:1}
  media.setState({items:[asset]});store.getState().selectCanvasMediaItem(asset.id);store.getState().selectCanvasPreset('canvas-membrane');store.getState().setCanvasEngineSettings({opacity:1,fitMode:'contain'});store.getState().setCanvasPresetSettings({membrane:{...defaults,quality:'low',speed:0,audioReactivity:0}})
  const host=document.createElement('div');host.id='membrane-stage';host.style.cssText='width:480px;height:270px;position:relative';document.body.append(host)
  const root=createRoot(host);let published=null,capability=null
  root.render(React.createElement(CanvasEngineSurface,{isPlaying:false,isPaused:false,analysisActive:false,onCanvasReady:c=>{published=c},onOutputCapabilityChange:c=>{capability=c}}))
  const ready=()=>host.querySelector('.rv-canvas-membrane-layer[data-ready="true"]')&&published?.width
  await wait(ready,'actual CANVAS source routing');await new Promise(r=>setTimeout(r,800))
  const publishedPixels=()=>{const c=make(published.width,published.height);c.getContext('2d').drawImage(published,0,0);return c.getContext('2d').getImageData(0,0,c.width,c.height).data}
  const publishedA=publishedPixels();capture('renderer-last')
  captures.push({name:'application-membrane',png:published.toDataURL()});check(capability?.status==='available','normal output capability');check(host.querySelector('img.rv-canvas-live-media').style.opacity==='0','single processed source authority')
  store.getState().setCanvasPresetSettings({membrane:{...defaults,quality:'low',amount:0}});await frames(12);const cleanPublished=publishedPixels()
  store.getState().selectCanvasPreset('canvas-clean-playback');await frames(12);check(diff(cleanPublished,publishedPixels())<.1,'application Clean Playback equivalence')
  store.getState().selectCanvasPreset('canvas-membrane');await wait(ready,'preset reentry');store.getState().setCanvasPresetSettings({membrane:{...defaults,quality:'low',speed:0}})
  const assetB={...asset,id:'membrane-test-b',name:'thin-source.png',mimeType:'image/png',url:sources[1][1].src,revision:2};media.setState({items:[asset,assetB]});store.getState().selectCanvasMediaItem(assetB.id);await wait(()=>host.querySelector('img')?.src===assetB.url&&ready(),'source B route');await new Promise(r=>setTimeout(r,500));check(diff(publishedA,publishedPixels())>.1,'actual source replacement changes shape')
  store.getState().selectCanvasMediaItem(asset.id);await wait(()=>host.querySelector('img')?.src===asset.url&&ready(),'source A route')
  const orchestration=store.getState().canvasOrchestrationSettings
  store.setState({canvasOrchestrationSettings:{...orchestration,renderMode:'layers',authoredLayers:[{id:'membrane-layer',mediaId:asset.id,enabled:true,solo:false,ownership:'manual',pinned:true,order:0,effects:[]}]}})
  await wait(()=>!host.querySelector('.rv-canvas-membrane-layer')&&published?.width,'Layers own the output')
  const show=showDomain.createCanvasShowManagerShow('Membrane owner check');show.mediaElements=[{id:'show-item',mediaId:asset.id,layer:0,showStartSec:0,showEndSec:120,sourceInSec:null,sourceOutSec:null,display:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_DISPLAY},fx:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_FX},transitions:{in:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_TRANSITION},out:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_TRANSITION}}}]
  store.setState({canvasShowManagerShows:[show],canvasShowManagerActiveShowId:show.id});await frames(12);check(!host.querySelector('.rv-canvas-membrane-layer'),'Show owner respected')
  store.setState({canvasShowManagerActiveShowId:null,canvasOrchestrationSettings:{...orchestration,renderMode:'single'}});await wait(ready,'direct owner return')
  const layer=host.querySelector('.rv-canvas-membrane-layer'),cg=layer.getContext('webgl2'),lose=cg.getExtension('WEBGL_lose_context');lose.loseContext();await frames(3);lose.restoreContext();await wait(ready,'context recovery')
  // Standard inspector component uses the established controls, no custom UI.
  const controls=document.createElement('aside');controls.id='membrane-controls';controls.style.cssText='width:360px;position:relative;background:#121b20';document.body.append(controls);const controlRoot=createRoot(controls);controlRoot.render(React.createElement(MembraneControls));await frames(4)
  check(['Form','Motion','Material & Mood','Audio & Choreography'].every(t=>controls.textContent.includes(t)),'four standard control groups')
  check(!controls.textContent.includes('Every 8 Bars'),'Trigger initially hidden')
  store.getState().setCanvasPresetSettings({membrane:{...store.getState().canvasPresetSettings.membrane,patternChange:true}});await frames(4);check(controls.textContent.includes('Trigger'),'conditional Trigger')
  check(MEMBRANE_TRIGGERS.length===11,'canonical trigger options')
  const serialized=JSON.parse(JSON.stringify(store.getState().canvasPresetSettings));check(serialized.membrane.version===1&&serialized.membrane.patternChange,'serialized authored settings')
  // Recording consumes the same published performance canvas.
  let recording=null
  if(typeof MediaRecorder!=='undefined'&&published?.captureStream){const stream=published.captureStream(12),chunks=[];const recorder=new MediaRecorder(stream,{mimeType:'video/webm'});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const done=new Promise(resolve=>{recorder.onstop=resolve});recorder.start();for(let i=0;i<30;i++){if(i%6===0){const current=store.getState().canvasPresetSettings.membrane;store.getState().setCanvasPresetSettings({membrane:{...current,speed:1,finish:['fabric','satin','foil','matte'][Math.floor(i/6)%4],pattern:MEMBRANE_PATTERNS[Math.floor(i/6)%6]}})}await frames(1);stream.getVideoTracks()[0]?.requestFrame?.();await new Promise(r=>setTimeout(r,40))}recorder.stop();await done;const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());recording=Array.from(bytes);stream.getTracks().forEach(t=>t.stop());check(bytes.length>500,'published canvas recording')}
  media.setState({items:[]});await frames(5);check(!published,'deleted source unpublishes')
  window.__membraneCleanup=()=>{controlRoot.unmount();root.unmount()}
  return{checks:[...new Set(checks)],metrics,samples,audioStates,device,captures,recording}
 })
 await page.locator('#membrane-controls').scrollIntoViewIfNeeded()
 await page.locator('#membrane-controls').screenshot({path:`${out}/controls.png`})
 await page.evaluate(()=>window.__membraneCleanup())
 for(const item of result.captures)await writeFile(`${out}/${item.name}.png`,Buffer.from(item.png.split(',')[1],'base64'))
 if(result.recording)await writeFile(`${out}/published-output.webm`,Buffer.from(result.recording))
 const contact=['suspended','impact','tension','torsion','release','flatten'].map(p=>result.captures.find(c=>c.name===`angular-svg-${p}`))
 await sharp({create:{width:960,height:360,channels:4,background:'#11191e'}}).composite(await Promise.all(contact.map(async(c,i)=>({input:await sharp(Buffer.from(c.png.split(',')[1],'base64')).resize(320,180).png().toBuffer(),left:i%3*320,top:Math.floor(i/3)*180})))).png().toFile(`${out}/patterns.png`)
 const captions=Buffer.from('<svg width="960" height="360"><g fill="#e6f2ff" font-family="sans-serif" font-size="12" letter-spacing="2"><text x="16" y="23">SUSPENDED</text><text x="336" y="23">IMPACT</text><text x="656" y="23">TENSION</text><text x="16" y="203">TORSION</text><text x="336" y="203">RELEASE</text><text x="656" y="203">FLATTEN</text></g></svg>')
 await sharp(`${out}/patterns.png`).composite([{input:captions}]).png().toFile(`${out}/patterns-labeled.png`)
 await writeFile(`${out}/review.json`,JSON.stringify({...result,recording:result.recording?.length??0,captures:result.captures.map(c=>c.name),errors},null,2));assert.deepEqual(errors,[])
 console.log(`PASS: ${result.checks.length} distinct MEMBRANE checks; physical mesh, source coverage, six patterns, controls, clean restoration, application publication and output owners. Device: ${result.device}`)
}finally{await browser?.close();await server.close()}
