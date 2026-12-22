/**
 * INFINIFORM shaders. The chamber is real geometry: a vertex shader projects each vertex with an explicit eye/basis (so camera, zoom and screen
 * shift stay in plain numbers), optionally displaces it (Resonance waves, Fracture/Suspension breathing, the Chamber Twist transition), and the
 * fragment shader maps the three surface groups (walls, bands, hero) with a placement mode, a palette or the original colours, a negative, a
 * depth shade and a scan transition. Graphic materials are unlit; depth shade is mix(1, exp(-depth * falloff), depthShade).
 */
export const INFINIFORM_VERTEX=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 aPos;layout(location=1) in vec2 aUV;layout(location=2) in vec3 aInfo;
uniform vec3 uEye,uRight,uUp,uForward;uniform vec2 uProj,uShift;uniform float uTime,uDeform,uBass,uNear,uFar,uProtect;
uniform float uFold,uSpace,uMirror,uFlip,uShatter;uniform int uMode;
out vec2 vUV;out vec3 vInfo;out float vZ;
vec3 hash3(vec3 c){c=fract(c*vec3(.1031,.1030,.0973));c+=dot(c,c.yxz+33.33);return fract((c.xxy+c.yxx)*c.zyx);}
void main(){
 vec3 p=aPos;float side=aInfo.z;float edge=clamp(p.z/2.,0.,1.);
 int role=int(aInfo.x+.1);bool shell=role!=4||uProtect<.5;
 p.xy*=pow(.55,float(gl_InstanceID));
 if(uMode==5&&shell){float w=sin(p.z*.83-uTime*2.4+side*1.5)*cos((p.x+p.y)*.45);float a=(uDeform*.9+uBass*.55)*w*edge;if(side<1.5)p.x+=a*(side<.5?1.:-1.);else if(side<3.5)p.y+=a*(side<2.5?1.:-1.);}
 if((uMode==2||uMode==6)&&shell){float k=sin(floor(p.z/2.5)*1.7+uTime*1.7);p.xy*=1.+(uDeform*.16+uBass*.1)*k;}
 if(shell){
  if(uFold>0.){float a=uFold*.32*sin(p.z*.45);p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;}
  if(uFlip>0.){float slab=floor((p.z+3.)/2.5);float a=6.2831853*clamp(uFlip*1.7-slab*.07,0.,1.);p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;}
  if(uShatter>0.){vec3 h=hash3(floor(p/vec3(2.,2.,2.5)))-.5;p+=h*uShatter*7.;}
 }
 p.xy*=uSpace;p.x*=uMirror;
 vec3 rel=p-uEye;float z=dot(rel,uForward);
 float x=dot(rel,uRight)*uProj.x,y=dot(rel,uUp)*uProj.y;
 gl_Position=vec4(x+uShift.x*z,y+uShift.y*z,(uFar+uNear)/(uFar-uNear)*z-2.*uFar*uNear/(uFar-uNear),z);
 vUV=aUV;vInfo=aInfo;vZ=z;
}`

export const INFINIFORM_FRAGMENT=`#version 300 es
precision highp float;precision highp int;
in vec2 vUV;in vec3 vInfo;in float vZ;out vec4 outColor;
uniform sampler2D uT0,uT1,uT2,uT3,uT4,uT5,uT6,uFeedback;
uniform vec3 uLight,uDark,uDuoLight,uDuoDark;uniform vec2 uResolution;
uniform float uRatio[7];uniform int uKind[7],uTreat[7],uPat[7];
uniform float uTime,uTiles,uFlow,uShade,uInvert,uFlash,uSweep,uProtect,uFlowKick,uFeedbackAmount;uniform int uPlacement,uMode;
vec4 sampleRole(int r,vec2 q){
 if(r==0)return texture(uT0,q);if(r==1)return texture(uT1,q);if(r==2)return texture(uT2,q);if(r==3)return texture(uT3,q);
 if(r==4)return texture(uT4,q);if(r==5)return texture(uT5,q);return texture(uT6,q);
}
float patternValue(int p,vec2 q){
 if(p==0)return step(.5,fract(q.x*8.));
 if(p==1)return max(step(.9,fract(q.x*6.)),step(.9,fract(q.y*6.)));
 if(p==2)return step(length(fract(q*6.)-.5),.28);
 if(p==3)return mod(floor(q.x*8.)+floor(q.y*8.),2.);
 return step(.5,fract(length(q-.5)*8.));
}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 treat(int t,vec4 tex,float neg,vec2 uv){
 float l=mix(luma(tex.rgb),1.-luma(tex.rgb),neg);
 if(t==1)return mix(tex.rgb,1.-tex.rgb,neg);
 if(t==2)return vec3(l);
 if(t==3)return mix(uDark,uLight,step(.5,l));
 if(t==4)return mix(uDuoDark,uDuoLight,l);
 if(t==5){vec3 c=mix(tex.rgb,1.-tex.rgb,neg);return clamp((c-.5)*1.9+.5,0.,1.);}
 if(t==6){vec2 cell=fract(uv*22.)-.5;return mix(uDark,uLight,step(length(cell),sqrt(clamp(l,0.,1.))*.72));}
 if(t==7)return mix(uDark,uLight,mix(tex.a,1.-tex.a,neg));
 return mix(uDark,uLight,l);
}
void main(){
 int role=int(vInfo.x+.1);bool hero=role==4;bool still=hero&&uProtect>.5;
 int kind=uKind[role];if(kind==3)discard;
 vec2 uv=vUV;
 if(!still){uv*=uTiles;uv.x+=uTime*uFlow*.32+uFlowKick;}
 vec2 cell=floor(uv);vec2 q=fract(uv);
 if(still){q=clamp(vUV,0.,.9999);}
 else if(uPlacement==1){q=mix(q,1.-q,mod(cell,2.));}
 else if(uPlacement==2||uPlacement==3){q=clamp(vUV,0.,.9999);}
 bool outside=false;
 if(kind==0&&(uPlacement==2||hero)){float ratio=uRatio[role],target=1.5;vec2 a=ratio>target?vec2(1.,ratio/target):vec2(target/max(ratio,.01),1.);q=(q-.5)*a+.5;outside=any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)));}
 vec4 tex=vec4(1.);
 if(kind==0)tex=sampleRole(role,q);else if(kind==1)tex=vec4(vec3(patternValue(uPat[role],q)),1.);
 if(outside)tex=vec4(0.);
 float checker=uPlacement==4&&!hero?mod(cell.x+cell.y,2.):0.;
 float neg=mix(checker,1.-checker,clamp(uInvert,0.,1.));
 vec3 col=treat(uTreat[role],tex,neg,uv);
 if(uTreat[role]!=7)col=mix(uDark,col,tex.a);
 if(hero&&uFeedbackAmount>0.&&uMode==4){
  vec2 f=(gl_FragCoord.xy/uResolution-.5);float a=.03;f=mat2(cos(a),sin(a),-sin(a),cos(a))*f*.93+.5;
  vec3 fb=texture(uFeedback,f).rgb;col=mix(col,max(col,fb*.92),uFeedbackAmount);
 }
 float dim=mix(1.,exp(-max(vZ,0.)*.035),uShade);
 col*=vInfo.y*dim;
 col=mix(col,vec3(1.)*vInfo.y,min(uFlash*.16,.16));
 if(uSweep>0.){float cut=abs(fract(vUV.x+vUV.y*.28)-uSweep);col*=smoothstep(0.,.16,cut);}
 outColor=vec4(col,1.);
}`

/** Fullscreen pass drawing the fitted original (Transformation 0 / Source Mix), honouring the shared Fit, Scale, Position and Rotation. */
export const INFINIFORM_FIT_VERTEX=`#version 300 es
out vec2 uv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`
export const INFINIFORM_FIT_FRAGMENT=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D source;uniform vec2 viewportSize,fitSize,position;uniform float transformScale,rotation,alpha;
void main(){
 vec2 centered=(uv-.5)*viewportSize-position;float c=cos(rotation),s=sin(rotation);
 vec2 p=mat2(c,s,-s,c)*centered/max(vec2(.001),fitSize*max(.001,transformScale))+.5;
 if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))){color=vec4(0);return;}
 vec4 t=texture(source,p);color=vec4(t.rgb*t.a,t.a)*alpha;
}`

/** Copies the feedback framebuffer to the canvas. */
export const INFINIFORM_COPY_FRAGMENT=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;uniform sampler2D source;
void main(){color=texture(source,uv);}`
