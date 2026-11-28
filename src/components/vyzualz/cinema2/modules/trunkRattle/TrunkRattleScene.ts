import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendTrunkRattleCue, clamp01, TRUNK_RATTLE_DRIVERS, TRUNK_RATTLE_ROUTES, trunkRattleExcursion } from './TrunkRattleDomain'
import type { TrunkRattlePerformance } from './TrunkRattlePerformance'

const TAU=Math.PI*2
const SEGMENTS=8
type Glow=Three.MeshStandardMaterial
type Driver={root:Three.Group;cone:Three.Group;radius:number;x:number;y:number;rings:Glow[];warnings:Glow;light:Three.PointLight}
type Route={x:number;y:number;segments:Glow[];lane:number}
/** How far each driver stands off the wall (world units toward the camera), so the bank reads as layered relief rather than a flat
 * plane: the hero pair and the small centre tweeter stand proud, the outer and upper drivers sit back. */
export const TRUNK_RATTLE_DRIVER_DEPTH=[-.25,.5,.35,.7,1.1,2.0,1.6,1.3,.2,.9,-.1,1.0] as const
/** Front face of the wall trusses: mounting sleeves run from here to each driver's back. */
const WALL_FRONT=-1.0
/** Raised drivers are placed along the camera's sight line and shrunk by the same perspective, so the authored composition is unchanged from the
 * front while the depth shows in overlap, cast shadows and parallax as the camera moves. */
