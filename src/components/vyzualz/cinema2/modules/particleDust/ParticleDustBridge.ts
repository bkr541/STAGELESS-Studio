import type * as Three from 'three'
import type { Cinema2ModuleRandomnessFacet } from '../Cinema2ModuleContracts'
import { Cinema2SayItBridge, type Cinema2SayItDrawState } from '../sayIt/Cinema2SayItBridge'
import { measureObject } from '../three/Cinema2ThreeAssetCache'
import { ParticleDustModel, type ParticleDustModelDependencies } from './ParticleDustModel'
import { CINEMA2_SAY_IT_PATTERN_IDS } from '../sayIt/Cinema2SayItPatternController'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
import { PARTICLE_DUST_GLYPH_MESHES } from './ParticleDustGlyphs'
import { Cinema2ThreeParticleField } from '../three/Cinema2ThreeParticles'
import { Cinema2ElectricStormStrikeGenerator } from '../Cinema2ElectricStormStrikeGenerator'
import { Cinema2ElectricStormThunderController } from '../Cinema2ElectricStormThunder'
import { CINEMA2_DUST_MOTION_GLSL, Cinema2UserModelDustDissolve, cinema2DustSurfaceRank, cinema2GrainSeed, createCinema2DustUniforms } from '../../model/Cinema2UserModelFormDust'
import { PARTICLE_DUST_EXTENT as EXTENT, PARTICLE_DUST_TEXT_SCALE, particleDustCycle, sampleParticleDustSurface } from './ParticleDustDomain'

export interface ParticleDustPerformance {
  content: 'text' | 'model'; model: unknown
  active: boolean; source: string; motion: number; period: number; spread: number; turbulence: number
  density: number; size: number; storm: number; lightning: readonly [number, number, number]
  energy: number; vocal: number; kick: number; snare: number; build: number; drop: number
}

// Parameterize the existing dust field to evaluate both sides of a pattern blend.
// All flow equations remain owned by the shared dust implementation.
const FLOW = CINEMA2_DUST_MOTION_GLSL.replace('c2Pattern, ', '').replace('float grain) {', 'float grain, float c2Pattern) {')
const VERTEX = `${FLOW}
attribute float grain, rank;
uniform float previousPattern, patternMix, pointSize, pixelScale;
varying float alpha, seed;
void main() {
  vec3 a = cinema2DustGrainPosition(position, rank, grain, previousPattern);
  vec3 b = cinema2DustGrainPosition(position, rank, grain, c2Pattern);
  vec4 view = modelViewMatrix * vec4(mix(a, b, patternMix), 1.);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(pointSize * pixelScale * mix(.55, 1.45, grain) / max(.1, -view.z), 1., 15.);
  alpha = smoothstep(rank-.035, rank+.035, c2Release);
  if(c2Release >= .99999) alpha = 1.;
  seed = grain;
}`.replace('uniform float previousPattern', 'uniform float c2Pattern;\nuniform float previousPattern')
const FRAGMENT = `
uniform vec3 dustColor;
uniform float brightness, exactColor;
varying float alpha, seed;
void main() {
  float radius = length(gl_PointCoord-.5)*2.;
  // exactColor (letter grains): a solid core in the chosen color, with no per-grain brightness variation.
  float opacity = alpha * (1.-smoothstep(mix(.1,.55,exactColor),1.,radius));
  if(opacity < .003) discard;
  gl_FragColor = vec4(dustColor * brightness * mix(mix(.65,1.25,seed), 1., exactColor), opacity);
  #include <colorspace_fragment>
}`

type Execution = Parameters<Cinema2SayItBridge['draw']>[0] & {
  camera: NonNullable<Parameters<Cinema2SayItBridge['draw']>[0]['camera']>
  lightingEnvironment: NonNullable<Parameters<Cinema2SayItBridge['draw']>[0]['lightingEnvironment']>
}

/** Scene-content extension of the existing typography bridge; no renderer, camera,
 * framebuffer, musical clock or shader-preparation lifecycle of its own. */
