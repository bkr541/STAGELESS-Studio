import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { BLACKBLOOM_HEAD_HEIGHT } from './BlackbloomDomain'
import { BlackbloomEffects } from './BlackbloomEffects'
import { BlackbloomFlower } from './BlackbloomFlower'
import { BlackbloomForest } from './BlackbloomForest'
import type { BlackbloomPerformance } from './BlackbloomPerformance'

/** The clearing: forest, flower, air and light, posed each frame from the performance. */
export class BlackbloomScene {
  readonly root: Three.Group
  readonly flower: BlackbloomFlower
  readonly forest: BlackbloomForest
  private readonly effects: BlackbloomEffects
  private readonly materials: Three.MeshStandardMaterial[]
  private readonly sky: Three.HemisphereLight
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly edge: Three.DirectionalLight
  private readonly mouth: Three.PointLight
  private readonly spill: Three.PointLight
  private readonly ground: Three.PointLight
  private readonly halo: Three.PointLight
  private readonly fog: Three.FogExp2
  private readonly colors: Record<'plum' | 'bark' | 'moss' | 'venom' | 'violet' | 'fang', Three.Color>
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'blackbloom-clearing'
    parent.add(this.root)
    const surface = (map: Three.Texture | null, normal: Three.Texture | null, roughness: number, strength: number) => {
      const material = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0, map, normalMap: normal })
      material.normalScale.set(strength, strength)
      return material
    }
    const bark = surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.84, 1.6)
    const soil = surface(textures?.soilColor ?? null, textures?.soilNormal ?? null, 0.9, 1.2)
    const fang = surface(null, textures?.barkNormal ?? null, 0.46, 0.4)
    this.materials = [bark, soil, fang]
    this.forest = new BlackbloomForest(library, this.root, { bark, soil })
    this.flower = new BlackbloomFlower(library, this.root, { bark, fang })
    this.effects = new BlackbloomEffects(library, this.root)

    this.sky = new T.HemisphereLight(0x8d7ab0, 0x14100a, 0.7)
    // A broad cool green fill from the front side; it throws the shadows.
    this.key = new T.DirectionalLight(0xffffff, 1.5)
    this.key.position.set(-10, 14, 14); this.key.target.position.set(0, 3, 0)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 3
    Object.assign(this.key.shadow.camera, { left: -15, right: 15, top: 17, bottom: -10, near: 3, far: 52 })
    // Violet rim from behind, on both shoulders.
    this.rim = new T.DirectionalLight(0xffffff, 3)
    this.rim.position.set(7, 10, -14)
    this.edge = new T.DirectionalLight(0xffffff, 1.4)
    this.edge.position.set(-13, 6, -7)
    // The flower's own light: inside the mouth, spilling forward, on the floor and behind the petals.
    this.mouth = new T.PointLight(0xffffff, 8, 9, 1.8)
    this.spill = new T.PointLight(0xffffff, 8, 16, 1.8)
    this.ground = new T.PointLight(0xffffff, 6, 14, 1.9)
    this.halo = new T.PointLight(0xffffff, 6, 18, 1.7)
    this.root.add(this.sky, this.key, this.key.target, this.rim, this.edge, this.mouth, this.spill, this.ground, this.halo)
    this.fog = new T.FogExp2(0x120c1c, 0.02)
    this.colors = { plum: new T.Color(), bark: new T.Color(), moss: new T.Color(), venom: new T.Color(), violet: new T.Color(), fang: new T.Color() }
    this.white = new T.Color(1, 1, 1)
  }

  apply(look: BlackbloomPerformance, quality: Cinema2RenderQualityLevel) {
    if (this.disposed) return
    const T = this.library.THREE, { palette, values: v, pose } = look, colors = this.colors
    for (const key of Object.keys(colors) as (keyof typeof colors)[]) {
      const value: Cinema2Color = palette[key]
      colors[key].setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    }
    // The photographed bark and the dark swatches are lifted into the light.
    const [bark, soil, fang] = this.materials as [Three.MeshStandardMaterial, Three.MeshStandardMaterial, Three.MeshStandardMaterial]
    bark.color.copy(colors.bark).multiplyScalar(bark.map ? 24 : 4)
    soil.color.setScalar(soil.map ? 0.36 : 0.08)
    fang.color.copy(colors.fang).multiplyScalar(0.72)
    fang.emissive.copy(colors.venom).multiplyScalar(0.012 + pose.throat * 0.02)

    const response = v['environment-response']
    this.flower.pose(pose, look.time, colors)
    const glow = bloomGlow(look)
    this.forest.apply(
      look.time, 0.3 + 0.7 * Math.min(1, look.signals.sub + look.signals.energy * 0.5) * response,
      (pose.bloom * 1.2 + look.signals.sub * 0.3) * response,
      (0.12 + glow * 0.55 * response) * (0.4 + 0.6 * v.intensity), quality, colors.moss, colors.venom,
    )

    const lit = 0.45 + 0.85 * v.intensity, backlight = v.backlight
    this.sky.color.copy(colors.violet).lerp(this.white, 0.4)
    this.sky.groundColor.copy(colors.moss).multiplyScalar(0.6)
    this.sky.intensity = 0.95 * lit
    this.key.color.copy(colors.moss).lerp(this.white, 0.72)
    this.key.intensity = 1.3 * lit
    this.rim.color.copy(colors.violet).lerp(this.white, 0.35)
    this.rim.intensity = (1.4 + 4 * backlight) * lit
    this.edge.color.copy(colors.venom).lerp(colors.violet, 0.55)
    this.edge.intensity = (0.3 + 1.3 * backlight) * lit

    // What the flower gives off lands on its own petals, its roots and the floor.
    const flash = look.reducedFlash ? 0.5 : 1
    this.mouth.color.copy(colors.venom)
    this.mouth.position.set(0, BLACKBLOOM_HEAD_HEIGHT + pose.lift, 0.55)
    this.mouth.intensity = (1.5 + pose.throat * 8 * flash) * lit
    this.spill.color.copy(colors.venom).lerp(this.white, 0.15)
    this.spill.position.set(0, BLACKBLOOM_HEAD_HEIGHT - 0.6, 4.6)
    this.spill.intensity = (2 + (pose.throat * 5 + pose.bloom * 22) * flash * response) * lit
    this.ground.color.copy(colors.venom)
    this.ground.position.set(0, 0.9, 4.4)
    this.ground.intensity = (1.5 + glow * 9 * response * flash) * lit
    this.halo.color.copy(colors.venom).lerp(colors.violet, 0.4)
    this.halo.position.set(0, BLACKBLOOM_HEAD_HEIGHT + 0.5, -4.5)
    this.halo.intensity = (3 + pose.throat * 5 + pose.bloom * 30 * flash) * (0.4 + backlight) * lit

    this.fog.color.copy(colors.violet).multiplyScalar(0.62)
    this.fog.density = 0.01 + v.fog * 0.034

    this.effects.apply({
      time: look.time, mist: v.fog, backlight: (0.25 + backlight * 0.9) * (1 + pose.bloom * 0.6 * flash), motes: v.motes * (0.55 + 0.45 * Math.min(1, look.signals.energy + look.signals.high * 0.5)),
      bursts: look.bursts, origin: (source, out) => this.flower.tip(source, out), fog: this.fog.color, violet: colors.violet, venom: colors.venom,
    })
  }

  /** The bridge's own renderer: fog and soft shadows are this scene's. */
  prepare(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    scene.fog = this.fog
  }

  triangles() { return this.forest.triangles() + this.flower.triangles() }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.key.shadow.dispose()
    this.effects.dispose()
    this.flower.dispose()
    this.forest.dispose()
    this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}

/** How hard the flower is glowing this frame, 0..1: what its surroundings answer to. */
function bloomGlow(look: BlackbloomPerformance) {
  return Math.min(1, look.pose.throat * 0.55 + look.pose.bloom * 0.6)
}
