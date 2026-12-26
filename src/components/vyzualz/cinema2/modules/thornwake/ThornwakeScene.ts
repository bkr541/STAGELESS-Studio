import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { BlackbloomEffects } from '../blackbloom/BlackbloomEffects'
import { BlackbloomForest, type BlackbloomForestLayout } from '../blackbloom/BlackbloomForest'
import { hollowkingTriangles } from '../hollowking/HollowkingGeometry'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import { rootmawCrackTexture } from '../rootmaw/RootmawTextures'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { THORNWAKE_SEED, THORNWAKE_VIEW_KEYS, THORNWAKE_VIEWS, thornwakeGroundHeight } from './ThornwakeDomain'
import type { ThornwakePerformance } from './ThornwakePerformance'
import { ThornwakeRoots } from './ThornwakeRoots'
import { ThornwakeSeed } from './ThornwakeSeed'

/** The wood round the claws: the clearing in front is left to the stones and thorns, and the sky stays open behind the seed. */
export const THORNWAKE_LAYOUT: BlackbloomForestLayout = {
  views: THORNWAKE_VIEW_KEYS.map(key => THORNWAKE_VIEWS[key].position),
  ground: thornwakeGroundHeight,
  clear: (x, z) => !(Math.abs(x) < 6.5 && z > -3.5 && z < 10) && !(Math.abs(x) > 6 && Math.abs(x) < 10.5 && Math.abs(z) < 2.8),
  open: (x, z) => !(z < 0 && Math.abs(x) < 6 && Math.hypot(x, z) < 20),
  frames: [[-11.6, 2.6, 0.9, 1.4, 1], [11.8, 1.6, 3.9, 1.35, 3], [-12.6, -6.5, 2.1, 1.2, 0], [12.4, -7.5, 5.2, 1.15, 2]],
  caps: 16,
}

/** Where the bursts of spores leave the seed. */
const VENTS = [[0, 0.1, 1.5], [0.9, 0.5, 1.1], [-0.9, 0.3, 1.1], [0, -0.7, 1.3]] as const

