import { expect,it } from 'vitest'
import { CubicBezierCurve3,Vector3 } from 'three'
import { BRAIN_DRAIN_PATTERNS,brainDrainHeroPoint,brainDrainPose } from '../modules/brainDrain/BrainDrainDomain'
import { brainDrainHoseRoute,brainDrainHoseRadius,brainDrainHoseCoreRadius,BRAIN_DRAIN_HOSE_RADIUS } from '../modules/brainDrain/BrainDrainHoses'
import { brainDrainChamberPoint } from '../modules/brainDrain/BrainDrainChamber'

it('routes every pattern and hose behind the back and upward, including spread and musical extremes',()=>{
 const point=new Vector3(),tangent=new Vector3()
 for(const {value} of BRAIN_DRAIN_PATTERNS)for(const phase of [0,4,13])for(const spread of [0,1])for(const movement of [0,1])for(let i=0;i<12;i++){
  const pose=brainDrainPose(value,phase,i),points=brainDrainHoseRoute(i,pose,spread,movement,1,1)
  expect(Math.abs(points[0][0])).toBeLessThan(.7);expect(points[0][2]).toBeLessThan(-.55)
  // The first two points ride the android, which stands larger than its own frame.
  const curve=new CubicBezierCurve3(...points.map((p,k)=>new Vector3(...(k<2?brainDrainHeroPoint(...p):p))) as [Vector3,Vector3,Vector3,Vector3])
  for(let j=0;j<=32;j++){
   curve.getPoint(j/32,point);curve.getTangent(j/32,tangent)
   expect(point.z).toBeLessThan(-.55)
   expect(Math.abs(point.x)).toBeLessThan(8)
   expect(tangent.y).toBeGreaterThan(0)
   // Low down they stay close behind the torso, and only spread out above the shoulders.
   if(point.y<brainDrainHeroPoint(0,2.7,0)[1])expect(Math.abs(point.x)).toBeLessThan(3.7)
  }
  // The ceiling end stays on the chamber's overhead reactor.
  expect(points[3][1]).toBeCloseTo(brainDrainChamberPoint(0,6.53,0)[1]);expect(Math.sign(points[3][0])).toBe(i%2?1:-1)
  expect(curve.getTangent(0,tangent).z).toBeLessThan(-.9)
 }
})
it('has jackets that thicken toward the reactor and rigid rear sockets across patterns',()=>{
 for(let i=0;i<=128;i++){const radius=brainDrainHoseRadius(i/128);expect(radius).toBeGreaterThanOrEqual(BRAIN_DRAIN_HOSE_RADIUS);expect(radius).toBeLessThanOrEqual(BRAIN_DRAIN_HOSE_RADIUS+.073);expect(brainDrainHoseCoreRadius(i/128)).toBeLessThan(radius)}
 expect(brainDrainHoseRadius(0)).toBeCloseTo(BRAIN_DRAIN_HOSE_RADIUS);expect(brainDrainHoseRadius(1)).toBeGreaterThan(BRAIN_DRAIN_HOSE_RADIUS*1.9)
 for(let i=0;i<12;i++){
  const rest=brainDrainHoseRoute(i,brainDrainPose('neural-pulse',0),0,0,0,0)
  const active=brainDrainHoseRoute(i,brainDrainPose('feedback-spiral',8),1,1,1,1)
  expect(active[0]).toEqual(rest[0]);expect(active[1]).toEqual(rest[1])
 }
})
