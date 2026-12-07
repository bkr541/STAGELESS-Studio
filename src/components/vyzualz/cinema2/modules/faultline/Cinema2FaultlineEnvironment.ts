import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { FAULTLINE_FLOOR as FLOOR, type resolveFaultlineLayout } from './Cinema2FaultlineTypography'
import { Cinema2FaultlinePerformance, faultlineSpring } from './Cinema2FaultlinePerformance'
import { applyFaultlineStone, applyFaultlineEnergy, type FaultlineEnergyUniforms } from './Cinema2FaultlineMaterials'
type Point = readonly [number, number]
type Role = 'wall' | 'floor' | 'foundation' | 'column'
interface Structure { root: T.Group; role: Role; sign: number; distance: number; base: T.Vector3; position: number[]; velocity: number[] }
/** One matching boundary per pair, from the wall crown to the foreground. */
export const FAULTLINE_WALL_PATH: readonly Point[] = [[0,0],[.3,.85],[-.14,1.7],[.26,2.55],[-.3,3.5],[.16,4.4],[.04,5.8]]
export const FAULTLINE_GROUND_PATH: readonly Point[] = [[0,-3.8],[0,-1.8],[0,0],[-.48,1.6],[.42,3.4],[-.62,5.2],[-.22,8.5]]
function at(path: readonly Point[], y: number) {
  for (let i = 1; i < path.length; i++) { const a = path[i-1]!, b = path[i]!; if (y <= b[1]) return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) }
  return path[path.length-1]![0]
}
export function faultlineBoundarySection(path: readonly Point[], min: number, max: number): Point[] {
  return [[at(path,min),min],...path.filter(p=>p[1]>min&&p[1]<max),[at(path,max),max]]
}
export class Cinema2FaultlineEnvironment {
  readonly root: T.Group
  private readonly structures: Structure[] = []
  private readonly geometries = new Set<T.BufferGeometry>()
  private readonly wall: T.MeshStandardMaterial
  private readonly side: T.MeshStandardMaterial
  private readonly column: T.MeshStandardMaterial
  private readonly ground: T.MeshStandardMaterial
  private readonly foundation: T.MeshStandardMaterial
  private readonly energy: T.MeshBasicMaterial
  private readonly uniforms: FaultlineEnergyUniforms
  private boundsKey = ''
  private disposed = false
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly stage: T.Group, private readonly sharedEnergy: FaultlineEnergyUniforms) {
    const { THREE } = library
    this.root = new THREE.Group(); this.root.name = 'faultline-tectonic-architecture'; stage.add(this.root)
    this.wall = new THREE.MeshStandardMaterial({ metalness: .2, roughness: .79 })
    this.side = new THREE.MeshStandardMaterial({ metalness: .15, roughness: .86 })
    this.column = new THREE.MeshStandardMaterial({ metalness: .24, roughness: .78 })
    this.ground = new THREE.MeshStandardMaterial({ metalness: .18, roughness: .82 })
    this.foundation = new THREE.MeshStandardMaterial({ metalness: .24, roughness: .74 })
    for (const m of [this.wall,this.side,this.column,this.ground,this.foundation]) { m.emissiveIntensity=0; applyFaultlineStone(m) }
    this.uniforms = { ...sharedEnergy, emission: { value: 0 }, primary: { value: new THREE.Color() } }
    this.energy = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }); applyFaultlineEnergy(this.energy,this.uniforms)
  }
  private mesh(geometry: T.BufferGeometry, material: T.Material | T.Material[], root: T.Object3D) {
    this.geometries.add(geometry)
    const mesh = new this.library.THREE.Mesh(geometry,material); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); return mesh
  }
  private group(role: Role, sign: number, x: number, y: number, z: number, distance: number) {
    const root = new this.library.THREE.Group(); root.name = `faultline-${role}-${sign}-${this.structures.length}`; root.position.set(x,y,z); this.root.add(root)
    this.structures.push({root,role,sign,distance,base:root.position.clone(),position:[0,0,0,0],velocity:[0,0,0,0]}); return root
  }
  private plate(path: readonly Point[], sign: number, outer: number, depth: number) {
    const { THREE } = this.library, points: Point[] = [[sign*outer,path[0]![1]],...path,[sign*outer,path[path.length-1]![1]]]
    const shape = new THREE.Shape(points.map(p=>new THREE.Vector2(p[0],p[1])))
    const geometry = new THREE.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false,curveSegments:1})
    geometry.translate(0,0,-depth); return geometry
  }
  private ribbon(path: readonly Point[], root: T.Group, horizontal: boolean, sign: number) {
    const { THREE } = this.library, positions: number[] = [], uv: number[] = []
    for (let i=1;i<path.length;i++) {
      const a=path[i-1]!,b=path[i]!, dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*.003,ny=dx/l*.003
      for (const [p,s] of [[a,-1],[b,-1],[a,1],[a,1],[b,-1],[b,1]] as const) {
        const x=p[0]+nx*s-sign*.009, y=p[1]+ny*s
        positions.push(x,horizontal?.004:y,horizontal?y:-.045); uv.push(p[1]*.8,s<0?0:1)
      }
    }
    const geometry=new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3)); geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    const mesh=this.mesh(geometry,this.energy,root);mesh.castShadow=false;mesh.receiveShadow=false
  }
  fit(layout: ReturnType<typeof resolveFaultlineLayout>, depth: number) {
    const { THREE } = this.library, { min,max }=layout.bounds
    // Fit the union, including the complete orbit; never follow the sequential visible word.
    const orbit=layout.mode==='orbit'?Math.hypot(Math.max(Math.abs(min[0]),Math.abs(max[0])),Math.max(Math.abs(min[2]),Math.abs(max[2]))):0
    const half=Math.max(5.5,orbit+2,Math.abs(min[0])+2,Math.abs(max[0])+2)
    const back=Math.min(-3, min[2]-.85, -orbit-.85)
    const minZ=Math.min(0,...layout.glyphs.map(g=>g.z-depth*g.scale*.5-Math.abs(Math.sin(g.yaw))*(g.metric.maxX-g.metric.minX)*g.scale*.5))
    const maxZ=Math.max(0,...layout.glyphs.map(g=>g.z+depth*g.scale*.5+Math.abs(Math.sin(g.yaw))*(g.metric.maxX-g.metric.minX)*g.scale*.5))
    const front=Math.max(.45,maxZ+.08,orbit?orbit+.15:0)
    const foundationHalf=Math.max(.8,Math.abs(min[0])+.25,Math.abs(max[0])+.25,orbit+.3)
    const foundationBack=Math.min(-.45,minZ-.08,orbit?-orbit-.15:0)
    const key=JSON.stringify([half,back,front,foundationHalf,foundationBack]);if(key===this.boundsKey)return
    this.clear();this.boundsKey=key
    const box=new THREE.BoxGeometry(1,1,1)
    for(const sign of [-1,1]) {
      const wall=this.group('wall',sign,0,FLOOR-.11,back,0)
      this.mesh(this.plate(FAULTLINE_WALL_PATH,sign,half,.55),[this.wall,this.side],wall);this.ribbon(FAULTLINE_WALL_PATH,wall,false,sign)
      for(let i=0;i<3;i++) {
        const x=sign*(half-1.35+i*.62),column=this.group('column',sign,x,FLOOR-.11,back+.25+(i%2)*.32,Math.abs(x))
        for(const [offset,width,depth,material] of [[0,.45,.42,this.column],[sign*.29,.12,.6,this.side],[-sign*.12,.16,.7,this.wall]] as const) {
          const mesh=this.mesh(box,material,column);mesh.scale.set(width,6.2,depth);mesh.position.set(offset,3.1,depth*.5)
        }
      }
      const support=this.group('foundation',sign,0,FLOOR,0,0)
      const path=faultlineBoundarySection(FAULTLINE_GROUND_PATH,foundationBack,front).map(([x,z])=>[x,-z] as Point).reverse()
      const base=this.mesh(this.plate(path,sign,foundationHalf,.10),[this.foundation,this.side],support);base.rotation.x=-Math.PI/2
      // Recessed front seam stays below the glyph/contact plane.
      const strip=this.mesh(box,this.energy,support);strip.scale.set(foundationHalf-.1,.003,.003);strip.position.set(sign*(foundationHalf/2+.04),-.045,front+.002)
      const rows=[back,front+.025,Math.max(front+2.4,3.7),Math.max(front+5.5,8.4)]
      for(let i=1;i<rows.length;i++) {
        const low=rows[i-1]!+.009,high=rows[i]!-.009
        const section=faultlineBoundarySection(FAULTLINE_GROUND_PATH,low,high)
        const contour=section.map(([x,z])=>[x,-z] as Point).reverse()
        const floor=this.group('floor',sign,0,FLOOR-.11,0,(low+high)*.5)
        const mesh=this.mesh(this.plate(contour,sign,half+2,.22),[this.ground,this.side],floor);mesh.rotation.x=-Math.PI/2
        this.ribbon(section,floor,true,sign)
      }
    }
  }
  apply(p: Cinema2FaultlinePerformance, structural: T.Color) {
    for(const [m,gain] of [[this.wall,.58],[this.column,.72],[this.side,.32],[this.ground,.4],[this.foundation,.64]] as const) m.color.copy(structural).multiplyScalar(gain)
    const emission=p.n('emission',.38)*p.n('masterIntensity',.75)
    const color=p.value('secondary');this.uniforms.primary.value.setRGB(...(Array.isArray(color)?color.slice(0,3):[67/255,106/255,1]) as [number,number,number],this.library.THREE.SRGBColorSpace)
    this.uniforms.primary.value.lerp(this.sharedEnergy.primary.value,.8)
    this.uniforms.emission.value=emission*(.60+p.pressure*.25+p.drop*.16)
    this.energy.visible=emission>0
    const motion=p.n('motion',.75)*p.safety, spread=p.n('fractureSpread',.60), shock=p.n('shockwave',.55)
    for(const s of this.structures) {
      const distance=Math.abs(s.distance), t=p.phase*Math.PI*2, wave=Math.sin(t-distance*.95)
      const after=Math.pow(Math.max(0,Math.sin(t*2-distance*.8)),8)
      const diagonal=Math.pow(.5+.5*Math.sin(t-distance*1.4),3)
      const reconstruction=Math.max(0,1-(p.phase%1)*1.5-distance*.025)
      const closure=p.beat/4%1<.2?0:Math.pow(Math.max(0,Math.sin(p.beat/4*Math.PI*2)),6)
      // The same ten blended routes as the glyphs, evaluated at architectural scale.
      const routes=[ [1,0,.1], [.18*wave,.2*wave,.4*wave], [.1,-.6,.1], [1.3,.05,.25], [reconstruction,0,reconstruction*.1], [.3*after,after*.12,after*.2], [.55,s.sign*.65,s.sign*.15], [.85,.02,.15], [.65*diagonal,s.sign*.3*diagonal,.4*diagonal], [closure,0,.1*closure] ]
      const v=[0,0,0]
      for(let i=0;i<10;i++)for(let a=0;a<3;a++)v[a]!+=routes[i]![a]!*p.weights[i]!
      const gain=spread*p.safety*(.22+p.pressure*.78), event=shock*(p.drop+p.mid*.15)*motion
      const role=s.role==='wall'?1:s.role==='column'?.13:s.role==='foundation'?.08:.2
      const residual=p.n('seamWidth',.04)*(1-p.weights[4]!*(1-reconstruction)-p.weights[9]!*(1-closure))
      const target=[s.sign*(v[0]!*gain*.3+residual)*role, v[1]!*gain*.1*role, v[2]!*gain*.12*role, s.sign*v[1]!*gain*.012*role]
      target[0]=Math.max(-.35*role,Math.min(.35*role,target[0]!))
      if(s.role==='wall'||s.role==='column')target[2]!+=wave*event*(s.role==='wall'?.012:.006)
      if(s.role==='floor') {target[1]!+=wave*event*.018;target[2]!+=s.sign*v[1]!*gain*.035}
      if(s.role==='foundation')target[1]=Math.min(0,target[1]!)-p.kick*motion*.004
      for(let a=0;a<4;a++) {
        if(p.resetFrame||!p.moving){if(!p.paused){s.position[a]=target[a]!;s.velocity[a]=0}}
        else [s.position[a],s.velocity[a]]=faultlineSpring(s.position[a]!,s.velocity[a]!,target[a]!,4+p.n('reconstructionRate',.48)*18,p.dt)
      }
      s.root.position.set(s.base.x+s.position[0]!,s.base.y+s.position[1]!,s.base.z+s.position[2]!);s.root.rotation.z=s.position[3]!
    }
  }
  estimateGpuBytes(){let n=0;for(const g of this.geometries){for(const a of Object.values(g.attributes))n+=a.array.byteLength;n+=g.index?.array.byteLength??0}return n}
  inspect(){return {wallPlates:2,reinforcementAssemblies:6,groundPlates:6,architectureGpuBytes:this.estimateGpuBytes()}}
  private clear(){for(const g of this.geometries)g.dispose();this.geometries.clear();this.root.clear();this.structures.length=0}
  dispose(){if(this.disposed)return;this.disposed=true;this.clear();for(const m of [this.wall,this.side,this.column,this.ground,this.foundation,this.energy])m.dispose();this.stage.remove(this.root)}
}
