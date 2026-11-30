import {describe,it,expect} from 'vitest'
import {buildInflateMesh,type InflateGeometryInput,type InflateMesh} from './InflateGeometry'
import {DEFAULT_CANVAS_INFLATE_SETTINGS as defaults,normalizeCanvasInflateSettings,isInflateClean,INFLATE_PATTERNS,INFLATE_TRIGGERS} from './InflateSettings'
import {InflatePerformance} from './InflatePerformance'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS} from '../../ReactTypes'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {INFLATE_DEFAULT_SOURCE,resolveInflatePoolItem} from './InflateSource'
const input=(shape:string,profile:InflateGeometryInput['profile']='pillow'):InflateGeometryInput=>{const w=41,h=33,pixels=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const r=Math.hypot(x-20,y-16),inside=shape==='circle'?r<12:shape==='ring'?r<12&&r>6:shape==='thin'?x>4&&x<36&&y===16:shape==='islands'?(x>3&&x<12&&y>4&&y<14)||(x>25&&x<35&&y>20&&y<30):shape==='edge'?x<15&&y<25:shape==='frame';if(inside)pixels.set([240,40,150,255],(y*w+x)*4)}return{pixels,width:w,height:h,mask:'alpha',threshold:.5,profile,roundness:.65,minimumIsland:0,detail:'low'}}
const topology=(m:InflateMesh)=>{const edges=new Map<string,number>(),vertices=new Set<number>();let volume=0
 for(let i=0;i<m.indices.length;i+=3){const ids=[m.indices[i]!,m.indices[i+1]!,m.indices[i+2]!];for(let k=0;k<3;k++){const a=ids[k]!,b=ids[(k+1)%3]!,key=a<b?`${a}:${b}`:`${b}:${a}`;edges.set(key,(edges.get(key)??0)+1);vertices.add(a)}
  const [a,b,c]=ids.map(x=>x*8);volume+=(m.vertices[a!]!*(m.vertices[b!+1]!*m.vertices[c!+2]!-m.vertices[b!+2]!*m.vertices[c!+1]!)+m.vertices[a!+1]!*(m.vertices[b!+2]!*m.vertices[c!]!-m.vertices[b!]!*m.vertices[c!+2]!)+m.vertices[a!+2]!*(m.vertices[b!]!*m.vertices[c!+1]!-m.vertices[b!+1]!*m.vertices[c!]!))/6
 }return{edges,volume,euler:vertices.size-edges.size+m.indices.length/3}}
