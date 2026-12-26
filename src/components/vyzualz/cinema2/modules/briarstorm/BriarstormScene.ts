import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { BlackbloomEffects } from '../blackbloom/BlackbloomEffects'
import { BlackbloomForest, type BlackbloomForestLayout } from '../blackbloom/BlackbloomForest'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import { rootmawCrackTexture } from '../rootmaw/RootmawTextures'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { BRIARSTORM_VIEW_KEYS, BRIARSTORM_VIEWS, briarstormGroundHeight } from './BriarstormDomain'
import type { BriarstormPerformance } from './BriarstormPerformance'
import { BriarstormVines } from './BriarstormVines'

/** The wood round the tangle: the clearing stays open for the vines, and the far forest shows between them. */
export const BRIARSTORM_LAYOUT: BlackbloomForestLayout = {
  views: BRIARSTORM_VIEW_KEYS.map(key => BRIARSTORM_VIEWS[key].position),
  ground: briarstormGroundHeight,
  clear: (x, z) => !(Math.abs(x) < 7 && z > -4 && z < 10) && !(Math.abs(x) >= 7 && Math.abs(x) < 10.5 && z > -5 && z < 6),
  open: (x, z) => !(z < 2 && Math.abs(x) < 11 && Math.hypot(x, z) < 14),
  frames: [[-12.5, 4.5, 0.9, 1.35, 1], [12.8, 1.5, 3.9, 1.3, 3], [-13.5, -6.5, 2.1, 1.2, 0], [13.2, -8, 5.2, 1.15, 2], [-5.5, -15, 1.3, 1, 4], [7, -16.5, 4.4, 1.05, 1]],
  caps: 14,
  litter: false,
}

/** Where bursts of spores are thrown from, one per vine group. */
const VENTS = [[2.8, 5.2, 4.6], [-1.8, 2.4, 5.6], [2.4, 5.4, 1.4], [-2.2, 5.6, 1.2], [2.8, 7.1, -1.9], [-2.8, 6.8, -2.3]] as const

