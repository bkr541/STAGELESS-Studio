import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { RawrDinosaur } from './RawrDinosaur'
import { RAWR_LOOK_HEIGHT } from './RawrDomain'
import { RawrJungle } from './RawrJungle'
import type { RawrPerformance } from './RawrPerformance'

export interface RawrTemplates {
  /** A skinned-safe clone of the T-Rex, owned by this scene. */
  trex: Three.Object3D
  clip: Three.AnimationClip
  banyan: Three.Object3D
  foliage: Three.Object3D
}

/** The clearing: jungle, T-Rex, lights and fog, posed each frame from the performance and the final camera. */
export class RawrScene {
  readonly root: Three.Group
  readonly jungle: RawrJungle
  readonly dinosaur: RawrDinosaur
  private readonly sun: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly sky: Three.HemisphereLight
  private readonly maw: Three.PointLight
  private readonly fog: Three.FogExp2
  private readonly eye: Three.Vector3
  private readonly target: Three.Vector3
  private readonly up: Three.Vector3
  /** Radians the camera is swayed round its target this frame; the bridge applies it, the T-Rex aims with it. */
  sway = 0
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, templates: RawrTemplates) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'rawr-clearing'
    parent.add(this.root)
    this.eye = new T.Vector3(); this.target = new T.Vector3(); this.up = new T.Vector3(0, 1, 0)
    this.jungle = new RawrJungle(library, this.root, templates.banyan, templates.foliage)
    this.dinosaur = new RawrDinosaur(library, this.root, templates.trex, templates.clip)
    this.sky = new T.HemisphereLight(0xbfd8c4, 0x1a140c, 1.1)
    this.sun = new T.DirectionalLight(0xffffff, 3)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.04
    Object.assign(this.sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 2, far: 70 })
    this.rim = new T.DirectionalLight(0xffffff, 2)
    this.rim.position.set(-12, 9, -16)
    this.maw = new T.PointLight(0xffffff, 0, 14, 2)
    this.root.add(this.sky, this.sun, this.rim, this.maw)
    this.fog = new T.FogExp2(0x000000, 0.016)
  }

  apply(look: RawrPerformance, quality: Cinema2RenderQualityLevel, camera: readonly [number, number, number], lookAt: readonly [number, number, number] = [0, RAWR_LOOK_HEIGHT, 0], sway = 0) {
    if (this.disposed) return
    const T = this.library.THREE, { palette } = look
    const paint = (color: Three.Color, value: Cinema2Color) => color.setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    this.sway = sway
    this.target.set(lookAt[0], lookAt[1], lookAt[2])
    this.eye.set(camera[0], camera[1], camera[2]).sub(this.target).applyAxisAngle(this.up, sway).add(this.target)

    // The ground shakes: the whole world jolts under a still camera.
    const shake = look.shake * 0.22 + look.stomp * 0.035
    this.root.position.set(Math.sin(look.time * 71) * shake, Math.sin(look.time * 93) * shake, 0)

    this.jungle.apply(look, quality)
    this.dinosaur.apply(look, this.eye, this.target)

    const day = look.light === 'day'
    paint(this.sun.color, palette.sun)
    if (day) this.sun.color.lerp(new T.Color(1, 1, 1), 0.6)
    this.sun.position.set(day ? 7 : 16, day ? 24 : 13, day ? 9 : 11)
    this.sun.intensity = (day ? 3.4 : 2.8) * (0.3 + 0.7 * look.intensity) + look.flash * 2
    paint(this.sky.color, palette.haze)
    this.sky.color.lerp(new T.Color(1, 1, 1), day ? 0.75 : 0.55)
    this.sky.intensity = (day ? 1.7 : 1.15) * (0.3 + 0.7 * look.intensity)
    paint(this.rim.color, palette.rim)
    this.rim.intensity = look.rimLight * (1.5 + 3 * Math.min(1, look.heroLight + look.groups[0]! * 0.4))
    paint(this.maw.color, palette.sun)
    this.dinosaur.mouthPosition(this.maw.position)
    this.maw.position.addScaledVector(this.eye.clone().sub(this.maw.position).normalize(), 1.6).sub(this.root.position)
    this.maw.intensity = (look.lunge * 6 + look.flash * 7) * look.intensity

    paint(this.fog.color, palette.haze)
    if (day) this.fog.color.multiplyScalar(1.6)
    this.fog.density = 0.008 + look.mistAmount * 0.011
  }

  /** The bridge's own renderer: fog and shadows are this scene's. */
  prepare(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    scene.fog = this.fog
  }

  triangles() { return this.jungle.triangles() }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.sun.shadow.dispose()
    this.jungle.dispose()
    this.root.removeFromParent()
  }
}
