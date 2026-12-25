import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ArcAngelSculpture } from './ArcAngelSculpture'
import { ArcAngelCelestialGeometry, type ArcAngelOrbModels } from './ArcAngelCelestialGeometry'
import { blendArcAngelPose, clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import type { ArcAngelPerformance } from './ArcAngelPerformance'

const TAU=Math.PI*2,HISTORY=12,PARTICLES=90
const seed=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)}

/** Open reference composition. Scene content only; the shared bridge owns the production render path. */
export class ArcAngelScene {
  private readonly geometry=new Set<Three.BufferGeometry>()
  private readonly materials=new Set<Three.Material>()
  private readonly sculpture:ArcAngelSculpture
  private readonly celestial:ArcAngelCelestialGeometry
  private readonly sky:Three.ShaderMaterial
  private readonly ripples:Three.Mesh<Three.TorusGeometry,Three.MeshBasicMaterial>[]=[]
  private readonly particles:Three.Points<Three.BufferGeometry,Three.PointsMaterial>
  private readonly particlePositions=new Float32Array(PARTICLES*3)
  private readonly trails:Three.LineSegments<Three.BufferGeometry,Three.LineBasicMaterial>
  private readonly trailPositions=new Float32Array(2*(HISTORY-1)*6)
  private readonly history:Three.Vector3[][]=[]
  private readonly position:Three.Vector3
  private readonly lights:{light:Three.PointLight;role:'orbit-warm'|'orbit-cool'|'halo'|'backlight-left'|'backlight-right'|'low-fill'}[]=[]
  private lastEpoch=-1;private lastPhase=NaN;private historyCount=0
  private disposed=false

  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:Three.Object3D,bodySource?:Three.Object3D,wingSource?:Three.Object3D,orbModels?:ArcAngelOrbModels) {
    const T=lib.THREE;this.position=new T.Vector3();this.sculpture=new ArcAngelSculpture(lib,root,bodySource,wingSource)
    this.sky=this.mat(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{background:{value:new T.Color()},warm:{value:new T.Color()},cool:{value:new T.Color()},beamWidth:{value:.55},celestial:{value:0},sweep:{value:0}},vertexShader:'varying vec3 skyPosition; void main(){skyPosition=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
      varying vec3 skyPosition; uniform vec3 background,warm,cool; uniform float beamWidth,celestial,sweep;
      void main(){
        vec3 d=normalize(skyPosition);
        vec3 peach=mix(warm,vec3(1.0,.83,.68),.55),teal=mix(cool,vec3(.22,.45,.52),.45);
        float glow=exp(-pow((d.x+.56)/.50,2.)-pow((d.y-.58)/.48,2.));
        float blue=exp(-pow((d.x-.62)/.75,2.)-pow((d.y-.30)/.75,2.));
        vec2 origin=vec2(-.68+.34*sin(sweep*.21),.78+.12*sin(sweep*.17+1.));
        vec2 delta=d.xy-origin;float angle=atan(delta.x,-delta.y);
        float rays=pow(.5+.5*sin(angle*22.+sin(angle*5.)*.6+sweep*.35),mix(10.,3.,beamWidth));
        // A second, cooler source sweeping in from the opposite side, so the light is never fixed to one corner.
        vec2 deltaB=d.xy-vec2(.72+.30*sin(sweep*.16+2.),.55+.15*sin(sweep*.23));float angleB=atan(deltaB.x,-deltaB.y);
        float raysB=pow(.5+.5*sin(angleB*17.-sweep*.28+sin(angleB*4.)*.5),mix(10.,3.,beamWidth))*exp(-length(deltaB)*1.0)*smoothstep(-.4,.3,d.y)*smoothstep(-.5,.5,d.x);
        float falloff=exp(-length(delta)*.9)*smoothstep(-.45,.35,d.y)*smoothstep(.55,-.50,d.x);
        vec3 field=background*1.6+teal*.020+vec3(.002,.003,.004);
        field+=peach*(glow*.38+rays*falloff*.30)*(1.+celestial*1.4)+teal*blue*(.10+celestial*.12)+teal*raysB*.16*(1.+celestial);
        float crownRay=exp(-pow(d.x/.16,2.))*smoothstep(-.05,.7,d.y);
        field+=mix(peach,teal,.35)*crownRay*celestial*.18;
        gl_FragColor=vec4(field,1.);
        #include <colorspace_fragment>
      }`}))
    const sky=new T.Mesh(this.geo(new T.SphereGeometry(42,32,16)),this.sky);sky.name='arc-angel-open-atmosphere';sky.renderOrder=-100;root.add(sky)
    this.celestial=new ArcAngelCelestialGeometry(lib,root,orbModels)
    const waveGeometry=this.geo(new T.TorusGeometry(1,.008,5,160))
    for(let i=0;i<2;i++){const wave=new T.Mesh(waveGeometry,this.mat(new T.MeshBasicMaterial({color:0xf2d1ae,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})));wave.position.set(0,.1,-1.3-i*.3);root.add(wave);this.ripples.push(wave)}
    const particles=this.geo(new T.BufferGeometry());particles.setAttribute('position',new T.BufferAttribute(this.particlePositions,3).setUsage(T.DynamicDrawUsage));this.particles=new T.Points(particles,this.mat(new T.PointsMaterial({color:0xe6e9df,size:.016,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending})));this.particles.frustumCulled=false;root.add(this.particles)
    const trails=this.geo(new T.BufferGeometry());trails.setAttribute('position',new T.BufferAttribute(this.trailPositions,3).setUsage(T.DynamicDrawUsage));this.trails=new T.LineSegments(trails,this.mat(new T.LineBasicMaterial({color:0xf8e8d3,transparent:true,opacity:.2,depthWrite:false,blending:T.AdditiveBlending})));this.trails.frustumCulled=false;root.add(this.trails)
    // Moving lights that follow the performance: they sweep around the figure, flare at the halo and spill from the diagram, so the angel and the
    // satellites are lit from changing directions instead of one fixed corner. The pool never changes size, so no shader is rebuilt.
    for(const role of ['orbit-warm','orbit-cool','halo','backlight-left','backlight-right','low-fill'] as const){const light=new T.PointLight(0xffffff,0,role==='halo'?9:18,2);light.name=`arc-angel-light-${role}`;root.add(light);this.lights.push({light,role})}
    for(let i=0;i<2;i++)this.history.push(Array.from({length:HISTORY},()=>new T.Vector3()))
  }
  private geo<G extends Three.BufferGeometry>(g:G):G{this.geometry.add(g);return g}
  private mat<M extends Three.Material>(m:M):M{this.materials.add(m);return m}
  private tint(c:Three.Color,p:ArcAngelPerformance,key:Parameters<ArcAngelPerformance['color']>[0]){const v=p.color(key);c.setRGB(v[0]!,v[1]!,v[2]!,this.lib.THREE.SRGBColorSpace)}
  private applyLights(p:ArcAngelPerformance,quality:string,gain:number,hit:number,motion:number){
    const n=(key:string,fallback:number)=>p.n(key,fallback),a=(key:string)=>p.response[key]??0
    const time=p.ambient??p.phase,live=quality==='low'?0:1,strength=gain*n('selective-light',.7)*live
    const cue=blendArcAngelStage(p.weights,p.phase),bass=(a('bass')+a('sub'))*.5,high=(a('high')+a('air'))*.5
    const warm=p.color('primary'),cool=p.color('secondary'),accent=p.color('accent')
    for(const {light,role} of this.lights){
      const source=role==='orbit-cool'||role==='backlight-right'?cool:role==='halo'?accent:warm
      light.color.setRGB(source[0]!,source[1]!,source[2]!,this.lib.THREE.SRGBColorSpace)
      switch(role){
        case 'orbit-warm':case 'orbit-cool':{
          // Two sweeps circling the figure in opposite phase, rising and falling as they go.
          const angle=time*.27*(motion>0?1:0)*(role==='orbit-warm'?1:-1)+(role==='orbit-warm'?0:Math.PI*.8),radius=4.6
          light.position.set(Math.sin(angle)*radius,1.1+1.9*Math.sin(time*.19+(role==='orbit-warm'?0:2)),Math.cos(angle)*radius*.8+.8)
          light.intensity=strength*17*(.5+.5*cue.fixture+.9*(role==='orbit-warm'?bass:high)+hit)
          break
        }
        case 'halo':
          light.position.set(0,2.5+this.sculpture.root.position.y,.2)
          light.intensity=strength*9*(.7+.7*cue.crown+1.2*clamp01(a('kick')+a('drop'))*n('flash-accents',.45)+.6*a('build'))
          break
        case 'backlight-left':case 'backlight-right':{
          const left=role==='backlight-left'
          light.position.set(left?-3.2:3.2,.6+.5*Math.sin(time*.23+(left?0:1.7)),-2.6)
          light.intensity=strength*15*(left?this.celestial.glow.left:this.celestial.glow.right)*(.5+.5*cue.conduit)
          break
        }
        case 'low-fill':
          light.position.set(Math.sin(time*.14)*2.4,-3.3,3.6)
          light.intensity=strength*8*(.45+.8*bass+.4*high)
          break
      }
    }
  }
  apply(p:ArcAngelPerformance,quality:string) {
    if(this.disposed)return
    const n=(key:string,fallback:number,min=0,max=1)=>p.n(key,fallback,min,max),a=(key:string)=>p.response[key]??0,phase=p.phase
    const pose=blendArcAngelPose(p.weights,phase),cue=blendArcAngelStage(p.weights,phase),motion=p.safety*n('movement',.95),gain=n('intensity',.75)*(1-.78*a('silence'))
    const hit=clamp01(a('kick')*.4+a('snare')*.28+a('drop')*.7)*n('flash-accents',.45)
    const celestial=p.choreographyActive?clamp01(a('drop-pose')):0,celestialMotion=celestial*motion
    this.sculpture.apply(p,quality,gain)
    this.tint(this.sky.uniforms.background!.value as Three.Color,p,'background');this.tint(this.sky.uniforms.warm!.value as Three.Color,p,'primary');this.tint(this.sky.uniforms.cool!.value as Three.Color,p,'secondary');this.sky.uniforms.beamWidth!.value=n('beam-width',.55)
    this.sky.uniforms.celestial!.value=celestial*n('atmosphere',.28)*Math.min(1,n('flash-accents',.45)*2)
    this.celestial.apply(p,gain,quality)
    this.sky.uniforms.sweep!.value=(p.ambient??phase)*motion
    this.applyLights(p,quality,gain,hit,motion)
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
  inspect(){return{...this.sculpture.inspect(),...this.celestial.inspect(),architecture:false,openBackground:true}}
  dispose(){if(this.disposed)return;this.disposed=true;this.sculpture.dispose();this.celestial.dispose();this.root.traverse(o=>{if((o as Three.InstancedMesh).isInstancedMesh)(o as Three.InstancedMesh).dispose()});for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();this.root.clear()}
}
