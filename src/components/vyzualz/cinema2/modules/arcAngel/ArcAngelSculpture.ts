import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendArcAngelPose, clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import type { ArcAngelPerformance } from './ArcAngelPerformance'

type Profile = readonly (readonly [number, number, number])[]
type Arm = { shoulder: Three.Group; elbow: Three.Group; wrist: Three.Group; side: number }
type Wing = { joints: Three.Group[]; feathers: Three.InstancedMesh[]; coverts: Three.InstancedMesh[]; side: number }
const TAU = Math.PI * 2, FEATHERS = 6
const wingAngles = (side:number) => side<0 ? [.72,.36,.28] : [.50,.20,-.12]

/** Reference composition: a two-armed faceted figure, swept layered wings, and a floating tilted halo. */
export class ArcAngelSculpture {
  readonly root: Three.Group
  readonly wrists: Three.Object3D[] = []
  private readonly geometry = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly arms: Arm[] = []
  private readonly wings: Wing[] = []
  private readonly legs: { hip: Three.Group; knee: Three.Group; side: number }[] = []
  private readonly torso: Three.Group
  private readonly head: Three.Group
  private readonly halo: Three.Group
  private readonly body: Three.MeshStandardMaterial
  private readonly plumage: Three.MeshStandardMaterial
  private readonly trim: Three.MeshStandardMaterial
  private readonly haloMaterial: Three.MeshStandardMaterial
  private readonly rimGain = { value: 1 }
  private readonly rimColor: { value: Three.Color }
  private readonly dummy: Three.Object3D
  private disposed = false

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = lib.THREE
    this.root = new T.Group(); this.root.name = 'arc-angel-original-figure'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.rimColor = { value: new T.Color(.8, .88, 1) }
    this.body = this.panelMaterial(0x87989c, 12, 20, .13)
    this.plumage = this.panelMaterial(0x394c54, 5, 18, .22)
    this.trim = this.ownMaterial(new T.MeshStandardMaterial({ color: 0xc6c8c2, metalness: .35, roughness: .52 }))
    this.haloMaterial = this.ownMaterial(new T.MeshStandardMaterial({ color: 0xffe7c9, emissive: 0xffdfb3, emissiveIntensity: 2.8, roughness: .4 }))
    this.torso = new T.Group(); this.torso.name = 'sternum-pivot'; this.root.add(this.torso)
    this.mesh(this.torso, this.profile([[-1.46,.22,.19],[-1.25,.43,.29],[-.98,.44,.29],[-.65,.35,.24],[-.36,.36,.25],[.06,.50,.30],[.44,.61,.32],[.76,.63,.29],[1.01,.52,.25],[1.20,.24,.18],[1.39,.16,.15]],12,20), this.body)
    // A narrow belt/pelvic transition anchors the long descending silhouette.
    this.mesh(this.torso, this.profile([[-.63,.36,.25],[-.51,.355,.25]],12,1), this.trim)
    this.head = new T.Group(); this.head.name = 'neck-pivot'; this.head.position.y = 1.35; this.torso.add(this.head)
    this.mesh(this.head, this.profile([[0,.14,.135],[.20,.145,.14],[.30,.13,.13]],10,3), this.body)
    this.mesh(this.head, this.profile([[.22,.09,.12],[.32,.19,.18],[.48,.26,.22],[.71,.28,.235],[.89,.24,.21],[1.02,.08,.09]],10,7), this.body)
    const upper = this.profile([[0,.135,.14],[.13,.18,.18],[.34,.19,.19],[.64,.15,.15],[1.04,.105,.11]],10,9); upper.rotateZ(-Math.PI / 2)
    const forearm = this.profile([[0,.105,.11],[.20,.15,.15],[.40,.13,.13],[.65,.085,.09],[.87,.065,.07]],10,9); forearm.rotateZ(-Math.PI / 2)
    const palm = this.profile([[0,.065,.07],[.10,.115,.055],[.26,.125,.045],[.34,.095,.03]],8,5); palm.rotateZ(-Math.PI / 2)
    const fingers = Array.from({ length: 5 }, (_, i) => {
      const length = [.23,.37,.41,.38,.30][i]!, y = (i - 2) * .052
      const curve = new T.CatmullRomCurve3([new T.Vector3(.28,y,0),new T.Vector3(.28+length*.4,y,.015),new T.Vector3(.28+length*.8,y,.05),new T.Vector3(.28+length,y-.012,.11)])
      return this.geo(new T.TubeGeometry(curve,8,i===0?.027:.021,5,false))
    })
    for (const side of [-1,1]) {
      const shoulder = new T.Group(); shoulder.name = `shoulder-${side}`; shoulder.position.set(side*.56,.92,0); shoulder.scale.x = side; this.torso.add(shoulder)
      this.mesh(shoulder,upper,this.body)
      const elbow = new T.Group(); elbow.name = `elbow-${side}`; elbow.position.x = 1.04; shoulder.add(elbow); this.mesh(elbow,forearm,this.body)
      const wrist = new T.Group(); wrist.name = `wrist-${side}`; wrist.position.x = .87; elbow.add(wrist); this.mesh(wrist,palm,this.body)
      for (const finger of fingers) this.mesh(wrist,finger,this.body)
      this.arms.push({ shoulder,elbow,wrist,side }); this.wrists.push(wrist)
    }
    const thigh = this.profile([[-1.10,.115,.13],[-.72,.21,.20],[-.30,.255,.25],[0,.22,.23]],12,12)
    const shin = this.profile([[-1.20,.065,.075],[-.95,.085,.09],[-.55,.125,.13],[-.20,.155,.16],[0,.12,.13]],10,12)
    const foot = this.profile([[-.35,.012,.02],[-.22,.06,.095],[0,.075,.15],[.12,.07,.11]],8,5)
    for (const side of [-1,1]) {
      const hip = new T.Group(); hip.name = `hip-${side}`; hip.position.set(side*.205,-1.30,0); this.torso.add(hip); this.mesh(hip,thigh,this.body)
      const knee = new T.Group(); knee.position.y = -1.10; hip.add(knee); this.mesh(knee,shin,this.body)
      this.mesh(knee,foot,this.body,[0,-1.19,.08]); this.legs.push({ hip,knee,side })
    }
    const feather = this.featherGeometry()
    for (const side of [-1,1]) {
      const wingRoot = new T.Group(); wingRoot.name = `wing-root-${side}`; wingRoot.position.set(side*.43,1.0,-.27); wingRoot.scale.set(side*(side<0?1.1:1.45),side<0?1.18:1,1); this.torso.add(wingRoot)
      const joints: Three.Group[] = [], feathers: Three.InstancedMesh[] = [], coverts: Three.InstancedMesh[] = []
      let parent = wingRoot
      for (let section=0;section<3;section++) {
        const joint = new T.Group(); joint.name = `wing-${side}-joint-${section}`; if(section) joint.position.set(1.50,0,-.07); parent.add(joint); parent=joint; joints.push(joint)
        const angles=wingAngles(side),m0=Math.tan(-angles[section]!*.5),m1=Math.tan((angles[section+1]??0)*.5)
        const points=Array.from({length:9},(_,i)=>{const t=i/8;return new T.Vector3(t*1.50,((t*t*t-2*t*t+t)*m0+(t*t*t-t*t)*m1)*1.50,-t*.07)})
        const spar=this.geo(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.105,8,false));this.mesh(joint,spar,this.body)
        for (const [list,name,material] of [[feathers,'feathers',this.plumage],[coverts,'coverts',this.plumage]] as const) {
          const blades = new T.InstancedMesh(feather,material,FEATHERS); blades.name=`wing-${side}-${name}-${section}`; blades.instanceMatrix.setUsage(T.DynamicDrawUsage); blades.frustumCulled=false; blades.castShadow=true; blades.receiveShadow=true
          for(let i=0;i<FEATHERS;i++) blades.setColorAt(i,new T.Color().setScalar((name==='coverts'?1.0:.76)+(i%4)*.05))
          joint.add(blades); list.push(blades)
        }
      }
      this.wings.push({ joints,feathers,coverts,side })
    }
    this.halo = new T.Group(); this.halo.name='floating-halo'; this.halo.position.set(0,2.78,0); this.root.add(this.halo)
    this.mesh(this.halo,this.geo(new T.TorusGeometry(.58,.028,8,128)),this.haloMaterial)
  }

  private geo<G extends Three.BufferGeometry>(g:G):G { this.geometry.add(g); return g }
  private ownMaterial<M extends Three.Material>(m:M):M { this.materials.add(m); return m }
  private mesh(parent:Three.Object3D,g:Three.BufferGeometry,m:Three.Material,position:readonly number[]=[0,0,0]) {
    const mesh=new this.lib.THREE.Mesh(g,m); mesh.position.fromArray(position); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh
  }
  /** PBR panels and edge light, authored within the shared Three material pipeline. */
  private panelMaterial(color:number,u:number,v:number,edge:number) {
    const T=this.lib.THREE,material=this.ownMaterial(new T.MeshStandardMaterial({ color,metalness:.24,roughness:.64,flatShading:true }))
    material.onBeforeCompile=shader=>{
      shader.uniforms.arcRimGain=this.rimGain; shader.uniforms.arcRimColor=this.rimColor
      shader.vertexShader='varying vec2 arcPanelUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\narcPanelUV=uv;')
      shader.fragmentShader=`varying vec2 arcPanelUV; uniform float arcRimGain; uniform vec3 arcRimColor;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec2 panel=arcPanelUV*vec2(${u.toFixed(1)},${v.toFixed(1)});
        vec2 edgeDistance=abs(fract(panel-.5)-.5)/max(fwidth(panel),vec2(.0001));
        float seam=1.0-clamp(min(edgeDistance.x,edgeDistance.y),0.0,1.0);
        float rim=pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);
        diffuseColor.rgb*=1.0-seam*.14;
        totalEmissiveRadiance+=arcRimColor*arcRimGain*(seam*.11+rim*${edge.toFixed(2)}+pow(abs(arcPanelUV.x-.5)*2.0,16.0)*${u===5?'.72':'.00'});
      `)
    }
    material.customProgramCacheKey=()=>`arc-angel-panels-${u}-${v}-${edge}`
    return material
  }
  /** Connected elliptical profiles with deliberately readable low-poly panels. */
  private profile(profile:Profile,segments:number,rings:number) {
    const positions:number[]=[],uv:number[]=[],indices:number[]=[],lo=profile[0]![0],hi=profile[profile.length-1]![0]
    for(let i=0;i<=rings;i++) {
      const y=lo+(hi-lo)*i/rings; let k=0; while(k<profile.length-2&&profile[k+1]![0]<y)k++
      const a=profile[k]!,b=profile[k+1]!,t=(y-a[0])/(b[0]-a[0]),w=a[1]+(b[1]-a[1])*t,d=a[2]+(b[2]-a[2])*t
      for(let j=0;j<=segments;j++) {
        const angle=j*TAU/segments; positions.push(Math.sin(angle)*w,y,Math.cos(angle)*d); uv.push(j/segments,i/rings)
        if(i<rings&&j<segments){const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b)}
      }
    }
    const geometry=this.geo(new this.lib.THREE.BufferGeometry());geometry.setAttribute('position',new this.lib.THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new this.lib.THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry
  }
  /** Broad swept primary feathers with thin curved edges and a pointed terminal tip. */
  private featherGeometry() {
    const positions:number[]=[],uv:number[]=[],indices:number[]=[],steps=18
    for(let i=0;i<=steps;i++) {
      const t=i/steps,width=.004+Math.pow(Math.sin(Math.PI*t),.80)*(1-.55*t),x=.70*t*t+.10*Math.sin(Math.PI*t),z=.045*Math.sin(Math.PI*t)
      for(const [offset,depth] of [[-width*.55,0],[-width*.25,.025],[width*.12,.035],[width*.65,.025],[width,0],[width*.18,-.015]]) { positions.push(x+offset,-t,z+depth*Math.sin(Math.PI*t));uv.push((offset+width*.55)/(width*1.55),t) }
      if(i<steps)for(let j=0;j<6;j++){const a=i*6+j,b=i*6+(j+1)%6;indices.push(a,a+6,b,b,a+6,b+6)}
    }
    const geometry=this.geo(new this.lib.THREE.BufferGeometry());geometry.setAttribute('position',new this.lib.THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new this.lib.THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry
  }

  apply(p:ArcAngelPerformance,quality:string,gain:number) {
    const n=(key:string,fallback:number)=>p.n(key,fallback),a=(key:string)=>p.response[key]??0,phase=p.phase
    const pose=blendArcAngelPose(p.weights,phase),cue=blendArcAngelStage(p.weights,phase)
    const move=p.safety*n('movement',.95),jointMove=move*n('articulation',.9)*n('animation-blend',.95),secondary=n('secondary-motion',.65)
    const bass=(a('bass')+a('sub'))*.5,build=a('build'),drop=a('drop'),restraint=1-.35*a('vocal')
    this.root.visible=p.on('model-visible');this.root.scale.setScalar(p.n('model-scale',1,.65,1.12));this.root.position.y=move*n('levitation',.65)*(pose.lift*.35+.10*bass+.035*Math.sin(phase*.3))
    this.torso.rotation.set(jointMove*.03*Math.sin(phase*.25),-.10+jointMove*.05*Math.sin(phase*.17),-.10+jointMove*.02*Math.sin(phase*.22))
    this.head.rotation.set(-.16+jointMove*(.04*build-.045*a('kick')),jointMove*.12*Math.sin(phase*.27),0)
    for(const arm of this.arms) {
      const local=blendArcAngelStage(p.weights,phase,arm.side<0?2:8),wave=Math.sin(phase*.62+arm.side*.6),spread=n('arm-spread',.75)
      arm.shoulder.rotation.set(jointMove*.07*wave,-.14+jointMove*(.14*build-.18*drop),arm.side*(-.67+(spread-.75)*.45+jointMove*restraint*((local.gesture-.5)*.50+.28*drop-.20*build)))
      arm.elbow.rotation.set(jointMove*secondary*.08*wave,-.10+jointMove*.15*a('kick'),.18+jointMove*(.18*local.gesture+.15*build-.15*drop+.12*a('snare')*arm.side))
      arm.wrist.rotation.set(-.50+jointMove*.13*a('snare'),jointMove*.12*local.conduit,jointMove*.12*wave)
    }
    const wingMove=jointMove*n('wing-motion',.85)*restraint,spread=n('wing-spread',.82),count=quality==='low'?4:quality==='medium'?5:FEATHERS
    for(const wing of this.wings)for(let section=0;section<3;section++) {
      const local=blendArcAngelStage(p.weights,phase,section*3+(wing.side>0?0:6)),joint=wing.joints[section]!
      const base=wingAngles(wing.side)
      joint.rotation.set(wingMove*(.055*Math.sin(phase*.6-section*.7)+.055*a('snare')*wing.side),(1-spread)*.52+wingMove*(.16*build-.16*drop+.07*bass),base[section]!+(1-spread)*.18+wingMove*((local.gesture-.5)*.35+.13*bass+.26*drop-.18*build))
      const blades=wing.feathers[section]!,coverts=wing.coverts[section]!;blades.count=coverts.count=count
      for(let i=0;i<count;i++) {
        const t=i/(count-1),flutter=wingMove*secondary*(.045*Math.sin(phase*.8-t*3-section)+.065*a('high')*Math.sin(t*Math.PI))
        const length=[1.05,1.85,2.7][section]!+[.65,.75,.15][section]!*t
        const m0=Math.tan(-base[section]!*.5),m1=Math.tan((base[section+1]??0)*.5)
        const curveY=((t*t*t-2*t*t+t)*m0+(t*t*t-t*t)*m1)*1.50
        const u=(section+t)/3,restAngle=base.slice(0,section+1).reduce((sum,angle)=>sum+angle,0)
        const fanAngle=wing.side<0?.40+2.15*Math.pow(u,.90):.38+1.55*Math.pow(u,.85)
        this.dummy.position.set(t*1.50,curveY,.02-t*.07)
        this.dummy.rotation.set(flutter,wingMove*.05*Math.sin(phase*.5+i),fanAngle-restAngle+flutter)
        this.dummy.scale.set([.34,.48,.56][section]!,length*(.88+spread*.12),.65);this.dummy.updateMatrix();blades.setMatrixAt(i,this.dummy.matrix)
        this.dummy.position.y+=.07;this.dummy.position.z+=.10;this.dummy.rotation.z-=.20;this.dummy.scale.set(.25,length*.43,.72);this.dummy.updateMatrix();coverts.setMatrixAt(i,this.dummy.matrix)
      }
      blades.instanceMatrix.needsUpdate=coverts.instanceMatrix.needsUpdate=true
    }
    for(const leg of this.legs){leg.hip.rotation.set(jointMove*.035*Math.sin(phase*.24+leg.side),0,-leg.side*.075+jointMove*leg.side*.015*cue.fragment);leg.knee.rotation.x=.035+jointMove*.04*bass}
    this.halo.scale.setScalar(p.n('halo-scale',1,.6,1.4));this.halo.rotation.set(1.50+move*.04*Math.sin(phase*.12),-.12,-.24+move*n('halo-rotation',.35)*.15*Math.sin(phase*.12))
    const tint=(c:Three.Color,key:Parameters<ArcAngelPerformance['color']>[0])=>{const value=p.color(key);c.setRGB(value[0]!,value[1]!,value[2]!,this.lib.THREE.SRGBColorSpace)}
    tint(this.body.color,'body');tint(this.plumage.color,'body');this.plumage.color.multiplyScalar(.27);tint(this.trim.color,'accent');tint(this.haloMaterial.emissive,'accent');tint(this.haloMaterial.color,'accent');tint(this.rimColor.value,'accent')
    this.rimGain.value=gain*n('selective-light',.7)*(1+.2*a('high'));this.haloMaterial.emissiveIntensity=gain*(2.4+.45*cue.conduit+.6*build+clamp01(drop+a('kick'))*n('flash-accents',.45))
  }

  inspect(){return{provenance:'original-procedural',armRigs:this.arms.length,wingRigs:this.wings.length,wingJoints:this.wings.reduce((sum,w)=>sum+w.joints.length,0),featherCount:this.wings.reduce((sum,w)=>sum+w.feathers.reduce((n,f)=>n+f.count,0),0),clipGroups:0}}
  dispose(){if(this.disposed)return;this.disposed=true;this.root.traverse(o=>{if((o as Three.InstancedMesh).isInstancedMesh)(o as Three.InstancedMesh).dispose()});for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.removeFromParent()}
}
