import { ShaderCompiler } from '../../../react/shaders/runtime/ShaderCompiler'
import { ShaderProgram } from '../../../react/shaders/runtime/ShaderProgram'
import { assertCinema2NoGlErrors } from '../../runtime/Cinema2GpuValidation'
import type { Cinema2ManagedMediaResource, Cinema2MediaFit } from '../../media/Cinema2MediaSlotRuntime'
import { CANOPY_INSTANCE_FLOATS, CANOPY_MAX_BOX_INSTANCES, CANOPY_MAX_INSTANCES } from './Cinema2CanopyLayout'
import { buildCanopyObservatory } from './Cinema2CanopyObservatory'
const WALL_ASPECT = 2 * Math.PI * 11.4 / 4
export const CANOPY_HDR_GAIN = 3.8
export const CANOPY_DEPTH_FADE = .012
const VERTEX_SOURCE = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_position;
layout(location=1) in vec3 a_normal;
layout(location=2) in vec4 i_centerKind;
layout(location=3) in vec4 i_sizeEmission;
layout(location=4) in vec4 i_accentBank;
uniform mat4 u_viewProjection;
out vec3 v_world;
out vec3 v_normal;
out vec3 v_local;
flat out float v_kind;
flat out float v_emission;
flat out float v_accent;
flat out float v_bank;
vec3 rotatePanel(vec3 p) {
  float c=cos(i_accentBank.w), s=sin(i_accentBank.w);
  p.yz=mat2(c,-s,s,c)*p.yz;
  c=cos(i_accentBank.z); s=sin(i_accentBank.z);
  p.xz=mat2(c,-s,s,c)*p.xz;
  return p;
}
void main(){
  vec3 p=a_position*i_sizeEmission.xyz;
  vec3 n=a_normal;
  float width=mix(.48,2.95,a_position.z+.5);
  if(i_centerKind.w==0.0){
    p.x=a_position.x*width*i_sizeEmission.x;
    if(abs(n.x)>.5) n=normalize(vec3(n.x,0.,-1.235/7.5));
  }
  if(i_centerKind.w==8.0){
    p.x=a_position.x*.085-width*.5+.055;
  }
  v_world=i_centerKind.xyz+rotatePanel(p);
  v_normal=rotatePanel(n);
  v_local=a_position;
  v_kind=i_centerKind.w; v_emission=i_sizeEmission.w; v_accent=i_accentBank.x; v_bank=i_accentBank.y;
  gl_Position=u_viewProjection*vec4(v_world,1.);
}`
const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec3 v_world;
in vec3 v_normal;
in vec3 v_local;
flat in float v_kind;
flat in float v_emission;
flat in float v_accent;
flat in float v_bank;
uniform vec3 u_cameraPosition, u_primary, u_secondary, u_accentColor, u_structure, u_environment;
uniform float u_installationIntensity, u_lightSpill;
uniform vec4 u_lights[16];
uniform int u_lightCount;
uniform sampler2D u_wallMedia;
uniform bool u_hasWallMedia;
uniform vec2 u_mediaUvScale;
out vec4 outColor;
void main(){
  vec3 n=normalize(v_normal), v=normalize(u_cameraPosition-v_world);
  vec3 lamp=mix(u_primary,u_secondary,v_bank);
  float distanceToCamera=length(u_cameraPosition-v_world);
  float fade=exp(-distanceToCamera*.012);
  if(v_kind==3. || v_kind==8.){
    if(v_kind==8.) lamp=u_secondary;
    vec3 core=mix(lamp,u_accentColor,v_accent*.16);
    // Controlled HDR. A diffuser retains its bank hue, including at impact peaks.
    outColor=vec4((u_structure*.07+core*min(v_emission,1.5)*6.2)*fade,1.);
    return;
  }
  float facing=max(0.,dot(n,v));
  float rim=pow(1.-facing,3.);
  float key=1.05+.8*max(dot(n,normalize(vec3(-.4,-.7,.3))),0.);
  float grain=.99;
  vec3 base=v_kind>=4.?mix(u_environment,u_structure,.20):u_structure;
  vec3 light=vec3(0.);
  vec3 floorReflection=vec3(0.);
  for(int i=0;i<16;i++){
    if(i>=u_lightCount) break;
    int j=u_lightCount==8?i*2:i;
    vec3 delta=u_lights[j].xyz-v_world;
    float d2=dot(delta,delta);
    vec3 l=delta*inversesqrt(max(.01,d2));
    vec3 tint=mix(u_primary,u_secondary,j%4==0?.85:.22);
    float ndl=max(dot(n,l),0.);
    float spec=pow(max(dot(n,normalize(l+v)),0.),v_kind==7.?85.:36.);
    light+=tint*u_lights[j].w*(ndl*1.9+spec*9.)/(1.+d2*.28)*(u_lightCount==8?2.:1.);
    if(v_kind==7.){
      vec2 axis=normalize(u_lights[j].xz-vec2(0.,-3.));
      vec2 offset=v_world.xz-(vec2(0.,-3.)+axis*8.4);
      float along=dot(offset,axis), across=dot(offset,vec2(axis.y,-axis.x));
      float pool=exp(-along*along/3.8-across*across/.7);
      floorReflection+=tint*u_lights[j].w*pool*(u_lightCount==8?2.:1.);
    }
  }
  vec3 steel=base*(key+rim*.30)*grain+light*u_lightSpill*.55;
  if(v_kind==0.){
    // Recess shading and a narrow satin bevel preserve a readable solid surface at zero emission.
    float edge=smoothstep(.44,.5,abs(v_local.x));
    steel*=.68+edge*.40;
    steel+=lamp*v_emission*.028*(.3+edge);
  }
  if(v_kind==7.){
    vec2 tile=abs(fract(v_world.xz/2.4)-.5);
    float seam=smoothstep(.485,.499,max(tile.x,tile.y));
    steel*=1.-seam*.75;
    steel+=floorReflection*u_lightSpill*3.2;
  }
  if(v_kind==6. && u_hasWallMedia){
    vec2 uv=vec2(atan(v_world.x,-(v_world.z+3.))/6.2831853+.5,(4.5-v_world.y)/4.);
    uv=(uv-.5)*u_mediaUvScale+.5;
    float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
    vec4 media=texture(u_wallMedia,clamp(uv,0.,1.));
    steel+=media.rgb*media.a*inside*u_installationIntensity*.65;
  }
  outColor=vec4(steel*fade,1.);
}`

