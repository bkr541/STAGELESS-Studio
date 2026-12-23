import {describe,expect,it,vi} from 'vitest'
import {createSharedPerformanceFallbackContext,type SharedPerformanceContext} from '../../../../../features/performanceCore'
import {EMPTY_PRESET_CATALOG,resolvePresetScope} from '../../../../../features/presetCatalog/presetScope'
import {normalizeCanvasPresetSettings} from '../../../../../stores/reactStore'
import {resolveCanvasPresetProvenance} from '../../canvasPerformance/CanvasPresetProvenance'
import {CANVAS_PRESET_BY_ID,CANVAS_VISIBLE_PRESETS} from '../../ReactTypes'
import {INFINIFORM_FOV_MAX,INFINIFORM_FOV_MIN,resolveInfiniFormPose} from './InfiniFormCamera'
import {buildInfiniFormMesh,INFINIFORM_STRIDE} from './InfiniFormGeometry'
import {InfiniFormAssetPool} from './InfiniFormAssets'
import {INFINIFORM_REST_CHANNELS,InfiniFormPerformance,infiniFormEffectiveTransition,infiniFormSectionGeometry,infiniFormTransitionChannels} from './InfiniFormPerformance'
import {infiniFormPalette,infiniFormProjection,infiniFormTextStyle,infiniFormUvPlan,rollBasis} from './InfiniFormRenderer'
import {DEFAULT_CANVAS_INFINIFORM_SETTINGS as defaults,INFINIFORM_CAMERAS,INFINIFORM_DEFAULT_CAMERA,INFINIFORM_GEOMETRIES,INFINIFORM_PALETTES,INFINIFORM_ROLES,INFINIFORM_TRANSITIONS,infiniFormCameraBaseline,infiniFormZoomScale,INFINIFORM_TRIGGERS,infiniFormAssetIds,infiniFormUsesMedia,isInfiniFormClean,normalizeCanvasInfiniFormSettings,resolveInfiniFormRole,type CanvasInfiniFormSettings} from './InfiniFormSettings'

const context=(t:number,patch:Partial<SharedPerformanceContext>={})=>{const b=createSharedPerformanceFallbackContext(t);return{...b,bpm:120,absoluteBeat:32,absoluteBar:8,sectionConfidence:1,capabilities:{...b.capabilities,liveBands:true,beatGrid:true,rhythmEvents:true,sections:true},confidence:{...b.confidence,overall:1,rhythm:1,grid:1,downbeat:1,semantics:1,phrase:1,section:1},boundaries:{...b.boundaries,timingDiscontinuity:false},...patch} as SharedPerformanceContext}
const mesh=(mode:typeof INFINIFORM_GEOMETRIES[number],extra:Partial<Parameters<typeof buildInfiniFormMesh>[0]>={})=>buildInfiniFormMesh({mode,depth:18,twist:.55,uv:'tile',quality:'balanced',seed:1,...extra})
const pose=(camera:typeof INFINIFORM_CAMERAS[number],phase:number,patch={})=>resolveInfiniFormPose({camera,geometry:'corridor',phase,beat:0,impact:0,slam:0,build:0,distance:2,offset:0,roll:0,pitch:0,fov:80,depth:18,...patch})
const dot=(a:readonly number[],b:readonly number[])=>a.reduce((n,x,i)=>n+x*b[i]!,0)

