import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { LilBoyPerformance } from './LilBoyPerformance'

type Rgb = readonly number[]
type Point = readonly [number, number]

const TAU = Math.PI * 2
// Hangar backdrop: neutral grey, lifted behind the mech, darker toward the edges.
const BACKDROP_VERTEX = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
const BACKDROP_FRAGMENT = `uniform vec3 uBase; varying vec3 vDir;
void main(){ float behind = max(0., -vDir.z); vec3 col = uBase * (.45 + 1.0 * pow(behind, 5.) + .25 * smoothstep(.2, -.4, vDir.y) * behind); gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`

/** A regular octagon with flat top and bottom. */
const octagon = (cx: number, cy: number, r: number): Point[] => Array.from({ length: 8 }, (_, i) => [cx + r * Math.cos(Math.PI / 8 + i * Math.PI / 4), cy + r * Math.sin(Math.PI / 8 + i * Math.PI / 4)] as const)
/** The grin's curves: the upper and lower edge of the mouth, rising toward the cheeks. */
const grinTop = (x: number) => -.22 + .15 * (x / .78) ** 2
const grinBottom = (x: number) => -.5 + .22 * (x / .78) ** 2

/** Scene content only: the shared Three bridge owns lighting setup, cameras and the render path. */
export class LilBoyScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly group: Three.Group
  private readonly mech: Three.Group
  private readonly jaw: Three.Group
  private readonly barrels: Three.Group
  private readonly cannons: Three.Group[] = []
  private readonly flames: Three.Group[] = []
  private readonly body: Three.MeshStandardMaterial
  private readonly trim: Three.MeshStandardMaterial
  private readonly panel: Three.MeshStandardMaterial
  private readonly eyes: Three.MeshBasicMaterial
  private readonly flameOuter: Three.MeshBasicMaterial
  private readonly flameInner: Three.MeshBasicMaterial
  private readonly padRing: Three.MeshBasicMaterial
  private readonly backdrop: Three.ShaderMaterial
  private disposed = false

  constructor(lib: Cinema2ThreeLibrary, root: Three.Object3D) {
    const T = this.T = lib.THREE
    this.group = new T.Group(); this.group.name = 'lil-boy'; root.add(this.group)
    // Clay-like faceted surfaces, as in the reference: flat shading shows every chamfer.
    this.body = this.mat(new T.MeshStandardMaterial({ roughness: .55, metalness: .05, flatShading: true }))
    this.trim = this.mat(new T.MeshStandardMaterial({ roughness: .5, metalness: .15, flatShading: true }))
    const cavity = this.mat(new T.MeshStandardMaterial({ color: 0x17191c, roughness: .85, metalness: 0 }))
    this.panel = this.mat(new T.MeshStandardMaterial({ color: 0x202224, emissive: 0xffffff, emissiveIntensity: 2, roughness: .4 }))
    this.eyes = this.mat(new T.MeshBasicMaterial({ toneMapped: false }))
    this.flameOuter = this.mat(new T.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: .82, depthWrite: false }))
    this.flameInner = this.mat(new T.MeshBasicMaterial({ toneMapped: false }))
    this.padRing = this.mat(new T.MeshBasicMaterial({ toneMapped: false }))
    this.backdrop = this.mat(new T.ShaderMaterial({ vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, side: T.BackSide, depthWrite: false, uniforms: { uBase: { value: new T.Color() } } }))
    const backdrop = new T.Mesh(this.geo(new T.SphereGeometry(30, 32, 16)), this.backdrop); backdrop.name = 'lil-boy-backdrop'; backdrop.renderOrder = -100; this.group.add(backdrop)

    const mesh = (geometry: Three.BufferGeometry, material: Three.Material, parent: Three.Object3D, x = 0, y = 0, z = 0, name?: string) => {
      const m = new T.Mesh(this.geo(geometry), material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (name) m.name = name; parent.add(m); return m
    }
    const shape = (outline: readonly Point[], holes: readonly (readonly Point[])[] = []) => {
      const s = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
      for (const hole of holes) s.holes.push(new T.Path(hole.map(([x, y]) => new T.Vector2(x, y))))
      return s
    }
    // Chamfered slabs: one bevel segment gives the reference's faceted edges.
    const slab = (s: Three.Shape, depth: number, bevel: number) => {
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 })
      g.translate(0, 0, -depth / 2); return g
    }
    // Cylinders along +Z (muzzles forward), eight-sided for the faceted look.
    const tube = (radiusFront: number, radiusBack: number, length: number) => { const g = new T.CylinderGeometry(radiusFront, radiusBack, length, 8); g.rotateX(Math.PI / 2); return g }

    this.mech = new T.Group(); this.mech.name = 'lil-boy-mech'; this.group.add(this.mech)

    // Skull: a chamfered slab with octagonal eye sockets and a notched nose, dark inside, eyes that glow from deep in the sockets.
    const skullOutline: Point[] = [[-.78, 1], [.78, 1], [1, .78], [1, -.05], [.88, -.42], [.6, -.62], [-.6, -.62], [-.88, -.42], [-1, -.05], [-1, .78]]
    mesh(slab(shape(skullOutline, [octagon(-.43, .4, .3), octagon(.43, .4, .3), [[-.1, -.14], [.1, -.14], [0, .08]]]), 1.1, .07), this.body, this.mech, 0, 0, 0, 'lil-boy-skull')
    mesh(new T.BoxGeometry(1.7, 1, .06), cavity, this.mech, 0, .3, -.25)
    for (const x of [-.43, .43]) mesh(new T.CircleGeometry(.17, 8), this.eyes, this.mech, x, .4, -.2, 'lil-boy-eye')
    mesh(new T.BoxGeometry(.025, .42, .03), cavity, this.mech, 0, .8, .62)

    // The grin: a dark mouth band following the smile, and a row of chunky teeth that drop open on the chomp.
    const xs = Array.from({ length: 9 }, (_, i) => -.78 + i * .195)
    mesh(slab(shape([...xs.map(x => [x, grinTop(x) + .02] as const), ...[...xs].reverse().map(x => [x, grinBottom(x) - .02] as const)]), .03, 0), cavity, this.mech, 0, 0, .625)
    this.jaw = new T.Group(); this.jaw.name = 'lil-boy-grin'; this.mech.add(this.jaw)
    for (let i = 0; i < 7; i++) {
      const x = -.66 + i * .22, top = grinTop(x), bottom = grinBottom(x)
      const tooth = mesh(new T.BoxGeometry(.19, (top - bottom) * .86, .14), this.body, this.jaw, x, (top + bottom) / 2, .66)
      tooth.rotation.z = Math.atan(.37 * 2 * x / .78 ** 2 / 2)
    }

    // Cap: a chamfered crown over the skull with a band, a top ridge and a little grinning emblem.
    mesh(slab(shape([[-.82, 0], [.82, 0], [.82, .42], [.6, .64], [-.6, .64], [-.82, .42]]), .95, .05), this.body, this.mech, 0, 1.06, 0, 'lil-boy-cap')
    mesh(new T.BoxGeometry(1.78, .14, 1.04), this.trim, this.mech, 0, 1.07)
    mesh(new T.BoxGeometry(.5, .08, .5), this.trim, this.mech, 0, 1.73)
    const emblem = mesh(new T.CylinderGeometry(.17, .17, .05, 8), this.trim, this.mech, 0, 1.4, .53); emblem.rotation.x = Math.PI / 2
    for (const x of [-.06, .06]) mesh(new T.BoxGeometry(.06, .035, .02), cavity, this.mech, x, 1.43, .56)
    mesh(new T.BoxGeometry(.16, .035, .02), cavity, this.mech, 0, 1.35, .56)

    // Side mounts that carry the weapons.
    mesh(new T.BoxGeometry(.44, .34, .72), this.trim, this.mech, -1.18, .62, 0)
    mesh(new T.BoxGeometry(.3, .5, .62), this.body, this.mech, -1.08, .3, 0)
    mesh(new T.BoxGeometry(.44, .3, .72), this.trim, this.mech, 1.18, .66, 0)
    mesh(new T.BoxGeometry(.62, .06, .5), this.body, this.mech, 1.36, .9, -.05).rotation.z = -.25

    // Spinner (the mech's right, screen left): six barrels in a turning cluster, pointing out and toward the camera.
    const spinner = new T.Group(); spinner.position.set(-1.62, .2, .15); spinner.rotation.y = -1; this.mech.add(spinner)
    mesh(tube(.3, .34, .5), this.trim, spinner, 0, 0, -.35)
    this.barrels = new T.Group(); this.barrels.name = 'lil-boy-spinner'; spinner.add(this.barrels)
    mesh(tube(.3, .3, .08), this.trim, this.barrels, 0, 0, -.05)
    mesh(tube(.3, .3, .08), this.trim, this.barrels, 0, 0, .42)
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, x = Math.cos(a) * .17, y = Math.sin(a) * .17
      mesh(tube(.072, .072, .95), this.body, this.barrels, x, y, .2)
      mesh(tube(.092, .092, .08), this.body, this.barrels, x, y, .66)
      mesh(new T.CircleGeometry(.05, 8), cavity, this.barrels, x, y, .701)
    }

    // Twin cannon (screen right): two octagonal tubes on separate slides so each can recoil.
    const cannon = new T.Group(); cannon.position.set(1.62, .25, .15); cannon.rotation.y = 1; this.mech.add(cannon)
    mesh(new T.BoxGeometry(.52, .78, .5), this.trim, cannon, 0, 0, -.18)
    for (const y of [.2, -.2]) {
      const slide = new T.Group(); slide.position.y = y; cannon.add(slide); this.cannons.push(slide)
      mesh(tube(.17, .17, 1), this.body, slide, 0, 0, .35)
      mesh(tube(.195, .195, .1), this.trim, slide, 0, 0, .82)
      mesh(new T.CircleGeometry(.115, 8), cavity, slide, 0, 0, .872)
    }

    // Collar under the grin with stepped light slots on each side and a centre block.
    mesh(slab(shape([[-1.15, -.45], [1.15, -.45], [1.15, -.72], [.85, -.95], [-.85, -.95], [-1.15, -.72]]), .9, .05), this.trim, this.mech, 0, 0, -.12, 'lil-boy-collar')
    for (const side of [-1, 1]) [[.1, .17], [.08, .14], [.06, .11]].forEach(([w, h], i) => mesh(new T.BoxGeometry(w!, h!, .03), this.panel, this.mech, side * (1.0 - i * .15), -.64, .39))
    mesh(new T.BoxGeometry(.44, .4, .62), this.trim, this.mech, 0, -1.02, .02)
    mesh(new T.BoxGeometry(.2, .05, .03), this.panel, this.mech, 0, -.95, .34)

    // Thrusters: a ring, a nozzle and a two-layer flame each; the centre one hangs lowest.
    const flameOuter = new T.ConeGeometry(.24, .8, 8); flameOuter.rotateX(Math.PI); flameOuter.translate(0, -.4, 0); this.geometries.add(flameOuter)
    const flameInner = new T.ConeGeometry(.13, .52, 8); flameInner.rotateX(Math.PI); flameInner.translate(0, -.26, 0); this.geometries.add(flameInner)
    for (const [x, y] of [[-.78, -1.08], [0, -1.28], [.78, -1.08]] as const) {
      mesh(new T.CylinderGeometry(.27, .27, .13, 8), this.trim, this.mech, x, y)
      mesh(new T.CylinderGeometry(.2, .25, .22, 8), this.body, this.mech, x, y - .17)
      const flame = new T.Group(); flame.name = 'lil-boy-flame'; flame.position.set(x, y - .28, 0); this.mech.add(flame); this.flames.push(flame)
      flame.add(new T.Mesh(flameOuter, this.flameOuter), new T.Mesh(flameInner, this.flameInner))
    }

    // Hover pad below: a low disc with a lit ring that pulses on the beat.
    mesh(new T.CylinderGeometry(1.35, 1.45, .1, 48), this.trim, this.group, 0, -2.85, 0, 'lil-boy-pad')
    mesh(new T.TorusGeometry(1.02, .035, 8, 96), this.padRing, this.group, 0, -2.79, 0).rotation.x = Math.PI / 2
  }

  private geo<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.add(geometry); return geometry }
  private mat<M extends Three.Material>(material: M): M { this.materials.add(material); return material }

  apply(performance: LilBoyPerformance, _quality: Cinema2RenderQualityLevel): void {
    if (this.disposed) return
    const T = this.T, pose = performance.pose(), master = performance.n('intensity', .85), t = performance.time
    const set = (color: Three.Color, rgb: Rgb, scale = 1) => color.setRGB(rgb[0]! * scale, rgb[1]! * scale, rgb[2]! * scale, T.SRGBColorSpace)
    set(this.body.color, performance.color('body')); set(this.trim.color, performance.color('trim'))
    set(this.backdrop.uniforms.uBase!.value as Three.Color, performance.color('background'))
    const glow = performance.color('glow'), flame = performance.color('flame')

    this.mech.position.y = pose.lift
    this.mech.rotation.set(0, pose.yaw, pose.roll)
    this.jaw.position.y = -.07 * pose.chomp
    this.barrels.rotation.z = pose.spin
    this.cannons[0]!.position.z = -.2 * pose.recoilUpper
    this.cannons[1]!.position.z = -.2 * pose.recoilLower

    set(this.panel.emissive, glow); this.panel.emissiveIntensity = 2.4 * performance.n('panel-lights', .7) * master * (.75 + .25 * pose.pad)
    set(this.eyes.color, glow, 2.2 * pose.eyes * master)
    set(this.flameOuter.color, flame, 1.5 * master); set(this.flameInner.color, flame, 3 * master)
    this.flames.forEach((group, i) => {
      // Flicker on wall-clock time so the flames stay alive between beats.
      group.scale.set(1 + .05 * Math.sin(t * 23 + i * 2), pose.flame * (1 + .12 * Math.sin(t * 31 + i * 2.3) * Math.sin(t * 17 + i)), 1 + .05 * Math.sin(t * 19 + i))
      group.rotation.y = t * 1.5 + i
    })
    set(this.padRing.color, glow, (.5 + 1.6 * pose.pad) * performance.n('pad-light', .7) * master)
  }

  inspect() {
    return { lift: this.mech.position.y, yaw: this.mech.rotation.y, spin: this.barrels.rotation.z, recoil: this.cannons.map(c => c.position.z), flame: this.flames[0]?.scale.y ?? 0, grin: this.jaw.position.y }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
  }
}
