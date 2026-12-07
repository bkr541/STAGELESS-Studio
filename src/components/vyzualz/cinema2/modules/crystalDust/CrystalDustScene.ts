import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { CrystalDustPerformance } from './CrystalDustPerformance'
import { CRYSTAL_DUST_LIMITS, crystalDustFit } from './CrystalDustDomain'
import { CRYSTAL_DUST_VERTEX, CRYSTAL_DUST_FRAGMENT } from './CrystalDustShaders'
import { CrystalDustShedding, CrystalDustShockwaves, CRYSTAL_DUST_SHEDDING_LIMITS } from './CrystalDustDynamics'
import { CrystalDustOutline, crystalDustBeatLighting, crystalDustSpinTurns } from './CrystalDustOutline'

const random=(i:number)=>{let n=Math.imul(i+1202,374761393);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296}
interface Hero{root:T.Object3D;matrix:T.Matrix4;matrixAutoUpdate:boolean;visible:boolean;center:T.Vector3;size:T.Vector3}
/** World-space crystals, embers and model-sampled shedding in the shared Three scene. */
export class CrystalDustScene{
 private readonly group:T.Group
 private readonly clouds:T.Points<T.BufferGeometry,T.ShaderMaterial>[]=[]
 private readonly lights:T.DirectionalLight[]=[]
 private readonly ambient:T.AmbientLight
 private readonly glint:T.PointLight
 private readonly emberLight:T.PointLight
 private readonly haze:T.FogExp2
 private readonly viewport:T.Vector2
 private fogScene:T.Scene|null=null
 private previousFog:T.Fog|T.FogExp2|null=null
 private readonly environments=new Map<T.MeshStandardMaterial,number>()
 private readonly shadows=new Map<T.Mesh,readonly [boolean,boolean]>()
 private hero:Hero|null=null
 private effectPhase=0
 private readonly shedding:CrystalDustShedding
 private readonly shockwaves:CrystalDustShockwaves
 private phase=0
 private flowPhase=0
 private emberPhase=0
 private lastPhase:number|null=null
 private epoch=-1
 private burst=0
 private current=0
 private heroFit=1
 private heroRadius=1.4
 private minClearance=.3
 private hazeDensity=.012
 private disposed=false
 private readonly outline:CrystalDustOutline
 private readonly outlineColor:T.Color
 private readonly alternateColor:T.Color
 private spinTurns=0
 private look='chase'
 constructor(private readonly lib:Cinema2ThreeLibrary,root:T.Object3D){
  const THREE=lib.THREE;this.group=new THREE.Group();this.group.name='CrystalDust';root.add(this.group);this.viewport=new THREE.Vector2()
  this.shedding=new CrystalDustShedding(lib,this.group);this.shockwaves=new CrystalDustShockwaves(lib)
  for(const kind of ['crystals','embers','shedding'] as const){
   const geometry=kind==='shedding'?this.shedding.geometry:new THREE.BufferGeometry()
   if(kind!=='shedding'){
    const count=CRYSTAL_DUST_LIMITS.high[kind],positions=new Float32Array(count*3),seeds=new Float32Array(count*4)
    for(let i=0;i<count;i++)for(let k=0;k<4;k++)seeds[i*4+k]=random(i*7+k+(kind==='embers'?50000:0))
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,4));geometry.setDrawRange(0,0)
   }
   const uniforms:Record<string,T.IUniform>={}
   for(const key of ['Phase','Size','Viewport','HeroRadius','Clearance','Spread','Current','Burst','Wind','Rise','Sparkle','Safety','Intensity','Glow','Haze','Currents','Tightness','Build','ShedTime','ShockStrength','OutlineFlash','OutlineMode','OutlineSide','OutlineHead','OutlineSnare'])uniforms[`u${key}`]={value:0}
   for(const key of ['Primary','Secondary','Accent','Ember','Background','OutlineColor','OutlineAlternate'])uniforms[`u${key}`]={value:new THREE.Color()}
   uniforms.uWaves={value:this.shockwaves.fronts}
   uniforms.uGlintPosition={value:new THREE.Vector3(-3,4,3)}
   const material=new THREE.ShaderMaterial({uniforms,defines:kind==='embers'?{EMBER:1}:kind==='shedding'?{SHED:1}:{},vertexShader:CRYSTAL_DUST_VERTEX,fragmentShader:CRYSTAL_DUST_FRAGMENT,transparent:true,depthTest:true,depthWrite:false,blending:kind==='embers'?THREE.AdditiveBlending:THREE.NormalBlending})
   const points=new THREE.Points(geometry,material);points.name=kind==='crystals'?'CrystalGrains':kind==='embers'?'FloatingEmbers':'SurfaceDust';points.frustumCulled=false;this.group.add(points);this.clouds.push(points)
  }
  this.ambient=new THREE.AmbientLight(0xffffff,.08);this.group.add(this.ambient)
  for(let i=0;i<3;i++){const light=new THREE.DirectionalLight(0xffffff,1);this.group.add(light);this.lights.push(light)}
  this.glint=new THREE.PointLight(0xffffff,3,18,2);this.group.add(this.glint)
  this.emberLight=new THREE.PointLight(0xff7733,.4,12,2);this.emberLight.position.set(-2,-1.8,2);this.group.add(this.emberLight)
  this.haze=new THREE.FogExp2(0x010101,this.hazeDensity)
  this.outline=new CrystalDustOutline(lib);this.outlineColor=new THREE.Color();this.alternateColor=new THREE.Color()
 }
 attachModel(root:T.Object3D){const THREE=this.lib.THREE;root.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty())return
  this.hero={root,matrix:root.matrix.clone(),matrixAutoUpdate:root.matrixAutoUpdate,visible:root.visible,center:bounds.getCenter(new THREE.Vector3()),size:bounds.getSize(new THREE.Vector3())};root.matrixAutoUpdate=false
  root.traverse(object=>{const mesh=object as T.Mesh;if(!mesh.isMesh)return;this.shadows.set(mesh,[mesh.castShadow,mesh.receiveShadow]);mesh.castShadow=mesh.receiveShadow=true
   for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){const m=material as T.MeshStandardMaterial;if(m.isMeshStandardMaterial)this.environments.set(m,m.envMapIntensity)}
  })
  this.shedding.attach(root);this.shockwaves.reset();this.outline.attach(root)
 }
 detachModel(root:T.Object3D){if(!this.hero||this.hero.root!==root)return;root.matrix.copy(this.hero.matrix);root.matrixAutoUpdate=this.hero.matrixAutoUpdate;root.matrixWorldNeedsUpdate=true;root.visible=this.hero.visible;this.hero=null;this.outline.detach();this.shedding.detach();this.shockwaves.reset()
  for(const [m,value] of this.environments)m.envMapIntensity=value;this.environments.clear();for(const [mesh,[cast,receive]] of this.shadows){mesh.castShadow=cast;mesh.receiveShadow=receive}this.shadows.clear()
 }
 prepareRender(renderer:T.WebGLRenderer,scene:T.Scene){if(this.fogScene!==scene){this.fogScene=scene;this.previousFog=scene.fog}scene.fog=this.hazeDensity>0?this.haze:null;renderer.getDrawingBufferSize(this.viewport);this.outline.setViewport(this.viewport);for(const points of this.clouds)points.material.uniforms.uViewport!.value=this.viewport.y}
 private tint(color:T.Color,rgb:readonly number[]){color.setRGB(rgb[0]!,rgb[1]!,rgb[2]!,this.lib.THREE.SRGBColorSpace)}
 apply(p:CrystalDustPerformance,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>){
  if(this.disposed)return
  const n=(k:string,d:number,a=0,b=1)=>p.n(k,d,a,b),r=p.response,program=p.program,movement=n('movement',.65)*p.safety
  const reset=this.epoch!==p.epoch||(this.lastPhase!==null&&p.phase<this.lastPhase)
  if(reset){this.phase=0;this.flowPhase=0;this.emberPhase=0;this.effectPhase=0;this.shedding.reset();this.shockwaves.reset();this.epoch=p.epoch;this.current=0;this.burst=0}
  const moving=p.running&&movement>0
  const effectDelta=!reset&&moving&&this.lastPhase!==null?Math.max(0,Math.min(1,p.phase-this.lastPhase))*movement:0
  this.effectPhase+=effectDelta
  if(moving){this.current=(r.build??0)*n('build-current',.8);this.burst=(r.drop??0)*n('burst-spread',.8)}
  if(moving&&this.lastPhase!==null){
   const delta=Math.max(0,Math.min(1,p.phase-this.lastPhase))*movement*n('flow-speed',.7,0,2)*program.speed
   this.phase+=delta
   // Integrate velocity: changing current/rise never re-times the entire particle history.
   this.flowPhase+=delta*n('circulation',.6)*(program.circulation+this.current)*.09
   this.emberPhase+=delta*n('ember-rise',.7,0,2)*program.rise
  }
  this.lastPhase=p.phase
  const intensity=n('intensity',.8)*(1-.7*(r.silence??0)),reflection=n('reflection',.3),emberGlow=n('ember-glow',.65),clearance=n('clearance',.3,.1,1.2)
  this.group.visible=intensity>0;this.minClearance=clearance
  this.tint(this.haze.color,p.color('background'));this.hazeDensity=n('haze',.012,0,.06);this.haze.density=this.hazeDensity
  // Rotation is relative to the camera, so the orbit never speeds up or slows the turn the viewer sees.
  const reduced=p.safety<1,beatsPerTurn=Number(p.text('logo-rotation','16'))||0
  if(p.safety>0)this.spinTurns=crystalDustSpinTurns(p.beat,beatsPerTurn*(reduced?2:1),reduced?0:n('beat-snap',.6))
  const facing=beatsPerTurn>0&&camera?Math.atan2(camera.position[0],camera.position[2]):0,yaw=facing+this.spinTurns*Math.PI*2+n('model-yaw',0,-180,180)*Math.PI/180
  if(this.hero){const hero=this.hero,THREE=this.lib.THREE,fit=crystalDustFit(hero.size)*n('model-scale',1,.5,1.2);this.heroFit=fit;this.heroRadius=hero.size.length()*fit*.5
   const matrix=new THREE.Matrix4().compose(new THREE.Vector3(),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0)),new THREE.Vector3(fit,fit,fit)).multiply(new THREE.Matrix4().makeTranslation(-hero.center.x,-hero.center.y,-hero.center.z)).multiply(hero.matrix)
   hero.root.matrix.copy(matrix);hero.root.matrixWorldNeedsUpdate=true;hero.root.visible=hero.visible&&intensity>0
  }
  for(const m of this.environments.keys())m.envMapIntensity=reflection*intensity*.6
  const q=quality==='low'||quality==='medium'?quality:'high',caps=CRYSTAL_DUST_LIMITS[q]
  const surface=n('surface-shedding',.7),counts=[Math.min(caps.crystals,Math.round(n('crystal-count',2800,0,6000))),Math.min(caps.embers,Math.round(n('ember-count',240,0,640))),CRYSTAL_DUST_SHEDDING_LIMITS[q]]
  this.shockwaves.advance(effectDelta,n('shockwave-speed',1,0,2),p.kickEvent??null,p.dropEvent??null,this.heroRadius+clearance,moving&&n('shockwave-strength',.7)>0,p.safety)
  this.shedding.advance(effectDelta,this.effectPhase,260*surface*(1+this.current*2.5)*CRYSTAL_DUST_SHEDDING_LIMITS[q]/CRYSTAL_DUST_SHEDDING_LIMITS.high,q)
  // The glint lamp and its matching shader direction share this steady phase.
  this.glint.position.set(Math.sin(this.phase*.06)*4,2.5,Math.cos(this.phase*.06)*4)
  for(const [i,points] of this.clouds.entries()){
   points.geometry.setDrawRange(0,counts[i]!);points.visible=counts[i]!>0&&(i===0||i===1&&emberGlow>0||i===2&&surface>0&&!!this.hero)
   const u=points.material.uniforms,scalar:Record<string,number>={Currents:n('dust-currents',.85),Tightness:n('wisp-tightness',.65),Build:this.current,ShedTime:this.effectPhase,ShockStrength:n('shockwave-strength',.7),Phase:this.phase,Size:n('particle-size',1,.4,2),HeroRadius:this.heroRadius,Clearance:clearance,Spread:n('field-spread',1,.7,1.4)*program.spread,Current:this.flowPhase,Burst:this.burst,Wind:n('wind',.4)*program.wind,Rise:this.emberPhase,Sparkle:n('sparkle',.7)*program.glint*n('glint-light',.6),Safety:p.safety,Intensity:intensity*(1-.25*(r.vocal??0)),Glow:emberGlow,Haze:this.hazeDensity}
   for(const [key,value] of Object.entries(scalar))u[`u${key}`]!.value=value
   for(const key of ['primary','secondary','accent','ember','background'] as const)this.tint(u[`u${key[0]!.toUpperCase()+key.slice(1)}`]!.value as T.Color,p.color(key))
   ;(u.uGlintPosition!.value as T.Vector3).copy(this.glint.position)
  }
  const eye=camera?.position??[0,.5,7.5],key=n('key-light',.8)*intensity,rim=n('rim-light',.7)*intensity
  this.lights[0]!.position.set(eye[0]-2,eye[1]+3,eye[2]);this.lights[0]!.intensity=key*2.5
  this.lights[1]!.position.set(-5,3,-4);this.lights[2]!.position.set(4,-2,-3);for(const light of this.lights.slice(1))light.intensity=rim*2
  for(const light of this.lights)this.tint(light.color,p.color('accent'))
  // Beat lighting: the two rim lights trade hits, and the outline plays its look. Lock Off keeps both steady.
  const build=r.build??0,drop=r.drop??0,beat=crystalDustBeatLighting(p.beat,p.text('outline-mode','sequence'),build,drop),swing=n('light-choreography',.6)*p.safety
  this.look=beat.look;this.tint(this.outlineColor,p.color('outline'));this.tint(this.alternateColor,p.color('accent'))
  for(const [i,light] of this.lights.slice(1).entries()){const lit=beat.side===i;light.intensity*=Math.max(0,1+swing*(lit?2.2*beat.pulse-.4:-.7));if(lit)light.color.lerp(this.outlineColor,swing)}
  const still=p.safety===0,live=p.safety
  const outlineFrame={width:n('outline-width',5,1,12),brightness:n('outline-brightness',.7)*intensity,mode:still?2:beat.shaderMode,pulse:still?.25:beat.pulse*live,downbeat:beat.downbeat*live,side:beat.side,head:beat.head,build:build*live,drop:drop*live,kick:(r.kick??0)*live,snare:(r.snare??0)*live}
  this.outline.apply(outlineFrame,this.outlineColor,this.alternateColor,quality!=='low')
  for(const points of this.clouds){
   const u=points.material.uniforms
   u.uOutlineFlash!.value=still||this.outline.count===0?0:outlineFrame.brightness*Math.min(1,beat.pulse+.3*outlineFrame.kick+.5*outlineFrame.drop)*live
   u.uOutlineMode!.value=outlineFrame.mode;u.uOutlineSide!.value=outlineFrame.side;u.uOutlineHead!.value=outlineFrame.head;u.uOutlineSnare!.value=outlineFrame.snare
   ;(u.uOutlineColor!.value as T.Color).copy(this.outlineColor);(u.uOutlineAlternate!.value as T.Color).copy(this.alternateColor)
  }
  this.glint.intensity=n('glint-light',.6)*intensity*(6+this.burst*4);this.tint(this.glint.color,p.color('accent'))
  this.emberLight.intensity=counts[1]!>0?emberGlow*intensity*.7:0;this.tint(this.emberLight.color,p.color('ember'));this.ambient.intensity=intensity*.12;this.tint(this.ambient.color,p.color('secondary'))

 }
 inspect(){return {heroAttached:!!this.hero,heroFit:this.heroFit,heroRadius:this.heroRadius,crystals:this.clouds[0]!.geometry.drawRange.count,embers:this.clouds[1]!.visible?this.clouds[1]!.geometry.drawRange.count:0,batches:3,dustCurrents:this.clouds[0]!.material.uniforms.uCurrents!.value,shockwaveStrength:this.clouds[0]!.material.uniforms.uShockStrength!.value,shedding:{...this.shedding.inspect(this.effectPhase),enabled:this.clouds[2]!.visible},shockwaves:this.shockwaves.active,waveFronts:this.shockwaves.fronts.map(w=>w.toArray()),effectPhase:this.effectPhase,minimumClearance:this.minClearance,spinTurns:this.spinTurns,outlineLook:this.look,outlineMeshes:this.outline.count,phase:this.phase,current:this.current,burst:this.burst,depthTest:this.clouds.every(p=>p.material.depthTest),geometry:'world-space-crystal-grains-and-buoyant-embers'}}
 estimateGpuBytes(){return this.clouds.reduce((sum,p)=>sum+Object.values(p.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),0)}
 dispose(){if(this.disposed)return;this.disposed=true;if(this.hero)this.detachModel(this.hero.root);this.outline.dispose();this.shedding.dispose();if(this.fogScene&&(this.fogScene.fog===this.haze||this.fogScene.fog===null))this.fogScene.fog=this.previousFog;for(const p of this.clouds){if(p.geometry!==this.shedding.geometry)p.geometry.dispose();p.material.dispose()}for(const l of [...this.lights,this.glint,this.emberLight])l.dispose();this.group.removeFromParent()}
}
