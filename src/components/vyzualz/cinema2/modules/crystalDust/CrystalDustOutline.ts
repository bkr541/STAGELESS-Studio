import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** Past this the smoothing pass would stall a frame, so heavier meshes keep their rotation and lighting but get no outline. */
const MAX_OUTLINE_VERTICES = 600_000

export const CRYSTAL_DUST_OUTLINE_MODES = [{ value: 'sequence', label: 'Sequence' }, { value: 'chase', label: 'Chase' }, { value: 'split', label: 'Split' }, { value: 'pulse', label: 'Beat Pulse' }] as const
const SHADER_MODE = { chase: 0, split: 1, pulse: 2 } as const
const SEQUENCE = ['chase', 'split', 'pulse'] as const
const SEQUENCE_BEATS = 16

const fraction = (value: number) => value - Math.floor(value)

/** Turns completed at a beat position. `snap` moves from a constant spin (0) to a surge that lands on every beat (1). */
export function crystalDustSpinTurns(beat: number, beatsPerTurn: number, snap: number): number {
  if (!(beatsPerTurn > 0)) return 0
  const f = fraction(beat), eased = 1 - (1 - f) ** 4
  return fraction((Math.floor(beat) + f + (eased - f) * Math.max(0, Math.min(1, snap))) / beatsPerTurn)
}

/** The beat-locked state shared by the outline and the rim lights. */
export function crystalDustBeatLighting(beat: number, mode: string, build: number, drop: number) {
  const authored = mode === 'chase' || mode === 'split' || mode === 'pulse' ? mode : SEQUENCE[Math.abs(Math.floor(beat / SEQUENCE_BEATS)) % SEQUENCE.length]!
  // In Sequence the music takes over: builds chase, drops hit the whole outline.
  const look = mode !== 'sequence' ? authored : drop > .1 ? 'pulse' : build > .35 ? 'chase' : authored
  return {
    look,
    shaderMode: SHADER_MODE[look],
    /** 1 on the beat, decaying before the next one. */
    pulse: Math.exp(-fraction(beat) * 4),
    downbeat: Math.abs(Math.floor(beat)) % 4 === 0 ? 1 : 0,
    /** Alternates every beat. */
    side: Math.abs(Math.floor(beat)) % 2,
    /** Chase position: one lap per bar. */
    head: fraction(beat / 4),
  }
}

/** One color decision for the outline and selected environmental grains, including the white chase head and alternating split. */
export const CRYSTAL_DUST_OUTLINE_COLOR_GLSL = /* glsl */ `
float crystalDustOutlineColorMix(vec2 around,float mode,float side,float head,float snare){
 float amount=0.0;
 if(mode<.5){
  float angle=atan(around.y,around.x)/6.28318530718+.5;
  float tail=fract((head-angle)*2.0);
  amount=smoothstep(.55,1.0,exp(-tail*14.0));
 }else if(mode<1.5)amount=step(.5,side);
 return mix(amount,1.0,snare*.6);
}
`

const VERTEX = /* glsl */ `
attribute vec3 aSmooth;
uniform float uWidth;
uniform vec2 uViewport;
varying vec2 vAround;
varying vec3 vWorld;
void main(){
 vWorld=(modelMatrix*vec4(position,1.0)).xyz;
 vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.0);
 vec3 n=normalize(normalMatrix*aSmooth);
 vec2 direction=n.xy/max(length(n.xy),.35);
 vec4 center=projectionMatrix*viewMatrix*vec4(0.0,0.0,0.0,1.0);
 clip.xy+=direction*(uWidth*uViewport.y/1080.0)*2.0/max(uViewport,vec2(1.0))*clip.w;
 vAround=(clip.xy/clip.w-center.xy/center.w)*vec2(uViewport.x/max(1.0,uViewport.y),1.0);
 gl_Position=clip;
}`

