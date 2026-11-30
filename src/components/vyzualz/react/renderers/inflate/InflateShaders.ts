export {MEMBRANE_CLEAN_VERTEX as INFLATE_CLEAN_VERTEX,MEMBRANE_CLEAN_FRAGMENT as INFLATE_CLEAN_FRAGMENT} from '../membrane/MembraneShaders'
export const INFLATE_VERTEX=`#version 300 es
precision highp float;
layout(location=0)in vec3 point;layout(location=1)in vec3 normal;layout(location=2)in vec2 sourceUV;
uniform vec2 viewportSize,fitSize,position,aspect;uniform float transformScale,rotation,depthScale,yaw,pitch,cameraDistance,framing,travel,motion,seed;
out vec2 uv;out vec3 surfaceNormal;out vec3 objectNormal;out vec3 viewPoint;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec3 orient(vec3 p){p.xz=rot(p.xz,yaw);p.yz=rot(p.yz,pitch);return p;}
void main(){
 float wave=1.+travel*.12*sin(point.x*8.+point.y*3.-motion*1.6+seed*6.283185),derivative=travel*.12*cos(point.x*8.+point.y*3.-motion*1.6+seed*6.283185);
 vec3 world=orient(vec3(point.xy,point.z*depthScale*wave));
 vec3 n=normalize(vec3(normal.xy-normal.z*point.z*vec2(8,3)*derivative/wave,normal.z/max(.00001,depthScale*wave)));
 float w=max(.2,1.-world.z/cameraDistance);vec2 q=rot(world.xy/aspect*fitSize*transformScale*framing,-rotation)+position*w;
 gl_Position=vec4(q/viewportSize*2.,clamp(-world.z/cameraDistance,-.95,.95)*w,w);
 uv=sourceUV;surfaceNormal=orient(n);objectNormal=normal;viewPoint=world;
}`
export const INFLATE_FRAGMENT=`#version 300 es
precision highp float;
in vec2 uv;in vec3 surfaceNormal;in vec3 objectNormal;in vec3 viewPoint;out vec4 color;
uniform sampler2D source;uniform vec3 tint;uniform float roughness,metallic,ambient,lightSweep,motion,accent,chrome,effectAmount,seed;
uniform int finish;uniform bool sourceColors;
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 encodedRGB(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
void main(){
 vec4 tex=texture(source,clamp(uv,0.,1.));vec3 original=linearRGB(tex.rgb/max(tex.a,.00001)),material=linearRGB(tint);
 float front=smoothstep(-.05,.4,objectNormal.z);
 vec3 base=material;
 if(sourceColors&&finish!=3)base=mix(material,original,front*(finish==1?.4:1.));
 vec3 n=normalize(surfaceNormal),v=normalize(vec3(-viewPoint.xy*.12,3.));
 vec3 L=normalize(vec3(-.7+sin(motion*.45+accent*.65+seed*6.283185)*lightSweep,.65,1.));
 float diffuse=max(0.,dot(n,L)),spec=pow(max(0.,dot(n,normalize(L+v))),mix(180.,5.,roughness));
 vec3 reflection=reflect(-v,n);
 float strip=exp(-pow((reflection.x+.25*sin(motion*.3))/(.055+roughness*.4),2.));
 float softbox=exp(-pow((reflection.y-.45)/(.18+roughness*.5),2.));
 float fresnel=.04+.4*pow(1.-max(0.,dot(n,v)),5.);
 float metal=clamp(metallic+(finish==1?.5:0.)+chrome*.18,0.,1.);
 vec3 lit=base*(.18+ambient*.65+diffuse*(.75-metal*.25));
 vec3 reflected=mix(vec3(.7,.8,1.),base,.5)*(.08+strip*.75+softbox*.35);
 lit=mix(lit,reflected,metal*.7)+vec3(spec*(finish==2?.35:.6)*(1.-roughness*.6)+fresnel*.1+accent*spec*.15);
 // Soft exposure shoulder bounds bright metal without a field outside the mesh.
 lit=lit/(1.+max(vec3(0),lit-1.));lit=mix(original,lit,effectAmount);float coverage=mix(tex.a,1.,smoothstep(0.,.08,effectAmount));color=vec4(encodedRGB(lit)*coverage,coverage);
}`
