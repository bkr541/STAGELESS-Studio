import { ShaderCompiler } from '../../../react/shaders/runtime/ShaderCompiler'
import { ShaderProgram } from '../../../react/shaders/runtime/ShaderProgram'
import { assertCinema2NoGlErrors } from '../../runtime/Cinema2GpuValidation'
import { buildRelayGeometry, RELAY_VERTEX_FLOATS, type RelayQuality } from './Cinema2ConstellationRelayGeometry'

export const CINEMA2_CONSTELLATION_QUALITY_COUNTS=Object.freeze({nodes:[7,7,7] as const,stars:[90,180,260] as const})
// The persistent legacy enum values map to these 12 actual relay programs.
// One unit of route distance equals one junction-to-junction handoff.
const VERT=`#version 300 es
precision highp float;
layout(location=0) in vec3 a_position;
layout(location=1) in vec3 a_normal;
layout(location=2) in vec3 a_anchor;
layout(location=3) in vec4 a_meta;
uniform mat4 u_viewProjection;
uniform float u_time,u_beat,u_dropAge,u_playing,u_spread,u_depthSpread,u_nodeScale,u_scaleVariation,u_spin,u_drift,u_collapse,u_burst,u_bass,u_build;
out vec3 v_normal,v_world,v_surface;
out vec4 v_meta;
void main(){
  float kind=a_meta.y;vec3 p=a_position;
  if(kind<2.5){
    float width=1.0-.3*u_collapse+.09*u_burst+.055*u_bass;
    vec3 delta=(p-a_anchor)*width;
    float twist=sin(u_time*.24+a_meta.x*1.2)*u_spin*.12;
    delta.xy=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*delta.xy;
    p=a_anchor+delta;
    p.y+=sin(a_meta.w*3.14159265)*sin(u_time*.55+a_meta.x)*u_drift*.17;
  }else if(kind<4.5){
    p=a_anchor+(p-a_anchor)*(u_nodeScale/.18)*(1.+(u_scaleVariation-.56)*.25*sin(a_meta.x*2.4));
  }
  v_surface=normalize(a_normal);v_normal=normalize(a_normal);
  if(kind<4.5){p.x*=.8+.2*u_spread/1.58;p.z=-5.+(p.z+5.)*(.8+.2*u_depthSpread/1.42);}
  v_world=p;v_meta=a_meta;gl_Position=u_viewProjection*vec4(p,1.);
}`
const FRAG=`#version 300 es
precision highp float;
in vec3 v_normal,v_world,v_surface;in vec4 v_meta;
uniform vec3 u_primary,u_secondary,u_accent,u_highlight,u_cameraPosition;
uniform int u_look;
uniform float u_time,u_beat,u_dropAge,u_playing,u_intensity,u_nodeDensity,u_starDensity,u_internalGlow,u_edgeGlow,u_energy,u_bass,u_kick,u_snare,u_highs,u_downbeat,u_phrase,u_drop,u_build,u_burst;
out vec4 outColor;
float bell(float x,float w){float y=x/w;return exp(-y*y);}
float train(float x,float front,float period,float width){return bell(mod(x-front+period*.5,period)-period*.5,width);}
float program(float x,float branch){
  float b=u_beat;float p=0.;
  if(u_look==0) p=train(x,b*.75+3.,6.8,.68); // chain reaction
  else if(u_look==1) p=train(x,b*.40,8.,.29); // single transmission
  else if(u_look==2) p=train(x,b*.75,2.5,.26); // pulse train
  else if(u_look==3) p=train(x,-b*.65+6.,7.,.48); // reverse relay
  else if(u_look==4) p=max(train(x,b*.58,7.,.36),train(x,-b*.58+6.,7.,.36)); // opposing fronts
  else if(u_look==5) p=branch*train(x,b*.9,3.,.46)+.12*(1.-branch); // bypass
  else if(u_look==6) p=train(x,b*.38,8.,.75)*(.22+.78*u_build); // accumulation
  else if(u_look==7) p=.22*train(x,b*.22,8.,.48); // dormant
  else if(u_look==8) p=train(x,b*.78,4.,.36)*(1.-branch*.8); // backbone
  else if(u_look==9) p=train(x,b*.78+branch*1.5,3.6,.31)*(.45+.55*step(.5,fract(b*.25+branch*.5))); // alternating
  else if(u_look==10) p=max(train(x,b*1.05,4.,.58),.75*train(x,-b*.9,5.,.38)); // crossfire
  else p=train(x,b*.45,6.8,1.2)*(.65+.35*cos(x*3.14159)); // broad resonant wave
  // The drop front is anchored once to a canonical drop identity, not a detector.
  float release=bell(x-u_dropAge*.94,.67)*step(0.,u_dropAge)*step(u_dropAge,7.6);
  return clamp(max(p,release*(.8+.2*u_drop))+u_downbeat*.09+u_phrase*.07,0.,1.);
}
void main(){
  float x=v_meta.x,kind=v_meta.y,k=v_meta.z;
  if(kind<2.5&&k>u_nodeDensity)discard;
  if(kind>4.5&&k>u_starDensity)discard;
  vec3 cold=u_primary,hot=mix(u_accent,u_highlight,.35),c;
  float branch=step(.5,kind)*step(kind,1.5),p=program(x,branch);
  float idle=bell(x-2.88,.25)+bell(x-3.42,.30)+.35*bell(x-1.8,.3);
  p=mix(u_look==0?clamp(idle,0.,1.):p,p,u_playing);
  p*=mix(1.,.48+.52*clamp(u_energy+u_build,0.,1.),u_playing);
  if(kind<2.5){
    vec3 base=mix(cold,u_secondary,branch);float shade=.26+.22*fract(k*41.7)+.17*u_energy;
    float warm=clamp(p*(1.-branch*.64)*(1.05+.2*u_burst),0.,1.);
    warm*=.7+.3*fract(k*31.7);
    c=mix(base*shade,mix(hot,u_highlight,step(.73,fract(k*13.1))*.48),warm);
    c*=.68+.32*abs(dot(normalize(v_normal),normalize(u_cameraPosition-v_world)));
    c*=.85+u_internalGlow*.22+u_kick*.20+u_snare*.13*branch+u_highs*.10;
    c+=mix(hot,u_highlight,.6)*pow(warm,4.)*1.45*u_edgeGlow;
    if(kind>1.5)c=base*.17;
  }else if(kind<4.5){
    float arrival=clamp(p+.15*u_bass+.25*u_build+.2*u_drop,0.,1.);
    float hub=bell(x-3.,.28);arrival=max(arrival,.22+hub*.42);
    if(u_playing<.5)arrival=max(arrival,.96*hub);
    vec3 n=normalize(v_surface);float facing=max(0.,dot(n,normalize(u_cameraPosition-v_world)));
    float rim=pow(1.-facing,2.5);
    float texture=sin(n.x*43.+sin(n.z*29.)*2.)*sin(n.y*37.+cos(n.x*19.)*3.);
    float cells=smoothstep(.15,.83,texture);
    vec3 cyan=mix(cold,vec3(.25,.85,1.),.46);
    c=cyan*(.15+arrival*.57+cells*.19)+cyan*rim*(.28+u_edgeGlow*.19);
    c+=hot*cells*arrival*.42;
    if(kind>3.5)c=mix(cyan,hot,step(.72,fract(k*17.))*arrival)*(.4+arrival*.75+u_internalGlow*.28);
    c+=mix(cyan,u_highlight,.3)*pow(arrival,3.)*(.65+hub*.6);
  }else{c=mix(cold,u_accent,step(.84,fract(k*31.4)))*(.30+.75*fract(k*57.1));}
  // Cinema's finish pass expects display-encoded HDR scene values.
  outColor=vec4(max(c*u_intensity,vec3(0.)),1.);
}`
export interface Cinema2ConstellationDrawState{viewProjection:readonly number[];cameraPosition:readonly[number,number,number];timeSeconds:number;look:number;primary:readonly[number,number,number];secondary:readonly[number,number,number];accent:readonly[number,number,number];highlight:readonly[number,number,number];intensity:number;nodeDensity:number;spread:number;depthSpread:number;nodeScale:number;scaleVariation:number;spin:number;drift:number;collapse:number;burst:number;internalGlow:number;edgeGlow:number;starDensity:number;energy:number;bass:number;kick:number;snare:number;highs:number;downbeat:number;phrase:number;drop:number;quality:'low'|'medium'|'high';beatPosition?:number;dropAgeBeats?:number;performing?:boolean;build?:number}
interface RelayMesh {vao:WebGLVertexArrayObject;vertex:WebGLBuffer;index:WebGLBuffer;count:number;bytes:number}
export class Cinema2ConstellationRenderer {
  private readonly program:ShaderProgram
  private readonly meshes=new Map<RelayQuality,RelayMesh>()
  private disposed=false
  constructor(private readonly gl:WebGL2RenderingContext){
    const result=ShaderProgram.create(gl,new ShaderCompiler(gl),{label:'Constellation RELAY',vertSrc:VERT,fragSrc:FRAG})
    if(!result.program)throw new Error(`RELAY shader ${result.error.stage}: ${result.error.log}`)
    this.program=result.program
  }
  estimateGpuBytes(){return [...this.meshes.values()].reduce((sum,m)=>sum+m.bytes,0)}
  inspect(){return {relayReady:!this.disposed,relayJunctions:7,relayTrunkEdges:6,relayBypassEdges:5,relayTriangles:[...this.meshes.values()].reduce((sum,m)=>sum+m.count/3,0)}}
  draw(s:Readonly<Cinema2ConstellationDrawState>){
    if(this.disposed)return
    const gl=this.gl,p=this.program,mesh=this.mesh(s.quality)
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND)
    p.activate();p.setMat4('u_viewProjection',new Float32Array(s.viewProjection));p.setInt('u_look',s.look)
    p.setVec3('u_cameraPosition',...s.cameraPosition);p.setVec3('u_primary',...s.primary);p.setVec3('u_secondary',...s.secondary);p.setVec3('u_accent',...s.accent);p.setVec3('u_highlight',...s.highlight)
    for(const [key,value] of Object.entries({time:s.timeSeconds,beat:s.beatPosition??0,dropAge:s.dropAgeBeats??-1,playing:s.performing?1:0,spread:s.spread,depthSpread:s.depthSpread,nodeScale:s.nodeScale,scaleVariation:s.scaleVariation,spin:s.spin,drift:s.drift,collapse:s.collapse,burst:s.burst,bass:s.bass,build:s.build??0,intensity:s.intensity,nodeDensity:s.nodeDensity,starDensity:s.starDensity,internalGlow:s.internalGlow,edgeGlow:s.edgeGlow,energy:s.energy,kick:s.kick,snare:s.snare,highs:s.highs,downbeat:s.downbeat,phrase:s.phrase,drop:s.drop}))p.setFloat(`u_${key}`,value)
    gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);gl.bindVertexArray(null)
    assertCinema2NoGlErrors(gl,'Constellation RELAY world draw')
  }
  private mesh(quality:RelayQuality){
    const existing=this.meshes.get(quality);if(existing)return existing
    const gl=this.gl,geometry=buildRelayGeometry(quality),vao=gl.createVertexArray(),vertex=gl.createBuffer(),index=gl.createBuffer()
    if(!vao||!vertex||!index){if(vao)gl.deleteVertexArray(vao);if(vertex)gl.deleteBuffer(vertex);if(index)gl.deleteBuffer(index);throw new Error('RELAY mesh allocation failed')}
    try{
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vertex);gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW)
      for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?4:3,gl.FLOAT,false,RELAY_VERTEX_FLOATS*4,i*12)}
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW)
      gl.bindVertexArray(null);assertCinema2NoGlErrors(gl,'Constellation RELAY mesh upload')
      const mesh={vao,vertex,index,count:geometry.indices.length,bytes:geometry.vertices.byteLength+geometry.indices.byteLength}
      this.meshes.set(quality,mesh);return mesh
    }catch(error){gl.bindVertexArray(null);gl.deleteVertexArray(vao);gl.deleteBuffer(vertex);gl.deleteBuffer(index);throw error}
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.program.dispose();for(const m of this.meshes.values()){this.gl.deleteVertexArray(m.vao);this.gl.deleteBuffer(m.vertex);this.gl.deleteBuffer(m.index)}this.meshes.clear()}
}
