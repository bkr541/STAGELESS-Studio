import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { SPECTRUM_COLORS, spectrumSurfaceState, type SpectrumMotion } from './SpectrumDomain'

export interface SpectrumLook extends SpectrumMotion {
  count:number;radius:number;height:number;gap:number;coverage:string;locked:boolean;
  mode:string;visible:boolean;fit:string;layout:string;grouping:string;scale:number;offsetX:number;offsetY:number;angle:number;opacity:number;brightness:number;transition:number;
  reflection:number;spill:number;shadow:number;colors:{[K in keyof typeof SPECTRUM_COLORS]:Cinema2Color};dt:number;paused:boolean;
}
// One inward-facing sphere; all segmentation, convergence and lighting are pixels.
const vertex=`varying vec3 vPosition; varying vec3 vView; varying vec3 vNormal;
void main(){vPosition=position;vNormal=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}`
export const SPECTRUM_SURFACE_FRAGMENT=`
uniform sampler2D uFeed0,uFeed1,uFeed2;
uniform vec3 uAspect,uFade;
uniform float uFit,uScale,uAngle,uOpacity,uBrightness,uVisible,uCoverage,uGroups,uChannels,uStep,uPreviousStep,uStepBlend,uMerge,uPhase,uPattern,uCount,uFeather,uWarp,uHeight,uLight,uRelay,uOverhead,uReflection,uSpill,uShadow;
uniform vec2 uOffset;
uniform vec3 uPrimary,uSecondary,uAccent,uBase;
varying vec3 vPosition,vView,vNormal;
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
const float PI=3.14159265359;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return .54*noise(p)+.27*noise(p*2.03)+.13*noise(p*4.07)+.06*noise(p*8.13);}
vec3 landscape(vec2 p){
  float x=p.x,y=p.y;
  vec3 sky=mix(vec3(.055,.080,.12),vec3(.55,.29,.12),exp(-abs(y-.06)*3.6));
  float cloud=fb(vec2(x*2.4,y*9.)+vec2(8.,2.));sky+=vec3(.15,.10,.065)*smoothstep(.45,.8,cloud)*exp(-abs(y-.38)*2.3);
  vec3 c=sky;float sun=length((p-vec2(.19,.21))*vec2(1.,1.25));c+=vec3(1.4,.69,.23)*exp(-sun*4.5)*.55;c=mix(c,vec3(1.9,1.05,.41),1.-smoothstep(.14,.146,sun));
  for(int i=0;i<6;i++){float j=float(i);float ridge=-.14-j*.105+(.23+j*.038)*(fb(vec2(x*(2.+j*.6)+j*13.,j*3.))- .38)+.07*sin(x*(3.+j*.6)+j*1.9);float mask=1.-smoothstep(ridge-.006,ridge+.006,y);vec3 rock=mix(vec3(.25,.15,.11),vec3(.017,.025,.034),j/5.);float grain=fb(vec2(x*15.+j*17.,y*15.));rock*=.65+.7*grain;rock+=vec3(.29,.15,.065)*exp(-abs(y-ridge)*17.)*(1.-j*.11);c=mix(c,rock,mask);}
  return c;
}
// Blend across the rear meridian so nonperiodic procedural art never has a hard seam.
vec3 panorama(float az,float el){
  vec2 q=vec2(az*1.22,el*1.15);vec3 c=landscape(q);
  float seam=smoothstep(2.70,PI,abs(az))*.5;
  if(seam>0.)c=mix(c,landscape(vec2((az-sign(az)*2.*PI)*1.22,q.y)),seam);
  c=mix(c,vec3(el>0.? .06:.018,el>0.? .08:.025,el>0.? .12:.034),smoothstep(1.42,PI*.5,abs(el)));
  c+=vec3(.045,.021,.008)*exp(-abs(el+.05)*3.);
  return c;
}
vec3 sampleMedia(float channel,vec2 uv,float targetAspect,vec3 fallback){
  channel=mod(channel,max(1.,uChannels));
  float aspect=channel<.5?uAspect.x:channel<1.5?uAspect.y:uAspect.z;
  float fade=channel<.5?uFade.x:channel<1.5?uFade.y:uFade.z;
  if(aspect<=0.)return fallback;
  vec2 q=uv-.5-uOffset;float c=cos(uAngle),s=sin(uAngle);
  q.x*=targetAspect;q=mat2(c,-s,s,c)*q/max(.01,uScale);q.x/=targetAspect;
  float ratio=targetAspect/max(.001,aspect);
  if(uFit<.5)q*=vec2(max(1.,ratio),max(1.,1./ratio));
  else if(uFit<1.5)q*=vec2(min(1.,ratio),min(1.,1./ratio));
  q+=.5;
  float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
  q.y=1.-q.y;vec4 tex;
  if(channel<.5)tex=texture2D(uFeed0,q);else if(channel<1.5)tex=texture2D(uFeed1,q);else tex=texture2D(uFeed2,q);
  return mix(fallback,mix(uBase,linearRGB(tex.rgb),tex.a*inside),fade);
}
vec3 routed(float group,vec2 uv,float aspect,vec3 fallback){
  vec3 next=sampleMedia(group+uStep,uv,aspect,fallback);
  if(uStepBlend>=.999)return next;
  return mix(sampleMedia(group+uPreviousStep,uv,aspect,fallback),next,uStepBlend);
}
void main(){
  vec3 d=normalize(vPosition);float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.));
  vec2 uv=vec2(az/(2.*PI)+.5,el/PI+.5);
  vec3 art=panorama(az,el);art=art/(1.+art*.60);art=linearRGB(pow(max(art,0.),vec3(.79)));
  vec3 fallback=mix(uBase,art,uVisible);
  float span=uCoverage;vec2 fullUV=vec2((uv.x-.5)/span+.5,uv.y);
  float inside=1.-smoothstep(span*.5-.008,span*.5,abs(uv.x-.5));
  if(span>.999)inside=1.;
  vec3 content=routed(0.,fullUV,2.*span,fallback);
  if(span>.999&&abs(az)>3.02){float seam=smoothstep(3.02,PI,abs(az))*.5;vec2 opposite=vec2(1.-fullUV.x,fullUV.y);content=mix(content,routed(0.,opposite,2.*span,fallback),seam);}
  if(uGroups>1.&&uMerge<.999){
    // Logical regions are soft masks on the identical surface, not screen meshes.
    float wave=uWarp*sin(el*3.+uPhase)*sin(az);
    float x=clamp(fullUV.x+wave,0.,.99999),y=clamp(uv.y+uWarp*.35*sin(az*2.-uPhase),0.,.99999);
    float divisions=uGroups>3.?2.:3.;float f=x*divisions;
    float left=floor(f),local=fract(f),row=uGroups>3.?step(.5,y):0.;
    float group=left+row*2.;float rows=uGroups>3.?2.:1.;
    vec2 guv=vec2(local,fract(y*rows));float asp=2.*span*rows/divisions;
    vec3 grouped=routed(group,guv,asp,fallback);
    float edge=uFeather*divisions;
    if(local<edge&&(left>0.||span>.999)){float other=left>0.?group-1.:group+divisions-1.;grouped=mix(routed(other,vec2(1.,guv.y),asp,fallback),grouped,smoothstep(-edge,edge,local));}
    if(local>1.-edge&&(left<divisions-1.||span>.999)){float other=left<divisions-1.?group+1.:group-divisions+1.;grouped=mix(grouped,routed(other,vec2(0.,guv.y),asp,fallback),smoothstep(1.-edge,1.+edge,local));}
    if(rows>1.&&abs(y-.5)<uFeather){float other=row<.5?group+2.:group-2.;grouped=mix(routed(other,vec2(local,row<.5?0.:1.),asp,fallback),grouped,smoothstep(-uFeather,uFeather,abs(y-.5)));}
    content=mix(grouped,content,uMerge);
  }
  // Outside a deliberately restricted media arc the LED sphere still exists.
  content=mix(fallback,content,inside);
  float a=az-uPhase, packet=pow(max(0.,.5+.5*cos(a)),12.);
  float ribbon=pow(max(0.,.5+.5*cos(el*8.-uPhase*2.+sin(az*2.))),12.);
  float patternLight=packet;
  if(uPattern> .5&&uPattern<1.5)patternLight=ribbon;
  else if(uPattern>1.5&&uPattern<2.5)patternLight=.14;
  else if(uPattern>2.5&&uPattern<3.5)patternLight=pow(.5+.5*cos(az*uCount+uPhase*2.),6.);
  else if(uPattern>4.5)patternLight=.5+.5*cos(el*2.);
  float restraint=mix(1.,.16,uMerge);
  vec3 lighting=(uPrimary*patternLight*uLight+uSecondary*ribbon*uRelay+uAccent*pow(abs(d.y),6.)*uOverhead)*restraint*.18;
  float microScale=88.*max(.5,uHeight);vec2 led=vec2(az,el)*microScale;
  vec2 fw=fwidth(led);float micro=sin(led.x*6.283185)*sin(led.y*6.283185);
  float detail=1.-smoothstep(.17,.7,max(fw.x,fw.y));
  // Inward view incidence; no fake physical floor or protruding fixtures.
  float incidence=abs(dot(normalize(vNormal),normalize(vView)));
  float gain=mix(1.,.62+.38*pow(incidence,.8),uShadow);
  vec3 result=mix(uBase,content*uBrightness,uOpacity*uVisible)+lighting*uSpill;
  result*=gain*(1.+micro*.105*detail*uReflection);
  gl_FragColor=vec4(max(result,vec3(0.)),1.);
  #include <colorspace_fragment>
}`

