import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import opentype from 'opentype.js'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { createCinema2DesignParentGroupModel, createCinema2SourceInputModel } from '../parameters/Cinema2InspectorModel'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CINEMA2_GRAVITON_PRESET_ID, CINEMA2_GRAVITON_PRESET_MANIFEST as manifest } from '../presets/Cinema2GravitonPreset'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { GRAVITON_PATTERNS, Cinema2GravitonPerformance } from '../modules/graviton/Cinema2GravitonPerformance'
import { GRAVITON_LAYOUT_OPTIONS, resolveGravitonLayout, gravitonMetric } from '../modules/graviton/Cinema2GravitonTypography'
import { Cinema2GravitonScene } from '../modules/graviton/Cinema2GravitonScene'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import metrics from '../modules/graviton/Cinema2GravitonMetrics.generated.json'
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge'
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../../../../test/support/NightshiftMusicFixture'
const parameter=(name:string)=>manifest.parameters!.find(p=>p.id===`graviton-${name}`)!
const settings={text:'GRAVITON',font:'metal-vengeance' as const,tracking:.04,spacing:.84,size:.42,layout:'unified'}
function runner(initial: Record<string,unknown>={}) {
  const values:Record<string,unknown>={pattern:'attraction',patternChange:false,trigger:'beat',motion:.75,reactivity:.7,...initial}
  let revision=0,frameId=0,time=0
  const p=new Cinema2GravitonPerformance(i=>(i*.381966+.2)%1)
  const audio=new Cinema2AudioIntelligenceBridge({getFrame:()=>nightshiftMusicFixture({frameId:Math.round(time*1000),timeSec:time,bpm:Number(values.fixtureBpm??120),event:(values.fixtureEvent ?? 'beat') as NightshiftFixtureOptions['event'],beatIndex:Math.round(time*2),eventId:Math.round(time*2),advanceBeatGrid:true}),getPublicationMeta:()=>({sequence:frameId,publisherId:'graviton-unit',kind:'frame',publishedAtMs:time*1000})})
  const step=(nextTime:number,patch:Record<string,unknown>={},overrides:Partial<Cinema2ModuleFrameReadContext>={})=>{
    if(Object.hasOwn(patch,'pattern'))revision++
    Object.assign(values,patch);time=nextTime;frameId++
    const frame:Cinema2ModuleFrameReadContext={frameId,timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/20,contextGeneration:1,viewport:{width:960,height:540,dpr:1},audio:audio.capture(frameId),director:null,
      transport:{playing:true,paused:false,sourcePresent:true,animationActive:true,analysisActive:true,timeSec:time,trackId:'graviton-unit'},...overrides}
    p.update({frame,parameters:{get:(name:string)=>values[name],getAuthored:(name:string)=>values[name],getEditRevision:()=>revision,resolve:()=>null},targets:{}} as unknown as Cinema2ModuleUpdateContext)
    return p.inspect()
  }
  return {p,step,values}
}
describe('GRAVITON native contract',()=>{
  it('compiles, registers independently, owns exactly four design parents and five palette fields',()=>{
    const result=cinema2NativePresetRegistry.compile(CINEMA2_GRAVITON_PRESET_ID)
    expect(result.diagnostics).toEqual([]);expect(result.ok).toBe(true)
    expect(validateCinema2PresetAuthoringConventions({role:'keeper',manifest}).diagnostics).toEqual([])
    expect(new Set(manifest.parameters!.filter(p=>p.section==='Design').map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('pattern').options).toEqual(GRAVITON_PATTERNS)
    expect(manifest.parameters!.filter(p=>p.type==='color')).toHaveLength(5)
    expect(parameter('trigger').visibleWhen).toEqual([{kind:'parameter-equals',parameterId:'graviton-pattern-change',value:true}])
    expect(parameter('layout').metadata).toMatchObject({desktopOnly:true})
  })
  it('keeps text exclusively in Source and hides multiword layout for single-word content',()=>{
    const compiled=cinema2NativePresetRegistry.compile(CINEMA2_GRAVITON_PRESET_ID);if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics))
    const state=new Cinema2ParameterState(compiled.plan.parameters)
    const source=createCinema2SourceInputModel(compiled.plan,state.getSnapshot())
    expect(source.map(c=>c.definition.id)).toEqual(['graviton-text'])
    const model=JSON.stringify(createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot()))
    expect(model).not.toContain('"id":"graviton-layout"')
    expect(state.setPersistentValues({'graviton-text':'SAY IT','graviton-pattern-change':true}).ok).toBe(true)
    expect(JSON.stringify(createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot()))).toContain('"id":"graviton-layout"')
    expect(JSON.stringify(createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot(),{mobile:true}))).not.toContain('"id":"graviton-layout"')
    const serialized=state.serialize();const copy=new Cinema2ParameterState(compiled.plan.parameters)
    expect(copy.restore(serialized).ok).toBe(true);expect(copy.serialize()).toBe(serialized)
  })
})
describe('GRAVITON font',()=>{
  it('has no font control, always renders Metal Vengeance, and still loads settings saved with a font choice',()=>{
    expect(manifest.parameters!.some(p=>p.id==='graviton-font')).toBe(false)
    expect(manifest.modules![0]!.parameters).toMatchObject({font:'metal-vengeance'})
    expect(manifest.modules![0]!.parameterBindings).not.toHaveProperty('font')
    const compiled=cinema2NativePresetRegistry.compile(CINEMA2_GRAVITON_PRESET_ID);if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics))
    const saved=new Cinema2ParameterState(compiled.plan.parameters)
    expect(saved.setPersistentValues({'graviton-text':'KEPT'}).ok).toBe(true)
    const old=JSON.parse(saved.serialize());old.values['graviton-font']='anton'
    const restored=new Cinema2ParameterState(compiled.plan.parameters)
    expect(restored.restore(old).ok).toBe(true)
    expect(restored.getSnapshot().persistentValues).toMatchObject({'graviton-text':'KEPT'})
    expect(restored.getSnapshot().persistentValues).not.toHaveProperty('graviton-font')
  })
})
describe('GRAVITON typography',()=>{
  it.each(['A','DVYDRM','SAY IT','STAGELESS STUDIO','B8O0','Bass 2026!','A REALLY LONG ARTIST NAME','Été'])('fits and suspends %s in all five layouts',text=>{
    for(const {value:layout} of GRAVITON_LAYOUT_OPTIONS){const result=resolveGravitonLayout({...settings,text,layout})
      expect(result.glyphs.length).toBeGreaterThan(0)
      for(const g of result.glyphs){expect([g.x,g.y,g.z,g.scale,g.yaw].every(Number.isFinite)).toBe(true);expect(g.y-(g.metric.bounds[3]!-g.metric.bounds[1]!)/2*g.scale).toBeGreaterThanOrEqual(-.651)}
      expect(result.bounds.max[0]-result.bounds.min[0]).toBeLessThan(8)
    }
  })
  it('keeps whitespace empty, preserves case and reports safe glyph fallback',()=>{
    expect(resolveGravitonLayout({...settings,text:'   \t\n'}).glyphs).toEqual([])
    expect(resolveGravitonLayout({...settings,text:'Bass 2026!'}).glyphs.map(g=>g.character).join('')).toBe('Bass2026!')
    expect(gravitonMetric('!', 'metal-vengeance').key).toBe('metal-vengeance:!')
    expect(gravitonMetric('🎚','metal-vengeance')).toMatchObject({key:'anton:?',fallback:true})
    expect(resolveGravitonLayout({...settings,text:'W'.repeat(100)}).truncated).toBe(true)
    expect(createHash('sha256').update(readFileSync('public/cinema2/fonts/graviton.ttf')).digest('hex')).toBe(metrics.provenance.sha256)
  })
})
describe('GRAVITON musical authority',()=>{
  it.each(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS.map(t=>t.value))('uses fresh canonical %s identities without replaying stale events',trigger=>{
    const event=trigger==='kick'?'kick':trigger==='snare'?'snare':trigger==='drop'?'drop':trigger==='phrase'?'phrase':trigger==='downbeat'?'downbeat':trigger.startsWith('bar')?'bar':'beat'
    const r=runner({trigger,patternChange:true,fixtureEvent:event})
    r.step(15.5);r.step(16)
    expect(r.p.pattern).not.toBe('attraction')
    const next=r.p.pattern;r.step(16);expect(r.p.pattern).toBe(next)
    r.step(16,{pattern:'counterorbit'});expect(r.p.pattern).toBe('counterorbit');r.step(16);expect(r.p.pattern).toBe('counterorbit')
  })
  it('changes idle patterns immediately even when the transport delta is zero',()=>{
    const r=runner();r.step(0);r.step(0,{pattern:'counterorbit'},{deltaTimeSec:0,transport:{playing:false,paused:false,sourcePresent:false,animationActive:false,analysisActive:false,timeSec:0,trackId:null}})
    expect(r.p.weights[6]).toBe(1)
  })

  it('holds authored patterns with cycling off and immediately accepts edits while cycling remains enabled',()=>{
    const r=runner();r.step(0);r.step(.5);expect(r.p.pattern).toBe('attraction')
    r.step(1,{patternChange:true});r.step(1.5);expect(r.p.pattern).not.toBe('attraction')
    r.step(1.5,{pattern:'counterorbit'});expect(r.p.pattern).toBe('counterorbit');r.step(1.5);expect(r.p.pattern).toBe('counterorbit')
    r.step(2);expect(r.p.pattern).not.toBe('counterorbit');expect(r.values.pattern).toBe('counterorbit');expect(r.values.patternChange).toBe(true)
  })
  it('blends interrupted pattern changes from the actual displayed field',()=>{
    const r=runner();r.step(0);r.step(.05,{pattern:'accretion'});r.step(.1)
    const before=[...r.p.weights];r.step(.15,{pattern:'counterorbit'})
    expect(r.p.weights[4]).toBeGreaterThan(0);expect(r.p.weights[0]).toBeLessThan(before[0]!)
    expect(r.p.weights.reduce((a,b)=>a+b)).toBeCloseTo(1,8)
  })
  it('reacts with automation off, freezes on pause, clears on seek and honors zero reactivity',()=>{
    const r=runner({sub:1,energy:1,kick:1});r.step(0);for(let i=1;i<20;i++)r.step(i*.05)
    expect(r.p.pressure).toBeGreaterThan(.1);expect(r.p.kick).toBeGreaterThan(0)
    const phase=r.p.phase,heat=r.p.pressure
    r.step(1,{}, {transport:{playing:false,paused:true,sourcePresent:true,animationActive:false,analysisActive:true,timeSec:1,trackId:'graviton-unit'}})
    expect(r.p.phase).toBe(phase);expect(r.p.pressure).toBe(heat)
    r.step(0);expect(r.p.pressure).toBeLessThan(.1)
    r.step(.05,{reactivity:0});expect(r.p.pressure+r.p.kick+r.p.snare+r.p.drop).toBe(0)
  })

})
it('builds real supplied font geometry, caches edits, honors effect zeros and disposes resources',()=>{
  const bytes=readFileSync('public/cinema2/fonts/graviton.ttf'),font=opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  const root=new THREE.Group(),library={THREE} as unknown as Cinema2ThreeLibrary,r=runner({text:'B8O0',font:'metal-vengeance',fieldGlow:0,particleDensity:0,shardTrail:0,shadow:0})
  const scene=new Cinema2GravitonScene(library,root,{font,textures:Array.from({length:7},()=>new THREE.Texture())});r.step(0);scene.apply(r.p,'low')
  const before=scene.inspect();expect(before.glyphCount).toBe(4);expect(scene.estimateGpuBytes()).toBeGreaterThan(10000)
  scene.apply(r.p,'low');expect(scene.inspect().rebuilds).toBe(before.rebuilds);expect(scene.inspect().particleCount).toBe(0)
  let disposed=0;root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh)m.geometry.addEventListener('dispose',()=>disposed++)})
  scene.dispose();scene.dispose();expect(root.children.length).toBe(0);expect(disposed).toBeGreaterThan(0)
})

