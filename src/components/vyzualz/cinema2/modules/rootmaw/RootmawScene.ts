import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { BlackbloomEffects } from '../blackbloom/BlackbloomEffects'
import { BlackbloomForest, type BlackbloomForestLayout } from '../blackbloom/BlackbloomForest'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ROOTMAW_VIEW_KEYS, ROOTMAW_VIEWS, rootmawGroundHeight, rootmawPitDistance } from './RootmawDomain'
import { RootmawMaw } from './RootmawMaw'
import type { RootmawPerformance } from './RootmawPerformance'

/** The wood round the maw: the floor belongs to the pit, the anchors and the thorn banks, and the sky stays open behind the mouth. */
export const ROOTMAW_LAYOUT: BlackbloomForestLayout = {
  views: ROOTMAW_VIEW_KEYS.map(key => ROOTMAW_VIEWS[key].position),
  ground: rootmawGroundHeight,
  clear: (x, z) => rootmawPitDistance(x, z) > 5
    && !(Math.abs(x) > 4.6 && Math.abs(x) < 8.8 && Math.abs(z) < 2.6)
    && !(z > 3.6 && z < 8.8 && Math.abs(x) < 7.5),
  open: (x, z) => !(z < 0 && Math.abs(x) < 5.5 && Math.hypot(x, z) < 19),
  frames: [[-10.8, 3.5, 0.9, 1.2, 1], [11.4, 0, 3.9, 1.15, 3], [-13.5, -7, 2.1, 1.1, 0]],
  caps: 22,
}

/** Where sparks leave the pit. */
const VENTS = [[-1.6, -0.7, -0.1], [0, -1, -0.6], [1.6, -0.7, -0.1]] as const

