import { ShaderCompiler } from '../../../react/shaders/runtime/ShaderCompiler'
import { ShaderProgram } from '../../../react/shaders/runtime/ShaderProgram'
import type { Cinema2ModuleRenderExecutionContext } from '../Cinema2ModuleContracts'
import type { Cinema2ModuleParameterReadFacet } from '../Cinema2ModuleContracts'
import { IFRIT_COLORS, IFRIT_NUMBERS, IFRIT_ARCHITECTURE_NUMBERS } from './Cinema2IfritDomain'
import type { IfritVisualFrame } from './Cinema2IfritMotion'
import { IFRIT_PASSAGE_SPAN } from './Cinema2IfritMotion'
import { buildIfritArchitecture, IFRIT_VERTEX_FLOATS, IFRIT_WALL_BAYS } from './Cinema2IfritGeometry'
import { Cinema2IfritInstancedRenderer, type IfritInstancedDrawStats } from './Cinema2IfritInstancedRenderer'
import type { IfritComponentPose } from './Cinema2IfritMechanics'
import type { IfritShardPose } from './Cinema2IfritShatter'

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_position;
layout(location=1) in vec3 a_normal;
layout(location=2) in vec2 a_material;
layout(location=3) in vec2 a_identity;
layout(location=4) in vec3 a_spine;
layout(location=5) in vec3 a_fixture;
uniform mat4 u_viewProjection;
uniform vec4 u_pose[12];
uniform float u_count,u_aperture,u_thickness,u_spacing,u_wallDensity,u_wallTravel,u_wallRoll,u_span;
uniform float u_survive[72];
uniform vec4 u_gesture[6]; // one deterministic blend of the six authored patterns
uniform vec4 u_music; // bass, drop opening, build pressure, recovery
uniform float u_score,u_armor,u_density,u_internal,u_environment,u_chase,u_quality;
out vec3 v_normal;
out vec3 v_world;
out vec3 v_local;
flat out vec2 v_material;
flat out float v_visible;
flat out float v_signal;
flat out float v_bank;
mat2 rotate2(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  bool portal=a_identity.x>=0.0;
  int slot=gl_InstanceID;
  int sector=int(a_identity.y+.5);
  float part=a_fixture.x, fixture=a_fixture.y, bank=floor(a_fixture.z+.001), rank=fract(a_fixture.z);
  float angle=u_wallRoll, gain=a_material.y, distance=0.0;
  vec3 p=a_position, normal=a_normal;
  float phase=u_score*.65-float(slot)*.57;
  float sectorPhase=float(sector)*1.0472;
  float cellPhase=fixture*.58+part*.43;
  float wave=.5+.5*sin(phase-sectorPhase-cellPhase);
  float opposing=.5+.5*sin(phase+float(sector%2)*3.14159+part*.9);
  float relay=pow(.5+.5*sin(phase*1.3-sectorPhase-cellPhase),3.0);
  float motion=0.0, signal=.45;
  for(int i=0;i<6;i++){
    vec4 g=u_gesture[i];
    float m=0.0,l=0.0;
    if(i==0){m=.12*wave;l=.32+.55*wave;}
    else if(i==1){m=.42*wave;l=.18+.82*wave;}
    else if(i==2){m=.52*opposing;l=.15+.85*opposing;}
    else if(i==3){m=-.55*(.4+.6*wave);l=.45+.55*wave;}
    else if(i==4){m=.10*relay;l=.08+.92*relay;}
    else {m=.65*opposing;l=.22+.78*opposing;}
    motion+=m*g.x;signal+=l*g.x;
  }
  signal=clamp(signal-.35,0.0,1.2);
  if(portal){
    vec4 pose=u_pose[slot];distance=pose.x;angle=pose.y;
    bool moving=part>=0.0;
    v_visible=step(float(slot)+.5,u_count);
    if(moving)v_visible*=step(.5,u_survive[slot*6+sector]);
    // All surfaces of one armor section, including housings and emitters, share its pivot.
    if(moving){
      vec2 radial=normalize(vec2(cos(2.094395+sectorPhase),sin(2.094395+sectorPhase)));
      float stroke=clamp((motion+(u_music.x*.22+u_music.y*.65-u_music.z*.42)*(1.0-u_music.w*.7))*u_armor,-.65,.85);
      vec3 local=p-a_spine;
      // Thickness affects the cross section, not the length or identity of an edge.
      local.xy+=radial*dot(local.xy,radial)*(u_thickness-1.0);local.z*=u_thickness;
      float hinge=stroke*.20*(part-1.0);
      mat2 tilt=rotate2(hinge);
      vec2 rz=tilt*vec2(dot(local.xy,radial),local.z);
      local.xy+=radial*(rz.x-dot(local.xy,radial));local.z=rz.y;
      vec2 nz=tilt*vec2(dot(normal.xy,radial),normal.z);
      normal.xy+=radial*(nz.x-dot(normal.xy,radial));normal.z=nz.y;
      p=a_spine+local;p.xy+=radial*stroke*.44;p.z+=abs(stroke)*.15*(part-1.0);
    }
    p.xy*=pose.z;p.z-=distance;gain*=pose.w;
    if(bank==1.0)signal*=u_internal*(.55+.65*abs(motion)+u_music.y*.7);
    if(bank==3.0)signal*=.40+u_music.y*.85+u_music.x*.3;
  } else {
    distance=mod((float(slot)+.5)*u_span/${IFRIT_WALL_BAYS}.0+.8-u_wallTravel,u_span)-.8;
    p.z=p.z*u_spacing-distance;
    // Wall shell and primary cladding survive every quality and detail setting.
    v_visible=rank<=.001?1.0:step(rank,u_wallDensity*u_quality);
    signal*=u_environment*(bank==4.0?u_chase:1.0);
    angle=u_wallRoll;
  }
  float farEnd=u_span-.8;
  gain*=1.0-smoothstep(farEnd-1.8*u_spacing,farEnd,distance);
  p.xy=rotate2(angle)*p.xy*u_aperture;normal.xy=rotate2(angle)*normal.xy;
  v_normal=normal;v_world=p;v_local=a_position;v_material=vec2(a_material.x,gain);
  v_signal=signal*u_density;v_bank=bank;
  gl_Position=v_visible<.5?vec4(2.0,2.0,2.0,1.0):u_viewProjection*vec4(p,1.0);
}`
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 v_normal;
in vec3 v_world;
in vec3 v_local;
flat in vec2 v_material;
flat in float v_visible;
flat in float v_signal;
flat in float v_bank;
uniform vec3 u_portal,u_wall,u_corner;
uniform float u_intensity,u_wallActivity,u_leftAccent,u_rightAccent,u_wallShimmer;
out vec4 outColor;
void main(){
  if(v_visible<.5||u_intensity<=0.0)discard;
  float role=v_material.x,gain=v_material.y;
  vec3 n=normalize(v_normal), eye=normalize(-v_world);
  float light=.30+.70*max(dot(n,normalize(vec3(-.35,.55,.8))),0.0);
  float spec=pow(max(dot(n,normalize(eye+normalize(vec3(-.35,.55,.8)))),0.0),24.0);
  float grain=.92+.08*sin(v_local.x*127.0+sin(v_local.z*89.0))*sin(v_local.y*113.0);
  float bank=v_world.x<0.0?u_leftAccent:u_rightAccent;
  float activity=clamp(v_signal+.35*bank+.22*u_wallShimmer,0.0,1.5);
  bool emissive=role==1.0||role==2.0||role==3.0||role==7.0||role==8.0;
  vec3 color;
  if(emissive){
    vec3 tint=role==3.0?u_corner:(role==1.0?u_portal:mix(u_wall,u_portal,.38));
    if(role==7.0)tint=mix(u_wall,u_corner,.24);
    color=tint*(.045+activity*activity*(role==3.0?1.8:1.35));
  }else{
    // Linear-light graphite/charcoal values. No palette tint on the base materials.
    vec3 base=vec3(.036,.028,.031);
    if(role==4.0)base=vec3(.022,.021,.026);
    if(role==5.0)base=vec3(.046,.039,.042);
    if(role==6.0)base=vec3(.019,.015,.018);
    if(role==9.0)base=vec3(.014,.013,.016);
    if(role==10.0)base=vec3(.038,.034,.038);
    float occlusion=role==6.0||role==9.0?.57:1.0;
    color=base*light*grain*occlusion+vec3(.04)*spec;
    // Local material spill approximation: fixtures and housings share bank activity.
    color+=mix(u_wall,u_portal,.4)*activity*.065*u_wallActivity*light*occlusion;
  }
  float fade=mix(1.0,.54,smoothstep(4.0,24.0,-v_world.z));
  outColor=vec4(color*gain*fade*u_intensity,1.0);
}`

