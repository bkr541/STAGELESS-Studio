import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2PreviewStageLook } from './Cinema2PreviewStageDirector'

type ReflectorClass = typeof import('three/examples/jsm/objects/Reflector.js')['Reflector']
type Rgb = readonly [number, number, number]

export interface Cinema2PreviewStageBounds {
  /** Model centre and size in the model root's local space (the rest pose). */
  readonly center: Readonly<{ x: number; y: number; z: number }>
  readonly size: Readonly<{ x: number; y: number; z: number }>
  readonly extent: number
}

export interface Cinema2PreviewStagePalette {
  readonly background: Rgb
  readonly primary: Rgb
  readonly secondary: Rgb
  readonly accent: Rgb
}

const BEAMS = 4
const WALL_BARS = { low: 16, medium: 24, high: 28 } as const
const HAZE_PLANES = { low: 2, medium: 3, high: 4 } as const

const FULLSCREEN_VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }'
// Deep horizon gradient in the palette's background colour, with a soft glow behind the model.
const BACKDROP_FRAGMENT = `uniform vec3 uBase; uniform vec3 uHorizon; uniform vec3 uGlow; uniform float uLevel; varying vec2 vUv;
void main(){
  float y = vUv.y, x = vUv.x - .5;
  float horizon = exp(-pow((y - .36) / .2, 2.)) * uLevel;
  float glow = exp(-(x * x * 6. + pow(y - .42, 2.) * 9.)) * uLevel;
  vec3 col = uBase * mix(1.35, .35, smoothstep(.2, 1., y)) + uHorizon * horizon * .55 + uGlow * glow * .35;
  gl_FragColor = vec4(col, 1.);
}`
const ADDITIVE_VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
// Slow drifting haze: two octaves of value noise, faded at the plane's edges.
const HAZE_FRAGMENT = `uniform vec3 uColor; uniform float uLevel; uniform float uTime; uniform float uSeed; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main(){
  vec2 p = vUv * vec2(3., 1.6) + vec2(uTime * .035, uTime * .012);
  float cloud = n(p) * .65 + n(p * 2.3 + 7.) * .35;
  float edge = smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x) * smoothstep(0., .35, vUv.y) * smoothstep(1., .55, vUv.y);
  gl_FragColor = vec4(uColor * cloud * edge * uLevel * .22, 1.);
}`
// Radial pool of light on the floor.
const POOL_FRAGMENT = `uniform vec3 uColor; uniform float uLevel; varying vec2 vUv;
void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(uColor * pow(max(0., 1. - d), 2.2) * uLevel, 1.); }`
// Beam cone: bright at the source, fading along its length and toward its edges.
const BEAM_FRAGMENT = `uniform vec3 uColor; uniform float uLevel; varying vec2 vUv;
void main(){ float along = 1. - vUv.y; float edge = sin(vUv.x * 3.14159); gl_FragColor = vec4(uColor * pow(along, 1.6) * edge * uLevel * .5, 1.); }`
// Reflective floor: the mirrored scene, slightly blurred and darkened, over a near-black stage.
const REFLECTOR_VERTEX = 'uniform mat4 textureMatrix; varying vec4 vMirror; void main(){ vMirror = textureMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
const REFLECTOR_FRAGMENT = `uniform sampler2D tDiffuse; uniform vec3 color; uniform float uStrength; varying vec4 vMirror;
void main(){
  vec2 st = vMirror.xy / vMirror.w; float o = .0022;
  vec3 r = texture2D(tDiffuse, st).rgb * .4 + (texture2D(tDiffuse, st + vec2(o, 0.)).rgb + texture2D(tDiffuse, st - vec2(o, 0.)).rgb + texture2D(tDiffuse, st + vec2(0., o)).rgb + texture2D(tDiffuse, st - vec2(0., o)).rgb) * .15;
  gl_FragColor = vec4(color * .05 + r * uStrength, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/**
 * The shared stage of the four Cinema 2.0 model previews. A sibling of the model pivot in the model root's local space, sized from
 * the model's rest-pose bounds, so representation motion never moves the stage. It draws what Cinema2PreviewStageDirector decides.
 */
export class Cinema2PreviewStage {
  readonly group: Three.Group
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.Material[] = []
  private readonly backdrop: Three.Mesh
  private readonly haze: { mesh: Three.Mesh; material: Three.ShaderMaterial }[] = []
  private readonly wall: Three.InstancedMesh
  private readonly floor: Three.Mesh
  private readonly pool: Three.Mesh
  private readonly halo: Three.Mesh
  private readonly shockwave: Three.Mesh
  private readonly beams: { pivot: Three.Group; material: Three.ShaderMaterial; side: number; lane: number }[] = []
  private readonly spotCone: Three.Mesh
  private readonly spot: Three.SpotLight
  private reflector: (Three.Mesh & { getRenderTarget(): Three.WebGLRenderTarget; dispose(): void }) | null = null
  private disposed = false
  private readonly wallFade: Three.DataTexture
  private time = 0
  private wallBars = 0
  private readonly color = { a: null as unknown as Three.Color, b: null as unknown as Three.Color }

  constructor(library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly bounds: Readonly<Cinema2PreviewStageBounds>) {
    const T = this.T = library.THREE
    this.color.a = new T.Color(); this.color.b = new T.Color()
    const { center: c, size, extent } = bounds
    const unit = Math.max(extent, 1e-3)
    const floorY = c.y - size.y / 2 - unit * .02
    this.group = new T.Group(); this.group.name = 'ModelPreviewStage'; parent.add(this.group)
    const own = <G extends Three.BufferGeometry>(geometry: G) => { this.geometries.push(geometry); return geometry }
    const additive = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, vertexShader = ADDITIVE_VERTEX) => {
      const material = new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })
      this.materials.push(material); return material
    }

    // Backdrop: a full-screen gradient drawn first, behind everything (it replaces the flat background colour).
    const backdropMaterial = new T.ShaderMaterial({ vertexShader: FULLSCREEN_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: { uBase: { value: new T.Color() }, uHorizon: { value: new T.Color() }, uGlow: { value: new T.Color() }, uLevel: { value: 0 } } })
    this.materials.push(backdropMaterial)
    this.backdrop = new T.Mesh(own(new T.PlaneGeometry(2, 2)), backdropMaterial)
    this.backdrop.frustumCulled = false; this.backdrop.renderOrder = -1000; this.backdrop.name = 'StageBackdrop'
    this.group.add(this.backdrop)

    // Haze planes behind and around the model, at staggered depths.
    for (let i = 0; i < HAZE_PLANES.high; i++) {
      const material = additive(HAZE_FRAGMENT, { uColor: { value: new T.Color() }, uLevel: { value: 0 }, uTime: { value: 0 }, uSeed: { value: i * 17.3 } })
      const mesh = new T.Mesh(own(new T.PlaneGeometry(unit * 9, unit * 3.2)), material)
      mesh.position.set(c.x + (i - 1.5) * unit * .9, floorY + unit * (.9 + .35 * i), c.z - unit * (1.2 + i * .7)); mesh.renderOrder = 2
      this.haze.push({ mesh, material }); this.group.add(mesh)
    }

    // LED wall: slim vertical bars well behind the model, fading out toward their top and bottom so they read as light, not as a fence.
    const barGeometry = own(new T.PlaneGeometry(unit * .055, unit * 1.9)); barGeometry.translate(0, unit * .95, 0)
    const fade = new Uint8Array(64 * 4)
    for (let i = 0; i < 64; i++) { const v = Math.round(255 * Math.pow(Math.sin(Math.PI * (i + .5) / 64), 1.4)); fade.set([v, v, v, 255], i * 4) }
    this.wallFade = new T.DataTexture(fade, 1, 64); this.wallFade.needsUpdate = true
    const wallMaterial = new T.MeshBasicMaterial({ color: 0xffffff, alphaMap: this.wallFade, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })
    this.materials.push(wallMaterial)
    this.wall = new T.InstancedMesh(barGeometry, wallMaterial, WALL_BARS.high); this.wall.name = 'StageLedWall'; this.wall.renderOrder = 1
    this.wall.instanceColor = new T.InstancedBufferAttribute(new Float32Array(WALL_BARS.high * 3), 3)
    this.layoutWall(WALL_BARS.high, floorY)
    this.group.add(this.wall)

    // Floor: a near-black glossy stage (the reflector, once loaded, draws the reflection on top).
    const floorMaterial = new T.MeshStandardMaterial({ color: 0x050608, roughness: .32, metalness: .55 }); this.materials.push(floorMaterial)
    this.floor = new T.Mesh(own(new T.PlaneGeometry(unit * 16, unit * 12)), floorMaterial)
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.set(c.x, floorY - unit * .004, c.z); this.floor.name = 'StageFloor'
    this.group.add(this.floor)

    const flat = (geometry: Three.BufferGeometry, material: Three.Material, y: number, name: string) => {
      const mesh = new T.Mesh(own(geometry), material); mesh.rotation.x = -Math.PI / 2; mesh.position.set(c.x, y, c.z); mesh.name = name; mesh.renderOrder = 3
      this.group.add(mesh); return mesh
    }
    this.pool = flat(new T.PlaneGeometry(unit * 2.2, unit * 2.2), additive(POOL_FRAGMENT, { uColor: { value: new T.Color() }, uLevel: { value: 0 } }), floorY + unit * .002, 'StageLightPool')
    const ringMaterial = (name: string) => { const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide }); m.name = name; this.materials.push(m); return m }
    this.halo = flat(new T.RingGeometry(unit * .6, unit * .635, 128), ringMaterial('halo'), floorY + unit * .004, 'StageHalo')
    this.shockwave = flat(new T.RingGeometry(.96, 1, 160), ringMaterial('shockwave'), floorY + unit * .005, 'StageShockwave')
    this.shockwave.visible = false

    // Beams: cones with their apex at the source, pointing up out of the floor behind the model.
    const coneGeometry = own(new T.ConeGeometry(unit * .55, unit * 6, 32, 1, true)); coneGeometry.translate(0, -unit * 3, 0); coneGeometry.rotateX(Math.PI)
    for (let i = 0; i < BEAMS; i++) {
      const side = i < BEAMS / 2 ? -1 : 1, lane = i % 2
      const material = additive(BEAM_FRAGMENT, { uColor: { value: new T.Color() }, uLevel: { value: 0 } })
      const pivot = new T.Group(); pivot.position.set(c.x + side * unit * (.75 + lane * .95), floorY, c.z - unit * 1.5)
      const cone = new T.Mesh(coneGeometry, material); cone.renderOrder = 4; pivot.add(cone)
      this.beams.push({ pivot, material, side, lane }); this.group.add(pivot)
    }

    // Breakdown spotlight: a visible cone from above and a real light on the model.
    const spotMaterial = additive(BEAM_FRAGMENT, { uColor: { value: new T.Color() }, uLevel: { value: 0 } })
    const spotGeometry = own(new T.ConeGeometry(unit * .7, unit * 4, 32, 1, true)); spotGeometry.translate(0, -unit * 2, 0)
    this.spotCone = new T.Mesh(spotGeometry, spotMaterial); this.spotCone.position.set(c.x, c.y + unit * 2.6, c.z); this.spotCone.renderOrder = 4
    this.group.add(this.spotCone)
    this.spot = new T.SpotLight(0xffffff, 0, unit * 8, Math.PI / 7, .6, 1.5)
    this.spot.position.set(c.x, c.y + unit * 3, c.z); this.spot.target.position.set(c.x, c.y, c.z)
    this.group.add(this.spot, this.spot.target)

    void import('three/examples/jsm/objects/Reflector.js').then(({ Reflector }) => { if (!this.disposed) this.createReflector(Reflector, floorY) }).catch(() => undefined)
  }

  private layoutWall(count: number, floorY: number): void {
    const T = this.T, { center: c, extent } = this.bounds, unit = Math.max(extent, 1e-3), matrix = new T.Matrix4()
    const width = unit * 7
    for (let i = 0; i < WALL_BARS.high; i++) {
      const visible = i < count
      const x = c.x - width / 2 + (count > 1 ? (i / (count - 1)) * width : width / 2)
      matrix.makeTranslation(x, floorY + unit * .1, c.z - unit * 3.2)
      if (!visible) matrix.makeScale(0, 0, 0)
      this.wall.setMatrixAt(i, matrix)
    }
    this.wall.instanceMatrix.needsUpdate = true
    this.wallBars = count
  }

  private createReflector(Reflector: ReflectorClass, floorY: number): void {
    const T = this.T, { center: c, extent } = this.bounds, unit = Math.max(extent, 1e-3)
    const geometry = new T.PlaneGeometry(unit * 16, unit * 12); this.geometries.push(geometry)
    const reflector = new Reflector(geometry, { textureWidth: 1, textureHeight: 1, clipBias: .003, multisample: 0, color: 0x0a0c10, shader: {
      uniforms: { color: { value: new T.Color() }, tDiffuse: { value: null }, textureMatrix: { value: new T.Matrix4() }, uStrength: { value: .5 } },
      vertexShader: REFLECTOR_VERTEX, fragmentShader: REFLECTOR_FRAGMENT,
    } })
    reflector.name = 'StageReflectiveFloor'; reflector.rotation.x = -Math.PI / 2; reflector.position.set(c.x, floorY - unit * .002, c.z)
    const before = reflector.onBeforeRender
    reflector.onBeforeRender = (renderer, scene, camera, geometryArg, material, group) => {
      // On the bridge's RGBA8 fallback the half-float reflection target cannot be rendered to; keep the glossy floor instead.
      if (!renderer.extensions.has('EXT_color_buffer_float')) { reflector.visible = false; return }
      before.call(reflector, renderer, scene, camera, geometryArg, material, group)
    }
    this.reflector = reflector as unknown as NonNullable<typeof this.reflector>
    this.group.add(reflector)
  }

  update(look: Readonly<Cinema2PreviewStageLook>, palette: Readonly<Cinema2PreviewStagePalette>, quality: Cinema2RenderQualityLevel, deltaSec: number, highBand: number): void {
    if (this.disposed) return
    const T = this.T, { a, b } = this.color
    this.time += Math.max(0, Math.min(.25, deltaSec))
    const set = (target: Three.Color, rgb: Rgb, scale = 1) => target.setRGB(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, T.SRGBColorSpace)
    const uniforms = (material: Three.Material) => (material as Three.ShaderMaterial).uniforms

    const bu = uniforms(this.backdrop.material as Three.Material)
    set(bu.uBase!.value as Three.Color, palette.background)
    set(bu.uHorizon!.value as Three.Color, palette.secondary)
    set(bu.uGlow!.value as Three.Color, palette.primary)
    bu.uLevel!.value = look.backdrop

    const hazeCount = HAZE_PLANES[quality] ?? HAZE_PLANES.high
    this.haze.forEach(({ mesh, material }, i) => {
      mesh.visible = i < hazeCount && look.haze > .002
      set(material.uniforms.uColor!.value as Three.Color, i % 2 ? palette.secondary : palette.primary)
      material.uniforms.uLevel!.value = look.haze
      material.uniforms.uTime!.value = this.time
    })

    const bars = WALL_BARS[quality] ?? WALL_BARS.high
    if (bars !== this.wallBars) this.layoutWall(bars, this.floor.position.y + Math.max(this.bounds.extent, 1e-3) * .004)
    this.wall.visible = look.wall + look.wallFlare > .002
    const half = (bars - 1) / 2
    for (let i = 0; i < bars; i++) {
      const fromCentre = half > 0 ? Math.abs(i - half) / half : 0
      const lit = fromCentre <= look.wallFill ? 1 : .18
      const ripple = .55 + .45 * Math.sin(this.time * 1.6 + i * .55 + highBand * 3)
      const level = (look.wall * lit * ripple + look.wallFlare) * .45
      a.setRGB(palette.primary[0], palette.primary[1], palette.primary[2], T.SRGBColorSpace).lerp(b.setRGB(palette.secondary[0], palette.secondary[1], palette.secondary[2], T.SRGBColorSpace), i / Math.max(1, bars - 1))
      this.wall.setColorAt(i, a.multiplyScalar(level))
    }
    if (this.wall.instanceColor) this.wall.instanceColor.needsUpdate = true

    const pu = uniforms(this.pool.material as Three.Material); set(pu.uColor!.value as Three.Color, palette.primary); pu.uLevel!.value = look.pool
    this.pool.visible = look.pool > .002
    const haloMaterial = this.halo.material as Three.MeshBasicMaterial
    set(haloMaterial.color, palette.accent, Math.min(3, look.halo * 1.6)); this.halo.visible = look.halo > .01; this.halo.scale.setScalar(look.haloScale)

    const unit = Math.max(this.bounds.extent, 1e-3)
    this.shockwave.visible = look.shockwave >= 0
    if (look.shockwave >= 0) {
      const p = look.shockwave
      this.shockwave.scale.setScalar(unit * (.6 + 5.2 * p))
      set((this.shockwave.material as Three.MeshBasicMaterial).color, palette.accent, 2.4 * (1 - p) * (1 - p))
    }

    this.beams.forEach(({ pivot, material, side, lane }, i) => {
      const fan = .12 + look.beamSpread * (.35 + .3 * lane)
      pivot.rotation.z = -side * fan + Math.sin(look.beamSweep + i * 1.3) * (.18 + .12 * look.beamSpread)
      pivot.rotation.x = -.12 + Math.sin(look.beamSweep * .7 + i) * .08
      set(material.uniforms.uColor!.value as Three.Color, lane ? palette.secondary : palette.primary)
      material.uniforms.uLevel!.value = look.beams
      pivot.visible = look.beams > .002
    })

    const su = uniforms(this.spotCone.material as Three.Material); set(su.uColor!.value as Three.Color, palette.primary); su.uLevel!.value = look.spot * .8
    this.spotCone.visible = look.spot > .002
    set(this.spot.color, palette.primary); this.spot.intensity = look.spot * 35; this.spot.visible = look.spot > .002

    if (this.reflector) {
      const enabled = quality !== 'low' && look.reflection > .002
      this.reflector.visible = enabled
      const target = this.reflector.getRenderTarget(), size = enabled ? (quality === 'high' ? 1024 : 512) : 1
      if (target.width !== size) target.setSize(size, size)
      const ru = (this.reflector.material as Three.ShaderMaterial).uniforms
      ru.uStrength!.value = look.reflection * .75
    }
  }

  estimateGpuBytes(): number {
    const target = this.reflector?.getRenderTarget()
    return target ? target.width * target.height * 12 : 0
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.wall.dispose()
    this.wallFade.dispose()
    this.spot.dispose()
    this.reflector?.dispose(); this.reflector = null
  }
}
