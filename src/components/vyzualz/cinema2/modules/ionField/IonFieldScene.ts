import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ION_FIELD_PALETTE, ionFieldFit } from './IonFieldDomain'
import { IonArcScheduler } from './IonArcScheduler'
import type { IonFieldPerformance } from './IonFieldPerformance'
import { IonStormClouds } from './IonStormClouds'
import { LightningArc, type ArcOptions } from './vendor/LightningArc.js'

const clamp01=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(a:number,b:number,n:number)=>{const t=clamp01((n-a)/(b-a));return t*t*(3-2*t)}
const LIGHTS={top:{position:[.2,1,.5],gain:2.2},under:{position:[-.15,-1,.45],gain:.35},left:{position:[-1,.2,-.4],gain:2.5},right:{position:[1,.1,-.4],gain:2.5},rim:{position:[0,.25,-1],gain:2.5}} as const
type LightName=keyof typeof LIGHTS
interface Hero{root:T.Object3D;matrix:T.Matrix4;center:T.Vector3;size:T.Vector3}
export interface IonFieldLevels{top:number;under:number;left:number;right:number;rim:number;fog:number;backdrop:number;blackout:number;activity:number;level:number}
/** ZIP-sourced lightning geometry and depth-aware volume rendering, hosted by the existing Three bridge. */
export class IonFieldScene{
 private readonly THREE:Cinema2ThreeLibrary['THREE']
 private readonly group:T.Group
 private readonly clouds:IonStormClouds
 private arc:LightningArc|null=null
 private arcKey=''
 private readonly nodes:{position:T.Vector3;active:boolean}[]=[]
 private readonly lights={} as Record<LightName,T.DirectionalLight>
 private readonly arcLights:T.PointLight[]=[]
 private readonly heroFill:T.DirectionalLight
 private readonly ambient:T.AmbientLight
 private readonly scheduler=new IonArcScheduler()
 private readonly scratch:T.Color
 private readonly environments=new Map<T.MeshStandardMaterial,number>()
 private hero:Hero|null=null
 private lastPerfTime=0
 private clock=0
 private sweep=0
 private previousDrop=0
 private dropAge=Infinity
 private lastStrike=0
 private heroScale=1
 private heroExtent:[number,number,number]=[1,1,1]
 private levels:IonFieldLevels={top:0,under:0,left:0,right:0,rim:0,fog:0,backdrop:0,blackout:0,activity:0,level:0}
 private disposed=false
 constructor(private readonly library:Cinema2ThreeLibrary,private readonly root:T.Object3D){
  const THREE=this.THREE=library.THREE;this.group=new THREE.Group();this.group.name='IonField';root.add(this.group);this.scratch=new THREE.Color()
  this.clouds=new IonStormClouds(library,this.group)
  for(let i=0;i<18;i++){const a=i*2.399963,r=i<12?3.2+(i%3)*.7:1.6;this.nodes.push({position:new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r*.7,Math.sin(i*1.83)*r*.8),active:true})}
  this.heroFill=new THREE.DirectionalLight(0xffffff,0);this.heroFill.name='IonHeroReadability';this.group.add(this.heroFill)
  this.ambient=new THREE.AmbientLight(0x102030,.02);this.group.add(this.ambient)
  for(const name of Object.keys(LIGHTS) as LightName[]){const spec=LIGHTS[name],light=new THREE.DirectionalLight(0xffffff,0);light.position.set(spec.position[0]*10,spec.position[1]*10,spec.position[2]*10);this.lights[name]=light;this.group.add(light)}
  for(let i=0;i<2;i++){const light=new THREE.PointLight(0x56bdff,0,2.4,2);this.arcLights.push(light);this.group.add(light)}
 }
 attachModel(root:T.Object3D){const THREE=this.THREE;root.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty())return
  root.traverse(object=>{const mesh=object as T.Mesh;if(!mesh.isMesh)return;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){const surface=material as T.MeshStandardMaterial;if(surface.isMeshStandardMaterial)this.environments.set(surface,surface.envMapIntensity)}})
  this.clouds.attach(root);this.hero={root,matrix:root.matrix.clone(),center:bounds.getCenter(new THREE.Vector3()),size:bounds.getSize(new THREE.Vector3())};root.matrixAutoUpdate=false
 }
 detachModel(root:T.Object3D){if(this.hero?.root!==root)return;this.clouds.detach();for(const [material,value] of this.environments)material.envMapIntensity=value;this.environments.clear();root.matrix.copy(this.hero.matrix);root.matrixAutoUpdate=true;this.hero=null}
 prepareRender(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,width:number,height:number){this.clouds.prepareRender(renderer,scene,camera,width,height)}
 private color(target:T.Color,rgb:readonly number[]){target.setRGB(rgb[0]!,rgb[1]!,rgb[2]!,this.THREE.SRGBColorSpace)}
 apply(p:IonFieldPerformance,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>){
  if(this.disposed)return
  const q=quality==='low'||quality==='medium'?quality:'high',program=p.program,r=p.response,motion=p.motion,safety=p.safety
  const dt=Math.max(0,Math.min(.25,p.time-this.lastPerfTime));this.lastPerfTime=p.time
  const energy=r.energy??0,kick=r.kick??0,drop=r.drop??0,build=r.build??0,bass=r.bass??0,high=r.high??0,intensity=p.n('intensity',.75),music=p.musicActive
    // Musical state. Activity is how busy the music is; the blackout is the dip just before a drop; the drop is a decaying flare.
    const activity = clamp01(.25 + .55 * energy + .35 * build + .4 * drop)
    const blackout = smooth(.55, .72, build) * (1 - drop)
    const level = intensity * (.55 + .9 * activity) * (1 - .92 * blackout)
    if (drop > .5 && this.previousDrop <= .5) this.dropAge = 0; else this.dropAge += dt
    this.previousDrop = drop
    this.clock += dt * p.n('filament-speed', 1, 0, 2) * program.speed * (.7 + .6 * activity) * safety
    this.sweep += dt * (.35 + .5 * program.sweep) * safety

    // Stage lighting levels.
    const rimBase = p.n('rim-light', .8) * program.rim
    const swing = program.sweep * .5 * Math.sin(this.sweep * 2.1)
    const left = clamp01(rimBase * (.45 + .3 * high + .4 * kick + .5 * drop) * (1 + swing)) * (1 - .9 * blackout)
    const right = clamp01(rimBase * (.45 + .3 * high + .4 * kick + .5 * drop) * (1 - swing)) * (1 - .9 * blackout)
    const top = clamp01(p.n('key-light', .7) * program.key * (.55 + .3 * energy + .5 * drop)) * (1 - .93 * blackout)
    const under = clamp01(p.n('under-light', .4) * program.under * (.5 + .4 * bass + .4 * kick)) * (1 - .95 * blackout)
    const rim = clamp01(rimBase * (.4 + .9 * kick + .6 * drop)) * (1 - .95 * blackout)
    const fog = p.n('fog', .5) * program.fog
    const backdrop = intensity * (.45 + .5 * activity) * (1 - .9 * blackout) + .25 * drop
    this.levels = { top, under, left, right, rim, fog, backdrop, blackout, activity, level }

    // The model stays still; only the shared camera orbits it.
    const hero = this.hero
    if (hero) {
      const fit = ionFieldFit(hero.size) * p.n('model-scale', 1, .5, 1.2), rad = Math.PI / 180
      const yaw = p.n('model-yaw', 0, -180, 180) * rad
      const bob = 0
      this.heroScale = fit; this.heroExtent = [hero.size.x * fit, hero.size.y * fit, hero.size.z * fit]
      const THREE = this.THREE
      const transform = new THREE.Matrix4().compose(new THREE.Vector3(0, bob, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(fit, fit, fit))
        .multiply(new THREE.Matrix4().makeTranslation(-hero.center.x, -hero.center.y, -hero.center.z)).multiply(hero.matrix)
      hero.root.matrix.copy(transform); hero.root.matrixWorldNeedsUpdate = true
    }


  for(const material of this.environments.keys())material.envMapIntensity=p.n('reflection',.6)*.16*intensity
  if(this.hero){this.hero.root.updateWorldMatrix(true,true)
   for(let i=12;i<this.nodes.length;i++){const direction=new this.THREE.Vector3(Math.cos(i*2.399963),Math.sin(i*2.399963)*.8,Math.sin(i*1.83)).normalize(),origin=direction.clone().multiplyScalar(7),worldOrigin=this.group.localToWorld(origin.clone()),worldCenter=this.group.localToWorld(new this.THREE.Vector3())
    const hit=new this.THREE.Raycaster(worldOrigin,worldCenter.sub(worldOrigin).normalize()).intersectObject(this.hero.root,true)[0]
    this.nodes[i]!.active=!!hit;if(hit)this.nodes[i]!.position.copy(this.group.worldToLocal(hit.point.clone())).addScaledVector(direction,.015)
   }
  }
  const maxChains=q==='low'?1:q==='medium'?2:3,chains=Math.max(1,Math.min(maxChains,Math.round(p.n('lightning-chains',2,1,3)*p.n('filament-density',.6,.1,1)+.4)))
  const iterations=q==='low'?5:6,branches=Math.round(p.n('lightning-branches',3,1,4)),roughness=p.n('lightning-roughness',.85,.1,1),straightness=p.n('lightning-straightness',.68,.1,1)
  const key=[chains,iterations,branches,roughness.toFixed(2),straightness.toFixed(2)].join(':')
  if(key!==this.arcKey){this.arc?.dispose();this.arc=new LightningArc(this.group,{nodes:this.nodes,chainCount:chains,chainMaxLen:3,chainHops:2,gapMin:.7,gapMax:6.5,radius:.009,maxIterations:iterations,maxSubrayRecursion:2,ramification:branches,roughness,straightness,seed:1202});this.arcKey=key;this.arc.material.uniforms.uPower={value:1};this.arc.material.fragmentShader='uniform float uPower;\n'+this.arc.material.fragmentShader.replace('col * intensity,','col * intensity * uPower,');this.arc.material.needsUpdate=true}
  const arc=this.arc!
  arc.setOption('chainHops',Math.round(p.n('lightning-hops',2,1,3)));arc.setOption('radius',p.n('lightning-radius',.009,.003,.04));arc.setOption('glow',p.n('lightning-glow',5,0,12)*level)
  this.color(this.scratch,p.color('secondary'));arc.material.uniforms.uColorCore!.value.copy(this.scratch)
  this.color(this.scratch,p.color('primary'));arc.material.uniforms.uColorEdgeA!.value.copy(this.scratch)
  this.color(this.scratch,p.color('accent'));arc.material.uniforms.uColorEdgeB!.value.copy(this.scratch)
  const active=this.scheduler.update({dt,activity,kick,dropAge:this.dropAge,pull:build,rate:level>.004?p.n('arc-rate',.5)*program.arcs:0,motion,music})
  const newest=Math.max(0,...active.map(a=>a.id));arc.setOption('retarget',this.lastStrike===0||newest>this.lastStrike);if(newest)this.lastStrike=newest
  arc.setVisible(level>.004&&motion!=='lockoff');if(safety>0)arc.update(this.clock)
  // Source geometry evolves continuously; only bright illumination events use the flash scheduler.
  const glow=p.n('arc-intensity',1,0,1.5),levels:Record<LightName,number>={top,under,left,right,rim}
  for(const name of Object.keys(LIGHTS) as LightName[]){const light=this.lights[name];this.color(light.color,p.color(name==='top'||name==='rim'?'secondary':'primary'));light.intensity=LIGHTS[name].gain*levels[name]*intensity;light.visible=true}
  this.ambient.intensity=.025*intensity
  if(camera)this.heroFill.position.fromArray(camera.position)
  this.color(this.heroFill.color,p.color('secondary'));this.heroFill.intensity=p.n('key-light',.7)*intensity*(.55+.6*drop)*(1-.9*blackout)
  const peak=Math.max(0,...active.map(strike=>strike.power*Math.exp(-this.scheduler.age(strike)/.11)))
  arc.material.uniforms.uPower!.value=glow*level*(2.5+peak*2)
  const channels=arc._bolts.filter(bolt=>bolt.srcIdx>=0&&bolt.dstIdx>=0)
  for(let i=0;i<2;i++){const strike=active[i],light=this.arcLights[i]!,channel=channels[i%Math.max(1,channels.length)]
   let power=0
   if(channel&&motion!=='lockoff'){
    const source=this.nodes[channel.srcIdx]!.position,target=this.nodes[channel.dstIdx]!.position
    const contact=channel.srcIdx>=12?source:channel.dstIdx>=12?target:null
    if(contact)light.position.copy(contact).addScaledVector(contact.clone().normalize(),.28)
    else light.position.copy(source).lerp(target,.5)
    power=glow*level*(.45+(strike?strike.power*Math.exp(-this.scheduler.age(strike)/.11)*2:0))
   }
   light.intensity=power*28;light.visible=true;this.color(light.color,p.color('accent'))
   this.clouds.flash(i,light.position.toArray(),power)
  }
  this.clouds.update(this.clock,fog,q,camera,{extinction:p.n('cloud-extinction',.7,0,2),scale:p.n('cloud-scale',1.15,.3,3),erosion:p.n('cloud-erosion',.45,.1,.65),wind:p.n('cloud-wind',1,0,3),radius:p.n('cloud-radius',6,3,10),height:p.n('cloud-height',8,3,12),light:p.n('cloud-light',.3,0,3)*intensity/.75})
 }
 estimateGpuBytes(){let bytes=this.clouds.estimateGpuBytes();for(const bolt of this.arc?._bolts??[]){for(const attr of Object.values(bolt.strike.attributes))bytes+=attr.array.byteLength;bytes+=bolt.strike.index?.array.byteLength??0}return bytes}
 inspect(){return {filaments:this.arc?._bolts.filter(b=>b.srcIdx>=0).length??0,arcsActive:this.scheduler.inspect().active,arcsFiredLastSecond:this.scheduler.inspect().firedLastSecond,heroAttached:!!this.hero,heroFit:this.heroScale,levels:{...this.levels},clock:this.clock,lightningRenderer:'eXoddiS-LightningArc',volume:this.clouds.inspect()}}
 dispose(){if(this.disposed)return;this.disposed=true;this.arc?.dispose();for(const [material,value] of this.environments)material.envMapIntensity=value;this.environments.clear();this.clouds.dispose();this.heroFill.dispose();for(const light of this.arcLights)light.dispose();for(const light of Object.values(this.lights))light.dispose();if(this.hero){this.hero.root.matrix.copy(this.hero.matrix);this.hero.root.matrixAutoUpdate=true}this.group.removeFromParent()}
}
export {ION_FIELD_PALETTE}
