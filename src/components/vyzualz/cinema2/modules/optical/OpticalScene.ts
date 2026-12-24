import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendOpticalPose, clamp01, OPTICAL_PROFILES } from './OpticalDomain'
import { OPTICAL_GATES, opticalApproachOpening, opticalLeafOpening, type OpticalGateDefinition, type OpticalPoint } from './OpticalGates'
import type { OpticalPerformance } from './OpticalPerformance'
import { OPTICAL_SEQUENCE, OPTICAL_LEVELS, opticalLevelApproach, opticalLevelRelease, type OpticalLevel, type OpticalLevelFixture } from './OpticalLevels'
import { OpticalLevelRig } from './OpticalLevelRig'
import { opticalLedDrive, opticalLedLight, type OpticalLedDrive, type OpticalLedLight, type OpticalLedPoint } from './OpticalLeds'

const MAX = 72, SEGMENTS = 12, TAU = Math.PI * 2
const EDGE_COUNT = OPTICAL_GATES.reduce((sum,g)=>sum+g.polygons.reduce((n,poly)=>n+poly.length,0),0)
const LEAF_COUNT = OPTICAL_GATES.reduce((sum,g)=>sum+g.polygons.length,0)
const BANK_SEGMENTS = 6, BANK_ROWS = 2, BULKHEAD_SIDES = 8
const BANK_CAPACITY = EDGE_COUNT*BANK_ROWS*BANK_SEGMENTS
const FRAME_CAPACITY = OPTICAL_SEQUENCE.length*BULKHEAD_SIDES*2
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
  private readonly faceHousings: Three.InstancedMesh<Three.BoxGeometry, Three.MeshStandardMaterial>
  private readonly faceLights: Three.InstancedMesh<Three.BoxGeometry, Three.MeshBasicMaterial>
  private readonly frameMetal: Three.InstancedMesh<Three.BoxGeometry, Three.MeshStandardMaterial>
  private readonly frameLights: Three.InstancedMesh<Three.BoxGeometry, Three.MeshBasicMaterial>
  private readonly rails: Three.InstancedMesh<Three.BoxGeometry, Three.MeshBasicMaterial>
  private readonly armor: Three.InstancedMesh<Three.BufferGeometry, Three.MeshStandardMaterial>[] = []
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
  private readonly rigs: OpticalLevelRig[]
  private levelLightCount = 0
  /** Null without music: the fixtures then run their standby chase. */
  private drive: OpticalLedDrive | null = null
  private readonly site: OpticalLedPoint = { x: 0, y: 0, along: .5, row: 0, lane: 0, gate: 0 }
  private readonly light: OpticalLedLight = { level: 0, hot: 0 }
  private count = MAX
  private edgeCount = 0
  private faceCount = 0
  private housingCount = 0
  private frameCount = 0
  private epoch: number | undefined
  private mechanical: {phase:number;motion:number;weights:readonly number[];response:Record<string,number>;cameraZ:number}|null=null
  private rolls: number[] = []
  private leafOpenings: number[][] = []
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
    this.edges = this.inst(box, this.mat(new T.MeshBasicMaterial({ color: 0xffffff })), EDGE_COUNT, 'optical-illuminated-platform-edges')
    const glowMaterial = this.mat(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { strength: { value: .2 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vTint; void main(){vUv=uv;vTint=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv; varying vec3 vTint; uniform float strength; void main(){vec2 q=(vUv-.5)*2.;float halo=exp(-dot(q,q)*3.)*pow(max(0.,1.-dot(q,q)*.5),2.);gl_FragColor=vec4(vTint,halo*strength);\n#include <colorspace_fragment>\n}',
    }))
    this.glow = this.inst(this.geo(new T.PlaneGeometry(1, 1)), glowMaterial, MAX, 'optical-local-light-volumes'); this.glow.renderOrder = 2
    this.panels = new T.Group(); this.panels.name = 'optical-faceted-panels'; root.add(this.panels)
    const metal = this.mat(new T.MeshStandardMaterial({color:0x24343c,metalness:.58,roughness:.38}))
    this.faceHousings=this.inst(box,metal,EDGE_COUNT*BANK_ROWS,'optical-recessed-bank-housings',true,this.panels)
    this.faceLights=this.inst(box,this.mat(new T.MeshBasicMaterial({color:0xffffff})),BANK_CAPACITY,'optical-surface-addressable-banks',false,this.panels)
    this.frameMetal=this.inst(box,this.mat(new T.MeshStandardMaterial({color:0x26343b,metalness:.5,roughness:.46})),FRAME_CAPACITY,'optical-stationary-bulkheads',true,this.panels)
    this.frameLights=this.inst(box,this.mat(new T.MeshBasicMaterial({color:0xffffff})),FRAME_CAPACITY,'optical-bulkhead-lights',false,this.panels)
    this.rails=this.inst(box,this.mat(new T.MeshBasicMaterial({color:0xffffff})),BULKHEAD_SIDES*2,'optical-longitudinal-light-tracks',false,this.panels)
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
      // Full-size back and beveled front: retain closed coverage, without coplanar seams.
      const center=canonical.reduce((acc,p)=>[acc[0]!+p[0]!/canonical.length,acc[1]!+p[1]!/canonical.length],[0,0])
      const size=canonical.length
      for(const [z,scale] of [[-.42,1],[-.12,1],[0,.974]] as const)for(const pt of canonical)vertices.push(center[0]!+(pt[0]!-center[0]!)*scale,center[1]!+(pt[1]!-center[1]!)*scale,z)
      for(let i=1;i<size-1;i++)indices.push(0,i+1,i,2*size,2*size+i,2*size+i+1)
      for(let layer=0;layer<2;layer++)for(let i=0;i<size;i++){const j=(i+1)%size,k=layer*size;indices.push(k+i,k+j,k+size+j,k+i,k+size+j,k+size+i)}
      const geometry=this.geo(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3)).setIndex(indices).toNonIndexed());geometry.computeVertexNormals()
      const material=this.mat(new T.MeshStandardMaterial({color:0x142128,metalness:.42,roughness:.48,emissive:0x10191e,emissiveIntensity:.12}))
      const stage=this.inst(geometry,material,definition.polygons.length,`optical-${definition.style}`,true,this.panels)
      this.stages.push(stage)
      this.armor.push(this.inst(geometry,this.mat(new T.MeshStandardMaterial({color:0x33444c,metalness:.58,roughness:.36,emissive:0x111c22,emissiveIntensity:.10})),definition.polygons.length,`optical-${definition.style}-inset-armor`,true,this.panels))
      this.leaves.push(definition.polygons.map((polygon,index) => {
        const center = new T.Vector3(); polygon.forEach(p => {center.x+=p[0]/polygon.length;center.y+=p[1]/polygon.length})
        lineVertices += polygon.length*4
        return {polygon,center,matrix:new T.Matrix4(),bank,index}
      }))
    })
    this.cage = new T.LineSegments(this.geo(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(lineVertices*3),3))),this.mat(new T.LineBasicMaterial({color:0x4c8e94,transparent:true,opacity:.35})))
    this.cage.name='optical-triangulated-framework';this.cage.frustumCulled=false;root.add(this.cage)
    this.wall = new T.Mesh(this.geo(new T.CylinderGeometry(12.8,12.8,1,8,1,true,Math.PI/8)),this.mat(new T.MeshStandardMaterial({color:0x10191e,metalness:.3,roughness:.55,side:T.BackSide,emissive:0x182b35,emissiveIntensity:.24})))
    this.wall.rotation.x=Math.PI/2;this.wall.position.z=-25;this.wall.name='optical-tunnel-liner';this.wall.receiveShadow=true;root.add(this.wall)
    this.rigs=OPTICAL_LEVELS.map(level=>new OpticalLevelRig(lib,level,this.panels,{geo:g=>this.geo(g),mat:m=>this.mat(m),inst:(g,m,count,name,shadow,parent)=>this.inst(g,m,count,name,shadow,parent)}))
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
  private choreograph(x:number,y:number,along:number,row:number,lane:number,gate:number) {
    const site=this.site;site.x=x;site.y=y;site.along=along;site.row=row;site.lane=lane;site.gate=gate
    return opticalLedLight(site,this.drive!,this.light)
  }
  /** Writes `this.color` for one choreographed fixture: a role colour, pushed toward accent on hits. */
  private lit(p:OpticalPerformance,role:'primary'|'secondary',gain:number) {
    this.tint(this.color,p,role);this.tint(this.accent,p,'accent');this.color.lerp(this.accent,this.light.hot*.85).multiplyScalar(gain*this.light.level*2.6)
    return this.color
  }
  /** All plate layers and fixtures use this one rigid-body transform. */
  private leafTransform(leaf:Leaf,def:OpticalGateDefinition,open:number,z:number,roll:number,spread:number,spacing:number) {
    const c=leaf.center,i=leaf.index,angle=Math.atan2(c.y,c.x)
    let x=0,y=0,rx=0,ry=0,rz=0,dz=0
    if(def.family==='shutter'){
      const side=i%2?1:-1,row=Math.floor(i/2)
      // Paired shutters tilt first, then slide outward; alternating pairs tilt in opposite directions.
      const slide=open*open*(3-2*open)
      x=side*slide*(13.8+(row%2)*.6);rx=side*(row%2?1:-1)*Math.sin(open*Math.PI/2)*.76
      dz=-Math.min(.65,spacing*.045/spread)*open*(row%3)
    }else{
      // Radial translation plus tangential hinge-like folding. Depth is bounded by stage separation.
      const fold=open*Math.min(1.04,spacing*.075/spread)
      x=Math.cos(angle)*open*12.8;y=Math.sin(angle)*open*12.8
      rx=Math.sin(angle)*fold;ry=-Math.cos(angle)*fold
      rz=def.direction*open*(def.sequence==='cascade'?.22:.10)
      dz=-Math.min(1.1,spacing*.08/spread)*open
    }
    this.gate.position.set(0,0,z);this.gate.rotation.set(0,0,roll);this.gate.scale.setScalar(spread);this.gate.updateMatrix()
    this.dummy.position.set(c.x+x,c.y+y,dz);this.dummy.rotation.set(rx,ry,rz);this.dummy.scale.set(1,1,1);this.dummy.updateMatrix()
    leaf.matrix.multiplyMatrices(this.gate.matrix,this.dummy.matrix)
    this.part.position.set(-c.x,-c.y,0);this.part.rotation.set(0,0,0);this.part.scale.set(1,1,1);this.part.updateMatrix();leaf.matrix.multiply(this.part.matrix)
  }
  private beam(mesh:Three.InstancedMesh,index:number,parent:Three.Matrix4,x0:number,y0:number,x1:number,y1:number,z:number,width:number,depth:number){
    const dx=x1-x0,dy=y1-y0
    this.part.position.set((x0+x1)*.5,(y0+y1)*.5,z);this.part.rotation.set(0,0,Math.atan2(dy,dx));this.part.scale.set(Math.hypot(dx,dy),width,depth);this.part.updateMatrix()
    this.matrix.multiplyMatrices(parent,this.part.matrix);mesh.setMatrixAt(index,this.matrix)
  }
  /** One authored level: its own release order and LEDs, on the shared approach, music and pattern authority. */
  private level(p:OpticalPerformance,level:OpticalLevel,rig:OpticalLevelRig,slot:number,z:number,spread:number,gain:number,phase:number,approach:number,aperture:number){
    const a=(key:string)=>p.response[key]??0,mech=this.mechanical!,ma=(key:string)=>mech.response[key]??0
    const n=(key:string,fallback:number)=>p.n(key,fallback)
    const roll=(slot%2?1:-1)*mech.motion*(.12*Math.sin(mech.phase*.24+slot)+.24*ma('build')+.22*ma('drop')+.1*ma('phrase'))
    this.rolls.push(roll)
    this.gate.position.set(0,0,z);this.gate.rotation.set(0,0,roll);this.gate.scale.setScalar(spread);this.gate.updateMatrix()
    const sync=clamp01(ma('drop')*.85+ma('downbeat')*.2)*mech.motion
    // Spiral programs release the level round the clock instead of in its own order.
    const spiral=Math.min(.8,(mech.weights[2]??0)+(mech.weights[4]??0))
    const open=level.leaves.map(leaf=>{
      const accent=mech.motion*clamp01((leaf.lane%2?ma('snare'):ma('kick'))*.75+ma('build')*.28+ma('bar')*.22+ma('impact')*.25)
      const turn=(Math.atan2(leaf.y,leaf.x)/TAU+leaf.angle/TAU+1)%1
      return aperture*opticalLevelRelease(leaf.order*(1-spiral)+turn*spiral,approach,sync,accent)
    })
    this.leafOpenings.push(open)
    this.tint(this.color,p,'structural');this.tint(this.second,p,'secondary')
    rig.tint(this.color,this.second,n('panels',.8),n('reflection',.16))
    this.levelLightCount+=level.fixtures.length
    const chase=n('led-chase',.65),contrast=n('segment-contrast',.65)
    rig.update(this.gate.matrix,open,(fixture:OpticalLevelFixture)=>{
      const role=fixture.row?'secondary':'primary',lane=level.leaves[fixture.leaf]!.lane
      if(this.drive){this.choreograph(fixture.x,fixture.y,fixture.along,fixture.row,lane,slot);return this.lit(p,role,gain)}
      // Standby: the same travelling dark interval as the platform banks.
      const wave=Math.pow(.5+.5*Math.cos(TAU*(fixture.along-phase/4+lane*.09+fixture.row*.24)),2)
      this.tint(this.color,p,role)
      return this.color.multiplyScalar(gain*(1-chase*contrast+chase*contrast*wave)*(1+.5*a('mid'))*1.7)
    })
  }
  /** Fixed angular bulkhead and continuous axial tracks, independent of rotating stages. */
  private structure(p:OpticalPerformance,z:number,bank:number,spread:number,gain:number,phase:number,open:number){
    const a=(key:string)=>p.response[key]??0
    this.gate.position.set(0,0,z-.7*spread);this.gate.rotation.set(0,0,0);this.gate.scale.setScalar(spread);this.gate.updateMatrix()
    for(let j=0;j<BULKHEAD_SIDES;j++){
      const t=(j+.5)*TAU/BULKHEAD_SIDES,u=t+TAU/BULKHEAD_SIDES
      for(let row=0;row<2;row++){
        const r=row?11.15:12.15,x=Math.cos(t)*r,y=Math.sin(t)*r,xx=Math.cos(u)*r,yy=Math.sin(u)*r,i=this.frameCount++
        this.beam(this.frameMetal,i,this.gate.matrix,x,y,xx,yy,-row*.30,row?.48:1.5,.48)
        this.beam(this.frameLights,i,this.gate.matrix,x,y,xx,yy,.28-row*.30,row?.085:.045,.055)
        const chase=.5+.5*Math.cos(phase*.65-j*.75-bank*.9),hit=clamp01(a('phrase')*.6+a('section')*.55+a('drop')*.45)
        this.tint(this.color,p,row?'primary':'secondary');this.tint(this.accent,p,'accent');this.color.lerp(this.accent,hit*.42).multiplyScalar(gain*(.30+open*.3+chase*.42+a('build')*.32+hit*.8));this.frameLights.setColorAt(i,this.color)
      }
    }
  }
  apply(p:OpticalPerformance,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>) {
    if(this.disposed)return
    const n=(key:string,fallback:number,min=0,max=1)=>p.n(key,fallback,min,max),a=(key:string)=>p.response[key]??0
    const motion=p.safety*n('movement',.65),phase=p.phase,gain=n('intensity',.75)*(1-.93*a('silence')),spread=n('spread',1,.65,1.4),spacing=14*n('spatial-depth',1,.5,1.5),cameraZ=camera?.position[2]??9.6,weights=p.weights
    this.drive=p.listening?opticalLedDrive(p.response,weights,phase,n('led-chase',.65),n('segment-contrast',.65),n('accent-amount',.55)):null
    if(this.epoch!==p.epoch){this.travel=0;this.lastPhase=null;this.epoch=p.epoch;this.mechanical=null}
    if(this.lastPhase!==null){if(phase<this.lastPhase)this.travel=0;else this.travel+=(phase-this.lastPhase)*14*motion*(.85+.20*a('build')+.32*a('drop')+.10*a('impact'))}
    this.lastPhase=phase
    // Freeze the last mechanical pose at lockoff/zero movement, not a neutral snap.
    // The aperture and palette remain independently editable while travel is held.
    if(motion>0||!this.mechanical)this.mechanical={phase,motion,weights,response:{...p.response},cameraZ}
    const mech=this.mechanical,ma=(key:string)=>mech.response[key]??0
    const count=Math.min(quality==='low'?36:MAX,Math.round(n('strip-count',60,6,MAX)))
    this.count=count;this.dimensions=[];this.openings=[];this.distances=[];this.positions=[];this.edgeCount=0;this.faceCount=0;this.housingCount=0;this.frameCount=0;this.rolls=[];this.leafOpenings=[];this.levelLightCount=0
    this.body.count=this.glow.count=count;this.caps.count=count*2;this.leds.count=count*SEGMENTS
    this.tint(this.body.material.color,p,'structural');this.body.material.color.multiplyScalar(.5);this.body.material.metalness=.15+n('reflection',.16)*.5
    this.tint(this.caps.material.color,p,'structural');this.caps.material.color.multiplyScalar(.35)
    this.tint(this.cage.material.color,p,'primary');this.cage.material.color.multiplyScalar(.23);this.cage.material.opacity=n('framework',.65)*.6;this.cage.visible=n('framework',.65)>0
    const panelAmount=n('panels',.8)
    this.panels.visible=panelAmount>0;this.wall.visible=this.panels.visible
    // Cover every streamed bank at all Spatial Depth/Spread settings, without exposed end caps.
    const linerLength=spacing*OPTICAL_SEQUENCE.length+48
    this.wall.scale.set(spread,linerLength,spread);this.wall.position.z=cameraZ-linerLength/2+20
    this.tint(this.wall.material.color,p,'structural');this.wall.material.color.multiplyScalar(.48*panelAmount)
    this.tint(this.wall.material.emissive,p,'secondary');this.wall.material.emissiveIntensity=.085*panelAmount
    for(let j=0;j<BULKHEAD_SIDES;j++)for(let side=0;side<2;side++){
      const t=(j+.5)*TAU/BULKHEAD_SIDES,u=t+TAU/BULKHEAD_SIDES,f=side?.17:.83
      const x=(Math.cos(t)*(1-f)+Math.cos(u)*f)*12.68*spread,y=(Math.sin(t)*(1-f)+Math.sin(u)*f)*12.68*spread
      this.part.position.set(x,y,this.wall.position.z);this.part.rotation.set(0,0,0);this.part.scale.set(.065*spread,.065*spread,linerLength);this.part.updateMatrix();this.rails.setMatrixAt(j*2+side,this.part.matrix)
      this.tint(this.color,p,'secondary');this.color.multiplyScalar(gain*(.32+.42*a('build')+.35*a('phrase')+.22*a('drop')+.25*(.5+.5*Math.cos(phase*.5-j))));this.rails.setColorAt(j*2+side,this.color)
    }
    this.glow.material.uniforms.strength!.value=n('beam-glow',.28)*gain*.85;this.glow.visible=n('beam-glow',.28)>0
    const line=this.cage.geometry.attributes.position!;let lineIndex=0,fixture=0
    for(let slot=0;slot<OPTICAL_SEQUENCE.length;slot++){
      const entry=OPTICAL_SEQUENCE[slot]!
      const cycle=spacing*OPTICAL_SEQUENCE.length,rawZ=this.travel-slot*spacing
      const gateZ=rawZ-Math.floor((rawZ-mech.cameraZ-16)/cycle+1)*cycle
      const distance=mech.cameraZ-gateZ,approach=(entry.kind==='level'?opticalLevelApproach:opticalApproachOpening)(distance,spread,spacing),aperture=n('aperture',.85),open=approach*aperture
      this.openings.push(open);this.distances.push(distance);this.positions.push(gateZ)
      if(entry.kind==='level'){this.level(p,entry.definition,this.rigs[entry.index]!,slot,gateZ,spread,gain,phase,approach,aperture);this.structure(p,gateZ,slot,spread,gain,phase,open);continue}
      const bank=entry.index,def=entry.definition,stage=this.stages[bank]!,leaves=this.leaves[bank]!
      const program=blendOpticalPose(mech.weights,mech.phase,bank*6),rest=blendOpticalPose(mech.weights,0,bank*6)
      const rotationWeight=(mech.weights[1]??0)+(mech.weights[2]??0)*.65
      const spin=def.family==='torsion'?def.direction*this.travel/spacing*.55:0
      const roll=def.roll+spin+def.direction*mech.motion*(Math.max(-.25,Math.min(.25,(program.rz-rest.rz)*.12))+(def.family==='torsion'?.56:.28)*Math.sin(mech.phase*.24+bank)*(.65+.35*rotationWeight)+.34*ma('build')+.32*ma('drop')+.16*ma('phrase'))
      this.rolls.push(roll);this.structure(p,gateZ,slot,spread,gain,phase,open)
      this.tint(stage.material.color,p,'structural');stage.material.color.multiplyScalar(.95*panelAmount);stage.material.metalness=.25+.45*n('reflection',.16)
      this.tint(stage.material.emissive,p,'secondary');stage.material.emissiveIntensity=.060*panelAmount
      const armor=this.armor[bank]!;this.tint(armor.material.color,p,'structural');armor.material.color.multiplyScalar(1.65*panelAmount)
      this.tint(armor.material.emissive,p,'secondary');armor.material.emissiveIntensity=.045*panelAmount
      const localOpenings:number[]=[];this.leafOpenings.push(localOpenings)
      for(const leaf of leaves){
        const hit=clamp01(ma('drop')*.85+ma('downbeat')*.20)*mech.motion
        const accent=mech.motion*clamp01((leaf.index%2?ma('snare'):ma('kick'))*.75+ma('build')*.28+ma('bar')*.22+ma('impact')*.25)
        const leafOpen=aperture*opticalLeafOpening(def,leaf.index,approach,hit,accent,mech.weights)
        localOpenings.push(leafOpen);this.leafTransform(leaf,def,leafOpen,gateZ,roll,spread,spacing)
        // Affine mapping of canonical triangles/quads preserves the closed tessellation exactly.
        const poly=leaf.polygon,origin=poly[0]!,u=poly[1]!,v=poly[poly.length-1]!,basis=this.bases[bank]!
        this.matrix.set(u[0]-origin[0],(v[0]-origin[0]-basis.x*(u[0]-origin[0]))/basis.y,0,origin[0],u[1]-origin[1],(v[1]-origin[1]-basis.x*(u[1]-origin[1]))/basis.y,0,origin[1],0,0,1,0,0,0,0,1)
        this.matrix.premultiply(leaf.matrix);stage.setMatrixAt(leaf.index,this.matrix)
        // A smaller second bevelled layer is mounted above the structural plate.
        this.part.rotation.set(0,0,0);this.part.scale.set(.84,.78,.40)
        this.matrix.set(u[0]-origin[0],(v[0]-origin[0]-basis.x*(u[0]-origin[0]))/basis.y,0,origin[0],u[1]-origin[1],(v[1]-origin[1]-basis.x*(u[1]-origin[1]))/basis.y,0,origin[1],0,0,1,0,0,0,0,1)
        this.part.position.set(leaf.center.x*.16,leaf.center.y*.22,.15);this.part.updateMatrix()
        this.matrix.premultiply(this.part.matrix).premultiply(leaf.matrix);armor.setMatrixAt(leaf.index,this.matrix)
        const lane=def.family==='shutter'?Math.floor(leaf.index/2):leaf.index
        const surfacePose=blendOpticalPose(weights,phase,bank*12+lane)
        const chase=n('led-chase',.65),contrast=n('segment-contrast',.65),rhythm=(lane%2?a('snare'):a('kick'))*n('accent-amount',.55)
        const flash=clamp01((a('snare')*.65+a('impact')*.35+a('drop')*.65)*n('accent-amount',.55))
        const segments: [OpticalPoint,OpticalPoint][] = poly.map((pt,i)=>[pt,poly[(i+1)%poly.length]!])
        for(const vertex of poly)segments.push([[leaf.center.x,leaf.center.y],vertex])
        segments.forEach(([from,to],index)=>{
          for(const pt of [from,to]){this.point.set(pt[0],pt[1],.04).applyMatrix4(leaf.matrix);line.setXYZ(lineIndex++,this.point.x,this.point.y,this.point.z)}
          if(index>=poly.length)return
          const dx=to[0]-from[0],dy=to[1]-from[1]
          this.part.position.set((from[0]+to[0])*.5,(from[1]+to[1])*.5,.06);this.part.rotation.set(0,0,Math.atan2(dy,dx));this.part.scale.set(Math.hypot(dx,dy)*.97,.048,.055);this.part.updateMatrix()
          this.matrix.multiplyMatrices(leaf.matrix,this.part.matrix);this.edges.setMatrixAt(this.edgeCount,this.matrix)
          this.tint(this.color,p,'primary');this.color.multiplyScalar(gain*(.65+.45*(.5+.5*Math.sin(phase+index+program.chase))+.5*a('downbeat')+.65*a('drop')))
          if(this.drive){this.choreograph((from[0]+to[0])*.5,(from[1]+to[1])*.5,.5,0,lane,bank);this.lit(p,'primary',gain)}
          this.edges.setColorAt(this.edgeCount++,this.color)
          // Each inset edge has two metal-backed, independently addressable surface rows.
          // Convex interpolation keeps all components on their own articulated plate.
          for(let row=0;row<(quality==='low'?1:BANK_ROWS);row++){
            const inset=row?.37:.20,ax=from[0]*(1-inset)+leaf.center.x*inset,ay=from[1]*(1-inset)+leaf.center.y*inset,bx=to[0]*(1-inset)+leaf.center.x*inset,by=to[1]*(1-inset)+leaf.center.y*inset
            const vx=bx-ax,vy=by-ay
            this.beam(this.faceHousings,this.housingCount++,leaf.matrix,ax+vx*.08,ay+vy*.08,ax+vx*.92,ay+vy*.92,.205,row?.13:.17,.13)
            for(let j=0;j<BANK_SEGMENTS;j++){
              const f0=.08+.84*(j+.10)/BANK_SEGMENTS,f1=.08+.84*(j+.90)/BANK_SEGMENTS
              this.beam(this.faceLights,this.faceCount,leaf.matrix,ax+vx*f0,ay+vy*f0,ax+vx*f1,ay+vy*f1,.29,row?.075:.105,.055)
              const wave=Math.pow(.5+.5*Math.cos(TAU*(j/BANK_SEGMENTS-surfacePose.chase+lane*.09+row*.24)),2)
              const level=(1-chase*contrast+chase*contrast*wave)*(.48+surfacePose.light*.55+a('mid')*.5+a('high')*.35+a('air')*.18+a('build')*.55+rhythm*.95+a('drop')*.7+a('bar')*.24)
              this.tint(this.color,p,row?'secondary':'primary');this.tint(this.accent,p,'accent');this.color.lerp(this.accent,flash*(j%3===0?1:.28)).multiplyScalar(gain*level*1.7)
              if(this.drive){const f=(f0+f1)*.5;this.choreograph(ax+vx*f,ay+vy*f,(j+.5)/BANK_SEGMENTS,row,lane,bank);this.lit(p,row?'secondary':'primary',gain)}
              this.faceLights.setColorAt(this.faceCount++,this.color)
            }
          }
        })
      }
      const bankCount=Math.floor(count/6)+(bank<count%6?1:0)
      for(let f=0;f<bankCount;f++,fixture++){
        const leaf=leaves[Math.floor(f*leaves.length/bankCount)%leaves.length]!,ring=Math.floor(f/leaves.length)
        // Multiple mounting radii keep both near-center and peripheral emitters on each platform.
        const vertex=leaf.polygon[(ring+1)%leaf.polygon.length]!,mix=.22+ring%3*.10
        const x=leaf.center.x*(1-mix)+vertex[0]*mix,y=leaf.center.y*(1-mix)+vertex[1]*mix
        const pose=blendOpticalPose(weights,phase,fixture),profile=OPTICAL_PROFILES[fixture%3]!
        const mechanicalPose=blendOpticalPose(mech.weights,mech.phase,fixture)
        const angle=Math.atan2(y,x),tilt=.14+mech.motion*(.08*Math.sin(mech.phase*.2+f+mechanicalPose.ry)+.04*ma('bass')+.025*ma('sub')+.06*ma('drop'))
        this.direction.set(Math.cos(angle)*tilt,Math.sin(angle)*tilt,Math.sqrt(1-tilt*tilt))
        this.part.position.set(x,y,.32);this.part.quaternion.setFromUnitVectors(this.axis,this.direction);this.part.scale.set(1,1,1);this.part.updateMatrix()
        this.dummy.matrix.multiplyMatrices(leaf.matrix,this.part.matrix)
        const length=(1.7+fixture%4*.3)*n('strip-length',1,.5,1.6),width=(profile.width+.1)*n('strip-width',1,.5,2),thickness=(profile.thickness+.1)*n('strip-thickness',1,.5,2)
        this.dimensions.push({width,thickness,length})
        // All emitters extend forward from their own mounting foot; none cross through the plate.
        this.setPart(this.body,fixture,0,.18,-.03,width*1.35,.4,thickness*1.35)
        for(let cap=0;cap<2;cap++)this.setPart(this.caps,fixture*2+cap,0,cap?length+.2:.2,0,width*1.3,.18,thickness*1.3)
        const hit=clamp01((f%2?a('snare'):a('kick'))*.8+a('downbeat')*.4+a('drop')*.7)*n('accent-amount',.55)
        this.tint(this.color,p,bank%2?'secondary':'primary');this.tint(this.accent,p,'accent')
        for(let segment=0;segment<SEGMENTS;segment++){
          const u=segment/SEGMENTS,wave=.5+.5*Math.cos((u-pose.chase)*TAU),lit=1-n('led-chase',.65)+n('led-chase',.65)*(1-n('segment-contrast',.65)+n('segment-contrast',.65)*Math.pow(wave,3))
          this.second.copy(this.color).lerp(this.accent,hit*.6).multiplyScalar(gain*(1.8+pose.light+a('energy')*.4+a('sub')*.6+a('bass')*.45)*(lit+hit))
          if(this.drive){
            // Each tube is a meter for one band, shaped by the pattern program.
            const d=this.drive,band=[d.low,d.mid,d.top][fixture%3]!,along=(segment+.5)/SEGMENTS
            const light=this.choreograph(x,y,along,fixture%2,f,bank),meter=band>.02?clamp01((band-along)*7+.5):0
            light.level=Math.max(.06,.65*meter+.35*light.level)+(light.level>1?light.level-1:0)
            this.second.copy(this.lit(p,bank%2?'secondary':'primary',gain))
          }
          this.leds.setColorAt(fixture*SEGMENTS+segment,this.second)
          this.setPart(this.leds,fixture*SEGMENTS+segment,0,.2+(u+.5/SEGMENTS)*length,0,width,length/SEGMENTS*.98,thickness)
        }
        this.part.position.set(x,y,.34);this.part.rotation.set(0,0,0);this.part.scale.set(2.2,2.2,1);this.part.updateMatrix();this.matrix.multiplyMatrices(leaf.matrix,this.part.matrix);this.glow.setMatrixAt(fixture,this.matrix)
        this.tint(this.color,p,'atmosphere-tint');this.color.multiplyScalar(this.drive?.6+5*[this.drive.low,this.drive.mid,this.drive.top][fixture%3]!+hit:4+hit);this.glow.setColorAt(fixture,this.color)
      }
    }
    this.edges.count=this.edgeCount;this.faceHousings.count=this.housingCount;this.faceLights.count=this.faceCount;this.frameMetal.count=this.frameLights.count=this.frameCount;line.needsUpdate=true
    for(const mesh of this.instances){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
  }
  inspect(){return {stripCount:this.count,ledSegments:this.count*SEGMENTS,edgeLightCount:this.edgeCount,surfaceLightCount:this.faceCount,structuralLightCount:this.frameCount+BULKHEAD_SIDES*2,stageRolls:this.rolls,leafOpenings:this.leafOpenings,gateFamilies:OPTICAL_SEQUENCE.map(s=>s.kind==='gate'?s.definition.family:s.definition.style),profiles:OPTICAL_PROFILES,dimensions:this.dimensions,gateCount:OPTICAL_SEQUENCE.length,gateStyles:OPTICAL_SEQUENCE.map(s=>s.definition.style),levelLightCount:this.levelLightCount,mechanicalLeaves:LEAF_COUNT+OPTICAL_LEVELS.reduce((sum,l)=>sum+l.leaves.length,0),apertureRadii:this.openings.map(open=>open*10),openingProgress:this.openings,gateDistances:this.distances,gatePositions:this.positions,travel:this.travel,tunnelDepth:this.positions.length?Math.max(...this.positions)-Math.min(...this.positions):70,procedural:true,geometry:'original-led-chamber'}}
  dispose(){if(this.disposed)return;this.disposed=true;for(const mesh of this.instances)mesh.dispose();for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