const CAMERA_Z=10.6
export function trunkRattleDriverPlacement(x:number,y:number,r:number,depth:number){const k=(CAMERA_Z-depth)/CAMERA_Z;return {x:x*k,y:y*k,z:depth,r:r*k}}
/** Native 3D content; the shared bridge owns the renderer, camera, output and depth. */
export class TrunkRattleScene {
  private readonly geometries=new Set<Three.BufferGeometry>()
  private readonly materials=new Set<Three.Material>()
  private readonly textures=new Set<Three.Texture>()
  private readonly instances=new Set<Three.InstancedMesh>()
  private readonly drivers:Driver[]=[]
  private readonly routes:Route[]=[]
  private readonly metal:Glow
  private readonly coneMat:Glow
  private readonly trim:Glow
  private readonly back:Glow
  private disposed=false
  private maxExcursion=0
  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D){
    const T=lib.THREE
    const material=(color:number,metalness:number,roughness:number)=>this.mat(new T.MeshStandardMaterial({color,metalness,roughness}))
    this.metal=material(0x45474b,.68,.43);this.trim=material(0x777b83,.74,.32)
    this.coneMat=this.mat(new T.MeshPhysicalMaterial({color:0x151619,metalness:0,roughness:.93,specularIntensity:.22,vertexColors:true}))
    this.back=material(0x08090b,.23,.83)
    const rubber=material(0x08090a,0,.86),boltMat=material(0x3b3d41,.7,.37),recess=material(0x050608,.25,.76),wire=material(0x17191c,.25,.64)
    const edge=material(0x46484c,.68,.34),gasket=material(0x101113,.35,.62)
    // Small deterministic, mipmapped relief maps; no external assets, DOM canvas or image dependencies.
    const relief=(braid:boolean)=>{
      const n=128,bytes=new Uint8Array(n*n*4)
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const i=(y*n+x)*4,u=x/n,v=y/n
        const a=Math.sin(TAU*(braid?8*(u+v):16*u)),b=Math.sin(TAU*(braid?8*(u-v):16*v))
        const noise=((Math.imul(x+1,374761393)^Math.imul(y+1,668265263))>>>0)%31-15
        const value=Math.round(160+31*a+27*b+18*a*b+noise)
        bytes[i]=bytes[i+1]=bytes[i+2]=Math.max(0,Math.min(255,value));bytes[i+3]=255
      }
      const texture=new T.DataTexture(bytes,n,n,T.RGBAFormat,T.UnsignedByteType)
      texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
      texture.generateMipmaps=true;texture.needsUpdate=true;this.textures.add(texture);return texture
    }
    const fabric=relief(false),braid=relief(true)
    fabric.name='trunk-rattle-cone-weave';braid.name='trunk-rattle-cable-braid';this.coneMat.name='trunk-rattle-matte-diaphragm';wire.name='trunk-rattle-braided-hose';this.metal.name='trunk-rattle-gunmetal';this.trim.name='trunk-rattle-machined-edge'
    this.coneMat.bumpMap=fabric;this.coneMat.bumpScale=.010
    this.coneMat.map=fabric;wire.bumpMap=braid;wire.bumpScale=.026;wire.map=braid
    const sleeve=this.geo(new T.CylinderGeometry(1,1,1,40,1,true).rotateX(Math.PI/2)),flange=this.geo(new T.CylinderGeometry(1,1,1,40).rotateX(Math.PI/2))
    const box=this.geo(new T.BoxGeometry(1,1,1)),bolt=this.geo(new T.CylinderGeometry(1,1,1,18)),hex=this.geo(new T.CylinderGeometry(1,1,1,6))
    const torus=this.geo(new T.TorusGeometry(1,.023,10,96)),surround=this.geo(new T.TorusGeometry(.782,.054,16,112))
    const panel=(parent:Three.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:Three.Material,angle=0)=>{const m=new T.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=angle;parent.add(m);return m}
    const ring=(parent:Three.Object3D,r:number,z:number,mat:Three.Material)=>{const m=new T.Mesh(torus,mat);m.scale.set(r,r,r);m.position.z=z;parent.add(m);return m}
    const mesh=(parent:Three.Object3D,g:Three.BufferGeometry,mat:Three.Material,z=0,angle=0)=>{const m=new T.Mesh(g,mat);m.position.z=z;m.rotation.z=angle;parent.add(m);return m}
    const glow=()=>this.mat(new T.MeshStandardMaterial({color:0x160500,emissive:0xff6506,emissiveIntensity:1.4,roughness:.55,metalness:0}))
    const lathe=(points:readonly (readonly [number,number])[])=>{const g=this.geo(new T.LatheGeometry([...points].reverse().map(([r,z])=>new T.Vector2(r,z)),112));g.rotateX(Math.PI/2);return g}
    // True concave cone: broad deep dish, smooth paper valleys and a lower, separate dust cap.
    const profile:[number,number][]=[[0,-.20],[.24,-.20],[.30,-.19]]
    for(let j=0;j<=70;j++){
      const t=j/70,r=.305+t*.455
      profile.push([r,-.19+.255*Math.pow(t,1.22)+.0075*Math.sin(TAU*12*t)])
    }
    profile.push([.775,.072],[.79,.068]);const coneGeo=lathe(profile)
    const capProfile:[number,number][]=[]
    for(let j=0;j<=24;j++){const t=j/24;capProfile.push([t*.294,-.197+.105*Math.sqrt(Math.max(0,1-t*t))])}
    const capGeo=lathe(capProfile)
    // The texture is planar across the cone (no pinching at the center); baked radial attenuation supplies contact shadow.
    for(const [g,isCap] of [[coneGeo,false],[capGeo,true]] as const){
      const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),colors=new Float32Array(pos.count*3)
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y)
        uv.setXY(i,x*4.5,y*4.5)
        const shade=isCap?.82-.38*Math.pow(r/.294,4):.52+.43*Math.sin(Math.PI*Math.max(0,Math.min(1,(r-.30)/.49)))
        colors[i*3]=colors[i*3+1]=colors[i*3+2]=shade
      }
      uv.needsUpdate=true;g.setAttribute('color',new T.BufferAttribute(colors,3))
    }
    const housingGeo=lathe([[.775,.065],[.80,.16],[.86,.18],[.92,.145],[.98,.10],[1.015,.045],[1.035,-.10],[1.035,-.29],[.98,-.40],[.78,-.40]])
    const socketGeo=lathe([[.795,.102],[.83,.136],[.88,.12],[.92,.088],[.98,.065],[.99,.014]])
    // Bevelled curved armor, not a continuous chrome ring. Each piece has a dark pocket under its face.
    const sector=(inner:number,outer:number,span:number,depth:number,bevel:number)=>{
      const s=new T.Shape(),a=-span/2,b=span/2
      s.moveTo(inner*Math.cos(a),inner*Math.sin(a));s.lineTo(outer*Math.cos(a),outer*Math.sin(a))
      s.absarc(0,0,outer,a,b,false);s.lineTo(inner*Math.cos(b),inner*Math.sin(b));s.absarc(0,0,inner,b,a,true);s.closePath()
      return this.geo(new T.ExtrudeGeometry(s,{depth,steps:1,curveSegments:16,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2}))
    }
    const armor=[sector(.947,1.025,.43,.055,.009),sector(.944,1.025,.59,.065,.009),sector(.947,1.035,.29,.065,.009)]
    const pocket=sector(.874,.950,.65,.012,.006)
    const ledArcs=[.45,.30,.50].map(span=>this.geo(new T.TorusGeometry(.913,.012,8,20,span)))
    const ledBacking=[.45,.30,.50].map(span=>this.geo(new T.TorusGeometry(.913,.026,8,20,span+.04)))
    const fastener=(parent:Three.Object3D,x:number,y:number,z:number,r:number)=>{
      for(const [g,mat,rad,depth,offset] of [[bolt,recess,r*1.28,.013,0],[bolt,boltMat,r,.022,.010],[hex,recess,r*.51,.007,.024]] as const){
        const m=new T.Mesh(g,mat);m.rotation.x=Math.PI/2;m.position.set(x,y,z+offset);m.scale.set(rad,depth,rad);parent.add(m)
      }
    }
    // Deep black backing, sparse load-bearing trusses and machinery rather than a luminous tile grid.
    panel(root,0,0,-1.65,36,24,.55,this.back)
    for(let i=-7;i<=7;i++){
      const x=i*1.48
      panel(root,x,0,-1.17,.15,19,.24,gasket,.0)
      for(let j=-4;j<=4;j++){
        const y=j*1.72+(i%2)*.55,angle=(i+j)%2?.76:-.76
        panel(root,x,y,-1.12,1.90,.27,.24,this.metal,angle)
        panel(root,x,y,-.97,1.66,.095,.075,recess,angle)
      }
    }
    for(const [x,y,w,h] of [[-6.55,-1.0,.65,1.8],[-.30,-1.78,.85,1.60],[6.65,-1.66,.65,1.72],[-1.75,2.06,.75,.92]] as const){
      panel(root,x,y,-.66,w,h,.34,gasket);panel(root,x,y,-.46,w*.70,h*.87,.13,this.metal)
      panel(root,x,y,-.37,w*.42,h*.75,.10,recess)
      for(let k=0;k<5;k++)panel(root,x,y+(k-2)*h*.11,-.30,w*.37,.048,.07,edge)
    }
    // Driver geometry is shared; each of the eight banks remains independently choreographed.
    TRUNK_RATTLE_DRIVERS.forEach(([authoredX,authoredY,authoredR],i)=>{
      const {x,y,r}=trunkRattleDriverPlacement(authoredX,authoredY,authoredR,TRUNK_RATTLE_DRIVER_DEPTH[i]!)
      const holder=new T.Group();holder.name=`trunk-rattle-driver-${i}`
      // The partially occluded upper/edge speakers are physically behind the hero pair.
      holder.position.set(x,y,TRUNK_RATTLE_DRIVER_DEPTH[i]!);holder.scale.setScalar(r);root.add(holder)
      mesh(holder,housingGeo,this.metal);mesh(holder,socketGeo,gasket)
      // Mounting sleeve from the wall to the housing's back, with a wall flange and two clamp collars, so raised drivers stand on real hardware.
      const reach=(TRUNK_RATTLE_DRIVER_DEPTH[i]!-WALL_FRONT)/r-.40
      if(reach>.05){
        const back=-.40,wall=back-reach,part=(g:Three.BufferGeometry,mat:Three.Material,rad:number,len:number,z:number)=>{const m=new T.Mesh(g,mat);m.scale.set(rad,rad,len);m.position.z=z;holder.add(m)}
        part(sleeve,this.metal,.6,reach,back-reach/2);part(flange,gasket,.82,.08,wall+.04);part(flange,this.trim,.66,.05,back-reach*.3);part(flange,this.trim,.66,.05,back-reach*.7)
      }
      ring(holder,1.012,-.085,gasket);ring(holder,.858,.095,recess)
      const susp=new T.Mesh(surround,rubber);susp.position.z=.046;holder.add(susp)
      const cone=new T.Group();cone.name='trunk-rattle-diaphragm';holder.add(cone);cone.add(new T.Mesh(coneGeo,this.coneMat),new T.Mesh(capGeo,this.coneMat))
      const rings:Glow[]=[],warning=glow();warning.name=`trunk-rattle-warning-${i}`
      for(let j=0;j<SEGMENTS;j++){
        const a=j*TAU/SEGMENTS+.11*(i%3),m=glow(),variant=(j+i)%3;m.name=`trunk-rattle-ring-${i}-${j}`;rings.push(m)
        mesh(holder,pocket,recess,.143,a)
        const span=[.45,.30,.50][variant]!
        const ledAngle=a-span*.5+.025
        mesh(holder,ledBacking[variant]!,gasket,.170,ledAngle-.02)
        mesh(holder,ledArcs[variant]!,m,.184,ledAngle)
        // Offset each armor plate from the LED center, leaving a visible recessed black channel.
        const armorAngle=a+TAU/SEGMENTS*.43
        mesh(holder,armor[variant]!,j%3===0?this.trim:this.metal,.132,armorAngle)
        const bracket=new T.Group();bracket.rotation.z=armorAngle;holder.add(bracket)
        panel(bracket,.984,0,.066,.15,.20,.18,this.metal)
        panel(bracket,1.035,0,-.025,.095,.13,.12,gasket)
        fastener(bracket,.965,0,.218,.036)
        if(j%2===0){
          const vent=new T.Group();vent.rotation.z=a-.26;holder.add(vent)
          panel(vent,.975,0,.116,.10,.20,.07,recess)
          for(let row=0;row<5;row++)for(let col=0;col<2;col++){
            panel(vent,.952+col*.043,(row-2)*.032,.157,.022,.022,.008,warning,(row%2)*.55)
          }
          for(let k=0;k<3;k++)panel(bracket,1.038,(k-1)*.043,.052,.024,.025,.018,warning,-.28)
        }
      }
      // Fold the static bracket/vent transforms into the holder so their bolts, panels
      // and warning lamps can instance together. The moving cone remains its own group.
      for(const group of [...holder.children])if((group as Three.Group).isGroup&&group!==cone){
        group.updateMatrix()
        for(const child of [...group.children]){
          child.updateMatrix();child.matrix.premultiply(group.matrix)
          child.matrix.decompose(child.position,child.quaternion,child.scale);holder.add(child)
        }
        holder.remove(group)
      }
      // Local orange spill is a small pool, not an additional front-facing floodlight.
      const light=new T.PointLight(0xff5b06,0,Math.min(2.2,r*1.10),2)
      light.position.set(x+r*.82,y+r*.40,holder.position.z+r*.25+.12);root.add(light)
      this.drivers.push({root:holder,cone,radius:r,x,y,rings,warnings:warning,light})
    })
    // The vertical junction indicators use the existing warning banks; they pulse with
    // vocal/mid and phrase events, rather than being a permanently lit backdrop.
    for(const [x,y,index] of [[-6.55,-1.0,0],[-.30,-1.78,5],[6.65,-1.66,6],[-1.75,2.06,2]] as const){
      const warning=this.drivers[index]!.warnings
      panel(root,x,y,-.274,.12,.66,.035,recess)
      for(let k=0;k<4;k++)panel(root,x,y+(k-1.5)*.15,-.248,.074,.072,.025,warning)
    }
    // Parallel braided hoses with real steel compression collars. Behind the faces, they emerge through irregular gaps.
    const bend=[.38,.65,-.55,.23,-.24,.35,.30,-.35,.63,-.52,.32,.28]
    TRUNK_RATTLE_ROUTES.forEach(([a,b],lane)=>{
      const place=(i:number)=>{const [x,y,r]=TRUNK_RATTLE_DRIVERS[i]!;return trunkRattleDriverPlacement(x,y,r,TRUNK_RATTLE_DRIVER_DEPTH[i]!)}
      const {x:ax,y:ay,r:ar}=place(a),{x:bx,y:by,r:br}=place(b)
      const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),ux=dx/d,uy=dy/d
      // Hoses plug into the mounting sleeve of a raised driver, part way up from the wall.
      const za=TRUNK_RATTLE_DRIVER_DEPTH[a]!,zb=TRUNK_RATTLE_DRIVER_DEPTH[b]!,raised=(z:number,r:number)=>z-.40*r>WALL_FRONT+.3
      const plug=(z:number,r:number)=>raised(z,r)?{k:.6,z:Math.max(WALL_FRONT+.2,z-.40*r-.35)}:{k:.79,z:-.43}
      const pa=plug(za,ar),pb=plug(zb,br)
      const start=new T.Vector3(ax+ux*ar*pa.k,ay+uy*ar*pa.k,pa.z),end=new T.Vector3(bx-ux*br*pb.k,by-uy*br*pb.k,pb.z)
      const mid=start.clone().lerp(end,.5);mid.x-=uy*bend[lane]!;mid.y+=ux*bend[lane]!;mid.z=Math.min(-.25,Math.max(start.z,end.z)-.1)
      // Three foreground routes bow through the reference's open channels instead of
      // taking the shortest path underneath two nearly touching driver housings.
      if(lane===1){start.set(-4.03,1.75,-.29);mid.set(-3.55,2.83,-.20);end.set(-1.89,2.79,-.30)}
      if(lane===2){start.set(2.33,2.90,-.35);mid.set(4.50,3.57,-.24);end.set(5.15,3.10,-.34)}
      if(lane===8){start.set(-4.31,-3.28,-.31);mid.set(-2.91,-2.94,-.21);end.set(-1.74,-3.36,-.31)}
      const routeDirection=end.clone().sub(start).normalize(),offsetX=-routeDirection.y,offsetY=routeDirection.x
      const thickness=.081+(lane%3)*.018,segments:Glow[]=[]
      const count=lane%4===1?3:2
      for(let strand=0;strand<count;strand++){
        const offset=(strand-(count-1)/2)*thickness*2.25
        const shift=new T.Vector3(offsetX*offset,offsetY*offset,0)
        const curve=new T.QuadraticBezierCurve3(start.clone().add(shift),mid.clone().add(shift),end.clone().add(shift))
        const g=this.geo(new T.TubeGeometry(curve,32,thickness,12,false)),uv=g.getAttribute('uv')
        for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*Math.max(1,curve.getLength()*2.5),uv.getY(k)*2)
        uv.needsUpdate=true;root.add(new T.Mesh(g,wire))
        for(const t of [.12,.49,.88]){
          const pt=curve.getPoint(t),tangent=curve.getTangent(t).normalize()
          for(const [rad,length,mat,delta] of [[1.20,.16,this.trim,0],[1.28,.037,edge,-.075],[1.28,.037,edge,.075]] as const){
            const collar=new T.Mesh(bolt,mat);collar.scale.set(thickness*rad,length,thickness*rad)
            collar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tangent);collar.position.copy(pt).addScaledVector(tangent,delta);root.add(collar)
          }
        }
        if(strand!==0)continue
        for(let k=0;k<8;k++){
          const t=(k+.5)/8,pt=curve.getPoint(t),tangent=curve.getTangent(t).normalize(),m=glow();m.name=`trunk-rattle-cable-${lane}-${k}`;segments.push(m)
          // The energy runs as small inset dashes alongside the cable, leaving most of the braid black.
          const stripe=panel(root,pt.x-tangent.y*thickness*.75,pt.y+tangent.x*thickness*.75,pt.z+thickness*.72,Math.max(.045,curve.getLength()/13),.026,.025,m,Math.atan2(tangent.y,tangent.x))
          stripe.renderOrder=1
        }
      }
      this.routes.push({x:mid.x,y:mid.y,segments,lane})
    })
    // Batch all repeated static geometry by both geometry and material, within its moving parent.
    const batch=(parent:Three.Object3D)=>{
      for(const child of [...parent.children])if((child as Three.Group).isGroup)batch(child)
      const groups=new Map<Three.BufferGeometry,Map<Three.Material,Three.Mesh[]>>()
      for(const child of [...parent.children]){
        const m=child as Three.Mesh
        if(!m.isMesh||Array.isArray(m.material))continue
        let byMaterial=groups.get(m.geometry);if(!byMaterial){byMaterial=new Map();groups.set(m.geometry,byMaterial)}
        const list=byMaterial.get(m.material)??[];list.push(m);byMaterial.set(m.material,list)
      }
      for(const [geometry,byMaterial] of groups)for(const [mat,meshes] of byMaterial)if(meshes.length>1){
        const inst=new T.InstancedMesh(geometry,mat,meshes.length)
        meshes.forEach((m,i)=>{m.updateMatrix();inst.setMatrixAt(i,m.matrix);parent.remove(m)})
        inst.instanceMatrix.needsUpdate=true;this.instances.add(inst);parent.add(inst)
      }
    };batch(root)
    // Real cast shadows from the preset's shadow key: every solid part casts and receives; the LEDs only receive.
    root.traverse(o=>{const m=o as Three.Mesh;if(!m.isMesh)return;const lit=(m.material as Three.MeshStandardMaterial).emissiveIntensity>0&&(m.material as Three.MeshStandardMaterial).emissive?.getHex()!==0;m.castShadow=!lit;m.receiveShadow=true})
  }
  private geo<T extends Three.BufferGeometry>(g:T):T{this.geometries.add(g);return g}
  private mat<T extends Three.Material>(m:T):T{this.materials.add(m);return m}
  apply(p:TrunkRattlePerformance,quality:string){
    if(this.disposed)return
    const color=(m:Three.Color,k:Parameters<TrunkRattlePerformance['color']>[0])=>{const c=p.color(k);m.setRGB(c[0]??0,c[1]??0,c[2]??0)}
    // Palette values used as linear radiance were turning dark chassis swatches into silver.
    const structural=p.color('structural'),T=this.lib.THREE
    this.metal.color.setRGB(structural[0]??0,structural[1]??0,structural[2]??0,T.SRGBColorSpace)
    this.trim.color.copy(this.metal.color).multiplyScalar(2.15)
    // Retain the existing saved cone swatch, but calibrate it as matte black diaphragm albedo.
    color(this.coneMat.color,'cone');this.coneMat.color.multiplyScalar(.40)
    const response=p.response,a=(key:string)=>clamp01(response[key]??0),master=p.n('intensity',.78),safety=p.safety,phase=p.phase,weights=p.weights
    const flash=p.n('flash-accents',.2),silence=1-.8*a('silence'),lightLimit=quality==='low'?2:quality==='medium'?4:6
    const ringPhase=p.ringPhase,routePhase=p.routePhase
    this.maxExcursion=0
    this.drivers.forEach((d,i)=>{
      const cue=blendTrunkRattleCue(weights,phase,d.x,d.y,0,i),small=d.radius<1
      const amount=p.n(small?'tweeter-excursion':'cone-excursion',.7)
      const excursion=trunkRattleExcursion(d.radius,phase+i*.075,cue.driver,response,amount,safety)
      d.cone.position.z=excursion/d.radius;d.cone.scale.z=1+excursion/d.radius*.35
      this.maxExcursion=Math.max(this.maxExcursion,Math.abs(excursion))
      const rattle=p.n('chassis-rattle',.65)*safety*(a('bass')*.55+a('kick')*.35+a('drop')*.1)*cue.driver
      d.root.position.x=d.x+Math.sin(phase*TAU*2+i)*.035*rattle;d.root.position.y=d.y+Math.cos(phase*TAU*2+i*.7)*.025*rattle;d.root.rotation.z=Math.sin(phase*TAU+i)*.014*rattle
      const audio=small?.58*a('high')+.25*a('air')+.17*a('snare'):.42*a('sub')+.31*a('bass')+.27*a('kick')
      let sum=0
      d.rings.forEach((m,j)=>{
        const c=blendTrunkRattleCue(weights,ringPhase,d.x,d.y,j/SEGMENTS,i)
        const front=Math.exp(-((Math.hypot(d.x,d.y)/8-(1-a('drop')))**2)/.035)
        const accent=flash*(.45*a('beat')+.42*a('downbeat')+.65*a('drop'))+1.4*a('drop')*front
        const level=master*silence*p.n('ring-light',.8)*(.36+3.6*c.ring*(.75+audio)+1.45*a('build')*c.ring+accent)
        color(m.emissive,'primary');m.color.copy(m.emissive).multiplyScalar(.065);m.emissiveIntensity=Math.min(5.5,level);sum+=m.emissiveIntensity
      })
      color(d.warnings.emissive,'accent');d.warnings.color.copy(d.warnings.emissive).multiplyScalar(.08)
      d.warnings.emissiveIntensity=master*silence*p.n('chassis-light',.68)*(.16+cue.chassis*(1.9+.85*a('mid')+.6*a('vocal'))+.65*a('phrase')+.4*a('bar')+.4*a('section')+.55*flash*a('snare'))
      // Fixed budget; only the largest visible drivers cast local illumination. No shadows or light allocation per frame.
      const rank=[6,4,2,0,3,8,9,10,1,5,7,11].indexOf(i)
      d.light.visible=rank<lightLimit&&p.n('selective-light',.78)>0
      color(d.light.color,'primary');d.light.intensity=d.light.visible?sum/SEGMENTS*p.n('selective-light',.78)*1.75:0
    })
    this.routes.forEach(route=>route.segments.forEach((m,j)=>{
      const c=blendTrunkRattleCue(weights,routePhase,route.x,route.y,j/route.segments.length,route.lane)
      color(m.emissive,'secondary');m.color.copy(m.emissive).multiplyScalar(.07)
      m.emissiveIntensity=master*silence*p.n('cable-light',.82)*(.09+c.route*(1.9+1.1*a('energy')+.65*a('build')+.4*a('impact'))+.65*flash*a('drop')+1.15*a('drop')*Math.exp(-((j/route.segments.length-(1-a('drop')))**2)/.035))
    }))
  }
  // The bridge measures the actual attached mesh buffers; no duplicated geometry accounting.
  estimateGpuBytes(){return 0}
  inspect(){return {driverCount:this.drivers.length,ringSegments:this.drivers.length*SEGMENTS,routeCount:this.routes.length,maxExcursion:this.maxExcursion,activeLocalLights:this.drivers.filter(d=>d.light.visible).length}}
  dispose(){if(this.disposed)return;this.disposed=true;for(const instance of this.instances)instance.dispose();this.instances.clear();for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose();this.textures.clear();this.root.clear();this.geometries.clear();this.materials.clear()}
}
