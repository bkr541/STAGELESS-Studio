export {MORPH_VERTEX as RIFT_VERTEX} from '../morph/MorphShaders'

/**
 * Cuts, line-stack extrusion and light over CONTOUR's signed distance field (positive inside, in units of the source's short side, padded).
 * Geometry runs in aspect space (short side = 1) so cut angles and extrusion direction are true on any aspect ratio.
 */
export const RIFT_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;out vec4 color;
uniform sampler2D source,field;
uniform vec2 viewportSize,fitSize,position,imageSize,domainSize,sourceSize,focus;
uniform float transformScale,rotation,padding,amount,depth,reveal,front,zoom,leak,flicker,motion,time,seed;
uniform float lineWeight,direction,glow,streaks,chroma,grain,vignette,fillBackground;
uniform vec3 sideA,sideB,background;
uniform int fieldReady,lines,frontMode,splitScheme;
uniform vec4 cuts[4];
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec4 image(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(source,p);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed*61.3)*43758.5453);}
float dist(vec2 p){
 vec2 coord=(vec2(p.x,1.-p.y)*sourceSize+padding)/domainSize;
 if(any(lessThan(coord,vec2(0)))||any(greaterThan(coord,vec2(1))))return -1.;
 vec2 q=coord*domainSize-.5,lo=floor(q),f=fract(q);ivec2 size=ivec2(domainSize)-1;
 float a=texelFetch(field,clamp(ivec2(lo),ivec2(0),size),0).r,b=texelFetch(field,clamp(ivec2(lo)+ivec2(1,0),ivec2(0),size),0).r;
 float c=texelFetch(field,clamp(ivec2(lo)+ivec2(0,1),ivec2(0),size),0).r,d=texelFetch(field,clamp(ivec2(lo)+ivec2(1,1),ivec2(0),size),0).r;
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 encodedRGB(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
vec3 leakColor(vec2 u){
 vec3 c=vec3(0);
 for(int i=0;i<3;i++){float fi=float(i);vec2 centre=vec2(.5+.45*sin(motion*.13+fi*2.1),.5+.4*cos(motion*.09+fi*1.7));float r=.35+.15*fi;c+=mix(vec3(1.,.42,.08),vec3(1.,.82,.45),fi*.5)*exp(-dot(u-centre,u-centre)/(r*r));}
 return c;
}
void main(){
 vec2 centered=(uv-.5)*viewportSize-position;
 vec2 p0=rot(centered,rotation)/max(vec2(.001),fitSize*max(.001,transformScale))+.5;
 if(amount<=.000001){color=image(p0);return;}
 vec2 asp=imageSize/max(1.,min(imageSize.x,imageSize.y));
 // Close-up camera: zoom about a drifting focus.
 vec2 p=(p0-.5)/max(1.,zoom)+focus;
 vec2 a=(p-.5)*asp;
 float px=1.5/max(1.,min(fitSize.x,fitSize.y)*transformScale*zoom);
 // Cuts: each side of each line is pushed away from it (and slid along it); a pixel whose sample crosses its line lies in the gap.
 bool inGap=false;vec2 moved=a;
 for(int i=0;i<4;i++){
  vec4 cut=cuts[i];if(cut.z<=.000001)continue;
  vec2 n=vec2(cos(cut.x),sin(cut.x)),t=vec2(-n.y,n.x),o=n*cut.y;
  float side=sign(dot(a-o,n));if(side==0.)side=1.;
  moved-=side*(n*cut.z*.5+t*cut.w*.5);
  if(sign(dot(moved-o,n))!=side)inGap=true;
 }
 vec2 P=moved/asp+.5;
 vec3 base=linearRGB(background);
 float bgAlpha=fillBackground;
 vec3 col=base*fillBackground;float alpha=bgAlpha;
 if(fieldReady==1&&!inGap){
  float d=dist(P);
  bool left=P.x<.5;bool useA=splitScheme==1?left:true;
  vec3 side=linearRGB(useA?sideA:sideB);
  // Line-stack extrusion: stepped outline copies toward the vanishing direction, nearest first.
  vec2 dir=vec2(cos(direction),sin(direction));
  int count=max(1,lines);float stepLen=depth*.14/float(count);float lw=lineWeight*.004+.0008;
  vec3 ex=vec3(0);float exA=0.;
  int visible=int(float(count)*reveal+.5);
  for(int k=1;k<=64;k++){
   if(k>count||k>visible||exA>.985)break;
   vec2 q=(moved-dir*stepLen*float(k))/asp+.5;float dk=dist(q);
   float fk=float(k)/float(count);
   float line=1.-smoothstep(lw,lw+px,abs(dk));float fill=smoothstep(0.,px,dk)*.16*front;
   float layer=max(line,fill)*pow(1.-fk,.55);
   vec3 c=mix(side*1.6,side*.25,fk);
   ex+=c*layer*(1.-exA);exA+=layer*(1.-exA);
  }
  // Front face with chromatic fringes at its edge.
  float off=chroma*.006;
  float fr=smoothstep(-px,px,dist(P+vec2(off,0.))),fg=smoothstep(-px,px,d),fb=smoothstep(-px,px,dist(P-vec2(off,0.)));
  vec4 src=image(P);
  vec3 faceColor=frontMode==1?linearRGB(src.rgb/max(src.a,.0001)):vec3(1.);
  vec3 face=vec3(fr,fg,fb)*faceColor;float faceA=max(fr,max(fg,fb))*front;
  if(frontMode==2)faceA=0.;
  vec3 halo=side*exp(-max(-d,0.)*28.)*glow*.45*(1.-fg);
  // Downward streaks from the shape above.
  float s=0.;for(int j=1;j<=6;j++){s+=smoothstep(0.,px,dist(P+vec2(0.,float(j)*.012)))*(1.-float(j)/7.);}
  vec3 streak=mix(vec3(.75,.85,1.),side,.5)*s/6.*streaks*(.6+.4*flicker+.4*hash(vec2(floor(time*20.),P.x*40.)));
  vec3 shape=face*faceA+ex*(1.-faceA);float shapeA=max(faceA,exA);
  col=col*(1.-shapeA)+shape+halo+streak*(1.-faceA);
  alpha=max(alpha,max(shapeA,max(length(halo),length(streak))));
 }
 // Light leak (screen blend), vignette and grain.
 vec3 lk=leakColor(uv)*leak;col=1.-(1.-col)*(1.-clamp(lk,0.,1.));alpha=max(alpha,clamp(max(lk.r,lk.g),0.,1.));
 float v=1.-vignette*.6*smoothstep(.3,.9,length(uv-.5)*1.3);col*=v;
 col+=(hash(uv*viewportSize+floor(time*24.))-.5)*grain*.08*max(alpha,.2);
 float outA=clamp(alpha,0.,1.);vec4 effect=vec4(encodedRGB(col/max(outA,.001))*outA,outA);
 color=mix(image(p0),effect,amount);
}`