/** Fixed GPU geometry; resolved controls and shared musical channels supply all variation. */
export class Cinema2IfritRenderer {
  private readonly program: ShaderProgram
  private readonly buffer: WebGLBuffer
  private readonly vao: WebGLVertexArrayObject
  private readonly ringVertices: number
  private readonly wallVertices: number
  readonly gpuBytes: number
  private disposed = false
  private readonly instanced: Cinema2IfritInstancedRenderer
  private readonly ones = new Float32Array(72).fill(1)

  constructor(private readonly gl: WebGL2RenderingContext) {
    const result = ShaderProgram.create(gl, new ShaderCompiler(gl), {
      label: 'Cinema2/Ifrit/Tunnel', vertSrc: VERTEX, fragSrc: FRAGMENT, requiredUniforms: ['u_viewProjection'],
    })
    if (!result.program) throw new Error(`Ifrit shader failed: ${result.error.log}`)
    this.program = result.program
    try { this.instanced = new Cinema2IfritInstancedRenderer(gl) } catch (error) { this.program.dispose(); throw error }
    const buffer = gl.createBuffer(), vao = gl.createVertexArray()
    if (!buffer || !vao) {
      if (buffer) gl.deleteBuffer(buffer)
      if (vao) gl.deleteVertexArray(vao)
      this.instanced.dispose()
      this.program.dispose()
      throw new Error('Ifrit geometry allocation failed.')
    }
    this.buffer = buffer; this.vao = vao
    const architecture = buildIfritArchitecture()
    const geometry = architecture.vertices
    this.ringVertices = architecture.ringVertices
    this.wallVertices = architecture.wallVertices
    this.gpuBytes = geometry.byteLength + this.instanced.gpuBytes
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW)
    for (const [location, size, offset] of [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 2, 32], [4, 3, 40], [5, 3, 52]]) {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, IFRIT_VERTEX_FLOATS * 4, offset)
    }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null)
  }

  /** The instanced draw counts of the last frame (for tests and diagnostics). */
  get lastInstancedStats(): IfritInstancedDrawStats { return this.instanced.lastStats }

  draw(exec: Cinema2ModuleRenderExecutionContext, parameters: Cinema2ModuleParameterReadFacet, state: IfritVisualFrame, enhancement?: Readonly<{ mechanics: readonly IfritComponentPose[]; shards: readonly IfritShardPose[]; survival: Float32Array | null }>) {
    if (this.disposed) return
    if (!exec.camera || !exec.depthAvailable) throw new Error('Ifrit requires a world camera and depth attachment.')
    const gl = this.gl
    this.program.activate()
    this.program.setMat4('u_viewProjection', new Float32Array(exec.camera.viewProjectionMatrix))
    const number=(key: string, fallback: number) => { const v=parameters.get(key); return typeof v==='number' && Number.isFinite(v) ? v : fallback }
    for(const [key, range] of Object.entries(IFRIT_NUMBERS)) this.program.setFloat(`u_${key}`,number(key,range[1]))
    for(let i=0;i<12;i++) {
      const pose=state.rings[i]??{distance:15,angle:0,radius:1,illumination:0}
      this.program.setVec4(`u_pose[${i}]`,pose.distance,pose.angle,pose.radius,pose.illumination)
    }
    for(const [key,value] of Object.entries({wallTravel:state.wallTravel,wallRoll:state.wallRoll,wallDensity:state.wallDensity,wallActivity:state.wallActivity,leftAccent:state.leftAccent,rightAccent:state.rightAccent,wallShimmer:state.wallShimmer,span:IFRIT_PASSAGE_SPAN*number('spacing',1)})) this.program.setFloat(`u_${key}`,value)
    for(const [key,fallback] of Object.entries(IFRIT_COLORS)) {
      const value=parameters.get(key)
      const color=Array.isArray(value) ? value as number[] : fallback
      this.program.setVec3(`u_${key}`,color[0],color[1],color[2])
    }

    this.program.setFloat('u_score', state.score)
    for(let i=0;i<6;i++) this.program.setVec4(`u_gesture[${i}]`,state.patternWeights[i]??0,0,0,0)
    this.program.setVec4('u_music',state.armorBass,state.armorDrop,state.armorBuild,state.armorRecovery)
    for(const [key,value] of Object.entries({armor:number('armor',IFRIT_ARCHITECTURE_NUMBERS.armor[1]),density:number('lighting-density',IFRIT_ARCHITECTURE_NUMBERS['lighting-density'][1]),internal:number('internal-lighting',IFRIT_ARCHITECTURE_NUMBERS['internal-lighting'][1]),environment:number('environment-lighting',IFRIT_ARCHITECTURE_NUMBERS['environment-lighting'][1]),chase:number('lighting-chase',IFRIT_ARCHITECTURE_NUMBERS['lighting-chase'][1]),quality:exec.lightingEnvironment?.quality==='low'?.48:exec.lightingEnvironment?.quality==='medium'?.76:1}))this.program.setFloat(`u_${key}`,value)
    const survive = this.program.getUniform('u_survive[0]')
    if (survive) gl.uniform1fv(survive, enhancement?.survival ?? this.ones)

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true)
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE)
    gl.bindVertexArray(this.vao)
    gl.drawArraysInstanced(gl.TRIANGLES, this.ringVertices, this.wallVertices, IFRIT_WALL_BAYS)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.ringVertices, Math.min(12,state.rings.length))
    gl.bindVertexArray(null)
    if (enhancement) {
      const color = (key: 'portal' | 'wall' | 'corner') => { const value = parameters.get(key); return Array.isArray(value) ? value as number[] : IFRIT_COLORS[key] as unknown as number[] }
      this.instanced.draw(new Float32Array(exec.camera.viewProjectionMatrix), { portal: color('portal'), wall: color('wall'), corner: color('corner') }, number('intensity', 1), enhancement.mechanics, enhancement.shards)
    } else this.instanced.draw(new Float32Array(16), { portal: [0, 0, 0], wall: [0, 0, 0], corner: [0, 0, 0] }, 0, [], [])
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.instanced.dispose(); this.gl.deleteBuffer(this.buffer); this.gl.deleteVertexArray(this.vao); this.program.dispose()
  }
}