export interface CanopyDrawState {
  viewProjection: readonly number[]
  cameraPosition: readonly [number, number, number]
  primary: readonly [number, number, number]
  secondary: readonly [number, number, number]
  accent: readonly [number, number, number]
  structure: readonly [number, number, number]
  environment?: readonly [number, number, number]
  lightSpill?: number
  quality?: string
  /** The packed instance buffer, boxes first and diffusers from the fixed diffuser region. */
  instances: Float32Array
  boxCount: number
  diffuserCount: number
  /** Static installation lights follow the existing master dimmer. */
  installationIntensity?: number
  screenTimeSeconds?: number
  wallMedia?: Readonly<Cinema2ManagedMediaResource> | null
  mediaFit?: Cinema2MediaFit
}

/** Source UV scale for a single panorama spanning the full circumference and both bands. */
export function canopyWallMediaUvScale(width: number, height: number, fit: Cinema2MediaFit): readonly [number, number] {
  const ratio = WALL_ASPECT / Math.max(0.0001, width / Math.max(1, height))
  if (fit === 'fill') return [1, 1]
  return fit === 'contain'
    ? [Math.max(1, ratio), Math.max(1, 1 / ratio)]
    : [Math.min(1, ratio), Math.min(1, 1 / ratio)]
}

interface CanopyBatch {
  vao: WebGLVertexArrayObject
  indexCount: number
}

/** Three instanced batches share one reusable indexed solid mesh: chamber, panel attachments, tapered housings. */
export class Cinema2CanopyRenderer {
  private readonly program: ShaderProgram
  private readonly buffers: WebGLBuffer[] = []
  private readonly instanceBuffer: WebGLBuffer
  private readonly boxes: CanopyBatch
  private readonly panels: CanopyBatch
  private readonly installationBoxes: CanopyBatch
  private readonly installationBoxCount: number
  private readonly gpuBytes: number
  private readonly fallbackTexture: WebGLTexture
  private disposed = false

