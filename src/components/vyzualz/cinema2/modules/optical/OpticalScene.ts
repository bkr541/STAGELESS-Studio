import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendOpticalPose, clamp01, OPTICAL_PROFILES } from './OpticalDomain'
import { OPTICAL_GATES, opticalApproachOpening, type OpticalGateStyle, type OpticalPoint } from './OpticalGates'
import type { OpticalPerformance } from './OpticalPerformance'

const MAX = 72, SEGMENTS = 12, TAU = Math.PI * 2
interface Leaf { polygon: OpticalPoint[]; center: Three.Vector3; matrix: Three.Matrix4; bank: number; index: number }
/** Streaming world geometry supplies forward travel; the shared bridge alone owns the camera and renderer. */
export class OpticalScene {
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly instances: Three.InstancedMesh[] = []
  private readonly body: Three.InstancedMesh<Three.BoxGeometry, Three.MeshStandardMaterial>
  private readonly leds: Three.InstancedMesh<Three.CylinderGeometry, Three.MeshBasicMaterial>
  private readonly caps: Three.InstancedMesh<Three.CylinderGeometry, Three.MeshStandardMaterial>
  private readonly glow: Three.InstancedMesh<Three.PlaneGeometry, Three.ShaderMaterial>
  private readonly edges: Three.InstancedMesh<Three.BoxGeometry, Three.MeshBasicMaterial>
  private readonly cage: Three.LineSegments<Three.BufferGeometry, Three.LineBasicMaterial>
  private readonly panels: Three.Group
  private readonly bases: {x:number;y:number}[] = []
  private readonly stages: Three.InstancedMesh<Three.BufferGeometry, Three.MeshStandardMaterial>[] = []
  private readonly leaves: Leaf[][] = []
  private readonly wall: Three.Mesh<Three.CylinderGeometry, Three.MeshStandardMaterial>
  private readonly dummy: Three.Object3D
  private readonly part: Three.Object3D
  private readonly gate: Three.Object3D
  private readonly color: Three.Color
  private readonly accent: Three.Color
  private readonly second: Three.Color
  private readonly matrix: Three.Matrix4
  private readonly axis: Three.Vector3
  private readonly direction: Three.Vector3
  private readonly point: Three.Vector3
  private disposed = false
  private count = MAX
  private edgeCount = 0
  private travel = 0
  private lastPhase: number | null = null
  private dimensions: { width: number; thickness: number; length: number }[] = []
  private openings: number[] = []
  private distances: number[] = []
  private positions: number[] = []

