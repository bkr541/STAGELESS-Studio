export {MORPH_VERTEX as CONTOUR_VERTEX} from '../morph/MorphShaders'
export const CONTOUR_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;out vec4 color;
uniform sampler2D source,field;
uniform vec2 viewportSize,fitSize,position,domainSize,sourceSize;
uniform float transformScale,rotation,padding,amount,motion,hit,accent,energy,identity;
uniform float spacing,lineWidth,extent,offset,phaseSpread,coreOpacity,outerFade,glow,echoLifetime,seed;
uniform vec3 primaryColor,accentColor;
uniform int count,presentation,direction,colorMode;
uniform bool fieldReady,preserveHoles;
uniform float weights[6];uniform vec4 echoes[8];
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec4 image(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(source,p);}
// RGBA32F nearest filtering plus explicit bilinear distance reconstruction works
// without float-linear extensions. Boundary lookup/holes stay spatially discrete.
vec4 distanceField(vec2 p){
 vec2 coord=(vec2(p.x,1.-p.y)*sourceSize+padding)/domainSize;
 if(any(lessThan(coord,vec2(0)))||any(greaterThan(coord,vec2(1))))return vec4(-2.,0.,0.,0.);
 vec2 q=coord*domainSize-.5,lo=floor(q),f=fract(q);ivec2 size=ivec2(domainSize)-1;
 vec4 a=texelFetch(field,clamp(ivec2(lo),ivec2(0),size),0),b=texelFetch(field,clamp(ivec2(lo)+ivec2(1,0),ivec2(0),size),0);
 vec4 c=texelFetch(field,clamp(ivec2(lo)+ivec2(0,1),ivec2(0),size),0),d=texelFetch(field,clamp(ivec2(lo)+ivec2(1,1),ivec2(0),size),0);
 vec4 near=texelFetch(field,clamp(ivec2(floor(q+.5)),ivec2(0),size),0);
 near.x=mix(mix(a.x,b.x,f.x),mix(c.x,d.x,f.x),f.y);return near;
}
float band(float d,float center,float width){float aa=max(fwidth(d)*.8,.0002);return 1.-smoothstep(width*.5-aa,width*.5+aa,abs(d-center));}
void main(){
 vec2 centered=(uv-.5)*viewportSize-position;
 vec2 p=rot(centered,rotation)/max(vec2(.001),fitSize*max(.001,transformScale))+.5;
 vec4 original=image(p);
 if(amount<=.000001||!fieldReady){color=original;return;}
 vec4 f=distanceField(p);float d=f.x;
 float amountExtent=extent*amount;
 float width=spacing*lineWidth*(1.-identity*.16),bands=0.,halo=0.;
 float phase=motion*spacing*.85;
 float maxRange=max(.0001,amountExtent);
 for(int k=0;k<32;k++){
  if(k>=count)break;
  float i=float(k),stagger=spacing*(i+phaseSpread*.45*sin(i*1.7+seed));
  float outward=mod(stagger+phase,maxRange+spacing);
  float inward=-mod(stagger-phase+maxRange*4.,maxRange+spacing)+spacing;
  float center=-outward;
  if(direction==1)center=inward;
  if(direction==2)center=mod(float(k),2.)<1.?-outward:inward;
  float a=band(d,offset+center,width);
  float b=band(d,offset+inward,width);
  float side=mod(floor(motion*.25),2.);
  float alternate=band(d,offset+(side<.5?-outward:inward),width);
  float topo=band(d,offset+(i-floor(float(count)*.38))*spacing+sin(motion*.3)*spacing,width*.75);
  float collapsePhase=mod(motion*.22,1.);
  float contract=1.-smoothstep(.15,.72,collapsePhase);
  float collapse=band(d,offset-stagger*contract,width*max(.1,contract))*(1.-smoothstep(.65,.78,collapsePhase));
  float level=a*weights[0]+b*weights[1]+alternate*weights[2]+topo*weights[3]+collapse*weights[5];
  float fade=(1.-smoothstep(maxRange*.65,maxRange,outward))*mix(1.,max(0.,1.-outward/maxRange),outerFade);
  bands=max(bands,level*fade);
  halo=max(halo,band(d,offset+center,width+spacing*.75)*fade*.18*weights[0]);
 }
 float echoLevel=0.;
 for(int i=0;i<8;i++){
  vec4 e=echoes[i];if(e.x<0.)continue;
  float age=e.x/max(.001,e.w),center=-e.y*age*maxRange;
  echoLevel=max(echoLevel,band(d,offset+center,width*(1.+e.z))*e.z*(1.-smoothstep(.5,1.,age)));
 }
 // ECHO also has deliberate ambient boundary pulses without invented audio hits.
 float ambientEcho=band(d,offset-mod(motion*.012,maxRange+spacing),width)*.42;
 bands=max(bands,(echoLevel+ambientEcho)*weights[4]);
 bands=max(bands,echoLevel*hit*.65);
 bands*=1.+energy*.25+accent*.15;
 float signedRange=d<0.?1.-smoothstep(maxRange*.85,maxRange,-d):1.;
 bands*=signedRange;
 if(preserveHoles&&f.w>.5)bands*=1.-identity;
 if(presentation==2)bands*=step(0.,d);
 vec3 tint=primaryColor;
 if(colorMode==0){vec4 boundary=image(vec2(f.y,1.-f.z));tint=boundary.a>.001?boundary.rgb/max(.001,boundary.a):primaryColor;}
 if(colorMode==1)tint=mix(primaryColor,accentColor,.5+.5*sin(abs(d)/max(.002,spacing)*.65-motion*.4));
 float bandAlpha=clamp(bands*amount+halo*glow*amount,0.,.95);
 vec4 core=original;
 float collapseHold=weights[5]*smoothstep(.76,.82,mod(motion*.22,1.));
 if(collapseHold>.999){color=original;return;}
 if(presentation==1)core*=1.-amount;
 else core*=mix(1.,coreOpacity,amount);
 if(d>=0.&&presentation!=1){
  // Interior bands replace/modulate RGB in the same coverage, never a second logo.
  vec3 rgb=core.a>.001?core.rgb/core.a:vec3(0.);
  vec3 interiorTint=tint*(.34+.12*sin(abs(d)/max(.002,spacing)*1.7));
  rgb=mix(rgb,interiorTint,bandAlpha*.85);float alpha=max(core.a,original.a*bandAlpha);color=vec4(rgb*alpha,alpha);
 }else{
  vec4 line=vec4(tint*bandAlpha,bandAlpha);
  color=core+line*(1.-core.a);
 }
}
`