import { gravitPose } from '../modules/graviton/Cinema2GravitonField'
it('keeps all ten field routes finite, deterministic, distinct and clear of the hero at control extremes',()=>{
  const r=runner(),out=new Float64Array(4),bounds={x:2.7,y:.7,z:.6,cy:0},signatures=new Set<string>()
  for(const pattern of GRAVITON_PATTERNS){
    r.step(0,{pattern:pattern.value},{transport:{playing:false,paused:false,sourcePresent:false,animationActive:false,analysisActive:false,timeSec:0,trackId:null}})
    const signature:number[]=[]
    for(const limit of [0,1]){r.values.fieldRadius=limit;r.values.captureDistance=limit;r.values.gravityStrength=limit;r.values.inclinationSpread=limit
      for(let i=0;i<480;i++){
        gravitPose(i,1.2,r.p,bounds,out);expect(Array.from(out).every(Number.isFinite)).toBe(true)
        expect(Math.hypot(out[0]!/(2.7+.24+limit*.6+.18),out[1]!/(.7+.24+limit*.6+.18))).toBeGreaterThanOrEqual(.99999)
        if(i<3)signature.push(...out)
      }
    }
    signatures.add(signature.map(n=>n.toFixed(4)).join(','))
  }
  expect(signatures.size).toBe(10)
})