describe('INFINIFORM integration and settings',()=>{
 it('registers a public CANVAS preset and normalizes older saves without touching other recipes',()=>{
  expect(CANVAS_VISIBLE_PRESETS.filter(p=>p.id==='canvas-infiniform')).toHaveLength(1)
  expect(resolvePresetScope(EMPTY_PRESET_CATALOG,'canvas','canvas-infiniform')).toBe('system')
  const prior=normalizeCanvasPresetSettings({contour:{count:17}});expect(prior.infiniForm).toEqual(defaults);expect(prior.contour.count).toBe(17)
  const preset=CANVAS_PRESET_BY_ID['canvas-infiniform'],actual=normalizeCanvasPresetSettings(preset.settings)
  expect(resolveCanvasPresetProvenance(preset,actual).status).toBe('exact')
  expect(resolveCanvasPresetProvenance(preset,{...actual,infiniForm:{...defaults,pattern:'vortex'}}).status).toBe('modified')
 })
 it('clamps inputs, rejects unknown choices, and gives Pattern Change precedence over Auto Performance',()=>{
  const n=normalizeCanvasInfiniFormSettings({zoom:5,angle:-9,roll:-90,chamberDepth:3.6,pattern:'nope',camera:'nope',palette:'x',light:'red',tiles:99,text:'  a   b  ',patternChange:true,autoPerformance:true})
  expect(n).toMatchObject({zoom:1,angle:-1,roll:-45,chamberDepth:12,pattern:'corridor',camera:'auto',palette:'mono',light:defaults.light,tiles:3,text:'a b',patternChange:true,autoPerformance:false})
  expect(normalizeCanvasInfiniFormSettings({text:'   '}).text).toBe(defaults.text)
  expect(normalizeCanvasInfiniFormSettings(null)).toEqual(defaults)
 })
 const withRoles=(patch:Partial<Record<typeof INFINIFORM_ROLES[number],Partial<CanvasInfiniFormSettings['roles']['left']>>>):CanvasInfiniFormSettings=>({...defaults,roles:Object.fromEntries(INFINIFORM_ROLES.map(r=>[r,{...defaults.roles[r],...patch[r]}])) as CanvasInfiniFormSettings['roles']})
 it('bypasses the chamber at Transformation 0 or Source Mix 1 and tracks which roles use media',()=>{
  expect(isInfiniFormClean({...defaults,amount:0})).toBe(true);expect(isInfiniFormClean({...defaults,sourceMix:1})).toBe(true);expect(isInfiniFormClean(defaults)).toBe(false)
  expect(infiniFormUsesMedia(defaults)).toBe(true);expect(infiniFormUsesMedia(withRoles({hero:{content:'text'}}))).toBe(false)
  expect(infiniFormUsesMedia(withRoles({hero:{content:'text'},left:{content:'inherit'}}))).toBe(true)
  expect(infiniFormUsesMedia(withRoles({hero:{content:'text'},right:{content:'inherit'},left:{content:'text'}}))).toBe(true)
 })
 it('resolves Link to the target role, keeps the role\'s own treatment, and falls back to Inherit when it cannot link',()=>{
  const s=withRoles({left:{content:'pattern',pattern:'dots'},right:{content:'link',treatment:'halftone'}})
  expect(resolveInfiniFormRole(s,'right')).toMatchObject({content:'pattern',pattern:'dots',treatment:'halftone'})
  expect(resolveInfiniFormRole(withRoles({left:{content:'link'}}),'left').content).toBe('inherit')
  expect(normalizeCanvasInfiniFormSettings({roles:{hero:{content:'link'}}}).roles.hero.content).toBe('inherit')
  expect(infiniFormAssetIds(withRoles({left:{content:'asset',assetId:'a'},right:{content:'link'},hero:{content:'asset',assetId:'b'},floor:{content:'asset',assetId:null}}))).toEqual(['a','b'])
 })
 it('normalizes role settings: unknown choices fall back, ids are trimmed, older saves keep the defaults',()=>{
  const n=normalizeCanvasInfiniFormSettings({roles:{left:{content:'nope',treatment:'halftone',pattern:'rings',assetId:'  x  '},hero:{content:'solid'}},feedback:9,reducedFlash:true,heroProtection:false,quantize:false,transition:'flip'})
  expect(n.roles.left).toMatchObject({content:'text',treatment:'halftone',pattern:'rings',assetId:'x'});expect(n.roles.hero.content).toBe('solid')
  expect(n).toMatchObject({feedback:1,reducedFlash:true,heroProtection:false,quantize:false,transition:'flip'});expect(normalizeCanvasInfiniFormSettings({}).roles).toEqual(defaults.roles)
  expect(infiniFormTextStyle('hero')).toBe(2);expect(infiniFormTextStyle('floor')).toBe(1);expect(infiniFormTextStyle('left')).toBe(0)
 })
 it('replaces Travel, Field of View, Offset and Pitch with Zoom and Angle, and migrates earlier saves',()=>{
  const wide=infiniFormCameraBaseline({zoom:0,angle:0}),tight=infiniFormCameraBaseline({zoom:1,angle:0})
  expect(wide.distance).toBe(0);expect(tight.distance).toBeGreaterThan(wide.distance);expect(tight.fov).toBeLessThan(wide.fov)
  expect(tight.fov).toBeGreaterThanOrEqual(INFINIFORM_FOV_MIN);expect(wide.fov).toBeLessThanOrEqual(INFINIFORM_FOV_MAX)
  const right=infiniFormCameraBaseline({zoom:.2,angle:1}),left=infiniFormCameraBaseline({zoom:.2,angle:-1})
  expect(right.offset).toBeGreaterThan(0);expect(left.offset).toBeLessThan(0);expect(right.pitch).toBeGreaterThan(0);expect(left.pitch).toBeLessThan(0)
  const old=normalizeCanvasInfiniFormSettings({distance:5.5,offset:-1.25,fov:60,pitch:5,depthShade:.5,quality:'high',seed:9,impactStrength:.2})
  expect(old.zoom).toBeCloseTo(.5);expect(old.angle).toBeCloseTo(-.5)
  for(const gone of ['distance','offset','fov','pitch','depthShade','quality','seed','impactStrength'])expect(old).not.toHaveProperty(gone)
 })
 it('puts Scale and Position inside the camera group: Zoom sets the projection scale and Shift moves the view',()=>{
  expect(infiniFormZoomScale(defaults.zoom)).toBeCloseTo(1,2);expect(infiniFormZoomScale(1)).toBeGreaterThan(infiniFormZoomScale(0))
  expect(normalizeCanvasInfiniFormSettings({shiftX:400,shiftY:-400})).toMatchObject({shiftX:100,shiftY:-100})
  expect(defaults).toMatchObject({shiftX:0,shiftY:0})
 })
 it('offers the user media colours as a palette without changing the other palettes',()=>{
  expect(INFINIFORM_PALETTES).toContain('original')
  expect(infiniFormPalette({...defaults,palette:'original'})).toEqual(infiniFormPalette({...defaults,palette:'mono'}))
  expect(normalizeCanvasInfiniFormSettings({palette:'original'}).palette).toBe('original')
 })
 it('maps palettes, placements and the shared transform to renderer inputs',()=>{
  expect(infiniFormPalette(defaults)[1]).toEqual([.015,.017,.022]);expect(infiniFormPalette({...defaults,palette:'custom',light:'#ff0000',dark:'#000000'})).toEqual([[1,0,0],[0,0,0]])
  expect(['contain','stretch','continuous','repeat'].map(p=>infiniFormUvPlan(p as never))).toEqual(['fit','fit','continuous','tile'])
  const [x,y]=infiniFormProjection(90,2,1);expect(y).toBeCloseTo(1);expect(x).toBeCloseTo(.5);expect(infiniFormProjection(90,2,2)[1]).toBeCloseTo(2)
  const [r,u]=rollBasis([1,0,0],[0,1,0],90);expect(r[1]).toBeCloseTo(1);expect(u[0]).toBeCloseTo(-1)
 })
})

