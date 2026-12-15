import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ACCELERATOR_LANES, ACCELERATOR_NOTE_LIMIT } from './AcceleratorNotes'
import type { AcceleratorPerformance } from './AcceleratorPerformance'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
type Vec = readonly [number, number, number]

/** Enclosed world in native Y-up, looking toward negative Z. All permanent detail is batched by material. */
export class AcceleratorScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly portal: Three.MeshStandardMaterial[] = []
  private readonly spill: Three.PointLight[] = []
  private readonly aperture: Three.MeshStandardMaterial
  private readonly metal: Three.MeshStandardMaterial
  private readonly panel: Three.MeshStandardMaterial
  private readonly cyan: Three.MeshStandardMaterial
  private readonly amber: Three.MeshStandardMaterial
  private readonly ice: Three.MeshStandardMaterial
  private readonly notes: Three.InstancedMesh[] = []
  private readonly dummy: Three.Object3D
  private readonly tempColor: Three.Color
  private disposed = false
  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'accelerator-world'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.tempColor = new T.Color()
    const mat = (name: string, color: number, metalness: number, roughness: number, emission = 0) => {
      const m = new T.MeshStandardMaterial({ color, metalness, roughness, emissive: emission ? color : 0, emissiveIntensity: emission }); m.name = name; this.materials.add(m); return m
    }
    this.metal = mat('machined blue graphite ribs', 0x4a596b, .64, .42)
    this.panel = mat('recessed blue black wall', 0x131b27, .38, .57)
    const trim = mat('satin edge and collar', 0x718194, .78, .33)
    const dark = mat('structural graphite', 0x202b37, .49, .56)
    const black = mat('gaskets and seams', 0x080d13, .18, .68)
    const floor = [mat('floor steel A', 0x283744, .42, .55), mat('floor steel B', 0x2b3a48, .42, .54), mat('floor steel C', 0x263440, .42, .58)]
    this.cyan = mat('cyan service strips', 0x14ccff, .1, .36, 2.5)
    this.amber = mat('amber safety strips', 0xff850f, .1, .36, 2.5)
    this.ice = mat('ice utility tubes', 0xbce8ff, .05, .42, 1.9)
    this.aperture = mat('terminal plasma ring', 0x14ccff, .1, .38, 2)
    const buckets = new Map<Three.Material, Three.BufferGeometry[]>()
    const place = (m: Three.Material, g: Three.BufferGeometry, x: number, y: number, z: number, q?: Three.Quaternion) => {
      const placed = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z), q ?? new T.Quaternion(), new T.Vector3(1,1,1)))
      g.dispose(); placed.clearGroups()
      for (const key of Object.keys(placed.attributes)) if (!['position','normal','uv'].includes(key)) placed.deleteAttribute(key)
      const list = buckets.get(m) ?? []; list.push(placed); buckets.set(m,list)
    }
    const bevelBox = (w: number,h: number,d: number,b: number) => {
      b = Math.min(b,w*.18,h*.18,d*.18)
      if (b < .007) return new T.BoxGeometry(w,h,d)
      const s = new T.Shape(), x=w/2-b,y=h/2-b
      s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath()
      return new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:1,curveSegments:1}).translate(0,0,-d/2+b)
    }
    const box = (m: Three.Material,w:number,h:number,d:number,x:number,y:number,z:number,b=.035) => place(m,bevelBox(w,h,d,b),x,y,z)
    const beam = (m:Three.Material,a:Vec,b:Vec,w:number,d:number) => {
      const direction = new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), length=direction.length()
      place(m,bevelBox(w,length+.025,d,.045),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()))
    }
    const cylinder = (m:Three.Material,a:Vec,b:Vec,r:number,segments=12) => {
      const direction = new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), length=direction.length()
      place(m,new T.CylinderGeometry(r,r,length,segments),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()))
    }
    const ring = (m:Three.Material,r:number,tube:number,z:number) => place(m,new T.TorusGeometry(r,tube,12,96),0,4.9,z)
    // Continuous backing behind the camera and behind every visible assembly.
    box(black,17.6,.32,76,0,-.23,-18,0)
    box(dark,18,.38,76,0,11.12,-18)
    box(dark,18,11.4,.45,0,5.5,-55.5)
    box(dark,18,11.4,.45,0,5.5,19.5)
    for(const side of [-1,1]) {
      box(dark,.4,11.3,76,side*8.65,5.5,-18)
      box(this.metal,2.3,.32,74,side*7.1,.21,-18)
      box(black,.18,.26,74,side*5.93,.18,-18)
      box(this.amber,.075,.045,74,side*5.78,.36,-18,.006)
      for (const h of [1.06,1.67]) cylinder(trim,[side*6.62,h,19],[side*6.62,h,-54],.075)
      for (let z=18;z>=-54;z-=3) {
        cylinder(this.metal,[side*6.62,.38,z],[side*6.62,1.67,z],.075)
        box(black,2.15,.027,.035,side*7.1,.39,z,0)
      }
      for(const h of [9.15,9.55,9.95]) cylinder(this.metal,[side*7.85,h,19],[side*7.85,h,-55],.105)
      for(let i=0;i<12;i++) {
        const z=9-i*6
        box(black,.25,5.25,5.15,side*8.33,5.7,z)
        box(this.metal,.15,4.95,4.86,side*8.15,5.7,z)
        box(this.panel,.13,4.53,4.44,side*8.02,5.7,z)
        box(black,.12,3.86,.37,side*7.94,5.7,z+1.58)
        box(this.ice,.12,3.62,.12,side*7.84,5.7,z+1.58)
        box(dark,.22,2.25,5.05,side*8.24,1.87,z)
        for(let k=0;k<5;k++) box(this.metal,.24,.16,4.58,side*8.07,1.06+k*.38,z)
        box(trim,.19,.09,5.08,side*8.03,3.12,z)
        box(dark,.46,10.2,.42,side*8.14,5.2,z+2.88)
      }
    }
    for(let x=-5.35,ix=0;x<5.8;x+=1.33,ix++) for(let z=18,iz=0;z>=-54;z-=1.52,iz++) {
      box(floor[(ix*7+iz*11)%3]!,1.29,.105,1.475,x,.01,z,.018)
    }
    for (const x of [-4.95,4.95]) { box(black,.18,.035,73,x,.083,-18,0);box(this.cyan,.047,.025,73,x,.105,-18,0) }
    // Chamfered octagonal rib assemblies with recessed diffuser, secondary side web and visible joints.
    for(let i=0;i<12;i++) {
      const z=12-i*6
      const fixture=mat(`portal diffuser ${i}`,i%3===0?0x14ccff:0xbce8ff,.08,.42,1.8);this.portal.push(fixture)
      const profile:Vec[]=[[-7.35,.28,z],[-7.35,8.0,z],[-5.05,10.35,z],[5.05,10.35,z],[7.35,8,z],[7.35,.28,z]]
      const inset:Vec[]=[[-6.96,.38,z+.38],[-6.96,7.82,z+.38],[-4.87,9.94,z+.38],[4.87,9.94,z+.38],[6.96,7.82,z+.38],[6.96,.38,z+.38]]
      for(let k=0;k<profile.length-1;k++) {
        beam(dark,profile[k]!,profile[k+1]!,.99,.72)
        beam(this.metal,profile[k]!,profile[k+1]!,.72,.93)
        beam(black,inset[k]!,inset[k+1]!,.17,.13)
        beam(fixture,inset[k]!,inset[k+1]!,.075,.17)
      }
      for(const side of [-1,1]) {
        box(trim,.97,.35,1.02,side*7.35,.43,z)
        box(dark,1.0,.42,1.12,side*7.35,7.95,z)
        for(let j=0;j<3;j++) box(trim,.17,.12,.11,side*7.35,7.73+j*.18,z+.51,.01)
      }
      if(i%2===0) {
        const light=new T.PointLight(i%3===0?0x37cfff:0xb6dfff,8,14,2);light.position.set(i%4===0?-5.3:5.3,6.3,z);this.root.add(light);this.spill.push(light)
      }
    }
    // Six fixed longitudinal pitch bands, supported by sockets at each portal and utility braces.
    for(const [x,y] of ACCELERATOR_LANES) {
      cylinder(dark,[x,y,19],[x,y,-53],.067,12)
      cylinder(trim,[x,y+.09,19],[x,y+.09,-53],.029,10)
      for(let i=0;i<12;i++) {
        const z=12-i*6
        cylinder(this.metal,[x,y,z-.10],[x,y,z+.10],.117,16)
        if(y<6) beam(dark,[-7.25,y-.37,z],[x,y,z],.09,.12)
        else beam(dark,[x,10.5,z],[x,y,z],.085,.12)
      }
    }
    // Terminal is a machine embedded in the end wall, not a floating portal.
    box(this.panel,13.7,9.5,.30,0,4.9,-54.95)
    place(black,new T.CylinderGeometry(3.95,3.95,.45,96),0,4.9,-54.52,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
    ring(dark,3.92,.28,-54.18);ring(this.metal,3.62,.22,-54.04);ring(trim,3.46,.10,-53.9)
    ring(this.aperture,3.27,.095,-53.77);ring(black,3.04,.17,-53.8);ring(this.ice,2.76,.055,-53.55)
    ring(this.metal,2.51,.18,-53.65);ring(this.cyan,2.18,.065,-53.48);ring(this.amber,1.68,.072,-53.48)
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8; const x=Math.cos(a),y=Math.sin(a)
      beam(trim,[x*3.5,4.9+y*3.5,-53.9],[x*3.97,4.9+y*3.97,-53.9],.18,.22)
    }
    for(const [m,list] of buckets) {
      const g=merge(list);list.forEach(x=>x.dispose())
      if(!g) throw new Error(`ACCELERATOR geometry merge failed: ${m.name}`)
      this.geometries.add(g); const mesh=new T.Mesh(g,m);mesh.castShadow=false;mesh.receiveShadow=true;this.root.add(mesh)
    }
    // Fixed-capacity cartridge meshes: luminous core, dark end collars and an outer metallic spine.
    const core=new T.MeshBasicMaterial({color:0xffffff});this.materials.add(core)
    const noteGeom = [new T.CylinderGeometry(.12,.12,1,12).rotateX(Math.PI/2),new T.CylinderGeometry(.165,.165,1,16).rotateX(Math.PI/2),new T.CylinderGeometry(.165,.165,1,16).rotateX(Math.PI/2),new T.BoxGeometry(.045,.045,1),new T.BoxGeometry(.045,1,.045)]
    noteGeom.forEach((g,i)=>{this.geometries.add(g);const m=new T.InstancedMesh(g,i===0?core:i===3?dark:trim,ACCELERATOR_NOTE_LIMIT);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;this.root.add(m);this.notes.push(m)})
    const fill=new T.HemisphereLight(0xc1dcff,0x384253,1.25);this.root.add(fill)
  }
  get ready(){return !this.disposed}
  apply(look: AcceleratorPerformance, quality: string) {
    if(this.disposed)return
    const T=this.library.THREE
    const set=(m:Three.MeshStandardMaterial,c:readonly number[],emit=false)=>{m.color.setRGB(c[0]!,c[1]!,c[2]!,T.SRGBColorSpace);if(emit)m.emissive.copy(m.color)}
    set(this.metal,look.palette.metal);set(this.panel,look.palette.panel);set(this.cyan,look.palette.cyan,true);set(this.amber,look.palette.amber,true);set(this.ice,look.palette.ice,true);set(this.aperture,look.palette.cyan,true)
    this.aperture.emissiveIntensity=2+look.aperture*4
    this.portal.forEach((m,i)=>{set(m,i%3===0?look.palette.cyan:look.palette.ice,true);m.emissiveIntensity=1.8+look.portal[i]!*3.5})
    this.spill.forEach((light,i)=>{const c=i%3===0?look.palette.cyan:look.palette.ice;light.color.setRGB(c[0],c[1],c[2],T.SRGBColorSpace);light.intensity=quality==='low'?0:8+32*look.portal[i*2]!})
    const count=look.master>0?look.notes.length:0
    for(const m of this.notes)m.count=count
    for(let i=0;i<count;i++) {
      const n=look.notes[i]!, c=n.lane>=4?look.palette.amber:look.palette.cyan
      this.tempColor.setRGB(c[0],c[1],c[2],T.SRGBColorSpace).multiplyScalar(n.gain*look.master*3)
      this.notes[0]!.setColorAt(i,this.tempColor)
      for(let part=0;part<4;part++) {
        const collar=Math.min(.10,n.length*.26), coreLength=Math.max(.04,n.length-2*collar)
        this.dummy.quaternion.identity();this.dummy.position.set(n.x,n.y+(part===3?.13:0),n.z+(part===1?-(n.length-collar)/2:part===2?(n.length-collar)/2:0))
        this.dummy.scale.setScalar(1);this.dummy.scale.z=part===0||part===3?coreLength:collar
        this.dummy.updateMatrix();this.notes[part]!.setMatrixAt(i,this.dummy.matrix)
      }
      // The sub-lane cartridge rides on a physical radial mount back to the main conduit.
      const [railX,railY]=ACCELERATOR_LANES[n.lane]!
      const dx=n.x-railX,dy=n.y-railY,dist=Math.hypot(dx,dy)
      this.dummy.position.set((n.x+railX)/2,(n.y+railY)/2,n.z)
      this.dummy.rotation.set(0,0,Math.atan2(-dx,dy));this.dummy.scale.set(1,Math.max(.001,dist),1)
      this.dummy.updateMatrix();this.notes[4]!.setMatrixAt(i,this.dummy.matrix)
    }
    for(const m of this.notes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.notes.forEach(m=>m.dispose());this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.root.removeFromParent()}
}
