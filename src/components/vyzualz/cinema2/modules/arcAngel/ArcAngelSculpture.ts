import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendArcAngelPose, clamp01 } from './ArcAngelDomain'
import { blendArcAngelAscension, blendArcAngelStage } from './ArcAngelPatterns'
import type { ArcAngelPerformance } from './ArcAngelPerformance'
import { ArcAngelBodyRig } from './ArcAngelBodyRig'
import { ArcAngelWingRig } from './ArcAngelWingRig'
import { createArcAngelAnatomy } from './ArcAngelAnatomy'

type Arm = { shoulder: Three.Group; elbow: Three.Group; wrist: Three.Group; side: number }
type Wing = { root: Three.Group; joints: Three.Group[]; feathers: Three.InstancedMesh[]; coverts: Three.InstancedMesh[]; side: number }
const ease=(t:number)=>t*t*(3-2*t)
/** How far past the arm's footprint a wing starts easing back. */
const CLEARANCE_FADE = .6
const FEATHERS = 4
const WING_ANGLES = [.78, -.36, -.24] as const

/** Reference composition: a two-armed faceted figure, swept layered wings, and a floating tilted halo. */
export class ArcAngelSculpture {
  readonly root: Three.Group
  readonly wrists: Three.Object3D[] = []
  private readonly geometry = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly arms: Arm[] = []
  private readonly wings: Wing[] = []
  private readonly legs: { hip: Three.Group; knee: Three.Group; side: number; hipRestX: number; kneeRestX: number }[] = []
  private readonly torso: Three.Group
  private readonly bodyAxis: Three.Group
  private readonly head: Three.Group
  private readonly halo: Three.Group
  private readonly body: Three.MeshStandardMaterial
  private readonly plumage: Three.MeshStandardMaterial
  private readonly haloMaterial: Three.MeshStandardMaterial
  private readonly rimGain = { value: 1 }
  private readonly rimColor: { value: Three.Color }
  private readonly dummy: Three.Object3D
  private disposed = false
  private ascensionPose = 0
  private dropPose = 0
  private readonly bodyRig: ArcAngelBodyRig | null
  private readonly wingRig: ArcAngelWingRig | null
  private readonly wingTint: Three.Color
  private readonly clearancePoint: Three.Vector3
  private readonly clearanceStart: Three.Vector3
  private readonly clearanceEnd: Three.Vector3
  private readonly clearanceMatrix: Three.Matrix4
  private readonly clearanceInstance: Three.Matrix4
  private readonly clearanceInverse: Three.Matrix4

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D, bodySource?: Three.Object3D, wingSource?: Three.Object3D) {
    const T = lib.THREE
    this.root = new T.Group(); this.root.name = 'arc-angel-original-figure'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.rimColor = { value: new T.Color(.8, .88, 1) }
    this.clearancePoint=new T.Vector3();this.clearanceStart=new T.Vector3();this.clearanceEnd=new T.Vector3()
    this.clearanceMatrix=new T.Matrix4();this.clearanceInstance=new T.Matrix4();this.clearanceInverse=new T.Matrix4()
    this.body = this.panelMaterial(0xb7bcc0, .06)
    this.plumage = this.panelMaterial(0xb0b7bc, .08)
    this.haloMaterial = this.ownMaterial(new T.MeshStandardMaterial({ color: 0xffe7c9, emissive: 0xffdfb3, emissiveIntensity: 2.8, roughness: .4 }))
    this.torso = new T.Group(); this.torso.name = 'sternum-pivot'; this.root.add(this.torso)
    const anatomy = createArcAngelAnatomy(lib)
    for (const geometry of Object.values(anatomy)) this.geo(geometry)
    // Static body bind frame establishes the pose; the existing live joints keep their offsets.
    // Wings remain on sternum-pivot, so the anatomical turn does not change their arrangement.
    const bodyAxis = new T.Group(); bodyAxis.name = 'arc-angel-anatomical-axis'
    this.bodyAxis = bodyAxis
    bodyAxis.rotation.set(-.08,.30,-.018); this.torso.add(bodyAxis)
    const chest = this.mesh(bodyAxis, anatomy.torso, this.body)
    chest.name = 'arc-angel-faceted-torso'
    this.head = new T.Group(); this.head.name = 'neck-pivot'; this.head.position.y = 1.10; bodyAxis.add(this.head)
    this.mesh(this.head, anatomy.neck, this.body).name = 'arc-angel-integrated-neck'
    const face = this.mesh(this.head, anatomy.head, this.body)
    face.name = 'arc-angel-featureless-head'
    // Bake relaxed forearm supination/curvature into the bind geometry, not the musical controller.
    const forearmRest = .18
    anatomy.forearm.rotateZ(forearmRest); anatomy.hand.rotateX(.45); anatomy.hand.rotateZ(.90)
    for (const side of [-1,1]) {
      const shoulder = new T.Group(); shoulder.name = `shoulder-${side}`; shoulder.position.set(side*.52,.74,-.09); shoulder.scale.x = side; bodyAxis.add(shoulder)
      this.mesh(shoulder,anatomy.upperArm,this.body).name = `arc-angel-upper-arm-${side}`
      const elbow = new T.Group(); elbow.name = `elbow-${side}`; elbow.position.x = 1.04; shoulder.add(elbow)
      this.mesh(elbow,anatomy.forearm,this.body).name = `arc-angel-forearm-${side}`
      const wrist = new T.Group(); wrist.name = `wrist-${side}`
      wrist.position.set(.88*Math.cos(forearmRest)-.34*Math.sin(forearmRest),.88*Math.sin(forearmRest)+.34*Math.cos(forearmRest),0); elbow.add(wrist)
      this.mesh(wrist,anatomy.hand,this.body).name = `arc-angel-angular-hand-${side}`
      this.arms.push({ shoulder,elbow,wrist,side }); this.wrists.push(wrist)
    }
    for (const side of [-1,1]) {
      const bind = new T.Group(); bind.name = `arc-angel-hip-bind-${side}`
      bind.position.set(side*.155,-1.22,side<0?.13:-.08)
      bind.rotation.set(side<0?-.19:-.11,-.12,-side*.035); bodyAxis.add(bind)
      const hip = new T.Group(); hip.name = `hip-${side}`; bind.add(hip)
      this.mesh(hip,anatomy.thigh,this.body).name = `arc-angel-thigh-${side}`
      const kneeBind = new T.Group(); kneeBind.name = `arc-angel-knee-bind-${side}`
      kneeBind.position.set(0,-1.28,.025); kneeBind.rotation.x=side<0?.27:.22; hip.add(kneeBind)
      const knee = new T.Group(); knee.name = `knee-${side}`; kneeBind.add(knee)
      this.mesh(knee,anatomy.shin,this.body).name = `arc-angel-calf-${side}`
      this.mesh(knee,anatomy.foot,this.body,[0,-1.16,-.025]).name = `arc-angel-foot-${side}`
      this.legs.push({ hip,knee,side,hipRestX:bind.rotation.x,kneeRestX:kneeBind.rotation.x })
    }
    const feather = this.featherGeometry()
    for (const side of [-1,1]) {
      const wingRoot = new T.Group(); wingRoot.name = `wing-root-${side}`; wingRoot.position.set(side*.43,.86,-.27); wingRoot.scale.set(side*1.10,1.10,1); this.torso.add(wingRoot)
      const joints: Three.Group[] = [], feathers: Three.InstancedMesh[] = [], coverts: Three.InstancedMesh[] = []
      let parent = wingRoot
      for (let section=0;section<3;section++) {
        const joint = new T.Group(); joint.name = `wing-${side}-joint-${section}`; if(section) joint.position.set(1.50,0,-.07); parent.add(joint); parent=joint; joints.push(joint)
        const panel = this.facetedPlate([[0,0],[.75,.06],[1.50,0],[1.50,-.38],[.72,-.58],[0,-.32]], [.72,-.22], .11)
        this.mesh(joint,panel,this.body).name = `wing-${side}-leading-panel-${section}`
        for (const [list,name,material] of [[feathers,'feathers',this.plumage],[coverts,'coverts',this.plumage]] as const) {
          const blades = new T.InstancedMesh(feather,material,FEATHERS); blades.name=`wing-${side}-${name}-${section}`; blades.instanceMatrix.setUsage(T.DynamicDrawUsage); blades.frustumCulled=false; blades.castShadow=true; blades.receiveShadow=true
          for(let i=0;i<FEATHERS;i++) blades.setColorAt(i,new T.Color().setScalar((name==='coverts'?.98:.88)+(i%4)*.025))
          joint.add(blades); list.push(blades)
        }
      }
      this.wings.push({ root:wingRoot,joints,feathers,coverts,side })
    }
    this.wingRig=null;this.wingTint=new T.Color()
    if(wingSource){
      // The supplied feathered wings replace the built blades; the joint groups stay as the choreography's targets.
      const built:Three.Mesh[]=[]
      for(const wing of this.wings){wing.root.traverse(o=>{if((o as Three.Mesh).isMesh)built.push(o as Three.Mesh)});wing.feathers.length=wing.coverts.length=0}
      for(const mesh of built){mesh.removeFromParent();if((mesh as Three.InstancedMesh).isInstancedMesh)(mesh as Three.InstancedMesh).dispose()}
      for(const g of new Set(built.map(mesh=>mesh.geometry))){g.dispose();this.geometry.delete(g)}
      this.wingRig=new ArcAngelWingRig(lib,wingSource,this.torso,WING_ANGLES)
      this.addRim(this.wingRig.material,.08)
    }
    this.halo = new T.Group(); this.halo.name='floating-halo'; this.halo.position.set(0,2.45,0); this.root.add(this.halo)
    this.mesh(this.halo,this.geo(new T.TorusGeometry(.58,.028,8,128)),this.haloMaterial)
    this.bodyRig = null
    if(bodySource){
      for(const arm of this.arms){arm.shoulder.rotation.z=-arm.side*.72;arm.elbow.rotation.z=-.33;arm.wrist.rotation.x=.06}
      for(const leg of this.legs){leg.hip.rotation.z=-leg.side*.018;leg.knee.rotation.x=.035}
      const oldMeshes:Three.Mesh[]=[]
      bodyAxis.traverse(o=>{if((o as Three.Mesh).isMesh)oldMeshes.push(o as Three.Mesh)})
      for(const mesh of oldMeshes)mesh.removeFromParent()
      for(const g of new Set(oldMeshes.map(mesh=>mesh.geometry))){g.dispose();this.geometry.delete(g)}
      this.bodyRig=new ArcAngelBodyRig(lib,bodySource,{axis:bodyAxis,head:this.head,arms:this.arms,legs:this.legs},this.body)
    }
  }

  private geo<G extends Three.BufferGeometry>(g:G):G { this.geometry.add(g); return g }
  private ownMaterial<M extends Three.Material>(m:M):M { this.materials.add(m); return m }
  private mesh(parent:Three.Object3D,g:Three.BufferGeometry,m:Three.Material,position:readonly number[]=[0,0,0]) {
    const mesh=new this.lib.THREE.Mesh(g,m); mesh.position.fromArray(position); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh
  }
  /** Large flat-shaded surfaces; selective edge light remains a real existing control. */
  private panelMaterial(color:number,edge:number) {
    const T=this.lib.THREE
    return this.addRim(this.ownMaterial(new T.MeshStandardMaterial({ color,metalness:.08,roughness:.78,flatShading:true })),edge)
  }
  private addRim(material:Three.MeshStandardMaterial,edge:number) {
    material.onBeforeCompile=shader=>{
      shader.uniforms.arcRimGain=this.rimGain; shader.uniforms.arcRimColor=this.rimColor
      shader.fragmentShader=`uniform float arcRimGain; uniform vec3 arcRimColor;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float rim=pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);
        totalEmissiveRadiance+=arcRimColor*arcRimGain*rim*${edge.toFixed(2)};
      `)
    }
    material.customProgramCacheKey=()=>`arc-angel-facets-${edge}`
    return material
  }
  private indexedGeometry(positions:number[],uv:number[],indices:number[]) {
    const T=this.lib.THREE,g=this.geo(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g
  }
  /** Closed thin plate with a raised keel: broad triangular faces like folded polygon feathers. */
  private facetedPlate(outline:readonly (readonly [number,number])[],center:readonly [number,number],depth:number) {
    const positions:number[]=[],uv:number[]=[],indices:number[]=[],count=outline.length
    for(const [x,y] of outline){positions.push(x,y,0);uv.push(x+.5,-y)}
    positions.push(center[0],center[1],depth,center[0],center[1],-depth*.3);uv.push(.5,.45,.5,.45)
    const area=outline.reduce((sum,[x,y],i)=>{const next=outline[(i+1)%count]!;return sum+x*next[1]-next[0]*y},0)
    for(let i=0;i<count;i++){const next=(i+1)%count,a=area>0?i:next,b=area>0?next:i;indices.push(count,a,b,count+1,b,a)}
    return this.indexedGeometry(positions,uv,indices)
  }
  private featherGeometry() {
    return this.facetedPlate([[0,0],[-.20,-.08],[-.34,-.37],[-.20,-.73],[0,-1],[.28,-.73],[.42,-.31],[.18,-.04]], [0,-.40], .085)
  }

  apply(p:ArcAngelPerformance,quality:string,gain:number) {
    const n=(key:string,fallback:number)=>p.n(key,fallback),response=p.flow??p.response,a=(key:string)=>response[key]??0,phase=p.phase
    const pose=blendArcAngelPose(p.weights,phase),cue=blendArcAngelStage(p.weights,phase)
    const move=p.safety*n('movement',.95),jointMove=move*n('articulation',.9)*n('animation-blend',.95),secondary=n('secondary-motion',.65)
    const bass=(a('bass')+a('sub'))*.5,build=a('build'),drop=a('drop'),restraint=1-.35*a('vocal')
    // Eased at both ends of its envelope, so the outstretched pose neither starts nor stops with a jerk.
    const dropCue=p.choreographyActive?ease(clamp01(a('drop-pose'))):0
    const dropPose=this.dropPose=jointMove*dropCue
    const ascension=this.ascensionPose=p.choreographyActive?jointMove*blendArcAngelAscension(p.weights,phase,response)*(1-dropCue):0
    const towardDrop=(value:number,target:number)=>value+(target-value)*dropPose
    this.bodyAxis.rotation.set(towardDrop(-.08,-.035),towardDrop(.30,-.18),towardDrop(-.018,0))
    this.root.visible=p.on('model-visible');this.root.scale.setScalar(p.n('model-scale',1,.65,1.12));this.root.position.y=move*n('levitation',.65)*(pose.lift*.35+.10*bass+.035*Math.sin(phase*.3))
    this.torso.rotation.set(jointMove*.03*Math.sin(phase*.25),jointMove*.05*Math.sin(phase*.17),jointMove*.02*Math.sin(phase*.22))
    this.head.rotation.set(jointMove*(.04*build-.045*a('kick')),jointMove*.12*Math.sin(phase*.27),0)
    this.torso.rotation.x-=ascension*.10;this.torso.rotation.z+=ascension*.08
    this.head.rotation.x-=ascension*.10;this.head.rotation.z-=ascension*.26
    this.root.position.y+=ascension*n('levitation',.65)*.16
    this.torso.rotation.set(towardDrop(this.torso.rotation.x,-.035),towardDrop(this.torso.rotation.y,0),towardDrop(this.torso.rotation.z,0))
    this.head.rotation.set(towardDrop(this.head.rotation.x,-.045),towardDrop(this.head.rotation.y,0),towardDrop(this.head.rotation.z,0))
    this.root.position.y+=dropPose*n('levitation',.65)*.12
    for(const arm of this.arms) {
      const local=blendArcAngelStage(p.weights,phase,arm.side<0?2:8),wave=Math.sin(phase*.62+arm.side*.6),spread=n('arm-spread',.75)
      arm.shoulder.rotation.set(jointMove*.07*wave,jointMove*(.14*build-.18*drop),arm.side*(-.72+(spread-.75)*.45+jointMove*restraint*((local.gesture-.5)*.50+.28*drop-.20*build)))
      arm.elbow.rotation.set(jointMove*secondary*.08*wave,jointMove*.15*a('kick'),-.33+jointMove*(.18*local.gesture+.15*build-.15*drop+.12*a('snare')*arm.side))
      arm.wrist.rotation.set(.06+jointMove*.13*a('snare'),jointMove*.12*local.conduit,jointMove*.12*wave)
      arm.shoulder.rotation.z-=arm.side*ascension*.60
      arm.elbow.rotation.z+=ascension*.05;arm.wrist.rotation.z-=ascension*.20
      arm.shoulder.rotation.set(towardDrop(arm.shoulder.rotation.x,0),towardDrop(arm.shoulder.rotation.y,0),towardDrop(arm.shoulder.rotation.z,arm.side*(-1.3+1.52*spread)))
      arm.elbow.rotation.set(towardDrop(arm.elbow.rotation.x,0),towardDrop(arm.elbow.rotation.y,0),towardDrop(arm.elbow.rotation.z,-.40))
      arm.wrist.rotation.set(towardDrop(arm.wrist.rotation.x,.12),towardDrop(arm.wrist.rotation.y,0),towardDrop(arm.wrist.rotation.z,.06))
    }
    const wingMove=jointMove*n('wing-motion',.85)*restraint,spread=n('wing-spread',.82),count=quality==='low'?3:FEATHERS
    for(const wing of this.wings)for(let section=0;section<3;section++) {
      const local=blendArcAngelStage(p.weights,phase,section*3+(wing.side>0?0:6)),joint=wing.joints[section]!
      const base=WING_ANGLES
      joint.rotation.set(wingMove*(.055*Math.sin(phase*.6-section*.7)+.055*a('snare')*wing.side),(1-spread)*.52+wingMove*(.16*build-.16*drop+.07*bass),base[section]!+(1-spread)*.18+wingMove*((local.gesture-.5)*.35+.13*bass+.26*drop-.18*build))
      joint.rotation.z+=ascension*n('wing-motion',.85)*spread*[-.12,.30,-.04][section]!
      const wingDrop=dropPose*n('wing-motion',.85)*spread
      joint.rotation.x*=1-wingDrop;joint.rotation.y*=1-wingDrop
      joint.rotation.z+=([.50,-.06,-.10][section]!-joint.rotation.z)*wingDrop
      const blades=wing.feathers[section],coverts=wing.coverts[section]
      if(!blades||!coverts)continue
      blades.count=coverts.count=count
      for(let i=0;i<count;i++) {
        const t=i/(count-1),flutter=wingMove*secondary*(.045*Math.sin(phase*.8-t*3-section)+.065*a('high')*Math.sin(t*Math.PI))
        const length=[1.15,1.85,2.10][section]!+[.35,.30,.15][section]!*t
        const curveY=-.10*Math.sin(t*Math.PI)
        const u=(section+t)/3,restAngle=base.slice(0,section+1).reduce((sum,angle)=>sum+angle,0)
        const fanAngle=.12+.90*u
        this.dummy.position.set(t*1.50,curveY,.02-t*.07)
        this.dummy.rotation.set(flutter,wingMove*.05*Math.sin(phase*.5+i),fanAngle-restAngle+flutter)
        this.dummy.scale.set([.80,1.00,1.12][section]!,length*(.88+spread*.12),1);this.dummy.updateMatrix();blades.setMatrixAt(i,this.dummy.matrix)
        this.dummy.position.y+=.10;this.dummy.position.z+=.14;this.dummy.rotation.z-=.10;this.dummy.scale.set(.68,length*.55,1);this.dummy.updateMatrix();coverts.setMatrixAt(i,this.dummy.matrix)
      }
      blades.instanceMatrix.needsUpdate=coverts.instanceMatrix.needsUpdate=true
    }
    for(const leg of this.legs){
      leg.hip.rotation.set(towardDrop(jointMove*.035*Math.sin(phase*.24+leg.side)-ascension*(.06+leg.side*.025),-.035+leg.side*.02-leg.hipRestX),towardDrop(ascension*leg.side*.03,.04),-leg.side*.018+jointMove*leg.side*.012*cue.fragment)
      leg.knee.rotation.x=towardDrop(.035+jointMove*.04*bass+ascension*.12,.055-leg.kneeRestX)
    }
    this.halo.scale.setScalar(p.n('halo-scale',1,.6,1.4));this.halo.rotation.set(1.50+move*.04*Math.sin(phase*.12),-.12,-.24+move*n('halo-rotation',.35)*.15*Math.sin(phase*.12))
    this.life(p,move,jointMove,wingMove,dropPose,ascension)
    this.bodyRig?.update()
    if(this.wingRig){
      // Feather ripple for the supplied wings, growing toward the tips and lively with the highs.
      this.wingRig.update(this.wings,(side,section)=>wingMove*secondary*section*(.03*Math.sin(phase*.8-section*1.1+(side>0?0:.4))+.04*a('high')),this.bodyRig?.armSegments()??[])
    }else this.separateWingsFromArms()
    const tint=(c:Three.Color,key:Parameters<ArcAngelPerformance['color']>[0])=>{const value=p.color(key);c.setRGB(value[0]!,value[1]!,value[2]!,this.lib.THREE.SRGBColorSpace)}
    tint(this.body.color,'body');tint(this.plumage.color,'body');this.plumage.color.multiplyScalar(.96);tint(this.haloMaterial.emissive,'accent');tint(this.haloMaterial.color,'accent');tint(this.rimColor.value,'accent')
    if(this.wingRig){
      // The painted feathers carry their own shading; the body colour tints them, lifted so they stay luminous.
      tint(this.wingTint,'body');this.wingTint.lerp(this.rimColor.value,.3);this.wingRig.material.color.copy(this.wingTint);this.wingRig.material.emissive.copy(this.wingTint);this.wingRig.material.emissiveIntensity=.16*gain
    }
    const flash=(key:string)=>p.response[key]??0
    this.rimGain.value=gain*n('selective-light',.7)*(1+.2*flash('high')+.8*dropCue*n('flash-accents',.45));this.haloMaterial.emissiveIntensity=gain*(2.4+.45*cue.conduit+.6*build+(clamp01(flash('drop')+flash('kick'))+3*dropCue)*n('flash-accents',.45))
  }

  /**
   * Free-running body language layered over the beat-synchronized pose: the whole figure drifts toward and away from the camera and turns
   * to face it or look away, the torso and head follow, the arms and wings breathe, and the kick and bass add weight. It runs on the
   * performance's own clock, so it continues through pause and silence, and every term is scaled by the existing movement permissions.
   * The drop and ascension poses take priority and fade this out.
   */
  private life(p:ArcAngelPerformance,move:number,jointMove:number,wingMove:number,dropPose:number,ascension:number){
    if(typeof p.ambient!=='number')return
    const t=p.ambient,a=(key:string)=>(p.flow??p.response)[key]??0,fade=1-.65*Math.max(dropPose,ascension),m=move*fade,j=jointMove*fade
    const bass=(a('bass')+a('sub'))*.5,energy=clamp01(a('energy')),secondary=p.n('secondary-motion',.65),lift=p.n('levitation',.65)
    // Turns toward the camera, then away from it; the slower term keeps the cycle from repeating exactly.
    this.root.rotation.y=m*(.34*Math.sin(t*.21)+.15*Math.sin(t*.47+1.3))
    this.root.position.x=m*.38*Math.sin(t*.17+.6)
    this.root.position.z=m*(.55*Math.sin(t*.15)+.12*Math.sin(t*.4))
    this.root.position.y+=m*lift*(.26*Math.sin(t*.29)+.07*Math.sin(t*.83))+m*.14*clamp01(a('kick')*.8+bass*.5)
    this.torso.rotation.x+=j*(.045*Math.sin(t*.33)+.09*bass)
    this.torso.rotation.y+=j*.2*Math.sin(t*.27+.5)
    this.torso.rotation.z+=j*(.075*Math.sin(t*.36+.9)+.04*a('snare'))
    this.head.rotation.y+=j*(.5*Math.sin(t*.3+1)+.12*Math.sin(t*.9))
    this.head.rotation.x+=j*(.11*Math.sin(t*.46)-.06*a('kick'))
    this.head.rotation.z+=j*.07*Math.sin(t*.38+2)
    for(const arm of this.arms){
      const phase=t*.52+arm.side*1.15,reach=.5+.5*Math.sin(phase)
      arm.shoulder.rotation.z+=arm.side*j*(.3*reach+.12*energy)
      arm.shoulder.rotation.x+=j*.14*Math.sin(t*.44+arm.side)
      arm.shoulder.rotation.y+=j*.12*Math.sin(t*.37+arm.side*.8)
      arm.elbow.rotation.z+=j*secondary*(.3*Math.sin(phase+.9)+.1*a('snare')*arm.side)
      arm.wrist.rotation.x+=j*secondary*.16*Math.sin(phase*1.6)
      arm.wrist.rotation.z+=j*secondary*.14*Math.sin(phase*1.3+.5)
    }
    for(const wing of this.wings)for(const [section,joint] of wing.joints.entries()){
      const swell=Math.sin(t*.58-section*.7+(wing.side>0?0:.5))
      joint.rotation.z+=wingMove*fade*(.15+.05*section)*swell
      joint.rotation.y+=wingMove*fade*.09*Math.sin(t*.5-section*.5)
    }
    for(const leg of this.legs){
      leg.hip.rotation.x+=j*.07*Math.sin(t*.41+leg.side)
      leg.hip.rotation.z+=j*leg.side*.025*Math.sin(t*.32)
      leg.knee.rotation.x+=j*.08*Math.max(0,Math.sin(t*.41+leg.side+.7))+j*.05*bass
    }
    this.halo.rotation.y+=m*p.n('halo-rotation',.35)*(.35*Math.sin(t*.4))
  }

  /** Keep the existing feather surfaces behind the arm volumes through every articulated pose. */
  private separateWingsFromArms(){
    if(!this.bodyRig)return
    const capsules=this.bodyRig.armSegments()
    this.torso.updateWorldMatrix(true,true);this.clearanceInverse.copy(this.torso.matrixWorld).invert()
    for(const wing of this.wings){
      wing.root.position.z=-.72;wing.root.updateWorldMatrix(true,true)
      let retreat=0
      for(const segment of capsules){
        this.clearanceStart.setFromMatrixPosition(segment.start.matrixWorld).applyMatrix4(this.clearanceInverse)
        this.clearanceEnd.setFromMatrixPosition(segment.end.matrixWorld).applyMatrix4(this.clearanceInverse)
        const dx=this.clearanceEnd.x-this.clearanceStart.x,dy=this.clearanceEnd.y-this.clearanceStart.y,length=dx*dx+dy*dy
        // Expanded projection covers the broad feather triangles between their sampled corners. Beyond it the retreat fades
        // out over a margin: a hard edge made the wing jump in depth whenever a feather crossed it.
        const radius=segment.radius+.32,reach=radius+CLEARANCE_FADE
        wing.root.traverse(object=>{
          const mesh=object as Three.Mesh;if(!mesh.isMesh)return
          const positions=mesh.geometry.getAttribute('position'),instances=(mesh as Three.InstancedMesh).isInstancedMesh?(mesh as Three.InstancedMesh).count:1
          for(let instance=0;instance<instances;instance++){
            this.clearanceMatrix.multiplyMatrices(this.clearanceInverse,mesh.matrixWorld)
            if((mesh as Three.InstancedMesh).isInstancedMesh){(mesh as Three.InstancedMesh).getMatrixAt(instance,this.clearanceInstance);this.clearanceMatrix.multiply(this.clearanceInstance)}
            for(let i=0;i<positions.count;i++){
              this.clearancePoint.fromBufferAttribute(positions,i).applyMatrix4(this.clearanceMatrix)
              const t=length>0?Math.max(0,Math.min(1,((this.clearancePoint.x-this.clearanceStart.x)*dx+(this.clearancePoint.y-this.clearanceStart.y)*dy)/length)):0
              const x=this.clearanceStart.x+dx*t,y=this.clearanceStart.y+dy*t
              const distance=(this.clearancePoint.x-x)**2+(this.clearancePoint.y-y)**2
              if(distance>reach*reach)continue
              const near=Math.min(1,(reach-Math.sqrt(distance))/CLEARANCE_FADE)
              const armBack=this.clearanceStart.z+(this.clearanceEnd.z-this.clearanceStart.z)*t-segment.radius
              retreat=Math.max(retreat,(this.clearancePoint.z-armBack+.12)*near*near*(3-2*near))
            }
          }
        })
      }
      wing.root.position.z-=retreat;wing.root.updateWorldMatrix(true,true)
    }
  }

  inspect(){return{provenance:this.bodyRig?'supplied-body-adaptation':'original-procedural',...this.bodyRig?.inspect(),...this.wingRig?.inspect(),ascensionPose:this.ascensionPose,dropPose:this.dropPose,armRigs:this.arms.length,wingRigs:this.wings.length,wingJoints:this.wings.reduce((sum,w)=>sum+w.joints.length,0),featherCount:this.wings.reduce((sum,w)=>sum+w.feathers.reduce((n,f)=>n+f.count,0),0),clipGroups:0}}
  dispose(){if(this.disposed)return;this.disposed=true;this.bodyRig?.dispose();this.wingRig?.dispose();this.root.traverse(o=>{if((o as Three.InstancedMesh).isInstancedMesh)(o as Three.InstancedMesh).dispose()});for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.removeFromParent()}
}
