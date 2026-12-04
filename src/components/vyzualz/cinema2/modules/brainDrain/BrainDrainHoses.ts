import type { BrainDrainPose } from './BrainDrainDomain'

export const BRAIN_DRAIN_HOSE_RADIUS=.068
/** +Z is the face. All sockets and bends stay on the back (-Z), then climb above the head. */
export function brainDrainHoseRoute(index:number,pose:BrainDrainPose,spreadControl:number,movement:number,build:number,drop:number){
 const side=index%2?1:-1,row=Math.floor(index/2)
 const spread=.78+Math.max(0,Math.min(1,spreadControl))*.36
 const breath=movement*(.035*pose.twist-.025*build+.035*drop)
 const x=side*(.26+row*.018),y=1.82-row*.22,z=-.57-row*.018
 return [
  [x,y,z],
  [x,y+.18,z-.82],
  [side*(1.22+row*.18)*spread+breath,4.05+row*.10,-1.32-row*.13],
  [side*(.8+row*.26)*spread+breath,6.6+row*.09,-1.52-row*.15],
 ] as const
}
/** Shallow molded reinforcement ribs and a thick jacket, with a smooth section inside each coupling. */
export function brainDrainHoseRadius(t:number){
 const ribFade=Math.min(1,Math.max(0,(t-.035)*32))
 return BRAIN_DRAIN_HOSE_RADIUS+ribFade*.0018*(.5+.5*Math.cos(t*Math.PI*2*24))
}
