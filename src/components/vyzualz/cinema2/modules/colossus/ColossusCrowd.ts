/**
 * The house: every person in the stands and on the floor, placed once and animated entirely on the GPU. Each is a screen-facing silhouette,
 * and a share of them hold a phone light. The wave, card stunt, ripple and jump are all computed from the seat's place in the bowl.
 */
import type * as T from 'three'
import { COLOSSUS_AISLES, COLOSSUS_FLOOR_Y, COLOSSUS_PITCH, COLOSSUS_STAGE, COLOSSUS_TIERS, COLOSSUS_VIEWS, colossusBowlPerimeter, colossusBowlPoint } from './ColossusGeometry'

export interface ColossusSeats { count:number; position:Float32Array; /** u around the bowl, colour section, random, 1 on the floor. */ data:Float32Array }

const SEAT_SPACING=.23,SECTIONS=36

export function colossusCrowdSeats():ColossusSeats{
  let seed=20261225
  const random=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  const seats:number[][]=[]
  for(const tier of COLOSSUS_TIERS)for(let row=0;row<tier.rows;row++){
    const offset=tier.offset+row*tier.depth+tier.depth*.45,perimeter=colossusBowlPerimeter(offset),n=Math.floor(perimeter/SEAT_SPACING)
    for(let i=0;i<n;i++){
      const u=(i+random()*.3)/n,aisle=Math.abs((u*COLOSSUS_AISLES)%1-.5)*perimeter/COLOSSUS_AISLES
      // Stairs are kept clear.
      if(aisle<.24)continue
      const p=colossusBowlPoint(u,offset)
      seats.push([p.x,tier.height+row*tier.rise,p.z,u,Math.floor(u*SECTIONS)+(tier===COLOSSUS_TIERS[0]?0:1),random(),0])
    }
  }
  const {halfWidth:a,halfDepth:b}=COLOSSUS_PITCH
  for(let gx=-a+1.4;gx<a-1.4;gx+=.34)for(let gz=-b+1.2;gz<b-1.2;gz+=.36){
    const x=gx+(random()-.5)*.16,z=gz+(random()-.5)*.16
    // Grass is left around the stage, down the walkway to the near side and between the floor blocks.
    if(Math.hypot(x,z)<COLOSSUS_STAGE.radius+2.4||(Math.abs(x)<2&&z>0)||Math.abs(x-Math.round(x/6.2)*6.2-3.1)<.34||Math.abs(z+4.6)<.32||Math.abs(z-4.6)<.32)continue
    // Room for the camera that stands among them.
    const [cx,,cz]=COLOSSUS_VIEWS.crowd.position;if(Math.hypot(x-cx,z-cz)<1.05)continue
    const u=(Math.atan2(x,z)/(Math.PI*2)+1)%1
    seats.push([x,COLOSSUS_FLOOR_Y,z,u,Math.floor((x+a)/6.2)+Math.floor((z+b)/4.6)*3,random(),1])
  }
  // Shuffled, so that drawing fewer on a lower tier thins the house evenly.
  for(let i=seats.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[seats[i],seats[j]]=[seats[j]!,seats[i]!]}
  const position=new Float32Array(seats.length*3),data=new Float32Array(seats.length*4)
  seats.forEach((s,i)=>{position.set(s.slice(0,3),i*3);data.set(s.slice(3),i*4)})
  return {count:seats.length,position,data}
}

export function createColossusCrowdUniforms(THREE:typeof T){
  return {
    uPhase:{value:0},uTime:{value:0},uLights:{value:.6},uWave:{value:0},uWaveAt:{value:0},uStunt:{value:0},uRipple:{value:0},uBounce:{value:0},uFlash:{value:0},uBright:{value:1},uPointScale:{value:600},
    uPrimary:{value:new THREE.Color()},uSecondary:{value:new THREE.Color()},uAccent:{value:new THREE.Color()},uHaze:{value:new THREE.Color()},
  }
}
export type ColossusCrowdUniforms=ReturnType<typeof createColossusCrowdUniforms>