export class Cinema2ParticleDustBridge extends Cinema2SayItBridge {
  private readonly dustUniforms = createCinema2DustUniforms(EXTENT)
  private readonly grainMaterial: Three.ShaderMaterial
  private readonly grains: Three.Points<Three.BufferGeometry, Three.ShaderMaterial>
  private readonly ambient: Cinema2ThreeParticleField
  private readonly strikes: Cinema2ElectricStormStrikeGenerator
  private readonly thunder = new Cinema2ElectricStormThunderController()
  private readonly lightning: Three.LineSegments<Three.BufferGeometry, Three.LineBasicMaterial>
  private readonly flash: Three.PointLight
  private readonly samples = new WeakMap<Three.BufferGeometry, Float32Array>()
  // One dissolve per set of meshes, kept while the other source shows: the renderer keeps a material's first dissolve uniforms.
  private textDissolve: Cinema2UserModelDustDissolve | null = null
  private modelDissolve: Cinema2UserModelDustDissolve | null = null
  private textMeshes = '\0'
  private signature = '\0'
  private previousTime = 0
  private previousSource = ''
  private previousAccent = 0
  private pattern = 0
  private previousPattern = 0
  private patternChangedAt = 0
  private grainCount = 0
  private readonly ambientColor: Three.Color
  private destroyed = false
  readonly model: ParticleDustModel