/** The clearing: forest, maw, air and light, posed each frame from the performance. */
export class RootmawScene {
  readonly root: Three.Group
  readonly maw: RootmawMaw
  readonly forest: BlackbloomForest
  private readonly effects: BlackbloomEffects
  private readonly materials: Record<'bark' | 'soil' | 'fang' | 'thorn' | 'char', Three.MeshStandardMaterial>
  private readonly sky: Three.HemisphereLight
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly edge: Three.DirectionalLight
  private readonly fill: Three.PointLight
  private readonly mouth: Three.PointLight
  private readonly pit: Three.PointLight
  private readonly spill: Three.PointLight
  private readonly fog: Three.FogExp2
  private readonly colors: Record<'bark' | 'forest' | 'char' | 'sap' | 'wood', Three.Color>
  private readonly haze: Three.Color
  private readonly grey: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'rootmaw-clearing'
    parent.add(this.root)
    const surface = (map: Three.Texture | null, normal: Three.Texture | null, roughness: number, strength: number, vertexColors = true) => {
      const material = new T.MeshStandardMaterial({ vertexColors, roughness, metalness: 0, map, normalMap: normal })
      material.normalScale.set(strength, strength)
      return material
    }
    this.materials = {
      bark: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.84, 1.6),
      soil: surface(textures?.soilColor ?? null, textures?.soilNormal ?? null, 0.92, 1.2),
      fang: surface(null, textures?.barkNormal ?? null, 0.62, 1.3),
      thorn: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.8, 1.5),
      // The wet dark inside of the mouth.
      char: surface(null, textures?.barkNormal ?? null, 0.52, 1.2, false),
    }
    this.forest = new BlackbloomForest(library, this.root, this.materials, ROOTMAW_LAYOUT)
    this.maw = new RootmawMaw(library, this.root, this.materials, textures)
    this.effects = new BlackbloomEffects(library, this.root, { ground: rootmawGroundHeight, rising: true })

    this.sky = new T.HemisphereLight(0x8fb09a, 0x130a08, 0.8)
    // A cool moon key from the front side; it throws the shadows.
    this.key = new T.DirectionalLight(0xffffff, 1.5)
    this.key.position.set(-10, 14, 13); this.key.target.position.set(0, 2.5, 0)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 3
    Object.assign(this.key.shadow.camera, { left: -15, right: 15, top: 16, bottom: -11, near: 3, far: 52 })
    // Teal rim from behind, on both shoulders of the arches.
    this.rim = new T.DirectionalLight(0xffffff, 3)
    this.rim.position.set(7, 11, -13)
    this.edge = new T.DirectionalLight(0xffffff, 1.4)
    this.edge.position.set(-13, 6, -7)
    // A warm low fill for the exposed wood, then the maw's own light: behind the teeth, up out of the pit, and spilling forward.
    this.fill = new T.PointLight(0xffffff, 30, 28, 1.6)
    this.fill.position.set(5.5, 3, 10)
    this.mouth = new T.PointLight(0xffffff, 10, 11, 1.7)
    this.pit = new T.PointLight(0xffffff, 12, 13, 1.8)
    this.spill = new T.PointLight(0xffffff, 8, 16, 1.8)
    this.root.add(this.sky, this.key, this.key.target, this.rim, this.edge, this.fill, this.mouth, this.pit, this.spill)
    this.fog = new T.FogExp2(0x0c1a12, 0.02)
    this.colors = { bark: new T.Color(), forest: new T.Color(), char: new T.Color(), sap: new T.Color(), wood: new T.Color() }
    this.haze = new T.Color(); this.grey = new T.Color(); this.white = new T.Color(1, 1, 1)
  }

  apply(look: RootmawPerformance, quality: Cinema2RenderQualityLevel) {
    if (this.disposed) return
    const T = this.library.THREE, { palette, values: v, pose, signals } = look, colors = this.colors
    for (const key of Object.keys(colors) as (keyof typeof colors)[]) {
      const value: Cinema2Color = palette[key]
      colors[key].setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    }
    // The photographed bark and the dark swatches are lifted into the light.
    const { bark, soil, fang, thorn, char } = this.materials
    bark.color.copy(colors.bark).multiplyScalar(bark.map ? 24 : 4)
    soil.color.setScalar(soil.map ? 0.19 : 0.05)
    // Old ivory-grey wood: the swatch with most of its orange taken out.
    fang.color.copy(colors.wood).lerp(this.grey.setScalar(colors.wood.g * 1.25), 0.62).multiplyScalar(0.92)
    thorn.color.copy(colors.wood).lerp(this.grey.setScalar(colors.wood.g), 0.55).multiplyScalar(thorn.map ? 1.9 : 0.4)
    fang.emissive.copy(colors.sap).multiplyScalar(0.006 + pose.glow * 0.012)
    char.color.copy(colors.char).multiplyScalar(2.6)
    this.maw.pose(pose, look.time, colors)

    const response = v['environment-response']
    this.forest.apply(
      look.time, 0.3 + 0.7 * Math.min(1, signals.sub + signals.energy * 0.5) * response,
      pose.glow * 0.45 * response,
      (0.06 + pose.glow * 0.2 * response) * (0.4 + 0.6 * v.intensity), quality, colors.forest, colors.sap,
    )

    const lit = 0.45 + 0.85 * v.intensity, backlight = v.backlight, flash = look.reducedFlash ? 0.6 : 1
    this.haze.copy(colors.forest).multiplyScalar(2.4).lerp(this.white, 0.03)
    this.sky.color.copy(colors.forest).lerp(this.white, 0.55)
    this.sky.groundColor.copy(colors.char)
    this.sky.intensity = 0.9 * lit
    this.key.color.copy(colors.forest).lerp(this.white, 0.82)
    this.key.intensity = 1.5 * lit
    this.rim.color.copy(colors.forest).lerp(this.white, 0.45)
    this.rim.intensity = (1.2 + 3.6 * backlight) * lit
    this.edge.color.copy(colors.sap).lerp(colors.wood, 0.4)
    this.edge.intensity = (0.3 + 1.2 * backlight) * lit
    this.fill.color.copy(colors.wood).lerp(this.white, 0.75)
    this.fill.intensity = 34 * lit

    // What the maw gives off lands on its own roots, fangs and the floor.
    this.mouth.color.copy(colors.sap)
    this.mouth.position.set(0, 3.6 - pose.sink, -0.7)
    this.mouth.intensity = (2 + pose.glow * 24 * flash) * lit
    this.pit.color.copy(colors.sap)
    this.pit.position.set(0, -1.5, -0.2)
    this.pit.intensity = (4 + pose.glow * 34 * flash * response) * lit
    this.spill.color.copy(colors.sap).lerp(this.white, 0.1)
    this.spill.position.set(0, 2.4 - pose.sink * 0.5, 4.2)
    this.spill.intensity = (1 + pose.glow * 14 * flash * response) * lit

    this.fog.color.copy(colors.forest).multiplyScalar(0.6)
    this.fog.density = 0.008 + v.fog * 0.032

    this.effects.apply({
      time: look.time, mist: v.fog, backlight: 0.25 + backlight * 0.9, motes: v.motes * (0.55 + 0.45 * Math.min(1, signals.energy + signals.high * 0.5)),
      bursts: look.sparks, origin: (source, out) => { const [x, y, z] = VENTS[source]!; return out.set(x, y, z) }, fog: this.fog.color, violet: this.haze, venom: colors.sap,
    })
  }

  /** The bridge's own renderer: fog and soft shadows are this scene's. */
  prepare(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    scene.fog = this.fog
  }

  triangles() { return this.forest.triangles() + this.maw.triangles() }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.key.shadow.dispose()
    this.effects.dispose()
    this.maw.dispose()
    this.forest.dispose()
    Object.values(this.materials).forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
