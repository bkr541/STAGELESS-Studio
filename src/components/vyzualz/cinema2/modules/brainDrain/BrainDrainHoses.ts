import { brainDrainChamberPoint } from './BrainDrainChamber'
import type { BrainDrainPose } from './BrainDrainDomain'

export const BRAIN_DRAIN_HOSE_RADIUS=.068
/**
 * The first two points are in the android's frame: a socket on its back (+Z is the face) and the way out of it. The last two are in the chamber:
 * the hose hangs from the overhead reactor along the path of the chamber model's own tube bundles, which were removed so these can move.
 */
export function brainDrainHoseRoute(index:number,pose:BrainDrainPose,spreadControl:number,movement:number,build:number,drop:number){
 const side=index%2?1:-1,row=Math.floor(index/2)
 const spread=.78+Math.max(0,Math.min(1,spreadControl))*.36
 const breath=movement*(.035*pose.twist-.025*build+.035*drop)
 const x=side*(.26+row*.018),y=1.82-row*.22,z=-.57-row*.018
 // Metres in the chamber: where each tube left the reactor.
 const anchor=brainDrainChamberPoint(side*(1.14+.13*row),6.53,-.59+(row-3)*.14)
 // Each hose leaves its socket straight back, then sweeps out and up on its own line, so the twelve read as separate tubes.
 return [
  [x,y,z],
  [x+side*row*.07,y+.12,z-2.2-row*.08],
  [side*(1.05+row*.5)*spread+breath*4,3.5+row*.42,-3.6+row*.36],
  [anchor[0],anchor[1],anchor[2]],
 ] as const
}
/** Shallow molded reinforcement ribs and a jacket that thickens toward the reactor, smooth inside each coupling. */
export function brainDrainHoseRadius(t:number){
 const ribFade=Math.min(1,Math.max(0,(t-.035)*32))
 return BRAIN_DRAIN_HOSE_RADIUS+hoseSwell(t)*.07+ribFade*.0022*(.5+.5*Math.cos(t*Math.PI*2*40))
}
/** The lit core inside the jacket. */
export function brainDrainHoseCoreRadius(t:number){return .023+hoseSwell(t)*.034}
function hoseSwell(t:number){const k=Math.min(1,Math.max(0,(t-.12)/.6));return k*k*(3-2*k)}
