export {MORPH_VERTEX as MEMBRANE_CLEAN_VERTEX} from '../morph/MorphShaders'
export const MEMBRANE_CLEAN_FRAGMENT=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D source;uniform vec2 viewportSize,fitSize,position;uniform float transformScale,rotation;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
void main(){vec2 p=rot((uv-.5)*viewportSize-position,rotation)/max(vec2(.001),fitSize*max(.001,transformScale))+.5;if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))color=vec4(0);else color=texture(source,p);}`
export const MEMBRANE_VERTEX=`#version 300 es
precision highp float;
layout(location=0)in vec3 point;layout(location=1)in vec3 normal;layout(location=2)in vec2 sourceUV;
uniform vec2 viewportSize,fitSize,position,aspect;uniform float transformScale,rotation,deformation,cameraYaw,cameraPitch;
out vec2 uv;out vec3 surfaceNormal;out vec3 viewPoint;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec3 camera(vec3 p){p.xz=rot(p.xz,cameraYaw);p.yz=rot(p.yz,cameraPitch);return p;}
void main(){
 vec3 rest=vec3((sourceUV-.5)*aspect,0);vec3 world=camera(mix(rest,point,deformation));
 float distance=max(aspect.x,aspect.y)*1.4,w=max(.5,1.-world.z/distance);
 vec2 pixel=rot(world.xy/aspect*fitSize*max(.001,transformScale),-rotation)+position*w;
 gl_Position=vec4(pixel/viewportSize*2.,clamp(-world.z/distance,-.9,.9)*w,w);
 uv=sourceUV;surfaceNormal=camera(normalize(mix(vec3(0,0,1),normal,deformation)));viewPoint=world;
}`
export const MEMBRANE_FRAGMENT=`#version 300 es
precision highp float;
in vec2 uv;in vec3 surfaceNormal;in vec3 viewPoint;out vec4 color;
uniform sampler2D source;uniform float amount,roughness,light,motion,accent;uniform vec3 surfaceColor;
uniform int presentation,finish,backFace;uniform bool sourceColors;
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 encodedRGB(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
void main(){
 vec4 tex=texture(source,uv);float a=tex.a;
 vec3 src=tex.rgb/max(a,.000001),back=linearRGB(surfaceColor),base=linearRGB(src);
 if(presentation==1){float coverage=mix(a,1.,amount);base=(base*a+back*(coverage-a))/max(.000001,coverage);a=coverage;}
 if(!sourceColors)base=mix(base,back,amount);
 if(!gl_FrontFacing&&backFace==1)base=mix(base,back,amount);
 if(a<.001)discard;
 vec3 n=normalize(surfaceNormal)*(gl_FrontFacing?1.:-1.);
 vec3 L=normalize(vec3(-.7+.15*sin(motion*.22),.55,.65)),V=normalize(vec3(-viewPoint.xy*.12,3.));
 float diffuse=max(0.,dot(n,L)),spec=pow(max(0.,dot(n,normalize(L+V))),mix(160.,4.,roughness));
 float sheen=pow(1.-abs(dot(n,V)),3.);
 float strength=finish==2?.75:finish==1?.24:finish==0?.09:.025;
 float illumination=.38+diffuse*.95;
 if(finish==0)illumination*=.98+.02*sin(uv.x*900.)*sin(uv.y*900.)*(1.-smoothstep(.1,.7,fwidth(uv.x)*900.));
 vec3 shaded=base*illumination+vec3((spec*strength+sheen*.12)*(light+accent*.12));
 vec3 result=mix(base,shaded,amount*light);
 color=vec4(encodedRGB(result)*a,a);
}`
