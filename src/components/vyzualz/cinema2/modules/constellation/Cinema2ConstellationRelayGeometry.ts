/** Authored from the approved RELAY 3D study, not a random formation generator.
 * All tiers share the seven junctions, six trunk edges and five bypass edges.
 * Geometry is built once per tier; the GPU animates energy, not topology. */
export type RelayVec = readonly [number, number, number]
export type RelayQuality = 'low' | 'medium' | 'high'
export const RELAY_NODES: readonly RelayVec[] = [
  [-11,-2.9,2],[-6,-2.2,-.3],[-3,3.8,-3],[1.4,1.4,-5.8],
  [5.2,-2.1,-7.6],[8.4,3.5,-11],[13,3.7,-17],
]
export const RELAY_BYPASSES = [[1,3,[-1,-4,-3]],[2,4,[1,4,-4]],[3,5,[2,-4,-3]],[0,2,[-3,3,-5]],[4,6,[2,-3,-4]]] as const
export const RELAY_QUALITY = {low:{strands:15,branches:7,segments:32,sides:4,stars:90},medium:{strands:29,branches:13,segments:48,sides:5,stars:180},high:{strands:44,branches:20,segments:64,sides:6,stars:260}} as const
const TAU=Math.PI*2, Y:RelayVec=[0,1,0]
const add=(a:RelayVec,b:RelayVec):RelayVec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const mul=(a:RelayVec,s:number):RelayVec=>[a[0]*s,a[1]*s,a[2]*s]
const sub=(a:RelayVec,b:RelayVec)=>add(a,mul(b,-1))
const cross=(a:RelayVec,b:RelayVec):RelayVec=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(a:RelayVec):RelayVec=>mul(a,1/(Math.hypot(...a)||1))
const point=(a:RelayVec,b:RelayVec,c:RelayVec,d:RelayVec,t:number):RelayVec=>add(add(mul(a,(1-t)**3),mul(c,3*(1-t)**2*t)),add(mul(d,3*(1-t)*t*t),mul(b,t**3)))
const hash=(i:number)=>{const x=Math.sin(i*127.1+41.3)*43758.5453;return x-Math.floor(x)}
export const RELAY_VERTEX_FLOATS=13
export function buildRelayGeometry(quality:RelayQuality) {
  const q=RELAY_QUALITY[quality], vertices:number[]=[], indices:number[]=[]
  // position, normal, local anchor, route coordinate, kind, strand fraction, local t
  const vertex=(p:RelayVec,n:RelayVec,c:RelayVec,route:number,kind:number,strand:number,t:number)=>vertices.push(...p,...n,...c,route,kind,strand,t)
  function tube(path:readonly RelayVec[],anchors:readonly RelayVec[],radius:number,from:number,to:number,kind:number,strand:number,sides=q.sides as number) {
    const start=vertices.length/RELAY_VERTEX_FLOATS
    for(let i=0;i<path.length;i++){
      const t=i/(path.length-1),p=path[i]!, tangent=unit(sub(path[Math.min(i+1,path.length-1)]!,path[Math.max(i-1,0)]!))
      const u=unit(cross(tangent,Math.abs(tangent[1])>.94?[1,0,0]:Y)),v=cross(tangent,u)
      for(let j=0;j<sides;j++){
        const angle=j*TAU/sides,n=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)))
        vertex(add(p,mul(n,radius)),n,anchors[i]!,from+(to-from)*t,kind,strand,t)
      }
      if(i>0)for(let j=0;j<sides;j++){
        const a=start+(i-1)*sides+j,b=start+(i-1)*sides+(j+1)%sides
        indices.push(a,b,b+sides,a,b+sides,a+sides)
      }
    }
  }
  function bundle(a:RelayVec,b:RelayVec,c:RelayVec,d:RelayVec,from:number,to:number,kind:number,phase:number,width:number,count:number,sign=1) {
    const center:RelayVec[]=[],us:RelayVec[]=[],vs:RelayVec[]=[]
    for(let i=0;i<=q.segments;i++){
      const t=i/q.segments,p=point(a,b,c,d,t),tan=unit(sub(point(a,b,c,d,Math.min(1,t+.001)),point(a,b,c,d,Math.max(0,t-.001))))
      const u=unit(cross(tan,Math.abs(tan[1])>.98?[1,0,0]:Y));center.push(p);us.push(u);vs.push(cross(tan,u))
    }
    for(let k=0;k<count;k++){
      const ang=k*2.399963+phase,rr=width*(.24+.76*Math.sqrt((k+.5)/count))
      const path=center.map((p,i)=>{const t=i/q.segments,tw=ang+sign*(t*4+.48*Math.sin(t*TAU+phase)),dist=rr*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.8)*(1+.15*Math.sin(t*TAU*1.6+ang));return add(p,add(mul(us[i]!,dist*Math.cos(tw)),mul(vs[i]!,dist*Math.sin(tw))))})
      tube(path,center,k%5===0?.028:.014,from,to,kind,(k+.5)/count)
    }
    tube(center,center,.024,from,to,kind,0)
  }
  function sphere(p:RelayVec,r:number,route:number,kind:number,strand:number,lat:number,lon:number,anchor=p) {
    const start=vertices.length/RELAY_VERTEX_FLOATS
    for(let i=0;i<=lat;i++)for(let j=0;j<=lon;j++){
      const phi=i*Math.PI/lat,theta=j*TAU/lon,n:RelayVec=[Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta)]
      vertex(add(p,mul(n,r)),n,anchor,route,kind,strand,0)
      if(i<lat&&j<lon){const a=start+i*(lon+1)+j,b=a+lon+1;indices.push(a,b,a+1,a+1,b,b+1)}
    }
  }
  function node(p:RelayVec,r:number,route:number,detail:number) {
    sphere(p,r,route,3,0,18,30)
    for(let k=0;k<detail;k++){
      const a=k*2.39996,axis=unit([Math.cos(a),.25+Math.sin(k*.91),Math.sin(a)]),u=unit(cross(axis,Y)),v=cross(axis,u)
      const path=Array.from({length:33},(_,i)=>{const t=.15+(Math.PI*1.65-.15)*i/32;return add(p,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),r*(1.02+k%3*.016)))})
      tube(path,path.map(()=>p),r*.028,route,route,4,k/detail,4)
    }
    for(let k=0;k<9;k++){
      const a=k*2.39996,z=1-2*(k+.5)/9,d:RelayVec=[Math.sqrt(1-z*z)*Math.cos(a),z,Math.sqrt(1-z*z)*Math.sin(a)]
      sphere(add(p,mul(d,r*.99)),r*.095,route,4,k/9,5,8,p)
    }
  }
  for(let i=0;i<6;i++){
    const a=RELAY_NODES[i]!,b=RELAY_NODES[i+1]!,d=sub(b,a),side=unit(cross(d,Y))
    bundle(a,b,add(add(add(a,mul(d,.24)),[0,i%2?1.6:-.6,0]),mul(side,.5)),add(add(add(a,mul(d,.75)),[0,i%2?-1.35:1.25,0]),mul(side,-.7)),i,i+1,0,i*.83,1.05,q.strands)
  }
  for(const [i,j,off] of RELAY_BYPASSES){const a=RELAY_NODES[i]!,b=RELAY_NODES[j]!,d=sub(b,a);bundle(a,b,add(add(a,mul(d,.32)),off),add(add(a,mul(d,.68)),off),i,j,1,i,.52,q.branches,-1)}
  RELAY_NODES.forEach((p,i)=>node(p,i===3?.58:.31,i,quality==='low'?9:17))
  // Five remote networks provide authored depth without competing with the hero route.
  for(let i=0;i<5;i++){
    const a:RelayVec=[-28+i*13,-8+8*Math.sin(i*1.4),-27-i*3],b=add(a,[13,8*Math.cos(i),-8])
    bundle(a,b,add(a,[5,5,-2]),add(b,[-4,-2,3]),i,i+1,2,i,.9,quality==='low'?4:12)
    sphere(a,.15,i,2,0,8,12)
  }
  for(let i=0;i<q.stars;i++){
    const z=hash(i*4)*2-1,angle=hash(i*4+1)*TAU,r=40+hash(i*4+2)*58,xy=Math.sqrt(1-z*z)
    sphere([Math.cos(angle)*xy*r,z*r,Math.sin(angle)*xy*r],.033+hash(i*4+3)**5*.09,0,5,(i+.5)/q.stars,3,5)
  }
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)}
}
