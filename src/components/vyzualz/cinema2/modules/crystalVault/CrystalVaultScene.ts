import type * as T from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { CrystalVaultPerformance } from './CrystalVaultPerformance'

const hash = (i: number) => { let n=Math.imul(i+73,374761393); n=Math.imul(n^(n>>>13),1274126177); return ((n^(n>>>16))>>>0)/4294967296 }
const TAU = Math.PI*2

/** Original native geometry. The supplied Blender artifact is a composition reference only. */
export class CrystalVaultScene {
  readonly group: T.Group
  private readonly core: T.Group
  private readonly mineral: T.MeshPhysicalMaterial
  private readonly crystal: T.MeshPhysicalMaterial
  private readonly shell: T.MeshStandardMaterial
  private readonly concrete: T.MeshStandardMaterial
  private readonly floor: T.MeshStandardMaterial
  private readonly backdrop: T.ShaderMaterial
  private readonly sky: T.MeshBasicMaterial
  private readonly emitters: T.MeshStandardMaterial[] = []
  private readonly gemstones: T.InstancedMesh[] = []
  private readonly geometric: T.BufferGeometry[] = []
  private readonly materials: T.Material[] = []
  private readonly directions: T.Vector3[] = []
  private readonly orientations: T.Quaternion[] = []
  private readonly lamp: T.PointLight
  private readonly key: T.DirectionalLight
  private readonly rim: T.DirectionalLight
  private readonly ambient: T.AmbientLight
  private readonly fog: T.FogExp2
  private previousFog: T.Fog | T.FogExp2 | null = null
  private world: T.Scene | null = null
  private readonly dummy: T.Object3D
  private phase = 0
  private previousPhase: number | null = null
  private epoch = -1
  private disposed = false
  private energy = 0
  private expansion = 0
  private crystalScale = 1

