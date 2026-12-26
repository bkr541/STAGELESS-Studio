/**
 * The colossal stadium around the hero: stands, roof, floodlight masts and beams, ribbon boards and end screens, the striped pitch, the
 * centre stage, confetti and the night above. All of it is built here; no downloaded models or textures.
 */
import type * as T from 'three'
import { COLOSSUS_AISLES, COLOSSUS_BEAMS_PER_TOWER, COLOSSUS_CONFETTI_SECONDS, COLOSSUS_FLOOR_Y, COLOSSUS_PITCH, COLOSSUS_ROOF, COLOSSUS_STAGE, COLOSSUS_TIERS, COLOSSUS_TOWERS, colossusBeamAim, colossusBowlPerimeter, colossusBowlPoint, colossusConfettiAlive, colossusWaveAngle, type ColossusPose } from './ColossusGeometry'
import { colossusCrowdSeats, createColossusCrowd, createColossusCrowdUniforms } from './ColossusCrowd'

export interface ColossusDrive {
  background:readonly number[]; structural:readonly number[]; primary:readonly number[]; secondary:readonly number[]; accent:readonly number[]
  intensity:number; spill:number; floodlights:number; boards:number; confetti:number; phase:number; time:number
  kick:number; bass:number; mid:number; high:number; downbeat:number; confettiAge:number; quality:string; pose:ColossusPose
}

const CONFETTI=5200,RING=384

const NOISE=`
float colHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float colNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(colHash(i),colHash(i+vec2(1,0)),f.x),mix(colHash(i+vec2(0,1)),colHash(i+vec2(1,1)),f.x),f.y);}
`
const VERTEX=`varying vec2 vUv;varying vec3 vWorld;varying float vDepth;
void main(){vUv=uv;vec4 local=vec4(position,1.);
#ifdef USE_INSTANCING
local=instanceMatrix*local;
#endif
vec4 world=modelMatrix*local;vWorld=world.xyz;vec4 mv=viewMatrix*world;vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`
const HEAD=`uniform vec3 uStructural,uPrimary,uSecondary,uAccent,uHaze;uniform float uTime,uPhase,uKick,uBass,uMid,uHigh,uFlash,uBoards,uBright,uWaveAt,uWave,uRipple,uStunt;
varying vec2 vUv;varying vec3 vWorld;varying float vDepth;${NOISE}`
const TAIL=`gl_FragColor=vec4(mix(colour,uHaze,1.-exp(-vDepth*.0065)),1.);
#include <colorspace_fragment>`

function softDot(THREE:typeof T):T.DataTexture{
  const size=64,data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot(x-31.5,y-31.5)/31.5,i=(y*size+x)*4
    data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.max(0,1-r)**2*255
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true
  return texture
}