export class SpectrumScene {
  private readonly group:Three.Group
  private readonly display:Three.Mesh<Three.SphereGeometry,Three.ShaderMaterial>
  private readonly shader:Three.ShaderMaterial
  private readonly textures:Three.Texture[]=[]
  private readonly feeds:(Readonly<Cinema2ManagedMediaResource>|null)[]=[null,null,null]
  private readonly ages=[0,0,0]
  private renderer:Three.WebGLRenderer|null=null
  private disposed=false
  private quality:Cinema2RenderQualityLevel='high'
  private merge:number|null=null
  private lastPattern:SpectrumMotion['pattern']|null=null
  private lastLayout:string|null=null
  private step=0;private previousStep=0;private stepAge=0
  constructor(private readonly library:Cinema2ThreeLibrary,root:Three.Object3D){
    const T=library.THREE;this.group=new T.Group()
    for(let i=0;i<3;i++)this.textures.push(new T.Texture())
    const scalar=(value:number)=>({value})
    this.shader=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:SPECTRUM_SURFACE_FRAGMENT,side:T.BackSide,toneMapped:false,uniforms:{
      uFeed0:{value:this.textures[0]},uFeed1:{value:this.textures[1]},uFeed2:{value:this.textures[2]},uAspect:{value:new T.Vector3()},uFade:{value:new T.Vector3()},
      uFit:scalar(0),uScale:scalar(1),uAngle:scalar(0),uOpacity:scalar(1),uBrightness:scalar(1),uVisible:scalar(1),uCoverage:scalar(1),uGroups:scalar(1),uChannels:scalar(1),uStep:scalar(0),uPreviousStep:scalar(0),uStepBlend:scalar(1),uMerge:scalar(1),uPhase:scalar(0),uPattern:scalar(2),uCount:scalar(12),uFeather:scalar(.025),uWarp:scalar(0),uHeight:scalar(1),uLight:scalar(0),uRelay:scalar(0),uOverhead:scalar(0),uReflection:scalar(1),uSpill:scalar(1),uShadow:scalar(1),uOffset:{value:new T.Vector2()},uPrimary:{value:new T.Color()},uSecondary:{value:new T.Color()},uAccent:{value:new T.Color()},uBase:{value:new T.Color()},
    }})
    this.display=new T.Mesh(new T.SphereGeometry(1,160,96),this.shader);this.display.name='Spectrum continuous LED sphere';this.display.frustumCulled=false
    this.display.onBeforeRender=renderer=>{this.renderer=renderer;this.textures.forEach((texture,i)=>{const properties=renderer.properties.get(texture) as {__webglTexture?:WebGLTexture;__version?:number};const resource=this.feeds[i];if(resource){properties.__webglTexture=resource.texture;properties.__version=texture.version}else{delete properties.__webglTexture;delete properties.__version}})}
    this.group.add(this.display);root.add(this.group)
  }
  apply(look:SpectrumLook,resources:readonly (Readonly<Cinema2ManagedMediaResource>|null)[],step:number,quality:Cinema2RenderQualityLevel){
    const T=this.library.THREE,u=this.shader.uniforms
    if(quality!==this.quality){const old=this.display.geometry;this.display.geometry=new T.SphereGeometry(1,quality==='low'?64:quality==='medium'?112:160,quality==='low'?40:quality==='medium'?64:96);old.dispose();this.quality=quality}
    this.display.scale.setScalar(look.radius)
    const dt=look.paused?0:look.dt,channels=Math.max(1,Math.min(3,resources.length));step=((step%channels)+channels)%channels
    if(step!==this.step){this.previousStep=this.step%channels;this.step=step;this.stepAge=look.paused?look.transition:0}
    this.stepAge+=dt
    for(let i=0;i<3;i++){const next=resources[i]??null;if(next?.texture!==this.feeds[i]?.texture){this.ages[i]=look.paused?look.transition:0;this.feeds[i]=next}this.ages[i]=Math.min(2,this.ages[i]!+dt)}
    const state=spectrumSurfaceState(look.locked?{...look,phase:0,opening:0,tilt:0}:look),target=look.layout==='grouped'?state.merge:1
    this.merge=this.merge===null||look.locked||(look.paused&&(this.lastPattern!==look.pattern||this.lastLayout!==look.layout))?target:this.merge+(target-this.merge)*(1-Math.exp(-dt/Math.max(.045,look.transition*.45)))
    this.lastPattern=look.pattern;this.lastLayout=look.layout
    const set=(name:string,value:number)=>{u[name]!.value=value}
    u.uAspect!.value.set(...this.feeds.map(r=>r?r.width/Math.max(1,r.height):0) as [number,number,number]);u.uFade!.value.set(...this.ages.map(a=>look.transition===0?1:Math.min(1,a/look.transition)) as [number,number,number])
    set('uFit',look.fit==='contain'?0:look.fit==='cover'?1:2);set('uScale',look.scale);set('uAngle',look.angle*Math.PI/180);u.uOffset!.value.set(look.offsetX,look.offsetY)
    set('uOpacity',look.opacity);set('uBrightness',look.brightness);set('uVisible',look.visible?1:0);set('uCoverage',look.coverage==='front-arc'?1/3:look.coverage==='wide-arc'?2/3:1)
    set('uGroups',look.layout==='grouped'?(look.grouping==='quadrants'?4:3):1);set('uChannels',channels);set('uStep',this.step);set('uPreviousStep',this.previousStep);set('uStepBlend',look.transition===0?1:Math.min(1,this.stepAge/look.transition));set('uMerge',this.merge)
    set('uPhase',look.locked?0:look.phase%(Math.PI*2));set('uPattern',state.patternIndex);set('uCount',look.count);set('uFeather',look.gap);set('uWarp',state.warp);set('uHeight',look.height/3.65);set('uLight',state.light);set('uRelay',state.relay);set('uOverhead',state.overhead);set('uReflection',look.reflection);set('uSpill',look.spill);set('uShadow',look.shadow)
    for(const [name,key] of [['uPrimary','primary'],['uSecondary','secondary'],['uAccent','accent'],['uBase','structural']] as const){const value=look.colors[key];u[name]!.value.setRGB(value[0],value[1],value[2],T.SRGBColorSpace)}
  }
  dispose(){
    if(this.disposed)return;this.disposed=true
    // Borrowed GL handles belong to the canonical media runtime.
    for(const texture of this.textures){this.renderer?.properties.remove(texture);texture.dispose()}
    this.display.geometry.dispose();this.shader.dispose();this.feeds.fill(null);this.renderer=null;this.group.removeFromParent();this.group.clear()
  }
}
