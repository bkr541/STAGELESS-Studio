import {describe,it,expect} from 'vitest'
import {contourEDT,buildContourField} from './ContourDistance'
import {DEFAULT_CANVAS_CONTOUR_SETTINGS as defaults,normalizeCanvasContourSettings,isContourClean,CONTOUR_PATTERNS} from './ContourSettings'
import {ContourPerformance} from './ContourPerformance'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS} from '../../ReactTypes'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {CONTOUR_DEFAULT_SOURCE,resolveContourPoolItem} from './ContourSource'
const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:t*2,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,semantics:1,phrase:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
describe('CONTOUR distance field',()=>{
 it('matches brute-force Euclidean distances and nearest coordinates including sparse diagonals',()=>{
  for(const feature of [0,1]){const w=19,h=13,mask=Uint8Array.from({length:w*h},(_,i)=>Number(i%23===0||i%17===0)),result=contourEDT(mask,w,h,feature)
   for(let i=0;i<mask.length;i++){let best=Infinity;for(let j=0;j<mask.length;j++)if(mask[j]===feature)best=Math.min(best,(i%w-j%w)**2+(Math.floor(i/w)-Math.floor(j/w))**2);expect(result.dist[i]).toBe(best);expect(mask[result.nearest[i]!]).toBe(feature)}
  }
 })
 it.each(['circle','rectangle','diagonal','annulus','islands'])('preserves sign, holes and finite padded boundaries: %s',shape=>{
  const w=41,h=33,pixels=new Uint8ClampedArray(w*h*4),inside=(x:number,y:number)=>shape==='circle'?Math.hypot(x-20,y-16)<10:shape==='rectangle'?x>9&&x<31&&y>8&&y<25:shape==='diagonal'?Math.abs(x-y)<1:shape==='annulus'?Math.hypot(x-20,y-16)<12&&Math.hypot(x-20,y-16)>6:(x>3&&x<10&&y>4&&y<12)||(x>26&&x<35&&y>20&&y<29)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(inside(x,y))pixels.set([255,40,10,255],(y*w+x)*4)
  const f=buildContourField({pixels,width:w,height:h,mask:'alpha',threshold:.5});expect(f.hasBoundary).toBe(true);expect([...f.data].every(Number.isFinite)).toBe(true)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((y+f.padding)*f.width+x+f.padding)*4;expect(f.data[i]!>0).toBe(inside(x,y))}
  if(shape==='annulus')expect(f.data[((16+f.padding)*f.width+20+f.padding)*4+3]).toBe(1)
  expect(f.data[3]).toBe(0)
 })
 it('treats opaque alpha as full frame, honors explicit luma and handles empty input',()=>{
  const pixels=new Uint8ClampedArray(8*8*4);for(let i=0;i<64;i++)pixels.set([i%8<4?255:0,0,0,255],i*4)
  expect(buildContourField({pixels,width:8,height:8,mask:'alpha',threshold:.5}).mask).toBe('frame')
  expect(buildContourField({pixels,width:8,height:8,mask:'luminance',threshold:.5}).hasBoundary).toBe(false)
  expect(buildContourField({pixels:new Uint8ClampedArray(256),width:8,height:8,mask:'alpha',threshold:.5}).hasBoundary).toBe(false)
 })
})
describe('CONTOUR engine integration and authority',()=>{
 it('registers publicly, normalizes prior settings and tracks provenance/copies',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-contour')).toHaveLength(1)
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-contour')).toBe('system')
  const prior=normalizeCanvasPresetSettings({schemaVersion:22,morph:{mode:'halftone'}});expect(prior.contour).toEqual(defaults);expect(prior.morph.mode).toBe('halftone')
  const preset=CANVAS_PRESET_BY_ID['canvas-contour'],actual=normalizeCanvasPresetSettings(preset.settings)
  expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact');expect(resolveCanvasPresetProvenance(preset,{...actual,contour:{...defaults,count:17}}).status).toBe('modified')
  expect(normalizeCanvasContourSettings({amount:Infinity,count:80,spacing:-1,offset:-5,pattern:'bogus',patternChange:true,autoPerformance:true})).toMatchObject({amount:.65,count:32,spacing:.002,offset:-.1,pattern:'outward',patternChange:true,autoPerformance:false})
  expect(isContourClean({...defaults,amount:0})).toBe(true);expect(isContourClean({...defaults,sourceMix:1})).toBe(true)
  expect(resolveContourPoolItem(['missing'],[CONTOUR_DEFAULT_SOURCE],0)).toBeNull();expect(resolveContourPoolItem([CONTOUR_DEFAULT_SOURCE.id],[CONTOUR_DEFAULT_SOURCE],40)).toBe(CONTOUR_DEFAULT_SOURCE)
 })
 it('freezes on pause, supports manual edits, and resets echoes on seeks and source transitions',()=>{
  const p=new ContourPerformance();let s={...defaults,pattern:'echo' as const}
  p.update(s,context(0),0,.05,false,true);const hit=p.update(s,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true);expect(hit.hit).toBeGreaterThan(0)
  const paused=p.update(s,context(.05),.05,.1,true,true);expect(paused.motion).toBe(hit.motion);expect([...paused.echoes]).toEqual([...hit.echoes])
  s={...s,pattern:'topography' as never};expect(p.update(s,context(.05),.05,.1,true,true).pattern).toBe('topography')
  const seek=p.update(s,context(0,{seekDetected:true}),0,.05,false,true);expect(seek.reset).toBe(true);expect(seek.hit).toBe(0);expect(seek.echoes.every(v=>v===-1)).toBe(true)
 })
 it('preserves trigger history through null frames and manual selection',()=>{
  const p=new ContourPerformance();const s={...defaults,patternChange:true,trigger:'kick' as const}
  p.update(s,context(0),0,.05,false,true);const first=p.update(s,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true)
  expect(first.pattern).toBe('inward');p.update(s,context(.1),.1,.05,false,true)
  const manual={...s,pattern:'topography' as const};expect(p.update(manual,context(.15,{kick:true,kickStrength:1}),.15,.05,false,true).pattern).toBe('topography')
  expect(p.update(manual,context(.2,{kick:true,kickStrength:1}),.2,.05,false,true).pattern).toBe('topography')
  expect(p.update(manual,context(.25,{kick:false}),.25,.05,false,true).pattern).toBe('topography')
  expect(p.update(manual,context(.3,{kick:true,kickStrength:1}),.3,.05,false,true).pattern).toBe('echo')
 })
 it('keeps six independent profiles, zero audio modulation and bounded echo queues',()=>{
  const p=new ContourPerformance();let t=0
  for(const pattern of CONTOUR_PATTERNS){const f=p.update({...defaults,pattern,transitionDuration:0},null,t+=.05,.05,false,false);expect(f.pattern).toBe(pattern);expect(f.weights.filter(x=>x>.99)).toHaveLength(1)}
  p.reset();p.update(defaults,context(0),0,.05,false,true)
  for(let i=1;i<100;i++){const f=p.update(defaults,context(i*.05,{kick:i%2===1,kickStrength:1}),i*.05,.05,false,true);expect(f.echoes.length).toBe(32)}
  const disabled=p.update({...defaults,audioReactivity:0},context(5,{kick:true,kickStrength:1}),5,.05,false,true);expect(disabled.hit).toBe(0);expect(disabled.energy).toBe(0);expect(disabled.echoes.every(v=>v===-1)).toBe(true)
 })
})
