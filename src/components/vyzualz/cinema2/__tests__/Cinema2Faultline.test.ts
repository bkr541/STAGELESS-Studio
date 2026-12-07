import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { createCinema2DesignParentGroupModel, createCinema2SourceInputModel } from '../parameters/Cinema2InspectorModel'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CINEMA2_FAULTLINE_PRESET_ID, CINEMA2_FAULTLINE_PRESET_MANIFEST as manifest } from '../presets/Cinema2FaultlinePreset'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { FAULTLINE_PATTERNS, Cinema2FaultlinePerformance, faultlinePose, faultlineSpring } from '../modules/faultline/Cinema2FaultlinePerformance'
import { FAULTLINE_LAYOUT_OPTIONS, resolveFaultlineLayout, faultlineMetric } from '../modules/faultline/Cinema2FaultlineTypography'
import { FAULTLINE_SURFACE_SHA256, faultlineSurfaceMaterial, projectFaultlineSurface } from '../modules/faultline/Cinema2FaultlineSurface'
import { buildFaultlineFloor, FAULTLINE_GROUND_PATH, faultlinePathX } from '../modules/faultline/Cinema2FaultlineFloor'
import { Cinema2FaultlineEnvironment } from '../modules/faultline/Cinema2FaultlineEnvironment'
import { Cinema2FaultlineScene } from '../modules/faultline/Cinema2FaultlineScene'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge'
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../../../../test/support/NightshiftMusicFixture'
const parameter=(name:string)=>manifest.parameters!.find(p=>p.id===`faultline-${name}`)!
const settings={text:'FAULTLINE',font:'anton' as const,tracking:.025,spacing:.84,size:1.15,layout:'unified'}
function runner(initial: Record<string,unknown>={}) {
  const values:Record<string,unknown>={pattern:'rupture',patternChange:false,trigger:'beat',motion:.75,reactivity:.7,...initial}
  let revision=0,frameId=0,time=0
  const p=new Cinema2FaultlinePerformance(i=>(i*.381966+.2)%1)
  const audio=new Cinema2AudioIntelligenceBridge({getFrame:()=>nightshiftMusicFixture({frameId:Math.round(time*1000),timeSec:time,event:(values.fixtureEvent ?? 'beat') as NightshiftFixtureOptions['event'],beatIndex:Math.round(time*2),eventId:Math.round(time*2),advanceBeatGrid:true}),getPublicationMeta:()=>({sequence:frameId,publisherId:'faultline-unit',kind:'frame',publishedAtMs:time*1000})})
  const step=(nextTime:number,patch:Record<string,unknown>={},overrides:Partial<Cinema2ModuleFrameReadContext>={})=>{
    if(Object.hasOwn(patch,'pattern'))revision++
    Object.assign(values,patch);time=nextTime;frameId++
    const frame:Cinema2ModuleFrameReadContext={frameId,timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/20,contextGeneration:1,viewport:{width:960,height:540,dpr:1},audio:audio.capture(frameId),director:null,
      transport:{playing:true,paused:false,sourcePresent:true,animationActive:true,analysisActive:true,timeSec:time,trackId:'faultline-unit'},...overrides}
    p.update({frame,parameters:{get:(name:string)=>values[name],getAuthored:(name:string)=>values[name],getEditRevision:()=>revision,resolve:()=>null},targets:{}} as unknown as Cinema2ModuleUpdateContext)
    return p.inspect()
  }
  return {p,step,values}
}

