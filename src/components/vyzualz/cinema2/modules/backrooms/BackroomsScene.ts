import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { BackroomsPerformance } from './BackroomsPerformance'
import { BACKROOMS_PATTERNS, backroomsFixtureLevel, clamp01 } from './BackroomsDomain'
import { BACKROOMS_FIXTURES } from './BackroomsFixtures'

/** Source-mounted fixture content. Rendering and camera remain owned by the engine bridge. */
export class BackroomsScene {
 private readonly geometries: Three.BufferGeometry[] = []
 private readonly materials: Three.Material[] = []
 private readonly surfaces: Three.MeshStandardMaterial[] = []
 private readonly emitters: { mesh: Three.Mesh; colors: Three.BufferAttribute; fixtures: number[]; role: number }[] = []
 private readonly lights: Three.SpotLight[] = []
 private readonly bounce: Three.PointLight[] = []
 private readonly fixtures = BACKROOMS_FIXTURES.map((position,index)=>({position,index,level:0,role:0}))
 private readonly occluders: Three.Mesh[] = []
 private readonly ray: Three.Raycaster
 private visible = this.fixtures.slice(0,14)
 private shadowCount=0
 constructor(private readonly lib: Cinema2ThreeLibrary, private readonly root: Three.Object3D) {
  const T=lib.THREE
  this.ray=new T.Raycaster()
  root.updateMatrixWorld(true)
  const point=new T.Vector3()
  root.traverse(object=>{
   const mesh=object as Three.Mesh
   if(!mesh.isMesh)return
   mesh.castShadow=true;mesh.receiveShadow=true
   const source=(Array.isArray(mesh.material)?mesh.material[0]:mesh.material) as Three.MeshStandardMaterial
   if(/Wall|Door|Furniture|ArmChair|Withe/.test(source.name))this.occluders.push(mesh)
   // Prepared asset surfaces have no uncontrolled unlit or emissive response.
   source.envMapIntensity=0;this.surfaces.push(source)
   if(!['Traslucent','Translucent','Emission_Red','Exit_Traslucent'].includes(source.name))return
   const geometry=mesh.geometry.clone(),positions=geometry.getAttribute('position')
   const colors=new T.BufferAttribute(new Float32Array(positions.count*3),3),fixtures:number[]=[]
   for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld)
    let nearest=0,distance=Infinity
    for(const fixture of this.fixtures){const d=point.distanceToSquared(new T.Vector3(...fixture.position));if(d<distance){distance=d;nearest=fixture.index}}
    fixtures.push(nearest)
   }
   geometry.setAttribute('color',colors);mesh.geometry=geometry;this.geometries.push(geometry)
   const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
   mesh.material=material;this.materials.push(material)
   this.emitters.push({mesh,colors,fixtures,role:source.name==='Emission_Red'||source.name==='Exit_Traslucent'?1:0})
  })
  for(let i=0;i<6;i++){
   const light=new T.SpotLight(0xffffff,0,5.5,1.25,.8,2)
   light.castShadow=i<3;light.shadow.mapSize.set(512,512);light.shadow.bias=-.0006;light.shadow.normalBias=.025
   light.shadow.camera.near=.08;light.shadow.camera.far=7
   light.name=`backrooms-fixture-pool-${i}`;root.add(light,light.target);this.lights.push(light)
   const bounce=new T.PointLight(0xffffff,0,4.6,2);bounce.name=`backrooms-local-bounce-${i}`;root.add(bounce);this.bounce.push(bounce)
  }
 }
 apply(p: BackroomsPerformance,camera?: Readonly<{position:readonly [number,number,number];target?:readonly [number,number,number]}>) {
  const T=this.lib.THREE, response=p.response, master=p.n('intensity',.72), coverage=p.n('coverage',.42)
  const eye=camera?.position??[-52.8,1.5,11.8]
  const distance=(f:typeof this.fixtures[number])=>Math.hypot(f.position[0]-eye[0]!,f.position[2]-eye[2]!)
  const origin=new T.Vector3(...eye),target=camera?.target??[eye[0]!+1,eye[1]!,eye[2]!]
  const direction=new T.Vector3(target[0]!-eye[0]!,0,target[2]!-eye[2]!).normalize()
  const ranked=[...this.fixtures].filter(f=>distance(f)<18).map(f=>{
   const delta=new T.Vector3(f.position[0],f.position[1]-.18,f.position[2]).sub(origin),length=delta.length()
   this.ray.set(origin,delta.clone().normalize());this.ray.near=.06;this.ray.far=Math.max(.06,length-.25)
   const blocked=this.ray.intersectObjects(this.occluders,false).length>0
   const ahead=delta.clone().setY(0).normalize().dot(direction)
   return {fixture:f,score:distance(f)+(ahead<-.1?12:(1-ahead)*2),blocked}
  })
  this.visible=ranked.filter(f=>!f.blocked).sort((a,b)=>a.score-b.score).slice(0,14).map(f=>f.fixture)
  const audio=Math.max(0,response.energy??0),vocal=response.vocal??0,build=response.build??0
  const available=Math.max(0,Math.ceil(this.visible.length*coverage*(1-.45*vocal)))
  const active:typeof this.fixtures=[]
  for(const f of this.fixtures)f.level=0
  const weights=p.weights
  const candidates=this.visible.map((fixture,index)=>{
   let level=0,red=0,blue=0
   for(const [i,pattern]of BACKROOMS_PATTERNS.entries()){
    const weight=weights[i]??0,l=backroomsFixtureLevel(pattern.value,p.phase+(response.phrase??0)*.6+(response.section??0)*.9,index,this.visible.length)*weight
    level+=l;if(pattern.value==='emergency-run')red+=l;if(pattern.value==='cold-search')blue+=l
   }
   fixture.role=(weights[5]??0)>.5?1:(weights[6]??0)>.5?2:red>level*.45?1:blue>level*.45?2:0
   // A low survivor holds spatial readability while a chase travels behind a partition.
   if(index===0)level=Math.max(level,.16)
   // Musical dimensions differ: bass changes the footprint; vocals change density; build narrows coverage.
   fixture.level=clamp01(level*(.64+.36*audio+.10*(response.impact??0))*(1-.55*build)+((response.kick??0)*.32+(response.downbeat??0)*.18+(response.bar??0)*.1)*Math.sqrt(level)+(response.drop??0)*.25*Math.sqrt(level))
   if((response.snare??0)>.05&&index%3===0){fixture.role=1;fixture.level=clamp01(fixture.level+(response.snare??0)*.3)}
   fixture.level*=(1+.12*(response.high??0)*Math.sin(p.phase*2+index)**2)*clamp01((14-distance(fixture))/6)
   return fixture
  }).sort((a,b)=>b.level-a.level)
  for(const [rank,fixture]of candidates.entries()){
   fixture.level*=rank<available?master*(1-.94*(response.silence??0)):0
   if(fixture.level>.005)active.push(fixture)
  }
  const background=p.color('background'),tint=new T.Color().setRGB(.75+.25*background[0]!, .75+.25*background[1]!, .75+.25*background[2]!,T.SRGBColorSpace)
  for(const surface of this.surfaces)surface.color.copy(tint)
  const colors=[p.color('primary'),p.color('secondary'),p.color('accent')].map(c=>new T.Color().setRGB(c[0]!,c[1]!,c[2]!,T.SRGBColorSpace))
  for(const emitter of this.emitters){
   for(let i=0;i<emitter.fixtures.length;i++){
    const fixture=this.fixtures[emitter.fixtures[i]!]!,role=emitter.role||fixture.role
    const color=colors[role]!,level=fixture.level*(role===1?2.8:3.8)
    emitter.colors.setXYZ(i,color.r*level,color.g*level,color.b*level)
   }
   emitter.colors.needsUpdate=true
  }
  this.shadowCount=0
  for(const [i,light]of this.lights.entries()){
   const f=active[i],bounce=this.bounce[i]!
   light.visible=!!f&&p.n('light-spill',.65)>0&&p.n('light-reach',.55)>0
   bounce.visible=light.visible
   if(!f)continue
   // The original world coordinate transform is retained; move from world into the source root once.
   const position=new T.Vector3(...f.position);position.y-=.14
   rootWorldToLocal(this.root,position);light.position.copy(position)
   const target=new T.Vector3(f.position[0],-.1,f.position[2]);rootWorldToLocal(this.root,target);light.target.position.copy(target)
   light.color.copy(colors[f.role]!);light.intensity=f.level*p.n('light-spill',.65)*180
   light.distance=2.6+p.n('light-reach',.55)*3+(response.bass??0)*.8
   const bouncePosition=new T.Vector3(f.position[0],1.5,f.position[2]);rootWorldToLocal(this.root,bouncePosition);bounce.position.copy(bouncePosition);bounce.color.copy(light.color);bounce.intensity=light.intensity*.15;bounce.distance=light.distance
   if(light.visible&&light.castShadow)this.shadowCount++
  }
 }
 prepare(renderer: Three.WebGLRenderer) { renderer.shadowMap.enabled=this.shadowCount>0 }
 inspect(){return {fixtures:this.fixtures.length,localFixtures:this.visible.length,nearestFixture:this.visible[0]?.index,illuminatedFixtures:this.fixtures.filter(f=>f.level>.005).length,shadowPools:this.shadowCount}}
 dispose(){for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();for(const l of this.lights){l.shadow.dispose();l.removeFromParent();l.target.removeFromParent()}for(const l of this.bounce)l.removeFromParent()}
}
function rootWorldToLocal(root:Three.Object3D,point:Three.Vector3){return root.worldToLocal(point)}
