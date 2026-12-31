import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import opentype from 'opentype.js'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { createCinema2DesignParentGroupModel, createCinema2SourceInputModel } from '../parameters/Cinema2InspectorModel'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CINEMA2_AFTERBURN_PRESET_ID, CINEMA2_AFTERBURN_PRESET_MANIFEST as manifest } from '../presets/Cinema2AfterburnPreset'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { AFTERBURN_PATTERNS, Cinema2AfterburnPerformance } from '../modules/afterburn/Cinema2AfterburnPerformance'
import { AFTERBURN_LAYOUT_OPTIONS, resolveAfterburnLayout, afterburnMetric } from '../modules/afterburn/Cinema2AfterburnTypography'
import { Cinema2AfterburnScene } from '../modules/afterburn/Cinema2AfterburnScene'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import metrics from '../modules/afterburn/Cinema2AfterburnMetrics.generated.json'
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge'
import { Cinema2ChoreographyRuntime } from '../choreography/Cinema2ChoreographyRuntime'
import { Cinema2VisualDirector } from '../director/Cinema2VisualDirector'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../../../../test/support/NightshiftMusicFixture'
// The supplied slab's two parts, stood in by boxes.
const lava=()=>new THREE.Group().add(...['lava','crust'].map(name=>new THREE.Mesh(new THREE.BoxGeometry(1,.02,1),new THREE.MeshStandardMaterial({name}))))
const parameter=(name:string)=>manifest.parameters!.find(p=>p.id===`afterburn-${name}`)!
const settings={text:'AFTERBURN',font:'progress' as const,tracking:.04,spacing:.84,size:.42,layout:'unified'}
function runner(initial: Record<string,unknown>={}) {
  const values:Record<string,unknown>={pattern:'ignition',patternChange:false,trigger:'beat',motion:.75,reactivity:.7,...initial}
  let revision=0,frameId=0,time=0
  const p=new Cinema2AfterburnPerformance(i=>(i*.381966+.2)%1)
  const audio=new Cinema2AudioIntelligenceBridge({getFrame:()=>nightshiftMusicFixture({frameId:Math.round(time*1000),timeSec:time,event:(values.fixtureEvent ?? 'beat') as NightshiftFixtureOptions['event'],beatIndex:Math.round(time*2),eventId:Math.round(time*2),advanceBeatGrid:true}),getPublicationMeta:()=>({sequence:frameId,publisherId:'afterburn-unit',kind:'frame',publishedAtMs:time*1000})})
  const step=(nextTime:number,patch:Record<string,unknown>={},overrides:Partial<Cinema2ModuleFrameReadContext>={})=>{
    if(Object.hasOwn(patch,'pattern'))revision++
    Object.assign(values,patch);time=nextTime;frameId++
    const frame:Cinema2ModuleFrameReadContext={frameId,timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/20,contextGeneration:1,viewport:{width:960,height:540,dpr:1},audio:audio.capture(frameId),director:null,
      transport:{playing:true,paused:false,sourcePresent:true,animationActive:true,analysisActive:true,timeSec:time,trackId:'afterburn-unit'},...overrides}
    p.update({frame,parameters:{get:(name:string)=>values[name],getAuthored:(name:string)=>values[name],getEditRevision:()=>revision,resolve:()=>null},targets:{}} as unknown as Cinema2ModuleUpdateContext)
    return p.inspect()
  }
  return {p,step,values}
}
describe('AFTERBURN native contract',()=>{
  it('stands on the lava slab, with bloom reading the scene and no mirror floor over it',()=>{
    expect(manifest.effects!.map(effect=>effect.id)).toEqual(['afterburn-bloom-effect','afterburn-finish-effect'])
    expect(manifest.render!.passes.map(pass=>pass.id)).toEqual(['afterburn-scene-pass','afterburn-bloom-pass','afterburn-finish-pass'])
  })
  it('compiles, registers independently, owns exactly four design parents and five palette fields',()=>{
    const result=cinema2NativePresetRegistry.compile(CINEMA2_AFTERBURN_PRESET_ID)
    expect(result.diagnostics).toEqual([]);expect(result.ok).toBe(true)
    expect(validateCinema2PresetAuthoringConventions({role:'keeper',manifest}).diagnostics).toEqual([])
    expect(new Set(manifest.parameters!.filter(p=>p.section==='Design').map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('pattern').options).toEqual(AFTERBURN_PATTERNS)
    expect(manifest.parameters!.filter(p=>p.type==='color')).toHaveLength(5)
    expect(parameter('trigger').visibleWhen).toEqual([{kind:'parameter-equals',parameterId:'afterburn-pattern-change',value:true}])
    expect(parameter('layout').metadata).toMatchObject({desktopOnly:true})
  })
  it('keeps text/font exclusively in Source and hides multiword layout for single-word content',()=>{
    const compiled=cinema2NativePresetRegistry.compile(CINEMA2_AFTERBURN_PRESET_ID);if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics))
    const state=new Cinema2ParameterState(compiled.plan.parameters)
    const source=createCinema2SourceInputModel(compiled.plan,state.getSnapshot())
    expect(source.map(c=>c.definition.id)).toEqual(['afterburn-text','afterburn-font'])
    const model=JSON.stringify(createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot()))
    expect(model).not.toContain('"id":"afterburn-layout"')
    expect(state.setPersistentValues({'afterburn-text':'SAY IT','afterburn-pattern-change':true}).ok).toBe(true)
    expect(JSON.stringify(createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot()))).toContain('"id":"afterburn-layout"')
    expect(JSON.stringify(createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot(),{mobile:true}))).not.toContain('"id":"afterburn-layout"')
    const serialized=state.serialize();const copy=new Cinema2ParameterState(compiled.plan.parameters)
    expect(copy.restore(serialized).ok).toBe(true);expect(copy.serialize()).toBe(serialized)
  })
})
describe('AFTERBURN typography',()=>{
  it.each(['A','DVYDRM','SAY IT','STAGELESS STUDIO','B8O0','Bass 2026!','A REALLY LONG ARTIST NAME','Été'])('fits and grounds %s in all five layouts',text=>{
    for(const {value:layout} of AFTERBURN_LAYOUT_OPTIONS){const result=resolveAfterburnLayout({...settings,text,layout})
      expect(result.glyphs.length).toBeGreaterThan(0)
      for(const g of result.glyphs){expect([g.x,g.y,g.z,g.scale,g.yaw].every(Number.isFinite)).toBe(true);expect(g.y-(g.metric.bounds[3]!-g.metric.bounds[1]!)/2*g.scale).toBeGreaterThanOrEqual(-.884)}
      expect(result.bounds.max[0]-result.bounds.min[0]).toBeLessThan(8)
    }
  })
  it('keeps whitespace empty, preserves case and reports safe glyph fallback',()=>{
    expect(resolveAfterburnLayout({...settings,text:'   \t\n'}).glyphs).toEqual([])
    expect(resolveAfterburnLayout({...settings,text:'Bass 2026!'}).glyphs.map(g=>g.character).join('')).toBe('Bass2026!')
    expect(afterburnMetric('!', 'progress').key).toBe('anton:!')
    expect(afterburnMetric('🎚','progress')).toMatchObject({key:'anton:?',fallback:true})
    expect(resolveAfterburnLayout({...settings,text:'W'.repeat(100)}).truncated).toBe(true)
    expect(createHash('sha256').update(readFileSync('public/cinema2/fonts/afterburn.ttf')).digest('hex')).toBe(metrics.provenance.sha256)
  })
})
describe('AFTERBURN musical authority',()=>{
  it.each(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS.map(t=>t.value))('uses fresh canonical %s identities without replaying stale events',trigger=>{
    const event=trigger==='kick'?'kick':trigger==='snare'?'snare':trigger==='drop'?'drop':trigger==='phrase'?'phrase':trigger==='downbeat'?'downbeat':trigger.startsWith('bar')?'bar':'beat'
    const r=runner({trigger,patternChange:true,fixtureEvent:event})
    r.step(15.5);r.step(16)
    expect(r.p.pattern).not.toBe('ignition')
    const next=r.p.pattern;r.step(16);expect(r.p.pattern).toBe(next)
    r.step(16,{pattern:'forge'});expect(r.p.pattern).toBe('forge');r.step(16);expect(r.p.pattern).toBe('forge')
  })
  it('changes idle patterns immediately even when the transport delta is zero',()=>{
    const r=runner();r.step(0);r.step(0,{pattern:'forge'},{deltaTimeSec:0,transport:{playing:false,paused:false,sourcePresent:false,animationActive:false,analysisActive:false,timeSec:0,trackId:null}})
    expect(r.p.weights[6]).toBe(1)
  })

  it('holds authored patterns with cycling off and immediately accepts edits while cycling remains enabled',()=>{
    const r=runner();r.step(0);r.step(.5);expect(r.p.pattern).toBe('ignition')
    r.step(1,{patternChange:true});r.step(1.5);expect(r.p.pattern).not.toBe('ignition')
    r.step(1.5,{pattern:'forge'});expect(r.p.pattern).toBe('forge');r.step(1.5);expect(r.p.pattern).toBe('forge')
    r.step(2);expect(r.p.pattern).not.toBe('forge');expect(r.values.pattern).toBe('forge');expect(r.values.patternChange).toBe(true)
  })
  it('blends interrupted pattern changes from the actual displayed field',()=>{
    const r=runner();r.step(0);r.step(.05,{pattern:'meltdown'});r.step(.1)
    const before=[...r.p.weights];r.step(.15,{pattern:'forge'})
    expect(r.p.weights[4]).toBeGreaterThan(0);expect(r.p.weights[0]).toBeLessThan(before[0]!)
    expect(r.p.weights.reduce((a,b)=>a+b)).toBeCloseTo(1,8)
  })
  it('reacts with automation off, freezes on pause, clears on seek and honors zero reactivity',()=>{
    const r=runner({sub:1,energy:1,kick:1});r.step(0);for(let i=1;i<20;i++)r.step(i*.05)
    expect(r.p.stored).toBeGreaterThan(.1);expect(r.p.kick).toBeGreaterThan(0)
    const phase=r.p.phase,heat=r.p.stored
    r.step(1,{}, {transport:{playing:false,paused:true,sourcePresent:true,animationActive:false,analysisActive:true,timeSec:1,trackId:'afterburn-unit'}})
    expect(r.p.phase).toBe(phase);expect(r.p.stored).toBe(heat)
    r.step(0);expect(r.p.stored).toBeLessThan(.1)
    r.step(.05,{reactivity:0});expect(r.p.stored+r.p.kick+r.p.snare+r.p.drop).toBe(0)
  })
  it('keeps heat bounded and uses independent heating and cooling constants',()=>{
    const charge=(rate:number)=>{const r=runner({sub:1,heatingRate:rate});for(let i=0;i<20;i++)r.step(i*.05);return r.p.stored}
    expect(charge(1)).toBeGreaterThan(charge(0)*2)
    const release=(rate:number)=>{const r=runner({sub:1,heatingRate:1,coolingRate:rate});for(let i=0;i<40;i++)r.step(i*.05);for(let i=40;i<60;i++)r.step(i*.05,{sub:0});return r.p.stored}
    expect(release(1)).toBeLessThan(release(0))
  })
})
it('builds real supplied font geometry, caches edits, honors effect zeros and disposes resources',()=>{
  const bytes=readFileSync('public/cinema2/fonts/afterburn.ttf'),font=opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  const root=new THREE.Group(),library={THREE} as unknown as Cinema2ThreeLibrary,r=runner({text:'B8O0',font:'progress',emission:0,embers:0,haze:0,shadow:0})
  const scene=new Cinema2AfterburnScene(library,root,font,lava());r.step(0);scene.apply(r.p,'low')
  const before=scene.inspect();expect(before.glyphCount).toBe(4);expect(scene.estimateGpuBytes()).toBeGreaterThan(10000)
  scene.apply(r.p,'low');expect(scene.inspect().rebuilds).toBe(before.rebuilds);expect(scene.inspect().emberCount).toBe(0)
  let disposed=0;root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh)m.geometry.addEventListener('dispose',()=>disposed++)})
  scene.dispose();scene.dispose();expect(root.children.length).toBe(0);expect(disposed).toBeGreaterThan(0)
})

