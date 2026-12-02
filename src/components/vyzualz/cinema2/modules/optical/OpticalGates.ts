/** Closed polygons tile an opaque full-frame platform. Each stage has its own linkage. */
export type OpticalPoint = readonly [number, number]
export type OpticalGateStyle = 'triangular-petals' | 'biparting-slabs' | 'quadrant-slides' | 'six-leaf-iris' | 'retracting-louvers' | 'diagonal-guillotine'
export interface OpticalGateDefinition { style: OpticalGateStyle; polygons: OpticalPoint[][] }
const R = 12
const rectangle = (x0: number, y0: number, x1: number, y1: number): OpticalPoint[] => [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
const corners: OpticalPoint[] = [[-R,-R],[R,-R],[R,R],[-R,R]]
export const OPTICAL_GATES: readonly OpticalGateDefinition[] = [
  { style: 'triangular-petals', polygons: corners.map((p,i) => [[0,0],p,corners[(i+1)%4]!]) },
  { style: 'biparting-slabs', polygons: [rectangle(-R,-R,0,R),rectangle(0,-R,R,R)] },
  { style: 'quadrant-slides', polygons: [rectangle(-R,-R,0,0),rectangle(0,-R,R,0),rectangle(0,0,R,R),rectangle(-R,0,0,R)] },
  { style: 'six-leaf-iris', polygons: Array.from({length:6},(_,i) => [[0,0],[Math.cos(i*Math.PI/3)*16,Math.sin(i*Math.PI/3)*16],[Math.cos((i+1)*Math.PI/3)*16,Math.sin((i+1)*Math.PI/3)*16]]) },
  { style: 'retracting-louvers', polygons: Array.from({length:8},(_,i) => rectangle(-R,-R+i*3,R,-R+(i+1)*3)) },
  { style: 'diagonal-guillotine', polygons: [[[-R,-R],[R,-R],[R,R]],[[-R,-R],[R,R],[-R,R]]] },
]
/** Distance is along the shared camera's forward tunnel axis; remote doors stay fully shut. */
export function opticalApproachOpening(distance: number, spread: number) {
  const t = Math.max(0, Math.min(1, (8.5 * spread - distance) / (6.7 * spread)))
  return t * t * (3 - 2 * t)
}