import { FAULTLINE_ROCK_SOURCE_SHA256, faultlineRockMaterial, mapFaultlineRockUV } from '../modules/faultline/Cinema2FaultlineRock'
import type { Cinema2ThreeLoadedAsset } from '../modules/three/Cinema2ThreeAssetCache'
import { buildFaultlineCells, faultlineShapes } from '../modules/faultline/Cinema2FaultlineGeometry'
function rockMaterialFixture() {
  const source = new THREE.MeshStandardMaterial({ name: 'Stone_low_1', metalness: 1, roughness: 1 })
  source.map = new THREE.DataTexture(new Uint8Array([80,60,110,255]),1,1)
  source.normalMap = new THREE.DataTexture(new Uint8Array([128,128,255,255]),1,1)
  source.aoMap = source.roughnessMap = source.metalnessMap = new THREE.DataTexture(new Uint8Array([255,180,40,255]),1,1)
  source.emissiveMap = new THREE.DataTexture(new Uint8Array([30,70,120,255]),1,1)
  return source
}
describe('FAULTLINE native scene contract',()=>{
  it('registers and compiles independently with exactly four parent groups, five colors and canonical timing',()=>{
    const compiled=cinema2NativePresetRegistry.compile(CINEMA2_FAULTLINE_PRESET_ID)
    expect(compiled.diagnostics).toEqual([]);expect(compiled.ok).toBe(true)
    expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest}).diagnostics).toEqual([])
    expect(new Set(manifest.parameters!.filter(p=>p.section==='Design').map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('pattern').options).toEqual(FAULTLINE_PATTERNS)
    expect(parameter('pattern').defaultValue).toBe('rupture')
    expect(manifest.parameters!.filter(p=>p.type==='color')).toHaveLength(5)
  })
  it('has Source-only text/font, multiword desktop Layout, persisted copy and hidden trigger preservation',()=>{
    const c=cinema2NativePresetRegistry.compile(CINEMA2_FAULTLINE_PRESET_ID);if(!c.ok)throw Error(JSON.stringify(c.diagnostics))
    const state=new Cinema2ParameterState(c.plan.parameters)
    expect(createCinema2SourceInputModel(c.plan,state.getSnapshot()).map(c=>c.definition.id)).toEqual(['faultline-text','faultline-font'])
    expect(JSON.stringify(createCinema2DesignParentGroupModel(c.plan,state.getSnapshot()))).not.toContain('"id":"faultline-layout"')
    expect(state.setPersistentValues({'faultline-text':'SAY IT','faultline-pattern-change':true}).ok).toBe(true)
    expect(JSON.stringify(createCinema2DesignParentGroupModel(c.plan,state.getSnapshot()))).toContain('"id":"faultline-layout"')
    expect(JSON.stringify(createCinema2DesignParentGroupModel(c.plan,state.getSnapshot(),{mobile:true}))).not.toContain('"id":"faultline-layout"')
    const copy=new Cinema2ParameterState(c.plan.parameters);expect(copy.restore(state.serialize()).ok).toBe(true);expect(copy.serialize()).toBe(state.serialize())
  })
})
describe('FAULTLINE geometry and composition',()=>{
  it.each(['A','DVYDRM','SAY IT','STAGELESS STUDIO','B8O0','Bass 2026!','A LONG ARTIST NAME 2026','Été'])('grounds and fits %s in all layouts',text=>{
    for(const {value:layout} of FAULTLINE_LAYOUT_OPTIONS)for(const font of ['anton','stageless'] as const){const l=resolveFaultlineLayout({...settings,text,layout,font})
      expect(l.glyphs.length).toBeGreaterThan(0)
      for(const g of l.glyphs){expect([g.x,g.y,g.z,g.scale,g.yaw].every(Number.isFinite)).toBe(true);expect(g.y-(g.metric.maxY-g.metric.minY)/2*g.scale).toBeGreaterThanOrEqual(-.907)}
      expect(l.bounds.max[0]-l.bounds.min[0]).toBeLessThan(9)
    }
  })
  it('keeps whitespace empty, case intact and reports unsupported glyphs',()=>{
    expect(resolveFaultlineLayout({...settings,text:'  \n\t '}).glyphs).toHaveLength(0)
    expect(resolveFaultlineLayout({...settings,text:'Bass 2026!'}).glyphs.map(g=>g.character).join('')).toBe('Bass2026!')
    expect(faultlineMetric('🎚','anton').fallback).toBe(true)
    expect(resolveFaultlineLayout({...settings,text:'A'.repeat(65)}).truncated).toBe(true)
  })
  it.each(['A','B','8','O','0','!','é'])('preserves triangulated cap area and counters in closed cells for %s',character=>{
    const {metric}=faultlineMetric(character,'anton'), shapes=faultlineShapes(THREE,metric)
    const cap=new THREE.ShapeGeometry(shapes,5), p=cap.getAttribute('position'),ix=cap.index!
    let area=0
    for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);area+=Math.abs((p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a)))/2}
    for(const count of [3,8,14]){
      const cells=buildFaultlineCells(THREE,metric,count,.34,character.codePointAt(0)!)
      expect(cells.reduce((n,c)=>n+c.area,0)).toBeCloseTo(area,6)
      expect(cells.length).toBe(count)
      for(const cell of cells){if(cell.seams.length)expect(cell.geometry.groups.some(group=>group.materialIndex===1&&group.count>0)).toBe(true);expect([...cell.geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true);cell.geometry.dispose()}
    }
    cap.dispose()
  })
  it('has ten distinct spatial routes and exact ordered closure',()=>{
    const poses=Array.from({length:10},(_,i)=>Array.from({length:6},(_,j)=>faultlinePose(i,.41,j*.3,(j-2)*.15,.6,.8,j,8)))
    expect(new Set(poses.map(p=>JSON.stringify(p))).size).toBe(10)
    expect(faultlinePose(4,.999,0,0,.6,.8,0,8)).toEqual([0,0,0,0])
    expect(faultlinePose(9,1,0,0,.6,.8,0,8)).toEqual([0,0,0,0])
    let x=1,v=0;for(let i=0;i<100;i++)[x,v]=faultlineSpring(x,v,0,10,.02)
    expect(Math.abs(x)).toBeLessThan(1e-6)
  })
  it('rebuilds atomically, caps quality, honors empty text and releases all owned geometry',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root)
    const r=runner({text:'B8O0',font:'anton',fragmentCount:14})
    r.step(0);scene.apply(r.p,'high');const high=scene.inspect()
    scene.apply(r.p,'high');expect(scene.inspect().rebuilds).toBe(high.rebuilds)
    r.step(0,{text:'B8O0'},{transport:undefined});scene.apply(r.p,'low');expect(scene.inspect().fragmentCount).toBeLessThanOrEqual(24)
    r.step(0,{text:' '},{transport:undefined});scene.apply(r.p,'low');expect(scene.inspect().glyphCount).toBe(0)
    scene.dispose();expect(root.children).toHaveLength(0)
  })
})
describe('FAULTLINE musical authority',()=>{
  it.each(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS.map(t=>t.value))('deduplicates %s and respects manual takeover without disabling cycling',trigger=>{
    const event=trigger==='kick'?'kick':trigger==='snare'?'snare':trigger==='drop'?'drop':trigger==='phrase'?'phrase':trigger==='downbeat'?'downbeat':trigger.startsWith('bar')?'bar':'beat'
    const r=runner({trigger,patternChange:true,fixtureEvent:event})
    r.step(15.5);r.step(16);expect(r.p.pattern).not.toBe('rupture')
    const next=r.p.pattern;r.step(16);expect(r.p.pattern).toBe(next)
    r.step(16,{pattern:'shear'});expect(r.p.pattern).toBe('shear');r.step(16);expect(r.p.pattern).toBe('shear');expect(r.values.patternChange).toBe(true)
  })
  it('keeps continuous reactivity when Auto Performance and cycling are off, and zero suppresses every music lane',()=>{
    const r=runner({sub:.8,energy:.7,kick:1,build:.9,drop:1,autoPerformance:false})
    r.step(0);expect(r.p.pressure).toBeGreaterThan(.3);expect(r.p.pattern).toBe('rupture')
    r.step(.1,{reactivity:0});expect([r.p.pressure,r.p.kick,r.p.snare,r.p.high,r.p.build,r.p.drop]).toEqual([0,0,0,0,0,0])
  })
  it('freezes on pause and resets deterministic manual phase on repeated seeks',()=>{
    const r=runner();r.step(0);r.step(.5);const phase=r.p.phase
    r.step(.5,{}, {transport:{playing:false,paused:true,sourcePresent:true,animationActive:false,analysisActive:true,timeSec:.5,trackId:'faultline-unit'}});expect(r.p.phase).toBe(phase)
    r.step(4);const sought=r.p.phase;r.step(8);r.step(4);expect(r.p.phase).toBe(sought)
  })
})

