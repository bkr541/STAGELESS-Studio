import {describe,expect,it} from 'vitest'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS} from '../../ReactTypes'
import {RIFT_MAX_CUTS,RiftPerformance,riftProgram} from './RiftPerformance'
import {riftSideColors} from './RiftRenderer'
import {DEFAULT_CANVAS_RIFT_SETTINGS as defaults,RIFT_PATTERNS,RIFT_TRIGGERS,isRiftClean,normalizeCanvasRiftSettings} from './RiftSettings'

const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
const gaps=(cuts:Float32Array)=>Array.from({length:RIFT_MAX_CUTS},(_,i)=>cuts[i*4+2]!)

describe('RIFT integration and settings',()=>{
 it('registers a public CANVAS preset and normalizes older saves without touching other recipes',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-rift')).toHaveLength(1)
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-rift')).toBe('system')
  const prior=normalizeCanvasPresetSettings({contour:{count:17}});expect(prior.rift).toEqual(defaults);expect(prior.contour.count).toBe(17)
  const preset=CANVAS_PRESET_BY_ID['canvas-rift'],actual=normalizeCanvasPresetSettings(preset.settings)
  expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact')
  expect(resolveCanvasPresetProvenance(preset,{...actual,rift:{...defaults,cuts:4}}).status).toBe('modified')
 })
 it('clamps inputs, rounds counts and gives Pattern Change precedence',()=>{
  expect(normalizeCanvasRiftSettings({cuts:9.4,lines:1,direction:-5,scheme:'nope',background:'x',patternChange:true,autoPerformance:true})).toMatchObject({cuts:4,lines:4,direction:0,scheme:'split',background:defaults.background,autoPerformance:false})
  expect(isRiftClean({...defaults,sourceMix:1})).toBe(true)
  expect(riftSideColors(defaults,false)).toEqual(['#18e6ff','#ff2d55']);expect(riftSideColors(defaults,true)).toEqual(['#ff2d55','#18e6ff'])
  expect(riftSideColors({...defaults,scheme:'custom',sideA:'#111111',sideB:'#222222'},false)).toEqual(['#111111','#222222'])
 })
})

describe('RIFT performance',()=>{
 it('authors six distinct, deterministic programs',()=>{
  const signatures=new Set(RIFT_PATTERNS.map(p=>JSON.stringify(riftProgram(p,5.3,2))))
  expect(signatures.size).toBe(6)
  expect(riftProgram('shatter',5.3,3).gaps.filter(g=>g>0)).toHaveLength(3)
  expect(riftProgram('outline',5.3,2).front).toBe(0)
 })
 it('opens the cuts on a kick, re-angles them and swaps sides on a snare, flashes on a drop, and resets',()=>{
  const p=new RiftPerformance(),s={...defaults,pattern:'extrude' as const,transitionDuration:0}
  const calm=p.update(s,context(0),0,.05,false,true)
  const kick=p.update(s,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true)
  expect(gaps(kick.cuts)[0]).toBeGreaterThan(gaps(calm.cuts)[0]!)
  const snare=p.update(s,context(.1,{snare:true,snareStrength:1}),.1,.05,false,true)
  expect(snare.swapped).toBe(!kick.swapped);expect(snare.cuts[4]).not.toBe(kick.cuts[4])
  const drop=p.update(s,context(.15,{dropImpact:1,boundaries:{...context(.15).boundaries,barBoundary:true}}),.15,.05,false,true)
  expect(drop.leak).toBeGreaterThanOrEqual(0)
  const paused=p.update(s,context(.15),.15,.2,true,true);expect(paused.motion).toBe(drop.motion)
  const zero=p.update({...s,audioReactivity:0},context(.2),.2,.05,false,true);expect(zero.flicker).toBe(0)
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected']){const f=p.update(s,context(0,{[flag]:true}),0,.05,false,true);expect(f.reset).toBe(true);expect(f.swapped).toBe(false)}
 })
 it('follows sections under Auto Performance, and a build deepens the extrusion and pushes the camera in',()=>{
  const p=new RiftPerformance(),s={...defaults,autoPerformance:true,transitionDuration:0}
  expect(p.update(s,context(0,{sectionType:'drop'}),0,.05,false,true).pattern).toBe('shatter')
  expect(p.update(s,context(.05,{sectionType:'breakdown'}),.05,.05,false,true).pattern).toBe('outline')
  const b=new RiftPerformance(),plain=b.update({...s,autoPerformance:false},context(0),0,.05,false,true)
  let built=plain;for(let i=1;i<40;i++)built=b.update({...s,autoPerformance:false},context(i*.05,{buildProgress:1}),i*.05,.05,false,true)
  expect(built.zoom).toBeGreaterThan(plain.zoom);expect(built.depth).toBeGreaterThan(plain.depth)
 })
 it.each(RIFT_TRIGGERS)('advances once per canonical %s event and does not replay it',trigger=>{
  const p=new RiftPerformance(),s={...defaults,patternChange:true,trigger};const a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
  const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
  expect(p.update(s,event,.05,.05,false,true).pattern).toBe('shatter')
  expect(p.update(s,event,.06,.01,false,true).pattern).toBe('shatter')
 })
})
