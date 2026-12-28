import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ACCELERATOR_LANES, ACCELERATOR_NOTE_LIMIT, ACCELERATOR_SIDES } from './AcceleratorNotes'
import { createAcceleratorLighting, ACCELERATOR_LIGHT_LIMIT } from './AcceleratorLighting'
import type { AcceleratorPerformance } from './AcceleratorPerformance'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
type Vec = readonly [number, number, number]

const WHITE_HOT = { r: 1, g: 1, b: 1 } as Three.Color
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
  private readonly notes: Record<'core' | 'crystal' | 'ring' | 'cage' | 'halo' | 'mount', Three.InstancedMesh>
  private readonly lighting: ReturnType<typeof createAcceleratorLighting>
  private readonly noteColor: Three.Color
  private readonly dummy: Three.Object3D
  private readonly tempColor: Three.Color
  private disposed = false
  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'accelerator-world'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.tempColor = new T.Color(); this.noteColor = new T.Color()
    this.lighting = createAcceleratorLighting(T)
    const mat = (name: string, color: number, metalness: number, roughness: number, emission = 0) => {
      const m = new T.MeshStandardMaterial({ color, metalness, roughness, emissive: emission ? color : 0, emissiveIntensity: emission }); m.name = name; this.lighting.apply(m); this.materials.add(m); return m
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
    // Six fixed longitudinal pitch bands per side, supported by sockets at each portal and utility braces.
    for(const side of ACCELERATOR_SIDES) for(const [laneX,y] of ACCELERATOR_LANES) {
      const x=laneX*side
      cylinder(dark,[x,y,19],[x,y,-53],.067,12)
      cylinder(trim,[x,y+.09,19],[x,y+.09,-53],.029,10)
      for(let i=0;i<12;i++) {
        const z=12-i*6
        cylinder(this.metal,[x,y,z-.10],[x,y,z+.10],.117,16)
        if(y<6) beam(dark,[-7.25*side,y-.37,z],[x,y,z],.09,.12)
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
    // Fixed-capacity note objects: a burning core, a faceted crystal and containment ring at each end, a turning cage and a soft halo.
    const basic=(vertexColors=false)=>{const m=new T.MeshBasicMaterial({color:0xffffff,vertexColors,fog:false});this.materials.add(m);return m}
    const crystal=new T.IcosahedronGeometry(.5,0).toNonIndexed()
    const facets=new Float32Array(crystal.attributes.position!.count*3)
    for(let i=0;i<facets.length;i++) facets[i]=.45+.55*((Math.floor(i/9)*7)%20)/19
    crystal.setAttribute('color',new T.BufferAttribute(facets,3))
    const rods=[0,1,2].map(i=>{const a=i*Math.PI*2/3;return new T.BoxGeometry(.075,.075,1).translate(Math.cos(a)*.5,Math.sin(a)*.5,0)})
    const cage=merge(rods);rods.forEach(g=>g.dispose())
    if(!cage) throw new Error('ACCELERATOR note cage merge failed')
    const halo=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec3 vColour; varying vec3 vNormalView; varying vec3 vView;
        void main(){ vColour=instanceColor; vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.0);
          vNormalView=normalize(normalMatrix*mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));
          vView=-view.xyz; gl_Position=projectionMatrix*view; }`,
      fragmentShader:`varying vec3 vColour; varying vec3 vNormalView; varying vec3 vView;
        void main(){ float core=pow(abs(dot(normalize(vNormalView),normalize(vView))),3.0); gl_FragColor=vec4(vColour*core,1.0); }`})
    this.materials.add(halo)
    const make=(geometry:Three.BufferGeometry,material:Three.Material,perNote:number)=>{
      this.geometries.add(geometry);const m=new T.InstancedMesh(geometry,material,ACCELERATOR_NOTE_LIMIT*ACCELERATOR_SIDES.length*perNote)
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;this.root.add(m);return m
    }
    this.notes={
      core:make(new T.CylinderGeometry(.3,.3,1,24).rotateX(Math.PI/2),basic(),1),
      crystal:make(crystal,basic(true),2),
      ring:make(new T.TorusGeometry(.62,.07,10,48),basic(),2),
      cage:make(cage,trim,1),
      halo:make(new T.SphereGeometry(1,24,16),halo,1),
      mount:make(new T.BoxGeometry(.07,1,.07),dark,1),
    }
    // Painted meshes need their colour buffer before the first draw: Three only declares `instanceColor` when it exists, and the halo
    // shader reads it, so a frame with no notes would otherwise fail to compile (and the next GL check blames the bloom).
    for(const mesh of [this.notes.core,this.notes.crystal,this.notes.ring,this.notes.halo]) mesh.setColorAt(0,this.tempColor.setRGB(1,1,1))
    const fill=new T.HemisphereLight(0xc1dcff,0x384253,.09);this.root.add(fill)
  }
  get ready(){return !this.disposed}
  apply(look: AcceleratorPerformance, quality: string) {
    if(this.disposed)return
    const T=this.library.THREE
    const set=(m:Three.MeshStandardMaterial,c:readonly number[],emit=false)=>{m.color.setRGB(c[0]!,c[1]!,c[2]!,T.SRGBColorSpace);if(emit)m.emissive.copy(m.color)}
    set(this.metal,look.palette.metal);set(this.panel,look.palette.panel);set(this.cyan,look.palette.cyan,true);set(this.amber,look.palette.amber,true);set(this.ice,look.palette.ice,true);set(this.aperture,look.palette.cyan,true)
    this.cyan.emissiveIntensity=this.amber.emissiveIntensity=.05+look.strips*1.8
    this.ice.emissiveIntensity=.02+look.tubes*1.4
    this.aperture.emissiveIntensity=.25+look.aperture*3.5
    this.portal.forEach((m,i)=>{set(m,i%3===0?look.palette.cyan:look.palette.ice,true);m.emissiveIntensity=.02+look.portal[i]!*2.4})
    this.spill.forEach((light,i)=>{const c=i%3===0?look.palette.cyan:look.palette.ice;light.color.setRGB(c[0],c[1],c[2],T.SRGBColorSpace);light.intensity=quality==='low'?0:12*look.portal[i*2]!**2})

    const count=look.master>0?look.notes.length:0
    const sides=ACCELERATOR_SIDES.length, parts=this.notes, uniforms=this.lighting.uniforms
    parts.core.count=parts.cage.count=parts.halo.count=parts.mount.count=count*sides
    parts.crystal.count=parts.ring.count=count*sides*2
    const lightLimit=quality==='low'?10:ACCELERATOR_LIGHT_LIMIT
    let lights=0
    const place=(mesh:Three.InstancedMesh,slot:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rz=0,rx=0)=>{
      this.dummy.position.set(x,y,z);this.dummy.rotation.set(rx,0,rz);this.dummy.scale.set(sx,sy,sz);this.dummy.updateMatrix();mesh.setMatrixAt(slot,this.dummy.matrix)
    }
    const paint=(mesh:Three.InstancedMesh,slot:number,gain:number,white=0)=>{this.tempColor.copy(this.noteColor).lerp(WHITE_HOT,white).multiplyScalar(gain);mesh.setColorAt(slot,this.tempColor)}
    for(let i=0;i<count;i++) {
      const n=look.notes[i]!, c=n.lane>=4?look.palette.amber:look.palette.cyan
      this.noteColor.setRGB(c[0],c[1],c[2],T.SRGBColorSpace)
      const size=look.size[i]!, length=Math.max(1.5,n.length), back=n.z+length/2, front=n.z-length/2
      const [railX,railY]=ACCELERATOR_LANES[n.lane]!
      const dx=n.x-railX,dy=n.y-railY,dist=Math.hypot(dx,dy)
      for(let s=0;s<sides;s++) {
        const side=ACCELERATOR_SIDES[s]!, slot=i*sides+s, level=look.level[slot]!, x=n.x*side, turn=look.spin*side
        place(parts.core,slot,x,n.y,n.z,size,size,length);paint(parts.core,slot,.2+level*2.4,.55)
        place(parts.cage,slot,x,n.y,n.z,size,size,length,turn)
        place(parts.halo,slot,x,n.y,n.z,1.3*size,1.3*size,length/2+1);paint(parts.halo,slot,level*.55)
        for(let end=0;end<2;end++) {
          const z=end===0?back:front
          place(parts.crystal,slot*2+end,x,n.y,z,size,size,size,turn*2,turn+end);paint(parts.crystal,slot*2+end,.1+level*.85,.12)
          place(parts.ring,slot*2+end,x,n.y,z+(end===0?-.34:.34),size,size,size,-turn);paint(parts.ring,slot*2+end,.08+level*.7)
        }
        // The note rides on a radial mount back to its rail.
        place(parts.mount,slot,(n.x+railX)/2*side,(n.y+railY)/2,n.z,1,Math.max(.001,dist),1,Math.atan2(-dx*side,dy))
      }
      if(lights<lightLimit&&front<20&&back>-56) {
        uniforms.uAccSegment.value[lights]!.set(n.x,n.y,front,back)
        const reach=look.selective*1.6
        uniforms.uAccLeft.value[lights]!.set(this.noteColor.r,this.noteColor.g,this.noteColor.b).multiplyScalar(look.level[i*sides]!*reach)
        uniforms.uAccRight.value[lights]!.set(this.noteColor.r,this.noteColor.g,this.noteColor.b).multiplyScalar(look.level[i*sides+1]!*reach)
        lights++
      }
    }
    uniforms.uAccCount.value=lights
    for(const m of Object.values(this.notes)){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }
  dispose(){if(this.disposed)return;this.disposed=true;Object.values(this.notes).forEach(m=>m.dispose());this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.root.removeFromParent()}
}
