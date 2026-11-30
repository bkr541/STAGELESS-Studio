import {describe,expect,it} from 'vitest'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS,type CanvasMediaItem} from '../../ReactTypes'
import {normalizeStrataDepth,strataModelInput,strataModelSize,strataShapeDepth} from './StrataDepth'
import {StrataPerformance,strataSwapCycle} from './StrataPerformance'
import {strataPaletteStops} from './StrataRenderer'
import {DEFAULT_CANVAS_STRATA_SETTINGS as defaults,STRATA_PALETTES,STRATA_PATTERNS,STRATA_TRIGGERS,isStrataClean,normalizeCanvasStrataSettings} from './StrataSettings'
import {resolveStrataPoolItem} from './StrataSource'

const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
const item=(id:string,type:CanvasMediaItem['type']):CanvasMediaItem=>({id,name:id,type,objectUrl:`blob:${id}`,mimeType:type==='video'?'video/mp4':'image/png',createdAt:'2026-01-01T00:00:00.000Z'})

describe('STRATA integration and settings',()=>{
 it('registers a public CANVAS preset and normalizes older saves without touching other recipes',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-strata')).toHaveLength(1)
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-strata')).toBe('system')
  const prior=normalizeCanvasPresetSettings({contour:{count:17}})
  expect(prior.strata).toEqual(defaults);expect(prior.contour.count).toBe(17)
  const preset=CANVAS_PRESET_BY_ID['canvas-strata'],actual=normalizeCanvasPresetSettings(preset.settings)
  expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact')
  expect(resolveCanvasPresetProvenance(preset,{...actual,strata:{...defaults,palette:'abyss'}}).status).toBe('modified')
 })
 it('clamps inputs, keeps a usable depth window and gives Pattern Change precedence over Auto Performance',()=>{
  const s=normalizeCanvasStrataSettings({amount:Infinity,bands:99.6,gamma:0,near:.9,far:.2,palette:'bogus',primary:'bad',patternChange:true,autoPerformance:true})
  expect(s).toMatchObject({amount:defaults.amount,bands:16,gamma:.25,palette:'ember',primary:defaults.primary,autoPerformance:false})
  expect(s.far-s.near).toBeCloseTo(.05);expect(s.far).toBeLessThanOrEqual(1)
  expect(isStrataClean({...defaults,amount:0})).toBe(true);expect(isStrataClean({...defaults,sourceMix:1})).toBe(true)
 })
 it('uses only still media from a pool, in pool order, and never shows a video untreated',()=>{
  const items=[item('a','image'),item('v','video'),item('b','svg')]
  expect(resolveStrataPoolItem(['a','v','b'],items,0)?.id).toBe('a')
  expect(resolveStrataPoolItem(['a','v','b'],items,1)?.id).toBe('b')
  expect(resolveStrataPoolItem(['a','v','b'],items,2)?.id).toBe('a')
  expect(resolveStrataPoolItem(['v'],items,0)).toBeNull()
 })
 it('builds five-stop palettes for every choice, including the custom ramp',()=>{
  for(const palette of STRATA_PALETTES){const stops=strataPaletteStops(palette,defaults);expect(stops).toHaveLength(15);expect([...stops].every(v=>v>=0&&v<=1)).toBe(true)}
  expect([...strataPaletteStops('ember',defaults).slice(0,3)]).toEqual([0,0,0])
  expect(strataSwapCycle('amber')[0]).toBe('amber');expect(new Set(strataSwapCycle('ember')).size).toBe(4)
 })
})

describe('STRATA depth preparation',()=>{
 it('sizes model input to multiples of 14 with the long edge at most 518, keeping aspect',()=>{
  expect(strataModelSize(1920,1080)).toEqual({width:518,height:294})
  expect(strataModelSize(100,4000)).toEqual({width:14,height:518})
  const pixels=new Uint8ClampedArray([255,255,255,255,0,0,0,0]),input=strataModelInput(pixels,2,1)
  expect(input).toHaveLength(6);expect(input[0]).toBeCloseTo((1-.485)/.229);expect(input[1]).toBeCloseTo(-.485/.229)
 })
 it('normalizes relative depth between robust percentiles (1 = nearest) and builds rounded shape depth from a distance field',()=>{
  const raw=new Float32Array(100).map((_,i)=>i);raw[99]=10000
  const d=normalizeStrataDepth(raw);expect(Math.min(...d)).toBe(0);expect(Math.max(...d)).toBe(1);expect(d[50]).toBeGreaterThan(.4);expect(d[50]).toBeLessThan(.6)
  const w=4,h=1,padding=1,fw=w+2,field={data:new Float32Array(fw*3*4),width:fw,height:3,sourceWidth:w,sourceHeight:h,padding,hasBoundary:true,opaque:false,mask:'alpha',preparationMs:1}
  ;[-1,2,4,1].forEach((v,x)=>{field.data[((1)*fw+x+1)*4]=v})
  const shape=strataShapeDepth(field);expect(shape.method).toBe('shape');[0,Math.sqrt(.5),1,.5].forEach((v,i)=>expect(shape.data[i]).toBeCloseTo(v,6))
 })
})

