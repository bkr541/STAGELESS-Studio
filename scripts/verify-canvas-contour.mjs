/* global window, document, Image, requestAnimationFrame, MediaRecorder */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import sharp from 'sharp'
const out='artifacts/canvas-contour';await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});let browser
try{
 await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1000,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__contour-review',r=>r.fulfill({contentType:'text/html',body:`<html><head><link rel="stylesheet" href="/src/styles.css"><link rel="stylesheet" href="/src/styles/reactView.css"><link rel="stylesheet" href="/src/styles/typography.css"><script type="module">import R from '/@react-refresh';R.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>t=>t;window.__vite_plugin_react_preamble_installed__=true;</script></head><body style="margin:0;background:#172126;color:white"></body></html>`}))
 await page.goto(`${base}/__contour-review`);await page.waitForFunction(()=>window.__vite_plugin_react_preamble_installed__)
 const result=await page.evaluate(async()=>{
  const {ContourRenderer}=await import('/src/components/vyzualz/react/renderers/contour/ContourRenderer.ts')
  const {ContourPerformance}=await import('/src/components/vyzualz/react/renderers/contour/ContourPerformance.ts')
  const {DEFAULT_CANVAS_CONTOUR_SETTINGS:defaults,CONTOUR_PATTERNS,CONTOUR_TRIGGERS}=await import('/src/components/vyzualz/react/renderers/contour/ContourSettings.ts')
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
  const empty=make();const sources=[['angular-svg',alpha],['thin-png',await load(thin.toDataURL())],['multicolor-png',await load(multi.toDataURL())],['portrait-jpeg',await load(opaque.toDataURL('image/jpeg'))]]
  const canvas=make();document.body.append(canvas);const renderer=ContourRenderer.create(canvas),driver=new ContourPerformance(),gl=canvas.getContext('webgl2'),identity={scale:1,positionX:0,positionY:0,rotation:0}
  let source=alpha,settings={...defaults,quality:'low',transitionDuration:0},motion=0
  const raw=()=>{const a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
  const diff=(a,b)=>{if(a.length!==b.length)throw Error('Pixel dimensions');let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
  const frame=()=>{const f=driver.update(settings,null,motion,.05,false,false);return{...f,motion,amount:settings.amount*(1-settings.sourceMix)}}
  const render=(transform=identity,fitMode='contain',viewport={width:480,height:270})=>{check(renderer.render({source,settings,frame:frame(),fitMode,transform,viewport,dpr:1}),'drawable frame');check(gl.getError()===gl.NO_ERROR,'WebGL clean');return raw()}
  const prepare=async()=>{render();await wait(()=>{render();return renderer.inspect().fieldReady||renderer.getStatus()?.startsWith('The selected mask is empty')},'distance worker readiness')}
  const capture=name=>captures.push({name,png:canvas.toDataURL('image/png')})
  const metrics=[]
  for(const [name,image]of sources){source=image;motion=0;settings={...settings,presentation:'fill',pattern:'outward',mask:'alpha'};await prepare();render();settings={...settings,amount:0};const zero=render();settings={...settings,amount:.65,sourceMix:1};check(diff(zero,render())===0,'both reconstruction endpoints identical');settings={...settings,sourceMix:0};
   const outputs=[];for(const pattern of CONTOUR_PATTERNS){settings={...settings,pattern};motion=pattern==='collapse'?1.5:2.2;render();outputs.push(raw());capture(`${name}-${pattern}`)}
   check(outputs.every(p=>diff(p,zero)>.01),name+' all six source-derived programs '+JSON.stringify(outputs.map(p=>diff(p,zero))));metrics.push({source:name,preparation:renderer.inspect(),patternDifferences:outputs.map(p=>diff(p,zero))});
   motion=3.8;check(diff(outputs[0],render())>.01,name+' animated distance travel')
   settings={...settings,amount:0};render();capture(`${name}-clean`);settings={...settings,amount:.65}
  }
  source=alpha;settings={...settings,pattern:'outward',presentation:'outline',amount:1,colorMode:'palette'};await prepare();motion=1.2;const originalSettings={...settings}
  for(const [key,low,high]of [['count',1,24],['spacing',.004,.04],['lineWidth',.05,.85],['extent',.03,.4],['offset',-.1,.1],['phaseSpread',0,1],['outerFade',0,1],['glow',0,1]]){
   settings={...originalSettings,[key]:low};const a=render();settings={...originalSettings,[key]:high};const b=render();check(diff(a,b)>.002,'visible control '+key)
  }
  settings={...originalSettings,presentation:'fill'};settings.coreOpacity=0;const noCore=render();settings.coreOpacity=1;check(diff(noCore,render())>.1,'core opacity')
  settings={...originalSettings,preserveHoles:false};const holeOpen=render();settings.preserveHoles=true;check(diff(holeOpen,render())>.001,'negative-space protection')
  // Band animation and visible controls must not regenerate static fields.
  const preparations=renderer.inspect().preparations;for(let i=0;i<20;i++){motion+=.04;render()}check(renderer.inspect().preparations===preparations,'cached static field reused')
  settings={...settings,threshold:.7};await prepare();check(renderer.inspect().preparations===preparations+1,'mask change prepares once')
  // Compare actual clean GPU path with existing MORPH's original-sampling path.
  const reference=make(),morph=MorphRenderer.create(reference)
  for(const fitMode of ['contain','cover','stretch'])for(const transform of [identity,{scale:.8,positionX:9,positionY:-8,rotation:23}]){
   settings={...defaults,amount:0,quality:'low'};const a=render(transform,fitMode)
   morph.render({source,settings:{...DEFAULT_CANVAS_MORPH_SETTINGS,quality:'low',feedback:0,glow:0},frame:{mode:0,amount:0,motion:0,hit:0,accent:0,energy:0,reset:true,delta:0,paused:true},fitMode,transform,viewport:{width:480,height:270},dpr:1})
   const mg=reference.getContext('webgl2'),b=new Uint8Array(a.length);mg.readPixels(0,0,480,270,mg.RGBA,mg.UNSIGNED_BYTE,b);check(diff(a,b)<.01,'exact existing clean fit/transform path')
  }
  morph.dispose()
  // A→B→A and rapid replacement: pending jobs never paint old media.
  settings={...defaults,quality:'low'};source=alpha;await prepare();motion=1.2;const a=render();source=sources[1][1];render();source=alpha;await prepare();check(diff(a,render())===0,'A-B-A field and source agree')
  source=empty;await prepare();check(!renderer.inspect().fieldReady,'empty mask clean fallback');check(raw().every(x=>x===0),'empty alpha stays empty')
  source=sources[3][1];settings={...settings,mask:'luminance',threshold:.5};await prepare();check(renderer.inspect().mask==='luminance','explicit opaque luma mode')
  source=alpha;settings={...defaults,quality:'low'};await prepare()
  // Native video decoding updates RGB while analysis remains a static frame boundary.
  const videoSource=make(240,135),videoCtx=videoSource.getContext('2d');videoCtx.fillStyle='#e52c57';videoCtx.fillRect(0,0,240,135)
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=videoSource.captureStream(15);await video.play();await wait(()=>video.readyState>=2,'video drawable')
  source=video;settings={...defaults,quality:'low',mask:'luminance'};await prepare();check(renderer.inspect().mask==='frame','video explicitly uses full-frame boundary');const countBefore=renderer.inspect().preparations
  const red=render();videoCtx.fillStyle='#245eee';videoCtx.fillRect(0,0,240,135);await new Promise(r=>setTimeout(r,180));check(diff(red,render())>1,'video texture updates');check(renderer.inspect().preparations===countBefore,'video does not rebuild each frame');video.pause();video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null
  source=alpha;settings={...defaults,quality:'low'};await prepare()
  // Every canonical event advances the same production controller exactly once.
  for(const trigger of CONTOUR_TRIGGERS){
   const controller=new ContourPerformance(),s={...defaults,trigger,patternChange:true},ctx=(t,patch={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,phraseIndex:1,sectionConfidence:1,capabilities:{...b.capabilities,beatGrid:true,rhythmEvents:true,sections:true,liveBands:true},confidence:{...b.confidence,grid:1,rhythm:1,overall:1,downbeat:1,phrase:1,semantics:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
   const first=ctx(0);controller.update(s,first,0,.05,false,true)
   const second=ctx(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...first.boundaries,beatBoundary:true,barBoundary:true,timingDiscontinuity:false}})
   const changed=controller.update(s,second,.05,.05,false,true);check(changed.pattern==='inward','fresh trigger '+trigger)
   check(controller.update(s,second,.06,.01,false,true).pattern==='inward','deduplicated trigger '+trigger)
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
  const samples=[];for(const size of [[480,270],[960,540],[1920,1080]]){const times=[];for(let i=0;i<6;i++){const start=performance.now();render(identity,'contain',{width:size[0],height:size[1]});gl.finish();times.push(performance.now()-start)}samples.push({logicalSize:size,actualSize:[canvas.width,canvas.height],meanMs:times.reduce((a,b)=>a+b,0)/times.length,resources:renderer.inspect()})}
  const extension=gl.getExtension('WEBGL_debug_renderer_info'),device=extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  renderer.dispose();check(renderer.inspect().workers===0&&renderer.inspect().programs===0,'worker disposed')
  // Mount the real CANVAS application surface and normal source library/store.
  const {default:React}=await import('/node_modules/.vite/deps/react.js'),{default:{createRoot}}=await import('/node_modules/.vite/deps/react-dom_client.js')
  const {CanvasEngineSurface}=await import('/src/components/vyzualz/react/ReactCanvasEngineShell.tsx')
  const {ContourControls}=await import('/src/components/vyzualz/react/renderers/contour/ContourControls.tsx')
  const {useReactStore:store}=await import('/src/stores/reactStore.ts'),{useMediaStore:media}=await import('/src/stores/mediaStore.ts')
  const showDomain=await import('/src/components/vyzualz/showManager/CanvasShowManagerDomain.ts')
  await store.persist.rehydrate();store.getState().resetReactView()
  const asset={id:'contour-test-a',name:'angular-source.svg',type:'image',mimeType:'image/svg+xml',url:alpha.src,metadata:{width:480,height:270},tags:[],collectionIds:[],revision:1}
  media.setState({items:[asset]});store.getState().selectCanvasMediaItem(asset.id);store.getState().selectCanvasPreset('canvas-contour');store.getState().setCanvasEngineSettings({opacity:1,fitMode:'contain'});store.getState().setCanvasPresetSettings({contour:{...defaults,quality:'low',speed:0,audioReactivity:0}})
  const host=document.createElement('div');host.id='contour-stage';host.style.cssText='width:480px;height:270px;position:relative';document.body.append(host)
  const root=createRoot(host);let published=null,capability=null
  root.render(React.createElement(CanvasEngineSurface,{isPlaying:false,isPaused:false,analysisActive:false,onCanvasReady:c=>{published=c},onOutputCapabilityChange:c=>{capability=c}}))
  const ready=()=>host.querySelector('.rv-canvas-contour-layer[data-ready="true"]')&&published?.width
  await wait(ready,'actual CANVAS source routing');await new Promise(r=>setTimeout(r,800))
  const publishedPixels=()=>{const c=make(published.width,published.height);c.getContext('2d').drawImage(published,0,0);return c.getContext('2d').getImageData(0,0,c.width,c.height).data}
  const publishedA=publishedPixels();capture('renderer-last')
  captures.push({name:'application-contour',png:published.toDataURL()});check(capability?.status==='available','normal output capability');check(host.querySelector('img.rv-canvas-live-media').style.opacity==='0','single processed source authority')
  store.getState().setCanvasPresetSettings({contour:{...defaults,quality:'low',amount:0}});await frames(12);const cleanPublished=publishedPixels()
  store.getState().selectCanvasPreset('canvas-clean-playback');await frames(12);check(diff(cleanPublished,publishedPixels())<.1,'application Clean Playback equivalence')
  store.getState().selectCanvasPreset('canvas-contour');await wait(ready,'preset reentry');store.getState().setCanvasPresetSettings({contour:{...defaults,quality:'low',speed:0}})
  const assetB={...asset,id:'contour-test-b',name:'thin-source.png',mimeType:'image/png',url:sources[1][1].src,revision:2};media.setState({items:[asset,assetB]});store.getState().selectCanvasMediaItem(assetB.id);await wait(()=>host.querySelector('img')?.src===assetB.url&&ready(),'source B route');await new Promise(r=>setTimeout(r,500));check(diff(publishedA,publishedPixels())>.1,'actual source replacement changes shape')
  store.getState().selectCanvasMediaItem(asset.id);await wait(()=>host.querySelector('img')?.src===asset.url&&ready(),'source A route')
  const orchestration=store.getState().canvasOrchestrationSettings
  store.setState({canvasOrchestrationSettings:{...orchestration,renderMode:'layers',authoredLayers:[{id:'contour-layer',mediaId:asset.id,enabled:true,solo:false,ownership:'manual',pinned:true,order:0,effects:[]}]}})
  await wait(()=>!host.querySelector('.rv-canvas-contour-layer')&&published?.width,'Layers own the output')
  const show=showDomain.createCanvasShowManagerShow('Contour owner check');show.mediaElements=[{id:'show-item',mediaId:asset.id,layer:0,showStartSec:0,showEndSec:120,sourceInSec:null,sourceOutSec:null,display:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_DISPLAY},fx:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_FX},transitions:{in:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_TRANSITION},out:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_TRANSITION}}}]
  store.setState({canvasShowManagerShows:[show],canvasShowManagerActiveShowId:show.id});await frames(12);check(!host.querySelector('.rv-canvas-contour-layer'),'Show owner respected')
  store.setState({canvasShowManagerActiveShowId:null,canvasOrchestrationSettings:{...orchestration,renderMode:'single'}});await wait(ready,'direct owner return')
  const layer=host.querySelector('.rv-canvas-contour-layer'),cg=layer.getContext('webgl2'),lose=cg.getExtension('WEBGL_lose_context');lose.loseContext();await frames(3);lose.restoreContext();await wait(ready,'context recovery')
  // Standard inspector component uses the established controls, no custom UI.
  const controls=document.createElement('aside');controls.id='contour-controls';controls.style.cssText='width:360px;position:relative;background:#121b20';document.body.append(controls);const controlRoot=createRoot(controls);controlRoot.render(React.createElement(ContourControls));await frames(4)
  check(['Form','Motion','Material & Mood','Audio & Choreography'].every(t=>controls.textContent.includes(t)),'four standard control groups')
  check(!controls.textContent.includes('Every 8 Bars'),'Trigger initially hidden')
  store.getState().setCanvasPresetSettings({contour:{...store.getState().canvasPresetSettings.contour,patternChange:true}});await frames(4);check(controls.textContent.includes('Trigger'),'conditional Trigger')
  check(CONTOUR_TRIGGERS.length===11,'canonical trigger options')
  const serialized=JSON.parse(JSON.stringify(store.getState().canvasPresetSettings));check(serialized.contour.version===1&&serialized.contour.patternChange,'serialized authored settings')
  // Recording consumes the same published performance canvas.
  let recording=null
  if(typeof MediaRecorder!=='undefined'&&published?.captureStream){const stream=published.captureStream(12),chunks=[];const recorder=new MediaRecorder(stream,{mimeType:'video/webm'});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const done=new Promise(resolve=>{recorder.onstop=resolve});recorder.start();for(let i=0;i<14;i++){await frames(1);stream.getVideoTracks()[0]?.requestFrame?.();await new Promise(r=>setTimeout(r,40))}recorder.stop();await done;const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());recording=Array.from(bytes);stream.getTracks().forEach(t=>t.stop());check(bytes.length>500,'published canvas recording')}
  media.setState({items:[]});await frames(5);check(!published,'deleted source unpublishes')
  window.__contourCleanup=()=>{controlRoot.unmount();root.unmount()}
  return{checks:[...new Set(checks)],metrics,samples,audioStates,device,captures,recording}
 })
 await page.locator('#contour-controls').scrollIntoViewIfNeeded()
 await page.locator('#contour-controls').screenshot({path:`${out}/controls.png`})
 await page.evaluate(()=>window.__contourCleanup())
 for(const item of result.captures)await writeFile(`${out}/${item.name}.png`,Buffer.from(item.png.split(',')[1],'base64'))
 if(result.recording)await writeFile(`${out}/published-output.webm`,Buffer.from(result.recording))
 const contact=result.captures.filter(c=>c.name.startsWith('angular-svg-')&&!c.name.endsWith('clean')).slice(0,6)
 await sharp({create:{width:960,height:360,channels:4,background:'#11191e'}}).composite(await Promise.all(contact.map(async(c,i)=>({input:await sharp(Buffer.from(c.png.split(',')[1],'base64')).resize(320,180).png().toBuffer(),left:i%3*320,top:Math.floor(i/3)*180})))).png().toFile(`${out}/patterns.png`)
 await writeFile(`${out}/review.json`,JSON.stringify({...result,recording:result.recording?.length??0,captures:result.captures.map(c=>c.name),errors},null,2));assert.deepEqual(errors,[])
 console.log(`PASS: ${result.checks.length} distinct CONTOUR checks; worker fields, media, six patterns, controls, clean restoration, application publication and output owners. Device: ${result.device}`)
}finally{await browser?.close();await server.close()}