it('keeps apparatus animation on the shared blended field without allocating geometry',async()=>{
  const { Cinema2AfterburnForge, sampleAfterburnApparatus }=await import('../modules/afterburn/Cinema2AfterburnForge')
  const r=runner(), forge=new Cinema2AfterburnForge({THREE} as unknown as Cinema2ThreeLibrary,lava())
  const colors=[new THREE.Color('#34373B'),new THREE.Color('#FF762D'),new THREE.Color('#B32C26'),new THREE.Color('#FFE1A2')] as const
  r.step(0)
  const geometries=[...forge.geometries()]
  const signatures=new Set<string>()
  for(let pattern=0;pattern<10;pattern++) {
    r.p.weights.fill(0);r.p.weights[pattern]=1;r.p.phase=.71
    const samples=[0,.5,1].flatMap(x=>[0,.5,1].map(y=>sampleAfterburnApparatus(r.p,x,y)))
    expect(samples.every(n=>n>=0&&n<=1)).toBe(true);signatures.add(samples.map(n=>n.toFixed(4)).join(','))
    forge.apply(r.p,'high',...colors)
    expect([...forge.geometries()]).toEqual(geometries)
  }
  expect(signatures.size).toBe(10)
  r.p.weights.fill(0);r.p.weights[0]=.4;r.p.weights[4]=.6
  const blended=sampleAfterburnApparatus(r.p,.3,.7)
  r.p.weights[0]=1;r.p.weights[4]=0;const ignition=sampleAfterburnApparatus(r.p,.3,.7)
  r.p.weights[0]=0;r.p.weights[4]=1;const meltdown=sampleAfterburnApparatus(r.p,.3,.7)
  expect(blended).toBeCloseTo(ignition*.4+meltdown*.6)
  const triangles=(quality:'high'|'medium'|'low')=>{forge.apply(r.p,quality,...colors);let total=0;forge.root.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh)total+=(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3});return total}
  expect(triangles('high')).toBeGreaterThan(triangles('medium'));expect(triangles('medium')).toBeGreaterThan(triangles('low'))
  let disposed=0;for(const g of geometries)g.addEventListener('dispose',()=>disposed++)
  forge.dispose();forge.dispose();expect(disposed).toBe(geometries.length);expect(forge.root.children).toHaveLength(0)
})

