import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { CINEMA2_INTERFACE_PRESET_MANIFEST as manifest } from '../presets/Cinema2InterfacePreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { blendInterfaceCue, interfaceCue, interfaceNeckWeight, interfacePatternWeights, INTERFACE_PATTERNS } from '../modules/interface/InterfaceDomain'
import { InterfacePerformance } from '../modules/interface/InterfacePerformance'
import { MOOD_CAPABILITIES, moodMusic, moodTwin } from './support/MoodMigrationHarness'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2JsonValue, Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'

describe('INTERFACE native system preset',()=>{
  it('compiles, uses four groups and is registered in the first-party system catalog',()=>{
    const registered=CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(d=>d.manifest.id===manifest.id)!
    expect(registered).toBeTruthy()
    const result=compileCinema2NativePreset(registered.manifest,{availableCapabilities:MOOD_CAPABILITIES})
    expect(result.ok,JSON.stringify(result.diagnostics)).toBe(true)
    expect(validateCinema2PresetAuthoringConventions(registered).ok).toBe(true)
    expect(new Set(manifest.parameters!.filter(p=>p.section==='Design').map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    expect(manifest.parameters!.find(p=>p.id==='interface-trigger')).toMatchObject({options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS})
    expect(manifest.parameters!.find(p=>p.id==='interface-auto-performance')?.defaultValue).toBe(false)
    expect(manifest.parameters!.find(p=>p.id==='interface-pattern-change')?.defaultValue).toBe(false)
  })
  it('keeps eight distinct programs and normalized interrupted transitions',()=>{
    expect(new Set(INTERFACE_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:48},(_,i)=>interfaceCue(value,i/4,i%6))))).size).toBe(8)
    for(const {value} of INTERFACE_PATTERNS)for(let i=0;i<=20;i++){
      const w=interfacePatternWeights(value,'standby',i/20)
      expect(w.reduce((a,b)=>a+b,0)).toBeCloseTo(1)
      expect(Object.values(blendInterfaceCue(w,i/4,i%6)).every(Number.isFinite)).toBe(true)
    }
    const old=interfacePatternWeights('scan','standby',.5)
    expect(interfacePatternWeights('relay','scan',0,old)).toEqual(old)
    expect(interfaceNeckWeight(-.4)).toBe(0);expect(interfaceNeckWeight(.2)).toBe(1)
    expect(interfaceNeckWeight(-.1)).toBeGreaterThan(0);expect(interfaceNeckWeight(-.1)).toBeLessThan(1)
  })
  it('honors manual pattern edits and holds phase on pause',()=>{
    const perf=new InterfacePerformance(i=>((i+1)*.137)%1),music=moodMusic()
    const values:Record<string,Cinema2JsonValue>={'pattern':'standby','pattern-change':false,'auto-performance':false,'bpm-sync':true,'motion-safety':'full'}
    const parameters:Cinema2ModuleParameterReadFacet={get:k=>values[k],getAuthored:k=>values[k],resolve:()=>null}
    const update=(frame:ReturnType<typeof music.next>)=>perf.update({frame,parameters} as Cinema2ModuleUpdateContext)
    update(music.next());for(let i=0;i<30;i++)update(music.next())
    expect(perf.phase).toBeGreaterThan(0)
    values.pattern='scan';update(music.next());expect(perf.pattern).toBe('scan')
    const phase=perf.phase,frame=music.next()
    update({...frame,transport:{...frame.transport!,playing:false,paused:true,animationActive:false}})
    expect(perf.phase).toBe(phase)
    values.pattern='relay';update({...frame,transport:{...frame.transport!,playing:false,paused:true,animationActive:false}});expect(perf.pattern).toBe('relay')
  })
  it('keeps a free-running ambient clock moving while paused, scaled by Animation Rate, and still for lock-off',()=>{
    const perf=new InterfacePerformance(i=>((i+1)*.137)%1),music=moodMusic()
    const values:Record<string,Cinema2JsonValue>={'pattern':'standby','pattern-change':false,'auto-performance':false,'bpm-sync':true,'motion-safety':'full','animation-rate':1}
    const parameters:Cinema2ModuleParameterReadFacet={get:k=>values[k],getAuthored:k=>values[k],resolve:()=>null}
    const update=(frame:ReturnType<typeof music.next>)=>perf.update({frame,parameters} as Cinema2ModuleUpdateContext)
    for(let i=0;i<10;i++)update(music.next())
    const frame=music.next(),paused={...frame,deltaTimeSec:.05,transport:{...frame.transport!,playing:false,paused:true,animationActive:false}}
    const phase=perf.phase,start=perf.ambient
    for(let i=0;i<20;i++)update(paused)
    expect(perf.phase).toBe(phase)
    expect(perf.ambient-start).toBeCloseTo(1,5)
    values['animation-rate']=2;const fast=perf.ambient;for(let i=0;i<20;i++)update(paused);expect(perf.ambient-fast).toBeCloseTo(2,5)
    values['motion-safety']='lockoff';const held=perf.ambient;for(let i=0;i<20;i++)update(paused);expect(perf.ambient).toBe(held)
  })
  it('does not mutate authored settings during musical mood drives',()=>{
    const before=JSON.stringify(manifest),twin=moodTwin(manifest,'interface-auto-performance' as Cinema2ParameterId)
    twin.play(6,{energy:.75,build:.9,section:'build'});twin.play(6,{energy:.95,section:'drop'})
    expect(JSON.stringify(manifest)).toBe(before)
  })
  it('ships the exact supplied static model and its attribution',()=>{
    const bytes=readFileSync('public/cinema2/models/interface.glb')
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('fa22c06dbc7f6980753a803d1f1cf62331d19be7390cd2fc9a8bc67cc38e7c9b')
    expect(bytes.readUInt32LE(0)).toBe(0x46546c67)
    const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
    expect(gltf.meshes).toHaveLength(1);expect(gltf.animations??[]).toHaveLength(0)
    expect(gltf.accessors[3].count).toBe(60000)
    expect(gltf.asset.extras.license).toContain('CC-BY-4.0')
  })
})
