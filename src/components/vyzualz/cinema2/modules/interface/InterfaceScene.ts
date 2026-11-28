import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendInterfaceCue, clamp01, interfaceNeckWeight } from './InterfaceDomain'
import type { InterfacePerformance } from './InterfacePerformance'

const TAU=Math.PI*2, SCALE=4.65, CENTER=.25, Z=.38, N=48, R=10
const smooth=(x:number)=>{const t=clamp01(x);return t*t*(3-2*t)}
const gaussian=(x:number,y:number,sx:number,sy:number)=>Math.exp(-((x/sx)**2+(y/sy)**2))
type Glow=Three.MeshStandardMaterial
type Hose={side:number;lane:number;anchor:Three.Vector3;end:Three.Vector3;body:Three.BufferGeometry;stripe:Three.BufferGeometry;collar:Three.Group;glow:Glow;light:Three.PointLight}

/** Scene content only; shared bridge owns rendering, camera, HDR, depth, and lifecycle. */
export class InterfaceScene {
  private readonly geos=new Set<Three.BufferGeometry>()
  private readonly mats=new Set<Three.Material>()
  private readonly wallLights:Glow[]=[]
  private readonly ringLights:Glow[]=[]
  private readonly ring:Three.Group
  private readonly hoses:Hose[]=[]
  private readonly eyes:{group:Three.Group;optic:Three.Mesh;mat:Glow;anchor:Three.Vector3}[]=[]
  private readonly bodyMat:Glow
  private readonly wallMat:Glow
  private readonly trim:Glow
  private readonly headGeo:Three.BufferGeometry
  private readonly original:Float32Array
  private readonly originalNormals:Float32Array
  private readonly weights:Float32Array
  private readonly jaw:Float32Array
  private readonly brow:Float32Array
  private readonly pivot:Three.Vector3
  private readonly rotation:Three.Quaternion
  private readonly euler:Three.Euler
  private readonly temp:Three.Vector3
  private readonly norm:Three.Vector3
  private readonly xAxis:Three.Vector3
  private readonly ringBolt:Three.InstancedMesh
  private readonly forehead:Glow[]=[]
  private readonly stripeMat:Three.MeshBasicMaterial
  private readonly ringMount:Three.Group
  private lastYaw=NaN;private lastPitch=NaN;private lastRoll=NaN;private lastExpression=NaN;private disposed=false
  private ringAngle=0;private readonly flowPhases=new Float64Array(6);private lastPhase=0;private lastEpoch=-1
  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,model:Three.Object3D){
    const T=lib.THREE
    this.pivot=new T.Vector3(0,(.02-CENTER)*SCALE,Z);this.rotation=new T.Quaternion();this.euler=new T.Euler(0,0,0,'YXZ');this.temp=new T.Vector3();this.norm=new T.Vector3();this.xAxis=new T.Vector3(0,1,0)
    this.wallMat=this.own(new T.MeshStandardMaterial({color:0x2a2d34,metalness:.68,roughness:.46}))
    this.trim=this.own(new T.MeshStandardMaterial({color:0x50545e,metalness:.86,roughness:.27}))
    const dark=this.own(new T.MeshStandardMaterial({color:0x08090c,metalness:.55,roughness:.55}))
    const rubber=this.own(new T.MeshStandardMaterial({color:0x15171b,metalness:.38,roughness:.31}))
    this.stripeMat=this.own(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
    const box=this.geo(new T.BoxGeometry(1,1,1)), cylinder=this.geo(new T.CylinderGeometry(1,1,1,24)), bolt=this.geo(new T.CylinderGeometry(1,1,1,6)), torus=this.geo(new T.TorusGeometry(1,.045,8,80))
    const panel=(parent:Three.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:Three.Material)=>{const o=new T.Mesh(box,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o}
    const cyl=(parent:Three.Object3D,r:number,h:number,y:number,mat:Three.Material)=>{const o=new T.Mesh(cylinder,mat);o.scale.set(r,h,r);o.position.y=y;parent.add(o);return o}
    const emit=()=>this.own(new T.MeshStandardMaterial({color:0x360302,emissive:0xff0803,emissiveIntensity:1,roughness:.34,metalness:.28}))
    // Continuous backplane extends beyond all safe camera paths, with recessed modular panels and ribs.
    panel(root,0,0,-2.65,27,17,.65,dark)
    const boltPoints:Three.Vector3[]=[]
    for(let col=-6;col<=6;col++){
      const x=col*1.75
      panel(root,x,0,-2.25,1.66,15,.38,this.wallMat)
      panel(root,x-.76,0,-1.99,.08,15,.18,this.trim)
      for(let row=-3;row<=3;row++){
        const y=row*2.04
        panel(root,x,y,-1.99,1.48,1.87,.20,dark)
        const plate=panel(root,x,y,-1.82,1.35,1.67,.20,this.wallMat);plate.rotation.z=(col%2===0?.025:-.025)
        for(const dx of [-.56,.56])for(const dy of [-.70,.70])boltPoints.push(new T.Vector3(x+dx,y+dy,-1.68))
        if((Math.abs(col)+Math.abs(row))%2===0){
          panel(root,x,y,-1.65,.94,.78,.12,dark)
          for(let k=0;k<4;k++)panel(root,x,y-.26+k*.17,-1.54,.82,.075,.12,this.trim)
        } else {
          const m=emit();this.wallLights.push(m)
          for(let k=0;k<3;k++){const bar=panel(root,x,y-.29+k*.29,-1.59,.85,.075,.10,m);bar.rotation.z=col<0?-.45:.45}
        }
      }
      const rail=emit();this.wallLights.push(rail)
      for(let j=-4;j<=4;j++)panel(root,x+.79,j*1.65,-1.62,.065,1.19,.09,rail)
    }
    const dummy=new T.Object3D();const bolts=new T.InstancedMesh(bolt,this.trim,boltPoints.length)
    boltPoints.forEach((p,i)=>{dummy.position.copy(p);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(.055,.075,.055);dummy.updateMatrix();bolts.setMatrixAt(i,dummy.matrix)});root.add(bolts)
    const wallBatches=new Map<Three.Material,Three.Mesh[]>()
    for(const o of [...root.children])if((o as Three.Mesh).isMesh&&(o as Three.Mesh).geometry===box){
      const mesh=o as Three.Mesh,mat=mesh.material as Three.Material
      const list=wallBatches.get(mat)??[];list.push(mesh);wallBatches.set(mat,list)
    }
    for(const [mat,meshes] of wallBatches){
      const batch=new T.InstancedMesh(box,mat,meshes.length)
      meshes.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix);root.remove(m)})
      batch.instanceMatrix.needsUpdate=true;root.add(batch)
    }
    this.ringMount=new T.Group();this.ringMount.position.set(0,.38,-1.22);root.add(this.ringMount)
    this.ring=new T.Group();this.ringMount.add(this.ring)
    for(const radius of [3.35,3.75,4.12]){const o=new T.Mesh(torus,this.trim);o.scale.setScalar(radius);this.ringMount.add(o)}
    this.ringBolt=new T.InstancedMesh(bolt,this.trim,48);this.ringMount.add(this.ringBolt)
    for(let i=0;i<16;i++){
      const a=i*TAU/16,holder=new T.Group();holder.rotation.z=a;this.ring.add(holder)
      panel(holder,0,3.48,0,1.23,.61,.38,this.wallMat);panel(holder,0,3.49,.24,.99,.14,.11,dark)
      const m=emit();this.ringLights.push(m);panel(holder,0,3.49,.33,.88,.074,.09,m)
      panel(holder,0,3.93,-.12,.89,.20,.27,this.trim)
      for(let j=0;j<3;j++){dummy.position.set(Math.sin(a+.09*(j-1))*3.97,Math.cos(a+.09*(j-1))*3.97,.18);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(.074,.08,.074);dummy.updateMatrix();this.ringBolt.setMatrixAt(i*3+j,dummy.matrix)}
    }
    // Preserve the supplied UVs, texture, indices and original mesh; bake only the placement into a private geometry.
    model.updateMatrixWorld(true)
    let source:Three.Mesh|undefined
    model.traverse(o=>{if((o as Three.Mesh).isMesh&&!source)source=o as Three.Mesh})
    if(!source)throw new Error('INTERFACE robot GLB has no mesh')
    const src=source as Three.Mesh
    this.headGeo=this.geo(src.geometry.clone());this.headGeo.applyMatrix4(src.matrixWorld)
    const position=this.headGeo.getAttribute('position') as Three.BufferAttribute,normal=this.headGeo.getAttribute('normal') as Three.BufferAttribute
    this.original=new Float32Array(position.array);this.originalNormals=new Float32Array(normal.array)
    this.weights=new Float32Array(position.count);this.jaw=new Float32Array(position.count);this.brow=new Float32Array(position.count)
    for(let i=0;i<position.count;i++){
      const x=this.original[i*3]!,y=this.original[i*3+1]!,z=this.original[i*3+2]!
      this.weights[i]=interfaceNeckWeight(y)
      this.jaw[i]=gaussian(x,y-.09,.22,.115)*smooth((z-.20)/.28)
      this.brow[i]=gaussian(Math.abs(x)-.155,y-.60,.095,.06)*smooth((z-.28)/.21)
    }
    const originalMat=Array.isArray(src.material)?src.material[0]:src.material
    this.bodyMat=this.own(new T.MeshStandardMaterial({map:(originalMat as Glow)?.map??null,color:0xe0e7f4,metalness:.72,roughness:.29,envMapIntensity:.8}))
    const hero=new T.Mesh(this.headGeo,this.bodyMat);hero.frustumCulled=false;root.add(hero)
    position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
    // Independent optical sensor plates use the original sockets as their anchor, not invented human eyelids.
    for(const side of [-1,1]){
      const group=new T.Group(),anchor=new T.Vector3(side*.155,.515,.485);root.add(group)
      const housing=new T.Mesh(this.geo(new T.SphereGeometry(1,20,12)),dark);housing.scale.set(.31,.145,.11);group.add(housing)
      const mat=emit(),optic=new T.Mesh(this.geo(new T.SphereGeometry(1,20,12)),mat);optic.scale.set(.185,.043,.075);optic.position.z=.09;group.add(optic)
      this.eyes.push({group,optic,mat,anchor})
    }
    // Forehead vent bars follow the same head deformation; mount on the supplied vent plane.
    for(let i=0;i<3;i++)this.forehead.push(emit())
    const foreheadGroup=new T.Group();foreheadGroup.name='interface-forehead';root.add(foreheadGroup)
    this.forehead.forEach((m,i)=>panel(foreheadGroup,0,(i-1)*.085,0,.48,.035,.04,m))
    // Six independently illuminated flexible conduits. Endpoint collars move with the robot and hoses deform to meet them.
    for(const side of [-1,1])for(let lane=0;lane<3;lane++){
      const anchor=new T.Vector3(side*[.36,.36,.24][lane]!,[.65,.37,.05][lane]!,[.03,.06,.12][lane]!)
      const end=new T.Vector3(side*(13+lane*.22),[3.5,.95,-3.75][lane]!, -1.2)
      const body=this.tubeGeometry(false),stripe=this.tubeGeometry(true)
      const mesh=new T.Mesh(body,rubber);mesh.frustumCulled=false;root.add(mesh)
      const trace=new T.Mesh(stripe,this.stripeMat);trace.frustumCulled=false;root.add(trace)
      const collar=new T.Group();root.add(collar)
      cyl(collar,.31,.55,.15,this.trim);cyl(collar,.35,.14,-.1,dark);cyl(collar,.35,.13,.42,this.trim)
      const glow=emit();cyl(collar,.32,.17,.16,glow);cyl(collar,.29,.055,.32,glow)
      for(let j=0;j<6;j++){const notch=panel(collar,0,.31,.32,.06,.10,.07,dark);notch.position.set(Math.sin(j*TAU/6)*.32,.31,Math.cos(j*TAU/6)*.32);notch.rotation.y=j*TAU/6}
      const light=new T.PointLight(0xff1205,0,4,2);root.add(light)
      this.hoses.push({side,lane,anchor,end,body,stripe,collar,glow,light})
    }
    this.applyHead(0,0,0,0)
  }
  private geo<T extends Three.BufferGeometry>(g:T):T{this.geos.add(g);return g}
  private own<T extends Three.Material>(m:T):T{this.mats.add(m);return m}
  private tint(target:Three.Color,p:InterfacePerformance,k:Parameters<InterfacePerformance['color']>[0]){const c=p.color(k);target.setRGB(c[0]!,c[1]!,c[2]!,this.lib.THREE.SRGBColorSpace)}
  private anchor(v:Three.Vector3,out:Three.Vector3){return out.set(v.x*SCALE,(v.y-CENTER)*SCALE,v.z*SCALE+Z).sub(this.pivot).applyQuaternion(this.rotation).add(this.pivot)}
  private applyHead(yaw:number,pitch:number,roll:number,expression:number){
    if(yaw===this.lastYaw&&pitch===this.lastPitch&&roll===this.lastRoll&&expression===this.lastExpression)return
    this.lastYaw=yaw;this.lastPitch=pitch;this.lastRoll=roll;this.lastExpression=expression
    this.rotation.setFromEuler(this.euler.set(pitch,yaw,roll,'YXZ'))
    const pos=this.headGeo.getAttribute('position') as Three.BufferAttribute,norm=this.headGeo.getAttribute('normal') as Three.BufferAttribute
    for(let i=0;i<pos.count;i++){
      const k=i*3,x=this.original[k]!,y=this.original[k+1]!,z=this.original[k+2]!,w=this.weights[i]!
      const px=x*SCALE,py=(y-CENTER)*SCALE-expression*this.jaw[i]!*.105-expression*this.brow[i]!*.045,pz=z*SCALE+Z-expression*this.jaw[i]!*.025
      this.temp.set(px,py,pz).sub(this.pivot).applyQuaternion(this.rotation).add(this.pivot)
      pos.setXYZ(i,px+(this.temp.x-px)*w,py+(this.temp.y-py)*w,pz+(this.temp.z-pz)*w)
      const nx=this.originalNormals[k]!,ny=this.originalNormals[k+1]!,nz=this.originalNormals[k+2]!
      this.norm.set(nx,ny,nz).applyQuaternion(this.rotation);this.norm.set(nx+(this.norm.x-nx)*w,ny+(this.norm.y-ny)*w,nz+(this.norm.z-nz)*w).normalize();norm.setXYZ(i,this.norm.x,this.norm.y,this.norm.z)
    }
    pos.needsUpdate=true;norm.needsUpdate=true
  }
  private tubeGeometry(stripe:boolean){
    const T=this.lib.THREE,geo=this.geo(new T.BufferGeometry()),sides=stripe?3:R,count=(N+1)*(sides+1),indices:number[]=[]
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
    if(stripe)geo.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
    for(let i=0;i<N;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1)}geo.setIndex(indices);return geo
  }
  private hose(h:Hose,p:InterfacePerformance,phase:number,light:number){
    const T=this.lib.THREE,start=this.anchor(h.anchor,new T.Vector3()),out=new T.Vector3(h.side,.03-(h.lane===2?.3:0),0).applyQuaternion(this.rotation).normalize()
    h.collar.position.copy(start);h.collar.quaternion.setFromUnitVectors(this.xAxis,out)
    const a=start.clone().addScaledVector(out,.46),b=a.clone().addScaledVector(out,2.25),c=new T.Vector3(h.side*7,[2.5,.9,-3.2][h.lane]!,-.35),curve=new T.CubicBezierCurve3(a,b,c,h.end)
    const center=new T.Vector3(),tangent=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),color=new T.Color();this.tint(color,p,'primary')
    for(let i=0;i<=N;i++){
      const t=i/N;curve.getPoint(t,center);curve.getTangent(t,tangent).normalize();u.crossVectors(tangent,this.xAxis).normalize();v.crossVectors(tangent,u).normalize()
      const pulse=Math.pow(.5+.5*Math.sin(TAU*(t*3-phase*.24+h.lane*.2)),5),gain=light*(.16+.84*pulse)
      for(const stripe of [false,true]){
        const g=stripe?h.stripe:h.body,sides=stripe?3:R,pa=g.getAttribute('position') as Three.BufferAttribute,no=g.getAttribute('normal') as Three.BufferAttribute,co=g.getAttribute('color') as Three.BufferAttribute|undefined
        for(let j=0;j<=sides;j++){
          const theta=stripe?-.16+j*.105+TAU*t*.36:TAU*j/sides,r=stripe?.199:.19+.012*Math.cos(t*TAU*32),index=i*(sides+1)+j
          this.temp.copy(u).multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta));pa.setXYZ(index,center.x+r*this.temp.x,center.y+r*this.temp.y,center.z+r*this.temp.z);no.setXYZ(index,this.temp.x,this.temp.y,this.temp.z)
          if(co)co.setXYZ(index,color.r*gain*2.2,color.g*gain*2.2,color.b*gain*2.2)
        }
      }
    }
    for(const g of [h.body,h.stripe]){g.getAttribute('position').needsUpdate=true;g.getAttribute('normal').needsUpdate=true;if(g.hasAttribute('color'))g.getAttribute('color').needsUpdate=true}
    this.tint(h.glow.emissive,p,'primary');h.glow.emissiveIntensity=light*2.5;this.tint(h.light.color,p,'primary');h.light.position.copy(start).addScaledVector(out,.25);h.light.position.z+=.65
  }
  apply(p:InterfacePerformance,quality:string){
    if(this.disposed)return
    const n=(k:string,f:number,min=0,max=1)=>p.n(k,f,min,max),a=(k:string)=>p.response[k]??0,phase=p.phase,cue=blendInterfaceCue(p.weights,phase)
    const silence=1-.85*a('silence'),gain=n('intensity',.78)*silence,flash=n('flash-accents',.35),hit=flash*clamp01(.35*a('kick')+.25*a('snare')+.25*a('downbeat')+.55*a('drop')+.2*a('impact')+.1*a('beat'))
    const motion=p.safety*n('head-motion',.7)*(1-.25*a('vocal')),yaw=motion*(.25*cue.yaw+.045*a('phrase')*Math.sin(phase*.5)),pitch=motion*(.15*cue.pitch-.075*a('build')+.05*a('drop')),roll=motion*.055*Math.sin(phase*.33)
    const expression=p.safety*n('expression',.65)*clamp01(cue.expression*.55+.25*a('mid')+.25*a('vocal')+.4*a('snare')+.2*a('section'))
    this.applyHead(yaw,pitch,roll,expression)
    this.tint(this.wallMat.color,p,'structural');this.tint(this.bodyMat.color,p,'body');this.bodyMat.envMapIntensity=n('reflection',.6);this.trim.envMapIntensity=n('reflection',.6)
    for(const e of this.eyes){this.anchor(e.anchor,e.group.position);e.group.quaternion.copy(this.rotation);e.optic.position.x=p.safety*n('eye-motion',.85)*(.095*cue.gaze+.03*Math.sin(phase*.8));e.optic.position.y=p.safety*n('eye-motion',.85)*.035*Math.sin(phase*.43);e.optic.scale.y=.043*(1-.55*expression);this.tint(e.mat.emissive,p,'accent');e.mat.emissiveIntensity=n('eye-light',.8)*gain*(1.1+.7*a('high')+1.3*hit)}
    const f=this.root.getObjectByName('interface-forehead');if(f){this.anchor(new this.lib.THREE.Vector3(0,.80,.475),f.position);f.quaternion.copy(this.rotation)}
    for(const [i,m] of this.forehead.entries()){this.tint(m.emissive,p,'accent');m.emissiveIntensity=gain*n('eye-light',.8)*(.5+1.1*cue.light+.45*a('air')+hit)*(.8+.2*Math.sin(phase*.65+i))}
    const delta=p.epoch===this.lastEpoch?Math.max(0,Math.min(1,phase-this.lastPhase)):0;if(p.epoch!==this.lastEpoch){this.ringAngle=0;this.flowPhases.fill(0)};this.lastEpoch=p.epoch;this.lastPhase=phase
    this.ringAngle=(this.ringAngle+delta*.12*cue.ring*p.safety*n('ring-motion',.55))%TAU;this.ring.rotation.z=this.ringAngle
    for(const [i,m] of this.wallLights.entries()){const q=blendInterfaceCue(p.weights,phase,i%6);this.tint(m.emissive,p,i%4===0?'secondary':'primary');m.emissiveIntensity=gain*n('wall-light',.68)*(.18+1.1*q.bank+.18*a('energy')+.25*a('bar')+.35*a('section')+hit)}
    for(const [i,m] of this.ringLights.entries()){const q=blendInterfaceCue(p.weights,phase,i%6);this.tint(m.emissive,p,'secondary');m.emissiveIntensity=gain*n('wall-light',.68)*(.35+1.25*q.light+.45*a('build')+hit)}
    for(const [i,h] of this.hoses.entries()){
      const q=blendInterfaceCue(p.weights,phase,i),bass=(a('bass')+a('sub'))*.5
      const light=gain*n('tube-light',.82)*(.22+1.2*q.light+.55*bass+.45*a('build')+hit)
      this.flowPhases[i]=(this.flowPhases[i]!+delta*n('tube-flow',.78)*q.flow)%100;this.hose(h,p,this.flowPhases[i]!,light)
      h.light.intensity=(quality==='low'&&h.lane===1?0:1)*n('selective-light',.78)*light*3.4
    }
  }
  inspect(){return {robotVertices:this.headGeo.getAttribute('position').count,conduits:this.hoses.length,optics:this.eyes.length,wallBanks:this.wallLights.length,headYaw:this.lastYaw,headPitch:this.lastPitch,expression:this.lastExpression}}
  dispose(){if(this.disposed)return;this.disposed=true;this.root.traverse(o=>{if((o as Three.InstancedMesh).isInstancedMesh)(o as Three.InstancedMesh).dispose()});for(const g of this.geos)g.dispose();for(const m of this.mats)m.dispose();this.root.clear()}
}
