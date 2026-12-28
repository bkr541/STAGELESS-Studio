import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { disposeObject } from '../three/Cinema2ThreeAssetCache'
import butterfliesUrl from './noctiluca.glb?url'
import { WI_POOL, WING_IT_ASSET_NODES, WING_IT_PALETTE, WING_IT_SPECIES } from './WingItDomain'
import type { WingItPerformance } from './WingItPerformance'

/**
 * WING IT's five draw calls: the dark sky and one instanced mesh per species. Each wing flaps about its own hinge in the vertex shader, with
 * the hinge places and angles of the NOCTILUCA flight studies. Colors are written display-referred; wing lights go above 1 for the bloom.
 */
const PER_SPECIES = WI_POOL / WING_IT_SPECIES.length

const VERTEX = /* glsl */`
attribute vec4 _tone; attribute vec4 _info; attribute vec2 aFlap; attribute vec4 aLight;
varying vec3 vTone; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal; varying vec4 vLight; varying float vRole; varying float vGlow; varying float vDepth;
void main(){
  float part = _info.x;
  vec3 p = position, n = normal;
  if (part > 0.5) {
    bool fore = part < 1.5 || (part > 2.5 && part < 3.5);
    float side = part < 2.5 ? -1.0 : 1.0;
    float yaw = side * (fore ? 0.015 : -0.05);
    float lift = -side * (fore ? aFlap.x : aFlap.y);
    mat2 turn = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw));
    mat3 raise = mat3(cos(lift), 0.0, -sin(lift), 0.0, 1.0, 0.0, sin(lift), 0.0, cos(lift));
    p.xy = turn * p.xy; n.xy = turn * n.xy;
    p = raise * p; n = raise * n;
    p.y += fore ? 0.07 : -0.18;
  }
  vLocal = position; vTone = _tone.rgb; vRole = _info.y; vGlow = _info.z / 64.0; vLight = aLight;
  vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vec4 view = viewMatrix * world;
  vNormal = mat3(modelMatrix) * mat3(instanceMatrix) * n;
  vView = cameraPosition - world.xyz;
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}
`

const FRAGMENT = /* glsl */`
uniform vec3 uColor; uniform float uRecolor; uniform vec3 uBackground; uniform float uHaze; uniform float uIntensity;
varying vec3 vTone; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal; varying vec4 vLight; varying float vRole; varying float vGlow; varying float vDepth;
float wiHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
// Turns a color around the grey axis: a motif's own shade of its species color.
vec3 wiTurn(vec3 c, float amount){ float a = amount * 6.2831853; vec3 k = vec3(0.57735); return max(c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a)), 0.0); }
void main(){
  vec3 n = normalize(vNormal); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vView);
  float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
  float rim = pow(1.0 - facing, 2.5);
  vec3 hue = wiTurn(uColor, vLight.w);
  // The source colors, unless the palette was changed.
  vec3 tone = mix(vTone, hue * dot(vTone, vec3(0.3, 0.55, 0.15)) * 1.9, uRecolor);
  float key = max(dot(n, normalize(vec3(-0.45, 0.7, 0.55))), 0.0);
  float back = max(dot(n, normalize(vec3(0.6, -0.2, -0.75))), 0.0);
  float gloss = pow(max(dot(reflect(-v, n), normalize(vec3(-0.3, 0.6, 0.75))), 0.0), 22.0);
  float glow = vLight.x;
  vec3 color = tone * (0.34 + 0.55 * key + 0.3 * back) + vec3(0.55, 0.65, 0.85) * gloss * (vRole < 0.5 ? 0.35 : 0.22);
  color += hue * rim * (vRole > 0.5 && vRole < 1.5 ? 0.2 : 0.12);
  float reach = length(vLocal.xy) / 1.9;
  if (vRole > 0.5 && vRole < 1.5) {
    // The membrane takes a little of its own light, brighter near the body.
    color += hue * max(glow - 0.5, 0.0) * 0.09 * (1.0 - clamp(reach, 0.0, 1.0));
  }
  if (vRole > 2.5) {
    float mode = vLight.y, travel = vLight.z, wave = 1.0;
    if (mode < 0.5) wave = 0.9 + 0.1 * sin(travel * 6.2831853 - reach * 4.0);
    else if (mode < 1.5) wave = 0.5 + 1.5 * exp(-pow((reach - fract(travel * 2.0) * 1.15) * 5.5, 2.0));
    else if (mode < 2.5) wave = 0.55 + 1.3 * step(0.66, wiHash(floor(vLocal * 7.0) + floor(travel * 12.0)));
    else wave = 0.75 + 0.55 * sin(reach * 17.0 - travel * 18.849556);
    float strength = vRole < 3.5 ? 1.0 : 0.6;
    vec3 light = mix(hue, vec3(1.0), 0.14 * clamp(glow * wave - 1.0, 0.0, 1.0));
    color = light * strength * (0.5 + 0.8 * glow * wave) * clamp(0.75 + 0.12 * vGlow, 0.8, 1.15);
  }
  // Far butterflies sink into the dark.
  float fade = clamp(1.0 - exp(-max(vDepth - 11.0, 0.0) * uHaze * 0.11), 0.0, 0.92);
  color = mix(color * (0.45 + 0.55 * uIntensity), uBackground, fade);
  gl_FragColor = vec4(color, 1.0);
}
`

