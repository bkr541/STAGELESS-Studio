import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendTrunkRattleCue, clamp01, TRUNK_RATTLE_DRIVERS, TRUNK_RATTLE_ROUTES, trunkRattleExcursion } from './TrunkRattleDomain'
import type { TrunkRattlePerformance } from './TrunkRattlePerformance'

const TAU=Math.PI*2
const SEGMENTS=8
type Glow=Three.MeshStandardMaterial
type Driver={root:Three.Group;cone:Three.Group;radius:number;x:number;y:number;rings:Glow[];warnings:Glow;light:Three.PointLight}
type Route={x:number;y:number;segments:Glow[];lane:number}
/** Native 3D content; the shared bridge owns the renderer, camera, output and depth. */
export class TrunkRattleScene {
  private readonly geometries=new Set<Three.BufferGeometry>()
  private readonly materials=new Set<Three.Material>()
  private readonly instances=new Set<Three.InstancedMesh>()
  private readonly drivers:Driver[]=[]
  private readonly routes:Route[]=[]
  private readonly metal:Glow
  private readonly coneMat:Glow
  private readonly trim:Glow
  private readonly back:Glow
  private disposed=false
  private maxExcursion=0
  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D){
    const T=lib.THREE
    const material=(color:number,metalness:number,roughness:number)=>this.mat(new T.MeshStandardMaterial({color,metalness,roughness}))
    this.metal=material(0x53565d,.78,.37);this.trim=material(0x777b83,.88,.28);this.coneMat=material(0x141518,.16,.66);this.back=material(0x101116,.45,.67)
    const rubber=material(0x07080a,.08,.49),boltMat=material(0x24272b,.83,.32),wire=material(0x151619,.62,.42)
    const box=this.geo(new T.BoxGeometry(1,1,1)),bolt=this.geo(new T.CylinderGeometry(1,1,1,6)),torus=this.geo(new T.TorusGeometry(1,.023,8,80)),surround=this.geo(new T.TorusGeometry(.76,.065,12,96))
    const panel=(parent:Three.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:Three.Material,angle=0)=>{const m=new T.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=angle;parent.add(m);return m}
    const ring=(parent:Three.Object3D,r:number,z:number,mat:Three.Material)=>{const m=new T.Mesh(torus,mat);m.scale.set(r,r,r);m.position.z=z;parent.add(m);return m}
    const glow=()=>this.mat(new T.MeshStandardMaterial({color:0x351003,emissive:0xff5205,emissiveIntensity:1.4,roughness:.35,metalness:.15}))
    const lathe=(points:readonly (readonly [number,number])[])=>{const g=this.geo(new T.LatheGeometry([...points].reverse().map(([r,z])=>new T.Vector2(r,z)),96));g.rotateX(Math.PI/2);return g}
    // Concave radial profile, concentric corrugation, and a convex dust cap. Face is +Z.
    const profile:[number,number][]=[[0,-.11],[.24,-.11],[.31,-.12]]
    for(let j=0;j<=46;j++){const r=.32+j*.0091;const z=-.15+(r-.32)*.49+.009*Math.sin(j*Math.PI/2);profile.push([r,z])}
    profile.push([.76,.09],[.78,.10]);const coneGeo=lathe(profile)
    const capGeo=lathe([[0,.035],[.055,.035],[.12,.028],[.20,.005],[.26,-.031],[.29,-.075],[.30,-.11]])
    const housingGeo=lathe([[.77,.09],[.80,.13],[.87,.15],[.92,.13],[.98,.09],[1.03,-.04],[1.03,-.30],[.98,-.38],[.78,-.38]])
    // Dark continuous backplate, recessed machinery and staggered panels beyond the visible frame.
    panel(root,0,0,-1.28,36,24,.65,this.back)
    for(let i=-7;i<=7;i++)for(let j=-5;j<=5;j++){
      const x=i*1.65,y=j*1.62+(i%2)*.35
      if(TRUNK_RATTLE_DRIVERS.some(([a,b,r])=>Math.hypot(x-a,y-b)<r*.90))continue
      panel(root,x,y,-.84,1.57,1.51,.16,this.metal,.08*((i+j)%2))
      panel(root,x,y,-.72,1.30,1.22,.12,this.back)
      for(let k=0;k<3;k++)panel(root,x,y+(k-1)*.23,-.62,1.12,.09,.12,boltMat,.33)
    }
    const arcGeo=this.geo(new T.TorusGeometry(.895,.022,8,18,TAU/SEGMENTS*.73))
    // Drivers share all heavy geometry. Separate materials only for separately addressable LED banks.
    TRUNK_RATTLE_DRIVERS.forEach(([x,y,r],i)=>{
      const holder=new T.Group();holder.position.set(x,y,.07+(i%3)*.035);holder.scale.setScalar(r);root.add(holder)
      const shell=new T.Mesh(housingGeo,this.metal);holder.add(shell)
      ring(holder,1.005,-.015,this.trim);ring(holder,.946,.10,rubber);ring(holder,.805,.105,this.trim)
      const susp=new T.Mesh(surround,rubber);susp.position.z=.055;holder.add(susp)
      const cone=new T.Group();holder.add(cone);cone.add(new T.Mesh(coneGeo,this.coneMat),new T.Mesh(capGeo,this.coneMat))
      const rings:Glow[]=[],warning=glow()
      const bolts=new T.InstancedMesh(bolt,boltMat,SEGMENTS*2),dummy=new T.Object3D()
      for(let j=0;j<SEGMENTS;j++){
        const a=j*TAU/SEGMENTS+.11*(i%3),m=glow();rings.push(m)
        const led=new T.Mesh(arcGeo,m);led.position.z=.151;led.rotation.z=a+.08;holder.add(led)
        const strut=new T.Group();strut.rotation.z=a;holder.add(strut)
        panel(strut,0,.975,.12,.19,.15,.15,this.trim)
        panel(strut,0,.984,.205,.145,.06,.055,boltMat)
        for(let k=0;k<2;k++){dummy.position.set(Math.cos(a+(k?-.11:.11))*.965,Math.sin(a+(k?-.11:.11))*.965,.207);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(.031,.026,.031);dummy.updateMatrix();bolts.setMatrixAt(j*2+k,dummy.matrix)}
        if(j%2===0){panel(strut,0,1.02,-.01,.22,.14,.10,boltMat);for(let k=0;k<3;k++)panel(strut,(k-1)*.052,1.029,.057,.022,.079,.019,warning,-.26)}
      }
      bolts.instanceMatrix.needsUpdate=true;this.instances.add(bolts);holder.add(bolts)
      // Lights belong to the unscaled wall root to keep the range in world units.
      const light=new T.PointLight(0xff5b06,0,Math.min(4,r*2.1),2);light.position.set(x+r*.64,y+r*.46,r*.22+.45);root.add(light)
      this.drivers.push({root:holder,cone,radius:r,x,y,rings,warnings:warning,light})
    })
    // Real 3D hoses trace inter-driver gaps, with independent connector and longitudinal pulse segments.
    TRUNK_RATTLE_ROUTES.forEach(([a,b],lane)=>{
      const [ax,ay,ar]=TRUNK_RATTLE_DRIVERS[a]!,[bx,by,br]=TRUNK_RATTLE_DRIVERS[b]!
      const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),ux=dx/d,uy=dy/d
      const start=new T.Vector3(ax+ux*ar*.95,ay+uy*ar*.95,-.32),end=new T.Vector3(bx-ux*br*.95,by-uy*br*.95,-.32)
      const mid=start.clone().lerp(end,.5);mid.x-=uy*(.30+(lane%3)*.12);mid.y+=ux*(.30+(lane%3)*.12);mid.z=-.30
      const curve=new T.QuadraticBezierCurve3(start,mid,end),thickness=.105+(lane%3)*.027
      root.add(new T.Mesh(this.geo(new T.TubeGeometry(curve,24,thickness,10,false)),wire))
      const segments:Glow[]=[]
      for(let k=0;k<8;k++){
        const t=(k+.5)/8,pt=curve.getPoint(t),tangent=curve.getTangent(t).normalize(),m=glow();segments.push(m)
        const collar=new T.Mesh(torus,k===0||k===7?this.trim:boltMat);collar.scale.setScalar(thickness*1.12);collar.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),tangent);collar.position.copy(pt);root.add(collar)
        const stripe=panel(root,pt.x,pt.y,pt.z+thickness*.99,Math.max(.08,start.distanceTo(end)/10),.045,.035,m,Math.atan2(tangent.y,tangent.x));stripe.renderOrder=1
      }
      this.routes.push({x:mid.x,y:mid.y,segments,lane})
    })
    const batch=(parent:Three.Object3D)=>{
      for(const child of [...parent.children])if((child as Three.Group).isGroup)batch(child)
      const groups=new Map<Three.Material,Three.Mesh[]>()
      for(const child of [...parent.children])if((child as Three.Mesh).isMesh&&(child as Three.Mesh).geometry===box){
        const mesh=child as Three.Mesh,mat=mesh.material as Three.Material,list=groups.get(mat)??[];list.push(mesh);groups.set(mat,list)
      }
      for(const [mat,meshes] of groups)if(meshes.length>2){
        const inst=new T.InstancedMesh(box,mat,meshes.length)
        meshes.forEach((m,i)=>{m.updateMatrix();inst.setMatrixAt(i,m.matrix);parent.remove(m)})
        inst.instanceMatrix.needsUpdate=true;this.instances.add(inst);parent.add(inst)
      }
    };batch(root)
  }
  private geo<T extends Three.BufferGeometry>(g:T):T{this.geometries.add(g);return g}
  private mat<T extends Three.Material>(m:T):T{this.materials.add(m);return m}
  apply(p:TrunkRattlePerformance,quality:string){
    if(this.disposed)return
    const color=(m:Three.Color,k:Parameters<TrunkRattlePerformance['color']>[0])=>{const c=p.color(k);m.setRGB(c[0]??0,c[1]??0,c[2]??0)}
    color(this.metal.color,'structural');color(this.trim.color,'structural');this.trim.color.multiplyScalar(1.6);color(this.coneMat.color,'cone')
    const response=p.response,a=(key:string)=>clamp01(response[key]??0),master=p.n('intensity',.78),safety=p.safety,phase=p.phase,weights=p.weights
    const flash=p.n('flash-accents',.2),silence=1-.8*a('silence'),lightLimit=quality==='low'?2:quality==='medium'?4:6
    const ringPhase=p.ringPhase,routePhase=p.routePhase
    this.maxExcursion=0
    this.drivers.forEach((d,i)=>{
      const cue=blendTrunkRattleCue(weights,phase,d.x,d.y,0,i),small=d.radius<1
      const amount=p.n(small?'tweeter-excursion':'cone-excursion',.7)
      const excursion=trunkRattleExcursion(d.radius,phase+i*.075,cue.driver,response,amount,safety)
      d.cone.position.z=excursion/d.radius;d.cone.scale.z=1+excursion/d.radius*.35
      this.maxExcursion=Math.max(this.maxExcursion,Math.abs(excursion))
      const rattle=p.n('chassis-rattle',.65)*safety*(a('bass')*.55+a('kick')*.35+a('drop')*.1)*cue.driver
      d.root.position.x=d.x+Math.sin(phase*TAU*2+i)*.035*rattle;d.root.position.y=d.y+Math.cos(phase*TAU*2+i*.7)*.025*rattle;d.root.rotation.z=Math.sin(phase*TAU+i)*.014*rattle
      const audio=small?.58*a('high')+.25*a('air')+.17*a('snare'):.42*a('sub')+.31*a('bass')+.27*a('kick')
      let sum=0
      d.rings.forEach((m,j)=>{
        const c=blendTrunkRattleCue(weights,ringPhase,d.x,d.y,j/SEGMENTS,i)
        const front=Math.exp(-((Math.hypot(d.x,d.y)/8-(1-a('drop')))**2)/.035)
        const accent=flash*(.45*a('beat')+.42*a('downbeat')+.65*a('drop'))+1.4*a('drop')*front
        const level=master*silence*p.n('ring-light',.8)*(.10+1.8*c.ring*(.55+audio)+1.25*a('build')*c.ring+accent)
        color(m.emissive,'primary');m.color.copy(m.emissive).multiplyScalar(.065);m.emissiveIntensity=level;sum+=level
      })
      color(d.warnings.emissive,'accent');d.warnings.color.copy(d.warnings.emissive).multiplyScalar(.08)
      d.warnings.emissiveIntensity=master*silence*p.n('chassis-light',.68)*(.08+cue.chassis*(.7+.7*a('mid')+.5*a('vocal'))+.65*a('phrase')+.4*a('bar')+.4*a('section')+.55*flash*a('snare'))
      // Fixed budget; only the largest visible drivers cast local illumination. No shadows or light allocation per frame.
      const rank=[6,4,2,0,3,8,9,10,1,5,7,11].indexOf(i)
      d.light.visible=rank<lightLimit&&p.n('selective-light',.78)>0
      color(d.light.color,'primary');d.light.intensity=d.light.visible?sum/SEGMENTS*p.n('selective-light',.78)*3.1:0
    })
    this.routes.forEach(route=>route.segments.forEach((m,j)=>{
      const c=blendTrunkRattleCue(weights,routePhase,route.x,route.y,j/route.segments.length,route.lane)
      color(m.emissive,'secondary');m.color.copy(m.emissive).multiplyScalar(.07)
      m.emissiveIntensity=master*silence*p.n('cable-light',.82)*(.06+c.route*(.9+.9*a('energy')+.65*a('build')+.4*a('impact'))+.65*flash*a('drop')+1.15*a('drop')*Math.exp(-((j/route.segments.length-(1-a('drop')))**2)/.035))
    }))
  }
  // The bridge measures the actual attached mesh buffers; no duplicated geometry accounting.
  estimateGpuBytes(){return 0}
  inspect(){return {driverCount:this.drivers.length,ringSegments:this.drivers.length*SEGMENTS,routeCount:this.routes.length,maxExcursion:this.maxExcursion,activeLocalLights:this.drivers.filter(d=>d.light.visible).length}}
  dispose(){if(this.disposed)return;this.disposed=true;for(const instance of this.instances)instance.dispose();this.instances.clear();for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.root.clear();this.geometries.clear();this.materials.clear()}
}
