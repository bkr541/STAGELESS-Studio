import { IFRIT_SECTORS } from './Cinema2IfritDomain'

type Point = readonly [number, number, number]
export const IFRIT_RING_DEPTHS = [-2.4, -5.1, -10.5, -19.4] as const
export const IFRIT_RADIUS = 3.15
export const IFRIT_WALL_BAYS = 26
export const IFRIT_VERTEX_FLOATS = 16
export const IFRIT_ARMOR_PARTS = 3
// Shared local section dimensions, also used by detached architectural shards.
export const IFRIT_ARMOR_HALF_WIDTH = .19
export const IFRIT_ARMOR_HALF_DEPTH = .26
export const IFRIT_MATERIAL = { armor:0, edge:1, chase:2, impact:3, shell:4, bevel:5, backing:6, cavity:7, cell:8, housing:9, secondary:10 } as const
export const ifritFixtureId = (slot:number, sector:number, part:number, fixture:number, wall=false, bank=0) =>
  `${wall?'wall':'ring'}-${String(slot).padStart(2,'0')}/sector-${sector}/${wall?'bank':'armor'}-${part}/bank-${bank}/fixture-${fixture}`

const add = (a:Point,b:Point):Point => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub = (a:Point,b:Point):Point => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const scale = (a:Point,s:number):Point => [a[0]*s,a[1]*s,a[2]*s]
const cross = (a:Point,b:Point):Point => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit = (a:Point):Point => scale(a,1/(Math.hypot(...a)||1))
const point = (side:number,r:number):Point => [Math.cos(Math.PI/2+side*Math.PI/3)*r,Math.sin(Math.PI/2+side*Math.PI/3)*r,0]

/** Two reusable meshes in one static VBO. Instance ID supplies ring/bay identity;
 * sector, part, fixture and bank are immutable vertex attributes. */
