import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ArcAngelSculpture } from './ArcAngelSculpture'
import { blendArcAngelPose, clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import type { ArcAngelPerformance } from './ArcAngelPerformance'

type Ring = { root: Three.Group; arcs: Three.Mesh<Three.TorusGeometry,Three.MeshStandardMaterial>[] }
type Prism = { root: Three.Group; mesh: Three.Mesh<Three.BufferGeometry,Three.MeshStandardMaterial>; edge: Three.InstancedMesh<Three.CylinderGeometry,Three.MeshBasicMaterial>; base: Three.Vector3 }
const TAU=Math.PI*2,HISTORY=12,PARTICLES=90
const seed=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)}

/** Open reference composition. Scene content only; the shared bridge owns the production render path. */
export class ArcAngelScene {
  private readonly geometry=new Set<Three.BufferGeometry>()
  private readonly materials=new Set<Three.Material>()
  private readonly sculpture:ArcAngelSculpture
  private readonly orbit:Three.Group
  private readonly rings:Ring[]=[]
  private readonly prisms:Prism[]=[]
  private readonly markers:Three.LineLoop<Three.BufferGeometry,Three.LineBasicMaterial>[]=[]
  private readonly ticks:Three.MeshStandardMaterial
  private readonly sky:Three.ShaderMaterial
  private readonly ripples:Three.Mesh<Three.TorusGeometry,Three.MeshBasicMaterial>[]=[]
  private readonly particles:Three.Points<Three.BufferGeometry,Three.PointsMaterial>
  private readonly particlePositions=new Float32Array(PARTICLES*3)
  private readonly trails:Three.LineSegments<Three.BufferGeometry,Three.LineBasicMaterial>
  private readonly trailPositions=new Float32Array(2*(HISTORY-1)*6)
  private readonly history:Three.Vector3[][]=[]
  private readonly position:Three.Vector3
  private lastEpoch=-1;private lastPhase=NaN;private historyCount=0
  private disposed=false

  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,bodySource?:Three.Object3D) {
    const T=lib.THREE;this.position=new T.Vector3();this.sculpture=new ArcAngelSculpture(lib,root,bodySource)
    this.sky=this.mat(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{background:{value:new T.Color()},warm:{value:new T.Color()},cool:{value:new T.Color()},beamWidth:{value:.55},celestial:{value:0}},vertexShader:'varying vec3 skyPosition; void main(){skyPosition=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
      varying vec3 skyPosition; uniform vec3 background,warm,cool; uniform float beamWidth,celestial;
      void main(){
        vec3 d=normalize(skyPosition);
        vec3 peach=mix(warm,vec3(1.0,.83,.68),.55),teal=mix(cool,vec3(.22,.45,.52),.45);
        float glow=exp(-pow((d.x+.56)/.50,2.)-pow((d.y-.58)/.48,2.));
        float blue=exp(-pow((d.x-.62)/.75,2.)-pow((d.y-.30)/.75,2.));
        vec2 delta=d.xy-vec2(-.68,.78);float angle=atan(delta.x,-delta.y);
        float rays=pow(.5+.5*sin(angle*22.+sin(angle*5.)*.6),mix(10.,3.,beamWidth));
        float falloff=exp(-length(delta)*.9)*smoothstep(-.45,.35,d.y)*smoothstep(.55,-.50,d.x);
        vec3 field=background*1.6+teal*.020+vec3(.002,.003,.004);
        field+=peach*(glow*.38+rays*falloff*.30)*(1.+celestial*1.4)+teal*blue*(.10+celestial*.12);
        float crownRay=exp(-pow(d.x/.16,2.))*smoothstep(-.05,.7,d.y);
        field+=mix(peach,teal,.35)*crownRay*celestial*.18;
        gl_FragColor=vec4(field,1.);
        #include <colorspace_fragment>
      }`}))
    const sky=new T.Mesh(this.geo(new T.SphereGeometry(42,32,16)),this.sky);sky.name='arc-angel-open-atmosphere';sky.renderOrder=-100;root.add(sky)
    this.orbit=new T.Group();this.orbit.name='arc-angel-sparse-orbits';this.orbit.position.set(0,.1,-1.6);root.add(this.orbit)
    this.ticks=this.mat(new T.MeshStandardMaterial({color:0x8d9693,emissive:0xb6b6a7,emissiveIntensity:.35,roughness:.7,metalness:.15}))
    const dummy=new T.Object3D(),tickGeometry=this.geo(new T.BoxGeometry(.012,.046,.012))
    for(let i=0;i<3;i++) {
      const radius=[3.65,4.55,5.45][i]!,group=new T.Group();group.name=`arc-angel-orbit-${i}`;group.position.z=-i*.42;group.rotation.set(.04+i*.04,-.08+i*.02,.1+i*.36);this.orbit.add(group)
      const wire=this.mat(new T.MeshBasicMaterial({color:0x9a9d93,transparent:true,opacity:.38}));group.add(new T.Mesh(this.geo(new T.TorusGeometry(radius,.006,5,192)),wire))
      const tickCount=64+i*16,ticks=new T.InstancedMesh(tickGeometry,this.ticks,tickCount)
      for(let j=0;j<tickCount;j++){const angle=j*TAU/tickCount;dummy.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,.012);dummy.rotation.set(0,0,angle-Math.PI/2);dummy.scale.set(1,j%8===0?2.3:.7,1);dummy.updateMatrix();ticks.setMatrixAt(j,dummy.matrix)}group.add(ticks)
      const arcs:Ring['arcs']=[]
      for(let j=0;j<4;j++) {
        const material=this.mat(new T.MeshStandardMaterial({color:0xa3afb1,emissive:0xe1c9a8,emissiveIntensity:.7,metalness:.18,roughness:.6}))
        const arc=new T.Mesh(this.geo(new T.TorusGeometry(radius,.035+(j%2)*.018,5,24,.16+j*.055)),material);arc.rotation.z=j*TAU/4+i*.65;arc.position.z=.02;group.add(arc);arcs.push(arc)
      }
      this.rings.push({root:group,arcs})
    }
    const cube=this.geo(new T.BoxGeometry(1,1,1)),tetra=this.geo(new T.TetrahedronGeometry(1,0)),edgeGeometry=this.geo(new T.CylinderGeometry(.012,.012,1,6))
    const specs=[[-4.7,-1.6,1.6,.75,0],[3.0,-2.5,1.5,.35,0],[5.7,-2.8,1.8,1.65,1],[-6.1,3.1,1.8,2.0,1],[4.0,-1.1,-.4,.22,0],[-3.1,3.0,-1.4,.10,0]]
    for(let i=0;i<specs.length;i++) {
      const [x,y,z,size,shape]=specs[i]!,group=new T.Group();group.name=`arc-angel-floating-prism-${i}`;group.position.set(x!,y!,z!);group.scale.setScalar(size!);root.add(group)
      const material=this.mat(new T.MeshStandardMaterial({color:0x243840,roughness:.58,metalness:.3,flatShading:true}))
      const geometry=shape?tetra:cube,mesh=new T.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh)
      const edges=this.geo(new T.EdgesGeometry(geometry)),positions=edges.getAttribute('position'),edge=new T.InstancedMesh(edgeGeometry,this.mat(new T.MeshBasicMaterial({color:0xffe5bd,transparent:true,opacity:.8})),positions.count/2)
      const start=new T.Vector3(),end=new T.Vector3(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
      for(let j=0;j<positions.count;j+=2){start.fromBufferAttribute(positions,j);end.fromBufferAttribute(positions,j+1);direction.subVectors(end,start);const length=direction.length();dummy.position.addVectors(start,end).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,direction.normalize());dummy.scale.set(1,length,1);dummy.updateMatrix();edge.setMatrixAt(j/2,dummy.matrix)}
      group.add(edge)
      this.prisms.push({root:group,mesh,edge,base:group.position.clone()})
    }
    const circle=this.geo(new T.BufferGeometry().setFromPoints(Array.from({length:49},(_,i)=>new T.Vector3(Math.cos(i*TAU/48),Math.sin(i*TAU/48),0))))
    for(const [i,point] of [[-5.0,2.2,-.5],[4.8,3.0,-2],[5.7,-.5,-1],[-4.9,-1.0,-1],[1.2,4.2,-2],[-1.9,3.8,-2],[3.7,4.6,-2]].entries()) {
      const marker=new T.LineLoop(circle,this.mat(new T.LineBasicMaterial({color:0xe8e3cf,transparent:true,opacity:.8})));marker.position.fromArray(point);marker.scale.setScalar(.045+(i%3)*.027);marker.name='arc-angel-celestial-marker';root.add(marker);this.markers.push(marker)
    }
    const waveGeometry=this.geo(new T.TorusGeometry(1,.008,5,160))
    for(let i=0;i<2;i++){const wave=new T.Mesh(waveGeometry,this.mat(new T.MeshBasicMaterial({color:0xf2d1ae,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})));wave.position.set(0,.1,-1.3-i*.3);root.add(wave);this.ripples.push(wave)}
    const particles=this.geo(new T.BufferGeometry());particles.setAttribute('position',new T.BufferAttribute(this.particlePositions,3).setUsage(T.DynamicDrawUsage));this.particles=new T.Points(particles,this.mat(new T.PointsMaterial({color:0xe6e9df,size:.016,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending})));this.particles.frustumCulled=false;root.add(this.particles)
    const trails=this.geo(new T.BufferGeometry());trails.setAttribute('position',new T.BufferAttribute(this.trailPositions,3).setUsage(T.DynamicDrawUsage));this.trails=new T.LineSegments(trails,this.mat(new T.LineBasicMaterial({color:0xf8e8d3,transparent:true,opacity:.2,depthWrite:false,blending:T.AdditiveBlending})));this.trails.frustumCulled=false;root.add(this.trails)
    for(let i=0;i<2;i++)this.history.push(Array.from({length:HISTORY},()=>new T.Vector3()))
  }
  private geo<G extends Three.BufferGeometry>(g:G):G{this.geometry.add(g);return g}
  private mat<M extends Three.Material>(m:M):M{this.materials.add(m);return m}
  private tint(c:Three.Color,p:ArcAngelPerformance,key:Parameters<ArcAngelPerformance['color']>[0]){const v=p.color(key);c.setRGB(v[0]!,v[1]!,v[2]!,this.lib.THREE.SRGBColorSpace)}
  apply(p:ArcAngelPerformance,quality:string) {
    if(this.disposed)return
    const n=(key:string,fallback:number,min=0,max=1)=>p.n(key,fallback,min,max),a=(key:string)=>p.response[key]??0,phase=p.phase
    const pose=blendArcAngelPose(p.weights,phase),cue=blendArcAngelStage(p.weights,phase),motion=p.safety*n('movement',.95),gain=n('intensity',.75)*(1-.78*a('silence'))
    const hit=clamp01(a('kick')*.4+a('snare')*.28+a('drop')*.7)*n('flash-accents',.45)
    const celestial=p.choreographyActive?clamp01(a('drop-pose')):0,celestialMotion=celestial*motion
    this.sculpture.apply(p,quality,gain)
    this.tint(this.sky.uniforms.background!.value as Three.Color,p,'background');this.tint(this.sky.uniforms.warm!.value as Three.Color,p,'primary');this.tint(this.sky.uniforms.cool!.value as Three.Color,p,'secondary');this.sky.uniforms.beamWidth!.value=n('beam-width',.55)
    this.sky.uniforms.celestial!.value=celestial*n('atmosphere',.28)*Math.min(1,n('flash-accents',.45)*2)
    const density=n('environment-density',.55),ringGain=n('ring-intensity',.8)*gain
    this.orbit.visible=density>0;this.orbit.scale.z=n('spatial-depth',1,.6,1.5)
    this.tint(this.ticks.color,p,'structural');this.tint(this.ticks.emissive,p,'accent');this.ticks.emissiveIntensity=gain*n('pillar-lighting',.85)*(.15+.25*cue.pillar+.25*hit)
    for(const [i,ring] of this.rings.entries()) {
      ring.root.visible=i<Math.ceil(density*3);ring.root.rotation.z=.1+i*.36+motion*n('ring-rotation',.65)*(.12*phase*pose.ringSpeed+.06*Math.sin(phase*.13+i))
      for(const [j,arc] of ring.arcs.entries()){this.tint(arc.material.color,p,'structural');this.tint(arc.material.emissive,p,j%2?'secondary':'accent');arc.material.emissiveIntensity=ringGain*(.45+.65*cue.floor+.5*hit)*(.3+.7*n('fixture-lighting',.8))}
    }
    for(const [i,prism] of this.prisms.entries()) {
      const drift=motion*n('platform-movement',.6)*n('fixture-movement',.7)
      prism.root.position.copy(prism.base);prism.root.position.y+=drift*.12*Math.sin(phase*.25+i)
      prism.root.rotation.set(.35+i*.45+drift*.035*phase,.3+i*.72+drift*.04*phase,.25+i*.38)
      prism.root.visible=n('fragment-formation',.7)>0&&i<Math.max(1,Math.ceil(n('fragment-formation',.7)*specCount))
      this.tint(prism.mesh.material.color,p,'structural');this.tint(prism.edge.material.color,p,i%2?'secondary':'accent');prism.edge.material.color.multiplyScalar(1.2+gain*1.5*n('platform-lighting',.8));prism.edge.material.opacity=.25+.55*n('platform-lighting',.8)
    }
    for(const marker of this.markers){this.tint(marker.material.color,p,'accent');marker.material.opacity=gain*n('crown-reactor',.8)*(.6+.25*cue.crown)}
    for(const [i,wave] of this.ripples.entries()){const f=(phase*.12*motion+i*.43)%1;wave.scale.setScalar(3.4+f*2.8);this.tint(wave.material.color,p,'accent');wave.material.opacity=gain*n('impact-waves',.65)*Math.max(hit,celestial*n('flash-accents',.45))*(1-f)*.25}
    const count=Math.floor((quality==='low'?30:PARTICLES)*n('particles',.65));this.particles.geometry.setDrawRange(0,count);this.tint(this.particles.material.color,p,'accent');this.particles.material.opacity=gain*(.15+.2*a('air')+.5*celestial*n('flash-accents',.45))
    for(let i=0;i<count;i++){
      const angle=seed(i*3)*TAU+phase*.13*motion,radius=1.3+seed(i*3+1)*3
      const x=(seed(i*3)-.5)*15,y=(seed(i*3+1)-.5)*10+motion*.05*Math.sin(phase*.1+i),z=-3+seed(i*3+2)*5
      this.particlePositions.set([x+(Math.cos(angle)*radius-x)*celestialMotion,y+(Math.sin(angle)*radius*.85+.2-y)*celestialMotion,z+(-1.2+seed(i*3+2)-z)*celestialMotion],i*3)
    }
    this.root.updateMatrixWorld(true)
    const reset=p.epoch!==this.lastEpoch,changed=phase!==this.lastPhase;if(reset)this.historyCount=0
    for(const [i,wrist] of this.sculpture.wrists.entries()) {
      wrist.getWorldPosition(this.position);this.root.worldToLocal(this.position)
      if(i<count&&p.on('model-visible'))this.position.toArray(this.particlePositions,i*3)
      if(changed||reset){const h=this.history[i]!;if(reset)for(const v of h)v.copy(this.position);else{for(let j=HISTORY-1;j>0;j--)h[j]!.copy(h[j-1]!);h[0]!.copy(this.position)}}
    }
    this.particles.geometry.attributes.position!.needsUpdate=true;this.particles.material.size=.012+.018*n('divine-conduits',.65)
    if(changed||reset)this.historyCount=Math.min(HISTORY,this.historyCount+1)
    let offset=0;if(quality!=='low'&&motion>0&&p.on('model-visible'))for(const h of this.history)for(let j=1;j<this.historyCount;j++){h[j-1]!.toArray(this.trailPositions,offset);h[j]!.toArray(this.trailPositions,offset+3);offset+=6}
    this.trails.geometry.setDrawRange(0,offset/3);this.trails.geometry.attributes.position!.needsUpdate=true;this.tint(this.trails.material.color,p,'accent');this.trails.material.opacity=gain*n('energy-trails',.55)*pose.trail*.22
    this.lastEpoch=p.epoch;this.lastPhase=phase
  }
  inspect(){return{...this.sculpture.inspect(),ringCount:this.rings.length,architecture:false,openBackground:true}}
  dispose(){if(this.disposed)return;this.disposed=true;this.sculpture.dispose();this.root.traverse(o=>{if((o as Three.InstancedMesh).isInstancedMesh)(o as Three.InstancedMesh).dispose()});for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
const specCount=6
