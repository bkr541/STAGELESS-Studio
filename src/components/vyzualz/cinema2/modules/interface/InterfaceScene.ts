import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendInterfaceCue, clamp01, interfaceNeckWeight } from './InterfaceDomain'
import type { InterfacePerformance } from './InterfacePerformance'

const TAU=Math.PI*2, SCALE=4.65, CENTER=.25, Z=.38, N=48
const smooth=(x:number)=>{const t=clamp01(x);return t*t*(3-2*t)}
const gaussian=(x:number,y:number,sx:number,sy:number)=>Math.exp(-((x/sx)**2+(y/sy)**2))
type Glow=Three.MeshStandardMaterial
/** Emitter gain: the red LEDs run well into HDR so they read as light sources and carry the bloom, not as painted red. */
const GLOW=3.2
/** Rest-space (model units) lip line and jaw hinge measured on interface.glb: the lip slit is at y≈.205, the eye sockets at y≈.465, x≈±.15. */
const JAW_LIP=.215,JAW_HINGE_Y=.38,JAW_HINGE_Z=.02
/** Each conduit is a glass tube with a glowing core and two electric veins inside, paired with a thinner companion tube. */
const SHELL_SIDES=14,TWIN_SIDES=10,CORE_SIDES=8,TWIN_CORE_SIDES=6,VEIN_SIDES=2,COLLAR_LENGTH=.66,TWIN_OFFSET=.36
type Hose={side:number;lane:number;anchor:Three.Vector3;end:Three.Vector3;shell:Three.BufferGeometry;core:Three.BufferGeometry;veins:[Three.BufferGeometry,Three.BufferGeometry];twinShell:Three.BufferGeometry;twinCore:Three.BufferGeometry;collar:Three.Group;sleeve:Three.Group;glow:Glow;light:Three.PointLight}
type TubeLayer={g:Three.BufferGeometry;sides:number;offset:(t:number)=>number;radius:(t:number)=>number;theta:(t:number,j:number)=>number;brightness?:(t:number,pulse:number)=>number}

