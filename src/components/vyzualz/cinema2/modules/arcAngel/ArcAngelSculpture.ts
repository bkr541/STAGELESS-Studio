import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendArcAngelPose, clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import type { ArcAngelPerformance } from './ArcAngelPerformance'

type Arm = { shoulder: Three.Group; elbow: Three.Group; wrist: Three.Group; side: number; rank: number }
type Wing = { joints: Three.Group[]; feathers: Three.InstancedMesh[]; coverts: Three.InstancedMesh[]; shafts: Three.InstancedMesh[]; side: number }
type Profile = readonly (readonly [number, number, number])[]
const TAU = Math.PI * 2, FEATHERS = 12
const bell = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2))

/** Original sculpted surfaces. Shared joints retain musical articulation; every mesh is code-authored. */
export class ArcAngelSculpture {
  readonly root: Three.Group
  readonly wrists: Three.Object3D[] = []
  private readonly geometry = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly arms: Arm[] = []
  private readonly wings: Wing[] = []
  private readonly legs: { hip: Three.Group; knee: Three.Group; side: number }[] = []
  private readonly halo: Three.Group
  private readonly head: Three.Group
  private readonly torso: Three.Group
  private readonly armor: Three.MeshStandardMaterial
  private readonly frame: Three.MeshStandardMaterial
  private readonly gold: Three.MeshStandardMaterial
  private readonly plumage: Three.MeshStandardMaterial
  private readonly cloth: Three.MeshStandardMaterial
  private readonly energy: Three.MeshStandardMaterial
  private readonly secondary: Three.MeshStandardMaterial
  private readonly surface: Three.DataTexture
  private readonly dummy: Three.Object3D
  private disposed = false

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = lib.THREE
    this.root = new T.Group(); this.root.name = 'arc-angel-original-automaton'; parent.add(this.root)
    this.dummy = new T.Object3D()
    const data = new Uint8Array(128 * 128 * 4)
    for (let i = 0; i < 128 * 128; i++) {
      const noise = Math.sin(i * 127.13 + 12.4) * 43758.5453, value = 100 + Math.floor((noise - Math.floor(noise)) * 80)
      data.set([value, value, value, 255], i * 4)
    }
    this.surface = new T.DataTexture(data, 128, 128); this.surface.wrapS = this.surface.wrapT = T.RepeatWrapping; this.surface.repeat.set(8, 8); this.surface.needsUpdate = true
    this.armor = this.mat(new T.MeshStandardMaterial({ color: 0x82776a, metalness: .72, roughness: .43, bumpMap: this.surface, bumpScale: .012 }))
    this.frame = this.mat(new T.MeshStandardMaterial({ color: 0x12151a, metalness: .65, roughness: .52 }))
    this.gold = this.mat(new T.MeshStandardMaterial({ color: 0x82663e, metalness: .84, roughness: .4, bumpMap: this.surface, bumpScale: .008 }))
    this.plumage = this.mat(new T.MeshStandardMaterial({ color: 0x4f5053, metalness: .66, roughness: .48, bumpMap: this.surface, bumpScale: .006 }))
    this.cloth = this.mat(new T.MeshStandardMaterial({ color: 0x13151b, metalness: .18, roughness: .82, side: T.DoubleSide, bumpMap: this.surface, bumpScale: .018 }))
    this.energy = this.mat(new T.MeshStandardMaterial({ color: 0x34261b, emissive: 0xffa442, emissiveIntensity: .4, metalness: .5, roughness: .38 }))
    this.secondary = this.mat(new T.MeshStandardMaterial({ color: 0x281a14, emissive: 0xff401a, emissiveIntensity: .3, metalness: .5, roughness: .42 }))
    const joint = this.geo(new T.SphereGeometry(1, 20, 12))
    this.torso = new T.Group(); this.torso.name = 'sternum-pivot'; this.root.add(this.torso)
    const body: Profile = [[-1.62,.23,.18],[-1.45,.46,.29],[-1.15,.49,.32],[-.85,.37,.28],[-.55,.34,.26],[-.2,.44,.29],[.15,.59,.34],[.48,.67,.36],[.76,.69,.32],[.98,.59,.27],[1.18,.38,.23],[1.35,.18,.16],[1.53,.15,.14]]
    this.mesh(this.torso, this.sculpt(body, 64, 76, (x,y,z,front) => {
      const chest = .035 * bell(Math.abs(x), .27, .23) * bell(y,.54,.27)
      const abs = .026 * bell(Math.abs(x),.12,.12) * (bell(y,-.1,.13)+bell(y,-.38,.13)+bell(y,-.64,.13))
      return z + front * (chest + abs - .025 * bell(x,0,.04) * bell(y,.2,.65))
    }), this.armor)
    // Curved clavicle and rib engravings follow the continuous chest surface.
    for (const side of [-1,1]) {
      this.tube(this.torso, [[side*.10,1.12,.14],[side*.30,.99,.26],[side*.57,.83,.27],[side*.69,.65,.16]], .018, this.gold)
      this.tube(this.torso, [[side*.04,.82,.36],[side*.24,.75,.42],[side*.48,.65,.37],[side*.56,.44,.30]], .009, this.gold)
      for (let r=0;r<4;r++) this.tube(this.torso, [[side*.34,.25-r*.23,.24],[side*.29,.15-r*.23,.30],[side*.15,.10-r*.23,.30]], .007, this.gold)
      this.tube(this.torso, [[side*.46,-1.24,.24],[side*.29,-1.05,.31],[side*.20,-.83,.27]], .015, this.gold)
    }
    // Fine relief follows the breastplate instead of dividing the body into stacked pieces.
    for(const side of [-1,1]) for(let line=0;line<7;line++) {
      const x=.12+line*.055
      this.tube(this.torso,[[side*x,.92-line*.015,.24+line*.008],[side*(x+.06),.68,.35],[side*(x+.05),.42-line*.018,.36-line*.01]],.0045,this.gold)
    }
    this.tube(this.torso, [[0,1.14,.17],[0,.83,.36],[0,.46,.43],[0,.16,.34]], .012, this.gold)
    this.tube(this.torso, [[0,.77,.38],[0,.63,.42],[0,.50,.43]], .009, this.energy)
    this.head = new T.Group(); this.head.name = 'neck-pivot'; this.head.position.set(0,1.37,0); this.torso.add(this.head)
    this.mesh(this.head, this.sculpt([[0,.14,.14],[.22,.16,.15],[.30,.15,.14]],32,12), this.frame)
    const face: Profile = [[.19,.07,.12],[.27,.17,.17],[.40,.235,.20],[.57,.29,.24],[.75,.30,.25],[.94,.28,.24],[1.09,.20,.18],[1.17,.015,.015]]
    this.mesh(this.head, this.sculpt(face,64,52,(x,y,z,front) => z+front*(.13*bell(x,0,.055)*bell(y,.59,.15)+.025*bell(x,0,.14)*bell(y,.37,.04)-.058*bell(Math.abs(x),.13,.072)*bell(y,.72,.054)+.022*bell(Math.abs(x),.17,.11)*bell(y,.57,.09))),this.armor)
    // Recessed eye slits and a real open hood keep the face from reading as a toy mask.
    for (const side of [-1,1]) {
      this.tube(this.head, [[side*.07,.72,.242],[side*.13,.725,.248],[side*.19,.72,.224]], .009, this.frame)
      this.tube(this.head, [[side*.08,.725,.250],[side*.13,.728,.252],[side*.17,.725,.237]], .003, this.energy)
    }
    this.tube(this.head, [[-.11,.385,.18],[0,.373,.213],[.11,.385,.18]], .006, this.frame)
    const hood: Profile = [[.12,.36,.27],[.36,.38,.32],[.65,.39,.35],[.92,.37,.34],[1.14,.28,.25],[1.28,.09,.10]]
    this.mesh(this.head,this.sculpt(hood,64,40,undefined,.38,TAU-.38,6),this.cloth)
    for(const side of [-1,1]) this.tube(this.head,[[side*.24,1.15,.20],[side*.34,.94,.25],[side*.32,.61,.28],[side*.26,.18,.22]],.012,this.gold)
    const upper = this.sculpt([[0,.09,.10],[.13,.17,.17],[.28,.20,.19],[.48,.18,.17],[.70,.14,.14],[.9,.105,.11],[1.04,.09,.09]],32,28)
    upper.rotateZ(-Math.PI/2)
    const forearm = this.sculpt([[0,.105,.11],[.12,.145,.155],[.3,.16,.16],[.5,.125,.13],[.7,.085,.09],[.87,.065,.075]],32,24)
    forearm.rotateZ(-Math.PI/2)
    const palm = this.sculpt([[0,.067,.075],[.06,.115,.08],[.2,.125,.07],[.30,.105,.055]],24,14); palm.rotateZ(-Math.PI/2)
    const cuff = this.geo(new T.TorusGeometry(.108,.018,8,32)); cuff.rotateY(Math.PI/2)
    const digits: Three.BufferGeometry[] = []
    for(let f=0;f<5;f++) {
      const length=[.24,.35,.39,.36,.28][f]!, y=(f-2)*.052
      const curve=new T.CatmullRomCurve3([new T.Vector3(.26,y,.005),new T.Vector3(.26+length*.4,y,.035),new T.Vector3(.26+length*.78,y-.012,.10),new T.Vector3(.26+length*.86,y-.025,.17)])
      digits.push(this.geo(new T.TubeGeometry(curve,14,f===0?.028:.021,7,false)))
    }
    for(const side of [-1,1]) for(let rank=0;rank<5;rank++) {
      const shoulder=new T.Group(); shoulder.name=`shoulder-${side}-${rank}`; shoulder.scale.x=side
      shoulder.position.set(side*(.55-rank*.018),.93-rank*.19,-.02-rank*.07); this.torso.add(shoulder)
      this.mesh(shoulder,upper,this.armor)
      this.mesh(shoulder,joint,this.frame,[.01,0,0],[.14,.14,.14])
      this.tube(shoulder,[[.12,.11,.11],[.35,.15,.14],[.63,.11,.10],[.84,.075,.075]],.009,this.gold)
      const elbow=new T.Group(); elbow.name=`elbow-${side}-${rank}`; elbow.position.x=1.04; shoulder.add(elbow)
      this.mesh(elbow,joint,this.frame,[0,0,0],[.095,.095,.095]); this.mesh(elbow,forearm,this.armor)
      this.mesh(elbow,cuff,this.gold,[.12,0,0])
      this.tube(elbow,[[.18,.11,.11],[.36,.12,.12],[.60,.07,.085],[.76,.05,.06]],.007,this.gold)
      const wrist=new T.Group(); wrist.name=`wrist-${side}-${rank}`; wrist.position.x=.87; elbow.add(wrist)
      this.mesh(wrist,palm,this.armor); this.mesh(wrist,cuff,this.gold,[-.04,0,0],[.65,.65,.65])
      for(const digit of digits) this.mesh(wrist,digit,this.armor)
      this.arms.push({shoulder,elbow,wrist,side,rank}); this.wrists.push(wrist)
    }
    const thigh=this.sculpt([[-.94,.12,.13],[-.55,.18,.19],[-.2,.23,.24],[0,.18,.19]],32,24)
    const shin=this.sculpt([[-1.02,.07,.095],[-.8,.1,.12],[-.3,.14,.16],[0,.12,.13]],32,24)
    for(const side of [-1,1]) {
      const hip=new T.Group(); hip.name=`hip-${side}`; hip.position.set(side*.23,-1.48,0); this.torso.add(hip)
      this.mesh(hip,thigh,this.armor)
      const knee=new T.Group(); knee.position.y=-.96; hip.add(knee); this.mesh(knee,shin,this.armor)
      this.mesh(knee,joint,this.frame,[0,0,0],[.12,.12,.12]);this.mesh(knee,joint,this.armor,[0,-1.02,.13],[.105,.12,.25])
      this.legs.push({hip,knee,side})
    }
    const mantle: Profile=[[-3.65,1.01,.48],[-3.3,.91,.43],[-2.7,.70,.35],[-2,.58,.31],[-1.35,.50,.30],[-1.08,.43,.28]]
    this.mesh(this.torso,this.sculpt(mantle,80,64,undefined,.40,TAU-.40,18),this.cloth)
    for(const side of [-1,1]) this.tube(this.torso,[[side*.18,-1.11,.24],[side*.29,-1.6,.31],[side*.43,-2.25,.37],[side*.65,-2.95,.41],[side*.81,-3.55,.43]],.012,this.gold)
    const feather=this.buildFeather(), shaft=this.geo(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,0,.012),new T.Vector3(.05,-.35,.07),new T.Vector3(.17,-.72,.09),new T.Vector3(.30,-1,.07)]),20,.010,5,false))
    const spar=this.geo(new T.CylinderGeometry(.045,.09,1.48,12));spar.rotateZ(Math.PI/2)
    for(const side of [-1,1]) {
      const wingRoot=new T.Group();wingRoot.name=`wing-root-${side}`;wingRoot.position.set(side*.50,.92,-.44);wingRoot.scale.x=side;this.torso.add(wingRoot)
      const joints:Three.Group[]=[],feathers:Three.InstancedMesh[]=[],coverts:Three.InstancedMesh[]=[],shafts:Three.InstancedMesh[]=[]
      let parent=wingRoot
      for(let section=0;section<3;section++) {
        const part=new T.Group();part.name=`wing-${side}-joint-${section}`;if(section)part.position.set(1.48,.04,-.12);parent.add(part);parent=part;joints.push(part)
        this.mesh(part,spar,this.frame,[.74,0,0]);this.mesh(part,joint,this.gold,[0,0,0],[.105,.105,.105])
        for(const [material,list,name] of [[this.plumage,feathers,'feathers'],[this.armor,coverts,'coverts'],[this.gold,shafts,'shafts']] as const) {
          const mesh=new T.InstancedMesh(name==='shafts'?shaft:feather,material,FEATHERS);mesh.name=`wing-${side}-${name}-${section}`;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true
          for(let i=0;i<FEATHERS;i++) mesh.setColorAt(i,new T.Color().setScalar(.68+(i%5)*.065))
          part.add(mesh);list.push(mesh)
        }
      }
      this.wings.push({joints,feathers,coverts,shafts,side})
    }
    this.halo=new T.Group();this.halo.name='segmented-crown';this.halo.position.set(0,2.05,-.57);this.root.add(this.halo)
    const arc=this.geo(new T.TorusGeometry(.82,.025,10,32,TAU/12*.80)), inner=this.geo(new T.TorusGeometry(.75,.008,6,128))
    this.mesh(this.halo,inner,this.gold)
    for(let i=0;i<12;i++) {
      const mesh=this.mesh(this.halo,arc,i%3===0?this.energy:this.gold);mesh.rotation.z=i*TAU/12
      const a=i*TAU/12
      this.tube(this.halo,[[Math.cos(a)*.84,Math.sin(a)*.84,0],[Math.cos(a)*1.01,Math.sin(a)*1.01,-.025]],.010,this.gold)
    }
    this.batchStaticParts()
  }

  private geo<G extends Three.BufferGeometry>(g:G):G {this.geometry.add(g);return g}
  private mat<M extends Three.Material>(m:M):M {this.materials.add(m);return m}
  private mesh(parent:Three.Object3D,geometry:Three.BufferGeometry,material:Three.Material,position:readonly number[]=[0,0,0],scale:readonly number[]=[1,1,1]) {
    const mesh=new this.lib.THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.position.fromArray(position);mesh.scale.fromArray(scale);parent.add(mesh);return mesh
  }
  private tube(parent:Three.Object3D,points:readonly (readonly number[])[],radius:number,material:Three.Material) {
    const curve=new this.lib.THREE.CatmullRomCurve3(points.map(p=>new this.lib.THREE.Vector3(p[0],p[1],p[2])))
    return this.mesh(parent,this.geo(new this.lib.THREE.TubeGeometry(curve,24,radius,6,false)),material)
  }
  /** A continuous elliptical sculpt with interpolated anatomical profiles, surface relief and optional cloth folds. */
  private sculpt(profile:Profile,segments:number,rings:number,relief?:(x:number,y:number,z:number,front:number)=>number,start=0,end=TAU,folds=0) {
    const positions:number[]=[],uv:number[]=[],indices:number[]=[],lo=profile[0]![0],hi=profile[profile.length-1]![0]
    for(let i=0;i<=rings;i++) {
      const y=lo+(hi-lo)*i/rings
      let k=0;while(k<profile.length-2&&profile[k+1]![0]<y)k++
      const a=profile[k]!,b=profile[k+1]!,t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])))
      const previous=profile[Math.max(0,k-1)]!,next=profile[Math.min(profile.length-1,k+2)]!,span=b[0]-a[0]
      const smooth=(axis:1|2)=>{const m0=(b[axis]-previous[axis])/(b[0]-previous[0]),m1=(next[axis]-a[axis])/(next[0]-a[0]);return (2*t*t*t-3*t*t+1)*a[axis]+(t*t*t-2*t*t+t)*span*m0+(-2*t*t*t+3*t*t)*b[axis]+(t*t*t-t*t)*span*m1}
      const w=smooth(1),d=smooth(2)
      for(let j=0;j<=segments;j++) {
        const angle=start+(end-start)*j/segments,fold=folds?1+(.035+.055*(1-i/rings))*Math.sin(angle*folds+y*.65)+.018*Math.sin(angle*folds*2-y*1.3):1
        const x=w*Math.sin(angle)*fold,z=d*Math.cos(angle)*fold,front=Math.max(0,Math.cos(angle))
        positions.push(x,y,relief?relief(x,y,z,front):z);uv.push(j/segments,i/rings)
        if(i<rings&&j<segments) {const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b)}
      }
    }
    const geometry=this.geo(new this.lib.THREE.BufferGeometry());geometry.setAttribute('position',new this.lib.THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new this.lib.THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry
  }
  private buildFeather() {
    const positions:number[]=[],uv:number[]=[],indices:number[]=[],steps=20
    for(let i=0;i<=steps;i++) {
      const t=i/steps,width=.006+Math.pow(Math.sin(Math.PI*t),.68)*(1-.68*t),x=.30*t*t,z=.075*Math.sin(Math.PI*t)
      for(const [offset,depth] of [[-width,0],[-width*.35,.045],[0,.075],[width*.35,.045],[width,0],[0,-.024]]) {positions.push(x+offset,-t,z+depth*Math.sin(Math.PI*t));uv.push(offset*.5+.5,t)}
      if(i<steps) for(let j=0;j<6;j++) {const a=i*6+j,b=i*6+(j+1)%6;indices.push(a,a+6,b,b,a+6,b+6)}
    }
    const geometry=this.geo(new this.lib.THREE.BufferGeometry());geometry.setAttribute('position',new this.lib.THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new this.lib.THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry
  }
  private batchStaticParts() {
    const groups:Three.Object3D[]=[];this.root.traverse(o=>{if(o instanceof this.lib.THREE.Group)groups.push(o)})
    for(const group of groups) {
      const batches=new Map<string,Three.Mesh[]>()
      for(const o of group.children) {const mesh=o as Three.Mesh;if(!mesh.isMesh||(mesh as Three.InstancedMesh).isInstancedMesh||Array.isArray(mesh.material))continue;const key=`${mesh.geometry.uuid}:${mesh.material.uuid}`,batch=batches.get(key)??[];batch.push(mesh);batches.set(key,batch)}
      for(const meshes of batches.values()) {if(meshes.length<2)continue;const first=meshes[0]!,batch=new this.lib.THREE.InstancedMesh(first.geometry,first.material,meshes.length);batch.name='original-sculpted-details';batch.castShadow=true;batch.receiveShadow=true;meshes.forEach((mesh,i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);mesh.removeFromParent()});batch.instanceMatrix.needsUpdate=true;group.add(batch)}
    }
  }

  apply(p: ArcAngelPerformance, quality: string, gain: number) {
    const n = (key: string, fallback: number) => p.n(key, fallback), a = (key: string) => p.response[key] ?? 0
    const pose = blendArcAngelPose(p.weights, p.phase), cue = blendArcAngelStage(p.weights, p.phase)
    const movement = p.safety * n('movement', .95), articulation = movement * n('articulation', .9) * n('animation-blend', .95)
    const secondary = n('secondary-motion', .65), phase = p.phase, bass = (a('bass') + a('sub')) * .5, build = a('build'), drop = a('drop'), vocal = a('vocal')
    const restraint = 1 - .35 * vocal
    this.root.visible = p.on('model-visible'); this.root.scale.setScalar(p.n('model-scale', 1, .65, 1.12))
    this.root.position.y = movement * n('levitation', .65) * (pose.lift + .13 * bass + .07 * Math.sin(phase * .3))
    this.torso.rotation.set(articulation * (.05 * Math.sin(phase * .25) - .08 * bass), articulation * .10 * Math.sin(phase * .17), articulation * .045 * Math.sin(phase * .22))
    this.head.rotation.set(articulation * (.08 * build - .08 * a('kick')), articulation * .22 * Math.sin(phase * .27), articulation * .06 * Math.sin(phase * .19))
    for (const arm of this.arms) {
      const local = blendArcAngelStage(p.weights, phase, arm.rank * 2 + (arm.side > 0 ? 0 : 1)), pair = (arm.rank - 2) / 2
      const spread = n('arm-spread', .75), wave = Math.sin(phase * .62 - arm.rank * .72 + arm.side * .5)
      // Each pose has a readable fan at rest; every offset is measured from it rather than accumulated.
      arm.shoulder.rotation.set(articulation * (.10 * wave + .16 * local.fragment), articulation * (.18 * Math.sin(phase * .31 + arm.rank) + .26 * build - .26 * drop), pair * .59 + articulation * restraint * spread * ((local.gesture - .5) * .72 + .18 * wave + .28 * drop - .20 * build))
      arm.elbow.rotation.set(articulation * secondary * .12 * wave, -.18 + articulation * (.24 * a('kick') + .12 * a('snare') * arm.side), .12 + articulation * restraint * (.42 * local.gesture + .32 * build - .30 * drop + .18 * a('snare') * arm.side))
      arm.wrist.rotation.set(articulation * (.20 * a('snare') + secondary * .15 * Math.sin(phase * .9 - arm.rank)), articulation * (.25 * local.conduit + .16 * a('mid')), articulation * (.22 * wave + .20 * a('kick')))
    }
    const wingMove = articulation * n('wing-motion', .85) * restraint, spread = n('wing-spread', .82)
    const featherCount = quality === 'low' ? 8 : quality === 'medium' ? 10 : FEATHERS
    for (const wing of this.wings) for (let section = 0; section < 3; section++) {
      const local = blendArcAngelStage(p.weights, phase, section * 3 + (wing.side > 0 ? 0 : 6))
      const joint = wing.joints[section]!
      joint.rotation.set(wingMove * (.10 * Math.sin(phase * .6 - section * .7) + .10 * a('snare') * wing.side), (1 - spread) * .68 + wingMove * (.30 * build - .28 * drop + .11 * bass + .13 * Math.sin(phase * .28 - section * .5)), ([.72, .12, -.32][section]!) + (1 - spread) * .28 + wingMove * ((local.gesture - .5) * .35 + .12 * bass + .25 * drop - .20 * build))
      const blades = wing.feathers[section]!; blades.count = featherCount
      for (let i = 0; i < featherCount; i++) {
        const t = i / (featherCount - 1), flutter = wingMove * secondary * (.10 * Math.sin(phase * .8 - t * 3 - section) + .12 * a('high') * Math.sin(t * Math.PI) + .08 * a('snare'))
        this.dummy.position.set(t * 1.48, .08 * Math.sin(t * Math.PI), .08 + (i % 2) * .018)
        this.dummy.rotation.set(flutter, wingMove * .09 * Math.sin(phase * .5 + i), [-.48, .05, .42][section]! + t * .65 + flutter)
        const length = ([.65, 1.10, 1.85][section]! + [1.0, .95, .65][section]! * t) * (.82 + spread * .18)
        this.dummy.scale.set(.24 - section * .025, length, .75)
        this.dummy.updateMatrix(); blades.setMatrixAt(i, this.dummy.matrix); wing.shafts[section]!.setMatrixAt(i, this.dummy.matrix)
        this.dummy.position.y += .06; this.dummy.position.z += .11
        this.dummy.rotation.z -= .14; this.dummy.scale.set(.24, length * .57, .8)
        this.dummy.updateMatrix(); wing.coverts[section]!.setMatrixAt(i, this.dummy.matrix)
      }
      blades.instanceMatrix.needsUpdate = true
      wing.shafts[section]!.count = featherCount; wing.coverts[section]!.count = featherCount
      wing.shafts[section]!.instanceMatrix.needsUpdate = true; wing.coverts[section]!.instanceMatrix.needsUpdate = true
    }
    for (const leg of this.legs) { leg.hip.rotation.set(articulation * (.09 * Math.sin(phase * .24 + leg.side) + .08 * build), 0, leg.side * (.09 + articulation * .07 * cue.fragment)); leg.knee.rotation.x = .08 + articulation * (.12 * Math.sin(phase * .24 + leg.side) + .12 * bass) }
    this.halo.scale.setScalar(p.n('halo-scale', 1, .6, 1.4)); this.halo.rotation.set(.08 * movement * Math.sin(phase * .12), .12 * movement * Math.sin(phase * .16), movement * n('halo-rotation', .35) * Math.sin(phase * .12))
    const tint = (material: Three.MeshStandardMaterial, key: Parameters<ArcAngelPerformance['color']>[0], emission = false) => { const c = p.color(key); (emission ? material.emissive : material.color).setRGB(c[0]!, c[1]!, c[2]!, this.lib.THREE.SRGBColorSpace) }
    tint(this.armor, 'body'); this.armor.color.multiplyScalar(.26); tint(this.frame, 'structural'); this.frame.color.multiplyScalar(.24); tint(this.gold, 'accent'); this.gold.color.multiplyScalar(.28);
    tint(this.plumage, 'body'); this.plumage.color.multiplyScalar(.13); tint(this.cloth, 'structural'); this.cloth.color.multiplyScalar(.13); tint(this.energy, 'primary', true); tint(this.secondary, 'secondary', true)
    const hit = clamp01(a('kick') * .4 + a('snare') * .3 + drop * .7) * n('flash-accents', .45)
    this.energy.emissiveIntensity = gain * (.12 + .32 * cue.conduit + .45 * build + 1.2 * hit); this.secondary.emissiveIntensity = gain * (.1 + .25 * bass + .9 * hit)
  }

  inspect() { return { provenance: 'original-procedural', armRigs: this.arms.length, wingRigs: this.wings.length, wingJoints: this.wings.reduce((n, w) => n + w.joints.length, 0), featherCount: this.wings.reduce((n, w) => n + w.feathers.reduce((sum, f) => sum + f.count, 0), 0), clipGroups: 0 } }
  dispose() { if (this.disposed) return; this.disposed = true; this.root.traverse(o => { if ((o as Three.InstancedMesh).isInstancedMesh) (o as Three.InstancedMesh).dispose() }); for (const g of this.geometry) g.dispose(); for (const m of this.materials) m.dispose(); this.surface.dispose(); this.root.removeFromParent() }
}