describe('FAULTLINE supplied rock artifact',()=>{
  it('retains the exact supplied GLB, its authored maps and embedded non-commercial attribution',()=>{
    const bytes=readFileSync('public/cinema2/models/faultline-crystal-stone.glb')
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(FAULTLINE_ROCK_SOURCE_SHA256)
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
    expect(json.asset.extras.author).toContain('GenEugene')
    expect(json.asset.extras.license).toContain('CC-BY-NC-4.0')
    const stone=json.materials.find((m:{name:string})=>m.name==='Stone_low_1')
    expect(stone).toMatchObject({normalTexture:{index:3},occlusionTexture:{index:1},emissiveTexture:{index:2},pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:1}}})
    const record=JSON.parse(readFileSync('assets/cinema2/cinema2-faultline-rock/asset.json','utf8'))
    expect(record.license).toBe('CC-BY-NC-4.0')
  })
  it('selects the authored stone material and rejects an incomplete source',()=>{
    const source=rockMaterialFixture(),root=new THREE.Group(),geometry=new THREE.BoxGeometry()
    root.add(new THREE.Mesh(geometry,source))
    const asset={scene:root} as unknown as Cinema2ThreeLoadedAsset
    expect(faultlineRockMaterial(asset)).toBe(source)
    source.normalMap=null
    expect(()=>faultlineRockMaterial(asset)).toThrow('must provide')
    geometry.dispose()
  })
  it('maps identical glyph rest points identically across separate fragment centroids',()=>{
    const a=new THREE.BufferGeometry(),b=new THREE.BufferGeometry(),metric=faultlineMetric('B','anton').metric
    a.setAttribute('position',new THREE.Float32BufferAttribute([.1,.1,0],3))
    b.setAttribute('position',new THREE.Float32BufferAttribute([-.1,.3,0],3))
    for(const g of [a,b])g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1],3))
    mapFaultlineRockUV(THREE,a,metric,[0,0]);mapFaultlineRockUV(THREE,b,metric,[.2,-.2])
    expect([...a.getAttribute('uv').array]).toEqual([...b.getAttribute('uv').array])
    for(const uv of a.getAttribute('uv').array)expect(uv).toBeGreaterThan(0)
    a.dispose();b.dispose()
  })
  it('renders independent matte graphite, keeps physical surfaces with energy off, and disposes each owned geometry once',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({text:'AB',emission:0,bloom:0})
    r.step(0);scene.apply(r.p,'high')
    const owned=new Set<THREE.BufferGeometry>(), materials=new Set<THREE.Material>()
    root.traverse(object=>{const mesh=object as THREE.Mesh;if(!mesh.isMesh)return;owned.add(mesh.geometry)
      for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]) {
        materials.add(material)
        if((material as THREE.MeshStandardMaterial).isMeshStandardMaterial){const m=material as THREE.MeshStandardMaterial;expect(m.map).toBeNull();expect(m.emissiveMap).toBeNull();if(m.name==='faultline-architectural-light'){expect(m.emissiveIntensity).toBeGreaterThan(0)}else{expect(m.roughness).toBeGreaterThanOrEqual(.7);expect(m.emissiveIntensity).toBe(0)}}
        if((material as THREE.MeshBasicMaterial).isMeshBasicMaterial&&!material.transparent)expect(material.visible===false||mesh.visible===false).toBe(true)
      }
    })
    expect(scene.inspect()).toMatchObject({materialMode:'procedural-graphite',wallPlates:2,reinforcementAssemblies:6,groundPlates:34,fragmentCount:14})
    const releases=[...owned,...materials].map(resource=>vi.spyOn(resource,'dispose'))
    scene.dispose();scene.dispose();for(const release of releases)expect(release).toHaveBeenCalledTimes(1)
    expect(root.children).toHaveLength(0)
  })
})
describe('FAULTLINE tectonic architecture',()=>{
  it('keeps authored defaults and all existing high-density values available',()=>{
    for(const [name,value] of Object.entries({'glyph-scale':1.15,tracking:.025,'extrusion-depth':.65,'fragment-count':7,'seam-width':.04,emission:.38,reflection:.12}))expect(parameter(name).defaultValue).toBe(value)
    expect(parameter('fragment-count')).toMatchObject({min:3,max:14})
    expect(manifest.modules![0]!.parameters!.fragmentCount).toBe(7)
  })
  it('uses identical fault boundaries on complementary closed plates',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({fractureSpread:0,seamWidth:0})
    r.step(0);scene.apply(r.p,'high')
    const architecture=root.getObjectByName('faultline-tectonic-architecture')!
    const walls=architecture.children.filter(o=>o.name.startsWith('faultline-wall'))
    expect(walls).toHaveLength(2)
    const boundary=walls.map(w=>{const mesh=w.children[0] as THREE.Mesh;expect(mesh.geometry.groups.length).toBeGreaterThan(1)
      const position=mesh.geometry.getAttribute('position'),set=new Set<string>()
      for(let i=0;i<position.count;i++)if(Math.abs(position.getX(i))<.4)set.add([position.getX(i),position.getY(i),position.getZ(i)].map(n=>n.toFixed(5)).join(','))
      return [...set].sort()
    })
    expect(boundary[0]).toEqual(boundary[1]);expect(walls[0]!.position.x).toBe(0);expect(walls[1]!.position.x).toBe(0)
    scene.dispose()
  })
  it('blends ten distinct structural routes without emission and freezes their actual state on pause',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({text:'AB',emission:0})
    const poses=[]
    for(const {value:pattern} of FAULTLINE_PATTERNS){r.step(0,{pattern},{transport:undefined});scene.apply(r.p,'high')
      const architecture=root.getObjectByName('faultline-tectonic-architecture')!
      poses.push(JSON.stringify(architecture.children.map(o=>[...o.position.toArray(),o.rotation.z])))
    }
    expect(new Set(poses).size).toBe(10)
    const before=poses.at(-1);r.p.paused=true;r.p.dt=0;r.p.phase+=.4;scene.apply(r.p,'high')
    expect(JSON.stringify(root.getObjectByName('faultline-tectonic-architecture')!.children.map(o=>[...o.position.toArray(),o.rotation.z]))).toBe(before)
    scene.dispose()
  })
  it('propagates Shockwave Strength into the wall, floor and reinforcements',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({drop:1,shockwave:0})
    r.step(0);scene.apply(r.p,'high')
    const architecture=root.getObjectByName('faultline-tectonic-architecture')!
    const before=architecture.children.map(o=>o.position.clone())
    r.values.shockwave=1;r.p.resetFrame=true;scene.apply(r.p,'high')
    for(const role of ['wall','floor','column'])expect(architecture.children.some((o,i)=>o.name.startsWith(`faultline-${role}`)&&o.position.distanceTo(before[i]!)>.00001)).toBe(true)
    scene.dispose()
  })
  it.each(FAULTLINE_LAYOUT_OPTIONS.map(l=>l.value))('keeps %s inside the architecture with grounded fragments',layout=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({text:'STAGELESS STUDIO',layout,sub:1,drop:1,fractureSpread:1,fragmentRotation:1})
    r.step(0);scene.apply(r.p,'high');root.updateMatrixWorld(true)
    const text=root.getObjectByName('faultline-editable-type')!,bounds=new THREE.Box3().setFromObject(text)
    expect(bounds.min.y).toBeGreaterThanOrEqual(-1.0)
    const walls=root.getObjectByName('faultline-tectonic-architecture')!.children.filter(o=>o.name.startsWith('faultline-wall'))
    for(const wall of walls)expect(new THREE.Box3().setFromObject(wall).max.z).toBeLessThan(bounds.min.z)
    scene.dispose()
  })
})