const FRAGMENT = /* glsl */ `
${CRYSTAL_DUST_OUTLINE_COLOR_GLSL}
varying vec3 vWorld;
uniform vec3 uColor,uAlternate;
uniform float uMode,uPulse,uDownbeat,uSide,uHead,uBuild,uDrop,uKick,uSnare,uBrightness,uOpacity;
varying vec2 vAround;
void main(){
 float level;
 if(uMode<.5){
  float angle=atan(vAround.y,vAround.x)/6.28318530718+.5;
  float tail=fract((uHead-angle)*2.0);
  level=.32+1.5*exp(-tail*2.4);
 }else if(uMode<1.5){
  float lit=step(.5,uSide)==step(vAround.x,0.0)?1.0:0.0;
  level=.1+lit*(.3+1.1*uPulse);
 }else{
  level=.18+(1.0+.45*uDownbeat)*uPulse;
 }
 // A build fills the outline from the bottom up.
 level+=uBuild*.8*(1.0-smoothstep(-.05,.05,vAround.y-mix(-.6,.6,uBuild)));
 level*=1.0+.45*uKick;
 level+=uDrop*1.1;
 vec3 color=mix(uColor,uAlternate,crystalDustOutlineColorMix(vAround,uMode,uSide,uHead,uSnare));
 float alpha=clamp(level,0.0,1.0)*uOpacity*min(1.0,uBrightness*1.6);
 if(alpha<.002)discard;
 gl_FragColor=vec4(color*level*uBrightness*2.4,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

export interface CrystalDustOutlineFrame {
  readonly width: number; readonly brightness: number; readonly mode: number; readonly pulse: number; readonly downbeat: number
  readonly side: number; readonly head: number; readonly build: number; readonly drop: number; readonly kick: number; readonly snare: number
}

/** Averages face normals across vertices that share a position, so the offset hull stays closed at hard edges. */
function smoothedNormals(geometry: T.BufferGeometry): Float32Array {
  const position = geometry.getAttribute('position'), index = geometry.getIndex(), count = position.count
  const group = new Int32Array(count), keys = new Map<string, number>()
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`
    let id = keys.get(key)
    if (id === undefined) { id = keys.size; keys.set(key, id) }
    group[i] = id
  }
  const sums = new Float64Array(keys.size * 3), corners = index ? index.count : count
  for (let i = 0; i + 2 < corners; i += 3) {
    const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2
    const ux = position.getX(b) - position.getX(a), uy = position.getY(b) - position.getY(a), uz = position.getZ(b) - position.getZ(a)
    const vx = position.getX(c) - position.getX(a), vy = position.getY(c) - position.getY(a), vz = position.getZ(c) - position.getZ(a)
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const vertex of [a, b, c]) { const at = group[vertex]! * 3; sums[at]! += x; sums[at + 1]! += y; sums[at + 2]! += z }
  }
  const result = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const at = group[i]! * 3, length = Math.hypot(sums[at]!, sums[at + 1]!, sums[at + 2]!) || 1
    result[i * 3] = sums[at]! / length; result[i * 3 + 1] = sums[at + 1]! / length; result[i * 3 + 2] = sums[at + 2]! / length
  }
  return result
}

/** A glowing silhouette around the user's model: a core line and a soft halo, drawn as offset back faces. The model itself is never modified. */
export class CrystalDustOutline {
  private readonly materials: T.ShaderMaterial[]
  private readonly hulls: T.Mesh[] = []
  private readonly geometries: T.BufferGeometry[] = []

  constructor(private readonly lib: Cinema2ThreeLibrary) {
    const THREE = lib.THREE
    this.materials = [1, .34].map(opacity => {
      const uniforms: Record<string, T.IUniform> = { uColor: { value: new THREE.Color() }, uAlternate: { value: new THREE.Color() }, uViewport: { value: new THREE.Vector2(1920, 1080) }, uOpacity: { value: opacity } }
      for (const key of ['Width', 'Mode', 'Pulse', 'Downbeat', 'Side', 'Head', 'Build', 'Drop', 'Kick', 'Snare', 'Brightness']) uniforms[`u${key}`] = { value: 0 }
      return new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, transparent: true, depthTest: true, depthWrite: false })
    })
  }

  attach(model: T.Object3D): void {
    const meshes: T.Mesh[] = []
    model.traverse(object => {
      const mesh = object as T.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean }
      // Skinned and instanced meshes would need their own deformation in the outline shader.
      if (mesh.isMesh && !mesh.userData.crystalDustFx && !mesh.isSkinnedMesh && !mesh.isInstancedMesh && mesh.geometry.getAttribute('position')) meshes.push(mesh)
    })
    let vertices = 0
    for (const mesh of meshes) {
      vertices += mesh.geometry.getAttribute('position').count
      if (vertices > MAX_OUTLINE_VERTICES) break
      const geometry = new this.lib.THREE.BufferGeometry()
      geometry.setAttribute('position', mesh.geometry.getAttribute('position'))
      geometry.setIndex(mesh.geometry.getIndex())
      geometry.setAttribute('aSmooth', new this.lib.THREE.BufferAttribute(smoothedNormals(mesh.geometry), 3))
      this.geometries.push(geometry)
      for (const material of this.materials) {
        const hull = new this.lib.THREE.Mesh(geometry, material)
        hull.name = 'CrystalDustOutline'; hull.userData.crystalDustFx = true; hull.frustumCulled = false; hull.visible = false
        mesh.add(hull); this.hulls.push(hull)
      }
    }
  }

  setViewport(size: T.Vector2): void { for (const material of this.materials) (material.uniforms.uViewport!.value as T.Vector2).copy(size) }

  apply(frame: CrystalDustOutlineFrame, color: T.Color, alternate: T.Color, halo: boolean): void {
    for (const [i, material] of this.materials.entries()) {
      const u = material.uniforms
      // The halo is wider than the core and swells outward on a drop.
      u.uWidth!.value = i === 0 ? frame.width : frame.width * (2.8 + 3 * frame.drop)
      u.uMode!.value = frame.mode; u.uPulse!.value = frame.pulse; u.uDownbeat!.value = frame.downbeat; u.uSide!.value = frame.side; u.uHead!.value = frame.head
      u.uBuild!.value = frame.build; u.uDrop!.value = frame.drop; u.uKick!.value = frame.kick; u.uSnare!.value = frame.snare; u.uBrightness!.value = frame.brightness
      ;(u.uColor!.value as T.Color).copy(color); (u.uAlternate!.value as T.Color).copy(alternate)
    }
    for (const hull of this.hulls) hull.visible = frame.brightness > 0 && (halo || hull.material === this.materials[0])
  }

  detach(): void {
    for (const hull of this.hulls) hull.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    this.hulls.length = 0; this.geometries.length = 0
  }

  dispose(): void { this.detach(); for (const material of this.materials) material.dispose() }
  get count() { return this.hulls.length }
}