  constructor(private readonly library: Cinema2ThreeLibrary, root: T.Object3D) {
    const THREE=library.THREE
    this.group=new THREE.Group(); this.group.name='CrystalVault'; root.add(this.group)
    this.core=new THREE.Group(); this.core.name='SuspendedMineral'; this.core.position.set(0,1.75,0); this.group.add(this.core)
    this.dummy=new THREE.Object3D()
    const own = <M extends T.Material>(m:M):M => { this.materials.push(m); return m }
    const geometry = <G extends T.BufferGeometry>(g:G):G => { this.geometric.push(g); return g }
    const mesh = (name:string,g:T.BufferGeometry,m:T.Material,parent:T.Object3D=this.group) => {
      const object=new THREE.Mesh(geometry(g),m); object.name=name; parent.add(object); return object
    }
    this.mineral=own(new THREE.MeshPhysicalMaterial({color:0x13201a,metalness:.72,roughness:.3,clearcoat:.75,clearcoatRoughness:.18,flatShading:true,vertexColors:true}))
    this.crystal=own(new THREE.MeshPhysicalMaterial({color:0x8cce37,metalness:.24,roughness:.15,clearcoat:1,clearcoatRoughness:.08,ior:1.65,flatShading:true}))
    this.shell=own(new THREE.MeshStandardMaterial({color:0x11171a,metalness:.78,roughness:.35}))
    this.concrete=own(new THREE.MeshStandardMaterial({color:0x263135,metalness:.25,roughness:.52}))
    this.sky=own(new THREE.MeshBasicMaterial({color:0x030506,side:THREE.BackSide,fog:false,toneMapped:false}))
    mesh('VaultBackground',new THREE.SphereGeometry(45,16,10),this.sky)
    const floor=this.floor=own(new THREE.MeshStandardMaterial({color:0x141c1d,metalness:.7,roughness:.24}))
    const ground=mesh('PolishedGround',new THREE.PlaneGeometry(80,80),floor); ground.rotation.x=-Math.PI/2; ground.position.y=-.025
    // Architectural circle: a deep rectangular section rather than a luminous torus.
    const shape=new THREE.Shape(); shape.absarc(0,0,1.88,0,TAU,false)
    const hole=new THREE.Path(); hole.absarc(0,0,1.7,0,TAU,true); shape.holes.push(hole)
    const arch=mesh('ContainmentArch',new THREE.ExtrudeGeometry(shape,{depth:.42,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:2,steps:1,curveSegments:80}),this.shell)
    arch.position.set(0,1.79,-.45); arch.scale.x=.96
    const back=mesh('RearArch',new THREE.TorusGeometry(1.83,.055,6,96),this.concrete); back.position.set(0,1.79,-.66); back.scale.x=.96
    for (const side of [-1,1]) {
      const support=new THREE.Shape()
      support.moveTo(side*1.4,.02); support.quadraticCurveTo(side*1.72,1.5,side*.98,3.05)
      support.lineTo(side*.74,3.13); support.quadraticCurveTo(side*1.34,1.47,side*1.15,.02); support.closePath()
      const pillar=mesh(`InnerPillar${side}`,new THREE.ExtrudeGeometry(support,{depth:.3,bevelEnabled:true,bevelThickness:.018,bevelSize:.015,bevelSegments:2,steps:1,curveSegments:24}),this.concrete)
      pillar.position.z=-.38
      for(let cable=0;cable<3;cable++) {
        const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(side*(2.8+cable*.13),.01,.2),new THREE.Vector3(side*(2.02+cable*.045),.12,.05),new THREE.Vector3(side*(1.83+cable*.035),.55,-.16)])
        mesh(`Cable${side}:${cable}`,new THREE.TubeGeometry(curve,18,.012,5,false),this.shell)
      }
    }
    for(let i=0;i<5;i++) {
      const step=mesh(`PlatformStep${i}`,new THREE.BoxGeometry(4.3-i*.1,.045,1.35-i*.17),i%2?this.shell:this.concrete)
      step.position.set(0,.0225+i*.045,.55-i*.13)
    }
    for(let i=0;i<16;i++) {
      const angle=(i+.5)/16*TAU
      const material=own(new THREE.MeshStandardMaterial({color:0x615124,emissive:0xe2c35c,emissiveIntensity:1.4,metalness:.4,roughness:.28}))
      this.emitters.push(material)
      const marker=mesh(`VaultEmitter${i}`,new THREE.BoxGeometry(.13,.027,.06),material)
      marker.position.set(Math.cos(angle)*1.74,1.79+Math.sin(angle)*1.81,-.012); marker.rotation.z=angle+Math.PI/2
    }
    // Mineral body has coherent radial fractures, authored independently of the reference mesh.
    const body=new THREE.IcosahedronGeometry(.64,3),positions=body.getAttribute('position'),colors=new Float32Array(positions.count*3)
    for(let i=0;i<positions.count;i++) {
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
      const rough=1+.2*Math.sin(x*24+y*18)*Math.cos(z*27-x*13)+.11*Math.sin(y*49+z*33)
      positions.setXYZ(i,x*rough,y*rough*.96,z*rough)
      const c=.4+.4*(.5+.5*Math.sin(x*51+y*67+z*43)); colors.set([c,c,c],i*3)
    }
    body.setAttribute('color',new THREE.BufferAttribute(colors,3)); body.computeVertexNormals()
    mesh('FracturedMineral',body,this.mineral,this.core)
    const shard=new THREE.CylinderGeometry(.1,.15,.48,6,1,false); shard.translate(0,.24,0)
    const tip=new THREE.ConeGeometry(.1,.17,6,1); tip.translate(0,.565,0)
    const shards=new THREE.InstancedMesh(geometry(shard),this.mineral,48)
    const tips=new THREE.InstancedMesh(geometry(tip),this.crystal,48)
    // Remove vertex-color dependence for shards: a white per-vertex color keeps shared physical shading intact.
    const white=new Float32Array(shard.getAttribute('position').count*3); white.fill(1); shard.setAttribute('color',new THREE.BufferAttribute(white,3))
    shards.name='MineralColumns'; tips.name='EmeraldTips'; this.core.add(shards,tips); this.gemstones.push(shards,tips)
    const up=new THREE.Vector3(0,1,0)
    for(let i=0;i<48;i++) {
      const y=1-2*(i+.5)/48,angle=i*2.3999632297
      const direction=new THREE.Vector3(Math.cos(angle)*Math.sqrt(1-y*y),y,Math.sin(angle)*Math.sqrt(1-y*y))
      this.directions.push(direction); this.orientations.push(new THREE.Quaternion().setFromUnitVectors(up,direction))
    }
    this.key=new THREE.DirectionalLight(0xd7e6de,2.6); this.key.position.set(-3,5,4); this.group.add(this.key)
    this.rim=new THREE.DirectionalLight(0x6ca8b5,3); this.rim.position.set(2,3,-3); this.group.add(this.rim)
    this.lamp=new THREE.PointLight(0xa0db49,4,6,2); this.lamp.position.set(0,1.9,.95); this.group.add(this.lamp)
    this.ambient=new THREE.AmbientLight(0x788b82,.22); this.group.add(this.ambient)
    this.fog=new THREE.FogExp2(0x030506,.035)
    this.backdrop=own(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{tint:{value:new THREE.Color()},level:{value:.15}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 tint;uniform float level;varying vec2 vUv;void main(){vec2 p=(vUv-.5)*2.;float glow=exp(-dot(p*vec2(1.2,.8),p*vec2(1.2,.8))*3.);float shaft=exp(-pow((p.x+.15)/.3,2.))*.15;gl_FragColor=vec4(tint*(glow+shaft)*level,1.);}',
    }))
    mesh('VaultLightScatter',new THREE.PlaneGeometry(4.1,3.8),this.backdrop).position.set(0,1.8,-.95)
  }

  apply(p:CrystalVaultPerformance,quality:Cinema2RenderQualityLevel):void {
    if(this.disposed)return
    const n=(key:string,d:number,min=0,max=1)=>p.n(key,d,min,max),THREE=this.library.THREE,r=p.response,program=p.program
    const movement=n('movement',.45)*p.safety,speed=n('speed',.65,0,2)
    if(this.epoch!==p.epoch || (this.previousPhase!==null && p.phase<this.previousPhase)){this.phase=0;this.epoch=p.epoch}
    if(this.previousPhase!==null && p.running && movement>0)this.phase+=Math.max(0,Math.min(1,p.phase-this.previousPhase))*speed*movement
    this.previousPhase=p.phase
    const t=this.phase,master=n('intensity',1),glow=n('core-glow',.8,0,2),vault=n('vault-glow',.9,0,2),scale=n('crystal-scale',1,.7,1.2)
    const color=(c:T.Color,key:'background'|'primary'|'secondary'|'accent',gain=1)=>{const rgb=p.color(key);c.setRGB(rgb[0],rgb[1],rgb[2],THREE.SRGBColorSpace).multiplyScalar(gain)}
    color(this.sky.color,'background',master); color(this.fog.color,'background',master); this.fog.density=n('haze',.035,0,.1)
    const activity=1+.25*(r.energy??0)+.3*(r.kick??0)+.65*(r.drop??0)
    this.energy=master*activity; this.expansion=movement*(.055*program.release*(.5+.5*Math.sin(t*1.5))+.11*(r.drop??0))
    this.crystalScale=scale*(1+movement*.065*program.breathe*Math.sin(t*2))
    this.core.scale.setScalar(this.crystalScale)
    this.core.position.set(Math.sin(t*.6)*.16*program.sway*movement,1.75+n('levitation',.12,0,.25)*movement*(program.lift*Math.sin(t*.8)+(r.build??0)*.6),0)
    this.core.rotation.set(Math.sin(t*.35)*.045*movement,t*.18*program.turn,Math.sin(t*.4)*.05*movement)
    this.core.visible=master>0
    for(let i=0;i<48;i++) {
      const dir=this.directions[i],length=.4+hash(i)*.65
      this.dummy.position.copy(dir).multiplyScalar(.28+hash(i+100)*.08+this.expansion)
      this.dummy.quaternion.copy(this.orientations[i]); this.dummy.scale.set(.7+hash(i+300)*.5,length,.7+hash(i+500)*.5); this.dummy.updateMatrix()
      for(const batch of this.gemstones)batch.setMatrixAt(i,this.dummy.matrix)
    }
    for(const batch of this.gemstones){batch.count=quality==='low'?32:48;batch.instanceMatrix.needsUpdate=true;batch.frustumCulled=false}
    color(this.mineral.color,'primary',master*.08); color(this.mineral.emissive,'primary',master*glow*.01*activity); this.mineral.envMapIntensity=master*.4
    color(this.crystal.color,'primary',master*.45); color(this.crystal.emissive,'primary',master*glow*(.1+.24*(r.high??0)+.18*(r.kick??0)+.5*(r.drop??0))); this.crystal.envMapIntensity=master*.6
    this.shell.color.setRGB(.025,.034,.035).multiplyScalar(master); this.shell.envMapIntensity=master*.2
    this.concrete.color.setRGB(.10,.13,.14).multiplyScalar(master); this.concrete.envMapIntensity=master*.15
    this.floor.color.setRGB(.035,.047,.048).multiplyScalar(master); this.floor.envMapIntensity=master*.22
    const weights=p.weights
    for(let i=0;i<this.emitters.length;i++) {
      const angle=i/this.emitters.length*TAU
      const chase=.5+.5*Math.cos(angle-t*(1+program.chase*1.5))
      const alternating=.45+.55*(.5+.5*Math.sin(t*2+(i%2)*Math.PI))
      const weight=weights
      const level=weight[0]*.75+weight[1]*(.08+.92*chase**7)+weight[2]*alternating+weight[3]*(.08+.92*Math.max(0,Math.sin(t*1.5+(i<8?0:Math.PI))))+weight[4]*(.1+.9*chase**3)+weight[5]*(.3+.7*(.5+.5*Math.sin(t*2-angle)))
      color(this.emitters[i].color,'secondary',master*.25)
      color(this.emitters[i].emissive,'secondary',master*vault*(.4+level*1.8)*(1+.4*(r.snare??0)+.45*(r.build??0)+.6*(r.drop??0)))
    }
    this.key.intensity=master*n('key-light',1,0,2)*2.6*(1-.2*(r.vocal??0))
    this.rim.intensity=master*2.6; color(this.rim.color,'accent')
    this.lamp.intensity=master*glow*activity*3; color(this.lamp.color,'primary')
    this.ambient.intensity=master*.16
    color(this.backdrop.uniforms.tint.value as T.Color,'accent'); this.backdrop.uniforms.level.value=master*n('key-light',1,0,2)*.23
  }

  prepareRender(_renderer:T.WebGLRenderer,world:T.Scene):void {
    if(this.world!==world){this.world=world;this.previousFog=world.fog}
    world.fog=this.fog.density>0?this.fog:null
  }
  inspect(){return{geometry:'original-native-mineral-and-containment-vault',phase:this.phase,corePosition:this.core.position.toArray(),coreRotation:this.core.rotation.toArray(),coreScale:this.crystalScale,expansion:this.expansion,energy:this.energy,shards:this.gemstones[0].count,emitterLevels:this.emitters.map(m=>m.emissive.toArray()),drawBatches:this.geometric.length,triangles:this.geometric.reduce((s,g)=>s+(g.index?.count??g.getAttribute('position').count)/3,0)}}
  estimateAdditionalGpuBytes(){return this.gemstones.reduce((s,g)=>s+g.instanceMatrix.array.byteLength,0)}
  estimateGpuBytes(){return this.geometric.reduce((sum,g)=>sum+(g.index?.array.byteLength??0)+Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0),0)+this.gemstones.reduce((s,g)=>s+g.instanceMatrix.array.byteLength,0)}
  dispose(){if(this.disposed)return;this.disposed=true;if(this.world)this.world.fog=this.previousFog;this.group.removeFromParent();for(const g of this.geometric)g.dispose();for(const m of this.materials)m.dispose();for(const batch of this.gemstones)batch.dispose()}
}