describe('FAULTLINE integrated tectonic floor',()=>{
  it('constructs thick closed plates cut by one authoritative fault with real secondary breaks',()=>{
    const plates=buildFaultlineFloor(THREE,5.5,-3,-.6,.6)
    expect(plates).toHaveLength(34)
    for(const plate of plates){
      const p=plate.geometry.getAttribute('position');expect([...p.array].every(Number.isFinite)).toBe(true)
      expect(plate.geometry.groups.map(g=>g.materialIndex)).toEqual([0,1,2])
      expect(plate.geometry.boundingBox!.max.y-plate.geometry.boundingBox!.min.y).toBeGreaterThanOrEqual(.239)
      for(let i=0;i<plate.top.length;i+=9)for(const [a,b,c] of [[1,0,0],[0,1,0],[0,0,1],[.33,.33,.34],[.6,.2,.2]]){
        const x=plate.top[i]!*a!+plate.top[i+3]!*b!+plate.top[i+6]!*c!+plate.center[0]
        const z=plate.top[i+2]!*a!+plate.top[i+5]!*b!+plate.top[i+8]!*c!+plate.center[1]
        expect(plate.sign*(x-faultlinePathX(FAULTLINE_GROUND_PATH,z))).toBeGreaterThan(-.00001)
      }
      plate.geometry.dispose()
    }
  })
  it('has no pedestal, finds real floor support, and leaves the principal cavity unsupported',()=>{
    const root=new THREE.Group(),p=runner(),uniforms={time:{value:0},emission:{value:1},pressure:{value:0},primary:{value:new THREE.Color()},accent:{value:new THREE.Color()}}
    const env=new Cinema2FaultlineEnvironment({THREE} as Cinema2ThreeLibrary,root,uniforms)
    env.fit(resolveFaultlineLayout(settings),.5025);p.step(0);env.apply(p.p,new THREE.Color(.1,.1,.1))
    expect(env.inspect()).toMatchObject({stageFoundation:false,groundPlates:34})
    expect(root.getObjectByName('faultline-foundation')).toBeUndefined()
    expect(env.surfaceHeight(2,0)).toBeCloseTo(-.91,2)
    expect(env.surfaceHeight(faultlinePathX(FAULTLINE_GROUND_PATH,1.9),1.9)).toBeNull()
    expect(env.supportHeight(2,0,.4,.6,0)).toBeCloseTo(-.91,1)
    env.dispose();expect(root.children).toHaveLength(0)
  })
  it('attenuates structural response with distance and returns to deterministic reconstruction alignment',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({sub:0,drop:0,shockwave:1})
    r.step(0);scene.apply(r.p,'high')
    const floors=root.getObjectByName('faultline-tectonic-architecture')!.children.filter(o=>o.userData.faultline)
    const before=floors.map(o=>o.position.clone());r.step(.1,{sub:1,drop:1});r.p.resetFrame=true;scene.apply(r.p,'high')
    const travel=(band:number)=>Math.max(...floors.map((o,i)=>o.userData.faultline.band===band?o.position.distanceTo(before[i]!):0))
    expect(travel(0)).toBeGreaterThan(travel(2)*3)
    r.p.weights.fill(0);r.p.weights[4]=1;r.p.phase=.999;r.p.pressure=r.p.drop=r.p.mid=0;r.p.resetFrame=true;scene.apply(r.p,'high')
    const aligned=floors.map(o=>[...o.position.toArray(),...o.rotation.toArray()])
    r.p.phase=.999;scene.apply(r.p,'high');expect(floors.map(o=>[...o.position.toArray(),...o.rotation.toArray()])).toEqual(aligned)
    scene.dispose()
  })
  it('holds the current architecture at an interrupted transition and honors motion lockoff',()=>{
    const root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root),r=runner({motionSafety:'lockoff',sub:1,drop:1})
    r.step(0);scene.apply(r.p,'high');const architecture=root.getObjectByName('faultline-tectonic-architecture')!
    const pose=()=>JSON.stringify(architecture.children.map(o=>[...o.position.toArray(),...o.rotation.toArray()]))
    const held=pose();r.step(.5);scene.apply(r.p,'high');expect(pose()).toBe(held)
    r.step(.55,{pattern:'shear'});r.p.dt=0;scene.apply(r.p,'high');expect(pose()).toBe(held)
    scene.dispose()
  })
})