export function buildIfritArchitecture() {
  const vertices:number[]=[]
  let sector=0, part=0, fixture=0, bank=0, detail=0, wall=false
  let anchor:Point=[0,0,0]
  let origin:Point=[0,0,0], tangent:Point=[1,0,0], radial:Point=[0,1,0]
  const material=IFRIT_MATERIAL
  const world=(p:Point):Point=>add(origin,add(scale(tangent,p[0]),add(scale(radial,p[1]),[0,0,p[2]])))
  function face(points:Point[],role:number,gain=1) {
    const p=points.map(world), n=scale(unit(cross(sub(p[1]!,p[0]!),sub(p[2]!,p[0]!))),-1)
    for(let i=1;i<p.length-1;i++) for(const v of [p[0]!,p[i]!,p[i+1]!]) vertices.push(...v,...n,role,gain,wall?-1:0,sector,...anchor,part,fixture,bank+detail)
  }
  // Three cross sections give each panel actual sloped bevel faces, not painted edges.
  function panel(x:number,y:number,z:number,hx:number,hy:number,hz:number,role:number,bevel=.045,gain=1) {
    const b=Math.min(bevel,hx*.4,hy*.4,hz*.45)
    const ring=(zz:number,w:number,h:number):Point[]=>[[x-w,y-h,zz],[x+w,y-h,zz],[x+w,y+h,zz],[x-w,y+h,zz]]
    const levels=[ring(z-hz,hx-b,hy-b),ring(z-hz+b,hx,hy),ring(z+hz-b,hx,hy),ring(z+hz,hx-b,hy-b)]
    face([...levels[0]!].reverse(),role,gain);face(levels[3]!,role,gain)
    for(let k=0;k<3;k++)for(let i=0;i<4;i++) {const j=(i+1)%4;face([levels[k]![i]!,levels[k]![j]!,levels[k+1]![j]!,levels[k+1]![i]!],(k!==1&&(role===0||role===4||role===6||role===10))?material.bevel:role,gain)}
  }
  function lamp(x:number,y:number,z:number,hx:number,hy:number,role:number,index:number) {
    fixture=index;panel(x,y,z,hx+.018,hy+.018,.041,material.housing,.012)
    panel(x,y,z+.038,hx,hy,.014,role,.006)
  }
  function setup(side:number,r:number) {
    const a=point(side,r),b=point(side+1,r);origin=scale(add(a,b),.5);tangent=unit(sub(b,a));radial=unit(origin);anchor=origin
  }
  for(sector=0;sector<IFRIT_SECTORS;sector++) {
    setup(sector,IFRIT_RADIUS)
    // Non-detaching backing: visible behind the independently moving armor.
    part=-1;bank=0;fixture=0;panel(0,.18,-.27,1.55,.24,.16,material.backing)
    for(let j=0;j<9;j++) {bank=1;lamp((j-4)*.325,.02,-.085,.12,.05,material.cavity,j)}
    for(part=0;part<IFRIT_ARMOR_PARTS;part++) {
      const x=(part-1)*IFRIT_RADIUS/3;anchor=world([x,0,0]);bank=0;fixture=0
      panel(x,0,0,.505,IFRIT_ARMOR_HALF_WIDTH,IFRIT_ARMOR_HALF_DEPTH,material.armor,.07)
      panel(x,.105,.255,.46,.075,.035,material.secondary,.023)
      bank=2
      for(let j=0;j<3;j++) lamp(x+(j-1)*.30,-.075,.253,.125,.043,material.edge,j)
      bank=3;lamp(x,.13,.286,.13,.025,material.impact,3)
      // Inward face: visible even on the nearest gateway, with a physically raised housing.
      bank=2;fixture=4;panel(x,-.185,0,.38,.029,.083,material.housing,.012)
      panel(x,-.217,0,.335,.014,.048,material.edge,.006)
      bank=3;fixture=5;panel(x,-.185,-.16,.16,.027,.047,material.housing,.01)
      panel(x,-.215,-.16,.128,.014,.025,material.impact,.005)
    }
  }
  const ringVertices=vertices.length/IFRIT_VERTEX_FLOATS
  wall=true;part=0
  // A continuous hexagonal enclosure, each rigid bay recycles on the same travel phase.
  for(sector=0;sector<IFRIT_SECTORS;sector++) {
    setup(sector,4.7);bank=0;detail=0;fixture=0
    panel(0,.05,0,2.35,.16,.425,material.shell,.025)
    // Overlapping cladding, recesses, dark brackets and longitudinal conduits.
    for(part=0;part<4;part++) {
      const x=(part-1.5)*1.13;bank=0;detail=0;fixture=0
      panel(x,-.17,part%2?.075:-.075,.51,.14,.34,material.secondary,.055)
      panel(x,-.31,0,.42,.07,.24,material.backing,.025)
      // Inward-facing lamps: rotate the local section so its front is toward the passage.
      // Longitudinal bars are deep rectangular boxes, with their inward face exposed.
      bank=4;detail=.16
      for(let j=0;j<3;j++) {fixture=j;panel(x+(j-1)*.23,-.40,0,.085,.055,.29,material.housing,.012);panel(x+(j-1)*.23,-.46,0,.048,.018,.25,material.chase,.008)}
      bank=5;detail=.5
      for(let j=0;j<3;j++)for(let row=0;row<3;row++) {fixture=row*3+j;panel(x+(j-1)*.22,-.40,(row-1)*.22,.079,.044,.077,material.housing,.012);panel(x+(j-1)*.22,-.45,(row-1)*.22,.048,.016,.047,material.cell,.006)}
      bank=0;detail=.22;panel(x,-.39,.38,.49,.065,.035,material.bevel,.012)
    }
  }
  return {vertices:new Float32Array(vertices),ringVertices,wallVertices:vertices.length/IFRIT_VERTEX_FLOATS-ringVertices}
}
export function buildIfritGeometry():Float32Array {return buildIfritArchitecture().vertices}
