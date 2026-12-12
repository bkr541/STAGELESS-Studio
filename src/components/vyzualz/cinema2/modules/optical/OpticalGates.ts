/** Closed polygons tile a full-frame platform; three SHUTTER and three TORSION variants alternate. */
export type OpticalPoint = readonly [number, number]
export type OpticalGateStyle = 'triangular-petals' | 'retracting-louvers' | 'vertical-louvers' | 'torsion-counterfold' | 'diagonal-louvers' | 'torsion-spiral'
export interface OpticalGateDefinition {
  style: OpticalGateStyle; family: 'shutter' | 'torsion'; roll: number; direction: 1 | -1;
  sequence: 'center' | 'cascade' | 'reverse'; polygons: OpticalPoint[][]
}
const R = 12
const rectangle = (x0: number, y0: number, x1: number, y1: number): OpticalPoint[] => [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
const corners: OpticalPoint[] = [[-R,-R],[R,-R],[R,R],[-R,R]]
const shutters = () => Array.from({length:8},(_,row) => [rectangle(-R,-R+row*3,0,-R+(row+1)*3),rectangle(0,-R+row*3,R,-R+(row+1)*3)]).flat()
const petals = () => corners.map((p,i): OpticalPoint[] => [[0,0],p,corners[(i+1)%4]!])
export const OPTICAL_GATES: readonly OpticalGateDefinition[] = [
  {style:'retracting-louvers', family:'shutter', roll:0, direction:1, sequence:'center', polygons:shutters()},
  {style:'triangular-petals', family:'torsion', roll:.22, direction:-1, sequence:'center', polygons:petals()},
  {style:'vertical-louvers', family:'shutter', roll:Math.PI/2, direction:1, sequence:'cascade', polygons:shutters()},
  {style:'torsion-counterfold', family:'torsion', roll:-.28, direction:1, sequence:'reverse', polygons:petals()},
  {style:'diagonal-louvers', family:'shutter', roll:Math.PI/4, direction:-1, sequence:'reverse', polygons:shutters()},
  {style:'torsion-spiral', family:'torsion', roll:.42, direction:-1, sequence:'cascade', polygons:petals()},
]
const smooth = (x:number) => {const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
/** Only an approaching gate opens; it closes again after the camera is safely through. */
export function opticalApproachOpening(distance: number, spread: number, spacing = Infinity) {
  const start=Math.min(8.5*spread,spacing*.90), end=Math.min(1.8*spread,start*.55)
  if(distance<0)return smooth((distance+Math.min(8*spread,spacing*.85))/Math.max(.1,Math.min(5*spread,spacing*.55)))
  return smooth((start-distance)/Math.max(.1,start-end))
}
/** Staggered mechanical release, with exact closed and open endpoints. Music can synchronize
 * the stagger, but cannot independently open a remote gate or exceed the aperture control. */
export function opticalLeafOpening(def:OpticalGateDefinition,index:number,approach:number,sync:number,accent:number,weights:readonly number[]=[]){
  const row=def.family==='shutter'?Math.floor(index/2):index, lanes=def.family==='shutter'?8:4
  const u=row/(lanes-1),center=Math.abs(u-.5)*2
  const authored=def.sequence==='center'?center:def.sequence==='cascade'?u:1-u
  const centerWeight=weights[0]??0,helixWeight=weights[2]??0,crossWeight=weights[3]??0,chaseWeight=weights[4]??0,mirrorWeight=weights[6]??0
  const mix=Math.min(.8,(centerWeight+helixWeight+crossWeight+chaseWeight+mirrorWeight)*.65)
  const pattern=centerWeight*center+helixWeight*u+crossWeight*(row%2)+chaseWeight*u+mirrorWeight*center
  const order=authored*(1-mix)+mix*pattern/Math.max(.0001,centerWeight+helixWeight+crossWeight+chaseWeight+mirrorWeight)
  const delay=(.06+.30*order)*(1-.85*Math.max(0,Math.min(1,sync)))
  const bias=Math.max(0,Math.min(1,accent))*.10*Math.sin(Math.PI*approach)
  return smooth((approach+bias-delay)/(1-delay))
}
