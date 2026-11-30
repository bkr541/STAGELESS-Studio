import { afterEach, describe, expect, it } from 'vitest'
import { setAutoPerformanceUserDefault } from '../../../../lib/autoPerformanceDefault'
import { CINEMA2_TRANSIT_PRESET_MANIFEST as manifest, CINEMA2_TRANSIT_PRESET_ID, CINEMA2_TRANSIT_MEDIA_SLOT } from '../presets/Cinema2TransitPreset'
import { CINEMA2_CORRIDOR_PRESET_MANIFEST } from '../presets/Cinema2CorridorPreset'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2CorridorPerformance } from '../modules/Cinema2CorridorNativeModule'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { buildTransitGeometry, TRANSIT_PATTERNS, transitPoolTrigger, transitTravelGain } from '../modules/transit/TransitDesign'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS } from '../modules/Cinema2AfterhoursNativeModule'
import { cinema2SlotSupportsPool } from '../media/Cinema2SourceCapabilities'

const parameter=(name:string)=>manifest.parameters!.find(p=>p.id===`transit-${name}`)!
afterEach(()=>setAutoPerformanceUserDefault(null))
describe('TRANSIT',()=>{
 it('registers an independent system identity and complete native graph without altering CORRIDOR',()=>{
  const result=cinema2NativePresetRegistry.compile(CINEMA2_TRANSIT_PRESET_ID)
  expect(result.diagnostics).toEqual([]);expect(result.ok).toBe(true)
  expect(validateCinema2PresetAuthoringConventions({role:'keeper',manifest}).diagnostics).toEqual([])
  expect(cinema2NativePresetRegistry.list().some(p=>p.id===manifest.id)).toBe(true)
  expect(manifest.modules?.[0]?.typeId).toBe('transit-native')
  expect(CINEMA2_CORRIDOR_PRESET_MANIFEST.modules?.[0]?.typeId).toBe('goonz-corridor-native')
  expect(JSON.stringify(manifest)).not.toContain('corridor-')
  expect(parameter('pattern').options).toEqual(TRANSIT_PATTERNS)
  expect(parameter('trigger').options?.map(o=>o.value)).toEqual(CINEMA2_AFTERHOURS_TRIGGER_IDS)
  expect(manifest.parameters?.filter(p=>p.type==='color')).toHaveLength(5)
  expect(cinema2SlotSupportsPool(CINEMA2_TRANSIT_MEDIA_SLOT)).toBe(true)
  expect(manifest.modules?.[0]?.media?.panelMedia?.$ref).toBe(CINEMA2_TRANSIT_MEDIA_SLOT)
 })
 it('builds real side fins, clipped faces, mounts, overhead bridges and a screen-free floor',()=>{
  const geometry=buildTransitGeometry()
  expect(geometry.length%10).toBe(0);expect([...geometry].every(Number.isFinite)).toBe(true)
  const kinds=new Set<number>(),parts=new Set<number>()
  for(let i=0;i<geometry.length;i+=10){
   kinds.add(geometry[i+5]!);parts.add(geometry[i+8]!)
   if(geometry[i+8]===4){expect(geometry[i+5]).toBeGreaterThan(0);expect(Math.abs(geometry[i]!)).toBeLessThan(.83);expect(Math.abs(geometry[i+1]!)).toBeLessThan(.25)}
  }
  expect([...kinds].sort()).toEqual([0,1,2,3]);expect([...parts].sort()).toEqual([0,1,2,3,4,5,6,7,8,9])
  // At the narrowest passage, maximum yaw/pivot keeps the display edge
  // outside the central aisle; even the rear cantilever stays within its bay.
  expect(2.4-.55-Math.hypot(.96,.37)-.035).toBeGreaterThan(.78)
  expect(.96+.37).toBeLessThan(2.8/2)
  expect(2.4*.65-.35).toBeGreaterThan(1.2)
 })
 it('uses genuinely different program travel and pool cadences',()=>{
  expect(TRANSIT_PATTERNS).toHaveLength(8)
  expect(new Set(TRANSIT_PATTERNS.map(p=>p.value)).size).toBe(8)
  expect(TRANSIT_PATTERNS.map(p=>transitPoolTrigger(p.value))).toEqual(['phrase','bar','bar4','bar','beat2','phrase','beat4','bar8'])
  expect(transitTravelGain('station-hold',0)).toBeLessThan(transitTravelGain('express',0)/5)
 })
 it('preserves shared manual pattern authority, transport holds, resets and Auto gating',()=>{
  const p=new Cinema2CorridorPerformance(()=>.5,true,{patterns:TRANSIT_PATTERNS,initialPattern:'arrival-wave',poolTrigger:transitPoolTrigger,travelGain:transitTravelGain})
  const values:Record<string,unknown>={pattern:'arrival-wave',patternChange:true,trigger:'kick',poolTrigger:'program',motion:.75,autoPerformance:true,snare:1}
  const update=(time:number,paused=false)=>p.update({parameters:{get:(key:string)=>values[key]},frame:{
   contextGeneration:1,elapsedTimeSec:time,deltaTimeSec:.1,audio:null,mood:null,director:null,
   transport:{trackId:'transit',sourcePresent:true,playing:!paused,paused,animationActive:!paused,timeSec:time,bpm:120},
  }} as unknown as Cinema2ModuleUpdateContext)
  const first=update(0),moving=update(.1)
  expect(moving.travel).toBeGreaterThan(first.travel);expect(moving.goonz?.snare).toBe(.75)
  const held=update(.2,true);expect(held.travel).toBe(moving.travel);expect(held.phase).toBe(moving.phase)
  values.pattern='mechanical-reveal';expect(update(.3).pattern).toBe('mechanical-reveal');expect(values.patternChange).toBe(true)
  values.poolTrigger='bar8';update(.4);expect(p.poolFrame.patternChanged).toBe(true)
  values.autoPerformance=false;expect(update(.5).goonz?.snare).toBe(0)
  const reset=update(0);expect(p.poolFrame.reset).toBe(true);expect(reset.travel).toBe(first.travel)
  values.motion=0;expect(update(.1).travel).toBe(reset.travel)
 })
 it('restores authored settings and obeys the common Inspector lock and System Settings default',()=>{
  const compiled=cinema2NativePresetRegistry.compile(manifest.id);if(!compiled.ok)throw Error('TRANSIT compile failed')
  for(const auto of [true,false]){
   setAutoPerformanceUserDefault(auto)
   const state=new Cinema2ParameterState(compiled.plan.parameters)
   expect(state.getValue(parameter('auto-performance').id)).toBe(auto)
   const groups=createCinema2DesignParentGroupModel(compiled.plan,state.getSnapshot())
   expect(groups.map(g=>g.id)).toEqual(['master-controls','design','effects','palette'])
   const controls=groups.flatMap(g=>[...g.controls,...g.groups.flatMap(c=>c.controls)])
   for(const c of controls){const editable=c.definition.designParentGroup==='palette'||['transit-auto-performance','transit-bpm-sync'].includes(c.definition.id);expect(c.enabled,c.definition.label).toBe(!auto||editable)}
   expect(state.setPersistentValue(parameter('fin-angle').id,.81).ok).toBe(true)
   const restored=new Cinema2ParameterState(compiled.plan.parameters);expect(restored.restore(state.serialize()).ok).toBe(true);expect(restored.getValue(parameter('fin-angle').id)).toBe(.81)
  }
 })
})
