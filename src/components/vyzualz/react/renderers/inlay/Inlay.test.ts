import {describe,it,expect} from 'vitest'
import {DEFAULT_CANVAS_INLAY_SETTINGS as defaults,normalizeCanvasInlaySettings,isInlayClean,INLAY_PATTERNS,INLAY_MATERIALS,INLAY_TRIGGERS} from './InlaySettings'
import {InlayPerformance} from './InlayPerformance'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS} from '../../ReactTypes'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {INLAY_DEFAULT_SOURCE,resolveInlayPoolItem} from './InlaySource'
const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
describe('INLAY integration and material authority',()=>{
 it('registers a public system preset and normalizes old saves without altering other recipes',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-inlay')).toHaveLength(1)
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-inlay')).toBe('system')
  const prior=normalizeCanvasPresetSettings({schemaVersion:22,contour:{count:17},morph:{mode:'halftone'}})
  expect(prior.inlay).toEqual(defaults);expect(prior.contour.count).toBe(17);expect(prior.morph.mode).toBe('halftone')
  const preset=CANVAS_PRESET_BY_ID['canvas-inlay'],actual=normalizeCanvasPresetSettings(preset.settings)
  expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact')
  expect(resolveCanvasPresetProvenance(preset,{...actual,inlay:{...defaults,material:'plasma'}}).status).toBe('modified')
  expect(normalizeCanvasInlaySettings(JSON.parse(JSON.stringify({...defaults,material:'spectral'})))).toEqual({...defaults,material:'spectral'})
 })
 it('clamps finite inputs, keeps normalized units and gives trigger authority precedence',()=>{
  expect(normalizeCanvasInlaySettings({amount:Infinity,softness:9,roughness:0,flowDirection:999,seed:-99,material:'bogus',primary:'bad',patternChange:true,autoPerformance:true})).toMatchObject({amount:.65,softness:.25,roughness:.05,flowDirection:360,seed:0,material:'ferro',primary:defaults.primary,autoPerformance:false})
  expect(isInlayClean({...defaults,amount:0})).toBe(true);expect(isInlayClean({...defaults,sourceMix:1})).toBe(true)
  expect(resolveInlayPoolItem(['missing'],[INLAY_DEFAULT_SOURCE],0)).toBeNull()
  expect(resolveInlayPoolItem([INLAY_DEFAULT_SOURCE.id],[INLAY_DEFAULT_SOURCE],40)).toBe(INLAY_DEFAULT_SOURCE)
 })
 it('keeps all materials independent of six patterns and never cycles without explicit permission',()=>{
  const p=new InlayPerformance();let t=0
  for(const material of INLAY_MATERIALS)for(const pattern of INLAY_PATTERNS){
   const f=p.update({...defaults,material,pattern,transitionDuration:0},null,t+=.05,.05,false,false)
   expect(f.pattern).toBe(pattern);expect(f.weights[INLAY_PATTERNS.indexOf(pattern)]).toBe(1)
   expect(f.materials[INLAY_MATERIALS.indexOf(material)]).toBe(1)
  }
  const s={...defaults,autoPerformance:true,material:'thermal' as const}
  for(let i=0;i<200;i++){t+=.1;const f=p.update(s,context(t,{sectionType:'drop'}),t,.1,false,true);expect(f.materials[1]).toBe(1)}
  let changed=false;for(let i=0;i<100;i++){t+=.1;const f=p.update({...s,materialCycling:true},context(t,{sectionType:'drop'}),t,.1,false,true);if(f.materials[2]!>.1)changed=true}expect(changed).toBe(true)
  const manual=p.update({...s,materialCycling:true,material:'ferro'},context(t+=.1),t,.1,false,true);expect([...manual.materials]).toEqual([1,0,0,0])
 })
 it.each(INLAY_TRIGGERS)('consumes one canonical %s event without replay after null/manual/resume',trigger=>{
  const p=new InlayPerformance(),s={...defaults,patternChange:true,trigger};const a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
  const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
  expect(p.update(s,event,.05,.05,false,true).pattern).toBe('impulse')
  expect(p.update(s,event,.06,.01,false,true).pattern).toBe('impulse')
  p.update(s,null,.07,.01,false,true)
  expect(p.update({...s,pattern:'surge'},event,.08,.01,true,true).pattern).toBe('surge')
  expect(p.update({...s,pattern:'surge'},event,.09,.01,false,true).pattern).toBe('surge')
 })
 it('holds time on pause, accepts edits, bounds fronts and clears audio immediately at zero',()=>{
  const p=new InlayPerformance();p.update(defaults,context(0),0,.05,false,true)
  const hit=p.update(defaults,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true)
  expect(hit.hit).toBeGreaterThan(0);expect(hit.echoes[0]).toBe(0)
  const paused=p.update(defaults,context(.05),.05,.1,true,true);expect(paused.motion).toBe(hit.motion);expect([...paused.weights]).toEqual([...hit.weights]);expect([...paused.echoes]).toEqual([...hit.echoes])
  expect(p.update({...defaults,material:'plasma'},context(.05),.05,.1,true,true).materials[3]).toBe(1)
  const zero=p.update({...defaults,audioReactivity:0},context(.05),.05,.1,true,true);expect(zero.hit+zero.accent+zero.energy).toBe(0);expect(zero.echoes.every(v=>v===-1)).toBe(true)
  for(let i=2;i<100;i++){const f=p.update(defaults,context(i*.05,{kick:i%2===1,kickStrength:1}),i*.05,.05,false,true);expect(f.echoes).toHaveLength(32)}
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected']){const f=p.update(defaults,context(0,{[flag]:true}),0,.05,false,true);expect(f.reset).toBe(true);expect(f.hit).toBe(0)}
 })
 it('uses qualified sections, recovers to exact source, and falls back without a grid',()=>{
  const p=new InlayPerformance(),s={...defaults,autoPerformance:true,transitionDuration:0}
  expect(p.update(s,context(0,{sectionType:'build'}),0,.05,false,true).pattern).toBe('surge')
  expect(p.update(s,context(.05,{sectionType:'drop'}),.05,.05,false,true).pattern).toBe('overdrive')
  expect(p.update(s,context(.1,{sectionType:'preDrop'}),.1,.05,false,true).pattern).toBe('resolve')
  let f;for(let i=3;i<50;i++)f=p.update(s,context(i*.05,{sectionType:'breakdown'}),i*.05,.05,false,true)
  expect(f!.amount).toBe(0)
  const untrusted=context(0,{sectionType:'build',buildProgress:1,sectionConfidence:0});untrusted.confidence.section=0
  const neutral=new InlayPerformance().update(s,untrusted,0,.1,false,true);expect(neutral.pattern).toBe(defaults.pattern);expect(neutral.energy).toBe(0)
  expect(p.update({...s,audioReactivity:0},context(2.5,{sectionType:'drop'}),2.5,.05,false,true).pattern).toBe(defaults.pattern)
  p.reset();p.update({...defaults,bpmSync:true},null,0,.1,false,false);expect(p.update({...defaults,bpmSync:true},null,.1,.1,false,false).motion).toBeCloseTo(.1)
  p.reset();p.update({...defaults,speed:0},context(0),0,.1,false,true);expect(p.update({...defaults,speed:0},context(.1,{kick:true,kickStrength:1}),.1,.1,false,true).motion).toBe(0)
 })
})
