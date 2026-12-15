import type * as Three from 'three'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { MOSAIC_COLORS, MOSAIC_CAPACITY, TAU, clamp, mosaicBand, mosaicBlend, mosaicChannel, mosaicPose, mosaicTileTilt, type MosaicGroupPose, type MosaicMotion } from './MosaicDomain'

export interface MosaicLook extends MosaicMotion {
  thickness:number;waveRate:number;formationTransition:number;reset:boolean;
  mode:string;visible:boolean;fit:string;layout:string;grouping:string;scale:number;offsetX:number;offsetY:number;angle:number;opacity:number;brightness:number;transition:number;
  reflection:number;spill:number; colors:{[K in keyof typeof MOSAIC_COLORS]:Cinema2Color}; dt:number; paused:boolean;
  edgeLighting:boolean;radialLighting:boolean;gantryLighting:boolean;suspensionLighting:boolean;architectureLighting:boolean;floorLighting:boolean;
}
const vertex=`attribute vec4 aCrop; attribute vec2 aChannel; varying vec2 vUV; varying vec2 vChannel;
void main(){vec2 p=position.xy+vec2(aCrop.z,0.);vUV=.5+vec2(p.x*aCrop.x-p.y*aCrop.y,p.x*aCrop.y+p.y*aCrop.x)*aCrop.w;vChannel=aChannel;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`
const fragment=`uniform sampler2D uFeed0,uFeed1,uFeed2;uniform vec3 uAspect,uFade;uniform float uFit,uScale,uAngle,uOpacity,uBrightness,uVisible;uniform vec2 uOffset;uniform float uPhase,uEnergy;uniform vec3 uPrimary,uSecondary;varying vec2 vUV,vChannel;
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
void main(){float channel=floor(vChannel.x+.5);float aspect=channel<.5?uAspect.x:channel<1.5?uAspect.y:uAspect.z;float fade=channel<.5?uFade.x:channel<1.5?uFade.y:uFade.z;
vec2 q=vUV-.5-uOffset;float c=cos(uAngle),s=sin(uAngle);q=mat2(c,-s,s,c)*q/max(.01,uScale);
float ratio=vChannel.y/max(.001,aspect);if(uFit<.5){q*=vec2(max(1.,ratio),max(1.,1./ratio));}else if(uFit<1.5){q*=vec2(min(1.,ratio),min(1.,1./ratio));}q+=.5;
vec3 base=vec3(.009,.015,.023);vec2 radial=vUV-.5;float r=length(radial);float a=atan(radial.y,radial.x);float contour=pow(.5+.5*cos(r*95.+3.*sin(a*3.+r*8.)),18.);float wave=exp(-pow((r-.28-.10*sin(a*2.-uPhase))*18.,2.));float crest=pow(.5+.5*cos(a*2.-uPhase),5.);vec3 fallback=base+uPrimary*wave*crest*(.32+.45*uEnergy)+uSecondary*contour*(.07+.14*(1.-crest));
float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);vec4 tex=vec4(0.);q.y=1.-q.y;if(aspect>0.){if(channel<.5)tex=texture2D(uFeed0,q);else if(channel<1.5)tex=texture2D(uFeed1,q);else tex=texture2D(uFeed2,q);}
vec3 content=aspect>0.?mix(fallback,mix(base,linearRGB(tex.rgb),tex.a*inside),fade):fallback;gl_FragColor=vec4(mix(base,content*uBrightness,uOpacity*uVisible),1.);
#include <colorspace_fragment>
}`
type Band = {body:Three.InstancedMesh;face:Three.InstancedMesh;edge:Three.InstancedMesh;crop:Three.InstancedBufferAttribute;channel:Three.InstancedBufferAttribute;center:number;extent:number;geometries:Three.BufferGeometry[]}
type Fixture = {mesh:Three.Mesh<Three.BufferGeometry,Three.MeshStandardMaterial>;family:'gantry'|'architecture'|'floor';depth:number}
export class MosaicScene {
  private readonly group:Three.Group
  private readonly box:Three.BoxGeometry
  private readonly materials:Three.Material[]=[]
  private readonly bands:Band[]=[]
  private readonly fixtures:Fixture[]=[]
  private readonly structural:Three.MeshStandardMaterial
  private readonly dark:Three.MeshStandardMaterial
  private readonly floor:Three.MeshStandardMaterial
  private readonly energy:Three.MeshBasicMaterial
  private readonly shader:Three.ShaderMaterial
  private readonly textures:Three.Texture[]
  private readonly feeds:(Readonly<Cinema2ManagedMediaResource>|null)[]=[null,null,null]
  private readonly ages=[0,0,0];private lastStep=-1
  private readonly arms:Three.InstancedMesh;private readonly radial:Three.InstancedMesh;private readonly cables:Three.InstancedMesh;private readonly carriages:Three.InstancedMesh;private readonly indicators:Three.InstancedMesh;private readonly joints:Three.InstancedMesh
  private readonly dummy:Three.Object3D;private readonly tile:Three.Object3D;private readonly axis:Three.Vector3;private readonly a:Three.Vector3;private readonly b:Three.Vector3;private readonly delta:Three.Vector3;private readonly anchor:Three.Vector3;private readonly inner:Three.Vector3;private readonly color:Three.Color
  private readonly key:Three.PointLight;private readonly rim:Three.PointLight
  private renderer:Three.WebGLRenderer|null=null
  private readonly poses:MosaicGroupPose[]=[];private topology='';private lastPattern='';private lastReset=false
  constructor(private readonly library:Cinema2ThreeLibrary,root:Three.Object3D){
    const T=library.THREE;this.group=new T.Group();root.add(this.group)
    this.dummy=new T.Object3D();this.tile=new T.Object3D();this.axis=new T.Vector3(0,0,1);this.a=new T.Vector3();this.b=new T.Vector3();this.delta=new T.Vector3();this.anchor=new T.Vector3();this.inner=new T.Vector3();this.color=new T.Color()
    const material=<M extends Three.Material>(m:M)=>{this.materials.push(m);return m}
    this.box=new T.BoxGeometry(1,1,1)
    this.structural=material(new T.MeshStandardMaterial({color:0x273445,metalness:.63,roughness:.43}));this.dark=material(new T.MeshStandardMaterial({color:0x121c2b,metalness:.45,roughness:.67}));this.floor=material(new T.MeshStandardMaterial({color:0x202d3a,metalness:.35,roughness:.58}));this.energy=material(new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}))
    this.arms=this.mesh(this.box,this.structural,MOSAIC_CAPACITY);this.radial=this.mesh(this.box,this.energy,24);this.cables=this.mesh(this.box,this.structural,48);this.carriages=this.mesh(this.box,this.structural,24);this.indicators=this.mesh(this.box,this.energy,24);this.joints=this.mesh(this.box,this.dark,24)
    this.textures=Array.from({length:3},()=>new T.Texture());this.shader=material(new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,toneMapped:false,uniforms:{uFeed0:{value:this.textures[0]},uFeed1:{value:this.textures[1]},uFeed2:{value:this.textures[2]},uAspect:{value:new T.Vector3()},uFade:{value:new T.Vector3()},uFit:{value:0},uScale:{value:1},uAngle:{value:0},uOffset:{value:new T.Vector2()},uOpacity:{value:1},uBrightness:{value:1},uVisible:{value:1},uPrimary:{value:new T.Color()},uSecondary:{value:new T.Color()},uPhase:{value:0},uEnergy:{value:0}}}))
    const staticBox=<M extends Three.Material>(x:number,y:number,z:number,w:number,h:number,d:number,m:M)=>{const v=new T.Mesh(this.box,m);v.position.set(x,y,z);v.scale.set(w,h,d);v.receiveShadow=true;this.group.add(v);return v}
    const fixture=(x:number,y:number,z:number,w:number,h:number,d:number,family:Fixture['family'])=>{const m=material(new T.MeshStandardMaterial({color:0x121c2b,emissive:0xffffff,emissiveIntensity:.4,roughness:.5}));const mesh=staticBox(x,y,z,w,h,d,m) as Fixture['mesh'];this.fixtures.push({mesh,family,depth:z});return mesh}
    // Floor modules and recessed longitudinal strips; no platform.
    staticBox(0,-5.94,-3,18,.24,22,this.dark)
    for(let x=-4;x<=4;x++)for(let z=0;z<11;z++)staticBox(x*1.95,-5.8,7-z*1.95,1.925,.09,1.925,this.floor)
    for(const side of [-1,1]){
      fixture(side*7.7,-5.73,-3,.045,.025,19.5,'floor')
      staticBox(side*8.75,.25,-3,.30,12,22,this.dark)
      for(let z=5;z>=-11;z-=4)staticBox(side*8.48,.25,z,.30,11.8,3.65,this.structural)
    }
    staticBox(0,.15,-13.25,18,12,.5,this.dark)
    for(let i=0;i<13;i++){const x=(i-6)*1.35;staticBox(x,.15,-12.92,1.23,11.7,.4,this.structural);fixture(x+.56,0,-12.67,.026,11.3,.035,'architecture')}
    for(const z of [4,1,-2,-5,-8,-11]){
      for(const side of [-1,1]){
        staticBox(side*8.1,-.38,z,.42,10.8,.62,this.structural)
        const shoulder=staticBox(side*7.2,5.48,z,2.15,.43,.62,this.structural);shoulder.rotation.z=side*-.58
        fixture(side*8.1,-.45,z+.32,.04,10.3,.035,'architecture')
      }
      staticBox(0,6.1,z,13.2,.36,.62,this.structural);fixture(0,5.89,z+.29,12.8,.045,.055,'gantry')
    }
    // Dense fixed longitudinal tracks; each group has a dedicated rail selected from its reference angle.
    for(let x=-7.5;x<=7.5;x+=1.5){staticBox(x,6.36,-2.7,.22,.24,18.8,this.dark);staticBox(x,6.21,-2.7,.36,.10,18.8,this.structural)}
    this.key=new T.PointLight(0xffffff,1,18,2);this.key.position.set(-2,2,5);this.group.add(this.key)
    this.rim=new T.PointLight(0xffffff,1,18,2);this.rim.position.set(3,1,-6);this.group.add(this.rim)
  }
  private mesh(g:Three.BufferGeometry,m:Three.Material,capacity:number){const T=this.library.THREE,v=new T.InstancedMesh(g,m,capacity);v.count=0;v.frustumCulled=false;v.instanceMatrix.setUsage(T.DynamicDrawUsage);v.receiveShadow=true;this.group.add(v);return v}
  private clearBands(){for(const b of this.bands){for(const m of [b.body,b.face,b.edge]){m.removeFromParent();m.dispose()}b.geometries.forEach(g=>g.dispose())}this.bands.length=0}
  private rebuild(l:MosaicLook){
    this.clearBands();const T=this.library.THREE
    for(let j=0;j<l.bands;j++){
      const b=mosaicBand(l,j),shape=(points:readonly (readonly [number,number])[])=>{const s=new T.Shape();points.forEach(([x,y],i)=>i===0?s.moveTo(x,y):s.lineTo(x,y));s.closePath();return s}
      const housing=new T.ExtrudeGeometry(shape(b.points),{depth:.9,bevelEnabled:true,bevelThickness:.045,bevelSize:Math.min(.014,b.border*.3),bevelSegments:1,steps:1});housing.translate(0,0,-.95)
      const face=new T.ShapeGeometry(shape(b.face));const crop=new T.InstancedBufferAttribute(new Float32Array(24*4),4),channel=new T.InstancedBufferAttribute(new Float32Array(24*2),2);face.setAttribute('aCrop',crop);face.setAttribute('aChannel',channel)
      // Narrow edge channel inset toward the outer housing edge, leaving a visible dark frame.
      const edgeShape=shape(b.points);const hole=new T.Path();b.points.forEach(([x,y],i)=>{const hx=x*.95,hy=y*.95;i===0?hole.moveTo(hx,hy):hole.lineTo(hx,hy)});hole.closePath();edgeShape.holes.push(hole)
      const edge=new T.ShapeGeometry(edgeShape),body=this.mesh(housing,this.structural,24),screen=this.mesh(face,this.shader,24),trim=this.mesh(edge,this.energy,24);body.castShadow=true
      screen.onBeforeRender=renderer=>{this.renderer=renderer;this.textures.forEach((texture,i)=>{const props=renderer.properties.get(texture) as {__webglTexture?:WebGLTexture;__version?:number};const resource=this.feeds[i];if(resource){props.__webglTexture=resource.texture;props.__version=texture.version}else{delete props.__webglTexture;delete props.__version}})}
      this.bands.push({body,face:screen,edge:trim,crop,channel,center:b.center,extent:Math.max(...b.points.map(([x,y])=>Math.hypot(x,y))),geometries:[housing,face,edge]})
    }
  }
  private boxAt(mesh:Three.InstancedMesh,i:number,x:number,y:number,z:number,sx:number,sy:number,sz:number){this.dummy.position.set(x,y,z);this.dummy.quaternion.identity();this.dummy.scale.set(sx,sy,sz);this.dummy.updateMatrix();mesh.setMatrixAt(i,this.dummy.matrix)}
  private beam(mesh:Three.InstancedMesh,i:number,a:Three.Vector3,b:Three.Vector3,w:number,h=w){this.delta.subVectors(b,a);const len=Math.max(.001,this.delta.length());this.dummy.position.copy(a).lerp(b,.5);this.dummy.quaternion.setFromUnitVectors(this.axis,this.delta.divideScalar(len));this.dummy.scale.set(w,h,len);this.dummy.updateMatrix();mesh.setMatrixAt(i,this.dummy.matrix)}
  apply(l:MosaicLook,resources:readonly (Readonly<Cinema2ManagedMediaResource>|null)[],step:number){
    const T=this.library.THREE,u=this.shader.uniforms,set=(c:Three.Color,v:Cinema2Color)=>c.setRGB(v[0],v[1],v[2],T.SRGBColorSpace)
    if(step!==this.lastStep){if(this.lastStep>=0&&l.layout==='continuous')this.ages[step%Math.max(1,resources.length)]=0;this.lastStep=step}
    for(let i=0;i<3;i++){const next=l.visible?resources[i]??null:null;if(next?.texture!==this.feeds[i]?.texture){this.ages[i]=0;this.feeds[i]=next}this.ages[i]=Math.min(2,this.ages[i]!+l.dt)}
    u.uAspect!.value.set(...this.feeds.map(r=>r?r.width/Math.max(1,r.height):0) as [number,number,number]);u.uFade!.value.set(...this.ages.map(a=>l.transition===0?1:Math.min(1,a/l.transition)) as [number,number,number]);u.uFit!.value=l.fit==='contain'?0:l.fit==='cover'?1:2;u.uScale!.value=l.scale;u.uAngle!.value=l.angle*Math.PI/180;u.uOffset!.value.set(l.offsetX,l.offsetY);u.uOpacity!.value=l.opacity;u.uBrightness!.value=l.brightness;u.uVisible!.value=l.visible?1:0;u.uPhase!.value=l.phase;u.uEnergy!.value=l.energy;set(u.uPrimary!.value,l.colors.primary);set(u.uSecondary!.value,l.colors.secondary)
    set(this.structural.color,l.colors.structural);set(this.key.color,l.colors.primary);set(this.rim.color,l.colors.secondary);this.key.intensity=l.edgeLighting?l.spill*(18+14*l.impact):0;this.rim.intensity=l.radialLighting?l.spill*(12+10*l.build):0;this.floor.envMapIntensity=l.reflection;this.structural.envMapIntensity=l.reflection
    for(const f of this.fixtures){const enabled=f.family==='gantry'?l.gantryLighting:f.family==='floor'?l.floorLighting:l.architectureLighting;set(f.mesh.material.emissive,f.family==='gantry'?l.colors.secondary:l.colors.primary);const wave=.5+.5*Math.sin(l.phase*2-f.depth*.54);f.mesh.material.emissiveIntensity=enabled?(.30+(.22+.55*l.drop+.24*l.beat)*wave)*l.frameEmission*2:0}
    const topology=[l.groups,l.bands,l.radius,l.opening,l.gap,l.frameWidth].join(':'),fresh=topology!==this.topology
    if(fresh){this.rebuild(l);this.topology=topology;this.poses.length=0}
    const reset=fresh||(l.reset&&!this.lastReset),manual=l.pattern!==this.lastPattern;this.lastReset=l.reset;this.lastPattern=l.pattern
    const baseBlend=mosaicBlend(l.dt,l.formationTransition,l.paused,reset||l.locked||(manual&&l.paused))
    for(let g=0;g<l.groups;g++){
      const blend=baseBlend===1?1:l.pattern==='uncoil'?baseBlend*(.48+.52*clamp(l.transitionProgress*2-g/Math.max(1,l.groups-1))):baseBlend
      const target=mosaicPose(g,l),p=this.poses[g]??{...target};this.poses[g]=p
      for(const k of ['x','y','z','spread','tilt','roll','light','extrude'] as const)p[k]+=(target[k]-p[k])*blend
      p.theta+=Math.atan2(Math.sin(target.theta-p.theta),Math.cos(target.theta-p.theta))*blend
      const c=Math.cos(p.theta),s=Math.sin(p.theta),reference=TAU*(g+.5)/l.groups
      const outer=Math.min(l.radius+.38+p.spread,5.2-Math.abs(p.y));this.anchor.set(p.x+c*outer,p.y+s*outer,p.z-.70);this.inner.set(p.x+c*l.radius*l.opening,p.y+s*l.radius*l.opening,p.z-.60)
      this.boxAt(this.joints,g,this.anchor.x,this.anchor.y,this.anchor.z,.30,.25,.32)
      this.beam(this.radial,g,this.inner,this.anchor,.045);set(this.color,l.colors.secondary);this.color.multiplyScalar(l.radialLighting?.20+p.light*3:0);this.radial.setColorAt(g,this.color);this.radial.visible=l.radialLighting
      const railX=clamp(Math.round(Math.cos(reference)*l.radius/1.5)*1.5,-7.5,7.5),topZ=clamp(this.anchor.z,-11.4,6.4)
      this.boxAt(this.carriages,g,railX,6.0,topZ,.58,.31,.62);this.boxAt(this.indicators,g,railX,5.82,topZ+.27,.40,.045,.055);set(this.color,l.colors.accent);this.color.multiplyScalar(l.suspensionLighting?.25+p.light*2:0);this.indicators.setColorAt(g,this.color);this.indicators.visible=l.suspensionLighting
      for(let k=0;k<2;k++){const dx=k===0?-.13:.13;this.a.set(railX+dx,5.85,topZ);this.b.copy(this.anchor);this.b.x+=dx;this.beam(this.cables,g*2+k,this.a,this.b,.024)}
      for(let j=0;j<this.bands.length;j++){
        const b=this.bands[j]!,travel=p.extrude*(.18+.44*j/Math.max(1,l.bands-1)),r=b.center+p.spread+travel,depth=l.thickness*(.78+.44*j/Math.max(1,l.bands-1)),tilt=mosaicTileTilt(j,l.bands,p,l)
        // Rotate about the tangential axis, then orient the wedge's radial axis around the aperture.
        this.tile.position.set(p.x+c*r,p.y+s*r,p.z+j*.19+travel*.65);const clearance=Math.hypot(b.extent,depth)+.04;this.tile.position.y=clamp(this.tile.position.y,-5.72+clearance,5.75-clearance);this.tile.rotation.set(0,-tilt,p.theta+p.roll,'ZYX');this.tile.scale.setScalar(1);this.tile.updateMatrix();b.face.setMatrixAt(g,this.tile.matrix)
        this.b.set(0,0,-depth*.95).applyMatrix4(this.tile.matrix);this.beam(this.arms,g*l.bands+j,this.anchor,this.b,.105,.145)
        this.tile.scale.z=depth;this.tile.updateMatrix();b.body.setMatrixAt(g,this.tile.matrix);this.tile.scale.setScalar(1);this.tile.translateZ(.006);this.tile.updateMatrix();b.edge.setMatrixAt(g,this.tile.matrix);set(this.color,l.colors.primary);this.color.multiplyScalar(l.edgeLighting?.12+p.light*3.2:0);b.edge.setColorAt(g,this.color)
        b.crop.setXYZW(g,Math.cos(reference),Math.sin(reference),b.center,1/(2*l.radius));b.channel.setXY(g,mosaicChannel(g,j,l.groups,l.grouping,l.layout==='grouped',resources.length,step),1)
      }
    }
    for(const b of this.bands){for(const m of [b.body,b.face,b.edge]){m.count=l.groups;m.instanceMatrix.needsUpdate=true}b.face.visible=true;b.edge.visible=l.edgeLighting;b.edge.instanceColor!.needsUpdate=true;b.crop.needsUpdate=true;b.channel.needsUpdate=true}
    for(const [m,count] of [[this.arms,l.groups*l.bands],[this.radial,l.groups],[this.cables,l.groups*2],[this.carriages,l.groups],[this.indicators,l.groups],[this.joints,l.groups]] as const){m.count=count;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }
  dispose(){for(const texture of this.textures){this.renderer?.properties.remove(texture);texture.dispose()}this.clearBands();for(const m of [this.arms,this.radial,this.cables,this.carriages,this.indicators,this.joints])m.dispose();this.box.dispose();this.materials.forEach(m=>m.dispose());this.key.dispose();this.rim.dispose();this.group.removeFromParent()}
}