const SKY_VERTEX = `varying vec3 vDirection; void main(){ vDirection = position; vec4 view = viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = projectionMatrix * view; gl_Position.z = gl_Position.w * 0.99999; }`
const SKY_FRAGMENT = /* glsl */`
uniform vec3 uBackground; varying vec3 vDirection;
void main(){
  vec3 d = normalize(vDirection);
  float lift = exp(-3.5 * dot(d.xy, d.xy));
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(uBackground * (0.55 + 0.75 * lift) + grain * 0.006, 1.0);
}
`

interface Flock { mesh: Three.InstancedMesh; material: Three.ShaderMaterial; flap: Three.InstancedBufferAttribute; light: Three.InstancedBufferAttribute; triangles: number }

export class WingItScene {
  readonly root: Three.Group
  private readonly flocks: Flock[] = []
  private readonly sky: Three.ShaderMaterial
  private readonly skyGeometry: Three.SphereGeometry
  private readonly matrix: Three.Matrix4
  private readonly point: Three.Vector3
  private readonly size: Three.Vector3
  private readonly rotation: Three.Quaternion
  private readonly background = { value: null as unknown as Three.Vector3 }
  private readonly haze = { value: 0.5 }
  private readonly intensity = { value: 0.9 }
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'wing-it-swarm'; parent.add(this.root)
    this.matrix = new T.Matrix4(); this.point = new T.Vector3(); this.size = new T.Vector3(); this.rotation = new T.Quaternion()
    this.background.value = new T.Vector3()
    this.skyGeometry = new T.SphereGeometry(100, 32, 18)
    this.sky = new T.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: { uBackground: this.background } })
    const dome = new T.Mesh(this.skyGeometry, this.sky); dome.name = 'sky'; dome.frustumCulled = false; dome.renderOrder = -1; this.root.add(dome)
  }

  get ready() { return !this.disposed && this.flocks.length === WING_IT_SPECIES.length }

  /** Fetches the bundled butterflies and builds one flock per species. */
  async load(signal: AbortSignal) {
    const response = await fetch(butterfliesUrl, { signal })
    if (!response.ok) throw new Error(`WING IT butterflies failed to load: HTTP ${response.status}`)
    const { scene } = await new this.library.GLTFLoader().parseAsync(await response.arrayBuffer(), '')
    if (this.disposed || signal.aborted) { disposeObject(scene); return }
    this.adopt(scene)
  }

  /** Takes the loaded asset's geometry. Separate so tests can hand in the parsed file. */
  adopt(source: Three.Object3D) {
    const T = this.library.THREE
    WING_IT_SPECIES.forEach(species => {
      const node = source.getObjectByName(WING_IT_ASSET_NODES[species]) as Three.Mesh | undefined
      if (!node?.isMesh) throw new Error(`WING IT asset has no ${species} mesh`)
      const geometry = node.geometry as Three.BufferGeometry
      const flap = new T.InstancedBufferAttribute(new Float32Array(PER_SPECIES * 2), 2), light = new T.InstancedBufferAttribute(new Float32Array(PER_SPECIES * 4), 4)
      flap.setUsage(T.DynamicDrawUsage); light.setUsage(T.DynamicDrawUsage)
      geometry.setAttribute('aFlap', flap); geometry.setAttribute('aLight', light)
      const material = new T.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, side: T.DoubleSide, toneMapped: false,
        uniforms: { uColor: { value: new T.Vector3() }, uRecolor: { value: 0 }, uBackground: this.background, uHaze: this.haze, uIntensity: this.intensity },
      })
      const mesh = new T.InstancedMesh(geometry, material, PER_SPECIES)
      mesh.name = species; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      this.root.add(mesh)
      const replaced = node.material
      for (const old of Array.isArray(replaced) ? replaced : [replaced]) old.dispose()
      this.flocks.push({ mesh, material, flap, light, triangles: (geometry.index?.count ?? geometry.getAttribute('position').count) / 3 })
    })
  }

  apply(look: WingItPerformance) {
    if (this.disposed) return
    const palette = look.palette
    this.background.value.set(palette.background[0]!, palette.background[1]!, palette.background[2]!)
    this.haze.value = look.depthHaze; this.intensity.value = look.intensity
    this.flocks.forEach((flock, species) => {
      const key = WING_IT_SPECIES[species]!, color = palette[key]
      flock.material.uniforms.uColor!.value.set(color[0]!, color[1]!, color[2]!)
      flock.material.uniforms.uRecolor!.value = color.some((c, k) => Math.abs(c - WING_IT_PALETTE[key][k]!) > 0.004) ? 1 : 0
      // Only the butterflies in the air are drawn.
      let n = 0
      for (let i = species; i < WI_POOL; i += WING_IT_SPECIES.length) {
        if (look.scale[i]! <= 0) continue
        this.matrix.compose(
          this.point.set(look.position[i * 3]!, look.position[i * 3 + 1]!, look.position[i * 3 + 2]!),
          this.rotation.set(look.quat[i * 4]!, look.quat[i * 4 + 1]!, look.quat[i * 4 + 2]!, look.quat[i * 4 + 3]!),
          this.size.setScalar(look.scale[i]!),
        )
        flock.mesh.setMatrixAt(n, this.matrix)
        flock.flap.setXY(n, look.flap[i * 2]!, look.flap[i * 2 + 1]!)
        flock.light.setXYZW(n, look.light[i * 4]!, look.light[i * 4 + 1]!, look.light[i * 4 + 2]!, look.light[i * 4 + 3]!)
        n++
      }
      flock.mesh.count = n
      flock.mesh.instanceMatrix.needsUpdate = true; flock.flap.needsUpdate = true; flock.light.needsUpdate = true
    })
  }

  /** Butterflies drawn in the last applied frame. */
  drawn() { return this.flocks.reduce((sum, flock) => sum + flock.mesh.count, 0) }

  triangles() { return Math.round(this.flocks.reduce((sum, flock) => sum + flock.triangles * flock.mesh.count, 0) + (this.skyGeometry.index?.count ?? 0) / 3) }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const flock of this.flocks) { flock.mesh.geometry.dispose(); flock.material.dispose(); flock.mesh.dispose() }
    this.flocks.length = 0
    this.skyGeometry.dispose(); this.sky.dispose()
    this.root.removeFromParent()
  }
}
