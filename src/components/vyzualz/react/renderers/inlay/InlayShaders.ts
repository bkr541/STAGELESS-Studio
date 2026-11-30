export {MORPH_VERTEX as INLAY_VERTEX} from '../morph/MorphShaders'
// Independently authored analytic material fields. No feedback, UV displacement,
// backdrop field or second logo. Source alpha is coverage throughout.
export const INLAY_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;out vec4 color;
uniform sampler2D source,field;
uniform vec2 viewportSize,fitSize,position,domainSize,sourceSize,imageSize;
uniform float transformScale,rotation,padding,amount,motion,hit,accent,energy,identity,seed;
uniform float threshold,softness,detail,boundary,flowDirection,turbulence,waveSpread,phaseSeparation;
uniform float reflectivity,roughness,thermalContrast,spectralSpacing,plasmaInteraction,brightness,emission;
uniform vec3 primaryColor,secondaryColor,accentColor;
uniform int maskMode,presentation,colorTreatment,palette,octaves;
uniform bool fieldReady,preparing;
uniform float weights[6],materials[4];uniform vec4 echoes[8];
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec4 image(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(source,p);}
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 encodedRGB(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
float selection(vec4 s){
 if(maskMode==0||maskMode==3)return 1.;
 float l=dot(s.rgb/max(s.a,.00001),vec3(.2126,.7152,.0722));if(maskMode==2)l=1.-l;
 return softness<=.00001?step(threshold,l):smoothstep(threshold-softness,threshold+softness,l);
}
float coverage(vec2 p){vec4 s=image(p);return s.a*selection(s);}
float distanceAt(vec2 p){
 vec2 coord=(vec2(p.x,1.-p.y)*sourceSize+padding)/domainSize;
 vec2 q=coord*domainSize-.5,lo=floor(q),f=fract(q);ivec2 size=ivec2(domainSize)-1;
 float a=texelFetch(field,clamp(ivec2(lo),ivec2(0),size),0).r,b=texelFetch(field,clamp(ivec2(lo)+ivec2(1,0),ivec2(0),size),0).r;
 float c=texelFetch(field,clamp(ivec2(lo)+ivec2(0,1),ivec2(0),size),0).r,d=texelFetch(field,clamp(ivec2(lo)+ivec2(1,1),ivec2(0),size),0).r;
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed*83.)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float smoothField(vec2 p){float n=0.,a=.55;for(int i=0;i<3;i++){if(i>=octaves)break;n+=a*noise(p);p=rot(p,1.1)*2.07+3.7;a*=.45;}return n;}
vec3 ramp(float t,vec3 src){
 t=clamp(t,0.,1.);vec3 a,b,c;
 if(palette==2){a=linearRGB(primaryColor);b=linearRGB(secondaryColor);c=linearRGB(accentColor);}
 else if(palette==1){a=linearRGB(primaryColor)*.035;b=linearRGB(primaryColor)*.38;c=linearRGB(primaryColor);}
 else{a=src*.025;b=src*.65;c=mix(src,vec3(1),.65);}
 return t<.55?mix(a,b,smoothstep(0.,.55,t)):mix(b,c,smoothstep(.55,1.,t));
}
void main(){
 vec2 centered=(uv-.5)*viewportSize-position;
 vec2 p=rot(centered,rotation)/max(vec2(.001),fitSize*max(.001,transformScale))+.5;
 vec4 original=image(p);
 if(amount<=.000001||preparing){color=original;return;}
 if(original.a<=.000001){color=vec4(0);return;}
 vec3 srgb=original.rgb/max(original.a,.000001),src=linearRGB(srgb);
 float selected=selection(original),alpha=original.a;
 if(presentation==1)alpha*=mix(1.,selected,amount);
 vec2 aspect=imageSize/max(1.,min(imageSize.x,imageSize.y)),q=(p-.5)*aspect;
 float d=0.;vec2 slope=vec2(0);
 if(fieldReady){d=distanceAt(p);vec2 e=1./max(sourceSize,vec2(1));slope=vec2(distanceAt(p+vec2(e.x,0))-distanceAt(p-vec2(e.x,0)),distanceAt(p+vec2(0,e.y))-distanceAt(p-vec2(0,e.y)));}
 else{
  vec2 e=2./max(imageSize,vec2(1));slope=vec2(coverage(p+vec2(e.x,0))-coverage(p-vec2(e.x,0)),coverage(p+vec2(0,e.y))-coverage(p-vec2(0,e.y)));
  if(maskMode==3){d=min(min(p.x,1.-p.x)*aspect.x,min(p.y,1.-p.y)*aspect.y);slope=vec2(p.x<.5?1.:-1.,p.y<.5?1.:-1.)*exp(-d*40.);}
 }
 vec2 normal=slope/max(length(slope),.00001);
 float edge=fieldReady?exp(-max(d,0.)*24.):clamp(length(slope),0.,1.);
 float influence=boundary*(.25+.75*edge);
 float resolve=weights[5],surge=weights[3]*(.15+energy*.85),drive=weights[4]*(.3+energy*.7)*(.7+.3*sin(motion*.7));
 float interference=weights[2]+surge*.4+drive*.45;
 float time=motion*(.4+surge+drive*.9)*(1.-resolve*.85),frequency=2.+detail*6.+surge*3.;
 vec2 flow=rot(q,flowDirection+accent*.28+interference*sin(time*.19)*.25);
 flow+=normal*influence*.045;
 vec2 drift=vec2(time*.16,-time*.09);
 float n=smoothField(flow*frequency+drift);
 vec2 adv=flow+vec2(sin(flow.y*4.+time*.51),cos(flow.x*3.-time*.43))*turbulence*.16;
 float spatial=dot(q,normalize(vec2(cos(flowDirection),sin(flowDirection))))+.65;
 float front=0.;
 for(int i=0;i<8;i++){vec4 e=echoes[i];if(e.x<0.)continue;float age=e.x/e.w;float center=e.y>0.?age*2.-.4:1.6-age*2.;float width=mix(.025,.22,waveSpread);front+=exp(-pow((spatial+influence*d-center)/width,2.))*e.z*(1.-smoothstep(.55,1.,age));}
 front=clamp(front,0.,1.)*(.25+.75*weights[1]+drive*.5);
 vec3 result=vec3(0);
 if(materials[0]>.0001){
  float height=sin(adv.x*frequency*2.8+time+n*turbulence*4.+d*influence*18.)*.32;
  height+=sin(adv.y*frequency*1.6-time*.67+phaseSeparation*6.)*(.12+interference*.2)+n*.45+front*.18;
  float dx=dFdx(height)/max(length(dFdx(q)),.00001),dy=dFdy(height)/max(length(dFdy(q)),.00001);
  vec3 N=normalize(vec3(-dx*.11,-dy*.11,1.));vec3 R=reflect(vec3(0,0,-1),N);
  float strip=exp(-pow((R.x+.24*sin(time*.23))/mix(.045,.52,roughness),2.));
  float softbox=pow(max(0.,dot(N,normalize(vec3(-.4,.5,1.)))),mix(65.,3.,roughness));
  float shade=clamp(.07+(.5+.5*R.y)*.35+(strip*.8+softbox*.65)*reflectivity+front*.45,0.,1.);
  result+=ramp(shade,src)*materials[0];
 }
 if(materials[1]>.0001){
  float radius=length(q-vec2(sin(time*.24),cos(time*.17))*.2);
  float heat=.48+.22*sin(adv.x*frequency-time*1.3+d*influence*34.)+.17*cos(radius*frequency*3.-time*.8)+n*.18;
  heat=clamp((heat-.5)*(1.+thermalContrast*2.)+.45+front*.45+surge*.12,0.,1.);
  result+=ramp(heat,src)*materials[1];
 }
 if(materials[2]>.0001){
  float spacing=mix(18.,105.,spectralSpacing)*( .55+detail*.65);
  vec2 v=rot(adv,phaseSeparation*1.6+interference*sin(time*.2)*.55);
  float phase=(v.x+influence*d*.9)*spacing-time*1.4+n*turbulence*2.;
  float phase2=(v.y*.7-v.x*.4)*spacing+time*.7+phaseSeparation*6.;
  float aa=1.-smoothstep(1.5,5.,fwidth(phase));
  float field=.5+.32*sin(phase)*aa+.16*sin(phase2)*( .2+.8*interference)*(1.-smoothstep(1.5,5.,fwidth(phase2)));
  result+=ramp(clamp(field+front*.35,0.,1.),src)*materials[2];
 }
 if(materials[3]>.0001){
  vec2 v=adv*frequency;
  float a=sin(v.x+sin(v.y*1.4+time)*plasmaInteraction*2.5+time*.7);
  float b=cos(v.y-v.x*.65+sin(v.x*.8-time*.5)*plasmaInteraction*2.+phaseSeparation*5.);
  float crossing=abs(a+b*(.4+plasmaInteraction*.6)+sin(length(v+normal*influence)*1.7-time)*(.15+interference*.3));
  float filament=1.-smoothstep(.035+fwidth(crossing),.22+fwidth(crossing),crossing);
  float glow=exp(-crossing*3.);
  result+=ramp(clamp(.12+filament*.7+glow*.25+front*.3,0.,1.),src)*materials[3];
 }
 result*=mix(.45,1.35,brightness);result+=vec3(emission*(front*.18+hit*.025));
 // Source modulation keeps the source's channel relationships by default. Full
 // material replacement is explicit. Identity restricts contrast, never overlays.
 if(colorTreatment==0){float l=dot(result,vec3(.2126,.7152,.0722));result=src*(.22+l*1.35)+src*result*.25;}
 float strength=amount*selected*(1.-identity*.18);
 vec3 composed=mix(src,clamp(result,0.,1.),strength);
 color=vec4(encodedRGB(composed)*alpha,alpha);
}`