/** The clearing: forest, claws, seed, air and light, posed each frame from the performance. */
export class ThornwakeScene {
  readonly root: Three.Group
  readonly roots: ThornwakeRoots
  readonly seed: ThornwakeSeed
  readonly forest: BlackbloomForest
  private readonly effects: BlackbloomEffects
  private readonly materials: Record<'bark' | 'soil' | 'thorn' | 'stone' | 'husk' | 'pith' | 'tissue', Three.MeshStandardMaterial>
  private readonly cracks: Three.Texture
  private readonly sky: Three.HemisphereLight
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly edge: Three.DirectionalLight
  private readonly fill: Three.PointLight
  private readonly heart: Three.PointLight
  private readonly spill: Three.PointLight
  private readonly left: Three.PointLight
  private readonly right: Three.PointLight
  private readonly fog: Three.FogExp2
  private readonly colors: Record<'bark' | 'moss' | 'earth' | 'sap' | 'pale', Three.Color>
  private readonly haze: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'thornwake-clearing'
    parent.add(this.root)
    const surface = (map: Three.Texture | null, normal: Three.Texture | null, roughness: number, strength: number, vertexColors = true) => {
      const material = new T.MeshStandardMaterial({ vertexColors, roughness, metalness: 0, map, normalMap: normal })
      material.normalScale.set(strength, strength)
      return material
    }
    this.cracks = rootmawCrackTexture(T)
    this.materials = {
      bark: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.84, 1.6),
      soil: surface(textures?.soilColor ?? null, textures?.soilNormal ?? null, 0.92, 1.3),
      thorn: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.74, 1.4),
      stone: surface(textures?.soilColor ?? null, textures?.soilNormal ?? null, 0.9, 1.5),
      husk: surface(textures?.barkColor ?? null, textures?.barkNormal ?? null, 0.72, 1.7),
      pith: surface(null, textures?.barkNormal ?? null, 0.55, 1, true),
      tissue: surface(null, textures?.barkNormal ?? null, 0.48, 1.4, false),
    }
    this.materials.pith.side = T.DoubleSide
    this.materials.pith.emissiveMap = this.cracks
    this.materials.husk.emissiveMap = this.cracks
    this.materials.tissue.emissiveMap = this.cracks
    this.forest = new BlackbloomForest(library, this.root, this.materials, THORNWAKE_LAYOUT)
    this.roots = new ThornwakeRoots(library, this.root, this.materials, this.cracks, textures)
    this.seed = new ThornwakeSeed(library, this.root, this.materials)
    this.effects = new BlackbloomEffects(library, this.root, { ground: thornwakeGroundHeight, rising: false })

    this.sky = new T.HemisphereLight(0x8fbfa0, 0x140d0a, 0.8)
    // A broad cool green fill from the front; it throws the shadows.
    this.key = new T.DirectionalLight(0xffffff, 1.5)
    this.key.position.set(-9, 14, 13); this.key.target.position.set(0, 2.5, 0)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 3
    Object.assign(this.key.shadow.camera, { left: -15, right: 15, top: 16, bottom: -11, near: 3, far: 52 })
    this.rim = new T.DirectionalLight(0xffffff, 3)
    this.rim.position.set(6, 11, -13)
    this.edge = new T.DirectionalLight(0xffffff, 1.4)
    this.edge.position.set(-13, 6, -7)
    // A faint warm fill for the wood, then what the seed and the sap give off.
    this.fill = new T.PointLight(0xffffff, 26, 30, 1.6)
    this.fill.position.set(5, 3, 11)
    this.heart = new T.PointLight(0xffffff, 20, 15, 1.7)
    this.spill = new T.PointLight(0xffffff, 12, 14, 1.8)
    this.left = new T.PointLight(0xffffff, 8, 9, 1.8)
    this.right = new T.PointLight(0xffffff, 8, 9, 1.8)
    this.root.add(this.sky, this.key, this.key.target, this.rim, this.edge, this.fill, this.heart, this.spill, this.left, this.right)
    this.fog = new T.FogExp2(0x122018, 0.02)
    this.colors = { bark: new T.Color(), moss: new T.Color(), earth: new T.Color(), sap: new T.Color(), pale: new T.Color() }
    this.haze = new T.Color(); this.white = new T.Color(1, 1, 1)
  }

  apply(look: ThornwakePerformance, quality: Cinema2RenderQualityLevel) {
    if (this.disposed) return
    const T = this.library.THREE, { palette, values: v, pose, signals } = look, colors = this.colors
    for (const key of Object.keys(colors) as (keyof typeof colors)[]) {
      const value: Cinema2Color = palette[key]
      colors[key].setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    }
    const open = pose.ribs.reduce((sum, n) => sum + n, 0) / pose.ribs.length
    // The photographed bark and the dark swatches are lifted into the light; the earth swatch warms the wood.
    const { bark, soil, thorn, stone, husk, pith, tissue } = this.materials
    bark.color.copy(colors.bark).lerp(colors.earth, 0.5).multiplyScalar(bark.map ? 15 : 3)
    soil.color.copy(colors.moss).multiplyScalar(soil.map ? 2.3 : 0.5).addScalar(soil.map ? 0.05 : 0)
    thorn.color.copy(colors.earth).multiplyScalar(thorn.map ? 9 : 2)
    stone.color.copy(colors.moss).lerp(this.white, 0.4).multiplyScalar(stone.map ? 0.74 : 0.35)
    husk.color.copy(colors.bark).lerp(colors.earth, 0.66).multiplyScalar(husk.map ? 17 : 3.4)
    husk.emissive.copy(colors.sap).multiplyScalar(pose.glow * 0.1)
    pith.color.copy(colors.earth).lerp(colors.sap, 0.3).multiplyScalar(0.7)
    pith.emissive.copy(colors.sap).multiplyScalar(0.02 + pose.glow * 0.13)
    tissue.color.copy(colors.sap).multiplyScalar(0.22)
    tissue.emissive.copy(colors.sap).lerp(colors.pale, paleness(pose.glow)).multiplyScalar(0.12 + pose.glow * 1.25)
    this.roots.pose(pose, open, colors)
    this.seed.pose(pose.ribs, pose.yaw, pose.lift, pose.pulse)

    const response = v['environment-response']
    this.forest.apply(
      look.time, 0.3 + 0.7 * Math.min(1, signals.sub + signals.energy * 0.5) * response,
      (pose.discharge + pose.pulse * 0.3) * response,
      (0.05 + pose.glow * 0.12 * response) * (0.4 + 0.6 * v.intensity), quality, colors.moss, colors.sap,
    )

    const lit = 0.45 + 0.85 * v.intensity, backlight = v.backlight, flash = look.reducedFlash ? 0.6 : 1
    this.sky.color.copy(colors.moss).lerp(this.white, 0.45)
    this.sky.groundColor.copy(colors.earth)
    this.sky.intensity = 0.85 * lit
    this.key.color.copy(colors.moss).lerp(this.white, 0.7)
    this.key.intensity = 1.5 * lit
    this.rim.color.copy(colors.moss).lerp(this.white, 0.45)
    this.rim.intensity = (1.2 + 3.4 * backlight) * lit
    this.edge.color.copy(colors.sap).lerp(colors.moss, 0.45)
    this.edge.intensity = (0.3 + 1.1 * backlight) * lit
    this.fill.color.copy(colors.earth).lerp(this.white, 0.72)
    this.fill.intensity = 34 * lit

    // What the living things give off lands on the roots, the ground and the trees.
    this.heart.color.copy(colors.sap).lerp(colors.pale, 0.2)
    this.heart.position.set(0, THORNWAKE_SEED.y + pose.lift, 1.9)
    this.heart.intensity = (4 + (pose.glow * 16 + open * 12 + pose.discharge * 40) * flash * response) * lit
    this.heart.distance = 14 + pose.discharge * 18
    this.spill.color.copy(colors.sap)
    this.spill.position.set(0, 1.2, 0.8)
    this.spill.intensity = (2 + (pose.glow * 7 + pose.discharge * 40) * flash * response) * lit
    for (const [light, side] of [[this.right, 1], [this.left, -1]] as const) {
      const strike = Math.max(0, pose.strike[side > 0 ? 3 : 7]!)
      light.color.copy(colors.sap).lerp(colors.pale, 0.3)
      light.position.set(side * (3.2 - strike * 0.9), 6 - strike, 1.8)
      light.intensity = (1 + (pose.sap * 7 + strike * 9) * flash * response) * lit
    }

    this.fog.color.copy(colors.moss).multiplyScalar(0.23)
    this.fog.density = 0.008 + v.fog * 0.033

    this.haze.copy(colors.moss).multiplyScalar(0.85).lerp(this.white, 0.012)
    this.effects.apply({
      time: look.time, mist: v.fog, backlight: 0.25 + backlight * 0.9 + pose.discharge * 0.5, motes: v.motes * (0.55 + 0.45 * Math.min(1, signals.energy + signals.high * 0.5)),
      bursts: look.sparks, origin: (source, out) => { const [x, y, z] = VENTS[source]!; return out.set(x, THORNWAKE_SEED.y + pose.lift + y, z) },
      fog: this.fog.color, violet: this.haze, venom: colors.sap,
    })
  }

  /** The bridge's own renderer: fog and soft shadows are this scene's. */
  prepare(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    scene.fog = this.fog
  }

  /** The claws, seed and their thorns and stones: everything but the forest. */
  heroTriangles() {
    let total = this.roots.triangles()
    this.seed.root.traverse(o => { const mesh = o as Three.Mesh; if (mesh.isMesh) total += hollowkingTriangles(mesh.geometry) })
    return total
  }

  triangles() { return this.forest.triangles() + this.heroTriangles() }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.key.shadow.dispose()
    this.effects.dispose()
    this.seed.dispose()
    this.roots.dispose()
    this.forest.dispose()
    this.cracks.dispose()
    Object.values(this.materials).forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}

/** The hotter the seed, the paler its core. */
const paleness = (glow: number) => Math.min(0.3, 0.02 + glow * 0.14)
