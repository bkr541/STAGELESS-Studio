import type * as Three from 'three'
import type { Cinema2ModuleRenderExecutionContext } from '../Cinema2ModuleContracts'
import { Cinema2GlStateGuard } from '../three/Cinema2GlStateGuard'
import { applyCinema2CameraFrame } from '../three/Cinema2ThreeCameraLightMapping'
import { getCinema2ThreeRenderer } from '../three/Cinema2ThreeRendererHost'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { clamp, ORGANISM_ROOTSYSTEM, organismBranchPoint, organismChildPoint, organismIllumination, organismLightPosition, organismSectorPower, type OrganismState, type Point } from './Cinema2OrganismDomain'

const CAPACITY = 15000
const {radius:ROOM_RADIUS,floor:FLOOR,ceiling:CEILING,coreY:CORE_Y,pylonRadius:PYLON_RADIUS}=ORGANISM_ROOTSYSTEM
export type OrganismReflectorClass = typeof import('three/examples/jsm/objects/Reflector.js')['Reflector']
interface ReactorFixtureBatch {mesh:Three.InstancedMesh; channels:{sector:number;distance:number;gain:number}[]}
interface ExternalFramebufferRenderer { setRenderTargetFramebuffer(target:Three.WebGLRenderTarget, framebuffer:WebGLFramebuffer):void }
/** Procedural scene on the existing Cinema 2.0 Three host; no separate canvas or clock. */
export class Cinema2OrganismRenderer {
  private readonly scene:Three.Scene
  private readonly camera:Three.PerspectiveCamera
  private readonly target:Three.WebGLRenderTarget
  private readonly renderer:Three.WebGLRenderer
  private readonly guard:Cinema2GlStateGuard
  private readonly metal:Three.MeshStandardMaterial
  private readonly walls:Three.MeshStandardMaterial
  private readonly ribs:Three.MeshStandardMaterial
  private readonly floorMaterial:Three.MeshStandardMaterial
  private readonly coreMaterial:Three.MeshStandardMaterial
  private readonly core:Three.Mesh
  private readonly structural:Three.InstancedMesh
  private readonly luminous:Three.InstancedMesh
  private readonly lamps:Three.SpotLight[]=[]
  private readonly roomBatches:Three.InstancedMesh[]=[]
  private readonly fixtures:ReactorFixtureBatch[]=[]
  private readonly reactorLights:Three.PointLight[]=[]
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly ambient:Three.AmbientLight
  private readonly overhead:Three.PointLight
  private readonly matrix:Three.Matrix4
  private readonly a:Three.Vector3
  private readonly b:Three.Vector3
  private readonly d:Three.Vector3
  private readonly mid:Three.Vector3
  private readonly axis:Three.Vector3
  private readonly scale:Three.Vector3
  private readonly rotation:Three.Quaternion
  private readonly tint:Three.Color
  private readonly glowTint:Three.Color
  private disposed=false
  private shadowSize=0
  private reflector:InstanceType<OrganismReflectorClass>|null=null
  private reflectionSize=0
  private counts=[0,0]