  constructor(private readonly lib: Cinema2ThreeLibrary, private readonly root: Three.Object3D) {
    const T = lib.THREE
    this.dummy = new T.Object3D(); this.part = new T.Object3D(); this.gate = new T.Object3D()
    this.color = new T.Color(); this.accent = new T.Color(); this.second = new T.Color(); this.matrix = new T.Matrix4()
    this.axis = new T.Vector3(0, 1, 0); this.direction = new T.Vector3(); this.point = new T.Vector3()
    const box = this.geo(new T.BoxGeometry(1, 1, 1))
    this.body = this.inst(box, this.mat(new T.MeshStandardMaterial({ color: 0x131c20, metalness: .45, roughness: .38 })), MAX, 'optical-metal-housings', true)
    const cylinder = this.geo(new T.CylinderGeometry(.5, .5, 1, 12))
    this.leds = this.inst(cylinder, this.mat(new T.MeshBasicMaterial({ color: 0xffffff })), MAX * SEGMENTS, 'optical-addressable-led-segments')
    this.caps = this.inst(cylinder, this.mat(new T.MeshStandardMaterial({ color: 0x152026, metalness: .6, roughness: .26 })), MAX * 2, 'optical-end-caps', true)
    this.edges = this.inst(box, this.mat(new T.MeshBasicMaterial({ color: 0xffffff })), 128, 'optical-illuminated-platform-edges')
    const glowMaterial = this.mat(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { strength: { value: .2 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vTint; void main(){vUv=uv;vTint=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv; varying vec3 vTint; uniform float strength; void main(){vec2 q=(vUv-.5)*2.;float halo=exp(-dot(q,q)*3.)*pow(max(0.,1.-dot(q,q)*.5),2.);gl_FragColor=vec4(vTint,halo*strength);\n#include <colorspace_fragment>\n}',
    }))
    this.glow = this.inst(this.geo(new T.PlaneGeometry(1, 1)), glowMaterial, MAX, 'optical-local-light-volumes'); this.glow.renderOrder = 2
    this.panels = new T.Group(); this.panels.name = 'optical-faceted-panels'; root.add(this.panels)
    let lineVertices = 0
    OPTICAL_GATES.forEach((definition, bank) => {
      // Every leaf in a stage is congruent; keep one instanced draw per mechanism.
      const first = definition.polygons[0]!
      // Individual polygons differ in rest placement; a shared square/triangle primitive is remapped below.
      const vertices: number[] = [], indices: number[] = []
      const triangle = first.length === 3
      const u=[first[1]![0]-first[0]![0],first[1]![1]-first[0]![1]],v=[first[first.length-1]![0]-first[0]![0],first[first.length-1]![1]-first[0]![1]]
      const length2=u[0]!*u[0]!+u[1]!*u[1]!,basis=triangle?{x:(u[0]!*v[0]!+u[1]!*v[1]!)/length2,y:(u[0]!*v[1]!-u[1]!*v[0]!)/length2}:{x:0,y:1}
      this.bases.push(basis)
      // A congruent canonical triangle avoids sheared instance normals and invalid sphere bounds.
      const canonical = triangle ? [[0,0],[1,0],[basis.x,basis.y]] : [[0,0],[1,0],[1,1],[0,1]]
      for (const z of [-.22,0]) for (const p of canonical) vertices.push(p[0]!,p[1]!,z)
      const size = canonical.length
      for(let i=1;i<size-1;i++) indices.push(0,i+1,i,size,size+i,size+i+1)
      for(let i=0;i<size;i++){const j=(i+1)%size;indices.push(i,j,size+j,i,size+j,size+i)}
      const geometry = this.geo(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3)).setIndex(indices).toNonIndexed()); geometry.computeVertexNormals()
      const material = this.mat(new T.MeshStandardMaterial({ color: 0x142128, metalness: .22, roughness: .6 }))
      const stage = this.inst(geometry,material,definition.polygons.length,`optical-${definition.style}`,true,this.panels)
      this.stages.push(stage)
      this.leaves.push(definition.polygons.map((polygon,index) => {
        const center = new T.Vector3(); polygon.forEach(p => {center.x+=p[0]/polygon.length;center.y+=p[1]/polygon.length})
        lineVertices += polygon.length*4
        return {polygon,center,matrix:new T.Matrix4(),bank,index}
      }))
    })
    this.cage = new T.LineSegments(this.geo(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(lineVertices*3),3))),this.mat(new T.LineBasicMaterial({color:0x4c8e94,transparent:true,opacity:.35})))
    this.cage.name='optical-triangulated-framework';this.cage.frustumCulled=false;root.add(this.cage)
    this.wall = new T.Mesh(this.geo(new T.CylinderGeometry(16.5,16.5,110,8,1,true)),this.mat(new T.MeshStandardMaterial({color:0x10191e,metalness:.3,roughness:.55,side:T.BackSide})))
    this.wall.rotation.x=Math.PI/2;this.wall.position.z=-25;this.wall.name='optical-tunnel-liner';this.wall.receiveShadow=true;root.add(this.wall)
  }
  private geo<G extends Three.BufferGeometry>(g:G):G {this.geometries.add(g);return g}
  private mat<M extends Three.Material>(m:M):M {this.materials.add(m);return m}
  private inst<G extends Three.BufferGeometry,M extends Three.Material>(g:G,m:M,count:number,name:string,shadow=false,parent=this.root) {
    const mesh = new this.lib.THREE.InstancedMesh(g,m,count);mesh.name=name;mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=shadow;mesh.instanceMatrix.setUsage(this.lib.THREE.DynamicDrawUsage)
    for(let i=0;i<count;i++)mesh.setColorAt(i,this.color.setRGB(1,1,1))
    this.instances.push(mesh);parent.add(mesh);return mesh
  }
  private tint(color:Three.Color,p:OpticalPerformance,role:Parameters<OpticalPerformance['color']>[0]) {const c=p.color(role);color.setRGB(c[0]!,c[1]!,c[2]!,this.lib.THREE.SRGBColorSpace)}
  private setPart(mesh:Three.InstancedMesh,index:number,x:number,y:number,z:number,sx:number,sy:number,sz:number) {
    this.part.position.set(x,y,z);this.part.rotation.set(0,0,0);this.part.scale.set(sx,sy,sz);this.part.updateMatrix()
    this.matrix.multiplyMatrices(this.dummy.matrix,this.part.matrix);mesh.setMatrixAt(index,this.matrix)
  }
  private leafTransform(leaf:Leaf,style:OpticalGateStyle,open:number,z:number,roll:number,spread:number) {
    const c=leaf.center,i=leaf.index,angle=Math.atan2(c.y,c.x)
    let x=0,y=0,rx=0,ry=0,rz=0,dz=0
    switch(style){
      case 'triangular-petals': x=Math.cos(angle)*open*10;y=Math.sin(angle)*open*10;rx=-Math.sin(angle)*open*.9;ry=Math.cos(angle)*open*.9;break
      case 'biparting-slabs': x=(i?1:-1)*open*13;break
      case 'quadrant-slides': x=Math.sign(c.x)*open*10;y=Math.sign(c.y)*open*10;break
      case 'six-leaf-iris': x=Math.cos(angle)*open*13;y=Math.sin(angle)*open*13;rz=open*.45;break
      case 'retracting-louvers': x=(i%2?1:-1)*open*25;rx=(i%2?1:-1)*open*.8;dz=-open*(i%3)*.4;break
      case 'diagonal-guillotine': x=Math.sign(c.x)*open*12;y=Math.sign(c.y)*open*12;rz=(i?1:-1)*open*.16;break
    }
    this.gate.position.set(0,0,z);this.gate.rotation.set(0,0,roll);this.gate.scale.setScalar(spread);this.gate.updateMatrix()
    this.dummy.position.set(c.x+x,c.y+y,dz);this.dummy.rotation.set(rx,ry,rz);this.dummy.scale.set(1,1,1);this.dummy.updateMatrix()
    leaf.matrix.multiplyMatrices(this.gate.matrix,this.dummy.matrix)
    this.part.position.set(-c.x,-c.y,0);this.part.rotation.set(0,0,0);this.part.scale.set(1,1,1);this.part.updateMatrix();leaf.matrix.multiply(this.part.matrix)
  }
  apply(p:OpticalPerformance,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>) {
    if(this.disposed)return
    const n=(key:string,fallback:number,min=0,max=1)=>p.n(key,fallback,min,max),a=(key:string)=>p.response[key]??0
    const motion=p.safety*n('movement',.65),phase=p.phase,gain=n('intensity',.75)*(1-.93*a('silence')),spread=n('spread',1,.65,1.4),spacing=14*n('spatial-depth',1,.5,1.5),cameraZ=camera?.position[2]??9.6
    if(this.lastPhase!==null){if(phase<this.lastPhase)this.travel=0;else this.travel+=(phase-this.lastPhase)*14*motion}
    this.lastPhase=phase
    const count=Math.min(quality==='low'?36:MAX,Math.round(n('strip-count',60,6,MAX)))
    this.count=count;this.dimensions=[];this.openings=[];this.distances=[];this.positions=[];this.edgeCount=0
    this.body.count=this.glow.count=count;this.caps.count=count*2;this.leds.count=count*SEGMENTS
    this.tint(this.body.material.color,p,'structural');this.body.material.color.multiplyScalar(.5);this.body.material.metalness=.15+n('reflection',.16)*.5
    this.tint(this.caps.material.color,p,'structural');this.caps.material.color.multiplyScalar(.35)
    this.tint(this.cage.material.color,p,'primary');this.cage.material.color.multiplyScalar(.23);this.cage.material.opacity=n('framework',.65)*.6;this.cage.visible=n('framework',.65)>0
    this.panels.visible=n('panels',.8)>0;this.wall.visible=this.panels.visible
    this.glow.material.uniforms.strength!.value=n('beam-glow',.35)*gain*1.4;this.glow.visible=n('beam-glow',.35)>0
    const line=this.cage.geometry.attributes.position!;let lineIndex=0,fixture=0
    for(let bank=0;bank<OPTICAL_GATES.length;bank++){
      const def=OPTICAL_GATES[bank]!,stage=this.stages[bank]!,leaves=this.leaves[bank]!
      const cycle=spacing*OPTICAL_GATES.length,rawZ=this.travel-bank*spacing
      const gateZ=rawZ-Math.floor((rawZ-cameraZ-16)/cycle+1)*cycle
      const distance=cameraZ-gateZ,approach=opticalApproachOpening(distance,spread),open=approach*n('aperture',.85)
      this.openings.push(open);this.distances.push(distance);this.positions.push(gateZ)
      const program=blendOpticalPose(p.weights,phase,bank*6),rest=blendOpticalPose(p.weights,0,bank*6)
      const roll=[.12,-.25,.35,-.15,.25,-.35][bank]!+motion*((program.rz-rest.rz)*.08+.035*Math.sin(phase*.15+bank))
      this.tint(stage.material.color,p,'structural');stage.material.color.multiplyScalar(.065*n('panels',.8));stage.material.metalness=.06+.25*n('reflection',.16)
      for(const leaf of leaves){
        this.leafTransform(leaf,def.style,open,gateZ,roll,spread)
        // Affine mapping of canonical triangles/quads preserves the closed tessellation exactly.
        const poly=leaf.polygon,origin=poly[0]!,u=poly[1]!,v=poly[poly.length-1]!,basis=this.bases[bank]!
        this.matrix.set(u[0]-origin[0],(v[0]-origin[0]-basis.x*(u[0]-origin[0]))/basis.y,0,origin[0],u[1]-origin[1],(v[1]-origin[1]-basis.x*(u[1]-origin[1]))/basis.y,0,origin[1],0,0,1,0,0,0,0,1)
        this.matrix.premultiply(leaf.matrix);stage.setMatrixAt(leaf.index,this.matrix)
        const segments: [OpticalPoint,OpticalPoint][] = poly.map((pt,i)=>[pt,poly[(i+1)%poly.length]!])
        for(const vertex of poly)segments.push([[leaf.center.x,leaf.center.y],vertex])
        segments.forEach(([from,to],index)=>{
          for(const pt of [from,to]){this.point.set(pt[0],pt[1],.04).applyMatrix4(leaf.matrix);line.setXYZ(lineIndex++,this.point.x,this.point.y,this.point.z)}
          if(index>=poly.length)return
          const dx=to[0]-from[0],dy=to[1]-from[1]
          this.part.position.set((from[0]+to[0])*.5,(from[1]+to[1])*.5,.045);this.part.rotation.set(0,0,Math.atan2(dy,dx));this.part.scale.set(Math.hypot(dx,dy),.016,.025);this.part.updateMatrix()
          this.matrix.multiplyMatrices(leaf.matrix,this.part.matrix);this.edges.setMatrixAt(this.edgeCount,this.matrix)
          this.tint(this.color,p,'primary');this.color.multiplyScalar(gain*(.28+.12*(.5+.5*Math.sin(phase+index+program.chase))))
          this.edges.setColorAt(this.edgeCount++,this.color)
        })
      }
      const bankCount=Math.floor(count/6)+(bank<count%6?1:0)
      for(let f=0;f<bankCount;f++,fixture++){
        const leaf=leaves[f%leaves.length]!,ring=Math.floor(f/leaves.length)
        // Multiple mounting radii keep both near-center and peripheral emitters on each platform.
        let x=leaf.center.x*(.28+ring*.30),y=leaf.center.y*(.28+ring*.30)
        if(def.style==='biparting-slabs'){x=Math.sign(leaf.center.x)*(2+ring*.8);y=[-3,3,0,-5,5,1][ring%6]!}
        if(def.style==='retracting-louvers'){x=(f%2?1:-1)*(2.5+ring*2);y=leaf.center.y}
        if(def.style==='diagonal-guillotine'){x=Math.sign(leaf.center.x)*(1.5+ring);y=-x+(ring%2?1:-1)}
        const pose=blendOpticalPose(p.weights,phase,fixture),profile=OPTICAL_PROFILES[fixture%3]!
        const angle=Math.atan2(y,x),tilt=.14+motion*(.08*Math.sin(phase*.2+f+pose.ry)+.04*a('bass')+.06*a('drop'))
        this.direction.set(Math.cos(angle)*tilt,Math.sin(angle)*tilt,Math.sqrt(1-tilt*tilt))
        this.part.position.set(x,y,.15);this.part.quaternion.setFromUnitVectors(this.axis,this.direction);this.part.scale.set(1,1,1);this.part.updateMatrix()
        this.dummy.matrix.multiplyMatrices(leaf.matrix,this.part.matrix)
        const length=(1.7+fixture%4*.3)*n('strip-length',1,.5,1.6),width=(profile.width+.1)*n('strip-width',1,.5,2),thickness=(profile.thickness+.1)*n('strip-thickness',1,.5,2)
        this.dimensions.push({width,thickness,length})
        // All emitters extend forward from their own mounting foot; none cross through the plate.
        this.setPart(this.body,fixture,0,.18,-.03,width*1.35,.4,thickness*1.35)
        for(let cap=0;cap<2;cap++)this.setPart(this.caps,fixture*2+cap,0,cap?length+.2:.2,0,width*1.3,.18,thickness*1.3)
        const hit=clamp01((f%2?a('snare'):a('kick'))*.8+a('downbeat')*.4+a('drop')*.7)*n('accent-amount',.4)
        this.tint(this.color,p,bank%2?'secondary':'primary');this.tint(this.accent,p,'accent')
        for(let segment=0;segment<SEGMENTS;segment++){
          const u=segment/SEGMENTS,wave=.5+.5*Math.cos((u-pose.chase)*TAU),lit=1-n('led-chase',.65)+n('led-chase',.65)*(1-n('segment-contrast',.65)+n('segment-contrast',.65)*Math.pow(wave,3))
          this.second.copy(this.color).lerp(this.accent,hit*.6).multiplyScalar(gain*(2+pose.light+a('energy')*.4)*(lit+hit));this.leds.setColorAt(fixture*SEGMENTS+segment,this.second)
          this.setPart(this.leds,fixture*SEGMENTS+segment,0,.2+(u+.5/SEGMENTS)*length,0,width,length/SEGMENTS*.98,thickness)
        }
        this.part.position.set(x,y,.055);this.part.rotation.set(0,0,0);this.part.scale.set(4,4,1);this.part.updateMatrix();this.matrix.multiplyMatrices(leaf.matrix,this.part.matrix);this.glow.setMatrixAt(fixture,this.matrix)
        this.tint(this.color,p,'atmosphere-tint');this.color.multiplyScalar(4+hit);this.glow.setColorAt(fixture,this.color)
      }
    }
    this.edges.count=this.edgeCount;line.needsUpdate=true
    for(const mesh of this.instances){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
  }
  inspect(){return {stripCount:this.count,ledSegments:this.count*SEGMENTS,edgeLightCount:this.edgeCount,profiles:OPTICAL_PROFILES,dimensions:this.dimensions,gateCount:6,gateStyles:OPTICAL_GATES.map(g=>g.style),mechanicalLeaves:OPTICAL_GATES.reduce((n,g)=>n+g.polygons.length,0),apertureRadii:this.openings.map(open=>open*10),openingProgress:this.openings,gateDistances:this.distances,gatePositions:this.positions,travel:this.travel,tunnelDepth:this.positions.length?Math.max(...this.positions)-Math.min(...this.positions):70,procedural:true,geometry:'original-led-chamber'}}
  dispose(){if(this.disposed)return;this.disposed=true;for(const mesh of this.instances)mesh.dispose();for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