it('keeps live numeric extremes finite, budgets populations and releases replaced glyph geometry',()=>{
  const bytes=readFileSync('public/cinema2/fonts/graviton.ttf'),font=opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  const root=new THREE.Group(),r=runner({text:'B8O0',font:'metal-vengeance'}),scene=new Cinema2GravitonScene({THREE} as unknown as Cinema2ThreeLibrary,root,{font,textures:Array.from({length:7},()=>new THREE.Texture())})
  let now=0
  const timer=vi.spyOn(performance,'now').mockImplementation(()=>now)
  try {
    r.step(0);scene.apply(r.p,'high')
    for(const control of manifest.parameters!.filter(p=>p.type==='float'||p.type==='integer')){
      if(['graviton-camera-amount','graviton-bloom','graviton-finish'].includes(control.id))continue // Shared effect/camera bindings are checked by compiler and browser.
      const name=control.id.slice(9).replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase())
      for(const value of [control.min,control.defaultValue,control.max]){
        r.values[name]=value;scene.apply(r.p,'high');now+=100;scene.apply(r.p,'high')
        root.traverse(o=>{expect(o.matrix.elements.every(Number.isFinite)).toBe(true);const mesh=o as THREE.InstancedMesh
          if(mesh.isInstancedMesh)expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite)).toBe(true)})
      }
      delete r.values[name]
    }
    for(const [quality,cap] of [['low',160],['medium',320],['high',480]] as const){r.values.shardCount=480;scene.apply(r.p,quality);expect(scene.inspect().shardCount).toBe(cap)}
    let released=0;root.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh)mesh.geometry.addEventListener('dispose',()=>released++)})
    for(const text of ['A','STAGELESS STUDIO','B8O0','']){r.values.text=text;scene.apply(r.p,'low');now+=100;scene.apply(r.p,'low')}
    expect(released).toBeGreaterThan(0);expect(scene.inspect().glyphCount).toBe(0)
  }finally{timer.mockRestore();scene.dispose()}
})
it('restores authored spatial values for zero motion, lockoff and zero music reactivity',()=>{
  const p=new Cinema2GravitonPerformance(i=>(i*.3)%1)
  for(const authored of [{motion:0,reactivity:.7},{motionSafety:'lockoff',reactivity:.7},{reactivity:0}]){
    p.update({frame:{frameId:1,elapsedTimeSec:0,deltaTimeSec:.05,contextGeneration:1,viewport:{width:960,height:540,dpr:1},audio:null,director:null},parameters:{get:(n:string)=>n==='fieldRadius'?1:authored[n as keyof typeof authored],getAuthored:(n:string)=>n==='fieldRadius'?.2:authored[n as keyof typeof authored]},targets:{}} as unknown as Cinema2ModuleUpdateContext)
    expect(p.n('fieldRadius',.6)).toBe(.2)
  }
})