describe('FAULTLINE supplied Rock_big floor and wall material',()=>{
  it('retains the exact source, license and authored PBR factors',()=>{
    const bytes=readFileSync('public/cinema2/models/faultline-rock-big.glb')
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(FAULTLINE_SURFACE_SHA256)
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
    expect(json.asset.extras.author).toContain('irs1182');expect(json.asset.extras.license).toContain('CC-BY-4.0')
    expect(json.materials[0]).toMatchObject({name:'Default',normalTexture:{index:2,scale:.6480564024},pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:1},metallicFactor:.745617378,roughnessFactor:.9041539634}})
  })
  it('uses borrowed source maps only on floor and rear-wall faces, preserving typography and resource ownership',()=>{
    const source=rockMaterialFixture();source.name='Default';source.emissiveMap=null;source.metalness=.745617378;source.roughness=.9041539634;source.normalScale.setScalar(.6480564024)
    const assetRoot=new THREE.Group();assetRoot.add(new THREE.Mesh(new THREE.BoxGeometry(),source))
    expect(faultlineSurfaceMaterial({scene:assetRoot} as unknown as Cinema2ThreeLoadedAsset)).toBe(source)
    const textureRelease=vi.spyOn(source.map!,'dispose'),root=new THREE.Group(),scene=new Cinema2FaultlineScene({THREE} as Cinema2ThreeLibrary,root,source),r=runner()
    r.step(0);scene.apply(r.p,'high')
    let mapped=0
    root.traverse(object=>{const mesh=object as THREE.Mesh;if(!mesh.isMesh)return
      for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
        const material=m as THREE.MeshStandardMaterial
        if(material.map===source.map){mapped++;expect(material.normalMap).toBe(source.normalMap);expect(material.roughnessMap).toBe(source.roughnessMap);expect(material.aoMap).toBe(source.aoMap);expect(material.normalScale.x).toBe(source.normalScale.x);expect(material.roughness).toBe(source.roughness);expect(material.metalness).toBe(source.metalness);expect(material.color.r).toBeCloseTo(.8,5)}
      }
    })
    expect(mapped).toBe(42)
    const text=root.getObjectByName('faultline-editable-type')!
    text.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.isMesh)for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])expect((m as THREE.MeshStandardMaterial).map).not.toBe(source.map)})
    scene.dispose();expect(textureRelease).not.toHaveBeenCalled();expect(root.children).toHaveLength(0)
    source.normalMap=null;expect(()=>faultlineSurfaceMaterial({scene:assetRoot} as unknown as Cinema2ThreeLoadedAsset)).toThrow('must provide')
    ;(assetRoot.children[0] as THREE.Mesh).geometry.dispose()
  })
  it('projects every PBR sampler through the same valid atlas chart without procedural grain',()=>{
    for(const plane of ['floor','wall'] as const){const material=new THREE.MeshStandardMaterial()
      projectFaultlineSurface(material,plane,THREE.ShaderChunk)
      const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader} as Parameters<typeof material.onBeforeCompile>[0]
      material.onBeforeCompile(shader,{} as THREE.WebGLRenderer)
      expect(shader.vertexShader).toContain(`faultRest.${plane==='floor'?'xz':'xy'}`)
      expect(shader.fragmentShader).toContain('vec2(0.10,0.64)');expect(shader.fragmentShader).toContain('faultRockUv');expect(shader.fragmentShader).not.toContain('vNormalMapUv');expect(shader.fragmentShader).not.toContain('faultNoise')
      material.dispose()
    }
  })
})
