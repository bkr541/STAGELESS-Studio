// Native world-space content for Cinema2CorridorRenderer, not a second render
// host. The shared camera, depth target, GL state guard and HDR graph own output.
const PROGRAM = `
float program(float row,float bank,float along,float segment) {
  float t=uLook.y;
  float wave=fract((row-t*1.6)/8.0);
  float recruit=step(1.0-uLook.z,fract(sin(row*13.7+bank*8.1)*437.5));
  float level=.15+recruit*.45;
  if(uPattern==0) level=.12+exp(-pow((wave-.45)*6.0,2.0))*.88;
  if(uPattern==1) level=.12+.88*pow(.5+.5*sin(t*3.14159-row*1.57-bank*3.14159),4.0);
  if(uPattern==2) level=.045+recruit*.75*pow(.5+.5*sin(row*2.7-t*.8),8.0);
  if(uPattern==3) level=.16+.84*smoothstep(-.5,.7,sin(t*1.2-row*.8+bank*3.14));
  if(uPattern==4) level=.10+.90*pow(.5+.5*sin(t*2.6-row*.62-segment*4.0),4.0);
  if(uPattern==5) level=.12+.88*exp(-pow((along-3.2)/2.0,2.0));
  if(uPattern==6) level=.1+.9*exp(-pow((fract((row+t*2.1)/6.0)-.5)*7.0,2.0));
  if(uPattern==7) level=.055+recruit*.35*pow(.5+.5*cos(t*.45+row*2.0),3.0);
  return max(.0,level*(.45+uLook.z*.9));
}
`
export const TRANSIT_VERTEX = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aTile;
layout(location=1) in vec2 aUV;
layout(location=2) in vec3 aCell;
layout(location=3) in vec2 aPart;
uniform mat4 uView,uProjection;
uniform vec4 uPose,uLook,uAccents,uTransitDesign,uTransitLights,uTransitEvents;
uniform vec2 uMechanical;
uniform int uPattern;
out vec2 vUV;
out vec3 vPosition;
flat out vec3 vCell;
flat out vec2 vPart;
${PROGRAM}
void main(){
 float kind=aCell.x,row=mod(aCell.y+uLook.x,4096.0);
 vec3 p=aTile;
 if(kind<.5){p.xy*=uPose.w;p.z=-(aCell.y*2.8+p.z)+uPose.x;}
 else {
  bool visible=kind>2.5?mod(row,4.0)==0.0:(kind<1.5?mod(row,2.0)==0.0:mod(row,2.0)==1.0);
  if(!visible){gl_Position=vec4(2.,2.,2.,1.);vUV=aUV;vPosition=vec3(0.);vCell=aCell;vPart=aPart;return;}
  float side=kind<1.5?-1.:1.;
  float reveal=(.5+.5*sin(uLook.y*1.2-row*.8+side*1.57));
  float pivot=(uPattern==3?reveal:.15*reveal)+uMechanical.y*.22+uTransitEvents.x*.18;
  float yaw=kind>2.5?0.:side*(.20+uTransitDesign.x*.48+uTransitDesign.y*(pivot-.5)*.42);
  float c=cos(yaw),s=sin(yaw);
  p.xz=mat2(c,-s,s,c)*p.xz;
  p.x+=kind>2.5?0.:side*(uPose.w-.55-uMechanical.x*.035);
  p.y+=kind>2.5?uPose.w*.65:(mod(row,4.)<2.?.18:-.18);
  p.z=-(aCell.y*2.8+1.4)+uPose.x+p.z;
 }
 float s=sin(uPose.y),c=cos(uPose.y);
 p.xy=mat2(c,s,-s,c)*(p.xy-vec2(uPose.z,0.));
 vPosition=p;vUV=aUV;vCell=vec3(kind,row,aCell.z);vPart=aPart;
 gl_Position=uProjection*uView*vec4(p,1.);
}
`
export const TRANSIT_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
in vec3 vPosition;
flat in vec3 vCell;
flat in vec2 vPart;
uniform vec4 uLook,uAccents,uTransitDesign,uTransitLights,uTransitEvents;
uniform float uHaze,uTravel,uPoolStep,uCorridorWidth;
uniform int uPattern,uFeedCount;
uniform vec3 uVoid,uWall,uAmber,uHot,uMarkings,uFeedAspect;
uniform sampler2D uFeed0,uFeed1,uFeed2;
out vec4 outColor;
${PROGRAM}
float line(float p,float width){return 1.-smoothstep(width,width+max(fwidth(p),.001),abs(p));}
void main(){
 float kind=vCell.x,row=vCell.y,part=vPart.x,z=max(0.,-vPosition.z);
 float bank=kind<1.5?0.:1.;
 float level=program(row,bank,z/2.8,vUV.y);
 float accents=uAccents.x*.3+uAccents.w*.8+uTransitEvents.y*.28+uTransitEvents.z*.2+uTransitEvents.w*.25;
 level=(level+accents*exp(-z*.09))*(1.-uTransitLights.z*.9);
 float fade=exp(-z*(.018+uHaze*.085))*(1.-smoothstep(26.,33.,z));
 vec3 signal=mix(uAmber,uHot,min(1.,uAccents.w+uTransitEvents.z*.45));
 if(uPattern==7)signal=mix(uMarkings,uHot,.12);
 vec3 normal=normalize(cross(dFdx(vPosition),dFdy(vPosition)));
 float key=.3+.7*abs(dot(normal,normalize(vec3(-.4,.65,1.))));
 float sheen=pow(abs(dot(normal,normalize(normalize(-vPosition)+vec3(-.4,.65,1.)))),18.);
 vec3 rgb=uWall;
 float protectedMedia=0.;
 if(part<.5){
  float seam=max(line(fract(z/2.8)-.02,.008),line(fract(vPosition.x*uCorridorWidth*.8)-.01,.006));
  float brush=.94+.06*sin(vUV.y*420.)*(1.-smoothstep(.002,.015,fwidth(vUV.y)));
  rgb=uWall*brush*(.75+seam*.32)*key+uAmber*level*.055;
 }else if(part<1.5){
  rgb=uWall*(1.25+vUV.y*.8)*key+uHot*sheen*.12;
 }else if(part<2.5){
  rgb=uWall*(1.5+vUV.y*1.1)*key+uHot*sheen*.16+signal*level*.075;
 }else if(part<3.5){
  // One thin edge; status segments below remain a separate addressable role.
  float prelight=program(row-.6,bank,z/2.8,vUV.y);
  rgb=signal*uTransitDesign.z*uLook.w*(.065+prelight*4.0+accents*.65);
 }else if(part<4.5){
  // Clean station graphics when no source is ready: direction chevrons,
  // destination bars, moving packet and bay marker. No fake source text.
  vec2 uv=vUV;
  float chevron=line(abs(uv.y-.5)*.42-abs(fract(uv.x*6.-uLook.y*.13)-.5)*.22,.025);
  float destination=line(uv.y-.22,.018)*step(.12,uv.x)*step(uv.x,.71);
  float ticks=line(fract(uv.x*18.)-.5,.09)*step(.79,uv.y)*step(uv.y,.84);
  rgb=uVoid+signal*(chevron*.26+destination*.75+ticks*.5)*(.25+level)*uLook.w;
  float glass=pow(max(0.,1.-abs(uv.y-.68+uv.x*.16)*7.),9.)*.035;
  rgb+=uHot*glass;
  if(uFeedCount>0){
   int channel=int(mod(row+floor(uPoolStep)+bank,float(uFeedCount)));
   if(uFeedAspect[channel]<=0.)channel=uFeedAspect.x>0.?0:(uFeedAspect.y>0.?1:2);
   float aspect=uFeedAspect[channel];
   if(aspect>0.){
    vec2 fit=max(vec2(3.3469/aspect,aspect/3.3469),vec2(1.));
    vec2 st=(uv-.5)*fit+.5;
    vec4 pic=vec4(0.,0.,0.,1.);
    if(all(greaterThanEqual(st,vec2(0.)))&&all(lessThanEqual(st,vec2(1.)))){
     if(channel==0)pic=texture(uFeed0,st);else if(channel==1)pic=texture(uFeed1,st);else pic=texture(uFeed2,st);
    }
    float power=uTransitLights.x>.5?mix(.18,1.,min(1.,level)):1.;
    if(uTransitLights.y>.5)power=max(power,kind>2.5?.98:.78);
    rgb=mix(rgb,pic.rgb*power,pic.a);
    protectedMedia=pic.a;
   }
  }
 }else if(part<5.5){rgb=uWall*(1.25+.55*vUV.y)*key+uHot*sheen*.10;}
 else if(part<6.5){
  float packet=pow(.5+.5*sin(z*(uPattern==2?1.1:.45)+uLook.y*(uPattern==2?4.:1.8)+uTravel*.08),8.);
  rgb=signal*uTransitDesign.w*uLook.w*(.10+packet*(1.2+level)*1.8+accents*.7);
 }else if(part<7.5){
  float segments=step(.2,fract(vUV.x*4.0+row*.17-uLook.y*.22));
  rgb=uMarkings*uTransitLights.w*uLook.w*(.06+segments*(level+uAccents.y*.35));
 }else if(part<8.5){rgb=uWall*.12;}
 else {float ring=1.-smoothstep(.28,.38,length(vUV-.5));rgb=uWall*1.35*key+uMarkings*ring*.26*uLook.w;}
 outColor=vec4(mix(uVoid,rgb,fade),1.-protectedMedia);
}
`
export const TRANSIT_UNIFORMS = ['uView','uProjection','uPose','uLook','uAccents','uMechanical','uTravel','uPattern','uHaze','uVoid','uWall','uAmber','uHot','uMarkings','uFeed0','uFeed1','uFeed2','uFeedAspect','uFeedCount','uPoolStep','uCorridorWidth','uTransitDesign','uTransitLights','uTransitEvents']
