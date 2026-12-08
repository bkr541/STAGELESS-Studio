import { describe, expect, it } from 'vitest'
import { CANOPY_DEFAULT_STRUCTURE, CANOPY_PATTERN_IDS, clampCanopyStructure } from '../modules/canopy/Cinema2CanopyDomain'
import { CANOPY_INSTANCE_FLOATS, CANOPY_MAX_BOX_INSTANCES, CANOPY_MAX_INSTANCES, CANOPY_KIND, VAULT_WALL_BOXES, buildCanopyLayout, canopyInstanceCounts, canopyPanelPose, createCanopyPanelState, packCanopyInstances, vaultRailPoint } from '../modules/canopy/Cinema2CanopyLayout'
import { buildCanopyVaultRoof } from '../modules/canopy/Cinema2CanopyObservatory'
import { CANOPY_NEUTRAL_DRIVE, solveCanopyPanels, type CanopyDesign } from '../modules/canopy/Cinema2CanopyChoreography'
const layout=buildCanopyLayout()
const design: CanopyDesign={masterIntensity:.78,motionAmount:.55,heightRange:.6,symmetry:true,idleGlow:.28,accentStrength:.55,autoPerformance:false,structure:CANOPY_DEFAULT_STRUCTURE}
const solve=(drive=CANOPY_NEUTRAL_DRIVE, overrides: Partial<CanopyDesign>={})=>{
  const state=createCanopyPanelState(), data=new Float32Array(CANOPY_MAX_INSTANCES*CANOPY_INSTANCE_FLOATS)
  solveCanopyPanels(layout,{...design,...overrides},drive,state);packCanopyInstances(layout,state,data);return {state,data}
}
const live={...CANOPY_NEUTRAL_DRIVE,musicActive:true,phase:2.3,signals:{...CANOPY_NEUTRAL_DRIVE.signals,build:.8,bass:.8,overall:.8}}
describe('CANOPY VAULT geometry and lighting',()=>{
  it('keeps sixteen deterministic frameworks, with the approved curved profile and a separate dome',()=>{
    expect(layout.fixtures).toHaveLength(16)
    expect(buildCanopyLayout()).toEqual(layout)
    const pose=canopyPanelPose(CANOPY_DEFAULT_STRUCTURE)
    expect(pose.innerRadius).toBe(2);expect(pose.innerY).toBeCloseTo(5)
    const a=vaultRailPoint(layout.structure,0,0,0),b=vaultRailPoint(layout.structure,0,.5,0),c=vaultRailPoint(layout.structure,0,1,0)
    expect(b[1]).toBeLessThan((a[1]+c[1])/2)
    const roof=buildCanopyVaultRoof();expect(roof.indices.length).toBeGreaterThan(1000)
    expect(Math.max(...roof.vertices.filter((_,i)=>i%6===1))).toBeCloseTo(16.5)
    expect(roof.indices.every(i=>i<roof.vertices.length/6)).toBe(true)
  })
  it('packs open frameworks and independent wall LEDs, with no solid panel bodies',()=>{
    const {data}=solve(live);expect(canopyInstanceCounts(layout)).toEqual({boxes:CANOPY_MAX_BOX_INSTANCES,diffusers:16,total:CANOPY_MAX_INSTANCES})
    const records=Array.from({length:CANOPY_MAX_INSTANCES},(_,i)=>data.slice(i*12,i*12+12))
    expect(records.filter(r=>r[3]===CANOPY_KIND.body)).toHaveLength(0)
    expect(records.filter(r=>r[3]===CANOPY_KIND.wallDiffuser)).toHaveLength(VAULT_WALL_BOXES/2)
    expect(records.filter(r=>r[3]===CANOPY_KIND.diffuser)).toHaveLength(16*29)
    expect(records.every(r=>r[4]!>0&&r[5]!>0&&r[6]!>0&&r.every(Number.isFinite))).toBe(true)
  })
  it('keeps every geometry transform identical across all musical patterns and impacts',()=>{
    const idle=solve().data
    for(const pattern of CANOPY_PATTERN_IDS){
      const {data}=solve({...live,pattern,impulses:{...live.impulses,drop:1,kick:1,snare:1}})
      for(let i=0;i<data.length;i++)if(i%12!==7&&i%12!==8)expect(data[i]).toBe(idle[i])
    }
  })
  it('moves the light front inward on build and outward on release; master and accent zero stay dark',()=>{
    const idle=solve().state, build=solve(live).state, drop=solve({...live,impulses:{...live.impulses,drop:1}}).state
    expect(build.front[0]).toBeGreaterThan(idle.front[0]!)
    expect(drop.front[0]).toBeLessThan(build.front[0]!)
    const off=solve(live,{masterIntensity:0,accentStrength:0,motionAmount:0}).state
    expect([...off.emission,...off.wallEmission,...off.accent,...off.contrast].every(v=>v===0)).toBe(true)
    expect(clampCanopyStructure({apertureSize:100}).apertureSize).toBe(3.4)
  })
})
