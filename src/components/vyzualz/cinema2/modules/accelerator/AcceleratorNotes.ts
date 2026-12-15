import type { MelodicFrame, MelodicNote } from '../../../../../features/musicIntelligence/melodic/types'

export const ACCELERATOR_NOTE_LIMIT = 96
export const ACCELERATOR_SPEED = 8
export const ACCELERATOR_ONSET_Z = -12
export const ACCELERATOR_TERMINAL_Z = -53.25
export const ACCELERATOR_FLIGHT_SEC = (ACCELERATOR_ONSET_Z-ACCELERATOR_TERMINAL_Z)/ACCELERATOR_SPEED
export const ACCELERATOR_RELEASE_SEC = .25
export const ACCELERATOR_LANES = [
  [-6.1, 2.0], [-5.4, 3.25], [-4.65, 4.5], [-3.55, 5.75], [-2.0, 7.15], [0.1, 8.55],
] as const
export interface AcceleratorCartridge {
 id:string;lane:number;x:number;y:number;z:number;length:number;gain:number;active:boolean
 /** Source activity and physical transit are different facts: a released payload still travels. */
 state:'upcoming'|'active'|'transit'|'release'; arriving:boolean
}
export function acceleratorLane(midi:number):number{return Math.max(0,Math.min(5,Math.floor((midi-21)/15)))}
function hash(id:string){let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return h>>>0}
/** Transport-relative projection of real note intervals; history comes from the canonical shared index, never a local onset generator. */
export function projectAcceleratorNotes(frame:MelodicFrame|null,output:AcceleratorCartridge[],pool?:AcceleratorCartridge[],previousSlots?:Map<string,number>,history:readonly MelodicNote[]=[]):void{
 output.length=0
 if(!frame||!Number.isFinite(frame.timeSec)){previousSlots?.clear();return}
 const t=frame.timeSec,seen=new Set<string>(),occupied=new Uint8Array(6*35)
 const add=(note:MelodicNote)=>{
  if(output.length>=ACCELERATOR_NOTE_LIMIT||seen.has(note.id)||!Number.isInteger(note.midi)||!Number.isFinite(note.startSec)||!Number.isFinite(note.endSec)||note.endSec<=note.startSec)return
  const age=t-note.startSec,arrivalEnd=note.endSec+ACCELERATOR_FLIGHT_SEC
  if(age< -3.1||t>=arrivalEnd+ACCELERATOR_RELEASE_SEC)return
  const active=age>=0&&t<note.endSec,arriving=t>=note.startSec+ACCELERATOR_FLIGHT_SEC&&t<arrivalEnd
  const state=age<0?'upcoming':active?'active':t<arrivalEnd?'transit':'release'
  const lane=acceleratorLane(note.midi),[x,y]=ACCELERATOR_LANES[lane]!
  const pitch=Math.max(0,Math.min(14,note.midi-(21+lane*15)))
  const preferred=(Math.floor(pitch/5)+1)*7+(pitch%5+1)
  let cell=previousSlots?.get(note.id)??preferred
  if(occupied[lane*35+cell]){const start=hash(note.id)%35;cell=-1;for(let i=0;i<35;i++){const c=(start+i)%35;if(!occupied[lane*35+c]){cell=c;break}}if(cell<0)return}
  occupied[lane*35+cell]=1;previousSlots?.set(note.id,cell);seen.add(note.id)
  const head=Math.max(ACCELERATOR_TERMINAL_Z,Math.min(17,ACCELERATOR_ONSET_Z-ACCELERATOR_SPEED*age))
  // The trailing edge follows the real release time. Long holds saturate chamber space without shortening their active interval.
  const tail=Math.max(head+.27,Math.min(19,head+32,ACCELERATOR_ONSET_Z-ACCELERATOR_SPEED*(t-note.endSec)))
  const strength=Number.isFinite(note.strength)?Math.max(0,Math.min(1,note.strength)):.5
  const envelope=state==='upcoming'?.42:state==='release'?Math.max(0,1-(t-arrivalEnd)/ACCELERATOR_RELEASE_SEC):active?1:.8
  const cartridge=pool?.[output.length]??{id:'',lane:0,x:0,y:0,z:0,length:0,gain:0,active:false,state:'upcoming',arriving:false}
  Object.assign(cartridge,{id:note.id,lane,x:x+(cell%7-3)*.34,y:y+(Math.floor(cell/7)-2)*.34,z:(head+tail)/2,length:tail-head,gain:(.65+strength*.35)*envelope,active,state,arriving})
  if(pool&&!pool[output.length])pool[output.length]=cartridge
  output.push(cartridge)
 }
 for(const note of frame.active)add(note)
 // Real post-release payloads remain visible all the way to the terminal. Bound the shared history query at the caller.
 for(const note of history)add(note)
 for(const note of frame.recent)add(note)
 for(const note of frame.upcoming)add(note)
 if(previousSlots)for(const id of previousSlots.keys())if(!seen.has(id))previousSlots.delete(id)
}
