import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { HollowkingEffects } from './HollowkingEffects'
import { HollowkingEntity } from './HollowkingEntity'
import { HollowkingForest } from './HollowkingForest'
import type { HollowkingPerformance } from './HollowkingPerformance'

export interface HollowkingTextures {
  barkColor: Three.Texture
  barkNormal: Three.Texture
  soilColor: Three.Texture
  soilNormal: Three.Texture
}

/** The clearing: forest, creature, air and light, posed each frame from the performance. */
export class HollowkingScene {
  readonly root: Three.Group
  readonly entity: HollowkingEntity
  readonly forest: HollowkingForest
  private readonly effects: HollowkingEffects
  private readonly materials: Three.Material[]
  private readonly sky: Three.HemisphereLight
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly edge: Three.DirectionalLight
  private readonly heart: Three.PointLight
  private readonly gaze: Three.PointLight
  private readonly hearth: Three.PointLight
  private readonly strike: Three.PointLight
  private readonly fog: Three.FogExp2
  private readonly colors: Record<'ember' | 'moon' | 'forest' | 'bark' | 'splinter', Three.Color>
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'hollowking-clearing'
    parent.add(this.root)
    const surface = (map: Three.Texture | null, normal: Three.Texture | null, roughness: number, strength: number) => {
      const material = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0, map, normalMap: normal })
      material.normalScale.set(strength, strength)
      return material
    }
    const bark = surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.86, 1.5)
    const pale = surface(null, textures?.barkNormal ?? null, 0.48, 0.45)
    const moss = surface(null, null, 0.9, 1); moss.color.set(0x2c3b22); moss.side = T.DoubleSide
    const soil = surface(textures?.soilColor ?? null, textures?.soilNormal ?? null, 0.93, 1.1)
    this.materials = [bark, pale, moss, soil]
    this.forest = new HollowkingForest(library, this.root, { bark, soil })
    this.entity = new HollowkingEntity(library, this.root, { bark, pale, moss })
    this.effects = new HollowkingEffects(library, this.root, bark)

    this.sky = new T.HemisphereLight(0x8fc4b0, 0x2a1b0e, 0.6)
    // Cool key from the front left; it throws the shadows.
    this.key = new T.DirectionalLight(0xffffff, 1.6)
    this.key.position.set(-11, 15, 13); this.key.target.position.set(0, 3, 0)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 3
    Object.assign(this.key.shadow.camera, { left: -16, right: 16, top: 17, bottom: -11, near: 3, far: 55 })
    // Moonlight from behind outlines the crown and shoulders.
    this.rim = new T.DirectionalLight(0xffffff, 3)
    this.rim.position.set(6, 11, -15)
    this.edge = new T.DirectionalLight(0xffffff, 1.2)
    this.edge.position.set(-14, 5, -8)
    this.heart = new T.PointLight(0xffffff, 6, 11, 1.8)
    this.gaze = new T.PointLight(0xffffff, 3, 7, 2)
    this.hearth = new T.PointLight(0xffffff, 8, 14, 2)
    this.hearth.position.set(0, 0.7, 4.2)
    this.strike = new T.PointLight(0xffffff, 0, 16, 1.8)
    this.root.add(this.sky, this.key, this.key.target, this.rim, this.edge, this.heart, this.gaze, this.hearth, this.strike)
    this.fog = new T.FogExp2(0x0a1612, 0.022)
    this.colors = { ember: new T.Color(), moon: new T.Color(), forest: new T.Color(), bark: new T.Color(), splinter: new T.Color() }
  }

  apply(look: HollowkingPerformance, quality: Cinema2RenderQualityLevel) {
    if (this.disposed) return
    const T = this.library.THREE, { palette, values: v, pose } = look, colors = this.colors
    const paint = (color: Three.Color, value: Cinema2Color) => color.setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    paint(colors.ember, palette.ember); paint(colors.moon, palette.moon); paint(colors.forest, palette.forest)
    paint(colors.bark, palette.bark); paint(colors.splinter, palette.splinter)
    // The photographed bark is very dark: the tint lifts it into the light.
    const [bark, pale, , soil] = this.materials as [Three.MeshStandardMaterial, Three.MeshStandardMaterial, Three.MeshStandardMaterial, Three.MeshStandardMaterial]
    bark.color.copy(colors.bark).multiplyScalar(bark.map ? 5.2 : 0.6)
    pale.color.copy(colors.splinter).multiplyScalar(0.8)
    pale.emissive.copy(colors.ember).multiplyScalar(0.025 + pose.eyes * 0.012)
    soil.color.setScalar(soil.map ? 0.72 : 0.15)

    const response = v['environment-response']
    this.entity.pose(pose, look.time, colors)
    this.forest.apply(look.time, 0.35 + 0.65 * Math.min(1, look.signals.sub + look.signals.energy * 0.5) * response, look.impacts, quality, colors.forest)

    const lit = 0.35 + 0.65 * v.intensity, moonlight = v.moonlight
    this.sky.color.copy(colors.moon).lerp(new T.Color(1, 1, 1), 0.3)
    this.sky.groundColor.copy(colors.forest).multiplyScalar(0.35)
    this.sky.intensity = 0.85 * lit
    this.key.color.copy(colors.moon).lerp(new T.Color(1, 0.96, 0.9), 0.55)
    this.key.intensity = 1.9 * lit
    this.rim.color.copy(colors.moon)
    this.rim.intensity = (1.5 + 4.5 * moonlight) * lit
    this.edge.color.copy(colors.moon).lerp(colors.forest, 0.4)
    this.edge.intensity = (0.4 + 1.6 * moonlight) * lit

    // Light from inside the creature spills onto its own bark, the roots and the floor.
    const front = pose.advance
    this.heart.color.copy(colors.ember)
    this.heart.position.set(0, 5.0 + pose.rise, 3.0 + front + pose.lean * 3.4)
    this.heart.intensity = (3.5 + pose.eyes * 3 + pose.jaw * 9) * lit
    this.gaze.color.copy(colors.ember)
    this.gaze.position.set(0, 6.4 + pose.rise, 2.6 + front + pose.lean * 4)
    this.gaze.intensity = (0.6 + pose.eyes * 2.1) * lit
    this.hearth.color.copy(colors.ember)
    this.hearth.position.z = 4.2 + front
    this.hearth.intensity = (2 + pose.veins * 8 * response) * lit
    const hit = look.impacts[0]
    this.strike.color.copy(colors.ember)
    if (hit) this.strike.position.set(hit.x, 0.8, hit.z)
    this.strike.intensity = hit ? Math.max(0, 1 - hit.age / 0.45) ** 2 * hit.strength * 24 * response * (look.reducedFlash ? 0.4 : 1) * (hit.strength < 0.3 ? 0 : 1) : 0

    this.fog.color.copy(colors.forest).lerp(colors.moon, 0.45).multiplyScalar(0.24)
    this.fog.density = 0.012 + v.fog * 0.036

    this.effects.apply({
      time: look.time, mist: v.fog, moonGlow: 0.3 + moonlight * 0.9, shafts: moonlight, embers: v.embers * (0.55 + 0.45 * Math.min(1, look.signals.energy + look.signals.high * 0.5)),
      emberRise: look.emberRise, impacts: look.impacts, debris: response, moon: colors.moon, ember: colors.ember, forest: colors.forest, fog: this.fog.color,
    })
  }

  /** The bridge's own renderer: fog and soft shadows are this scene's. */
  prepare(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    scene.fog = this.fog
  }

  triangles() { return this.forest.triangles() + this.entity.triangles() }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.key.shadow.dispose()
    this.effects.dispose()
    this.entity.dispose()
    this.forest.dispose()
    this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
