export {MORPH_VERTEX as ERODE_VERTEX} from '../morph/MorphShaders'

/**
 * Per-piece animation over the piece field (R = piece index + 1, G = edge distance, B = coverage; rows top-down). For each output pixel only
 * the pieces whose moved box covers it are tested: the pixel is mapped back into the piece's own frame, and kept only where the field says it
 * belongs to that piece. Then smear, ghost, erosion and visibility; then the film and lens layers over the whole frame.
 */
export const ERODE_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;out vec4 color;
uniform sampler2D source,pieceField;
uniform vec2 viewportSize,fitSize,position,imageSize,fieldSize;
uniform float transformScale,rotation,amount,motion,split,flash,energy,time,seed;
uniform float edgeBias,grunge,grain,dust,flicker,bloom,softness,smearLength,smearAngle;
uniform vec3 tint;
uniform int pieceCount,fieldReady,taps;
uniform vec4 pieceBox[64],pieceA[64],pieceB[64];
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec4 image(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(source,p);}
vec4 field(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(pieceField,vec2(p.x,1.-p.y));}
int pieceAt(vec2 p){return int(field(p).r*255.+.5)-1;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed*91.7)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float n=0.,a=.5;for(int i=0;i<4;i++){n+=a*noise(p);p=rot(p,.9)*2.03+5.1;a*=.5;}return n;}
// Ink grunge: blotchy stains with thin cracks, anchored to the piece so it travels with it.
float grungeAt(vec2 q,float k){float stain=fbm(q*vec2(18.,10.)+k*13.);float crack=1.-smoothstep(0.,.035,abs(fbm(q*26.+k*7.)-.5));return clamp(stain-crack*.35,0.,1.);}
vec4 pieceSample(vec2 q,int i){
 vec4 f=field(q);if(int(f.r*255.+.5)-1!=i)return vec4(0);
 return image(q)*smoothstep(.0,.25,f.b);
}
vec4 scene(vec2 p){
 vec4 outc=vec4(0);
 if(fieldReady==0)return image(p);
 vec2 dir=vec2(cos(smearAngle),sin(smearAngle));
 for(int i=0;i<64;i++){
  if(i>=pieceCount)break;
  vec4 A=pieceA[i],B=pieceB[i],box=pieceBox[i];
  if(A.x<.002)continue;
  float reach=A.z*smearLength*.12;
  vec2 c=box.xy,q=rot(p-(c+B.xy),-B.w)/max(.05,B.z)+c;
  if(any(greaterThan(abs(q-c),box.zw+vec2(reach)+.004)))continue;
  vec4 col=pieceSample(q,i);
  if(reach>.0005){vec4 trail=vec4(0);for(int k=1;k<=6;k++){if(k>taps)break;trail+=pieceSample(q-dir*reach*float(k)/float(taps),i)*(1.-float(k)/float(taps+1));}col=max(col,trail/float(max(1,taps))*1.6);}
  if(A.w>.001&&i+1<pieceCount){vec2 g=q-c+pieceBox[i+1].xy;col=max(col,pieceSample(g,i+1)*A.w*.5);}
  if(col.a<=.0001)continue;
  float d=field(q).g,g=grungeAt(q-c,float(i));
  if(A.y>.0005){float value=mix(g,d,edgeBias);float keep=smoothstep(A.y-.07,A.y+.07,value*1.05);col*=keep;}
  col.rgb*=1.-grunge*.38*(1.-g)*(.4+.6*A.y+.25);
  col*=A.x;
  outc+=col*(1.-outc.a);
  if(outc.a>.995)break;
 }
 return outc;
}
void main(){
 vec2 centered=(uv-.5)*viewportSize-position;
 vec2 p=rot(centered,rotation)/max(vec2(.001),fitSize*max(.001,transformScale))+.5;
 if(amount<=.000001){color=image(p);return;}
 vec2 px=1./max(fitSize*transformScale,vec2(1.));
 vec4 s=scene(p);
 if(split>.001){vec2 off=vec2(split*6.,0.)*px;vec4 r=scene(p+off),b=scene(p-off);s=vec4(r.r,s.g,b.b,max(s.a,max(r.a,b.a)));}
 if(softness>.001&&taps>2){vec4 blur=vec4(0);for(int k=0;k<4;k++){vec2 o=rot(vec2(softness*3.,0.),float(k)*1.5708+.4)*px;blur+=scene(p+o);}s=mix(s,blur*.25,clamp(softness*1.2,0.,.8));}
 float halo=0.;
 if(bloom>.001&&taps>2){for(int k=0;k<6;k++){vec2 o=rot(vec2(10.+bloom*10.,0.),float(k)*1.0472)*px;halo+=scene(p+o).a;}halo/=6.;}
 // Film: frame-rate flicker, grain, sparse dust and the occasional scratch.
 float tick=floor(time*12.);
 float bright=1.-flicker*.25*hash(vec2(tick,3.1))-flash*.25;
 vec3 rgb=s.rgb*bright*tint;
 vec3 glow=tint*pow(halo,.7)*bloom*1.1*(1.-s.a);
 float n=(hash(uv*viewportSize+tick)-.5)*grain*.14;
 vec2 cell=floor(uv*vec2(160.,90.));float speck=step(1.-dust*.006*(1.+flash*3.),hash(cell+tick*1.37));
 vec2 local=fract(uv*vec2(160.,90.))-.5;speck*=1.-smoothstep(.12,.32,length(local));
 float scratch=step(.985,hash(vec2(tick,9.)))*(1.-smoothstep(0.,.0015,abs(uv.x-hash(vec2(tick,4.)))))*dust*.6;
 float extra=max(speck*dust,scratch);
 vec3 film=rgb+glow+vec3(extra)+n*max(s.a,.25);
 float alpha=clamp(max(s.a,max(extra,length(glow))),0.,1.);
 vec4 effect=vec4(clamp(film,0.,1.)*1.,alpha);
 color=mix(image(p),effect,amount);
}`
