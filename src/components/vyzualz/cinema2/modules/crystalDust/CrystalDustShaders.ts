import { CRYSTAL_DUST_OUTLINE_COLOR_GLSL } from './CrystalDustOutline'

/** 3D adaptation of GlitterFX b2d57d1 shimmer, buoyancy and lifeFade (Unlicense).
 * Cinema 2.0 owns the camera, depth, timing, light direction and render context.
 */
export const CRYSTAL_DUST_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uPhase, uSize, uViewport, uHeroRadius, uClearance, uSpread;
uniform float uCurrent, uBurst, uWind, uRise, uSparkle, uSafety;
uniform vec3 uGlintPosition;
uniform float uCurrents,uTightness,uBuild,uShedTime,uShockStrength;
uniform vec4 uWaves[4];
uniform float uOutlineFlash,uOutlineMode,uOutlineSide,uOutlineHead,uOutlineSnare;
${CRYSTAL_DUST_OUTLINE_COLOR_GLSL}
#ifdef SHED
 attribute vec3 aVelocity;
 attribute float aBorn;
#endif
varying float vGlint, vAlpha, vAge, vShade, vDepth, vOutlineFlash, vOutlineMix;
const float TAU=6.28318530718;
float lifeFade(float x){return smoothstep(0.0,.12,x)*(1.0-smoothstep(.65,1.0,x));}
void main(){
 vec3 p;float t=uPhase;float seed=aSeed.x*TAU;
 #ifdef SHED
  float age=max(0.0,uShedTime-aBorn),life=4.0+4.0*aSeed.z;
  float progress=clamp(age/life,0.0,1.0);
  // Anchors and velocities already contain the model's birth transform. Rotation never drags detached grains.
  float curl=age*age/(1.0+age)*uCurrents;
  p=position+aVelocity*age+vec3(sin(age*.9+seed)-sin(seed),.32*age,cos(age*.9+seed)-cos(seed))*curl*.32;
  vAge=progress;vAlpha=lifeFade(progress)*step(0.0,uShedTime-aBorn)*.85;vGlint=0.0;vShade=1.0;
 #elif defined(EMBER)
  float life=12.0+14.0*aSeed.w;
  float age=mod(uRise+aSeed.y*life,life);
  float x=age/life;
  // Constant buoyancy against drag, normalized over the lifetime.
  float drag=.7+1.1*aSeed.z;
  float rise=(age-(1.0-exp(-drag*age))/drag)/(life-(1.0-exp(-drag*life))/drag);
  float angle=seed+t*.018;
  float radius=(2.1+6.2*aSeed.z)*uSpread;
  p=vec3(cos(angle)*radius,(rise*2.0-1.0)*5.5,sin(angle)*radius);
  p.x+=sin(age*.7+seed)*.18+uWind*sin(age*.23+seed)*.65;
  p.z+=cos(age*.6+seed*1.7)*.18+uWind*cos(age*.18+seed)*.4;
  vAge=x;vAlpha=lifeFade(x)*(.66+.24*sin(t*.65+seed));vGlint=0.0;vShade=1.0;
 #else
  float angle=seed+(t*.018+uCurrent)*(aSeed.w>.5?1.0:-1.0);
  float radius=(2.2+6.7*pow(aSeed.y,.65))*uSpread+uBurst*(.4+1.2*aSeed.w);
  float elevation=(aSeed.z-.5)*2.25+sin(t*.07+seed)*.05;
  p=vec3(cos(angle)*cos(elevation),sin(elevation),sin(angle)*cos(elevation))*radius;
  p+=vec3(sin(seed+t*.11),cos(seed*1.7+t*.08),sin(seed*2.2-t*.07))*.16;
  p.x+=uWind*sin(t*.15+seed)*.4;
  // Five depth-tested streams retain a loose population between them, rather than drawing solid ribbons.
  float stream=floor(aSeed.x*5.0),along=TAU*fract(aSeed.y+t*.035)+stream*1.13+uCurrent*.55;
  float width=mix(.48,.075,clamp(uTightness+uBuild*.2,0.0,1.0));
  float streamRadius=(2.7+stream*.5+.5*sin(along*2.0+stream))*uSpread;
  vec3 current=vec3(cos(along)*streamRadius,sin(along*2.0+stream)*1.25+(stream-2.0)*.55,sin(along)*streamRadius*.65);
  current+=vec3(sin(seed*71.0),cos(seed*47.0),sin(seed*91.0))*width*(.4+aSeed.z);
  float gather=smoothstep(0.0,1.0,clamp(uCurrents*(1.0+.2*uBuild),0.0,1.0))*step(aSeed.w,.78);
  p=mix(p,current,gather);
  vAge=0.0;vAlpha=.7+.3*aSeed.z;
 #endif
 float waveLight=0.0;
 for(int i=0;i<4;i++){
  float radial=length(p),distance=(radial-uWaves[i].x)/max(.08,uWaves[i].z);
  float wakeDistance=(distance+1.7)*.7;
  float front=exp(-distance*distance*2.0),wake=exp(-wakeDistance*wakeDistance)*.3;
  float lift=(front+wake)*uWaves[i].y*uShockStrength;
  p+=p/max(.001,radial)*lift*(.5+.5*aSeed.z);
  waveLight+=front*uWaves[i].y*uShockStrength;
 }
 #ifndef SHED
  float safe=uHeroRadius+uClearance+.04*uSize;
  p*=max(1.0,safe/max(.001,length(p)));
 #endif
 vec4 world=modelMatrix*vec4(p,1.0);
 vec4 mv=viewMatrix*world;
 vec4 clip=projectionMatrix*mv;
 vOutlineFlash=0.0;vOutlineMix=0.0;
 #ifndef EMBER
  vec3 normal=normalize(vec3(sin(seed*2.7+t*.13),cos(seed*3.9+t*.11),sin(seed*4.1-t*.15)));
  vec3 l=normalize(uGlintPosition-world.xyz),v=normalize(cameraPosition-world.xyz);
  float alignment=abs(dot(normal,normalize(l+v)));
  // Slow, independently phased shimmer: no synchronized flicker or strobe.
  float u=t*.5+seed;
  float shimmer=.5+.3*sin(u)+.2*sin(u*2.713+seed*3.1);
  float pulse=pow(max(0.0,sin(u*1.13+seed*5.3)),4.0);
  vGlint=uSparkle*(.35+.65*shimmer)*pow(alignment,12.0)*pulse*uSafety;
  vGlint+=min(.65,waveLight*.35)*uSparkle;
  vShade=.28+.85*abs(dot(normal,l));
  vec4 center=projectionMatrix*viewMatrix*vec4(0.0,0.0,0.0,1.0);
  vec2 around=(clip.xy/clip.w-center.xy/center.w)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.0);
  vOutlineMix=crystalDustOutlineColorMix(around,uOutlineMode,uOutlineSide,uOutlineHead,uOutlineSnare);
  // A fixed 28% subset follows the outline beat; the remaining field retains its authored colors.
  vOutlineFlash=uOutlineFlash*step(.72,aSeed.z);
 #endif
 vAlpha*=smoothstep(.6,1.6,length(cameraPosition-world.xyz));
 vAlpha*=1.0-smoothstep(13.0,23.0,-mv.z);
 if(mv.z>-.18)vAlpha=0.0;
 vDepth=max(0.0,-mv.z);
 #ifdef SHED
  float worldSize=(.009+.015*aSeed.w)*uSize;
 #elif defined(EMBER)
  float worldSize=(.018+.032*aSeed.z)*uSize;
 #else
  float worldSize=(.005+.019*pow(aSeed.w,2.0))*uSize*(1.0+vGlint*2.0);
 #endif
 // The same seeded flash subset swells with its color pulse; the existing screen-size cap stays authoritative.
 float flashScale=1.0+1.5*clamp(vOutlineFlash,0.0,1.0);
 gl_PointSize=clamp(worldSize*flashScale*uViewport*projectionMatrix[1][1]/max(.18,-mv.z),1.0,16.0);
 gl_Position=clip;
}
`;
export const CRYSTAL_DUST_FRAGMENT = /* glsl */ `
uniform vec3 uPrimary,uSecondary,uAccent,uEmber,uBackground;
uniform float uIntensity,uGlow,uHaze;
uniform vec3 uOutlineColor,uOutlineAlternate;
varying float vGlint,vAlpha,vAge,vShade,vDepth,vOutlineFlash,vOutlineMix;
void main(){
 vec2 uv=gl_PointCoord*2.0-1.0;float r=length(uv);
 if(r>1.0||vAlpha<.001)discard;
 vec3 color;float alpha;
 #ifdef EMBER
  float grain=length(vec2(uv.x*1.5+uv.y*.3,uv.y*.8));
  float core=exp(-grain*grain*9.0),halo=exp(-r*r*4.0)*(1.0-r)*.25;
  alpha=(core+halo*uGlow)*vAlpha;
  vec3 hot=mix(uAccent,uEmber,smoothstep(0.0,.4,vAge));
  color=mix(hot,uEmber*.35,smoothstep(.4,1.0,vAge))*(2.0+uGlow*2.0);
 #else
  float diamond=abs(uv.x)+abs(uv.y);
  float facet=1.0-smoothstep(.55,.92,diamond);
  float face=(uv.x+uv.y>0.0)?1.0:.55;
  float spike=(exp(-abs(uv.x)*28.0)*pow(1.0-abs(uv.y),3.0)+exp(-abs(uv.y)*28.0)*pow(1.0-abs(uv.x),3.0))*vGlint;
  alpha=(facet+spike*.65)*vAlpha;
  color=mix(uPrimary,uSecondary,face)*vShade+uAccent*vGlint*5.0;
  vec3 flashColor=mix(uOutlineColor,uOutlineAlternate,vOutlineMix);
  color=mix(color,flashColor*(2.0+vOutlineFlash),clamp(vOutlineFlash*1.6,0.0,1.0));
  alpha*=1.0+vOutlineFlash*.7;
 #endif
 alpha*=uIntensity;
 color=mix(color,uBackground,1.0-exp(-uHaze*uHaze*vDepth*vDepth));
 gl_FragColor=vec4(color,clamp(alpha,0.0,1.0));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
