import { describe,expect,it } from 'vitest'
import { HONEY_CAP_THICKNESS,HONEY_EXTENDER_MAX_ELEVATION,HONEY_MAX_ELEVATION,HONEY_MAX_ROTATION,HONEY_PATTERN_IDS,honeyRotationLimit,honeyStemTop } from '../modules/honey/Cinema2HoneyDomain'
import { buildHoneyLayout,constrainHoneyPose,isHoneyPoseSafe } from '../modules/honey/Cinema2HoneyLayout'
import { sampleHoneyPattern } from '../modules/honey/Cinema2HoneyPatterns'
import { advanceHoneyCell,createHoneyCellState,HONEY_MOTION_DEFAULTS,isHoneyExtender,targetHoneyCell } from '../modules/honey/Cinema2HoneyMotion'

const layout=buildHoneyLayout(),k={...HONEY_MOTION_DEFAULTS}
describe('HONEY mechanical extenders',()=>{
  it('picks a sparse, never-adjacent set of cells',()=>{
    const extenders=layout.filter(c=>isHoneyExtender(c,k.extenders)),ids=new Set(extenders.map(c=>c.id))
    expect(extenders.length).toBeGreaterThan(layout.length*.04);expect(extenders.length).toBeLessThan(layout.length*.2)
    for(const c of extenders)for(const n of c.neighbors)expect(ids.has(n)).toBe(false)
    expect(layout.filter(c=>isHoneyExtender(c,0))).toHaveLength(0)
  })
  it('only unlocks free rotation once the cap is above every ordinary cap, and re-attaches the piston',()=>{
    expect(honeyRotationLimit(HONEY_MAX_ELEVATION)).toBeCloseTo(HONEY_MAX_ROTATION,6)
    expect(honeyRotationLimit(4.6)).toBeGreaterThan(Math.PI*3)
    expect(constrainHoneyPose({elevation:3.0,rotation:2,tiltX:0,tiltY:0,x:0,y:0}).rotation).toBeLessThanOrEqual(HONEY_MAX_ROTATION+1e-9)
    const high=constrainHoneyPose({elevation:5,rotation:2,tiltX:0,tiltY:0,x:0,y:0})
    expect(high.rotation).toBe(2);expect(isHoneyPoseSafe(high)).toBe(true)
    expect(honeyStemTop(5)).toBeGreaterThan(5-HONEY_CAP_THICKNESS-.06);expect(honeyStemTop(5)).toBeLessThan(5-HONEY_CAP_THICKNESS)
    expect(honeyStemTop(HONEY_MAX_ELEVATION)).toBeLessThan(.5)
  })
  it('lifts extenders well above ordinary travel and spins them, while every other cell stays within ordinary travel',()=>{
    let tallest=0,spun=0
    for(const pattern of HONEY_PATTERN_IDS)for(let beat=0;beat<16;beat+=.25)for(const c of layout.filter(c=>Math.abs(c.x)<8&&Math.abs(c.y)<5)){
      const target=targetHoneyCell(c,sampleHoneyPattern(pattern,c,beat),{...k,spin:beat})
      expect(isHoneyPoseSafe(target.pose)).toBe(true)
      if(isHoneyExtender(c,k.extenders)){tallest=Math.max(tallest,target.pose.elevation);if(Math.abs(target.pose.rotation)>.5&&target.pose.elevation>HONEY_MAX_ELEVATION)spun++}
      else expect(target.pose.elevation).toBeLessThanOrEqual(HONEY_MAX_ELEVATION)
    }
    expect(tallest).toBeGreaterThan(4.2);expect(tallest).toBeLessThanOrEqual(HONEY_EXTENDER_MAX_ELEVATION)
    expect(spun).toBeGreaterThan(20)
  })
  it('settles an extender back into its sleeve with a seated, un-rotated cap',()=>{
    const cell=layout.find(c=>isHoneyExtender(c,k.extenders))!,state=createHoneyCellState(cell)
    const up={...state.current,pose:{elevation:5,rotation:4,tiltX:0,tiltY:0,x:0,y:0},elevation:5}
    state.current=up
    const down=targetHoneyCell(cell,{activation:0,elevation:-1,rotation:0,tiltX:0,tiltY:0,separation:0,outer:0,inner:0,under:0},k)
    for(let i=0;i<600;i++){advanceHoneyCell(state,down,1/30,k);expect(isHoneyPoseSafe(state.current.pose)).toBe(true)}
    expect(Math.abs(state.current.pose.rotation)).toBeLessThan(.001);expect(state.current.pose.elevation).toBeLessThan(1.2)
  })
})