it.each([90,142,150,156])('uses the shared %s BPM clock without manufacturing triggers for incomplete live input',bpm=>{
  const r=runner({fixtureBpm:bpm,patternChange:false});r.step(0)
  for(let i=1;i<=80;i++)r.step(i*.05)
  expect(r.p.phase).toBeGreaterThan(.18);expect(r.p.pattern).toBe('attraction')
  const before=r.p.phase
  r.step(4.05,{patternChange:true},{audio:null,mood:null,transport:{playing:true,paused:false,sourcePresent:true,animationActive:true,analysisActive:true,timeSec:4.05,trackId:'live-no-grid'}})
  r.step(4.1,{}, {audio:null,mood:null,transport:{playing:true,paused:false,sourcePresent:true,animationActive:true,analysisActive:true,timeSec:4.1,trackId:'live-no-grid'}})
  expect(r.p.pattern).toBe('attraction');expect(r.p.phase).toBeLessThan(before);expect(r.p.inspect().patternControlsAutomatic).toBe(false)
})

function liveScene(initial:Record<string,unknown>={}){
  const bytes=readFileSync('public/cinema2/fonts/graviton.ttf'),font=opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  const root=new THREE.Group(),r=runner({text:'SAY IT',font:'metal-vengeance',...initial})
  const scene=new Cinema2GravitonScene({THREE} as unknown as Cinema2ThreeLibrary,root,{font,textures:Array.from({length:7},()=>new THREE.Texture())})
  r.step(0);scene.apply(r.p,'high')
  const letters=()=>root.getObjectByName('graviton-editable-hero')!.children
  const material=()=>(letters()[0]!.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial
  return {root,r,scene,letters,material}
}
describe('GRAVITON letter material',()=>{
  it('ships the credited "Metal vent" maps unchanged and puts them on the letters only',()=>{
    const folder='public/cinema2/materials/graviton',record=JSON.parse(readFileSync(`${folder}/letter-provenance.json`,'utf8')) as {author:string;license:string;maps:{role:string;sha256:string}[]}
    expect(record.license).toContain('CC-BY-4.0')
    expect(readFileSync('public/cinema2/licenses/GRAVITON-Metal-Vent.txt','utf8')).toContain('Luke.G')
    for(const map of record.maps)expect(createHash('sha256').update(readFileSync(`${folder}/letter-${map.role}.webp`)).digest('hex')).toBe(map.sha256)
    const textures=Array.from({length:7},()=>new THREE.Texture()),root=new THREE.Group(),r=runner({text:'A'})
    const scene=new Cinema2GravitonScene({THREE} as unknown as Cinema2ThreeLibrary,root,{font:opentype.parse(new Uint8Array(readFileSync('public/cinema2/fonts/graviton.ttf')).buffer),textures})
    r.step(0);scene.apply(r.p,'high')
    const letter=(root.getObjectByName('graviton-editable-hero')!.children[0]!.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial
    const shard=(root.getObjectByName('graviton-faceted-orbital-cohorts') as THREE.Mesh).material as THREE.MeshStandardMaterial
    expect([letter.map,letter.metalnessMap,letter.roughnessMap,letter.normalMap]).toEqual([textures[4],textures[5],textures[5],textures[6]])
    expect(shard.map).toBe(textures[0]);expect(letter.roughness).toBeCloseTo(1,5)
    scene.dispose()
  })
})
describe('GRAVITON controls',()=>{
  it('has one Gravity Strength, no Text Depth, and still loads settings saved with the removed controls',()=>{
    for(const name of ['text-depth','attraction-strength','repulsion-strength'])expect(parameter(name)).toBeUndefined()
    expect(parameter('gravity-strength').label).toBe('Gravity Strength')
    expect(parameter('shard-count').max).toBe(480)
    const compiled=cinema2NativePresetRegistry.compile(CINEMA2_GRAVITON_PRESET_ID);if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics))
    const old=JSON.parse(new Cinema2ParameterState(compiled.plan.parameters).serialize())
    Object.assign(old.values,{'graviton-text-depth':.9,'graviton-attraction-strength':.2,'graviton-repulsion-strength':.8})
    expect(new Cinema2ParameterState(compiled.plan.parameters).restore(old).ok).toBe(true)
  })
  it('applies spacing and scale edits on the next frame, reusing the letter meshes',()=>{
    const {r,scene,letters}=liveScene()
    const meshes=[...letters()],gap=()=>letters()[1]!.position.x-letters()[0]!.position.x
    let before=gap();r.values.tracking=.5;scene.apply(r.p,'high');expect(gap()).toBeGreaterThan(before)
    before=letters()[0]!.scale.x;r.values.glyphScale=1.5;scene.apply(r.p,'high');expect(letters()[0]!.scale.x).toBeCloseTo(before*2,5)
    expect(letters()).toEqual(meshes);scene.dispose()
  })
  it('changes the picture across the whole Letter Scale, Letter Spacing and Word Spacing ranges',()=>{
    const width=(patch:Partial<typeof settings>&{text?:string})=>{const b=resolveGravitonLayout({...settings,size:.65,...patch}).bounds;return b.max[0]-b.min[0]}
    for(const text of ['GRAVITON','STAGELESS STUDIO']){
      const sizes=[.35,.5,.65,1,1.25,1.5].map(size=>width({text,size}))
      sizes.slice(1).forEach((w,i)=>expect(w).toBeGreaterThan(sizes[i]!*1.1))
      expect(width({text,tracking:.5})).toBeGreaterThan(width({text,tracking:.04})*1.2)
    }
    expect(width({text:'SAY IT',spacing:3})).toBeGreaterThan(width({text:'SAY IT',spacing:.84})+1.5)
    // Word spacing never shrinks the letters.
    expect(resolveGravitonLayout({...settings,text:'SAY IT',spacing:3}).glyphs[0]!.scale).toBe(resolveGravitonLayout({...settings,text:'SAY IT',spacing:0}).glyphs[0]!.scale)
    for(const layout of ['depth','offset','orbit']){
      const apart=(spacing:number)=>{const g=resolveGravitonLayout({...settings,text:'SAY IT',layout,spacing}).glyphs,a=g[0]!,b=g[g.length-1]!;return Math.abs(b.x-a.x)+Math.abs(b.z-a.z)}
      expect(apart(3)).toBeGreaterThan(apart(.84)+2)
    }
  })
  it('scatters shards through the space at maximum Capture Distance',()=>{
    const r=runner(),out=new Float64Array(4),bounds={x:3,y:.8,z:.4,cy:0}
    r.step(0)
    const sample=(captureDistance:number)=>{r.values.captureDistance=captureDistance;return Array.from({length:480},(_,i)=>{gravitPose(i,1.2,r.p,bounds,out);return [out[0]!,out[1]!,out[2]!] as const})}
    const near=sample(.3),far=sample(1),beyond=(points:typeof near)=>points.filter(([x,y])=>Math.abs(x)>8||Math.abs(y)>4.5).length
    expect(beyond(near)).toBe(0);expect(beyond(far)).toBeGreaterThan(80);expect(beyond(far)).toBeLessThan(400)
    expect(Math.min(...far.map(p=>p[2]))).toBeLessThan(-5);expect(Math.max(...far.map(p=>p[2]))).toBeGreaterThan(2.5)
  })
  it('flashes letters and shards on a kick only while Flash Accents is on',()=>{
    const {r,scene,material}=liveScene({kick:1});const shards=()=>(scene as unknown as {shardMetal:THREE.MeshStandardMaterial}).shardMetal
    r.step(.05);expect(r.p.flash).toBeGreaterThan(.5)
    r.values.flashAccents=true;scene.apply(r.p,'high');const lit=[material().emissiveIntensity,shards().emissiveIntensity]
    r.values.flashAccents=false;scene.apply(r.p,'high')
    expect(lit[0]!).toBeGreaterThan(material().emissiveIntensity*4);expect(lit[1]!).toBeGreaterThan(.5);expect(shards().emissiveIntensity).toBe(0)
    scene.dispose()
  })
  it('drives Light Spill, Field Glow and Particle Density independently, each removed at zero',()=>{
    const {root,r,scene}=liveScene({fieldGlow:1,lightSpill:0,particleDensity:1})
    const spill=()=>(scene as unknown as {spill:{strength:{value:number}}}).spill.strength.value
    const halos=()=>root.children.filter(o=>o.name==='graviton-field-glow') as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>[]
    expect(spill()).toBe(0);expect(halos().every(h=>h.visible&&h.material.opacity>.5)).toBe(true)
    expect(scene.inspect().particleCount).toBe(1200)
    Object.assign(r.values,{fieldGlow:0,lightSpill:1,particleDensity:0});scene.apply(r.p,'high')
    expect(spill()).toBeGreaterThan(.6);expect(halos().every(h=>!h.visible)).toBe(true);expect(scene.inspect().particleCount).toBe(0)
    scene.dispose();expect(root.children).toHaveLength(0)
  })
})