it('counts each owned geometry once and adds only cache and instance buffers to bridge accounting',async()=>{
  const { measureObject }=await import('../modules/three/Cinema2ThreeAssetCache')
  const bytes=readFileSync('public/cinema2/fonts/afterburn.ttf'),font=opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  for(let activation=0;activation<3;activation++) {
    const root=new THREE.Group(),r=runner({text:'B8O0',thickness:.72,bevel:.32})
    const scene=new Cinema2AfterburnScene({THREE} as unknown as Cinema2ThreeLibrary,root,font,lava());r.step(0);scene.apply(r.p,'low')
    expect(measureObject(root).bytes+scene.estimateAdditionalGpuBytes()).toBe(scene.estimateGpuBytes())
    const count=scene.rebuilds
    for(let frame=1;frame<10;frame++){r.step(frame*.05,{sub:.8,kick:.6});scene.apply(r.p,'low')}
    expect(scene.rebuilds).toBe(count)
    root.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh){const positions=mesh.geometry.getAttribute('position');expect(Array.from(positions.array).every(Number.isFinite)).toBe(true)}})
    scene.dispose();expect(root.children).toHaveLength(0)
  }
})

it.each([{font:'anton',text:'B8O0'},{font:'progress',text:'Bass 2026!'},{font:'progress',text:'🎚Été'}])('builds nonempty alternate/fallback contours: $font $text',({font,text})=>{
  const bytes=readFileSync('public/cinema2/fonts/afterburn.ttf'),parsed=opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  const root=new THREE.Group(),r=runner({font,text}),scene=new Cinema2AfterburnScene({THREE} as unknown as Cinema2ThreeLibrary,root,parsed,lava())
  r.step(0);scene.apply(r.p,'low');expect(scene.inspect().glyphVertices).toBeGreaterThan(0)
  const textRoot=root.getObjectByName('afterburn-editable-metal')!
  textRoot.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh)expect(mesh.geometry.getAttribute('position').count).toBeGreaterThan(0)})
  scene.dispose()
})