describe('INFINIFORM geometry',()=>{
 it('builds eight genuinely different, finite topologies with a hero plane',()=>{
  const signatures=new Set<string>()
  for(const mode of INFINIFORM_GEOMETRIES){
   const m=mesh(mode);expect(m.vertexCount).toBeGreaterThan(0);expect(m.vertices.length).toBe(m.vertexCount*INFINIFORM_STRIDE);expect(m.vertexCount%3).toBe(0)
   expect(m.vertices.every(Number.isFinite)).toBe(true)
   const groups=new Set<number>(),kinds=new Set<string>();for(let i=0;i<m.vertexCount;i++){groups.add(m.vertices[i*INFINIFORM_STRIDE+5]!);kinds.add(`${m.vertices[i*INFINIFORM_STRIDE+5]}:${m.vertices[i*INFINIFORM_STRIDE+7]}`)}
   expect(groups.has(4)).toBe(true)
   signatures.add(`${m.vertexCount}|${[...kinds].sort().join(',')}`)
  }
  expect(signatures.size).toBe(8)
 })
 it('keeps walls on the left/right and bands on the floor/ceiling, and caches by topology',()=>{
  const m=mesh('corridor');const seen=new Set<string>()
  for(let i=0;i<m.vertexCount;i++){const o=i*INFINIFORM_STRIDE,g=m.vertices[o+5]!,side=m.vertices[o+7]!;if(g<4)seen.add(`${g}:${side}`)}
  expect([...seen].sort()).toEqual(['0:0','1:1','2:2','3:3'])
  expect(mesh('corridor')).toBe(m);expect(mesh('corridor',{depth:24})).not.toBe(m)
  expect(mesh('torsion',{twist:1})).not.toBe(mesh('torsion',{twist:-1}));expect(mesh('corridor',{twist:1})).toBe(m)
 })
 it('assigns the frame and accent roles to ribs, frames and slabs, and every role in range',()=>{
  const rolesOf=(mode:typeof INFINIFORM_GEOMETRIES[number])=>{const m=mesh(mode),r=new Set<number>();for(let i=0;i<m.vertexCount;i++)r.add(m.vertices[i*INFINIFORM_STRIDE+5]!);return r}
  for(const mode of INFINIFORM_GEOMETRIES)for(const role of rolesOf(mode)){expect(role).toBeGreaterThanOrEqual(0);expect(role).toBeLessThanOrEqual(6)}
  expect(rolesOf('recursion').has(5)).toBe(true);expect(rolesOf('recursion').has(6)).toBe(true);expect(rolesOf('floating').has(6)).toBe(true);expect(rolesOf('vortex').has(5)).toBe(true)
  expect(rolesOf('torsion')).toEqual(new Set([0,1,2,3,4]));expect(rolesOf('vault').has(5)).toBe(true)
 })
 it('scales Resonance tessellation with quality and keeps UV plans distinct',()=>{
  expect(mesh('elastic',{quality:'low'}).vertexCount).toBeLessThan(mesh('elastic',{quality:'high'}).vertexCount)
  expect(mesh('corridor',{uv:'fit'})).not.toBe(mesh('corridor',{uv:'continuous'}))
 })
})

