import type { Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'

export const TRANSIT_PATTERNS = [
  { value: 'arrival-wave', label: 'Arrival Wave' },
  { value: 'platform-relay', label: 'Platform Relay' },
  { value: 'express', label: 'Express' },
  { value: 'mechanical-reveal', label: 'Mechanical Reveal' },
  { value: 'signal-cascade', label: 'Signal Cascade' },
  { value: 'station-hold', label: 'Station Hold' },
  { value: 'departure', label: 'Departure' },
  { value: 'night-service', label: 'Night Service' },
] as const
export type TransitPattern = typeof TRANSIT_PATTERNS[number]['value']
export interface TransitLook {
  angle: number; reveal: number; edge: number; guide: number; status: number
  screenPower: boolean; readability: boolean
}
export const TRANSIT_DEFAULTS: TransitLook = { angle: .45, reveal: .65, edge: 1.1, guide: .85, status: .7, screenPower: true, readability: true }
export const transitPoolTrigger = (pattern: string): Cinema2AfterhoursTriggerId => ({
  'arrival-wave': 'phrase', 'platform-relay': 'bar', express: 'bar4', 'mechanical-reveal': 'bar',
  'signal-cascade': 'beat2', 'station-hold': 'phrase', departure: 'beat4', 'night-service': 'bar8',
} as Record<string, Cinema2AfterhoursTriggerId>)[pattern] ?? 'phrase'
export function transitTravelGain(pattern: string, phase: number) {
  if (pattern === 'station-hold') return .12 + .14 * Math.pow(.5 + .5 * Math.sin(phase * .18), 2)
  if (pattern === 'express') return 1.4
  if (pattern === 'departure') return .65 + .65 * (.5 + .5 * Math.sin(phase * .25))
  return pattern === 'night-service' ? .6 : .85
}

// Same interleaved layout as the engine's corridor world renderer. Meshes are
// generated once; world-bay recycling, bounded pivots and travel happen on GPU.
export function buildTransitGeometry() {
  const data: number[] = []
  const vertex = (p: number[], uv: number[], kind: number, bay: number, part: number, side = 0) => data.push(...p, ...uv, kind, bay, 0, part, side)
  const quad = (p: number[][], kind: number, bay: number, part: number, side = 0) => {
    const uv = [[0,0],[1,0],[1,1],[0,1]]
    for (const i of [0,1,2,0,2,3]) vertex(p[i]!, uv[i]!, kind, bay, part, side)
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, kind: number, bay: number, part: number) => {
    const p = [[x-w/2,y-h/2,z-d/2],[x+w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z-d/2],[x-w/2,y+h/2,z-d/2],
      [x-w/2,y-h/2,z+d/2],[x+w/2,y-h/2,z+d/2],[x+w/2,y+h/2,z+d/2],[x-w/2,y+h/2,z+d/2]]
    for (const [side, ids] of [[0,[0,1,2,3]],[1,[4,7,6,5]],[2,[0,4,5,1]],[3,[3,2,6,7]],[4,[0,3,7,4]],[5,[1,5,6,2]]] as const) quad(ids.map(i=>p[i]!),kind,bay,part,side)
  }
  const polygon = (w: number, h: number, z: number, kind: number, bay: number, part: number) => {
    const c = .065
    const pts = [[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2-c],[w/2-c,h/2],[-w/2+c,h/2],[-w/2,h/2-c],[-w/2,-h/2+c]]
    for (let i=0;i<8;i++) for (const p of [[0,0],pts[i]!,pts[(i+1)%8]!]) vertex([p[0]!,p[1]!,z],[p[0]!/w+.5,.5-p[1]!/h],kind,bay,part)
  }
  for (let bay=0;bay<12;bay++) {
    // Continuous graphite passage. The floor has guides and seams, no screens.
    quad([[-1,-.82,0],[1,-.82,0],[1,-.82,2.8],[-1,-.82,2.8]],0,bay,0)
    quad([[-1,.82,0],[-1,.82,2.8],[1,.82,2.8],[1,.82,0]],0,bay,0)
    for (const side of [-1,1]) {
      quad([[side,-.82,0],[side,-.82,2.8],[side,.82,2.8],[side,.82,0]],0,bay,0)
      box(side*.985,0,.15,.025,1.62,.075,0,bay,5)
      box(side*.69,-.81,1.4,.018,.012,2.75,0,bay,6)
      box(side*.985,.12,1.4,.03,.045,2.4,0,bay,8)
    }
    // Kind 1/2 alternate by WORLD bay (not recycled mesh index); kind 3 is
    // an occasional overhead bridge. Their silhouettes are independent of media.
    for (const kind of [1,2,3]) {
      box(0,0,-.045,1.8,.65,.22,kind,bay,1)
      polygon(1.84,.69,.073,kind,bay,2)
      polygon(1.77,.62,.078,kind,bay,3)
      polygon(1.73,.58,.082,kind,bay,2)
      polygon(1.64,.49,.088,kind,bay,4)
      for (let i=0;i<7;i++) box(-.76+i*.25,-.275,.094,.14,.018,.012,kind,bay,7)
      for (const x of [-.92,.92]) {
        box(x,0,-.075,.08,.27,.20,kind,bay,9)
        for(let vent=0;vent<5;vent++) box(x, -.16+vent*.08,-.16,.085,.018,.02,kind,bay,8)
      }
      if(kind===3) {
        for(const x of [-.68,.68]) box(x,.49,-.06,.045,.38,.06,kind,bay,5)
        box(0,.65,-.08,2.2,.07,.12,kind,bay,5)
      } else {
        const side=kind===1?-1:1
        box(side*.43,0,-.27,.92,.09,.09,kind,bay,5)
        box(side*.86,0,-.27,.10,.35,.19,kind,bay,9)
        box(side*.4,-.105,-.29,.9,.025,.026,kind,bay,8)
      }
    }
  }
  return Float32Array.from(data)
}
