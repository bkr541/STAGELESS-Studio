export {MORPH_VERTEX as STRATA_VERTEX} from '../morph/MorphShaders'

/**
 * Depth heat map. Depth (0 far .. 1 near) is sampled edge-aware (low-resolution depth follows the full-resolution source's edges), mapped
 * through a five-stop palette (near dark, far glowing unless inverted) and performed by the six program weights. Source alpha is preserved.
 */
export const STRATA_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;out vec4 color;
uniform sampler2D source,depthMap;
uniform vec2 viewportSize,fitSize,position,imageSize,depthSize;
uniform float transformScale,rotation,amount,near,far,gamma,detail,exposure,bands,bandSoftness,rimLight,bloom,parallax,focusWidth,waveSpread;
uniform float motion,pump,inversion,energy,build,paletteBlend;
uniform int depthMode,invertDepth;
uniform vec3 paletteA[5],paletteB[5];
uniform float weights[6];uniform vec2 waves[6];
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec4 image(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(source,p);}
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 encodedRGB(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// Depth texture rows run top-down (row 0 = top of the image); source UVs run bottom-up.
float rawDepth(vec2 p){return texture(depthMap,vec2(p.x,1.-p.y)).r;}
float depthAt(vec2 p){
 if(depthMode==2){
  // Luminance stand-in while model depth is unavailable: a blurred brightness field (bright reads near).
  vec2 e=4./max(imageSize,vec2(1));float l=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec4 s=image(p+vec2(i,j)*e);l+=luma(s.rgb/max(s.a,.0001));}
  return l/9.;
 }
 // Joint bilateral upsampling: neighbours whose source colour differs from this pixel's count less, so depth edges snap to image edges.
 vec4 centre=image(p);vec3 c0=centre.rgb/max(centre.a,.0001);vec2 e=1./max(depthSize,vec2(1));
 float total=0.,weight=0.,sharp=mix(4.,40.,detail);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 q=p+vec2(i,j)*e;vec4 s=image(q);vec3 c=s.rgb/max(s.a,.0001);
  float w=exp(-dot(c-c0,c-c0)*sharp)*(i==0&&j==0?2.:1.);total+=rawDepth(q)*w;weight+=w;
 }
 return total/max(weight,.0001);
}
vec3 ramp(vec3 stops[5],float t){
 t=clamp(t,0.,1.)*4.;int i=int(min(floor(t),3.));float f=smoothstep(0.,1.,t-float(i));
 vec3 a=stops[0],b=stops[1];
 if(i==1){a=stops[1];b=stops[2];}else if(i==2){a=stops[2];b=stops[3];}else if(i==3){a=stops[3];b=stops[4];}
 return mix(linearRGB(a),linearRGB(b),f);
}
vec3 palette(float t){return mix(ramp(paletteB,t),ramp(paletteA,t),paletteBlend);}
void main(){
 vec2 centered=(uv-.5)*viewportSize-position;
 vec2 p=rot(centered,rotation)/max(vec2(.001),fitSize*max(.001,transformScale))+.5;
 vec4 original=image(p);
 if(amount<=.000001){color=original;return;}
 float glow=weights[0],swap=weights[1],sonar=weights[2],strata=weights[3],focus=weights[4],surge=weights[5];
 // Depth-separated parallax: near content drifts further than far content, pushed harder on a kick or surge.
 float d0=depthAt(p);
 vec2 drift=vec2(sin(motion*.27),cos(motion*.21)*.6)*parallax*.022*(1.+pump*.8+surge*.6);
 p+=drift*(d0-.5);
 vec4 src=image(p);
 if(src.a<=.000001){color=vec4(0);return;}
 float d=depthAt(p);
 // Window, then orientation: by default near is dark and far glows (the reference look); Invert flips it.
 float t=clamp((d-near)/max(.05,far-near),0.,1.);
 t=invertDepth==1?t:1.-t;
 t=mix(t,1.-t,clamp(inversion*.85,0.,1.));
 t=pow(t,gamma);
 // Exposure: the authored level plus a pump on each kick (strongest in Glow and Surge).
 t=clamp(t*(.55+exposure*.9)+pump*(.18+.32*glow+.3*surge)+energy*.08*swap,0.,1.25);
 // Strata: quantized depth bands with soft edges; the count rises with the music in Strata and Surge.
 float count=bands+floor(energy*4.*(strata+surge));
 if(count>=1.){float q=t*count,edge=.5*max(.02,bandSoftness);float stepped=(floor(q)+smoothstep(.5-edge,.5+edge,fract(q)))/count;t=mix(t,stepped,clamp(strata+surge*.7,0.,1.));}
 vec3 heat=palette(min(t,1.));
 vec3 hot=palette(1.);
 // Sonar: each kick sends a band of light from the nearest depth to the farthest.
 float wave=0.;
 for(int i=0;i<6;i++){vec2 w=waves[i];if(w.x<0.)continue;float center=1.-w.x*1.25;float width=mix(.03,.18,waveSpread);wave+=exp(-pow((d-center)/width,2.))*w.y*(1.-smoothstep(.6,1.,w.x));}
 wave*=.2+.8*sonar+.6*surge;
 // Focus: a glowing slice that sweeps through depth on its own, and is pulled from near to far by a build.
 float slice=mix(1.-fract(motion*.05),1.-build,clamp(build*2.,0.,1.));
 float lit=exp(-pow((d-slice)/max(.01,focusWidth*.22),2.))*(focus+surge*.3);
 // Rim light where depth changes sharply: silhouettes against the far field.
 float rim=smoothstep(.004,.03,length(vec2(dFdx(d),dFdy(d))))*rimLight;
 vec3 result=heat+hot*(wave*1.2+lit*1.1)+hot*rim*.8+hot*pow(clamp(t,0.,1.),4.)*bloom*.5;
 vec3 base=linearRGB(src.rgb/max(src.a,.0001));
 vec3 mixed=mix(base,result,amount);
 color=vec4(encodedRGB(mixed)*src.a,src.a);
}`
