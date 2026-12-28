import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setArrangementChoreographyEnabled } from '../../../../lib/arrangementChoreography'
import { CINEMA2_LIMIT_BREAK_PRESET_MANIFEST as manifest, LIMIT_BREAK_MUSICAL_AUTHORING as authoring } from '../presets/Cinema2LimitBreakPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_OVERDRIVE_PRESET_MANIFEST as original } from '../presets/Cinema2OverdrivePreset'
import { compileMusicalScore, sampleMusicalScore, sequenceTargets, validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { syntheticArrangement } from '../../../../features/musicIntelligence/arrangement/__tests__/fixtures'
import { publishArrangement, sampleArrangement } from '../../../../features/musicIntelligence/arrangement/runtime'
import { Cinema2OverdrivePerformance } from '../modules/Cinema2OverdriveNativeModule'
import { overdriveLightingLevel } from '../modules/overdrive/OverdriveLighting'
import { DEFAULT_OVERDRIVE_LOOK } from '../modules/overdrive/OverdriveScene'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
const {artifact}=syntheticArrangement()
function update(time:number,auto=true,revision=artifact.baseAnalysisRevision):Cinema2ModuleUpdateContext {
  const values:Record<string,unknown>={autoPerformance:auto,pattern:'iris',patternChange:false,bpmSync:true,motion:.65,reactivity:.75}
  return {parameters:{get:(k:string)=>values[k]},frame:{frameId:Math.floor(time*60),timestampMs:time*1000,viewport:{width:1280,height:720,dpr:1},contextGeneration:1,elapsedTimeSec:time,deltaTimeSec:1/60,transport:{trackId:artifact.trackId,timeSec:time,playing:true,paused:false,animationActive:true,sourcePresent:true,bpm:120},audio:{arrangement:sampleArrangement(artifact,time),upstream:{sourceId:artifact.trackId,trackId:artifact.trackId,analysisRevision:revision,timeSec:time},rhythm:{bpm:{available:true,value:120},fixedClocks:{4:{boundary:null}}},discontinuity:{occurred:false,generation:0}},director:null}} as unknown as Cinema2ModuleUpdateContext
}
beforeEach(()=>setArrangementChoreographyEnabled(true))
afterEach(()=>{ publishArrangement(null); setArrangementChoreographyEnabled(false) })
describe('Limit Break musical choreography pilot',()=>{
  it('retains LIMIT BREAK native authoring alongside shared compatibility for the other presets',()=>{
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.filter(d=>d.manifest.musicalChoreography).map(d=>d.manifest.id).sort()).toEqual(['drmvyz.cinema2.death-ray',manifest.id,'drmvyz.cinema2.vector-foundry','drmvyz.cinema2.thunder-god','drmvyz.cinema2.afterstreet','drmvyz.cinema2.pop','drmvyz.cinema2.needle-array','drmvyz.cinema2.crossvault','drmvyz.cinema2.five-am','drmvyz.cinema2.bitcrush','drmvyz.cinema2.cardstorm','drmvyz.cinema2.wing-it','drmvyz.cinema2.typefault','drmvyz.cinema2.shards','drmvyz.cinema2.rawr','drmvyz.cinema2.typepop','drmvyz.cinema2.deadlock','drmvyz.cinema2.metropolis','drmvyz.cinema2.hollowking','drmvyz.cinema2.blackbloom','drmvyz.cinema2.rootmaw','drmvyz.cinema2.thornwake','drmvyz.cinema2.briarstorm','drmvyz.cinema2.accelerator'].sort())
    expect(original.musicalChoreography).toBeUndefined()
    expect(original.modules!.some(m=>m.parameters?.musicalChoreography)).toBe(false)
    expect(manifest.musicalChoreography).toBe(authoring);expect(validMusicalAuthoring(authoring)).toBe(true)
    expect(compileCinema2NativePreset(manifest).ok).toBe(true)
    expect(manifest.parameters!.find(p=>p.id==='overdrive-pattern')?.options).toHaveLength(12)
    expect(authoring.bindings.every(b=>b.targetKind==='camera'?manifest.cameras!.some(c=>b.targetIds.includes(c.id)):b.targetIds.every(id=>/^(inner|spoke|speaker|ring|core|rear):[0-9]$/.test(id)))).toBe(true)
    expect(validMusicalAuthoring({...authoring,bindings:[{...authoring.bindings[0],targetIds:[]}]})).toBe(false)
  })
  it('sequences arbitrary target counts without hidden eight-point assumptions',()=>{
    expect(sequenceTargets(['a'],100,'opposing')).toEqual(['a'])
    expect(sequenceTargets(['a','b','c'],2,'center_out')).toHaveLength(1)
    expect(sequenceTargets([],2,'forward')).toEqual([])
  })
  it('uses actual onsets, recurrence memory, independently layered cues and parent holds',()=>{
    const score=compileMusicalScore(artifact,authoring,manifest.id)
    expect(score.camera?.intents.some(c=>c.mode==='hold')).toBe(true)
    expect(score.roleBindings).toEqual(authoring.bindings)
    expect(score.cues.some(c=>c.role==='primary')).toBe(true)
    expect(score.cues.some(c=>c.role==='secondary')).toBe(true)
    expect(score.cues.some(c=>c.role==='accent')).toBe(true)
    expect(score.cues.filter(c=>c.source==='semantic_impact')).toHaveLength(1)
    expect(score.cues.filter(c=>c.source==='detected_onset').every(c=>artifact.sounds.some(e=>e.id===c.sourceId&&e.startSec===c.startSec))).toBe(true)
    expect(score.patterns.length).toBeLessThan(artifact.sounds.length/4)
    const one=score.cues.find(c=>c.role==='primary'&&c.startSec===0)!,returned=score.cues.find(c=>c.role==='primary'&&c.startSec===4)!
    expect(returned.targetIds).toEqual(one.targetIds)
    expect(sampleMusicalScore(score,authoring,4.6)).toEqual(sampleMusicalScore(score,authoring,4.6))
    expect(sampleMusicalScore(score,authoring,9.8)).toMatchObject({rest:true,impact:0})
    expect(Object.values(sampleMusicalScore(score,authoring,9.8)!.targetLevels)).toEqual([])
    expect(sampleMusicalScore(score,authoring,10.05)!.impact).toBeGreaterThan(0)
    expect(sampleMusicalScore(score,authoring,11)!.impact).toBe(0)
  })
  it('leaves manual/legacy/fallback behavior intact and clears enhanced output on disable',()=>{
    publishArrangement(artifact)
    const pilot=new Cinema2OverdrivePerformance(()=>.3,authoring,manifest.id),legacy=new Cinema2OverdrivePerformance(()=>.3)
    pilot.update(update(4.55));legacy.update(update(4.55))
    expect(pilot.look.musical).not.toBeNull();expect(legacy.look.musical).toBeNull()
    pilot.update(update(4.6,false));expect(pilot.look.pattern).toBe('iris');expect(pilot.look.musical).toBeNull()
    pilot.update(update(4.7,true,'stale'));expect(pilot.look.musical).toBeNull()
    const base=overdriveLightingLevel('inner',0,DEFAULT_OVERDRIVE_LOOK)
    expect(overdriveLightingLevel('inner',0,{...DEFAULT_OVERDRIVE_LOOK,musical:null})).toBe(base)
    const score=compileMusicalScore(artifact,authoring,manifest.id),rest=sampleMusicalScore(score,authoring,9.8)!
    expect(overdriveLightingLevel('inner',0,{...DEFAULT_OVERDRIVE_LOOK,musical:rest,musicalAuthoring:authoring})).toBe(0)
    expect(overdriveLightingLevel('rear',0,{...DEFAULT_OVERDRIVE_LOOK,musical:rest,musicalAuthoring:authoring})).toBeGreaterThan(0)
  })
  it('holds the real bounded camera throughout rest and reconstructs the same pose on seek',()=>{
    publishArrangement(artifact)
    const compiled=compileCinema2NativePreset(manifest);if(!compiled.ok)throw new Error('Compile failed')
    const state=new Cinema2ParameterState(compiled.plan.parameters),resolver=new Cinema2FinalValueResolver(compiled.plan.targets,{resolveBaseValue:t=>t.parameterId==null?t.authoredBaseValue:state.getValue(t.parameterId)})
    state.setPersistentValue('overdrive-auto-performance' as never,true)
    const spatial=new Cinema2SpatialRuntime(compiled.plan.scene,compiled.plan.targets.targets,resolver),camera=new Cinema2CameraRuntime(compiled.plan,state,resolver,spatial)
    const a=camera.update(update(9.7).frame),b=camera.update(update(9.9).frame)
    expect(b.position).toEqual(a.position);expect(b.target).toEqual(a.target)
    camera.update(update(11).frame)
    expect(camera.update(update(9.7).frame).position).toEqual(a.position)
    expect(a.position[2]).toBeGreaterThanOrEqual(5.6);expect(a.position[2]).toBeLessThanOrEqual(7.8)
  })
})
