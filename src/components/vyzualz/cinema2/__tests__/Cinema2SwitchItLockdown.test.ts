import { describe, expect, it } from 'vitest'
import { lockdownRegion, resolveLockdownFrame, sampleLockdownDrop } from '../modules/switchIt/Cinema2SwitchItLockdownMotion'
import { sampleSwitchItProgram, SWITCH_IT_PATTERNS, SWITCH_IT_VISUAL_DEFAULTS } from '../modules/switchIt/Cinema2SwitchItMotion'
import { CINEMA2_SWITCH_IT_PRESET_MANIFEST as manifest } from '../presets/Cinema2SwitchItPreset'
import { switchItParameter } from '../presets/Cinema2SwitchItPhase2Definition'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'

describe('SWITCH IT / LOCKDOWN',()=>{
  it('retains the registered native preset and compiles its perspective camera and shared routes',()=>{
    const result=compileCinema2NativePreset(manifest,{availableCapabilities:manifest.capabilities!.map(c=>c.id)})
    expect(result.ok).toBe(true)
    expect(manifest.id).toBe('drmvyz.cinema2.switch-it')
    expect(manifest.cameras![0].projection).toBe('perspective')
    expect(manifest.parameters!.find(p=>p.id===switchItParameter('pattern'))!.options!.map(p=>p.value)).toEqual(SWITCH_IT_PATTERNS.map(p=>p.value))
    expect(manifest.parameters!.filter(p=>p.type==='color')).toHaveLength(6)
    expect(manifest.parameters!.find(p=>p.id===switchItParameter('cameraMotion'))!.defaultValue).toBe(true)
  })
  it('assigns the supplied triangles to stable anatomical regions',()=>{
    expect([lockdownRegion(-1.1,0),lockdownRegion(1.1,0),lockdownRegion(0,.5),lockdownRegion(0,-.5)]).toEqual([0,1,2,3])
  })
  it('keeps the human baseline dark, assembles the original mask, and releases after the drop',()=>{
    const controls=SWITCH_IT_VISUAL_DEFAULTS
    const human=resolveLockdownFrame(sampleSwitchItProgram('split-portrait',0,0),controls)
    const full=resolveLockdownFrame(sampleSwitchItProgram('skull-projection',0),controls)
    const drop=resolveLockdownFrame(sampleLockdownDrop(.25),controls)
    const release=resolveLockdownFrame(sampleLockdownDrop(1),controls)
    expect(human.regions).toEqual([0,0,0,0]);expect(human.illumination).toBeLessThan(.05)
    expect(full.regions).toEqual([1,1,1,1]);expect(drop.regions).toEqual([1,1,1,1])
    expect(drop.illumination).toBeGreaterThan(human.illumination)
    expect(release.regions).toEqual([0,0,0,0])
  })
  it('keeps all six authored programs distinct and bounded throughout the shared clock cycle',()=>{
    const controls=SWITCH_IT_VISUAL_DEFAULTS
    const signatures=new Set(SWITCH_IT_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:21},(_,i)=>resolveLockdownFrame(sampleSwitchItProgram(value,i/20),controls).regions))))
    expect(signatures.size).toBe(6)
    for(const {value} of SWITCH_IT_PATTERNS)for(let i=0;i<=100;i++){
      const frame=resolveLockdownFrame(sampleSwitchItProgram(value,i/100),controls)
      expect(frame.regions.every(x=>Number.isFinite(x)&&x>=0&&x<=1)).toBe(true)
      expect(frame.illumination).toBeGreaterThanOrEqual(0);expect(frame.illumination).toBeLessThanOrEqual(1)
    }
  })
})
