import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
export const CINEMA2_BACKROOMS_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('backrooms-native')
export const BACKROOMS_ASSET_IDS = ['cinema2-backrooms-0', 'cinema2-backrooms-1'] as const
export const BACKROOMS_PATTERNS = [
 { value: 'last-light', label: 'Last Light' }, { value: 'corridor-chase', label: 'Corridor Chase' },
 { value: 'cross-current', label: 'Cross Current' }, { value: 'fault-line', label: 'Fault Line' },
 { value: 'closing-in', label: 'Closing In' }, { value: 'emergency-run', label: 'Emergency Run' },
 { value: 'cold-search', label: 'Cold Search' }, { value: 'breach', label: 'Breach' },
] as const
export type BackroomsPattern = typeof BACKROOMS_PATTERNS[number]['value']
export const BACKROOMS_PALETTE = { background: [0,0,0,1], primary: [.92,.86,.53,1], secondary: [1,.035,.018,1], accent: [.22,.59,1,1] } as const
export const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const mod = (n: number, d: number) => ((n % d) + d) % d
export function backroomsFixtureLevel(pattern: BackroomsPattern, phase: number, index: number, count: number): number {
 const rank = index / Math.max(1, count - 1), pulse = (x: number, width: number) => Math.exp(-x*x/(width*width))
 switch (pattern) {
  case 'last-light': return index === 0 || index === 1 ? .42 + .25 * (.5 + .5*Math.sin(phase*.48+index)) : 0
  case 'corridor-chase': return pulse(rank-mod(phase/12,1),.12)
  case 'cross-current': return Math.pow(.5+.5*Math.sin(phase*1.5+(index%2?1:-1)*rank*8),4)
  case 'fault-line': return Math.pow(.5+.5*Math.sin(Math.floor(phase*1.8)*1.27+index*8.31),9)
  case 'closing-in': return pulse(rank-(1-mod(phase/16,1)),.065)*.72
  case 'emergency-run': return index%2 === Math.floor(phase/2)%2 ? pulse(rank-mod(phase/6,1),.25) : 0
  case 'cold-search': return pulse(rank-(.5+.5*Math.sin(phase*.55)),.18)
  case 'breach': return Math.pow(.5+.5*Math.sin(phase*.9+index*2.399),3)*(.7+.3*Math.sin(phase*.35)**2)
 }
}
export function backroomsPatternWeights(pattern: BackroomsPattern, previous: BackroomsPattern, blend: number, from?: readonly number[]) {
 const t=clamp01(blend),k=t*t*(3-2*t)
 return BACKROOMS_PATTERNS.map(({value},i)=>(1-k)*(from?.[i]??(value===previous?1:0))+(value===pattern?k:0))
}