/** Shared by bodies and phones so a light never leaves its owner's hand. */
const MOTION=`
uniform float uPhase,uTime,uLights,uWave,uWaveAt,uStunt,uRipple,uBounce,uFlash,uBright;
uniform vec3 uPrimary,uSecondary,uAccent,uHaze;
attribute vec3 aSeat;attribute vec4 aData;
float crowdWave(){float d=abs(fract(aData.x-uWaveAt+.5)-.5);float e=abs(fract(aData.x-uWaveAt)-.5);return uWave*(exp(-d*d*520.)+exp(-e*e*520.));}
float crowdRipple(){float r=fract(uPhase*.5)*34.;float d=length(aSeat.xz)-r;return uRipple*exp(-d*d*.55)*(1.-smoothstep(24.,34.,r));}
float crowdHop(){float beat=fract(uPhase+aData.z*.09);return abs(sin(3.14159*beat))*uBounce*(.55+.45*fract(aData.z*7.3))*(aData.w>.5?1.25:1.);}
vec3 crowdCard(){float k=mod(aData.y+floor(uPhase),3.);return k<.5?uPrimary:(k<1.5?uSecondary:uAccent*.7);}
float crowdFog(float depth){return 1.-exp(-depth*.0065);}
`

export function createColossusCrowd(THREE:typeof T,uniforms:ColossusCrowdUniforms,seats:ColossusSeats,dot:T.Texture){
  const quad=new THREE.PlaneGeometry(.32,.64)
  const bodies=new THREE.InstancedBufferGeometry()
  bodies.index=quad.index;bodies.setAttribute('position',quad.getAttribute('position'));bodies.setAttribute('uv',quad.getAttribute('uv'))
  const seatAttribute=new THREE.InstancedBufferAttribute(seats.position,3),dataAttribute=new THREE.InstancedBufferAttribute(seats.data,4)
  bodies.setAttribute('aSeat',seatAttribute);bodies.setAttribute('aData',dataAttribute);bodies.instanceCount=seats.count
  const bodyMaterial=new THREE.ShaderMaterial({uniforms:uniforms as unknown as Record<string,T.IUniform>,
    vertexShader:`${MOTION}
      varying vec2 vAt;varying vec3 vBase,vRim,vGlow;varying float vArms,vFog;
      void main(){
        float wave=crowdWave(),hop=crowdHop(),ripple=crowdRipple();
        vec3 centre=aSeat+vec3(0.,.25+hop*.14+wave*.17,0.);
        vec4 mv=viewMatrix*vec4(centre,1.);
        mv.z+=.14;mv.xy+=position.xy*vec2(.9+.25*fract(aData.z*13.),.86+.28*fract(aData.z*29.));
        gl_Position=projectionMatrix*mv;
        vAt=position.xy;
        float near=exp(-length(aSeat.xz)*.075);
        vec3 stage=mix(uPrimary,uSecondary,smoothstep(-6.,6.,aSeat.x));
        vBase=mix(vec3(.006,.008,.018),vec3(.026,.018,.03),fract(aData.z*5.7))+stage*near*.035;
        vRim=(stage*(.1+.55*near)+uAccent*.05)*uBright;
        vGlow=crowdCard()*uStunt*.66+uPrimary*ripple*1.7+mix(uAccent,uSecondary,.35)*wave*.55+uAccent*uFlash*(.08+.5*step(.55,fract(aData.z*3.1+floor(uPhase*4.)*.37)));
        vArms=clamp(wave*2.+hop*1.4+step(fract(aData.z*91.7),uLights),0.,1.);
        vFog=crowdFog(-mv.z);
      }`,
    fragmentShader:`uniform vec3 uHaze;varying vec2 vAt;varying vec3 vBase,vRim,vGlow;varying float vArms,vFog;
      float capsule(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
      void main(){
        float head=length(vAt-vec2(0.,.085))-.058;
        float torso=capsule(vAt,vec2(0.,-.04),vec2(0.,-.24),.092);
        float d=min(head,torso);
        float arm=min(capsule(vAt,vec2(-.08,-.04),vec2(-.125,.17),.028),capsule(vAt,vec2(.08,-.04),vec2(.1,.22),.028));
        d=min(d,mix(1.,arm,step(.35,vArms)));
        if(d>0.)discard;
        // Light from the stage catches the tops of heads and shoulders.
        float rim=(1.-smoothstep(0.,.03,-d))*smoothstep(-.12,.14,vAt.y);
        vec3 colour=vBase+vRim*rim+vGlow*(.35+.65*smoothstep(-.26,.14,vAt.y));
        gl_FragColor=vec4(mix(colour,uHaze,vFog),1.);
        #include <colorspace_fragment>
      }`})
  const people=new THREE.Mesh(bodies,bodyMaterial);people.name='colossus-crowd';people.frustumCulled=false

  const phones=new THREE.BufferGeometry()
  // Three needs a `position` attribute to size the draw; the seat is that position.
  phones.setAttribute('position',new THREE.BufferAttribute(seats.position,3))
  phones.setAttribute('aSeat',new THREE.BufferAttribute(seats.position,3));phones.setAttribute('aData',new THREE.BufferAttribute(seats.data,4))
  const phoneMaterial=new THREE.ShaderMaterial({uniforms:{...(uniforms as unknown as Record<string,T.IUniform>),uDot:{value:dot}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`${MOTION}
      uniform float uPointScale;varying vec3 vColour;varying float vFog;
      void main(){
        float holds=step(fract(aData.z*91.7),uLights),wave=crowdWave(),hop=crowdHop(),ripple=crowdRipple();
        float sway=sin(uTime*1.7+aData.x*38.+aData.z*2.)*.055;
        vec3 at=aSeat+vec3(sway,.5+hop*.14+wave*.2,sway*.4);
        vec4 mv=viewMatrix*vec4(at,1.);mv.z+=.16;gl_Position=projectionMatrix*mv;
        float twinkle=.7+.3*sin(uTime*(2.+fract(aData.z*17.)*3.)+aData.z*60.);
        vec3 white=mix(vec3(1.,.84,.62),vec3(.74,.86,1.),step(.62,fract(aData.z*3.7)));
        vec3 colour=mix(white,crowdCard(),clamp(uStunt*1.4,0.,1.))*twinkle*1.15;
        colour+=uPrimary*ripple*2.2+uAccent*wave*1.3+uAccent*uFlash*.9;
        vColour=colour*uBright*max(holds,max(min(1.,ripple),uFlash));
        float size=(.1+.05*fract(aData.z*11.))*(1.+.7*ripple+.5*uFlash)*uPointScale/max(.1,-mv.z);
        // Far lights keep a minimum size and dim instead, so the upper tier does not sparkle and alias.
        vColour*=min(1.,size/1.6);
        gl_PointSize=clamp(size,1.6,34.);
        if(max(vColour.r,max(vColour.g,vColour.b))<.01)gl_Position=vec4(2.,2.,2.,1.);
        vFog=crowdFog(-mv.z);
      }`,
    fragmentShader:`uniform sampler2D uDot;varying vec3 vColour;varying float vFog;
      void main(){vec2 p=gl_PointCoord-.5;float glow=texture2D(uDot,gl_PointCoord).a*.55+(1.-smoothstep(.1,.2,length(p)));
        gl_FragColor=vec4(vColour*glow*(1.-vFog*.7),1.);
        #include <colorspace_fragment>
      }`})
  const lights=new THREE.Points(phones,phoneMaterial);lights.name='colossus-phone-lights';lights.frustumCulled=false
  const viewport=new THREE.Vector4()
  lights.onBeforeRender=(renderer,_scene,camera)=>{renderer.getCurrentViewport(viewport);uniforms.uPointScale.value=viewport.w*camera.projectionMatrix.elements[5]!/2}

  return {
    people,lights,
    setShare(share:number){const n=Math.floor(seats.count*share);bodies.instanceCount=n;phones.setDrawRange(0,n)},
    estimateGpuBytes:()=>seats.position.byteLength*2+seats.data.byteLength*2,
    dispose(){quad.dispose();bodies.dispose();phones.dispose();bodyMaterial.dispose();phoneMaterial.dispose()},
  }
}