/** The clearing: forest, vines, air and light, posed each frame from the performance. */
export class BriarstormScene {
  readonly root: Three.Group
  readonly vines: BriarstormVines
  readonly forest: BlackbloomForest
  private readonly effects: BlackbloomEffects
  private readonly materials: Record<'bark' | 'soil' | 'thorn', Three.MeshStandardMaterial>
  private readonly cracks: Three.Texture
  private readonly sky: Three.HemisphereLight
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly edge: Three.DirectionalLight
  private readonly fill: Three.PointLight
  private readonly heart: Three.PointLight
  private readonly spill: Three.PointLight
  private readonly ember: Three.PointLight
  private readonly fog: Three.FogExp2
  private readonly colors: Record<'bark' | 'forest' | 'violet' | 'magenta' | 'spore', Three.Color>
  private readonly haze: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'briarstorm-clearing'
    parent.add(this.root)
    const surface = (map: Three.Texture | null, normal: Three.Texture | null, roughness: number, strength: number) => {
      const material = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0, map, normalMap: normal })
      material.normalScale.set(strength, strength)
      return material
    }
    this.cracks = rootmawCrackTexture(T)
    this.materials = {
      bark: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.82, 1.6),
      soil: surface(textures?.soilColor ?? null, textures?.soilNormal ?? null, 0.9, 1.3),
      thorn: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.6, 1.2),
    }
    this.forest = new BlackbloomForest(library, this.root, this.materials, BRIARSTORM_LAYOUT)
    this.vines = new BriarstormVines(library, this.root, this.materials, this.cracks, textures)
    this.effects = new BlackbloomEffects(library, this.root, { ground: briarstormGroundHeight, rising: false })

    this.sky = new T.HemisphereLight(0x8c8fd0, 0x10140c, 0.8)
    // A broad cool fill from the front-left; it throws the shadows.
    this.key = new T.DirectionalLight(0xffffff, 1.5)
    this.key.position.set(-11, 14, 13); this.key.target.position.set(0, 2.5, 0)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 3
    Object.assign(this.key.shadow.camera, { left: -16, right: 16, top: 17, bottom: -11, near: 3, far: 54 })
    // Magenta rim from the right and behind, as in the reference.
    this.rim = new T.DirectionalLight(0xffffff, 3)
    this.rim.position.set(13, 7, -6)
    this.edge = new T.DirectionalLight(0xffffff, 1.4)
    this.edge.position.set(-6, 12, -13)
    this.fill = new T.PointLight(0xffffff, 20, 30, 1.6)
    this.fill.position.set(-4, 3, 12)
    // What the sap gives off, down among the strands, and a magenta source low on the right.
    this.heart = new T.PointLight(0xffffff, 20, 16, 1.7)
    this.spill = new T.PointLight(0xffffff, 10, 13, 1.8)
    this.ember = new T.PointLight(0xffffff, 16, 16, 1.7)
    this.root.add(this.sky, this.key, this.key.target, this.rim, this.edge, this.fill, this.heart, this.spill, this.ember)
    this.fog = new T.FogExp2(0x22243c, 0.02)
    this.colors = { bark: new T.Color(), forest: new T.Color(), violet: new T.Color(), magenta: new T.Color(), spore: new T.Color() }
    this.haze = new T.Color(); this.white = new T.Color(1, 1, 1)
  }

  apply(look: BriarstormPerformance, quality: Cinema2RenderQualityLevel) {
    if (this.disposed) return
    const T = this.library.THREE, { palette, values: v, pose, signals } = look, colors = this.colors
    for (const key of Object.keys(colors) as (keyof typeof colors)[]) {
      const value: Cinema2Color = palette[key]
      colors[key].setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    }
    // The photographed bark and the dark swatches are lifted into the light.
    const { bark, soil, thorn } = this.materials
    bark.color.copy(colors.bark).lerp(colors.forest, 0.45).multiplyScalar(bark.map ? 18 : 3)
    soil.color.copy(colors.forest).multiplyScalar(soil.map ? 4 : 0.8).addScalar(soil.map ? 0.012 : 0)
    thorn.color.copy(colors.bark).lerp(colors.forest, 0.3).multiplyScalar(thorn.map ? 24 : 4)
    this.vines.pose(pose, colors)

    const response = v['environment-response']
    this.forest.apply(
      look.time, 0.3 + 0.7 * Math.min(1, signals.sub + signals.energy * 0.5) * response,
      pose.glow * 0.3 * response,
      (0.05 + pose.glow * 0.12 * response) * (0.4 + 0.6 * v.intensity), quality, colors.forest, colors.violet,
    )

    const lit = 0.45 + 0.85 * v.intensity, backlight = v.backlight, flash = look.reducedFlash ? 0.6 : 1
    this.sky.color.copy(colors.violet).lerp(this.white, 0.5)
    this.sky.groundColor.copy(colors.forest)
    this.sky.intensity = 0.75 * lit
    this.key.color.copy(colors.forest).lerp(this.white, 0.8)
    this.key.intensity = 1.65 * lit
    this.rim.color.copy(colors.magenta).lerp(this.white, 0.12)
    this.rim.intensity = (1.3 + 4 * backlight) * lit
    this.edge.color.copy(colors.violet).lerp(this.white, 0.4)
    this.edge.intensity = (0.6 + 1.8 * backlight) * lit
    this.fill.color.copy(colors.violet).lerp(this.white, 0.7)
    this.fill.intensity = 20 * lit

    this.heart.color.copy(colors.violet).lerp(colors.spore, 0.25)
    this.heart.position.set(0, 4.2, 2.4)
    this.heart.intensity = (3 + pose.glow * 30 * flash * response) * lit
    this.spill.color.copy(colors.violet)
    this.spill.position.set(-2.5, 1.2, 4.5)
    this.spill.intensity = (1 + pose.sap * 12 * flash * response) * lit
    this.ember.color.copy(colors.magenta)
    this.ember.position.set(9.5, 1.8, 6.5)
    this.ember.intensity = (2 + pose.glow * 9 * flash * response) * lit

    // Blue-violet mist over a dark green floor.
    this.fog.color.copy(colors.forest).multiplyScalar(0.5).add(this.haze.copy(colors.violet).multiplyScalar(0.048))
    this.fog.density = 0.008 + v.fog * 0.033
    this.haze.copy(colors.violet).multiplyScalar(0.085).add(colors.forest)

    this.effects.apply({
      time: look.time, mist: v.fog * (look.pattern === 'drift' ? 1.3 : 1), backlight: 0.25 + backlight * 0.9, motes: v.motes * 0.7,
      bursts: look.sparks, origin: (source, out) => { const [x, y, z] = VENTS[source]!; return out.set(x, y, z) },
      fog: this.fog.color, violet: this.haze, venom: colors.spore,
    })
  }

  /** The bridge's own renderer: fog and soft shadows are this scene's. */
  prepare(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    scene.fog = this.fog
  }

  triangles() { return this.forest.triangles() + this.vines.triangles() }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.key.shadow.dispose()
    this.effects.dispose()
    this.vines.dispose()
    this.forest.dispose()
    this.cracks.dispose()
    Object.values(this.materials).forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