  constructor(gl: WebGL2RenderingContext, library: Cinema2ThreeLibrary, asset: Readonly<Cinema2ThreeLoadedAsset>,
    private readonly performance: () => Readonly<ParticleDustPerformance>, randomness: Cinema2ModuleRandomnessFacet,
    modelDependencies?: ParticleDustModelDependencies) {
    super(gl, library, asset, PARTICLE_DUST_GLYPH_MESHES)
    const T = library.THREE
    this.ambientColor = new T.Color()
    this.grainMaterial = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { ...this.dustUniforms, c2Pattern: this.dustUniforms.c2Pattern,
        previousPattern: { value: 0 }, patternMix: { value: 1 }, pointSize: { value: .024 }, pixelScale: { value: 1 },
        dustColor: { value: new T.Color() }, brightness: { value: 1 }, exactColor: { value: 1 } },
      transparent: true, depthTest: true, depthWrite: false, blending: T.AdditiveBlending })
    this.grains = new T.Points(new T.BufferGeometry(), this.grainMaterial)
    this.grains.name = 'ParticleDustGlyphGrains'; this.grains.frustumCulled = false
    this.scene.add(this.grains)
    this.model = new ParticleDustModel(library, () => { this.modelDissolve?.dispose(); this.modelDissolve = null; this.signature = '\0' }, modelDependencies)
    this.scene.add(this.model.root)
    this.ambient = new Cinema2ThreeParticleField(T, { count: 1000, center: [0, 0, 0], size: [16, 10, 16],
      pointSize: .018, color: [.12, .24, .32], tint: 'glow', brightness: .32, drift: [.025, .018, -.015], twinkle: .15, reactivity: .3 }, 918)
    this.scene.add(this.ambient.points)
    this.strikes = new Cinema2ElectricStormStrikeGenerator(randomness)
    this.lightning = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x94bcff,
      transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending }))
    this.lightning.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 22 * 2 * 3), 3).setUsage(T.DynamicDrawUsage))
    this.lightning.frustumCulled = false
    this.scene.add(this.lightning)
    this.flash = new T.PointLight(0x94bcff, 0, 26, 1.4)
    this.flash.position.set(-4, 3, -3)
    this.scene.add(this.flash)
  }

  protected override applyState(exec: Execution, draw: Readonly<Cinema2SayItDrawState>, profile: Parameters<Cinema2SayItBridge['draw']>[2]): void {
    const look = this.performance(), T = this.library.THREE
    super.applyState(exec, { ...draw, ledOutlineEnabled: false, materialStyle: 'pearl' }, profile)
    const time = (draw.absoluteBeat ?? 0) / 2
    const reset = look.source !== this.previousSource || time < this.previousTime
    if (reset) { this.strikes.reset(); this.thunder.reset(); this.previousAccent = 0; this.patternChangedAt = time; this.previousPattern = this.pattern }
    const delta = reset ? 0 : Math.max(0, Math.min(.25, time - this.previousTime))
    const nextPattern = CINEMA2_SAY_IT_PATTERN_IDS.indexOf(draw.pattern)
    if (nextPattern !== this.pattern) { this.previousPattern = this.pattern; this.pattern = nextPattern; this.patternChangedAt = time }
    const cycle = particleDustCycle(time * 2, look.period, look.motion, look.active)
    // The Source tab shows either the wordmark or the 3D model, never both.
    const modelContent = look.content === 'model'
    const extent = modelContent ? EXTENT : EXTENT * PARTICLE_DUST_TEXT_SCALE
    if (modelContent) this.model.select(look.model, profile.quality)
    this.model.root.visible = modelContent
    for (const glyph of this.glyphs) glyph.root.visible = !modelContent
    for (const mesh of this.model.meshes) { mesh.castShadow = profile.castShadows; mesh.receiveShadow = profile.castShadows }
    // A model swap, text, layout and animated text transitions change the sample transforms.
    const signature = modelContent ? `model:${this.model.revision}`
      : draw.poses.map(p => `${p.id}:${p.mesh}:${p.position.join(',')}:${p.rotation.join(',')}:${p.scale}`).join('|')
    if (signature !== this.signature) {
      this.signature = signature
      this.scene.updateMatrixWorld(true)
      const dissolve = (meshes: readonly Three.Mesh[]) => new Cinema2UserModelDustDissolve(this.library, this.scene, meshes, new T.Vector3(), extent)
      const textMeshes = draw.poses.map(p => `${p.id}:${p.mesh}`).join('|')
      if (modelContent) {
        if (!this.modelDissolve && this.model.meshes.length) this.modelDissolve = dissolve(this.model.meshes)
      } else if (textMeshes !== this.textMeshes) {
        this.textMeshes = textMeshes
        this.textDissolve?.dispose()
        this.textDissolve = dissolve(this.glyphs.map(g => g.mesh))
      } else this.textDissolve?.refresh()
      const positions: number[] = modelContent ? this.model.sampleSurface() : []
      const point = new T.Vector3()
      const banks = (modelContent ? [] : this.glyphs).map(glyph => {
        let samples = this.samples.get(glyph.mesh.geometry)
        if (!samples) { samples = sampleParticleDustSurface(glyph.mesh.geometry); this.samples.set(glyph.mesh.geometry, samples) }
        glyph.root.updateMatrix()
        return { samples, matrix: glyph.root.matrix }
      })
      // Interleave glyph banks: every density and quality prefix retains the whole phrase.
      for (let i = 0; i < 1024 * 3; i += 3) for (const bank of banks) {
        if (i >= bank.samples.length) continue
        point.fromArray(bank.samples, i).applyMatrix4(bank.matrix)
        positions.push(point.x, point.y, point.z)
      }
      this.grainCount = positions.length / 3
      const rank = new Float32Array(this.grainCount), seed = new Float32Array(this.grainCount)
      for (let i = 0; i < this.grainCount; i++) {
        rank[i] = cinema2DustSurfaceRank(positions[i * 3]! / extent, positions[i * 3 + 1]! / extent, positions[i * 3 + 2]! / extent)
        seed[i] = cinema2GrainSeed(i)
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      geometry.setAttribute('rank', new T.BufferAttribute(rank, 1)); geometry.setAttribute('grain', new T.BufferAttribute(seed, 1))
      this.grains.geometry.dispose(); this.grains.geometry = geometry
    }
    const strength = look.motion
    const spread = Math.min(1, cycle.spread * look.spread * (1 + strength * (look.energy * .12 + look.kick * .08 + look.drop * .25)) * (1 - strength * look.vocal * .22))
    const u = this.dustUniforms
    u.c2Extent.value = extent
    u.c2Release.value = cycle.dissolve; u.c2Spread.value = spread
    u.c2Time.value = time * strength; u.c2Pattern.value = this.pattern
    u.c2Motion.value = strength; u.c2Turbulence.value = Math.min(1, look.turbulence + look.build * strength * .25)
    u.c2Impulse.value = strength * (look.kick * .5 + look.drop * .8)
    // Dust released from the letters is the Letter Color. A 3D model keeps its own materials, so its dust uses the separate dust color.
    const releasedColor = modelContent ? draw.outlineColor : draw.color
    const dissolving = modelContent ? this.modelDissolve : this.textDissolve
    if (dissolving) {
      dissolving.amount.value = cycle.dissolve
      dissolving.edgeColor.value.setRGB(...releasedColor, T.SRGBColorSpace)
      dissolving.edgeStrength.value = .12
    }
    const uniforms = this.grainMaterial.uniforms
    uniforms.previousPattern!.value = this.previousPattern
    const blend = Math.max(0, Math.min(1, (time - this.patternChangedAt) / .8))
    uniforms.patternMix!.value = blend * blend * (3 - 2 * blend)
    uniforms.pointSize!.value = look.size
    const scale = exec.height / (2 * Math.tan(exec.camera.fovDegrees * Math.PI / 360))
    uniforms.pixelScale!.value = scale
    ;(uniforms.dustColor!.value as Three.Color).setRGB(...releasedColor, T.SRGBColorSpace)
    // Over-brightening and additive stacking push a color toward white or another hue, so letter grains use neither.
    uniforms.exactColor!.value = modelContent ? 0 : 1
    uniforms.brightness!.value = modelContent ? 1.6 + strength * (look.energy * .6 + look.drop * .5) : 1
    this.grainMaterial.blending = modelContent ? T.AdditiveBlending : T.NormalBlending
    const tier = profile.quality === 'low' ? .28 : profile.quality === 'medium' ? .55 : 1
    this.grains.geometry.setDrawRange(0, Math.floor(this.grainCount * look.density * tier))
    this.grains.visible = cycle.dissolve > 0 && this.grainCount > 0
    this.ambientColor.setRGB(...draw.outlineColor, T.SRGBColorSpace)
    this.ambient.update(time * .3, profile.quality, look.energy * strength, this.ambientColor, scale)
    this.updateStorm(time, delta, look)
    this.previousTime = time; this.previousSource = look.source
  }

  private updateStorm(time: number, delta: number, look: Readonly<ParticleDustPerformance>): void {
    const accent = Math.max(look.snare, look.drop)
    if (look.active && look.storm > 0 && accent > .2 && this.previousAccent <= .2) {
      this.strikes.request({ tier: look.drop > .2 ? 'hero' : 'medium', power: .65, eventId: `${look.source}:${time}` })
    }
    this.previousAccent = accent
    const frame = this.strikes.update(time, look.active ? look.storm * (.18 + .15 * look.energy * look.motion) : 0)
    for (const strike of frame.started) this.thunder.trigger(strike, { intensity: look.storm * .45, duration: .18, decay: .55 })
    const flash = this.thunder.update(delta).illumination
    this.flash.color.setRGB(...look.lightning, this.library.THREE.SRGBColorSpace)
    this.flash.intensity = look.storm > 0 ? flash * 8 : 0
    const positions = this.lightning.geometry.getAttribute('position') as Three.BufferAttribute
    let vertex = 0
    for (const strike of frame.active) {
      for (let i = 0; i < 22; i++) {
        for (const step of [i, i + 1]) {
          const f = step / 22, jitter = Math.sin(Math.PI * f) * Math.sin(step * 7.1 + strike.seed) * .22
          positions.setXYZ(vertex++, (strike.start.x + (strike.end.x - strike.start.x) * f) * 7 + jitter,
            (strike.start.y + (strike.end.y - strike.start.y) * f) * 4 + jitter, -4.5 + Math.sin(step * 2.3 + strike.seed) * .14)
        }
      }
    }
    positions.needsUpdate = true
    this.lightning.geometry.setDrawRange(0, vertex)
    this.lightning.material.color.copy(this.flash.color)
    this.lightning.material.opacity = look.storm * .45
    this.lightning.visible = look.storm > 0 && vertex > 0
  }

  override estimateGpuBytes(): number {
    return super.estimateGpuBytes() + measureObject(this.model.root).bytes + this.grainCount * 20 + 1000 * 28 + 3 * 22 * 2 * 12
  }
  override dispose(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.textDissolve?.dispose(); this.textDissolve = null
    this.model.dispose(); this.model.root.removeFromParent()
    this.ambient.dispose(); this.grains.geometry.dispose(); this.grainMaterial.dispose()
    this.lightning.geometry.dispose(); this.lightning.material.dispose(); this.flash.dispose()
    this.grains.removeFromParent(); this.ambient.points.removeFromParent(); this.lightning.removeFromParent(); this.flash.removeFromParent()
    super.dispose()
  }
}