  constructor(gl:WebGL2RenderingContext, private readonly library:Cinema2ThreeLibrary, Reflector?:OrganismReflectorClass) {
    const T=library.THREE
    this.guard=new Cinema2GlStateGuard(gl)
    this.guard.capture()
    try { this.renderer=getCinema2ThreeRenderer(library,gl).renderer } finally { this.guard.restore() }
    this.scene=new T.Scene(); this.camera=new T.PerspectiveCamera()
    this.target=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
    ;(this.target as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true
    this.target.texture.colorSpace=T.SRGBColorSpace
    this.matrix=new T.Matrix4(); this.a=new T.Vector3(); this.b=new T.Vector3(); this.d=new T.Vector3(); this.mid=new T.Vector3()
    this.axis=new T.Vector3(0,1,0); this.scale=new T.Vector3(); this.rotation=new T.Quaternion(); this.tint=new T.Color(); this.glowTint=new T.Color()
    this.metal=this.material(new T.MeshStandardMaterial({roughness:.38,metalness:.4}))
    this.walls=this.material(new T.MeshStandardMaterial({roughness:.88,metalness:.08,side:T.DoubleSide}))
    this.ribs=this.material(new T.MeshStandardMaterial({roughness:.62,metalness:.25}))
    this.floorMaterial=this.material(new T.MeshStandardMaterial({roughness:.27,metalness:.24}))
    this.coreMaterial=this.material(new T.MeshStandardMaterial({roughness:.3,metalness:.12}))
    const lit=this.material(new T.MeshBasicMaterial({color:0xffffff}))
    const rod=this.geometry(new T.CylinderGeometry(1,1,1,5,1))
    this.structural=new T.InstancedMesh(rod,this.metal,CAPACITY)
    this.luminous=new T.InstancedMesh(rod,lit,CAPACITY)
    for(const mesh of [this.structural,this.luminous]) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.count=0; mesh.frustumCulled=false; mesh.castShadow=mesh===this.structural
      // Self-shadows on the steel keep the dense core legible; emissive bars don't need to receive.
      mesh.receiveShadow=mesh===this.structural; this.scene.add(mesh)
    }
    this.core=new T.Mesh(this.geometry(new T.IcosahedronGeometry(.56,2)),this.coreMaterial)
    this.scene.add(this.core); this.core.castShadow=true;this.core.position.y=CORE_Y
    this.buildRoom()
    if(Reflector){
      // Transparent reflection layer above the actual shadow-receiving floor. Existing
      // Three host, bounded capture resolution, no second canvas or renderer.
      const reflector=new Reflector(this.geometry(new T.CircleGeometry(ROOM_RADIUS,96)),{
        textureWidth:1,textureHeight:1,clipBias:.003,multisample:0,color:0xffffff,
        shader:{uniforms:{color:{value:new T.Color()},tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},uStrength:{value:.34}},
          vertexShader:`uniform mat4 textureMatrix; varying vec4 vMirror; varying vec3 vLocal;
            void main(){vMirror=textureMatrix*vec4(position,1.);vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`uniform sampler2D tDiffuse;uniform float uStrength;varying vec4 vMirror;varying vec3 vLocal;
            void main(){vec2 uv=vMirror.xy/vMirror.w;vec3 r=texture2D(tDiffuse,uv).rgb*.52;
              r+=(texture2D(tDiffuse,uv+vec2(.002,0.)).rgb+texture2D(tDiffuse,uv-vec2(.002,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,.002)).rgb+texture2D(tDiffuse,uv-vec2(0.,.002)).rgb)*.12;
              float edge=1.-smoothstep(14.,15.4,length(vLocal.xy));gl_FragColor=vec4(r,uStrength*edge);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`}
      })
      reflector.position.y=FLOOR+.009;reflector.rotation.x=-Math.PI/2;reflector.castShadow=false;reflector.receiveShadow=false
      ;(reflector.material as Three.ShaderMaterial).transparent=true;(reflector.material as Three.ShaderMaterial).depthWrite=false;reflector.visible=false
      this.reflector=reflector;this.scene.add(reflector)
    }
    this.ambient=new T.AmbientLight(0xffffff,.06); this.scene.add(this.ambient)
    this.overhead=new T.PointLight(0xffffff,35,28,2); this.overhead.position.set(0,9,0); this.scene.add(this.overhead)
    for(let i=0;i<2;i++) {
      const light=new T.SpotLight(0xffffff,1000,38,Math.PI*.40,.29,2)
      light.target.position.set(0,CORE_Y,0); light.castShadow=true; light.shadow.bias=-.00018; light.shadow.normalBias=.012
      light.shadow.camera.near=.25; light.shadow.camera.far=38
      this.lamps.push(light); this.scene.add(light,light.target)
    }
    // Six fixed spill lights, not one expensive shadow caster per fixture.
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,light=new T.PointLight(0xffffff,0,12,2)
      light.position.set(Math.cos(a)*11.4,FLOOR+2.6,Math.sin(a)*11.4)
      this.reactorLights.push(light);this.scene.add(light)
    }
  }
  private geometry<T extends Three.BufferGeometry>(g:T):T { this.geometries.add(g);return g }
  private material<T extends Three.Material>(m:T):T {this.materials.add(m);return m}
  private mesh(g:Three.BufferGeometry,m:Three.Material,position:Point,scale:Point=[1,1,1]):Three.Mesh {
    const mesh=new this.library.THREE.Mesh(g,m); mesh.position.set(...position); mesh.scale.set(...scale); mesh.receiveShadow=true; this.scene.add(mesh);return mesh
  }
  private buildRoom():void {
    const T=this.library.THREE,TAU=Math.PI*2
    // Twelve flat wall facets, a closed ceiling, and a continuous shadow-receiving floor.
    const shell=this.geometry(new T.CylinderGeometry(ROOM_RADIUS,ROOM_RADIUS,CEILING-FLOOR,12,1,true,Math.PI/12))
    this.mesh(shell,this.walls,[0,(CEILING+FLOOR)/2,0])
    const floor=this.mesh(this.geometry(new T.CircleGeometry(ROOM_RADIUS,96)),this.floorMaterial,[0,FLOOR,0]);floor.rotation.x=-Math.PI/2
    const ceiling=this.mesh(this.geometry(new T.CircleGeometry(ROOM_RADIUS,48)),this.walls,[0,CEILING,0]);ceiling.rotation.x=Math.PI/2
    const box=this.geometry(new T.BoxGeometry(1,1,1)),lit=this.material(new T.MeshBasicMaterial({color:0xffffff}))
    // All static rectangular architecture shares material batches.
    const staticBoxes=new Map<Three.Material,{position:Point;size:Point;angle:number}[]>()
    const structure=(material:Three.Material,position:Point,size:Point,angle:number)=>{
      const entries=staticBoxes.get(material)??[];entries.push({position,size,angle});staticBoxes.set(material,entries)
    }
    const channelEntries:{position:Point;size:Point;angle:number;sector:number;distance:number;gain:number}[]=[]
    const fixture=(position:Point,size:Point,angle:number,sector:number,distance:number,gain:number)=>channelEntries.push({position,size,angle,sector,distance,gain})
    for(let i=0;i<12;i++){
      const a=i*TAU/12,x=Math.cos(a),z=Math.sin(a),at=(r:number,y:number):Point=>[x*r,y,z*r]
      structure(this.ribs,at(PYLON_RADIUS,.3),[1.15,13,1.15],-a)
      // Recesses and emitter blocks face the core, with a separate high vertical blade.
      for(let j=0;j<3;j++){
        const y=-3+j*3.1;structure(this.metal,at(12.39,y),[.16,1.1,.72],-a)
        fixture(at(12.28,y),[.14,.85,.55],-a,i,.89+j*.035,1.65)
      }
      structure(this.ribs,at(12.65,7.55),[.4,2.9,.58],-a)
      fixture(at(12.37,6.9),[.15,2.8,.20],-a,i,1,1.25)
      // Four independent radial segments allow charge to visibly travel along the floor.
      for(let j=0;j<4;j++){
        const r=5.2+j*1.75
        structure(this.ribs,at(r+.8,FLOOR+.018),[1.62,.035,.17],-a)
        fixture(at(r+.8,FLOOR+.045),[1.54,.035,.075],-a,i,(r+.8)/14.1,1.1)
      }
      if(i%2===0){
        structure(this.ribs,at(11.4,FLOOR+1.35),[1.6,2.7,1.6],-a)
        structure(this.metal,at(11.4,FLOOR+2.72),[1.38,.12,1.38],-a)
        fixture(at(11.4,FLOOR+2.80),[1.25,.10,1.25],-a,i,.83,1.8)
      }
    }
    const emitters=new T.InstancedMesh(box,lit,channelEntries.length);emitters.frustumCulled=false
    const dummy=new T.Object3D()
    for(const [material,entries] of staticBoxes){
      const batch=new T.InstancedMesh(box,material,entries.length);batch.receiveShadow=true;batch.castShadow=true;batch.frustumCulled=false
      for(const [i,e] of entries.entries()){
        dummy.position.set(...e.position);dummy.scale.set(...e.size);dummy.rotation.set(0,e.angle,0);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix)
      }
      batch.instanceMatrix.needsUpdate=true;this.scene.add(batch);this.roomBatches.push(batch)
    }
    for(const [i,e] of channelEntries.entries()){
      dummy.position.set(...e.position);dummy.scale.set(...e.size);dummy.rotation.set(0,e.angle,0);dummy.updateMatrix();emitters.setMatrixAt(i,dummy.matrix)
      emitters.setColorAt(i,new T.Color(0xffffff))
    }
    emitters.instanceMatrix.needsUpdate=true;emitters.instanceColor!.setUsage(T.DynamicDrawUsage)
    this.scene.add(emitters);this.roomBatches.push(emitters);this.fixtures.push({mesh:emitters,channels:channelEntries.map(e=>({sector:e.sector,distance:e.distance,gain:e.gain}))})
    // Four segmented concentric circuits, broken at each pylon bay rather than continuous neon rings.
    for(const r of [3.1,6,10.3,14]){
      const g=this.geometry(new T.RingGeometry(r-.045,r+.045,24,1,.06,TAU/12-.12))
      g.rotateX(-Math.PI/2)
      const ring=new T.InstancedMesh(g,lit,12);ring.frustumCulled=false
      for(let i=0;i<12;i++){
        dummy.position.set(0,FLOOR+.035,0);dummy.scale.set(1,1,1);dummy.rotation.set(0,-(i+.5)*TAU/12,0);dummy.updateMatrix();ring.setMatrixAt(i,dummy.matrix);ring.setColorAt(i,new T.Color(0xffffff))
      }
      ring.instanceMatrix.needsUpdate=true;ring.instanceColor!.setUsage(T.DynamicDrawUsage)
      this.scene.add(ring);this.roomBatches.push(ring);this.fixtures.push({mesh:ring,channels:Array.from({length:12},(_,sector)=>({sector,distance:r/14.1,gain:r===6?.9:.5}))})
    }
  }
  private updateReactor(state:OrganismState):void {
    for(const batch of this.fixtures){
      for(const [i,c] of batch.channels.entries()){
        this.tint.copy(this.glowTint).multiplyScalar(organismSectorPower(state,c.sector,c.distance)*c.gain*3.2)
        batch.mesh.setColorAt(i,this.tint)
      }
      if(batch.mesh.instanceColor)batch.mesh.instanceColor.needsUpdate=true
    }
    for(const [i,light] of this.reactorLights.entries()){
      light.color.copy(this.glowTint);light.intensity=42*organismSectorPower(state,i*2,.83)
    }
  }
  private emit(p:Point,q:Point,r:number,lit:boolean,energy=1):void {
    this.a.set(...p);this.b.set(...q);this.d.subVectors(this.b,this.a);const length=this.d.length()
    const slot=lit?1:0,index=this.counts[slot]!
    if(length<.0001||index>=CAPACITY||r<.001)return
    const mesh=lit?this.luminous:this.structural
    this.mid.addVectors(this.a,this.b).multiplyScalar(.5);this.rotation.setFromUnitVectors(this.axis,this.d.normalize());this.scale.set(r,length,r)
    this.matrix.compose(this.mid,this.rotation,this.scale);mesh.setMatrixAt(index,this.matrix)
    if(lit){this.tint.copy(this.glowTint).multiplyScalar(Math.max(.025,energy));mesh.setColorAt(index,this.tint)}
    this.counts[slot]=index+1
  }
  /** Three triangular rails plus diagonals. Every brace is a solid occluder, not a line shader. */
  private truss(points:readonly Point[],width:number,branch:number,state:OrganismState,child:boolean):void {
    const gain=clamp(state.values.intensity,0,1.6)*(1-.87*state.silence)
    let previous:Point[]|null=null
    for(let j=0;j<points.length;j++) {
      const p=points[j]!,t=j/(points.length-1),q=points[Math.min(j+1,points.length-1)]!,r=points[Math.max(j-1,0)]!
      const dx=q[0]-r[0],dy=q[1]-r[1],dz=q[2]-r[2],len=Math.hypot(dx,dy,dz)
      if(len<.0001)continue
      // Basis perpendicular to the branch tangent; continuous except the deliberate nonparallel fallback.
      let ux=-dz,uy=0,uz=dx,ul=Math.hypot(ux,uz)
      if(ul<.0001){ux=0;uy=-dz;uz=dy;ul=Math.hypot(uy,uz)}
      ux/=ul;uy/=ul;uz/=ul
      const vx=(dy*uz-dz*uy)/len,vy=(dz*ux-dx*uz)/len,vz=(dx*uy-dy*ux)/len
      const taper=width*(.13+.87*Math.pow(1-t,.7)), next:Point[]=[]
      for(let k=0;k<3;k++){
        const a=k*Math.PI*2/3+branch*.4+t*.55,c=Math.cos(a)*taper,s=Math.sin(a)*taper
        next.push([p[0]+ux*c+vx*s,p[1]+uy*c+vy*s,p[2]+uz*c+vz*s])
      }
      const thickness=clamp(state.values.strandThickness,.014,.065)*(child?.65:1)*(.45+.55*(1-t))
      const illumination=organismIllumination(state,branch,t)*gain*3.8
      for(let k=0;k<3;k++){
        this.emit(next[k]!,next[(k+1)%3]!,thickness*.75,false)
        // Branch roots share physical junction spokes with the parent at the exact spline anchors.
        if((child&&j===0)||(!child&&(j===0||j===(points.length-1)/3||j===(points.length-1)*2/3)))this.emit(p,next[k]!,thickness,false)
        if(previous){
          this.emit(previous[k]!,next[k]!,thickness,false)
          this.emit(previous[k]!,next[(k+1)%3]!,thickness*.64,false)
          // A dedicated continuous conduit runs along one rail; the steel remains visible when dark.
          if(k===((branch%3)+3)%3){
            const outer=(a:Point,b:Point):Point=>[a[0]+(a[0]-b[0])*.12,a[1]+(a[1]-b[1])*.12,a[2]+(a[2]-b[2])*.12]
            this.emit(outer(previous[k]!,points[j-1]!),outer(next[k]!,p),thickness*(child?.85:1.18),true,illumination)
          }
          if((k+j+branch)%6===0)this.emit(previous[k]!,next[(k+1)%3]!,thickness*.42,true,illumination*.45)
        }
      }
      if(j===points.length-1&&previous){
        // Terminal emitter bridges the final cross-section and marks the growing tip.
        this.emit(next[0]!,next[1]!,thickness*1.5,true,illumination*1.4)
        this.emit(next[1]!,next[2]!,thickness*1.5,true,illumination*1.4)
        this.emit(next[2]!,next[0]!,thickness*1.5,true,illumination*1.4)
      }
      previous=next
    }
  }
  private buildOrganism(state:OrganismState,quality:string):void {
    this.counts=[0,0]
    const T=this.library.THREE,v=state.values,core=1.45*clamp(v.coreScale,.7,1.3),gain=clamp(v.intensity,0,1.6)*(1-.87*state.silence)
    this.glowTint.setRGB(state.palette.strand[0],state.palette.strand[1],state.palette.strand[2],T.SRGBColorSpace)
    this.metal.color.setRGB(state.palette.metal[0],state.palette.metal[1],state.palette.metal[2],T.SRGBColorSpace)
    this.coreMaterial.color.setRGB(state.palette.core[0],state.palette.core[1],state.palette.core[2],T.SRGBColorSpace)
    this.coreMaterial.emissive.copy(this.coreMaterial.color)
    this.coreMaterial.emissiveIntensity=gain*(1.2+.4*v.overallEnergy+.32*v.directorIntensity+.25*state.flash*v.kickAccent+.25*v.dropAccent)
    this.core.scale.setScalar(core*(1+state.motion*(.06*v.subAmount+.06*v.dropAccent)))
    // Nested open triangulated cages retain a clear central silhouette.
    const segments=quality==='low'?10:14,rings=5
    const cage=(radius:number,offset:number)=>{
      const points:Point[][]=[]
      for(let j=0;j<=rings;j++){
        const e=-Math.PI*.43+Math.PI*.86*j/rings,ring:Point[]=[]
        for(let k=0;k<segments;k++){
          const a=k*Math.PI*2/segments+offset+(j%2)*Math.PI/segments+state.phase*.07*state.motion
          ring.push([Math.cos(a)*Math.cos(e)*radius,CORE_Y+Math.sin(e)*radius,Math.sin(a)*Math.cos(e)*radius])
        }
        points.push(ring)
      }
      for(let j=0;j<=rings;j++)for(let k=0;k<segments;k++){
        const p=points[j]![k]!,q=points[j]![(k+1)%segments]!,r=clamp(v.strandThickness,.014,.065)
        this.emit(p,q,r,(k+j)%3===0,gain*1.9)
        if(j<rings){this.emit(p,points[j+1]![k]!,r*.8,(k+j)%4===0,gain*2.1);this.emit(p,points[j+1]![(k+1)%segments]!,r*.65,false)}
      }
    }
    cage(core*1.13,0);cage(core*.76,.38)
    const mainSteps=quality==='low'?18:quality==='medium'?30:42,childSteps=quality==='low'?8:quality==='medium'?12:16
    for(let i=0;i<12;i++){
      const points=Array.from({length:mainSteps+1},(_,j)=>organismBranchPoint(state,i,j/mainSteps))
      this.truss(points,.82,i,state,false)
      if(v.growth>.006)for(const child of [-1,1] as const){
        const childPoints=Array.from({length:childSteps+1},(_,j)=>organismChildPoint(state,i,child,j/childSteps))
        this.truss(childPoints,.32,i+child*3,state,true)
      }
    }
    for(const [i,mesh] of [this.structural,this.luminous].entries()) {mesh.count=this.counts[i]!;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
  }
  draw(exec:Cinema2ModuleRenderExecutionContext,state:OrganismState):void {
    if(this.disposed)return
    if(!exec.target||!exec.depthAvailable||!exec.camera||!exec.lightingEnvironment)throw new Error('ORGANISM requires the shared world camera, light frame and depth target')
    const T=this.library.THREE,quality=exec.lightingEnvironment.quality,v=state.values
    const shadowEnabled=this.renderer.shadowMap.enabled,shadowType=this.renderer.shadowMap.type
    this.guard.capture()
    try{
      this.renderer.resetState()
      this.buildOrganism(state,quality)
      this.updateReactor(state)
      this.walls.color.setRGB(state.palette.wall[0],state.palette.wall[1],state.palette.wall[2],T.SRGBColorSpace)
      this.ribs.color.copy(this.walls.color).multiplyScalar(1.45)
      this.floorMaterial.color.setRGB(state.palette.background[0],state.palette.background[1],state.palette.background[2],T.SRGBColorSpace).multiplyScalar(2.2)
      const shared=exec.lightingEnvironment.lights
      const ambient=shared.find(l=>l.type==='ambient'),overhead=shared.find(l=>l.type==='point')
      this.ambient.intensity=(ambient?.intensity??.035)*Math.PI*(1-.65*state.silence)
      if(ambient)this.ambient.color.setRGB(ambient.color[0],ambient.color[1],ambient.color[2],T.SRGBColorSpace)
      this.overhead.intensity=(overhead?.intensity??.12)*Math.PI*150*(1-.8*state.silence)
      if(overhead){this.overhead.position.set(...overhead.position);this.overhead.color.setRGB(overhead.color[0],overhead.color[1],overhead.color[2],T.SRGBColorSpace)}
      const size=quality==='low'?256:quality==='medium'?512:1024
      const gain=clamp(v.projectionIntensity,0,1.6)*clamp(v.intensity,0,1.6)*(1-.90*state.silence)
      for(const [i,light] of this.lamps.entries()){
        const authored=shared.filter(l=>l.type==='spot')[i]
        light.position.set(...organismLightPosition(state,i))
        if(authored)light.color.setRGB(authored.color[0],authored.color[1],authored.color[2],T.SRGBColorSpace)
        light.intensity=gain*(authored?.intensity??1)*1650*(1+state.flash*(.15*v.downbeatAccent+.13*v.directorImpact))
        light.shadow.radius=clamp(v.shadowSoftness,0,3)
        if(size!==this.shadowSize){light.shadow.map?.dispose();light.shadow.map=null;light.shadow.mapSize.set(size,size)}
      }
      this.shadowSize=size
      this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap
      if(this.reflector){
        const enabled=quality!=='low'&&this.renderer.extensions.has('EXT_color_buffer_float')
        const size=enabled?(quality==='high'?768:512):1
        if(size!==this.reflectionSize){this.reflector.getRenderTarget().setSize(size,size);this.reflectionSize=size}
        this.reflector.visible=enabled
        ;(this.reflector.material as Three.ShaderMaterial).uniforms.uStrength!.value=.34*clamp(v.intensity,0,1)*(1-.8*state.silence)
      }
      applyCinema2CameraFrame(this.camera,exec.camera)
      ;(this.renderer as unknown as ExternalFramebufferRenderer).setRenderTargetFramebuffer(this.target,exec.target)
      this.target.viewport.set(0,0,exec.width,exec.height);this.target.scissor.set(0,0,exec.width,exec.height)
      this.renderer.setRenderTarget(this.target);this.renderer.render(this.scene,this.camera)
    }finally{this.renderer.shadowMap.enabled=shadowEnabled;this.renderer.shadowMap.type=shadowType;this.renderer.setRenderTarget(null);this.renderer.resetState();this.guard.restore()}
  }
  inspect(){return {structuralInstances:this.counts[0],emissiveInstances:this.counts[1],shadowMapSize:this.shadowSize,shadowLights:this.lamps.length,reactorFixtures:this.fixtures.reduce((n,b)=>n+b.channels.length,0),reactorSpillLights:this.reactorLights.length,reflectionSize:this.reflectionSize}}
  estimateGpuBytes():number{return CAPACITY*(64*2+12)+this.fixtures.reduce((n,b)=>n+b.channels.length*76,0)+2*this.shadowSize*this.shadowSize*8+this.reflectionSize*this.reflectionSize*12+1024*1024}
  dispose():void{
    if(this.disposed)return;this.disposed=true
    for(const light of this.lamps)light.shadow.dispose()
    this.reflector?.dispose();this.reflector=null
    this.structural.dispose();this.luminous.dispose();for(const batch of this.roomBatches)batch.dispose()
    for(const m of this.materials)m.dispose();for(const g of this.geometries)g.dispose()
    this.scene.clear();this.target.dispose()
  }
}