describe('INFINIFORM camera',()=>{
 it.each(INFINIFORM_CAMERAS.filter(c=>c!=='auto'))('%s stays inside the chamber with a bounded FOV and an orthonormal basis',camera=>{
  for(let phase=0;phase<60;phase+=.7){
   const p=pose(camera,phase,{beat:1,impact:1,slam:1,build:1,fov:110,offset:2.5})
   expect(p.eye.every(Number.isFinite)).toBe(true);expect(p.eye[2]).toBeGreaterThanOrEqual(-1.5);expect(p.eye[2]).toBeLessThanOrEqual(18-2.5)
   expect(Math.abs(p.eye[0])).toBeLessThanOrEqual(2.65);expect(Math.abs(p.eye[1])).toBeLessThanOrEqual(1.8)
   expect(p.fov).toBeGreaterThanOrEqual(INFINIFORM_FOV_MIN);expect(p.fov).toBeLessThanOrEqual(INFINIFORM_FOV_MAX)
   expect(dot(p.forward,p.forward)).toBeCloseTo(1);expect(dot(p.right,p.up)).toBeCloseTo(0);expect(dot(p.right,p.forward)).toBeCloseTo(0)
  }
 })
 it('follows the geometry under Auto, keeps the authored baseline, and does not move when locked',()=>{
  for(const g of INFINIFORM_GEOMETRIES)expect(resolveInfiniFormPose({...{camera:'auto' as const,geometry:g,phase:1,beat:0,impact:0,slam:0,build:0,distance:2,offset:0,roll:0,pitch:0,fov:80,depth:18}}).mode).toBe(INFINIFORM_DEFAULT_CAMERA[g])
  expect(pose('locked',0).eye).toEqual(pose('locked',40).eye);expect(pose('locked',3,{distance:5,offset:1}).eye).toEqual([1,0,5])
  expect(pose('push',0).eye[2]).toBeCloseTo(2);expect(pose('push',2).eye[2]).toBeGreaterThan(pose('push',0).eye[2])
 })
})