  constructor(private readonly gl: WebGL2RenderingContext) {
    const result = ShaderProgram.create(gl, new ShaderCompiler(gl), {
      label: 'Cinema2/Canopy/MechanicalIris',
      vertSrc: VERTEX_SOURCE,
      fragSrc: FRAGMENT_SOURCE,
      requiredUniforms: ['u_viewProjection', 'u_cameraPosition', 'u_primary', 'u_secondary', 'u_accentColor', 'u_structure', 'u_installationIntensity', 'u_environment', 'u_lightSpill', 'u_wallMedia', 'u_hasWallMedia', 'u_mediaUvScale'],
    })
    if (!result.program) throw new Error(`Shader compilation failed at ${result.error.stage} for "${result.error.label}": ${result.error.log}`)
    this.program = result.program
    const fallbackTexture = gl.createTexture()
    if (!fallbackTexture) throw new Error('Cinema CANOPY could not allocate its fallback texture.')
    this.fallbackTexture = fallbackTexture
    gl.bindTexture(gl.TEXTURE_2D, fallbackTexture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
    gl.bindTexture(gl.TEXTURE_2D, null)

    const stride = CANOPY_INSTANCE_FLOATS * 4
    const instanceBuffer = gl.createBuffer()
    if (!instanceBuffer) throw new Error('Cinema CANOPY could not allocate a buffer.')
    this.instanceBuffer = instanceBuffer
    this.buffers.push(instanceBuffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, CANOPY_MAX_INSTANCES * stride, gl.DYNAMIC_DRAW)

    const box = buildBox()
    const boxVertices = this.createBuffer(gl.ARRAY_BUFFER, box.vertices)
    const boxIndices = this.createBuffer(gl.ELEMENT_ARRAY_BUFFER, box.indices)
    this.boxes = this.createBatch(boxVertices, boxIndices, box.indices.length, instanceBuffer, 0)
    this.panels = this.createBatch(boxVertices, boxIndices, box.indices.length, instanceBuffer, CANOPY_MAX_BOX_INSTANCES * stride)
    const installation = buildCanopyObservatory()
    const installationBuffer = this.createBuffer(gl.ARRAY_BUFFER, installation.instances)
    this.installationBoxCount = installation.boxCount
    this.installationBoxes = this.createBatch(boxVertices, boxIndices, box.indices.length, installationBuffer, 0)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.gpuBytes = CANOPY_MAX_INSTANCES * stride + installation.instances.byteLength + box.vertices.byteLength + box.indices.byteLength
    assertCinema2NoGlErrors(gl, 'CANOPY renderer setup')
  }

  estimateGpuBytes(): number {
    return this.gpuBytes + 4
  }

  draw(state: Readonly<CanopyDrawState>): void {
    if (this.disposed) return
    const { gl, program } = this
    const stride = CANOPY_INSTANCE_FLOATS
    program.activate()
    program.setMat4('u_viewProjection', new Float32Array(state.viewProjection))
    program.setVec3('u_cameraPosition', ...state.cameraPosition)
    program.setVec3('u_primary', ...state.primary)
    program.setVec3('u_secondary', ...state.secondary)
    program.setVec3('u_accentColor', ...state.accent)
    program.setVec3('u_structure', ...state.structure)
    program.setFloat('u_installationIntensity', state.installationIntensity ?? 0.78)
    program.setVec3('u_environment', ...(state.environment ?? [.035, .043, .055] as const))
    program.setFloat('u_lightSpill', state.lightSpill ?? .65)
    program.setInt('u_lightCount', state.quality === 'performance' ? 8 : 16)
    for (let i = 0; i < 16; i++) {
      const o = (CANOPY_MAX_BOX_INSTANCES + i) * CANOPY_INSTANCE_FLOATS
      program.setVec4(`u_lights[${i}]`, state.instances[o]!, state.instances[o + 1]!, state.instances[o + 2]!, state.instances[o + 7]!)
    }
    const media = state.wallMedia
    const uvScale = media ? canopyWallMediaUvScale(media.width, media.height, state.mediaFit ?? 'cover') : [1, 1] as const
    program.setBool('u_hasWallMedia', !!media)
    program.setVec2('u_mediaUvScale', ...uvScale)
    program.setInt('u_wallMedia', 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, media?.texture ?? this.fallbackTexture)

    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer)
    if (state.boxCount > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, state.instances, 0, state.boxCount * stride)
    if (state.diffuserCount > 0) {
      const start = CANOPY_MAX_BOX_INSTANCES * stride
      gl.bufferSubData(gl.ARRAY_BUFFER, start * 4, state.instances, start, state.diffuserCount * stride)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null)

    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.cullFace(gl.BACK)
    gl.colorMask(true, true, true, true)
    gl.bindVertexArray(this.installationBoxes.vao)
    gl.drawElementsInstanced(gl.TRIANGLES, this.installationBoxes.indexCount, gl.UNSIGNED_SHORT, 0, this.installationBoxCount)
    if (state.boxCount > 0) {
      gl.bindVertexArray(this.boxes.vao)
      gl.drawElementsInstanced(gl.TRIANGLES, this.boxes.indexCount, gl.UNSIGNED_SHORT, 0, state.boxCount)
    }
    if (state.diffuserCount > 0) {
      gl.bindVertexArray(this.panels.vao)
      gl.drawElementsInstanced(gl.TRIANGLES, this.panels.indexCount, gl.UNSIGNED_SHORT, 0, state.diffuserCount)
    }
    gl.disable(gl.CULL_FACE)
    gl.bindVertexArray(null)
    gl.bindTexture(gl.TEXTURE_2D, null)
    assertCinema2NoGlErrors(gl, 'CANOPY draw')
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const buffer of this.buffers) this.gl.deleteBuffer(buffer)
    this.gl.deleteVertexArray(this.boxes.vao)
    this.gl.deleteVertexArray(this.panels.vao)
    this.gl.deleteVertexArray(this.installationBoxes.vao)
    this.program.dispose()
    this.gl.deleteTexture(this.fallbackTexture)
  }

  private createBatch(vertices: WebGLBuffer, indices: WebGLBuffer, indexCount: number, instances: WebGLBuffer, instanceByteStart: number): CanopyBatch {
    const { gl } = this
    const vao = gl.createVertexArray()
    if (!vao) throw new Error('Cinema CANOPY could not allocate a vertex array.')
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    const stride = CANOPY_INSTANCE_FLOATS * 4
    for (let attribute = 0; attribute < 3; attribute += 1) {
      gl.enableVertexAttribArray(2 + attribute)
      gl.vertexAttribPointer(2 + attribute, 4, gl.FLOAT, false, stride, instanceByteStart + attribute * 16)
      gl.vertexAttribDivisor(2 + attribute, 1)
    }
    return { vao, indexCount }
  }

  private createBuffer(target: number, data: Float32Array | Uint16Array): WebGLBuffer {
    const buffer = this.gl.createBuffer()
    if (!buffer) throw new Error('Cinema CANOPY could not allocate a buffer.')
    this.gl.bindBuffer(target, buffer)
    this.gl.bufferData(target, data as ArrayBufferView<ArrayBuffer>, this.gl.STATIC_DRAW)
    this.buffers.push(buffer)
    return buffer
  }
}

/** Unit cube centred on the origin. Per vertex: position and normal. */
export function buildBox(): { vertices: Float32Array; indices: Uint16Array } {
  const faces: readonly (readonly [readonly number[], readonly number[], readonly number[]])[] = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ]
  const vertices: number[] = []
  const indices: number[] = []
  faces.forEach(([normal, tangent, bitangent], faceIndex) => {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const su = u - 0.5
      const sv = v - 0.5
      vertices.push(
        normal[0]! * 0.5 + tangent[0]! * su + bitangent[0]! * sv,
        normal[1]! * 0.5 + tangent[1]! * su + bitangent[1]! * sv,
        normal[2]! * 0.5 + tangent[2]! * su + bitangent[2]! * sv,
        normal[0]!, normal[1]!, normal[2]!,
      )
    }
    const base = faceIndex * 4
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  })
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}
