import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { FAULTLINE_FLOOR as FLOOR, type resolveFaultlineLayout } from './Cinema2FaultlineTypography'
import { Cinema2FaultlinePerformance, faultlineSpring } from './Cinema2FaultlinePerformance'
import { projectFaultlineSurface } from './Cinema2FaultlineSurface'
import { applyFaultlineStone, applyFaultlineEnergy, type FaultlineEnergyUniforms } from './Cinema2FaultlineMaterials'
import { buildFaultlineFloor, faultlinePathX, FAULTLINE_GROUND_PATH, type FaultlineFloorPlate } from './Cinema2FaultlineFloor'
export { faultlineBoundarySection, FAULTLINE_GROUND_PATH } from './Cinema2FaultlineFloor'
type Point = readonly [number, number]
type Role = 'wall' | 'floor' | 'column' | 'relief'
interface Structure { root: T.Group; role: Role; sign: number; distance: number; base: T.Vector3; position: number[]; velocity: number[]; floor?: FaultlineFloorPlate; worldTop?: Float64Array; bounds?: number[] }
/** One matching boundary per pair, from the wall crown to the foreground. */
export const FAULTLINE_WALL_PATH: readonly Point[] = [[0,0],[.3,.85],[-.14,1.7],[.26,2.55],[-.3,3.5],[.16,4.4],[.04,5.8]]
export class Cinema2FaultlineEnvironment {
  readonly root: T.Group
  private readonly structures: Structure[] = []
  private readonly geometries = new Set<T.BufferGeometry>()
  private readonly wall: T.MeshStandardMaterial
  private readonly side: T.MeshStandardMaterial
  private readonly column: T.MeshStandardMaterial
  private readonly ground: T.MeshStandardMaterial
  private readonly cavity: T.MeshStandardMaterial
  private readonly architecturalLight: T.MeshStandardMaterial
  private readonly energy: T.MeshBasicMaterial
  private readonly uniforms: FaultlineEnergyUniforms
  private readonly shadowGap={value:.1}
  private boundsKey = ''
  private disposed = false
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly stage: T.Group, private readonly sharedEnergy: FaultlineEnergyUniforms, private readonly surface?: T.MeshStandardMaterial) {
    const { THREE } = library
    this.root = new THREE.Group(); this.root.name = 'faultline-tectonic-architecture'; stage.add(this.root)
    this.wall = surface?.clone() ?? new THREE.MeshStandardMaterial({ metalness: .2, roughness: .79 })
    this.side = new THREE.MeshStandardMaterial({ metalness: .15, roughness: .86 })
    this.column = new THREE.MeshStandardMaterial({ metalness: .24, roughness: .78 })
    this.ground = surface?.clone() ?? new THREE.MeshStandardMaterial({ metalness: .18, roughness: .82 })
    this.cavity = new THREE.MeshStandardMaterial({ color:0x070b10, metalness:.08, roughness:.92 })
    this.architecturalLight = new THREE.MeshStandardMaterial({ name:'faultline-architectural-light', color:0x779097, emissive:0xc3e6ef, emissiveIntensity:.4, roughness:.65, metalness:.1 })
    for (const m of [this.side,this.column,this.cavity]) { m.emissiveIntensity=0; applyFaultlineStone(m) }
    for (const [m,plane] of [[this.wall,'wall'],[this.ground,'floor']] as const) {
      if (surface) { projectFaultlineSurface(m,plane,THREE.ShaderChunk) }
      else { m.emissiveIntensity=0; applyFaultlineStone(m) }
    }
    this.uniforms = { ...sharedEnergy, emission: { value: 0 }, routeContrast:{value:.85}, primary: { value: new THREE.Color() } }
    this.energy = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }); applyFaultlineEnergy(this.energy,this.uniforms)
  }
  maskContact(material:T.MeshBasicMaterial){
    material.onBeforeCompile=shader=>{
      shader.uniforms.faultShadowGap=this.shadowGap
      shader.vertexShader=`varying vec3 vFaultContact;\n${shader.vertexShader}`.replace('#include <project_vertex>','#include <project_vertex>\nvFaultContact=(modelMatrix*vec4(transformed,1.0)).xyz;')
      const route=FAULTLINE_GROUND_PATH.slice(0,-1).map((a,i)=>{const b=FAULTLINE_GROUND_PATH[i+1]!;return `${i?'else ':''}if(vFaultContact.z<=${b[1].toFixed(4)}) x=mix(${a[0].toFixed(4)},${b[0].toFixed(4)},(vFaultContact.z-(${a[1].toFixed(4)}))/${(b[1]-a[1]).toFixed(4)});`}).join('\n')
      shader.fragmentShader=`varying vec3 vFaultContact;uniform float faultShadowGap;\n${shader.fragmentShader}`.replace('#include <color_fragment>',`#include <color_fragment>\nfloat x=0.0;${route}\nif(abs(vFaultContact.x-x)<faultShadowGap)discard;`)
    }
    material.customProgramCacheKey=()=> 'faultline-surface-contact-v3'
  }
  private mesh(geometry: T.BufferGeometry, material: T.Material | T.Material[], root: T.Object3D) {
    this.geometries.add(geometry)
    if(!geometry.hasAttribute('faultRest'))geometry.setAttribute('faultRest',geometry.getAttribute('position').clone())
    const mesh = new this.library.THREE.Mesh(geometry,material); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); return mesh
  }
  private group(role: Role, sign: number, x: number, y: number, z: number, distance: number) {
    const root = new this.library.THREE.Group(); root.name = `faultline-${role}-${sign}-${this.structures.length}`; root.position.set(x,y,z); this.root.add(root)
    this.structures.push({root,role,sign,distance,base:root.position.clone(),position:[0,0,0,0,0],velocity:[0,0,0,0,0]}); return root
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
      const a=path[i-1]!,b=path[i]!, dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*.009,ny=dx/l*.009
      for (const [p,s] of [[a,-1],[b,-1],[a,1],[a,1],[b,-1],[b,1]] as const) {
        const x=p[0]+nx*s-sign*.015, y=p[1]+ny*s
        positions.push(x,horizontal?-.065:y,horizontal?y:-.055); uv.push(p[1]*.8,s<0?0:1)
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
    const key=JSON.stringify([half,back,minZ,maxZ]);if(key===this.boundsKey)return
    this.clear();this.boundsKey=key
    const box=new THREE.BoxGeometry(1,1,1)
    for(const sign of [-1,1]) {
      const wall=this.group('wall',sign,faultlinePathX(FAULTLINE_GROUND_PATH,back),FLOOR,back,0)
      this.mesh(this.plate(FAULTLINE_WALL_PATH,sign,half,.55),[this.wall,this.side],wall);this.ribbon(FAULTLINE_WALL_PATH,wall,false,sign)
      for(let i=0;i<3;i++) {
        const x=sign*(half-1.35+i*.62),column=this.group('column',sign,x,FLOOR-.11,back+.25+(i%2)*.32,Math.abs(x))
        for(const [offset,width,depth,material] of [[0,.45,.42,this.column],[sign*.29,.12,.6,this.side],[-sign*.12,.16,.7,this.wall]] as const) {
          const mesh=this.mesh(box,material,column);mesh.scale.set(width,6.2,depth);mesh.position.set(offset,3.1,depth*.5)
        }
      }
      for(let level=0;level<3;level++){
        const relief=this.group('relief',sign,sign*(2.1+level*.55),FLOOR+1.5+level*1.5,back+.035,2+level)
        const face=this.mesh(box,this.wall,relief);face.scale.set(2.65,.95,.07)
        const recess=this.mesh(box,this.side,relief);recess.scale.set(2.8,.035,.13);recess.position.y=-.5
        if(level!==1){
          const slot=this.mesh(box,this.architecturalLight,relief);slot.scale.set(.018,.48,.012);slot.position.set(sign*1.24,0,.075);slot.castShadow=false
        }
      }
    }
    for(const plate of buildFaultlineFloor(THREE,half,back,minZ-.12,maxZ+.12)){
      const floor=this.group('floor',plate.sign,plate.center[0],FLOOR,plate.center[1],plate.distance)
      floor.userData.faultline={band:plate.band,row:plate.row,sign:plate.sign}
      const structure=this.structures[this.structures.length-1]!;structure.floor=plate;structure.worldTop=new Float64Array(plate.top.length);structure.bounds=[0,0,0,0]
      this.mesh(plate.geometry,[this.ground,this.side,this.cavity],floor)
      if(plate.band===0){
        for(let i=0;i<plate.polygon.length;i++){
          const a=plate.polygon[i]!,b=plate.polygon[(i+1)%plate.polygon.length]!
          if(Math.abs(a[0]-faultlinePathX(FAULTLINE_GROUND_PATH,a[1]))>.001||Math.abs(b[0]-faultlinePathX(FAULTLINE_GROUND_PATH,b[1]))>.001)continue
          this.ribbon([[a[0]-plate.center[0],a[1]-plate.center[1]],[b[0]-plate.center[0],b[1]-plate.center[1]]],floor,true,plate.sign)
        }
      }
    }
    // Seal the recessed trench beneath all plates. The shared virtual reflection
    // plane lies below this opaque receiver, so scene depth rejects it in gaps.
    const bed=this.mesh(box,this.cavity,this.root);bed.name='faultline-cavity-bed';bed.scale.set((half+4)*2,.12,20-back);bed.position.set(0,FLOOR-.59,(20+back)/2)
    this.updateSurfaces()
  }
  private inside(polygon: readonly Point[],x:number,z:number){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i]!,b=polygon[j]!;if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
  private updateSurfaces(){
    this.root.updateMatrixWorld(true)
    for(const s of this.structures){if(!s.floor)continue
      const p=s.floor.top,w=s.worldTop!,m=s.root.matrixWorld.elements,b=s.bounds!;b[0]=b[2]=Infinity;b[1]=b[3]=-Infinity
      for(let i=0;i<p.length;i+=3){const x=p[i]!,y=p[i+1]!,z=p[i+2]!;w[i]=m[0]!*x+m[4]!*y+m[8]!*z+m[12]!;w[i+1]=m[1]!*x+m[5]!*y+m[9]!*z+m[13]!;w[i+2]=m[2]!*x+m[6]!*y+m[10]!*z+m[14]!;b[0]=Math.min(b[0]!,w[i]!);b[1]=Math.max(b[1]!,w[i]!);b[2]=Math.min(b[2]!,w[i+2]!);b[3]=Math.max(b[3]!,w[i+2]!)}
    }
  }
  /** Exact triangle-plane support of the current displaced native floor meshes. */
  surfaceHeight(x:number,z:number):number|null{
    let height=-Infinity
    for(const s of this.structures){if(!s.floor)continue;const b=s.bounds!;if(x<b[0]!||x>b[1]!||z<b[2]!||z>b[3]!)continue
      const t=s.worldTop!
      for(let i=0;i<t.length;i+=9){const ax=t[i]!,az=t[i+2]!,bx=t[i+3]!,bz=t[i+5]!,cx=t[i+6]!,cz=t[i+8]!
        const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-10)continue
        const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,c=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,v=1-a-c
        if(a>=-1e-6&&c>=-1e-6&&v>=-1e-6)height=Math.max(height,a*t[i+1]!+c*t[i+4]!+v*t[i+7]!)
      }
    }
    return Number.isFinite(height)?height:null
  }
  supportHeight(x:number,z:number,width:number,depth:number,yaw:number){
    let height=-Infinity
    for(const [dx,dz] of [[0,0],[-width*.4,-depth*.4],[width*.4,-depth*.4],[-width*.4,depth*.4],[width*.4,depth*.4]]){
      const y=this.surfaceHeight(x+dx!*Math.cos(yaw)+dz!*Math.sin(yaw),z-dx!*Math.sin(yaw)+dz!*Math.cos(yaw));if(y!=null)height=Math.max(height,y)
    }
    return Number.isFinite(height)?height:FLOOR
  }
  apply(p: Cinema2FaultlinePerformance, structural: T.Color) {
    for(const [m,gain] of [[this.wall,.58],[this.column,.72],[this.side,.32],[this.ground,.4],[this.cavity,.16]] as const) m.color.copy(structural).multiplyScalar(gain)
    if(this.surface){
      // Default Structural is a neutral multiplier for the imported appearance.
      const authored=[34/255,38/255,46/255].map(c=>((c+.055)/1.055)**2.4)
      for(const m of [this.wall,this.ground])m.color.setRGB(
        this.surface.color.r*structural.r/(authored[0]!*2.8),this.surface.color.g*structural.g/(authored[1]!*2.8),this.surface.color.b*structural.b/(authored[2]!*2.8))
    }
    const emission=p.n('emission',.38)*p.n('masterIntensity',.75)
    const color=p.value('secondary');this.uniforms.primary.value.setRGB(...(Array.isArray(color)?color.slice(0,3):[67/255,106/255,1]) as [number,number,number],this.library.THREE.SRGBColorSpace)
    this.uniforms.primary.value.lerp(this.sharedEnergy.primary.value,.8)
    this.uniforms.emission.value=emission*(1.6+p.pressure*1.2+p.drop*.8)
    this.energy.visible=emission>0
    this.architecturalLight.emissive.copy(this.sharedEnergy.accent.value)
    this.architecturalLight.emissiveIntensity=p.n('masterIntensity',.75)*(.45+p.pressure*.25)*p.n('lightSpill',.42)
    const motion=p.n('motion',.75)*p.safety, spread=p.n('fractureSpread',.60), shock=p.n('shockwave',.55)
    for(const s of this.structures) {
      const distance=Math.abs(s.distance), route=distance+(s.floor?Math.abs(s.floor.center[1])*.3:0), t=p.phase*Math.PI*2, wave=Math.sin(t-route*.95)
      const after=Math.pow(Math.max(0,Math.sin(t*2-route*.8)),8)
      const diagonal=Math.pow(.5+.5*Math.sin(t-route*1.4),3)
      const reconstruction=Math.max(0,1-(p.phase%1)*1.5-distance*.025)
      const closure=p.beat/4%1<.2?0:Math.pow(Math.max(0,Math.sin(p.beat/4*Math.PI*2)),6)
      // The same ten blended routes as the glyphs, evaluated at architectural scale.
      const routes=[ [1,0,.1], [.18*wave,.2*wave,.4*wave], [.1,-.6,.1], [1.3,.05,.25], [reconstruction,0,reconstruction*.1], [.3*after,after*.12,after*.2], [.55,s.sign*.65,s.sign*.15], [.85,.02,.15], [.65*diagonal,s.sign*.3*diagonal,.4*diagonal], [closure,0,.1*closure] ]
      const v=[0,0,0]
      for(let i=0;i<10;i++)for(let a=0;a<3;a++)v[a]!+=routes[i]![a]!*p.weights[i]!
      const gain=spread*p.safety*(.22+p.pressure*.78), event=shock*(p.drop+p.mid*.15)*motion
      const role=s.role==='wall'?1:s.role==='column'?.13:s.role==='relief'?.06:.2
      const residual=p.n('seamWidth',.04)*(1-p.weights[4]!*(1-reconstruction)-p.weights[9]!*(1-closure))
      const target=[s.sign*(v[0]!*gain*.3+residual)*role, v[1]!*gain*.1*role, v[2]!*gain*.12*role, s.sign*v[1]!*gain*.012*role]
      target[0]=Math.max(-.35*role,Math.min(.35*role,target[0]!))
      if(s.role==='wall'||s.role==='column')target[2]!+=wave*event*(s.role==='wall'?.012:.006)
      if(s.floor){
        const f=s.floor,falloff=Math.exp(-f.distance*.85),fore=f.support?.26:1
        const residualOpen=(f.support?.035:.08)*(1-p.weights[4]!*(1-reconstruction)-p.weights[9]!*(1-closure))
        target[0]=s.sign*falloff*(residualOpen+Math.max(0,v[0]!)*gain*.34+event*.06)
        target[1]=falloff*fore*(v[1]!*gain*.15+wave*event*.075)
        target[2]=s.sign*v[1]!*gain*.065*falloff
        target[3]=s.sign*falloff*fore*(v[0]!*.012+event*.025)*p.safety
        target[4]=wave*falloff*fore*(gain*Math.abs(v[0]!)*.016+event*.018)
      }else target[4]=0
      for(let a=0;a<5;a++) {
        if(p.resetFrame||!p.moving){if(!p.paused){s.position[a]=target[a]!;s.velocity[a]=0}}
        else [s.position[a],s.velocity[a]]=faultlineSpring(s.position[a]!,s.velocity[a]!,target[a]!,4+p.n('reconstructionRate',.48)*18,p.dt)
      }
      s.root.position.set(s.base.x+s.position[0]!,s.base.y+s.position[1]!,s.base.z+s.position[2]!);s.root.rotation.z=s.position[3]!;s.root.rotation.x=s.position[4]!
    }
    this.shadowGap.value=Math.max(.04,...this.structures.filter(s=>s.floor?.band===0).map(s=>Math.abs(s.position[0]!)+.035))
    this.updateSurfaces()
  }
  debrisOrigin(index:number):readonly[number,number,number]|null{
    const floors=this.structures.filter(s=>s.floor?.band===0),s=floors[index%floors.length];if(!s?.floor)return null
    const edge=s.floor.polygon.filter(([x,z])=>Math.abs(x-faultlinePathX(FAULTLINE_GROUND_PATH,z))<.001)
    if(edge.length<2)return null
    const z=(edge[0]![1]+edge[1]![1])*.5,x=faultlinePathX(FAULTLINE_GROUND_PATH,z)+s.sign*.035
    const m=s.root.matrixWorld.elements,lx=x-s.floor.center[0],lz=z-s.floor.center[1]
    const wx=m[0]!*lx+m[8]!*lz+m[12]!,wz=m[2]!*lx+m[10]!*lz+m[14]!
    return [wx,(this.surfaceHeight(wx,wz)??FLOOR)+.015,wz]
  }
  estimateGpuBytes(){let n=0;for(const g of this.geometries){for(const a of Object.values(g.attributes))n+=a.array.byteLength;n+=g.index?.array.byteLength??0}return n}
  inspect(){let hash=2166136261;for(const s of this.structures)for(const v of [...s.root.position.toArray(),s.root.rotation.z,s.root.rotation.x])hash=Math.imul(hash^Math.round(v*1e6),16777619);return {environmentSurface:this.surface?'rock-big':'procedural-graphite',floorPoseHash:hash>>>0,wallPlates:2,reinforcementAssemblies:6,groundPlates:this.structures.filter(s=>s.floor).length,stageFoundation:false,floorThickness:[.24,.275],geometryTriangles:[...this.geometries].reduce((n,g)=>n+(g.index?.count??g.getAttribute('position').count)/3,0),architectureGpuBytes:this.estimateGpuBytes()}}
  private clear(){for(const g of this.geometries)g.dispose();this.geometries.clear();this.root.clear();this.structures.length=0}
  dispose(){if(this.disposed)return;this.disposed=true;this.clear();for(const m of [this.wall,this.side,this.column,this.ground,this.cavity,this.energy,this.architecturalLight])m.dispose();this.stage.remove(this.root)}
}
