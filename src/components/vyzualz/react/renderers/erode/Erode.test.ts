import {describe,expect,it} from 'vitest'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS,type CanvasMediaItem} from '../../ReactTypes'
import {ErodePerformance,erodeHash,erodeProgram} from './ErodePerformance'
import {ERODE_MAX_PIECES,buildErodePieces} from './ErodePieces'
import {erodePieceBoxes} from './ErodeRenderer'
import {DEFAULT_CANVAS_ERODE_SETTINGS as defaults,ERODE_PATTERNS,ERODE_TRIGGERS,isErodeClean,normalizeCanvasErodeSettings} from './ErodeSettings'
import {resolveErodePoolItem} from './ErodeSource'

const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch}}
/** A transparent canvas with filled rectangles (opaque white), as RGBA pixels. */
function shapes(width:number,height:number,rects:[number,number,number,number][]){const px=new Uint8ClampedArray(width*height*4);for(const [x0,y0,x1,y1] of rects)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)px.set([255,255,255,255],(y*width+x)*4);return px}

describe('ERODE integration and settings',()=>{
 it('registers a public CANVAS preset and normalizes older saves without touching other recipes',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-erode')).toHaveLength(1)
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-erode')).toBe('system')
  const prior=normalizeCanvasPresetSettings({contour:{count:17}});expect(prior.erode).toEqual(defaults);expect(prior.contour.count).toBe(17)
  const preset=CANVAS_PRESET_BY_ID['canvas-erode'],actual=normalizeCanvasPresetSettings(preset.settings)
  expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact')
  expect(resolveCanvasPresetProvenance(preset,{...actual,erode:{...defaults,grunge:.1}}).status).toBe('modified')
 })
 it('clamps inputs and gives Pattern Change precedence; pools use stills only',()=>{
  expect(normalizeCanvasErodeSettings({amount:-3,threshold:2,smearAngle:999,tint:'nope',pattern:'x',patternChange:true,autoPerformance:true})).toMatchObject({amount:0,threshold:.98,smearAngle:360,tint:'#ffffff',pattern:'erode',autoPerformance:false})
  expect(isErodeClean({...defaults,amount:0})).toBe(true)
  const item=(id:string,type:CanvasMediaItem['type']):CanvasMediaItem=>({id,name:id,type,objectUrl:`blob:${id}`,mimeType:'image/png',createdAt:'2026-01-01T00:00:00.000Z'})
  expect(resolveErodePoolItem(['a','v','b'],[item('a','image'),item('v','video'),item('b','svg')],1)?.id).toBe('b')
 })
})

describe('ERODE piece analysis',()=>{
 it('splits shapes into pieces in reading order, folds small parts into their glyph, and measures edge distance',()=>{
  // Three letters left to right; a small dot above the middle one (like an i) must merge into it.
  const w=60,h=20,field=buildErodePieces({pixels:shapes(w,h,[[2,6,12,18],[24,8,30,18],[25,2,29,5],[40,6,56,18]]),width:w,height:h,mask:'alpha',threshold:.5})
  expect(field.pieces).toHaveLength(3)
  expect(field.pieces.map(p=>Math.round(p.cx*w))).toEqual([7,27,48])
  expect(field.data[(3*w+26)*4]).toBe(2) // the dot belongs to the middle piece
  const centre=field.data[(12*w+48)*4+1]!,edge=field.data[(6*w+48)*4+1]!;expect(centre).toBeGreaterThan(edge)
  const boxes=erodePieceBoxes(field);expect(boxes[0]).toBeCloseTo((2+12)/2/w,2);expect(boxes[1]).toBeCloseTo(1-(6+18)/2/h,2)
 })
 it('uses brightness for opaque sources and caps the piece count',()=>{
  const w=200,h=10,px=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)px[i*4+3]=255
  for(let k=0;k<90;k++)for(let y=2;y<8;y++)px.set([255,255,255,255],(y*w+k*2+1)*4)
  const field=buildErodePieces({pixels:px,width:w,height:h,mask:'alpha',threshold:.5})
  expect(field.opaque).toBe(true);expect(field.pieces).toHaveLength(ERODE_MAX_PIECES)
 })
})

describe('ERODE performance',()=>{
 it('authors six distinct, bounded, deterministic programs',()=>{
  const signatures=new Set<string>()
  for(const pattern of ERODE_PATTERNS){
   const states=Array.from({length:8},(_,i)=>erodeProgram(pattern,i,5.37,1.2,defaults))
   expect(states.every(s=>s.visible>=0&&s.visible<=1&&s.erosion>=0&&s.erosion<=1&&s.scale>0)).toBe(true)
   expect(states).toEqual(Array.from({length:8},(_,i)=>erodeProgram(pattern,i,5.37,1.2,defaults)))
   signatures.add(JSON.stringify(states))
  }
  expect(signatures.size).toBe(6)
  expect(erodeHash(1,2,3)).toBe(erodeHash(1,2,3));expect(erodeHash(1,2,3)).not.toBe(erodeHash(1,3,3))
 })
 it('kicks burst a few pieces, snares spike the RGB split, drops scatter, and the readability floor holds',()=>{
  const p=new ErodePerformance(),s={...defaults,pattern:'signal' as const,transitionDuration:0,readability:0}
  const calm=p.update(s,context(0),0,.05,false,true)
  const hit=p.update(s,context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1}),.05,.05,false,true)
  let changed=0;for(let i=0;i<ERODE_MAX_PIECES;i++)if(hit.pieceA[i*4]!<calm.pieceA[i*4]!-.1)changed++
  expect(changed).toBeGreaterThan(0);expect(changed).toBeLessThan(ERODE_MAX_PIECES);expect(hit.split).toBeGreaterThan(calm.split)
  const floor=new ErodePerformance(),strict={...s,readability:1}
  floor.update(strict,context(0),0,.05,false,true);const kept=floor.update(strict,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true)
  for(let i=0;i<ERODE_MAX_PIECES;i++){expect(kept.pieceA[i*4]).toBeGreaterThanOrEqual(.75);expect(kept.pieceA[i*4+1]).toBeLessThanOrEqual(.35)}
  const paused=p.update(s,context(.05),.05,.2,true,true);expect(paused.motion).toBe(hit.motion)
  const zero=p.update({...s,audioReactivity:0},context(.1),.1,.05,false,true);expect(zero.flash).toBe(0)
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected']){const f=p.update(s,context(0,{[flag]:true}),0,.05,false,true);expect(f.reset).toBe(true)}
 })
 it('follows sections under Auto Performance',()=>{
  const p=new ErodePerformance(),s={...defaults,autoPerformance:true,transitionDuration:0}
  expect(p.update(s,context(0,{sectionType:'drop'}),0,.05,false,true).pattern).toBe('scatter')
  expect(p.update(s,context(.05,{sectionType:'intro'}),.05,.05,false,true).pattern).toBe('typeset')
 })
 it.each(ERODE_TRIGGERS)('advances once per canonical %s event and does not replay it',trigger=>{
  const p=new ErodePerformance(),s={...defaults,patternChange:true,trigger};const a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
  const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
  expect(p.update(s,event,.05,.05,false,true).pattern).toBe('stutter')
  expect(p.update(s,event,.06,.01,false,true).pattern).toBe('stutter')
 })
})