describe('STRATA performance',()=>{
 it('selects each program manually, blends to it, and follows sections under Auto Performance',()=>{
  const p=new StrataPerformance();let t=0
  for(const pattern of STRATA_PATTERNS){const f=p.update({...defaults,pattern,transitionDuration:0},null,t+=.05,.05,false,false);expect(f.pattern).toBe(pattern);expect(f.weights[STRATA_PATTERNS.indexOf(pattern)]).toBe(1)}
  const auto=new StrataPerformance(),s={...defaults,autoPerformance:true,transitionDuration:0}
  expect(auto.update(s,context(0,{sectionType:'build'}),0,.05,false,true).pattern).toBe('focus')
  expect(auto.update(s,context(.05,{sectionType:'drop'}),.05,.05,false,true).pattern).toBe('surge')
  expect(auto.update(s,context(.1,{sectionType:'verse'}),.1,.05,false,true).pattern).toBe('sonar')
 })
 it('pumps and sends a depth wave on a kick, flashes an inversion on a snare, and clears at zero reactivity',()=>{
  const p=new StrataPerformance();p.update(defaults,context(0),0,.05,false,true)
  const hit=p.update(defaults,context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1}),.05,.05,false,true)
  expect(hit.pump).toBeGreaterThan(0);expect(hit.inversion).toBeGreaterThan(0);expect(hit.waves[0]).toBe(0);expect(hit.waves[1]).toBeGreaterThan(0)
  const paused=p.update(defaults,context(.05),.05,.2,true,true);expect(paused.motion).toBe(hit.motion);expect([...paused.waves]).toEqual([...hit.waves])
  const zero=p.update({...defaults,audioReactivity:0},context(.1),.1,.05,false,true);expect(zero.pump+zero.inversion+zero.energy).toBe(0);expect(zero.waves.every(v=>v===-1)).toBe(true)
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected']){const f=p.update(defaults,context(0,{[flag]:true}),0,.05,false,true);expect(f.reset).toBe(true);expect(f.pump).toBe(0)}
 })
 it.each(STRATA_TRIGGERS)('advances once per canonical %s event and does not replay it',trigger=>{
  const p=new StrataPerformance(),s={...defaults,patternChange:true,trigger};const a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
  const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
  expect(p.update(s,event,.05,.05,false,true).pattern).toBe('swap')
  expect(p.update(s,event,.06,.01,false,true).pattern).toBe('swap')
  p.update(s,null,.07,.01,false,true)
  expect(p.update(s,event,.08,.01,false,true).pattern).toBe('swap')
 })
 it('cuts the palette on bars in Palette Swap, and a manual palette edit applies at once',()=>{
  const p=new StrataPerformance(),s={...defaults,pattern:'swap' as const,transitionDuration:0},seen=new Set<string>()
  let t=0;p.update(s,context(t),t,.05,false,true)
  for(let i=1;i<6;i++){t+=.5;const f=p.update(s,context(t,{boundaries:{...context(t).boundaries,barBoundary:true},absoluteBar:8+i}),t,.5,false,true);seen.add(f.palette)}
  expect(seen.size).toBeGreaterThan(1)
  const manual=p.update({...s,palette:'abyss'},context(t+=.05),t,.05,false,true);expect(manual.palette).toBe('abyss');expect(manual.paletteBlend).toBe(1)
  const off=new StrataPerformance();off.update({...s,paletteCycling:false},context(0),0,.05,false,true)
  expect(off.update({...s,paletteCycling:false},context(.5,{boundaries:{...context(.5).boundaries,barBoundary:true},absoluteBar:9}),.5,.5,false,true).palette).toBe('ember')
 })
})