export function createColossusStadium(THREE:typeof T,root:T.Object3D){
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),instanced=new Set<T.InstancedMesh>()
  const geo=<G extends T.BufferGeometry>(g:G)=>{geometries.add(g);return g}
  const mat=<M extends T.Material>(m:M)=>{materials.add(m);return m}
  const group=new THREE.Group();group.name='colossus-stadium';root.add(group)
  const dot=softDot(THREE)
  const crowdUniforms=createColossusCrowdUniforms(THREE)
  const uniforms={
    uStructural:{value:new THREE.Color()},uPrimary:crowdUniforms.uPrimary,uSecondary:crowdUniforms.uSecondary,uAccent:crowdUniforms.uAccent,uHaze:crowdUniforms.uHaze,
    uTime:crowdUniforms.uTime,uPhase:crowdUniforms.uPhase,uKick:{value:0},uBass:{value:0},uMid:{value:0},uHigh:{value:0},uFlash:crowdUniforms.uFlash,uBoards:{value:.6},uBright:crowdUniforms.uBright,
    uWaveAt:crowdUniforms.uWaveAt,uWave:crowdUniforms.uWave,uRipple:crowdUniforms.uRipple,uStunt:crowdUniforms.uStunt,
  }
  const surface=(body:string,extra:Partial<T.ShaderMaterialParameters>={})=>mat(new THREE.ShaderMaterial({uniforms:uniforms as unknown as Record<string,T.IUniform>,vertexShader:VERTEX,fragmentShader:`${HEAD}void main(){vec3 colour;${body}${TAIL}}`,side:THREE.DoubleSide,...extra}))
  const add=(geometry:T.BufferGeometry,material:T.Material,name:string)=>{const mesh=new THREE.Mesh(geometry,material);mesh.name=name;group.add(mesh);return mesh}

  /** A band following the bowl between two (offset, height) edges. u runs round the bowl, v from the first edge to the second. */
  const band=(edges:readonly (readonly [number,number,number,number])[])=>{
    const positions:number[]=[],uvs:number[]=[],index:number[]=[]
    for(const [fromOffset,fromHeight,toOffset,toHeight] of edges){
      const start=positions.length/3
      for(let i=0;i<=RING;i++){
        const u=i/RING,a=colossusBowlPoint(i===RING?0:u,fromOffset),b=colossusBowlPoint(i===RING?0:u,toOffset)
        positions.push(a.x,fromHeight,a.z,b.x,toHeight,b.z);uvs.push(u,0,u,1)
        if(i<RING){const k=start+i*2;index.push(k,k+1,k+2,k+1,k+3,k+2)}
      }
    }
    const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(index)
    return g
  }

  // Terraces: a tread and a riser for every row, with lit stair aisles.
  const treads:[number,number,number,number][]=[],risers:[number,number,number,number][]=[]
  for(const tier of COLOSSUS_TIERS)for(let row=0;row<tier.rows;row++){
    const offset=tier.offset+row*tier.depth,height=tier.height+row*tier.rise
    treads.push([offset,height,offset+tier.depth,height]);risers.push([offset,height-tier.rise,offset,height])
  }
  const [lower,upper]=COLOSSUS_TIERS as [typeof COLOSSUS_TIERS[number],typeof COLOSSUS_TIERS[number]]
  const lowerTop=lower.height+(lower.rows-1)*lower.rise,lowerBack=lower.offset+lower.rows*lower.depth
  const upperTop=upper.height+(upper.rows-1)*upper.rise,upperBack=upper.offset+upper.rows*upper.depth
  treads.push([lowerBack,lowerTop,upper.offset,lowerTop])
  const aisle=`float aisle=1.-smoothstep(.2,.3,abs(fract(vUv.x*${COLOSSUS_AISLES}.)-.5)*${(colossusBowlPerimeter(7)/COLOSSUS_AISLES).toFixed(3)});`
  add(band(treads),surface(`${aisle}
    float grain=.8+.4*colNoise(vWorld.xz*7.);
    colour=uStructural*.06*grain+uPrimary*exp(-length(vWorld.xz)*.09)*.05;
    colour+=uStructural*aisle*.14;
    colour+=vec3(1.,.72,.4)*aisle*step(.82,fract(vUv.y*1.))*.5;
    colour+=uAccent*uFlash*.05;`),'colossus-terraces')
  add(band(risers),surface(`${aisle}
    colour=uStructural*.028+uStructural*aisle*.06;
    colour+=vec3(1.,.72,.4)*aisle*smoothstep(.75,.9,vUv.y)*.7*uBright;`),'colossus-risers')

  // Ribbon boards: on the pitch wall and across the middle of the bowl.
  const ribbon=(flow:string)=>`
    float along=vUv.x*${colossusBowlPerimeter(6).toFixed(2)};
    float run=along${flow}uTime*2.2+uPhase*.9;
    float chevron=step(.5,fract((run+abs(vUv.y-.5)*1.3)*.55));
    float block=step(.62,colHash(vec2(floor(along*.22-uPhase),3.)));
    vec3 led=mix(uPrimary,uSecondary,step(.5,fract(run*.045)));
    float pixel=smoothstep(.08,.25,fract(vUv.y*9.))*smoothstep(.08,.25,fract(along*9.));
    float lit=(.18+.82*chevron+block*.5)*(.55+.9*uKick+.5*uBass);
    float wave=exp(-pow((abs(fract(vUv.x-uWaveAt+.5)-.5))*22.,2.))*uWave;
    colour=(led*lit+uAccent*(wave+uFlash*.8))*pixel*uBoards*uBright*1.35+uStructural*.015;`
  add(band([[lower.offset,COLOSSUS_FLOOR_Y,lower.offset,lower.height-.04]]),surface(ribbon('-')),'colossus-pitch-boards')
  add(band([[upper.offset,upper.height-.72,upper.offset,upper.height-.06]]),surface(ribbon('+')),'colossus-ribbon-board')
  // Lit hospitality boxes under the upper tier.
  add(band([[upper.offset+.02,lowerTop,upper.offset+.02,upper.height-.72]]),surface(`
    float along=vUv.x*${colossusBowlPerimeter(7.8).toFixed(2)};
    float window=step(.08,fract(along*.8))*step(.12,vUv.y)*step(vUv.y,.86);
    float room=colHash(vec2(floor(along*.8),1.));
    float person=step(.55,colNoise(vec2(along*6.,floor(along*.8))))*step(vUv.y,.35+.25*colNoise(vec2(along*3.,2.)));
    colour=uStructural*.04+mix(vec3(1.,.66,.36),uPrimary,step(.8,room))*window*(.1+.3*room)*(1.-.75*person);`),'colossus-boxes')

  // The roof: a dark ribbed canopy around the open sky, edged with a continuous light rail.
  const {inner,outer,height:roofHeight}=COLOSSUS_ROOF
  add(band([[inner,roofHeight,outer,roofHeight+1.5]]),surface(`
    float along=vUv.x*${colossusBowlPerimeter(14).toFixed(2)};
    float rib=1.-smoothstep(.03,.09,abs(fract(along*.34)-.5));
    float purlin=1.-smoothstep(.04,.1,abs(fract(vUv.y*5.)-.5));
    float diagonal=1.-smoothstep(.03,.08,abs(fract(along*.34+vUv.y*1.7)-.5));
    colour=uStructural*(.022+.09*max(rib,purlin*.7)+.04*diagonal)+mix(uPrimary,uSecondary,.5+.5*sin(vUv.x*6.2832))*.012*(1.-vUv.y);`),'colossus-roof')
  add(band([[inner,roofHeight-.34,inner,roofHeight+.02]]),surface(`
    float along=vUv.x*${colossusBowlPerimeter(inner).toFixed(2)};
    float lamp=smoothstep(.16,.3,fract(along*1.6))*smoothstep(.16,.3,1.-fract(along*1.6))*step(.2,vUv.y)*step(vUv.y,.8);
    float chase=exp(-pow(abs(fract(vUv.x*4.-uPhase*.25)-.5)*7.,2.));
    colour=uStructural*.05+mix(uAccent,uPrimary,chase)*lamp*(.7+1.1*chase+2.6*uFlash+.6*uKick)*uBright;`),'colossus-roof-lights')
  add(band([[upperBack,upperTop,upperBack+.1,upperTop+1.5],[outer,roofHeight+1.5,outer+.1,COLOSSUS_FLOOR_Y]]),surface(`
    colour=uStructural*.03*(.7+.6*colNoise(vec2(vUv.x*300.,vWorld.y*2.)));`),'colossus-outer-wall')

  const box=geo(new THREE.BoxGeometry(1,1,1))
  const steel=surface(`colour=uStructural*.11+uAccent*uFlash*.06;`)
  const dummy=new THREE.Object3D(),from=new THREE.Vector3(),to=new THREE.Vector3(),up=new THREE.Vector3(0,1,0)
  const struts:T.Matrix4[]=[]
  const strut=(a:readonly [number,number,number],b:readonly [number,number,number],width:number)=>{
    from.set(...a);to.set(...b).sub(from);const length=to.length()
    dummy.position.copy(from).addScaledVector(to,.5);dummy.quaternion.setFromUnitVectors(up,to.normalize());dummy.scale.set(width,length,width);dummy.updateMatrix();struts.push(dummy.matrix.clone())
  }
  // Roof cantilevers, one per aisle.
  for(let i=0;i<COLOSSUS_AISLES;i++){
    const u=(i+.5)/COLOSSUS_AISLES,a=colossusBowlPoint(u,outer),b=colossusBowlPoint(u,inner),c=colossusBowlPoint(u,outer+.6)
    strut([c.x,COLOSSUS_FLOOR_Y,c.z],[a.x,roofHeight+3.6,a.z],.34)
    strut([a.x,roofHeight+3.6,a.z],[b.x,roofHeight+.1,b.z],.09)
    strut([a.x,roofHeight+1.5,a.z],[b.x,roofHeight,b.z],.16)
  }

  // Floodlight masts with their lamp banks and beams.
  const lampGeometry=geo(new THREE.CircleGeometry(.24,16))
  const lampMaterial=mat(new THREE.MeshBasicMaterial({toneMapped:false}))
  const lamps=new THREE.InstancedMesh(lampGeometry,lampMaterial,COLOSSUS_TOWERS.length*32);lamps.name='colossus-lamps';group.add(lamps);instanced.add(lamps)
  const haloGeometry=geo(new THREE.BufferGeometry())
  haloGeometry.setAttribute('position',new THREE.Float32BufferAttribute(COLOSSUS_TOWERS.flat(),3))
  const haloMaterial=mat(new THREE.PointsMaterial({map:dot,size:11,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}))
  const halos=new THREE.Points(haloGeometry,haloMaterial);halos.name='colossus-lamp-glow';group.add(halos)
  const beamGeometry=geo(new THREE.CylinderGeometry(.3,2.7,1,32,1,true));beamGeometry.translate(0,-.5,0)
  const beams:{mesh:T.Mesh;material:T.ShaderMaterial;tower:number;beam:number}[]=[]
  let lampIndex=0
  COLOSSUS_TOWERS.forEach(([x,y,z],tower)=>{
    const corners=[[-.55,-.55],[.55,-.55],[.55,.55],[-.55,.55]] as const
    for(const [cx,cz] of corners)strut([x+cx,COLOSSUS_FLOOR_Y,z+cz],[x+cx*.6,y-1.4,z+cz*.6],.13)
    for(let level=0;level<9;level++){
      const y0=COLOSSUS_FLOOR_Y+level*2.55,y1=y0+2.55
      for(let k=0;k<4;k++){const a=corners[k]!,b=corners[(k+1)%4]!;strut([x+a[0]*.9,y0,z+a[1]*.9],[x+b[0]*.8,y1,z+b[1]*.8],.05);strut([x+a[0]*.9,y0,z+a[1]*.9],[x+b[0]*.9,y0,z+b[1]*.9],.05)}
    }
    // The bank faces the centre of the pitch.
    const bank=new THREE.Object3D();bank.position.set(x,y,z);bank.lookAt(0,-2,0);bank.updateMatrix()
    dummy.position.copy(bank.position);dummy.quaternion.copy(bank.quaternion);dummy.scale.set(5.4,2.9,.28);dummy.position.addScaledVector(to.set(0,0,1).applyQuaternion(bank.quaternion),-.2);dummy.updateMatrix();struts.push(dummy.matrix.clone())
    for(let ix=0;ix<8;ix++)for(let iy=0;iy<4;iy++){
      dummy.position.set((ix-3.5)*.62,(iy-1.5)*.62,0).applyMatrix4(bank.matrix);dummy.quaternion.copy(bank.quaternion);dummy.scale.setScalar(1);dummy.updateMatrix();lamps.setMatrixAt(lampIndex++,dummy.matrix)
    }
    for(let beam=0;beam<COLOSSUS_BEAMS_PER_TOWER;beam++){
      const material=mat(new THREE.ShaderMaterial({uniforms:{uColour:{value:new THREE.Color()},uGain:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        vertexShader:`varying vec3 vNormal2,vView;varying float vAlong;void main(){vAlong=-position.y;vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;vNormal2=normalMatrix*vec3(normal.x,0.,normal.z);gl_Position=projectionMatrix*mv;}`,
        fragmentShader:`uniform vec3 uColour;uniform float uGain;varying vec3 vNormal2,vView;varying float vAlong;
          void main(){float facing=pow(abs(dot(normalize(vNormal2),normalize(vView))),2.4);float fade=pow(1.-vAlong,1.5)*smoothstep(0.,.03,vAlong);
            // Fades out close to the eye so a beam never floods the whole view.
            float near=smoothstep(1.,9.,length(vView))*(1.-.72*smoothstep(16.,38.,cameraPosition.y));
            gl_FragColor=vec4(uColour*facing*fade*near*uGain,1.);
            #include <colorspace_fragment>
          }`}))
      const mesh=add(beamGeometry,material,'colossus-beam');mesh.position.set(x,y,z);mesh.frustumCulled=false
      beams.push({mesh,material,tower,beam})
    }
  })
  const steelwork=new THREE.InstancedMesh(box,steel,struts.length);steelwork.name='colossus-steelwork'
  struts.forEach((m,i)=>steelwork.setMatrixAt(i,m));steelwork.computeBoundingSphere();group.add(steelwork);instanced.add(steelwork)

  // Big screens above each end.
  const screenShape=geo(new THREE.PlaneGeometry(11,4.6))
  const screen=surface(`
    vec2 p=(vUv-.5)*vec2(11.,4.6);
    float column=floor(vUv.x*28.),level=(column<9.?uBass:(column<19.?uMid:uHigh));
    float bar=step(abs(p.y),(.25+1.7*level)*(.35+.65*colHash(vec2(column,floor(uPhase*4.))))+.12)*step(.18,fract(vUv.x*28.));
    float ring=exp(-pow((length(p)-fract(uPhase*.5)*7.)*2.4,2.));
    vec3 led=mix(uPrimary,uSecondary,vUv.x);
    float pixel=smoothstep(.06,.2,fract(vUv.x*130.))*smoothstep(.06,.2,fract(vUv.y*54.));
    colour=(led*(bar*.85+ring*.6+.05)+uAccent*uFlash)*pixel*uBright*uBoards*1.5;
    float frame=step(.488,abs(vUv.x-.5))+step(.47,abs(vUv.y-.5));
    colour=mix(colour,uStructural*.12,min(1.,frame));`)
  for(const side of [-1,1]){
    const panel=add(screenShape,screen,'colossus-screen');panel.position.set(side*(COLOSSUS_PITCH.halfWidth+12.4),10.2,0);panel.rotation.y=-side*Math.PI/2
  }

  // The pitch: mown stripes and painted lines.
  const turf=geo(new THREE.PlaneGeometry(2*(COLOSSUS_PITCH.halfWidth+2),2*(COLOSSUS_PITCH.halfDepth+2)));turf.rotateX(-Math.PI/2);turf.translate(0,COLOSSUS_FLOOR_Y-.005,0)
  add(turf,surface(`
    vec2 p=vWorld.xz;float r=length(p);
    float stripe=step(.5,fract(p.x/3.2));
    float blade=colNoise(p*19.)*.6+colNoise(p*57.)*.4;
    vec3 grass=mix(vec3(.012,.07,.028),vec3(.024,.12,.042),stripe)*(.55+.9*blade)*(.8+.4*colNoise(p*.7));
    float line=1.-smoothstep(.04,.07,abs(abs(p.x)-13.6));line=max(line,(1.-smoothstep(.04,.07,abs(abs(p.y)-9.6)))*step(abs(p.x),13.6));
    line*=step(abs(p.y),9.63);
    line=max(line,(1.-smoothstep(.04,.07,abs(p.x)))*step(abs(p.y),9.6));
    line=max(line,1.-smoothstep(.04,.07,abs(r-4.6)));
    float boxX=1.-smoothstep(.04,.07,abs(abs(p.x)-9.4));line=max(line,boxX*step(abs(p.y),5.));
    line=max(line,(1.-smoothstep(.04,.07,abs(abs(p.y)-5.)))*step(9.4,abs(p.x))*step(abs(p.x),13.6));
    vec3 stage=mix(uPrimary,uSecondary,smoothstep(-5.,5.,p.x));
    float spill=exp(-max(0.,r-${COLOSSUS_STAGE.radius.toFixed(1)})*.42)*(.35+.6*uBass+.4*uKick);
    float ripple=uRipple*exp(-pow((r-fract(uPhase*.5)*34.)*1.5,2.))*(1.-smoothstep(24.,34.,fract(uPhase*.5)*34.));
    colour=(grass+vec3(.3,.34,.36)*line)*(.75+.5*uBright+uFlash*1.6)+stage*(spill*(.16+line*.3)+.012)+uPrimary*ripple*.35;`),'colossus-pitch')
  const apron=geo(new THREE.CircleGeometry(90,48));apron.rotateX(-Math.PI/2);apron.translate(0,COLOSSUS_FLOOR_Y-.06,0)
  add(apron,surface(`colour=uStructural*.014*(.7+.6*colNoise(vWorld.xz*2.));`),'colossus-ground')

  // Centre stage with concentric light rings.
  const stageSide=geo(new THREE.CylinderGeometry(COLOSSUS_STAGE.radius,COLOSSUS_STAGE.radius+.25,.6,96,1,true));stageSide.translate(0,COLOSSUS_STAGE.top-.3,0)
  add(stageSide,surface(`
    float seg=step(.14,fract(vUv.x*96.));float chase=exp(-pow(abs(fract(vUv.x*3.+uPhase*.5)-.5)*6.,2.));
    colour=uStructural*.04+mix(uPrimary,uSecondary,chase)*seg*step(.2,vUv.y)*step(vUv.y,.78)*(.55+1.2*chase+1.4*uKick)*uBright;`),'colossus-stage-side')
  const stageTop=geo(new THREE.CircleGeometry(COLOSSUS_STAGE.radius,96));stageTop.rotateX(-Math.PI/2);stageTop.translate(0,COLOSSUS_STAGE.top,0)
  add(stageTop,surface(`
    vec2 p=vWorld.xz;float r=length(p),a=atan(p.y,p.x);
    float rings=(1.-smoothstep(.025,.05,abs(r-3.05)))+(1.-smoothstep(.02,.045,abs(r-2.2)))*step(.18,fract(a*7.6394+uPhase*.25))+(1.-smoothstep(.018,.04,abs(r-1.2)));
    float pulse=exp(-pow((r-fract(uPhase)*3.3)*4.,2.));
    float panel=smoothstep(.02,.05,abs(fract(a*1.9099)-.5));
    colour=uStructural*.05*panel*(.8+.4*colNoise(p*9.))+mix(uPrimary,uSecondary,smoothstep(1.,3.,r))*(rings*(.8+1.4*uKick)+pulse*(.25+.9*uBass))*uBright+uAccent*uFlash*.15;`),'colossus-stage-top')

  // The crowd.
  const crowd=createColossusCrowd(THREE,crowdUniforms,colossusCrowdSeats(),dot)
  group.add(crowd.people,crowd.lights)

  // Confetti: cannons round the stage, and more dropped from the roof.
  const paper=geo(new THREE.PlaneGeometry(.11,.19))
  const confettiGeometry=geo(new THREE.InstancedBufferGeometry())
  confettiGeometry.index=paper.index;confettiGeometry.setAttribute('position',paper.getAttribute('position'));confettiGeometry.instanceCount=CONFETTI
  const start=new Float32Array(CONFETTI*3),velocity=new Float32Array(CONFETTI*3),spin=new Float32Array(CONFETTI*4)
  let seed=4211
  const random=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  for(let i=0;i<CONFETTI;i++){
    if(i%2){
      const angle=Math.floor(random()*10)/10*Math.PI*2,speed=2+random()*6
      start.set([Math.cos(angle)*3.6,COLOSSUS_STAGE.top,Math.sin(angle)*3.6],i*3)
      velocity.set([Math.cos(angle)*speed+(random()-.5)*5,13+random()*17,Math.sin(angle)*speed+(random()-.5)*5],i*3)
    }else{
      const p=colossusBowlPoint(random(),inner-.5-random()*7)
      start.set([p.x,roofHeight-random()*.5,p.z],i*3)
      velocity.set([-p.nx*(1+random()*5),random()*2,-p.nz*(1+random()*5)],i*3)
    }
    spin.set([random()*6.28,2+random()*7,.5+random()*.8,Math.floor(random()*4)],i*4)
  }
  confettiGeometry.setAttribute('aStart',new THREE.InstancedBufferAttribute(start,3));confettiGeometry.setAttribute('aVelocity',new THREE.InstancedBufferAttribute(velocity,3));confettiGeometry.setAttribute('aSpin',new THREE.InstancedBufferAttribute(spin,4))
  const confettiUniforms={uAge:{value:0},uPrimary:uniforms.uPrimary,uSecondary:uniforms.uSecondary,uAccent:uniforms.uAccent}
  const confettiMaterial=mat(new THREE.ShaderMaterial({uniforms:confettiUniforms as unknown as Record<string,T.IUniform>,side:THREE.DoubleSide,
    vertexShader:`uniform float uAge;uniform vec3 uPrimary,uSecondary,uAccent;attribute vec3 aStart,aVelocity;attribute vec4 aSpin;varying vec3 vColour;
      void main(){
        float travel=(1.-exp(-1.5*uAge))/1.5;
        vec3 at=aStart+aVelocity*travel;
        at.y-=aSpin.z*1.25*max(0.,uAge-.5);
        at.x+=sin(uAge*aSpin.y*.5+aSpin.x)*.5*min(1.,uAge*.4);at.z+=cos(uAge*aSpin.y*.4+aSpin.x*1.7)*.5*min(1.,uAge*.4);
        at.y=max(at.y,${(COLOSSUS_FLOOR_Y+.04).toFixed(3)});
        float turn=aSpin.x+uAge*aSpin.y,c=cos(turn),s=sin(turn);
        vec3 p=position;p=vec3(p.x*c-p.y*s,(p.x*s+p.y*c)*cos(turn*1.3),(p.x*s+p.y*c)*sin(turn*1.3));
        p*=1.-smoothstep(${(COLOSSUS_CONFETTI_SECONDS-2).toFixed(1)},${COLOSSUS_CONFETTI_SECONDS.toFixed(1)},uAge);
        vec3 base=aSpin.w<.5?uPrimary:(aSpin.w<1.5?uSecondary:(aSpin.w<2.5?uAccent:vec3(1.,.62,.1)));
        vColour=base*(.5+1.1*abs(sin(turn*1.3)));
        gl_Position=projectionMatrix*viewMatrix*vec4(at+p,1.);
      }`,
    fragmentShader:`varying vec3 vColour;void main(){gl_FragColor=vec4(vColour,1.);
      #include <colorspace_fragment>
    }`}))
  const confetti=new THREE.Mesh(confettiGeometry,confettiMaterial);confetti.name='colossus-confetti';confetti.frustumCulled=false;confetti.visible=false;group.add(confetti)

  // The night over the open roof.
  const dome=geo(new THREE.SphereGeometry(180,40,20))
  const sky=add(dome,surface(`
    vec3 d=normalize(vWorld-cameraPosition);float high=clamp(d.y,0.,1.);
    colour=uHaze*.32+mix(uPrimary,uSecondary,.55)*exp(-high*3.4)*.07;
    colour=mix(colour,uHaze*.14,smoothstep(.1,.75,high));
    vec3 cell=floor(d*210.);float pick=colHash(cell.xy+cell.z*17.);
    colour+=vec3(.6,.7,1.)*step(.996,pick)*(1.-smoothstep(.1,.45,length(fract(d*210.)-.5)))*smoothstep(.25,.6,high)*.8;
    gl_FragColor=vec4(colour,1.);
    #include <colorspace_fragment>
    return;`,{side:THREE.BackSide,depthWrite:false}),'colossus-sky')
  sky.frustumCulled=false;sky.renderOrder=-10

  // The stage lights the hero from below, one side in each energy colour.
  const stageLights=([-1,1] as const).map(side=>{const light=new THREE.PointLight(0xffffff,0,15,1.6);light.position.set(side*2.6,COLOSSUS_STAGE.top+.7,1.6);group.add(light);return light})

  const colour=new THREE.Color(),srgb=(c:T.Color,v:readonly number[])=>c.setRGB(v[0]!,v[1]!,v[2]!,THREE.SRGBColorSpace)

  return {
    group,
    apply(d:ColossusDrive){
      const {pose}=d
      srgb(uniforms.uStructural.value,d.structural);srgb(uniforms.uPrimary.value,d.primary);srgb(uniforms.uSecondary.value,d.secondary);srgb(uniforms.uAccent.value,d.accent)
      srgb(uniforms.uHaze.value,d.background)
      uniforms.uTime.value=d.time;uniforms.uPhase.value=d.phase;uniforms.uKick.value=d.kick;uniforms.uBass.value=d.bass;uniforms.uMid.value=d.mid;uniforms.uHigh.value=d.high
      uniforms.uBoards.value=d.boards*(.4+d.intensity);uniforms.uBright.value=.45+.75*d.intensity
      uniforms.uFlash.value=pose.flash*d.intensity*.8
      crowdUniforms.uLights.value=pose.lights;crowdUniforms.uWave.value=pose.wave;crowdUniforms.uWaveAt.value=colossusWaveAngle(d.phase);crowdUniforms.uStunt.value=pose.stunt;crowdUniforms.uRipple.value=pose.ripple;crowdUniforms.uBounce.value=pose.bounce

      const flood=d.floodlights*d.intensity
      lampMaterial.color.copy(uniforms.uAccent.value).multiplyScalar(.35+2.4*flood+1.5*pose.flash)
      haloMaterial.color.copy(uniforms.uAccent.value).lerp(uniforms.uPrimary.value,.45).multiplyScalar(.12+.45*flood+.5*pose.flash)
      for(const {mesh,material,tower,beam} of beams){
        const aim=colossusBeamAim(tower,beam,pose,d.phase)
        from.copy(mesh.position);to.set(...aim).sub(from)
        const length=to.length()*1.25
        mesh.quaternion.setFromUnitVectors(up,to.normalize().negate());mesh.scale.set(1,length,1)
        colour.copy(beam===1?uniforms.uAccent.value:(tower+beam)%2?uniforms.uSecondary.value:uniforms.uPrimary.value)
        ;(material.uniforms.uColour!.value as T.Color).copy(colour)
        material.uniforms.uGain!.value=pose.beamGain*flood*.55
        mesh.visible=d.quality!=='low'||beam===0
      }
      stageLights.forEach((light,i)=>{light.color.copy(i?uniforms.uSecondary.value:uniforms.uPrimary.value);light.intensity=(8+22*d.bass+18*d.kick)*(.4+2*d.spill)*d.intensity})

      crowd.setShare(d.quality==='low'?.45:d.quality==='medium'?.72:1)
      confetti.visible=d.confetti>0&&colossusConfettiAlive(d.confettiAge)
      confettiUniforms.uAge.value=Math.max(0,d.confettiAge)
      confettiGeometry.instanceCount=Math.floor(CONFETTI*Math.min(1,d.confetti*1.4)*(d.quality==='low'?.35:1))
    },
    estimateGpuBytes(){
      let bytes=64*64*4+crowd.estimateGpuBytes()
      for(const g of geometries){for(const a of Object.values(g.attributes))bytes+=(a as T.BufferAttribute).array.byteLength;bytes+=g.index?.array.byteLength??0}
      for(const mesh of instanced)bytes+=mesh.instanceMatrix.array.byteLength
      return bytes
    },
    dispose(){
      crowd.dispose()
      for(const mesh of instanced)mesh.dispose()
      for(const g of geometries)g.dispose()
      for(const m of materials)m.dispose()
      dot.dispose();group.removeFromParent()
    },
  }
}
