import {describe,it,expect} from 'vitest'
import {DEFAULT_CANVAS_MEMBRANE_SETTINGS as defaults,normalizeCanvasMembraneSettings,isMembraneClean,membraneGrid,MEMBRANE_PATTERNS,MEMBRANE_TRIGGERS} from './MembraneSettings'
import {MembranePerformance,type MembraneFrame} from './MembranePerformance'
import {MembraneSimulation,MEMBRANE_MAX_STEPS} from './MembraneSimulation'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS} from '../../ReactTypes'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {MEMBRANE_DEFAULT_SOURCE,resolveMembranePoolItem} from './MembraneSource'
const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
const frame=(patch:Partial<MembraneFrame>={}):MembraneFrame=>({...new MembranePerformance().update(defaults,null,0,1/60,false,false),reset:false,rate:1,delta:1/60,...patch})
describe('MEMBRANE physical surface',()=>{
 it('uses connected indexed topology, aspect-adapted grids and bounded vertex budgets',()=>{
  for(const [w,h]of [[480,270],[270,480],[40000,10],[10,40000]])for(const quality of ['low','balanced','high'] as const){const grid=membraneGrid(w!,h!,quality),s=new MembraneSimulation(w!,h!,quality);expect(s.inspect().vertices).toBe((grid.columns+1)*(grid.rows+1));expect(s.inspect().vertices).toBeLessThanOrEqual(4455);expect(s.indices.length).toBe(grid.columns*grid.rows*6);expect(s.inspect().constraints).toBeGreaterThan(s.inspect().vertices*4);expect([...s.packed].every(Number.isFinite)).toBe(true)}
 })
 it('produces the same deterministic fixed-step pose at 30/60/120 fps scheduling',()=>{
  const results=[]
  for(const fps of [30,60,120]){const s=new MembraneSimulation(480,270,'low');for(let i=0;i<fps*2;i++)s.advance(1/fps,defaults,frame());results.push(s);expect(s.inspect().steps).toBe(240);expect(s.inspect().maxDepth).toBeGreaterThan(.005)}
  expect([...results[0]!.positions]).toEqual([...results[1]!.positions]);expect([...results[0]!.positions]).toEqual([...results[2]!.positions])
 })
 it.each(['corners','edges','suspended','free'] as const)('bounds strain, velocity and folds under extreme forcing: %s',anchors=>{
  const s=new MembraneSimulation(480,270,'low'),settings={...defaults,anchors,wind:1,foldDepth:1,torsion:1,damping:0,stiffness:0,bendResistance:0,stretchLimit:.2}
  const f=frame({weights:new Float32Array([0,0,0,.5,.5,0]),impulseStrength:1,energy:1})
  for(let i=0;i<240;i++)s.advance(1/120,settings,{...f,impulseSerial:Math.floor(i/20)+1})
  expect([...s.positions].every(Number.isFinite)).toBe(true);expect(s.inspect().maxVelocity).toBeLessThanOrEqual(2.500001);expect(s.inspect().maxDepth).toBeLessThanOrEqual(.381);expect(s.inspect().maxStrain).toBeLessThanOrEqual(.20001)
 })
 it('freezes on pause, injects localized inertia once, drops catch-up work and resets deterministically',()=>{
  const s=new MembraneSimulation(480,270,'low'),settings={...defaults,wind:0},hit=frame({impulseSerial:1,impulseStrength:1})
  s.advance(1/60,settings,hit);const first=s.positions.slice();expect(s.inspect().maxDepth).toBeGreaterThan(0)
  s.advance(1/60,settings,{...hit,paused:true});expect(s.positions).toEqual(first)
  s.advance(1/60,settings,hit);expect(s.positions).not.toEqual(first)
  const steps=s.inspect().steps;s.advance(10,settings,hit);expect(s.inspect().steps-steps).toBeLessThanOrEqual(MEMBRANE_MAX_STEPS);expect(s.inspect().droppedSeconds).toBeGreaterThan(9)
  s.reset();expect(s.positions).toEqual(s.rest);expect(s.previous).toEqual(s.rest)
 })
})
describe('MEMBRANE engine and musical authority',()=>{
 it('registers publicly, restores old saves, preserves provenance and clamps persisted settings',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-membrane')).toHaveLength(1);expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-membrane')).toBe('system')
  const prior=normalizeCanvasPresetSettings({schemaVersion:22,inlay:{material:'plasma'}});expect(prior.membrane).toEqual(defaults);expect(prior.inlay.material).toBe('plasma')
  const preset=CANVAS_PRESET_BY_ID['canvas-membrane'],actual=normalizeCanvasPresetSettings(preset.settings);expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact');expect(resolveCanvasPresetProvenance(preset,{...actual,membrane:{...defaults,anchors:'corners'}}).status).toBe('modified')
  expect(normalizeCanvasMembraneSettings(JSON.parse(JSON.stringify(defaults)))).toEqual(defaults)
  expect(normalizeCanvasMembraneSettings({stretchLimit:1,cameraSway:90,roughness:0,wind:Infinity,pattern:'bad',patternChange:true,autoPerformance:true})).toMatchObject({stretchLimit:.2,cameraSway:30,roughness:.05,wind:.3,pattern:'suspended',autoPerformance:false})
  expect(isMembraneClean({...defaults,amount:0})).toBe(true);expect(isMembraneClean({...defaults,sourceMix:1})).toBe(true)
  expect(resolveMembranePoolItem(['missing'],[MEMBRANE_DEFAULT_SOURCE],0)).toBeNull()
 })
 it.each(MEMBRANE_TRIGGERS)('advances once per canonical %s event and does not replay through edits/resume',trigger=>{
  const p=new MembranePerformance(),s={...defaults,patternChange:true,trigger},a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
  const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
  expect(p.update(s,event,.05,.05,false,true).pattern).toBe('impact');expect(p.update(s,event,.06,.01,false,true).pattern).toBe('impact')
  p.update(s,null,.07,.01,false,true);expect(p.update({...s,pattern:'torsion'},event,.08,.01,true,true).pattern).toBe('torsion');expect(p.update({...s,pattern:'torsion'},event,.09,.01,false,true).pattern).toBe('torsion')
 })
 it('keeps six independent patterns, holds pause, clears audio and settles Flatten to exact original',()=>{
  const p=new MembranePerformance();let t=0
  for(const pattern of MEMBRANE_PATTERNS){const f=p.update({...defaults,pattern,transitionDuration:0},null,t+=.05,.05,false,false);expect(f.pattern).toBe(pattern);expect(f.weights[MEMBRANE_PATTERNS.indexOf(pattern)]).toBe(1)}
  p.reset();p.update(defaults,context(0),0,.05,false,true);const hit=p.update(defaults,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true);expect(hit.impulseSerial).toBe(1)
  const paused=p.update(defaults,context(.05),.05,.1,true,true);expect(paused.motion).toBe(hit.motion);expect([...paused.weights]).toEqual([...hit.weights])
  const zero=p.update({...defaults,audioReactivity:0},context(.05),.05,.1,true,true);expect(zero.energy+zero.accent+zero.hit+zero.impulseStrength).toBe(0)
  const s={...defaults,autoPerformance:true,transitionDuration:0};expect(p.update(s,context(.1,{sectionType:'build'}),.1,.05,false,true).pattern).toBe('tension');expect(p.update(s,context(.15,{sectionType:'drop'}),.15,.05,false,true).pattern).toBe('release')
  let f;for(let i=4;i<60;i++)f=p.update(s,context(i*.05,{sectionType:'breakdown'}),i*.05,.05,false,true);expect(f!.amount).toBe(0)
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected'])expect(p.update(defaults,context(0,{[flag]:true}),0,.05,false,true).reset).toBe(true)
 })
})