/** Scene content only; shared bridge owns rendering, camera, HDR, depth, and lifecycle. */
export class InterfaceScene {
  private readonly geos=new Set<Three.BufferGeometry>()
  private readonly mats=new Set<Three.Material>()
  private readonly wallLights:Glow[]=[]
  /** Red light the wall strips cast onto the surrounding metal. */
  private readonly wallSpill:Three.PointLight[]=[]
  private readonly ringLights:Glow[]=[]
  private readonly ring:Three.Group
  private readonly hoses:Hose[]=[]
  private readonly eyes:{group:Three.Group;optic:Three.Mesh;mat:Glow;anchor:Three.Vector3}[]=[]
  private readonly bodyMat:Glow
  private readonly wallMat:Glow
  private readonly trim:Glow
  /** Recess and backplate metal. */
  private readonly dark:Glow
  private wallEnvironmentBound=false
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
  private readonly glassMat:Three.MeshPhysicalMaterial
  private readonly ringMount:Three.Group
  /** Head embedding: armour that turns with the head (ear housings, face seams), the neck column, and their lights. */
  private readonly headRig:Three.Group
  private readonly seamMat:Three.MeshBasicMaterial
  private readonly armourLights:Glow[]=[]
  private readonly neckLights:Glow[]=[]
  private readonly vertebrae:{group:Three.Group;rest:Three.Vector3;weight:number}[]=[]
  private readonly partial:Three.Quaternion
  /** Wall features: glass energy canisters (upper corners) and honeycomb vents (lower corners). */
  private readonly canisterLights:Glow[]=[]
  private readonly filaments:Three.Group[]=[]
  private readonly honeyLights:Glow[]=[]
  private lastYaw=NaN;private lastPitch=NaN;private lastRoll=NaN;private lastExpression=NaN;private disposed=false
  private ringAngle=0;private readonly flowPhases=new Float64Array(6);private lastPhase=0;private lastEpoch=-1
  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,model:Three.Object3D){
    const T=lib.THREE
    this.pivot=new T.Vector3(0,(.02-CENTER)*SCALE,Z);this.rotation=new T.Quaternion();this.euler=new T.Euler(0,0,0,'YXZ');this.temp=new T.Vector3();this.norm=new T.Vector3();this.xAxis=new T.Vector3(0,1,0);this.partial=new T.Quaternion()
    this.wallMat=this.own(new T.MeshStandardMaterial({color:0x2a2d34,metalness:.92,roughness:.3}))
    this.trim=this.own(new T.MeshStandardMaterial({color:0x2c2f36,metalness:.92,roughness:.24}))
    const dark=this.dark=this.own(new T.MeshStandardMaterial({color:0x17191d,metalness:.9,roughness:.4}))
    this.stripeMat=this.own(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
    // Clear, glossy tube wall: the glowing core and veins read through it; it never writes depth so nothing behind it is cut out.
    this.glassMat=this.own(new T.MeshPhysicalMaterial({color:0x3a3f4a,metalness:.15,roughness:.07,clearcoat:1,clearcoatRoughness:.05,transparent:true,opacity:.38,depthWrite:false,envMapIntensity:1.3}))
    const box=this.geo(new T.BoxGeometry(1,1,1)), cylinder=this.geo(new T.CylinderGeometry(1,1,1,24)), bolt=this.geo(new T.CylinderGeometry(1,1,1,6)), torus=this.geo(new T.TorusGeometry(1,.045,8,80))
    const panel=(parent:Three.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:Three.Material)=>{const o=new T.Mesh(box,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o}
    const cyl=(parent:Three.Object3D,r:number,h:number,y:number,mat:Three.Material)=>{const o=new T.Mesh(cylinder,mat);o.scale.set(r,h,r);o.position.y=y;parent.add(o);return o}
    const emit=()=>this.own(new T.MeshStandardMaterial({color:0x120101,emissive:0xff0803,emissiveIntensity:1,roughness:.34,metalness:.28}))
    const dummy=new T.Object3D()
    // ARMOUR WALL: dark gunmetal plates with chamfered corners in staggered heights, each carrying a glowing slanted vent, louvres,
    // twin light slots or a raised plate; light rails between the columns, pipes, glass energy canisters in the upper corners and
    // honeycomb vents in the lower corners.
    panel(root,0,0,-2.65,27,17,.65,dark)
    const plates=new Map<string,Three.BufferGeometry>()
    const chamferGeo=(w:number,h:number,d:number,c:number)=>{
      const key=`${w.toFixed(3)}:${h.toFixed(3)}:${d}:${c}`,cached=plates.get(key);if(cached)return cached
      const hw=w/2,hh=h/2,shape=new T.Shape()
      shape.moveTo(-hw+c,-hh);shape.lineTo(hw-c,-hh);shape.lineTo(hw,-hh+c);shape.lineTo(hw,hh-c);shape.lineTo(hw-c,hh);shape.lineTo(-hw+c,hh);shape.lineTo(-hw,hh-c);shape.lineTo(-hw,-hh+c);shape.closePath()
      const b=Math.min(.03,d/4),g=this.geo(new T.ExtrudeGeometry(shape,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:1,curveSegments:1}).translate(0,0,-d/2+b))
      plates.set(key,g);return g
    }
    const plate=(parent:Three.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:Three.Material,c=.2)=>{const o=new T.Mesh(chamferGeo(w,h,d,c),mat);o.position.set(x,y,z);parent.add(o);return o}
    const hash=(a:number,b:number)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)}
    const boltPoints:Three.Vector3[]=[]
    for(let col=-6;col<=6;col++){
      const x=col*1.75
      panel(root,x,0,-2.25,1.66,17,.38,this.wallMat)
      panel(root,x-.76,0,-1.99,.08,17,.18,this.trim)
      let y=-8.6+hash(col,0)*.9
      for(let k=0;y<8.6;k++){
        const h=[1.55,2.1,2.8][Math.floor(hash(col,k+1)*3)]!,cy=y+h/2,kind=Math.floor(hash(col+7,k+3)*4),inner=Math.min(h-.75,1.6)
        plate(root,x,cy,-1.99,1.5,h-.1,.2,dark,.26)
        plate(root,x,cy,-1.84,1.36,h-.26,.2,this.wallMat,.22)
        for(const dx of [-.55,.55])for(const dy of [-(h/2-.3),h/2-.3])boltPoints.push(new T.Vector3(x+dx,cy+dy,-1.73))
        if(kind===0){
          plate(root,x,cy,-1.72,1.0,inner,.1,dark,.14)
          const m=emit();this.wallLights.push(m);const n=Math.max(3,Math.floor(inner/.3))
          for(let j=0;j<n;j++){const bar=panel(root,x,cy-inner/2+.2+j*(inner-.4)/(n-1),-1.66,.72,.07,.08,m);bar.rotation.z=col<0?-.5:.5}
        } else if(kind===1){
          plate(root,x,cy,-1.72,1.0,inner*.8,.1,dark,.12)
          const n=Math.max(3,Math.floor(inner*.8/.17))
          for(let j=0;j<n;j++)panel(root,x,cy-inner*.4+.1+j*(inner*.8-.2)/(n-1),-1.64,.86,.07,.1,this.trim)
        } else if(kind===2){
          const m=emit();this.wallLights.push(m)
          for(const dx of [-.38,.38]){panel(root,x+dx,cy,-1.7,.16,inner,.08,dark);panel(root,x+dx,cy,-1.66,.07,inner-.12,.06,m)}
          plate(root,x,cy,-1.7,.48,Math.min(.9,inner*.6),.1,this.trim,.1)
        } else {
          plate(root,x,cy,-1.7,1.0,inner,.14,this.wallMat,.18)
          const m=emit();this.wallLights.push(m);panel(root,x,cy-inner/2+.16,-1.62,.5,.06,.05,m)
        }
        y+=h
      }
      const rail=emit();this.wallLights.push(rail)
      for(let j=-5;j<=5;j++)panel(root,x+.79,j*1.6,-1.62,.065,1.15,.09,rail)
    }
    // Vertical pipes on four column seams, with clamps.
    for(const px of [-7.99,-4.49,4.49,7.99]){
      const pipe=new T.Mesh(cylinder,this.trim);pipe.scale.set(.09,17,.09);pipe.position.set(px,0,-1.55);root.add(pipe)
      for(let j=-5;j<=5;j++)panel(root,px,j*1.6+.4,-1.56,.3,.13,.26,dark)
    }
    const bolts=new T.InstancedMesh(bolt,this.trim,boltPoints.length)
    boltPoints.forEach((p,i)=>{dummy.position.copy(p);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(.05,.07,.05);dummy.updateMatrix();bolts.setMatrixAt(i,dummy.matrix)});root.add(bolts)
    // Batch every repeated wall piece (same geometry and material) into one instanced draw.
    const batches=new Map<string,{g:Three.BufferGeometry;m:Three.Material;meshes:Three.Mesh[]}>()
    for(const o of [...root.children]){
      const mesh=o as Three.Mesh;if(!mesh.isMesh||(mesh as Three.InstancedMesh).isInstancedMesh)continue
      const m=mesh.material as Three.Material,key=mesh.geometry.uuid+m.uuid,entry=batches.get(key)??{g:mesh.geometry,m,meshes:[]}
      entry.meshes.push(mesh);batches.set(key,entry)
    }
    for(const {g,m,meshes} of batches.values()){
      if(meshes.length<2)continue
      const batch=new T.InstancedMesh(g,m,meshes.length)
      meshes.forEach((mesh,i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);root.remove(mesh)})
      batch.instanceMatrix.needsUpdate=true;root.add(batch)
    }
    // Glass energy canisters in the upper corners: chrome caps, guard bars, a glowing core and twisting filaments.
    for(const side of [-1,1]){
      const c=new T.Group();c.position.set(side*6.15,3.35,-1.1);root.add(c)
      plate(c,0,0,-.42,1.35,2.5,.18,this.trim,.3)
      for(const y of [-.86,.86]){cyl(c,.5,.24,y,this.trim);cyl(c,.54,.06,y*.84,dark)}
      const core=emit();this.canisterLights.push(core);cyl(c,.15,1.4,0,core)
      const filaments=new T.Group();c.add(filaments);this.filaments.push(filaments)
      for(let j=0;j<3;j++){const f=cyl(filaments,.022,1.36,0,core);f.position.x=Math.cos(j*TAU/3)*.25;f.position.z=Math.sin(j*TAU/3)*.25;f.rotation.z=j%2?.14:-.14}
      cyl(c,.42,1.5,0,this.glassMat).renderOrder=1
      for(let j=0;j<4;j++)panel(c,Math.cos(j*TAU/4+TAU/8)*.47,0,Math.sin(j*TAU/4+TAU/8)*.47,.05,1.5,.05,this.trim)
    }
    // Honeycomb vents in the lower corners: an octagonal chrome frame over hex cells with red light glowing between them.
    const octagon=(r:number)=>{const shape=new T.Shape();for(let j=0;j<8;j++){const a=j*TAU/8+TAU/16,px=Math.cos(a)*r,py=Math.sin(a)*r;if(j)shape.lineTo(px,py);else shape.moveTo(px,py)}shape.closePath();return shape}
    const frameShape=octagon(1.3);frameShape.holes.push(octagon(1.02))
    const frameGeo=this.geo(new T.ExtrudeGeometry(frameShape,{depth:.26,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:1,curveSegments:1}))
    const hexGeo=this.geo(new T.CylinderGeometry(.093,.093,.1,6).rotateX(Math.PI/2)),glowDisc=this.geo(new T.CircleGeometry(1.05,8))
    const cells:[number,number][]=[];for(let r=-7;r<=7;r++)for(let q=-7;q<=7;q++){const cx=q*.2+(r%2?.1:0),cy=r*.173;if(Math.hypot(cx,cy)<.93)cells.push([cx,cy])}
    for(const side of [-1,1]){
      const v=new T.Group();v.position.set(side*6.6,-3.0,-1.6);root.add(v)
      v.add(new T.Mesh(frameGeo,this.trim))
      const glow=emit();this.honeyLights.push(glow);const back=new T.Mesh(glowDisc,glow);back.rotation.z=TAU/16;back.position.z=-.06;v.add(back)
      const hex=new T.InstancedMesh(hexGeo,dark,cells.length);cells.forEach(([cx,cy],i)=>{dummy.position.set(cx,cy,.06);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();hex.setMatrixAt(i,dummy.matrix)});v.add(hex)
    }
    // Red light pools around the canisters, the head and the honeycomb vents, driven with the wall strips.
    for(const [x,y] of [[-6.15,3.35],[6.15,3.35],[-4.4,-.3],[4.4,-.3],[-6.6,-3],[6.6,-3]] as const){const l=new T.PointLight(0xff1205,0,5.5,1.6);l.position.set(x,y,-.6);root.add(l);this.wallSpill.push(l)}
    // ARMOUR RING: sixteen thick chamfered wedge blocks with glowing slots turn between a heavy chrome rim and an inner lip.
    this.ringMount=new T.Group();this.ringMount.position.set(0,.38,-1.22);root.add(this.ringMount)
    this.ring=new T.Group();this.ringMount.add(this.ring)
    for(const radius of [4.5,3.0]){const o=new T.Mesh(torus,this.trim);o.scale.setScalar(radius);this.ringMount.add(o)}
    this.ringBolt=new T.InstancedMesh(bolt,this.trim,48);this.ringMount.add(this.ringBolt)
    const sector=(r1:number,r2:number,span:number)=>{const shape=new T.Shape();for(let j=0;j<=8;j++){const a=Math.PI/2-span/2+span*j/8;if(j)shape.lineTo(Math.cos(a)*r2,Math.sin(a)*r2);else shape.moveTo(Math.cos(a)*r2,Math.sin(a)*r2)}for(let j=8;j>=0;j--){const a=Math.PI/2-span/2+span*j/8;shape.lineTo(Math.cos(a)*r1,Math.sin(a)*r1)}shape.closePath();return shape}
    const span=TAU/16*.86
    const wedgeGeo=this.geo(new T.ExtrudeGeometry(sector(3.12,4.28,span),{depth:.5,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:2,curveSegments:1}).translate(0,0,-.25))
    const grooveGeo=this.geo(new T.ExtrudeGeometry(sector(3.54,3.8,span*.74),{depth:.03,bevelEnabled:false}).translate(0,0,.3))
    const slotGeo=this.geo(new T.ExtrudeGeometry(sector(3.6,3.74,span*.68),{depth:.04,bevelEnabled:false}).translate(0,0,.31))
    for(let i=0;i<16;i++){
      const a=i*TAU/16,holder=new T.Group();holder.rotation.z=a;this.ring.add(holder)
      holder.add(new T.Mesh(wedgeGeo,this.wallMat));holder.add(new T.Mesh(grooveGeo,dark))
      const m=emit();this.ringLights.push(m);holder.add(new T.Mesh(slotGeo,m))
      panel(holder,0,4.06,.33,.46,.1,.05,this.trim);panel(holder,0,3.3,.33,.3,.08,.05,this.trim)
      for(let j=0;j<3;j++){dummy.position.set(Math.sin(a+.09*(j-1))*4.5,Math.cos(a+.09*(j-1))*4.5,.24);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(.075,.08,.075);dummy.updateMatrix();this.ringBolt.setMatrixAt(i*3+j,dummy.matrix)}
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
      // Jaw: everything below the lip line (y≈.205 on the supplied mesh) swings about a hinge at the ears, so the lips part instead of the whole lower face smearing.
      this.jaw[i]=smooth((JAW_LIP-y)/.05)*smooth((y+.04)/.06)*smooth((.31-Math.abs(x))/.1)*smooth((z-.05)/.2)
      this.brow[i]=gaussian(Math.abs(x)-.155,y-.60,.095,.06)*smooth((z-.28)/.21)
    }
    const originalMat=Array.isArray(src.material)?src.material[0]:src.material
    // Satin chrome rather than mirror: softer highlights that also hide the model's flat facets.
    this.bodyMat=this.own(new T.MeshStandardMaterial({map:(originalMat as Glow)?.map??null,color:0xe0e7f4,metalness:.86,roughness:.38,envMapIntensity:.8}))
    const hero=new T.Mesh(this.headGeo,this.bodyMat);hero.frustumCulled=false;root.add(hero)
    position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
    // Independent optical sensor plates use the original sockets as their anchor, not invented human eyelids.
    for(const side of [-1,1]){
      const group=new T.Group(),anchor=new T.Vector3(side*.15,.465,.485);root.add(group)
      const housing=new T.Mesh(this.geo(new T.SphereGeometry(1,20,12)),dark);housing.scale.set(.3,.11,.1);group.add(housing)
      const mat=emit(),optic=new T.Mesh(this.geo(new T.SphereGeometry(1,20,12)),mat);optic.scale.set(.17,.018,.06);optic.position.z=.085;group.add(optic)
      this.eyes.push({group,optic,mat,anchor})
    }
    // Forehead vent bars follow the same head deformation; mount on the supplied vent plane.
    for(let i=0;i<3;i++)this.forehead.push(emit())
    const foreheadGroup=new T.Group();foreheadGroup.name='interface-forehead';root.add(foreheadGroup)
    this.forehead.forEach((m,i)=>panel(foreheadGroup,0,(i-1)*.085,0,.48,.035,.04,m))
    // HEAD EMBEDDING: armour that turns with the head (rest coordinates; applyHead rotates the rig about the neck pivot).
    this.headRig=new T.Group();this.headRig.name='interface-head-armour';root.add(this.headRig)
    const world=(x:number,y:number,z:number)=>new T.Vector3(x*SCALE,(y-CENTER)*SCALE,z*SCALE+Z)
    // Ear housings at the temples; the upper two conduits on each side plug through them.
    const seamRing=this.geo(new T.TorusGeometry(.9,.035,6,64))
    for(const side of [-1,1]){
      const ear=new T.Group();ear.position.copy(world(side*.4,.51,-.04));ear.rotation.z=-side*Math.PI/2;this.headRig.add(ear)
      cyl(ear,1.0,.34,.06,this.wallMat);cyl(ear,1.06,.1,.2,this.trim);cyl(ear,.8,.06,.25,dark)
      const glow=emit();this.armourLights.push(glow)
      const ring=new T.Mesh(seamRing,glow);ring.rotation.x=Math.PI/2;ring.position.y=.27;ear.add(ring)
      for(let j=0;j<10;j++){const b=new T.Mesh(bolt,this.trim);b.scale.set(.045,.06,.045);b.position.set(Math.cos(j*TAU/10)*.98,.27,Math.sin(j*TAU/10)*.98);ear.add(b)}
      cyl(ear,.2,.16,.3,this.trim);cyl(ear,.11,.06,.39,glow)
    }
    // Glowing armour seams traced onto the face surface (forehead plate, face outline, cheek plates, crown line).
    this.seamMat=this.own(new T.MeshBasicMaterial({color:0xff1005,toneMapped:false}))
    this.headGeo.computeBoundingSphere()
    const probe=new T.Mesh(this.headGeo,dark),ray=new T.Raycaster(),down=new T.Vector3(0,0,-1),from=new T.Vector3()
    const surface=(x:number,y:number)=>{ray.set(from.set(x,y,2),down);const h=ray.intersectObject(probe,false)[0];if(!h)return null;return world(x,y,h.point.z).addScaledVector(h.face?.normal??down.clone().negate(),.03)}
    const seams:[number,number][][]=[
      [[-.34,.56],[-.31,.63],[-.21,.67],[-.1,.685],[0,.69],[.1,.685],[.21,.67],[.31,.63],[.34,.56]],
      ...[-1,1].flatMap((s):[number,number][][]=>[
        [[s*.34,.56],[s*.345,.46],[s*.33,.35],[s*.29,.23],[s*.23,.13],[s*.15,.06],[s*.07,.03]],
        [[s*.11,.45],[s*.17,.39],[s*.23,.32],[s*.28,.26]],
      ]),
      [[0,.82],[0,.9],[0,.97]],
    ]
    for(const line of seams){
      const points:Three.Vector3[]=[]
      for(let k=0;k<line.length-1;k++){
        const [x0,y0]=line[k]!,[x1,y1]=line[k+1]!,steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/.035))
        for(let j=0;j<steps;j++){const t=j/steps,v=surface(x0+(x1-x0)*t,y0+(y1-y0)*t);if(v)points.push(v)}
      }
      const [xe,ye]=line[line.length-1]!,last=surface(xe,ye);if(last)points.push(last)
      if(points.length<2)continue
      const seam=new T.Mesh(this.geo(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*3,.03,6,false)),this.seamMat);this.headRig.add(seam)
    }
    // Neck column: glowing vertebrae down the front of the neck, following the neck's partial turn.
    for(let j=0;j<6;j++){
      const y=-.085-j*.05,rest=surface(0,y)??world(0,y,.2),g=new T.Group();g.position.copy(rest);root.add(g)
      panel(g,0,0,-.04,.46,.15,.16,this.trim);panel(g,0,0,.02,.3,.09,.1,dark)
      const m=emit();this.neckLights.push(m);panel(g,0,0,.07,.22,.055,.04,m)
      this.vertebrae.push({group:g,rest:rest.clone(),weight:interfaceNeckWeight(y)})
    }
    // Shoulder armour: angled chamfered plates either side of the neck with light strips.
    for(const side of [-1,1]){
      const sh=new T.Group();sh.position.set(side*2.25,-2.95,.9);sh.rotation.set(0,-side*.42,side*.34);root.add(sh)
      plate(sh,0,0,0,2.0,1.1,.32,this.trim,.3);plate(sh,side*.18,-.04,.18,1.5,.75,.12,this.wallMat,.2);plate(sh,side*.95,.55,-.22,1.15,.65,.24,this.wallMat,.22)
      const m=emit();this.armourLights.push(m);panel(sh,0,.38,.24,1.3,.06,.04,m);panel(sh,side*.58,-.08,.24,.06,.44,.04,m)
    }
    // Six independently illuminated flexible conduits. Endpoint collars move with the robot and hoses deform to meet them.
    for(const side of [-1,1])for(let lane=0;lane<3;lane++){
      const anchor=new T.Vector3(side*[.36,.36,.24][lane]!,[.65,.37,.05][lane]!,[.03,.06,.12][lane]!)
      const end=new T.Vector3(side*(13+lane*.22),[3.5,.95,-3.75][lane]!, -1.2)
      const tube=(sides:number,colored:boolean,mat:Three.Material,order=0)=>{const g=this.tubeGeometry(sides,colored);const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=order;root.add(m);return g}
      const core=tube(CORE_SIDES,true,this.stripeMat),veins:[Three.BufferGeometry,Three.BufferGeometry]=[tube(VEIN_SIDES,true,this.stripeMat),tube(VEIN_SIDES,true,this.stripeMat)]
      const twinCore=tube(TWIN_CORE_SIDES,true,this.stripeMat),shell=tube(SHELL_SIDES,false,this.glassMat,1),twinShell=tube(TWIN_SIDES,false,this.glassMat,1)
      // Head coupling along +Y: bolted flange, chrome rings, a glass canister with a glowing core and guard bars, then the tube collar.
      const collar=new T.Group();root.add(collar)
      const glow=emit()
      cyl(collar,.38,.1,-.08,dark);cyl(collar,.35,.06,.02,this.trim);cyl(collar,.35,.06,.1,this.trim)
      for(let j=0;j<8;j++){const b=cyl(collar,.03,.05,-.01,this.trim);b.position.set(Math.sin(j*TAU/8)*.33,-.01,Math.cos(j*TAU/8)*.33)}
      cyl(collar,.2,.34,.32,glow);cyl(collar,.29,.38,.32,this.glassMat).renderOrder=1
      for(let j=0;j<4;j++){const bar=panel(collar,0,.32,0,.045,.38,.045,this.trim);bar.position.set(Math.sin(j*TAU/4+TAU/8)*.3,.32,Math.cos(j*TAU/4+TAU/8)*.3)}
      cyl(collar,.34,.06,.53,this.trim);cyl(collar,.31,.05,.6,dark);cyl(collar,.27,.1,.64,this.trim)
      for(let j=0;j<6;j++){const notch=panel(collar,0,.555,0,.06,.08,.07,dark);notch.position.set(Math.sin(j*TAU/6)*.34,.555,Math.cos(j*TAU/6)*.34);notch.rotation.y=j*TAU/6}
      // Ribbed chrome sleeve part way along the tube.
      const sleeve=new T.Group();root.add(sleeve)
      for(let j=0;j<4;j++)cyl(sleeve,.25,.05,(j-1.5)*.09,this.trim)
      cyl(sleeve,.235,.06,.2,glow);cyl(sleeve,.235,.06,-.2,glow)
      const light=new T.PointLight(0xff1205,0,4,2);root.add(light)
      this.hoses.push({side,lane,anchor,end,shell,core,veins,twinShell,twinCore,collar,sleeve,glow,light})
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
    const jawAngle=expression*.22,jawSin=Math.sin(jawAngle),jawCos=Math.cos(jawAngle)
    for(let i=0;i<pos.count;i++){
      const k=i*3,x=this.original[k]!,y=this.original[k+1]!,z=this.original[k+2]!,w=this.weights[i]!
      const j=this.jaw[i]!,dy=y-JAW_HINGE_Y,dz=z-JAW_HINGE_Z,my=y+j*((dy*jawCos-dz*jawSin)-dy),mz=z+j*((dy*jawSin+dz*jawCos)-dz)
      const px=x*SCALE,py=(my-CENTER)*SCALE-expression*this.brow[i]!*.045,pz=mz*SCALE+Z
      this.temp.set(px,py,pz).sub(this.pivot).applyQuaternion(this.rotation).add(this.pivot)
      pos.setXYZ(i,px+(this.temp.x-px)*w,py+(this.temp.y-py)*w,pz+(this.temp.z-pz)*w)
      const nx=this.originalNormals[k]!,ny=this.originalNormals[k+1]!,nz=this.originalNormals[k+2]!
      this.norm.set(nx,ny,nz).applyQuaternion(this.rotation);this.norm.set(nx+(this.norm.x-nx)*w,ny+(this.norm.y-ny)*w,nz+(this.norm.z-nz)*w).normalize();norm.setXYZ(i,this.norm.x,this.norm.y,this.norm.z)
    }
    pos.needsUpdate=true;norm.needsUpdate=true
    this.headRig.quaternion.copy(this.rotation);this.headRig.position.copy(this.pivot).sub(this.temp.copy(this.pivot).applyQuaternion(this.rotation))
    for(const v of this.vertebrae){this.partial.identity().slerp(this.rotation,v.weight);v.group.quaternion.copy(this.partial);v.group.position.copy(v.rest).sub(this.pivot).applyQuaternion(this.partial).add(this.pivot)}
  }
  private tubeGeometry(sides:number,colored:boolean){
    const T=this.lib.THREE,geo=this.geo(new T.BufferGeometry()),count=(N+1)*(sides+1),indices:number[]=[]
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
    if(colored)geo.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
    for(let i=0;i<N;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1)}geo.setIndex(indices);return geo
  }
  private hose(h:Hose,p:InterfacePerformance,phase:number,light:number){
    const T=this.lib.THREE,start=this.anchor(h.anchor,new T.Vector3()),out=new T.Vector3(h.side,.03-(h.lane===2?.3:0),0).applyQuaternion(this.rotation).normalize()
    h.collar.position.copy(start);h.collar.quaternion.setFromUnitVectors(this.xAxis,out)
    // S-curved run: it leaves the coupling, swings against its final direction, then sweeps out to the wall.
    const a=start.clone().addScaledVector(out,COLLAR_LENGTH),endY=h.end.y,swing=[-1.3,1.1,1.5][h.lane]!
    const b=a.clone().addScaledVector(out,2.4);b.y+=swing
    const c=new T.Vector3(h.side*6.6,endY-swing*1.4,-.35),curve=new T.CubicBezierCurve3(a,b,c,h.end)
    const center=new T.Vector3(),tangent=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),color=new T.Color();this.tint(color,p,'primary')
    const lane=h.lane,twin=(t:number)=>TWIN_OFFSET*smooth(t/.08)
    const flicker=(t:number,k:number)=>.55+.45*Math.sin(t*97-phase*31+lane*3+k*1.7)*Math.sin(t*41+phase*17+k)
    const layers:TubeLayer[]=[
      {g:h.shell,sides:SHELL_SIDES,offset:()=>0,radius:t=>.2+.007*Math.cos(t*TAU*40),theta:(_t,j)=>TAU*j/SHELL_SIDES},
      {g:h.core,sides:CORE_SIDES,offset:()=>0,radius:()=>.065,theta:(_t,j)=>TAU*j/CORE_SIDES,brightness:(_t,pulse)=>.28+.72*pulse},
      ...([0,1] as const).map((k):TubeLayer=>({g:h.veins[k],sides:VEIN_SIDES,offset:()=>0,
        radius:t=>.125+.035*Math.sin(t*61+phase*9+lane+k*2.1),
        theta:(t,j)=>(j-.5)*.32+k*Math.PI+TAU*t*(4+k*1.3)+.25*Math.sin(t*37+phase*5+k),
        brightness:(t,pulse)=>(.45+1.55*pulse)*flicker(t,k)*1.6})),
      {g:h.twinShell,sides:TWIN_SIDES,offset:twin,radius:()=>.14,theta:(_t,j)=>TAU*j/TWIN_SIDES},
      {g:h.twinCore,sides:TWIN_CORE_SIDES,offset:twin,radius:()=>.045,theta:(_t,j)=>TAU*j/TWIN_CORE_SIDES,brightness:(t,pulse)=>(.25+.75*pulse)*flicker(t,2)},
    ]
    for(let i=0;i<=N;i++){
      const t=i/N;curve.getPoint(t,center);curve.getTangent(t,tangent).normalize();u.crossVectors(tangent,this.xAxis).normalize();v.crossVectors(tangent,u).normalize()
      const pulse=Math.pow(.5+.5*Math.sin(TAU*(t*3-phase*.24+h.lane*.2)),5),gain=light*2.2
      for(const layer of layers){
        const pa=layer.g.getAttribute('position') as Three.BufferAttribute,no=layer.g.getAttribute('normal') as Three.BufferAttribute,co=layer.g.getAttribute('color') as Three.BufferAttribute|undefined
        const off=layer.offset(t),r=layer.radius(t),glow=layer.brightness?gain*layer.brightness(t,pulse):0
        for(let j=0;j<=layer.sides;j++){
          const theta=layer.theta(t,j),index=i*(layer.sides+1)+j
          this.temp.copy(u).multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta))
          pa.setXYZ(index,center.x+v.x*off+r*this.temp.x,center.y+v.y*off+r*this.temp.y,center.z+v.z*off+r*this.temp.z);no.setXYZ(index,this.temp.x,this.temp.y,this.temp.z)
          if(co)co.setXYZ(index,color.r*glow,color.g*glow,color.b*glow)
        }
      }
    }
    for(const layer of layers){const g=layer.g;g.getAttribute('position').needsUpdate=true;g.getAttribute('normal').needsUpdate=true;if(g.hasAttribute('color'))g.getAttribute('color').needsUpdate=true}
    curve.getPoint(.2,h.sleeve.position);curve.getTangent(.2,tangent);h.sleeve.quaternion.setFromUnitVectors(this.xAxis,tangent.normalize())
    this.tint(h.glow.emissive,p,'primary');h.glow.emissiveIntensity=light*4.5;this.tint(h.light.color,p,'primary');h.light.position.copy(start).addScaledVector(out,.3);h.light.position.z+=.65
  }
  apply(p:InterfacePerformance,quality:string){
    if(this.disposed)return
    const n=(k:string,f:number,min=0,max=1)=>p.n(k,f,min,max),a=(k:string)=>p.response[k]??0,phase=p.phase,cue=blendInterfaceCue(p.weights,phase)
    const silence=1-.85*a('silence'),gain=n('intensity',.78)*silence,flash=n('flash-accents',.35),hit=flash*clamp01(.35*a('kick')+.25*a('snare')+.25*a('downbeat')+.55*a('drop')+.2*a('impact')+.1*a('beat'))
    const amb=p.ambient
    // Beat-driven pose (larger than before) plus a free-running idle layer, so the head keeps looking around between beats and while paused.
    const motion=p.safety*n('head-motion',.7)*(1-.2*a('vocal'))
    const yaw=motion*(.55*cue.yaw+.07*a('phrase')*Math.sin(phase*.5)+.22*Math.sin(amb*.5)+.09*Math.sin(amb*1.27+1.3)+.06*a('bass')*Math.sin(phase*.9))
    const pitch=motion*(.3*cue.pitch-.1*a('build')+.07*a('drop')+.1*Math.sin(amb*.41+.6)+.045*Math.sin(amb*1.1)-.07*a('kick')-.05*a('snare'))
    const roll=motion*(.09*Math.sin(phase*.33)+.07*Math.sin(amb*.37+2)+.03*Math.sin(amb*.9))
    const expression=p.safety*n('expression',.65)*clamp01(cue.expression*.55+.25*a('mid')+.25*a('vocal')+.4*a('snare')+.2*a('section'))
    this.applyHead(yaw,pitch,roll,expression)
    this.tint(this.wallMat.color,p,'structural');this.tint(this.bodyMat.color,p,'body');this.bodyMat.envMapIntensity=n('reflection',.6);this.bindWallEnvironment()
    // Gunmetal: the wall metal reflects only a trace of the bright studio room (the chrome head keeps the full reflection), so it stays
    // dark and its highlights come from the red strips and lights around it.
    const reflect=n('reflection',.6)/.6;this.wallMat.envMapIntensity=.07*reflect;this.dark.envMapIntensity=.05*reflect;this.trim.envMapIntensity=.22*reflect
    const blink=p.safety>0?1-.9*Math.pow(Math.max(0,Math.sin(amb*1.05)),60):1 // short eyelid-style dip about every 6 s
    for(const e of this.eyes){this.anchor(e.anchor,e.group.position);e.group.quaternion.copy(this.rotation);const eye=p.safety*n('eye-motion',.85);e.optic.position.x=eye*(.12*cue.gaze+.05*Math.sin(phase*.8)+.04*Math.sin(amb*1.7+e.anchor.x*9));e.optic.position.y=eye*(.04*Math.sin(phase*.43)+.03*Math.sin(amb*.83));e.optic.scale.y=.018*(1-.55*expression)*blink;this.tint(e.mat.emissive,p,'accent');e.mat.emissiveIntensity=GLOW*n('eye-light',.8)*gain*(1.1+.7*a('high')+1.3*hit)}
    const f=this.root.getObjectByName('interface-forehead');if(f){this.anchor(new this.lib.THREE.Vector3(0,.80,.475),f.position);f.quaternion.copy(this.rotation)}
    for(const [i,m] of this.forehead.entries()){this.tint(m.emissive,p,'accent');m.emissiveIntensity=GLOW*gain*n('eye-light',.8)*(.5+1.1*cue.light+.45*a('air')+hit)*(.8+.2*Math.sin(phase*.65+i))}
    const delta=p.epoch===this.lastEpoch?Math.max(0,Math.min(1,phase-this.lastPhase)):0;if(p.epoch!==this.lastEpoch){this.ringAngle=0;this.flowPhases.fill(0)};this.lastEpoch=p.epoch;this.lastPhase=phase
    this.ringAngle=(this.ringAngle+delta*.12*cue.ring*p.safety*n('ring-motion',.55))%TAU;this.ring.rotation.z=this.ringAngle
    for(const [i,m] of this.wallLights.entries()){const q=blendInterfaceCue(p.weights,phase,i%6);this.tint(m.emissive,p,i%4===0?'secondary':'primary');m.emissiveIntensity=GLOW*gain*n('wall-light',.68)*(.18+1.1*q.bank+.18*a('energy')+.25*a('bar')+.35*a('section')+hit)}
    for(const [i,l] of this.wallSpill.entries()){const q=blendInterfaceCue(p.weights,phase,i);this.tint(l.color,p,'primary');l.intensity=(quality==='low'?0:1)*gain*n('wall-light',.68)*n('selective-light',.78)*9*(.35+1.1*q.bank+.3*a('energy')+hit)}
    for(const [i,m] of this.ringLights.entries()){const q=blendInterfaceCue(p.weights,phase,i%6);this.tint(m.emissive,p,'secondary');m.emissiveIntensity=GLOW*gain*n('wall-light',.68)*(.35+1.25*q.light+.45*a('build')+hit)}
    const armour=GLOW*gain*n('eye-light',.8)*(.55+.9*cue.light+.35*a('mid')+hit)
    this.tint(this.seamMat.color,p,'accent');this.seamMat.color.multiplyScalar(armour*.55)
    for(const m of this.armourLights){this.tint(m.emissive,p,'accent');m.emissiveIntensity=armour}
    for(const [i,m] of this.neckLights.entries()){const q=blendInterfaceCue(p.weights,phase,i%6);this.tint(m.emissive,p,'primary');m.emissiveIntensity=GLOW*gain*n('tube-light',.82)*(.35+1.1*q.light+.5*a('bass')+.45*a('build')+hit)}
    for(const [i,m] of this.canisterLights.entries()){const q=blendInterfaceCue(p.weights,phase,i*3);this.tint(m.emissive,p,'primary');m.emissiveIntensity=GLOW*gain*n('wall-light',.68)*(.6+1.2*q.bank+.6*a('energy')+hit)*(.82+.18*Math.sin(phase*13+i*2))}
    for(const [i,f] of this.filaments.entries())f.rotation.y=phase*.9*(i?1:-1)*p.safety
    for(const [i,m] of this.honeyLights.entries()){const q=blendInterfaceCue(p.weights,phase,i*3+1);this.tint(m.emissive,p,'secondary');m.emissiveIntensity=GLOW*gain*n('wall-light',.68)*(.4+.9*q.bank+.5*a('bass')+hit)}
    for(const [i,h] of this.hoses.entries()){
      const q=blendInterfaceCue(p.weights,phase,i),bass=(a('bass')+a('sub'))*.5
      const light=gain*n('tube-light',.82)*(.22+1.2*q.light+.55*bass+.45*a('build')+hit)
      this.flowPhases[i]=(this.flowPhases[i]!+delta*n('tube-flow',.78)*q.flow)%100;this.hose(h,p,this.flowPhases[i]!,light)
      h.light.intensity=(quality==='low'&&h.lane===1?0:1)*n('selective-light',.78)*light*3.4
    }
  }
  /** A material's own envMapIntensity only applies when it has its own envMap, so the wall takes the scene's environment explicitly. */
  private bindWallEnvironment(){
    if(this.wallEnvironmentBound)return
    let top:Three.Object3D=this.root;while(top.parent)top=top.parent
    const environment=(top as Three.Scene).environment
    if(!environment)return
    for(const m of [this.wallMat,this.dark,this.trim]){m.envMap=environment;m.needsUpdate=true}
    this.wallEnvironmentBound=true
  }
  inspect(){return {robotVertices:this.headGeo.getAttribute('position').count,conduits:this.hoses.length,optics:this.eyes.length,wallBanks:this.wallLights.length,headYaw:this.lastYaw,headPitch:this.lastPitch,expression:this.lastExpression}}
  dispose(){if(this.disposed)return;this.disposed=true;this.root.traverse(o=>{if((o as Three.InstancedMesh).isInstancedMesh)(o as Three.InstancedMesh).dispose()});for(const g of this.geos)g.dispose();for(const m of this.mats)m.dispose();this.root.clear()}
}