it('drives the dark stage lights from the music, behind reactivity, Flash Accents and Motion Safety',()=>{
  const lights=manifest.lighting!.lights
  expect(lights.find(l=>l.type==='ambient')!.intensity).toBeLessThan(.05)
  const rules=manifest.choreography!.rules!.filter(r=>!String(r.id).startsWith('afterburn-auto')&&r.actions.some(a=>a.target.kind==='light'))
  const hits=rules.filter(r=>r.actions[0]!.operation==='envelope')
  expect(hits.map(r=>r.source.signal).sort()).toEqual(['drop','drop','kick','snare'])
  for(const rule of rules)expect(rule.strengthParameter).toEqual({$ref:'afterburn-reactivity'})
  for(const rule of hits)expect(rule.enabledWhen?.map(c=>(c as {parameterId:string}).parameterId)).toEqual(['afterburn-flash-accents','afterburn-motion-safety'])
})

/** Plays the authored choreography through the production runtime and reads the resolved light levels. */
function lightLevels(event:'kick'|'snare',values:Record<string,boolean|number|string>={}) {
  const compiled=cinema2NativePresetRegistry.compile(CINEMA2_AFTERBURN_PRESET_ID);if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics))
  const plan=compiled.plan,state=new Cinema2ParameterState(plan.parameters)
  if(Object.keys(values).length)expect(state.setPersistentValues(Object.fromEntries(Object.entries(values).map(([k,v])=>[`afterburn-${k}`,v]))).ok).toBe(true)
  const resolver=new Cinema2FinalValueResolver(plan.targets,{resolveBaseValue:t=>t.parameterId==null?t.authoredBaseValue:state.getValue(t.parameterId)})
  const runtime=new Cinema2ChoreographyRuntime(plan,state,resolver),director=new Cinema2VisualDirector()
  let time=0,frameId=0,hitAt=-1
  const bridge=new Cinema2AudioIntelligenceBridge({getFrame:()=>nightshiftMusicFixture({frameId,timeSec:time,event:time===hitAt?event:null,eventId:7,advanceBeatGrid:true}),getPublicationMeta:()=>({sequence:frameId,publisherId:'afterburn-lights',kind:'frame',publishedAtMs:time*1000})})
  const play=(next:number)=>{const delta=next-time;time=next;frameId++;const audio=bridge.capture(frameId)
    runtime.update({frameId,timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:delta,contextGeneration:1,viewport:{width:960,height:540,dpr:1},audio,director:director.capture(audio)} as Cinema2ModuleFrameReadContext)}
  const level=(name:'key'|'rim')=>resolver.resolve(plan.targets.targets.find(t=>t.kind==='light'&&t.ownerId===`afterburn-${name}`&&t.property==='intensity')!.id).value as number
  for(let i=1;i<=20;i++)play(i*.05)
  const rest={key:level('key'),rim:level('rim')}
  hitAt=1.05;play(1.05);play(1.08)
  return {rest,hit:{key:level('key'),rim:level('rim')}}
}
it('lifts the key light on a kick and the rim light on a snare, and holds both when accents are off',()=>{
  const kick=lightLevels('kick');expect(kick.hit.key).toBeGreaterThan(kick.rest.key*1.5);expect(kick.hit.rim).toBeCloseTo(kick.rest.rim,3)
  const snare=lightLevels('snare');expect(snare.hit.rim).toBeGreaterThan(snare.rest.rim*1.5);expect(snare.hit.key).toBeCloseTo(snare.rest.key,3)
  const switches:Record<string,boolean|number|string>[]=[{'flash-accents':false},{'motion-safety':'lockoff'},{'master-intensity':0}]
  for(const off of switches){const held=lightLevels('kick',off);expect(held.hit.key).toBeCloseTo(held.rest.key,3)}
})
