/* global window, document, Image, requestAnimationFrame, MediaRecorder */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import sharp from 'sharp'
const out='artifacts/canvas-inflate';await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});let browser
try{
 await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1000,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__inflate-review',r=>r.fulfill({contentType:'text/html',body:`<html><head><link rel="stylesheet" href="/src/styles.css"><link rel="stylesheet" href="/src/styles/reactView.css"><link rel="stylesheet" href="/src/styles/typography.css"><script type="module">import R from '/@react-refresh';R.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>t=>t;window.__vite_plugin_react_preamble_installed__=true;</script></head><body style="margin:0;background:#172126;color:white"></body></html>`}))
 await page.goto(`${base}/__inflate-review`);await page.waitForFunction(()=>window.__vite_plugin_react_preamble_installed__)
 await page.exposeFunction('__inflateCapture',async(name,png)=>writeFile(`${out}/${name}.png`,Buffer.from(png.split(',')[1],'base64')))
 const result=await page.evaluate(async()=>{
  const {InflateRenderer}=await import('/src/components/vyzualz/react/renderers/inflate/InflateRenderer.ts')
  const {InflatePerformance}=await import('/src/components/vyzualz/react/renderers/inflate/InflatePerformance.ts')
  const {DEFAULT_CANVAS_INFLATE_SETTINGS:defaults,INFLATE_PATTERNS,INFLATE_TRIGGERS}=await import('/src/components/vyzualz/react/renderers/inflate/InflateSettings.ts')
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
  const canvas=make();document.body.append(canvas);const renderer=InflateRenderer.create(canvas),driver=new InflatePerformance(),gl=canvas.getContext('webgl2'),identity={scale:1,positionX:0,positionY:0,rotation:0}
  let source=alpha,settings={...defaults,quality:'low',transitionDuration:0},motion=0,forcedFrame=null
  const raw=()=>{const a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
  const diff=(a,b)=>{if(a.length!==b.length)throw Error('Pixel dimensions');let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length}
  const frame=()=>{if(forcedFrame)return forcedFrame;const f=driver.update(settings,null,motion+=1/60,1/60,false,false);return f}
  const render=(transform=identity,fitMode='contain',viewport={width:480,height:270})=>{check(renderer.render({source,settings,frame:frame(),fitMode,transform,viewport,dpr:1}),'drawable frame');check(gl.getError()===gl.NO_ERROR,'WebGL clean');return raw()}
  const prepare=async()=>{render();await wait(()=>{render();return renderer.inspect().meshReady},'volume worker readiness')}
  const capture=name=>{const png=canvas.toDataURL('image/png');captures.push({name,png});window.__inflateCapture(name,png)}
  const settle=(steps=120)=>{for(let i=0;i<steps;i++)renderer.render({source,settings,frame:frame(),fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
  const restart=()=>{driver.reset();motion=0;forcedFrame=null}
  const alphaMass=a=>{let total=0;for(let i=3;i<a.length;i+=4)total+=a[i];return total}
  const metrics=[]
  for(const [name,image]of sources){
   source=image;settings={...defaults,quality:'low',pattern:'chrome',transitionDuration:0};restart();await prepare()
   settings={...settings,amount:0};const zero=render();capture(`${name}-clean`)
   settings={...settings,amount:.65,sourceMix:1};check(diff(zero,render())===0,'both exact restoration endpoints identical');settings={...settings,sourceMix:0}
   const results=[]
   for(const pattern of INFLATE_PATTERNS){settings={...defaults,quality:'low',transitionDuration:0,pattern};restart();const pixels=settle(pattern==='resolve'?24:120);results.push(pixels);capture(`${name}-${pattern}`)
    check(alphaMass(pixels)>0,name+' '+pattern+' source volume visible');check(diff(pixels,zero)>.005,name+' '+pattern+' source-derived volume')
   }
   check(diff(results[0],results[4])>.01,name+' pressurize versus sculpture');metrics.push({source:name,resources:renderer.inspect()})
  }
  source=alpha;settings={...defaults,quality:'low',pattern:'sculpture',transitionDuration:0,amount:1,identity:0,orbit:25};restart();await prepare()
  const pose=frame(),view=phase=>{renderer.render({source,settings,frame:{...pose,motion:phase,pressure:.9,amount:1},fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
  const front=view(0);capture('volume-front');const side=view(2);capture('volume-side');check(diff(front,side)>.1,'true side view differs from front')
  const rear=view(4);capture('volume-rear');check(Math.cos(renderer.inspect().yaw)<0,'actual rear-facing pose');check(alphaMass(rear)>1000,'closed rear geometry visible');check(diff(front,rear)>.1,'generated rear material differs from front texture')
  const geometry=[]
  for(const profile of ['pillow','dome','slab']){settings={...settings,profile,pattern:'chrome'};restart();await prepare();settle(10);capture('profile-'+profile);geometry.push(raw())}
  check(diff(geometry[0],geometry[1])>.01&&diff(geometry[1],geometry[2])>.01,'three distinct curved closed profiles')
  const before=renderer.inspect();for(let i=0;i<20;i++){settings={...settings,volumeDepth:.2+i*.02,roughness:.1+i*.03};render()}check(renderer.inspect().preparations===before.preparations,'pressure/depth/material motion reuses cached geometry')
  settings={...settings,roundness:.2};await prepare();check(renderer.inspect().preparations===before.preparations+1,'committed shape setting rebuilds once')
  settings={...settings,mask:'luminance',threshold:.9};await prepare();check(renderer.inspect().triangles===0,'empty explicit mask returns original')
  settings={...defaults,quality:'low',pattern:'chrome',transitionDuration:0};await prepare()
  // Compare actual clean GPU path with existing MORPH's original-sampling path.
  const reference=make(),morph=MorphRenderer.create(reference)
  for(const fitMode of ['contain','cover','stretch'])for(const transform of [identity,{scale:.8,positionX:9,positionY:-8,rotation:23}]){
   settings={...defaults,amount:0,quality:'low'};const a=render(transform,fitMode)
   morph.render({source,settings:{...DEFAULT_CANVAS_MORPH_SETTINGS,quality:'low',feedback:0,glow:0},frame:{mode:0,amount:0,motion:0,hit:0,accent:0,energy:0,reset:true,delta:0,paused:true},fitMode,transform,viewport:{width:480,height:270},dpr:1})
   const mg=reference.getContext('webgl2'),b=new Uint8Array(a.length);mg.readPixels(0,0,480,270,mg.RGBA,mg.UNSIGNED_BYTE,b);check(diff(a,b)<.01,'exact existing clean fit/transform path')
  }
  morph.dispose()
  source=sources[3][1];settings={...defaults,quality:'low',pattern:'chrome',amount:.0001,transitionDuration:0};restart();await prepare();const nearlyClean=render();settings={...settings,amount:0};check(diff(nearlyClean,render())<.25,'near-zero geometry/material/framing converge to clean source')
  // A→B→A must cancel obsolete workers and publish only the current source.
  settings={...defaults,quality:'low',pattern:'chrome',transitionDuration:0};source=alpha;restart();await prepare();forcedFrame={...frame(),motion:1,pressure:.86,amount:.65};const a=render()
  source=sources[1][1];render();source=alpha;await prepare();check(diff(a,render())<.01,'A-B-A mesh and source agree')
  source=empty;restart();await prepare();check(raw().every(x=>x===0),'empty alpha source stays empty')
  const videoSource=make(240,135),videoCtx=videoSource.getContext('2d');videoCtx.fillStyle='#e52c57';videoCtx.fillRect(0,0,240,135)
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=videoSource.captureStream(15);await video.play();await wait(()=>video.readyState>=2,'video drawable')
  source=video;settings={...defaults,quality:'low',pattern:'chrome',mask:'luminance',transitionDuration:0};restart();await prepare();check(renderer.inspect().mask==='frame','video explicitly uses a full-frame pillow')
  const frozen=driver.update(settings,null,motion,0,true,false),drawVideo=()=>{renderer.render({source,settings,frame:frozen,fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
  const videoBefore=renderer.inspect(),red=drawVideo();videoCtx.fillStyle='#245eee';videoCtx.fillRect(0,0,240,135);video.srcObject.getVideoTracks()[0]?.requestFrame?.();await wait(()=>diff(red,drawVideo())>1,'video decoded update');check(renderer.inspect().preparations===videoBefore.preparations,'video retains cached volume');video.pause();video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null
  source=alpha;settings={...defaults,quality:'low',pattern:'chrome',transitionDuration:0};restart();await prepare()
  // Every canonical event advances the same production controller exactly once.
  for(const trigger of INFLATE_TRIGGERS){
   const controller=new InflatePerformance(),s={...defaults,trigger,patternChange:true},ctx=(t,patch={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,phraseIndex:1,sectionConfidence:1,capabilities:{...b.capabilities,beatGrid:true,rhythmEvents:true,sections:true,liveBands:true},confidence:{...b.confidence,grid:1,rhythm:1,overall:1,downbeat:1,phrase:1,semantics:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
   const first=ctx(0);controller.update(s,first,0,.05,false,true)
   const second=ctx(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...first.boundaries,beatBoundary:true,barBoundary:true,timingDiscontinuity:false}})
   const changed=controller.update(s,second,.05,.05,false,true);check(changed.pattern==='chrome','fresh trigger '+trigger)
   check(controller.update(s,second,.06,.01,false,true).pattern==='chrome','deduplicated trigger '+trigger)
  }
  {const controller=new InflatePerformance(),s={...defaults,quality:'low',pattern:'pulsation',transitionDuration:0},ctx=t=>{const b=createSharedPerformanceFallbackContext(t);return{...b,capabilities:{...b.capabilities,rhythmEvents:true,liveBands:true},confidence:{...b.confidence,rhythm:1,overall:1},boundaries:{...b.boundaries,timingDiscontinuity:false}}}
   settings=s;source=alpha;controller.update(s,ctx(0),0,.05,false,true)
   const impact=controller.update(s,{...ctx(.05),kick:true,kickStrength:1},.05,.05,false,true);check(impact.hit>0&&impact.pressure>.58,'canonical kick increases volume pressure')
   const draw=f=>{renderer.render({source,settings,frame:f,fitMode:'contain',transform:identity,viewport:{width:480,height:270},dpr:1});return raw()}
   const expanded=draw(impact);const recovering=controller.update(s,ctx(.4),.4,.1,false,true);check(diff(expanded,draw(recovering))>.01,'bounded pressure recovery');capture('pressure-recovery')
   settings={...s,pattern:'resolve'};let f;for(let i=12;i<60;i++)f=controller.update(settings,null,i*.05,.05,false,false)
   const recovered=draw(f);settings={...settings,amount:0};check(diff(recovered,render())===0,'Resolve exact original hold')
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
  renderer.dispose();check(renderer.inspect().workers===0&&renderer.inspect().programs===0,'volume renderer and worker disposed')
  // Mount the real CANVAS application surface and normal source library/store.
  const {default:React}=await import('/node_modules/.vite/deps/react.js'),{default:{createRoot}}=await import('/node_modules/.vite/deps/react-dom_client.js')
  const {CanvasEngineSurface}=await import('/src/components/vyzualz/react/ReactCanvasEngineShell.tsx')
  const {InflateControls}=await import('/src/components/vyzualz/react/renderers/inflate/InflateControls.tsx')
  const {useReactStore:store}=await import('/src/stores/reactStore.ts'),{useMediaStore:media}=await import('/src/stores/mediaStore.ts')
  const showDomain=await import('/src/components/vyzualz/showManager/CanvasShowManagerDomain.ts')
  await store.persist.rehydrate();store.getState().resetReactView()
  const asset={id:'inflate-test-a',name:'angular-source.svg',type:'image',mimeType:'image/svg+xml',url:alpha.src,metadata:{width:480,height:270},tags:[],collectionIds:[],revision:1}
  media.setState({items:[asset]});store.getState().selectCanvasMediaItem(asset.id);store.getState().selectCanvasPreset('canvas-inflate');store.getState().setCanvasEngineSettings({opacity:1,fitMode:'contain'});store.getState().setCanvasPresetSettings({inflate:{...defaults,quality:'low',speed:0,audioReactivity:0}})
  const host=document.createElement('div');host.id='inflate-stage';host.style.cssText='width:480px;height:270px;position:relative';document.body.append(host)
  const root=createRoot(host);let published=null,capability=null
  root.render(React.createElement(CanvasEngineSurface,{isPlaying:false,isPaused:false,analysisActive:false,onCanvasReady:c=>{published=c},onOutputCapabilityChange:c=>{capability=c}}))
  const ready=()=>host.querySelector('.rv-canvas-inflate-layer[data-ready="true"]')&&published?.width
  await wait(ready,'actual CANVAS source routing');await new Promise(r=>setTimeout(r,800))
  const publishedPixels=()=>{const c=make(published.width,published.height);c.getContext('2d').drawImage(published,0,0);return c.getContext('2d').getImageData(0,0,c.width,c.height).data}
  const publishedA=publishedPixels();capture('renderer-last')
  captures.push({name:'application-inflate',png:published.toDataURL()});check(capability?.status==='available','normal output capability');check(host.querySelector('img.rv-canvas-live-media').style.opacity==='0','single processed source authority')
  store.getState().setCanvasPresetSettings({inflate:{...defaults,quality:'low',amount:0}});await frames(12);const cleanPublished=publishedPixels()
  store.getState().selectCanvasPreset('canvas-clean-playback');await frames(12);check(diff(cleanPublished,publishedPixels())<.1,'application Clean Playback equivalence')
  store.getState().selectCanvasPreset('canvas-inflate');await wait(ready,'preset reentry');store.getState().setCanvasPresetSettings({inflate:{...defaults,quality:'low',speed:0}})
  const assetB={...asset,id:'inflate-test-b',name:'thin-source.png',mimeType:'image/png',url:sources[1][1].src,revision:2};media.setState({items:[asset,assetB]});store.getState().selectCanvasMediaItem(assetB.id);await wait(()=>host.querySelector('img')?.src===assetB.url&&ready(),'source B route');await new Promise(r=>setTimeout(r,500));check(diff(publishedA,publishedPixels())>.1,'actual source replacement changes shape')
  store.getState().selectCanvasMediaItem(asset.id);await wait(()=>host.querySelector('img')?.src===asset.url&&ready(),'source A route')
  const orchestration=store.getState().canvasOrchestrationSettings
  store.setState({canvasOrchestrationSettings:{...orchestration,renderMode:'layers',authoredLayers:[{id:'inflate-layer',mediaId:asset.id,enabled:true,solo:false,ownership:'manual',pinned:true,order:0,effects:[]}]}})
  await wait(()=>!host.querySelector('.rv-canvas-inflate-layer')&&published?.width,'Layers own the output')
  const show=showDomain.createCanvasShowManagerShow('Inflate owner check');show.mediaElements=[{id:'show-item',mediaId:asset.id,layer:0,showStartSec:0,showEndSec:120,sourceInSec:null,sourceOutSec:null,display:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_DISPLAY},fx:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_FX},transitions:{in:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_TRANSITION},out:{...showDomain.CANVAS_SHOW_MANAGER_DEFAULT_TRANSITION}}}]
  store.setState({canvasShowManagerShows:[show],canvasShowManagerActiveShowId:show.id});await frames(12);check(!host.querySelector('.rv-canvas-inflate-layer'),'Show owner respected')
  store.setState({canvasShowManagerActiveShowId:null,canvasOrchestrationSettings:{...orchestration,renderMode:'single'}});await wait(ready,'direct owner return')
  const layer=host.querySelector('.rv-canvas-inflate-layer'),cg=layer.getContext('webgl2'),lose=cg.getExtension('WEBGL_lose_context');lose.loseContext();await frames(3);lose.restoreContext();await wait(ready,'context recovery')
  // Standard inspector component uses the established controls, no custom UI.
  const controls=document.createElement('aside');controls.id='inflate-controls';controls.style.cssText='width:360px;position:relative;background:#121b20';document.body.append(controls);const controlRoot=createRoot(controls);controlRoot.render(React.createElement(InflateControls));await frames(4)
  check(['Form','Motion','Material & Mood','Audio & Choreography'].every(t=>controls.textContent.includes(t)),'four standard control groups')
  check(!controls.textContent.includes('Every 8 Bars'),'Trigger initially hidden')
  store.getState().setCanvasPresetSettings({inflate:{...store.getState().canvasPresetSettings.inflate,patternChange:true}});await frames(4);check(controls.textContent.includes('Trigger'),'conditional Trigger')
  check(INFLATE_TRIGGERS.length===11,'canonical trigger options')
  const serialized=JSON.parse(JSON.stringify(store.getState().canvasPresetSettings));check(serialized.inflate.version===1&&serialized.inflate.patternChange,'serialized authored settings')
  // Recording consumes the same published performance canvas.
  let recording=null
  if(typeof MediaRecorder!=='undefined'&&published?.captureStream){const stream=published.captureStream(12),chunks=[];const recorder=new MediaRecorder(stream,{mimeType:'video/webm'});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const done=new Promise(resolve=>{recorder.onstop=resolve});recorder.start();for(let i=0;i<96;i++){if(i%12===0&&i<72){const current=store.getState().canvasPresetSettings.inflate;store.getState().setCanvasPresetSettings({inflate:{...current,speed:1,finish:['source','chrome','satin','solid'][Math.floor(i/12)%4],pattern:INFLATE_PATTERNS[Math.floor(i/12)%6]}})}await frames(1);stream.getVideoTracks()[0]?.requestFrame?.();await new Promise(r=>setTimeout(r,40))}recorder.stop();await done;const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());recording=Array.from(bytes);stream.getTracks().forEach(t=>t.stop());check(bytes.length>500,'published canvas recording')}
  media.setState({items:[]});await frames(5);check(!published,'deleted source unpublishes')
  window.__inflateStore=store
  window.__inflateCleanup=()=>{controlRoot.unmount();root.unmount()}
  return{checks:[...new Set(checks)],metrics,samples,audioStates,device,captures,recording}
 })
 const threshold=page.getByLabel('Mask Threshold',{exact:true});await threshold.focus()
 const beforeCommit=await page.evaluate(()=>window.__inflateStore.getState().canvasPresetSettings.inflate.threshold)
 await page.keyboard.down('ArrowRight');assert.equal(await page.evaluate(()=>window.__inflateStore.getState().canvasPresetSettings.inflate.threshold),beforeCommit)
 await page.keyboard.up('ArrowRight');await page.waitForFunction(value=>window.__inflateStore.getState().canvasPresetSettings.inflate.threshold>value,beforeCommit)
 result.checks.push('threshold commits on interaction end')
 await page.locator('#inflate-controls').scrollIntoViewIfNeeded()
 await page.locator('#inflate-controls').screenshot({path:`${out}/controls.png`})
 await page.evaluate(()=>window.__inflateCleanup())
 for(const item of result.captures)await writeFile(`${out}/${item.name}.png`,Buffer.from(item.png.split(',')[1],'base64'))
 if(result.recording)await writeFile(`${out}/published-output.webm`,Buffer.from(result.recording))
 const views=await Promise.all(['front','side','rear'].map(async(name,i)=>({input:await sharp(`${out}/volume-${name}.png`).resize(320,180).png().toBuffer(),left:i*320,top:24})))
 const viewLabels=Buffer.from('<svg width="960" height="204"><g fill="#e6f2ff" font-family="sans-serif" font-size="12" letter-spacing="2"><text x="16" y="18">FRONT</text><text x="336" y="18">SIDE</text><text x="656" y="18">REAR</text></g></svg>')
 await sharp({create:{width:960,height:204,channels:4,background:'#11191e'}}).composite([...views,{input:viewLabels}]).png().toFile(`${out}/views-labeled.png`)
 const contact=['pressurize','chrome','pulsation','compression','sculpture','resolve'].map(p=>result.captures.find(c=>c.name===`angular-svg-${p}`))
 await sharp({create:{width:960,height:360,channels:4,background:'#11191e'}}).composite(await Promise.all(contact.map(async(c,i)=>({input:await sharp(Buffer.from(c.png.split(',')[1],'base64')).resize(320,180).png().toBuffer(),left:i%3*320,top:Math.floor(i/3)*180})))).png().toFile(`${out}/patterns.png`)
 const captions=Buffer.from('<svg width="960" height="360"><g fill="#e6f2ff" font-family="sans-serif" font-size="12" letter-spacing="2"><text x="16" y="23">PRESSURIZE</text><text x="336" y="23">CHROME</text><text x="656" y="23">PULSATION</text><text x="16" y="203">COMPRESSION</text><text x="336" y="203">SCULPTURE</text><text x="656" y="203">RESOLVE</text></g></svg>')
 await sharp(`${out}/patterns.png`).composite([{input:captions}]).png().toFile(`${out}/patterns-labeled.png`)
 await writeFile(`${out}/review.json`,JSON.stringify({...result,recording:result.recording?.length??0,captures:result.captures.map(c=>c.name),errors},null,2));assert.deepEqual(errors,[])
 console.log(`PASS: ${result.checks.length} distinct INFLATE checks; closed volume, source geometry, six patterns, controls, clean restoration, application publication and output owners. Device: ${result.device}`)
}finally{await browser?.close();await server.close()}