const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
describe('INFLATE closed rounded geometry',()=>{
 it.each(['circle','ring','thin','islands','edge','frame'])('closes front/rear and side seams with outward winding: %s',shape=>{
  const m=buildInflateMesh(input(shape)),t=topology(m);expect(m.indices.length).toBeGreaterThan(0);expect([...t.edges.values()].every(n=>n===2)).toBe(true);expect(t.volume).toBeGreaterThan(0);expect([...m.vertices].every(Number.isFinite)).toBe(true);expect(m.vertices.length/8).toBeLessThanOrEqual(70000)
  for(let i=0;i<m.vertices.length;i+=8){expect(Math.hypot(m.vertices[i+3]!,m.vertices[i+4]!,m.vertices[i+5]!)).toBeCloseTo(1,4);if(Math.abs(m.vertices[i+2]!)>.00001)expect(m.vertices[i+2]!*m.vertices[i+5]!).toBeGreaterThanOrEqual(0)}
  if(shape==='circle')expect(t.euler).toBe(2);if(shape==='ring')expect(t.euler).toBe(0);if(shape==='islands')expect(t.euler).toBe(4)
  if(shape==='ring')for(let i=0;i<m.vertices.length;i+=8)expect(Math.hypot(m.vertices[i]!*33,m.vertices[i+1]!*33)).toBeGreaterThan(5)
 })
 it('has materially different rounded profiles, retains zero-filter islands and handles explicit filtering/empty masks',()=>{
  const profiles=(['pillow','dome','slab'] as const).map(profile=>buildInflateMesh(input('circle',profile)))
  expect(profiles[0]!.vertices).not.toEqual(profiles[1]!.vertices);expect(profiles[1]!.vertices).not.toEqual(profiles[2]!.vertices)
  const f=input('islands');f.pixels.set([255,255,255,255],(30*41+3)*4);expect(buildInflateMesh(f).removedIslands).toBe(0);expect(buildInflateMesh({...f,minimumIsland:.01}).removedIslands).toBe(1)
  expect(buildInflateMesh(input('empty')).indices).toHaveLength(0)
 })
 it('uses explicit tonal masks and a full-frame opaque pillow without inferring subjects',()=>{
  const f=input('frame');expect(buildInflateMesh(f).mask).toBe('frame')
  expect(buildInflateMesh({...f,mask:'luminance',threshold:.9}).indices).toHaveLength(0)
  expect(buildInflateMesh({...f,mask:'inverted',threshold:.3}).indices.length).toBeGreaterThan(0)
 })
})
describe('INFLATE engine and performance authority',()=>{
 it('registers publicly, restores older saves, normalizes controls and tracks provenance',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-inflate')).toHaveLength(1);expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-inflate')).toBe('system')
  const prior=normalizeCanvasPresetSettings({membrane:{anchors:'free'}});expect(prior.inflate).toEqual(defaults);expect(prior.membrane.anchors).toBe('free')
  const preset=CANVAS_PRESET_BY_ID['canvas-inflate'],actual=normalizeCanvasPresetSettings(preset.settings);expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact');expect(resolveCanvasPresetProvenance(preset,{...actual,inflate:{...defaults,profile:'dome'}}).status).toBe('modified')
  expect(normalizeCanvasInflateSettings(JSON.parse(JSON.stringify(defaults)))).toEqual(defaults)
  expect(normalizeCanvasInflateSettings({orbit:999,minimumIsland:9,volumeDepth:Infinity,roughness:0,pattern:'bad',patternChange:true,autoPerformance:true})).toMatchObject({orbit:60,minimumIsland:.01,volumeDepth:.5,roughness:.05,pattern:'pressurize',autoPerformance:false})
  expect(isInflateClean({...defaults,amount:0})).toBe(true);expect(isInflateClean({...defaults,sourceMix:1})).toBe(true);expect(isInflateClean({...defaults,volumeDepth:0})).toBe(true);expect(resolveInflatePoolItem(['missing'],[INFLATE_DEFAULT_SOURCE],0)).toBeNull()
 })
 it.each(INFLATE_TRIGGERS)('advances once per canonical %s event and preserves manual/resume authority',trigger=>{
  const p=new InflatePerformance(),s={...defaults,patternChange:true,trigger},a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
  const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
  expect(p.update(s,event,.05,.05,false,true).pattern).toBe('chrome');expect(p.update(s,event,.06,.01,false,true).pattern).toBe('chrome')
  p.update(s,null,.07,.01,false,true);expect(p.update({...s,pattern:'sculpture'},event,.08,.01,true,true).pattern).toBe('sculpture');expect(p.update({...s,pattern:'sculpture'},event,.09,.01,false,true).pattern).toBe('sculpture')
 })
 it('separates six profiles, freezes pause, uses qualified sections and restores exact source on Resolve',()=>{
  const p=new InflatePerformance();let t=0
  for(const pattern of INFLATE_PATTERNS){const f=p.update({...defaults,pattern,transitionDuration:0},null,t+=.05,.05,false,false);expect(f.weights[INFLATE_PATTERNS.indexOf(pattern)]).toBe(1);expect(f.pressure).toBeGreaterThanOrEqual(0);expect(f.pressure).toBeLessThanOrEqual(1)}
  p.reset();p.update(defaults,context(0),0,.05,false,true);const hit=p.update(defaults,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true);expect(hit.hit).toBeGreaterThan(0)
  const paused=p.update(defaults,context(.05),.05,.1,true,true);expect(paused.motion).toBe(hit.motion);expect([...paused.weights]).toEqual([...hit.weights])
  const zero=p.update({...defaults,audioReactivity:0},context(.05),.05,.1,true,true);expect(zero.hit+zero.accent+zero.energy+zero.settle).toBe(0)
  const s={...defaults,autoPerformance:true,transitionDuration:0};
  const buildDriver=new InflatePerformance();const lowBuild=buildDriver.update(s,context(0,{sectionType:'build',buildProgress:.1}),0,.05,false,true);const highBuild=buildDriver.update(s,context(.1,{sectionType:'build',buildProgress:.9}),.1,.1,false,true);expect(highBuild.pressure).toBeGreaterThan(lowBuild.pressure);expect(buildDriver.update(s,context(.1,{sectionType:'build',buildProgress:0}),.1,.1,true,true).pressure).toBe(highBuild.pressure);
  expect(p.update(s,context(.1,{sectionType:'build'}),.1,.05,false,true).pattern).toBe('pressurize');expect(p.update(s,context(.15,{sectionType:'drop'}),.15,.05,false,true).pattern).toBe('pulsation')
  let f;for(let i=4;i<60;i++)f=p.update(s,context(i*.05,{sectionType:'breakdown'}),i*.05,.05,false,true);expect(f!.amount).toBe(0)
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected'])expect(p.update(defaults,context(0,{[flag]:true}),0,.05,false,true).reset).toBe(true)
 })
})