describe('INFINIFORM performance',()=>{
 it('kicks push the camera, drops hit harder, zero reactivity does nothing, pause holds, seeks reset',()=>{
  const p=new InfiniFormPerformance(),s={...defaults,transitionDuration:0}
  const calm=p.update(s,context(0),0,.05,false,true)
  const kick=p.update(s,context(.05,{kick:true,kickStrength:1}),.05,.05,false,true);expect(kick.impact).toBeGreaterThan(calm.impact)
  const drop=p.update(s,context(.1,{dropImpact:1,boundaries:{...context(.1).boundaries,barBoundary:true}}),.1,.05,false,true);expect(drop.impact).toBeGreaterThanOrEqual(kick.impact)
  const paused=p.update(s,context(.1),.1,.2,true,true);expect(paused.motion).toBe(drop.motion);expect(paused.impact).toBe(drop.impact)
  const zero=p.update({...s,audioReactivity:0},context(.2),.2,.05,false,true);expect(zero.impact).toBe(0);expect(zero.bass).toBe(0)
  for(const flag of ['seekDetected','loopWrapDetected','trackReplacementDetected']){const f=p.update(s,context(0,{[flag]:true}),0,.05,false,true);expect(f.reset).toBe(true);expect(f.motion).toBe(0)}
 })
 it('keeps free-running motion when the music is quiet or absent',()=>{
  const p=new InfiniFormPerformance();p.update(defaults,null,0,.05,false,false)
  const a=p.update(defaults,null,.1,.1,false,false),b=p.update(defaults,null,.2,.1,false,false)
  expect(b.motion).toBeGreaterThan(a.motion)
 })
 it('advances the geometry once per canonical event and does not replay it',()=>{
  for(const trigger of INFINIFORM_TRIGGERS){
   const p=new InfiniFormPerformance(),s={...defaults,patternChange:true,trigger,transitionDuration:0};const a=context(0,{phraseIndex:1});p.update(s,a,0,.05,false,true)
   const event=context(.05,{kick:true,kickStrength:1,snare:true,snareStrength:1,downbeat:true,dropImpact:1,phraseIndex:2,boundaries:{...a.boundaries,beatBoundary:true,barBoundary:true}})
   expect(p.update(s,event,.05,.05,false,true).pattern).toBe('torsion')
   expect(p.update(s,event,.06,.01,false,true).pattern).toBe('torsion')
  }
 })
 it('follows sections under Auto Performance',()=>{
  const p=new InfiniFormPerformance(),s={...defaults,autoPerformance:true,transitionDuration:0}
  expect(p.update(s,context(0,{sectionType:'drop'}),0,.05,false,true).geometry).toBe('fracture')
  expect(p.update(s,context(.05,{sectionType:'breakdown'}),.05,.05,false,true).geometry).toBe('floating')
  expect(infiniFormSectionGeometry('build')).toBe('vortex');expect(infiniFormSectionGeometry(undefined)).toBe('corridor')
 })
 it('runs a transition state machine that swaps the geometry at its midpoint, then completes',()=>{
  const p=new InfiniFormPerformance(),s={...defaults,transition:'slam' as const,transitionDuration:1}
  p.update(s,null,0,.05,false,false)
  const start=p.update({...s,pattern:'vortex'},null,.05,.05,false,false);expect(start.transitioning).toBe(true);expect(start.geometry).toBe('corridor')
  let frame=start,t=.05,swapped=false;for(let i=0;i<40;i++){t+=.05;frame=p.update({...s,pattern:'vortex'},null,t,.05,false,false);if(frame.geometry==='vortex'&&frame.transitioning)swapped=true}
  expect(swapped).toBe(true);expect(frame.transitioning).toBe(false);expect(frame.geometry).toBe('vortex')
  const instant=new InfiniFormPerformance();instant.update({...s,transitionDuration:0},null,0,.05,false,false)
  expect(instant.update({...s,transitionDuration:0,pattern:'fracture'},null,.05,.05,false,false).geometry).toBe('fracture')
 })
 it('maps each transition to its own channel and returns to idle',()=>{
  expect(infiniFormTransitionChannels('slam',.5).slam).toBeCloseTo(1);expect(infiniFormTransitionChannels('negative',.5).invert).toBeCloseTo(1)
  expect(infiniFormTransitionChannels('scan',.5).sweep).toBeCloseTo(.5);expect(infiniFormTransitionChannels('tunnel-morph',.5).fold).toBeCloseTo(1)
  expect(infiniFormTransitionChannels(null,.5)).toEqual(INFINIFORM_REST_CHANNELS);expect(infiniFormTransitionChannels('slam',1).slam).toBeCloseTo(0)
 })
 it('draws the fitted original over the chamber only as Transformation and Source Mix leave it',()=>{
  const p=new InfiniFormPerformance()
  expect(p.update({...defaults,amount:1,sourceMix:0},null,0,.05,false,false).original).toBe(0)
  expect(p.update({...defaults,amount:.5,sourceMix:0},null,.05,.05,false,false).original).toBeCloseTo(.5)
  expect(p.update({...defaults,amount:1,sourceMix:1},null,.1,.05,false,false).original).toBe(1)
  expect(p.update({...defaults,negative:true},null,.15,.05,false,false).invert).toBe(1)
 })
})

