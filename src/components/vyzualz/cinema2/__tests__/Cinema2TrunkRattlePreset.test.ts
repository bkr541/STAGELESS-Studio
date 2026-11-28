import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { TrunkRattleScene, trunkRattleDriverPlacement } from '../modules/trunkRattle/TrunkRattleScene'
import { CINEMA2_TRUNK_RATTLE_PRESET_MANIFEST as manifest } from '../presets/Cinema2TrunkRattlePreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { blendTrunkRattleCue, trunkRattleCue, trunkRattleExcursion, trunkRattlePatternWeights, TRUNK_RATTLE_PATTERNS, TRUNK_RATTLE_DRIVERS, TRUNK_RATTLE_ROUTES } from '../modules/trunkRattle/TrunkRattleDomain'
import { TrunkRattlePerformance } from '../modules/trunkRattle/TrunkRattlePerformance'
import { MOOD_CAPABILITIES, moodMusic, moodTwin } from './support/MoodMigrationHarness'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2JsonValue, Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'

describe('TRUNK RATTLE native system preset',()=>{
  it('compiles the registered manifest, uses the canonical four groups and shared trigger options',()=>{
    const registered=CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(d=>d.manifest.id===manifest.id)!
    expect(registered).toBeTruthy()
    const result=compileCinema2NativePreset(registered.manifest,{availableCapabilities:MOOD_CAPABILITIES})
    expect(result.ok,JSON.stringify(result.diagnostics)).toBe(true)
    expect(validateCinema2PresetAuthoringConventions(registered).ok).toBe(true)
    expect(new Set(manifest.parameters!.filter(p=>p.section==='Design').map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    expect(manifest.parameters!.find(p=>p.id==='trunk-rattle-trigger')).toMatchObject({options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS})
  })
  it('uses eight distinct, bounded spatial patterns and interrupted crossfades',()=>{
    expect(TRUNK_RATTLE_DRIVERS.length).toBe(12);expect(TRUNK_RATTLE_ROUTES.length).toBe(12)
    expect(new Set(TRUNK_RATTLE_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:48},(_,i)=>trunkRattleCue(value,i/4,i%5,-2,.33,i%6))))).size).toBe(8)
    for(const {value} of TRUNK_RATTLE_PATTERNS)for(let i=0;i<64;i++){
      const w=trunkRattlePatternWeights(value,'pressure',i/64)
      expect(w.reduce((a,b)=>a+b,0)).toBeCloseTo(1)
      expect(Object.values(blendTrunkRattleCue(w,i/8,2,-3,.3,i%12)).every(x=>Number.isFinite(x)&&x>=0&&x<=1.001)).toBe(true)
    }
    const old=trunkRattlePatternWeights('sweep','pressure',.5)
    expect(trunkRattlePatternWeights('relay','sweep',0,old)).toEqual(old)
  })
  it('separates low frequency excursion from high frequency excursion and honors lockoff',()=>{
    expect(trunkRattleExcursion(3,.25,1,{bass:1},1,0)).toBe(0)
    expect(trunkRattleExcursion(3,.25,1,{bass:1},1,1)).toBeGreaterThan(0)
    expect(trunkRattleExcursion(.8,.125,1,{bass:1},1,1)).toBe(0)
    expect(trunkRattleExcursion(.8,.125,1,{high:1},1,1)).toBeGreaterThan(0)
  })
  it('honors manual pattern edits, holds on pause, and resets source-dependent response',()=>{
    const perf=new TrunkRattlePerformance(i=>(i*.137)%1),music=moodMusic()
    const values:Record<string,Cinema2JsonValue>={'pattern':'pressure','pattern-change':false,'auto-performance':false,'bpm-sync':true,'motion-safety':'full'}
    const parameters:Cinema2ModuleParameterReadFacet={get:k=>values[k],getAuthored:k=>values[k],resolve:()=>null}
    const update=(frame:ReturnType<typeof music.next>)=>perf.update({frame,parameters} as Cinema2ModuleUpdateContext)
    update(music.next());for(let i=0;i<30;i++)update(music.next())
    expect(perf.phase).toBeGreaterThan(0)
    values.pattern='sweep';update(music.next());expect(perf.pattern).toBe('sweep')
    const phase=perf.phase,frame=music.next(),paused={...frame,transport:{...frame.transport!,playing:false,paused:true,animationActive:false}}
    update(paused);expect(perf.phase).toBe(phase)
    values.pattern='relay';update(paused);expect(perf.pattern).toBe('relay')
    update(music.silent());expect(perf.response.bass).toBe(0)
  })
  it('stands the drivers at different depths off the wall, keeps their framing, casts real shadows and authors a shadow key',()=>{
    const root=new THREE.Group(),scene=new TrunkRattleScene({THREE} as unknown as Cinema2ThreeLibrary,root)
    const depths=Array.from({length:12},(_,i)=>root.getObjectByName(`trunk-rattle-driver-${i}`)!.position.z)
    expect(Math.max(...depths)-Math.min(...depths)).toBeGreaterThan(2)
    // From the camera, a raised driver projects onto its authored place and size.
    const placed=trunkRattleDriverPlacement(3.39,-.87,3.02,1.6)
    expect(placed.x/(10.6-placed.z)*10.6).toBeCloseTo(3.39,6);expect(placed.r/(10.6-placed.z)*10.6).toBeCloseTo(3.02,6)
    let casters=0;root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){expect(m.receiveShadow).toBe(true);if(m.castShadow)casters++}});expect(casters).toBeGreaterThan(20)
    expect(manifest.lighting?.lights?.some(l=>l.type==='spot'&&(l.config as {threeShadow?:boolean}|undefined)?.threeShadow===true)).toBe(true)
    scene.dispose()
  })
  it('constructs dark textured drivers, recessed armor and independent light banks on real Three objects',()=>{
    const root=new THREE.Group(),scene=new TrunkRattleScene({THREE} as unknown as Cinema2ThreeLibrary,root)
    const perf=new TrunkRattlePerformance(i=>(i*.137)%1)
    const materials=new Map<string,THREE.MeshStandardMaterial>(),geometries=new Set<THREE.BufferGeometry>()
    root.traverse(object=>{
      const mesh=object as THREE.Mesh
      if(!mesh.isMesh)return
      geometries.add(mesh.geometry)
      for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
        if((material as THREE.MeshStandardMaterial).isMeshStandardMaterial)materials.set(material.name,material as THREE.MeshStandardMaterial)
      }
    })
    scene.apply(perf,'high')
    expect(scene.inspect()).toMatchObject({driverCount:12,ringSegments:96,routeCount:12,activeLocalLights:6})
    const cone=materials.get('trunk-rattle-matte-diaphragm') as THREE.MeshPhysicalMaterial
    const hose=materials.get('trunk-rattle-braided-hose')!
    expect(cone.roughness).toBeGreaterThan(.9);expect(cone.specularIntensity).toBeLessThan(.3)
    expect(cone.color.r).toBeLessThan(.04);expect(cone.bumpMap?.name).toBe('trunk-rattle-cone-weave')
    expect(hose.bumpMap?.name).toBe('trunk-rattle-cable-braid')
    expect(materials.get('trunk-rattle-gunmetal')!.color.r).toBeLessThan(.10)
    expect([...geometries].some(g=>g.type==='ExtrudeGeometry')).toBe(true)
    const rings=[...materials.values()].filter(m=>m.name.startsWith('trunk-rattle-ring-'))
    const cables=[...materials.values()].filter(m=>m.name.startsWith('trunk-rattle-cable-'))
    expect(rings).toHaveLength(96);expect(cables).toHaveLength(96)
    expect(new Set(rings.map(m=>m.emissiveIntensity)).size).toBeGreaterThan(1)
    expect(rings.every(m=>m.emissiveIntensity>=0&&m.emissiveIntensity<=5.5)).toBe(true)
    expect(root.getObjectByName('trunk-rattle-driver-6')?.scale.x).toBeGreaterThan(root.getObjectByName('trunk-rattle-driver-4')!.scale.x)
    scene.apply(perf,'low');expect(scene.inspect().activeLocalLights).toBe(2)
    const music=moodMusic(),values:Record<string,Cinema2JsonValue>={'ring-light':0,'cable-light':0,'chassis-light':0,'selective-light':0}
    const parameters:Cinema2ModuleParameterReadFacet={get:k=>values[k],getAuthored:k=>values[k],resolve:()=>null}
    perf.update({frame:music.next(),parameters} as Cinema2ModuleUpdateContext);scene.apply(perf,'high')
    expect(rings.every(m=>m.emissiveIntensity===0)).toBe(true);expect(cables.every(m=>m.emissiveIntensity===0)).toBe(true)
    expect(scene.inspect().activeLocalLights).toBe(0)
    let released=0;cone.bumpMap!.addEventListener('dispose',()=>{released++});hose.bumpMap!.addEventListener('dispose',()=>{released++})
    scene.dispose();scene.dispose();expect(released).toBe(2);expect(root.children).toHaveLength(0)
  })
  it('runs shared mood choreography without rewriting the authored manifest',()=>{
    const before=JSON.stringify(manifest),twin=moodTwin(manifest,'trunk-rattle-auto-performance' as Cinema2ParameterId)
    twin.play(6,{energy:.75,build:.9,section:'build'});twin.play(6,{energy:.95,section:'drop'})
    expect(JSON.stringify(manifest)).toBe(before)
  })
})