describe('INFINIFORM transitions',()=>{
 it('implements all fourteen specified transitions, each moving its own channel and returning to rest',()=>{
  expect(INFINIFORM_TRANSITIONS).toHaveLength(14)
  const signatures=new Set<string>()
  for(const type of INFINIFORM_TRANSITIONS){
   const mid=infiniFormTransitionChannels(type,.5),rest=infiniFormTransitionChannels(type,1),start=infiniFormTransitionChannels(type,0)
   expect(mid).not.toEqual(INFINIFORM_REST_CHANNELS);signatures.add(JSON.stringify(mid))
   expect(Object.values(mid).every(Number.isFinite)).toBe(true)
   for(const edge of [start,rest])for(const key of Object.keys(INFINIFORM_REST_CHANNELS) as (keyof typeof INFINIFORM_REST_CHANNELS)[]){
    if(type==='cut'&&key==='roll'&&edge===rest)expect(edge.roll).toBeCloseTo(Math.PI*2);else if(type==='flow'&&key==='flowKick'&&edge===rest)expect(Number.isInteger(edge.flowKick)).toBe(true)
    else if(type==='scan'&&key==='sweep'&&edge===rest)expect(edge.sweep).toBe(1);else if(type==='flip'&&key==='flip'&&edge===rest)expect(edge.flip).toBe(1);else if(type==='freeze'&&key==='rate'&&edge===start)expect(edge.rate).toBe(0)
    else expect(edge[key]).toBeCloseTo(INFINIFORM_REST_CHANNELS[key],5)
   }
  }
  expect(signatures.size).toBe(14)
  expect(infiniFormTransitionChannels('collapse',.5).space).toBeLessThan(.2);expect(infiniFormTransitionChannels('expansion',.5).space).toBeGreaterThan(2);expect(infiniFormTransitionChannels('inversion',.5).mirror).toBeLessThan(0)
  expect(infiniFormTransitionChannels('multiply',.5).copies).toBe(4);expect(infiniFormTransitionChannels('freeze',.25).rate).toBe(0);expect(infiniFormTransitionChannels('freeze',1).rate).toBe(1)
 })
 it('swaps reduced-flash transitions for Perspective Slam and caps the flash',()=>{
  for(const type of INFINIFORM_TRANSITIONS)expect(infiniFormEffectiveTransition(type,true)).toBe(['negative','scan','flow','freeze'].includes(type)?'slam':type)
  expect(infiniFormEffectiveTransition('negative',false)).toBe('negative')
  const loud=new InfiniFormPerformance(),calm=new InfiniFormPerformance(),kick=context(.05,{kick:true,kickStrength:1,bass:1})
  loud.update(defaults,context(0),0,.05,false,true);calm.update({...defaults,reducedFlash:true},context(0),0,.05,false,true)
  expect(calm.update({...defaults,reducedFlash:true},kick,.05,.05,false,true).flashLevel).toBeLessThan(loud.update(defaults,kick,.05,.05,false,true).flashLevel)
 })
 it('runs every transition type through the state machine to completion, with the swap at the midpoint',()=>{
  for(const type of INFINIFORM_TRANSITIONS){
   const p=new InfiniFormPerformance(),s={...defaults,transition:type,transitionDuration:.5,quantize:false}
   p.update(s,null,0,.05,false,false)
   let frame=p.update({...s,pattern:'torsion'},null,.05,.05,false,false);expect(frame.transitionState).toBe('active');expect(frame.geometry).toBe('corridor')
   let t=.05,sawSwap=false;for(let i=0;i<60;i++){t+=.05;frame=p.update({...s,pattern:'torsion'},null,t,.05,false,false);if(frame.geometry==='torsion'&&frame.transitioning)sawSwap=true}
   expect(sawSwap).toBe(true);expect(frame.transitionState).toBe('idle');expect(frame.channels).toEqual(INFINIFORM_REST_CHANNELS)
  }
 })
 it('freezes the motion clock during Freeze and Release, then releases with an impact',()=>{
  const p=new InfiniFormPerformance(),s={...defaults,transition:'freeze' as const,transitionDuration:1,quantize:false}
  p.update(s,null,0,.05,false,false);const before=p.update({...s,pattern:'torsion'},null,.05,.05,false,false)
  const held=p.update({...s,pattern:'torsion'},null,.2,.05,false,false);expect(held.motion).toBeCloseTo(before.motion,5)
  let t=.2,frame=held,released=0;for(let i=0;i<40;i++){t+=.05;frame=p.update({...s,pattern:'torsion'},null,t,.05,false,false);released=Math.max(released,frame.impact)}
  expect(released).toBeGreaterThan(.3);expect(frame.motion).toBeGreaterThan(held.motion)
 })
 it('quantizes automatic changes to the next beat on a reliable grid, and starts manual edits at once',()=>{
  const s={...defaults,autoPerformance:true,transition:'slam' as const,transitionDuration:.5,quantize:true},steady=(t:number,patch:Partial<SharedPerformanceContext>={})=>context(t,{audioTimeSec:t,boundaries:{...context(t).boundaries,beatBoundary:false,barBoundary:false},...patch})
  const p=new InfiniFormPerformance();p.update(s,steady(0),0,.05,false,true)
  const off=p.update(s,steady(.05,{sectionType:'drop'}),.05,.05,false,true);expect(off.transitionState).toBe('scheduled');expect(off.geometry).toBe('corridor')
  const on=p.update(s,steady(.1,{sectionType:'drop',boundaries:{...steady(.1).boundaries,beatBoundary:true}}),.1,.05,false,true);expect(on.transitionState).toBe('active')
  const loose=new InfiniFormPerformance(),free={...s,quantize:false};loose.update(free,steady(0),0,.05,false,true)
  expect(loose.update(free,steady(.05,{sectionType:'drop'}),.05,.05,false,true).transitionState).toBe('active')
  const manual=new InfiniFormPerformance(),m={...defaults,transitionDuration:.5,quantize:true};manual.update(m,steady(0),0,.05,false,true)
  expect(manual.update({...m,pattern:'vortex'},steady(.05),.05,.05,false,true).transitionState).toBe('active')
 })
})

describe('INFINIFORM library assets',()=>{
 const item=(id:string,type:'image'|'video',url='blob:x',revision=1)=>({id,name:id,type,objectUrl:url,createdAt:'',mediaRevision:revision}) as never
 it('keeps one element per asset id, reloads on a new revision, and releases unused and removed assets',()=>{
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>undefined);vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>undefined);vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(()=>Promise.resolve())
  const pool=new InfiniFormAssetPool();pool.setItems([item('a','image'),item('v','video')])
  const a=pool.get('a'),v=pool.get('v');expect(a).toBeInstanceOf(HTMLImageElement);expect(v).toBeInstanceOf(HTMLVideoElement);expect(pool.get('a')).toBe(a);expect(pool.get('missing')).toBeNull()
  expect((v as HTMLVideoElement).muted).toBe(true);expect((v as HTMLVideoElement).loop).toBe(true)
  pool.setItems([item('a','image','blob:x',2),item('v','video')]);expect(pool.held()).toEqual(['v']);expect(pool.get('a')).not.toBe(a)
  pool.retain(['a']);expect(pool.held()).toEqual(['a']);pool.setItems([]);expect(pool.held()).toEqual([])
  pool.get('a');pool.dispose();expect(pool.held()).toEqual([]);expect(pool.get('a')).toBeNull()
  vi.restoreAllMocks()
 })
})
