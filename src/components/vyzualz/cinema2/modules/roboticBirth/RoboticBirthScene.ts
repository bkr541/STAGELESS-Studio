import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ROBOTIC_BIRTH_FINGERS, ROBOTIC_BIRTH_JOINT_SHARE, type RoboticBirthHandPose } from './RoboticBirthDomain'
import type { RoboticBirthPerformance } from './RoboticBirthPerformance'

type Rgb = readonly number[]

interface Hand {
  readonly name: 'upper' | 'lower'
  readonly root: Three.Group
  readonly wrist: Three.Group
  /** Joint groups per finger (index → little, then the thumb), knuckle first. */
  readonly fingers: readonly (readonly Three.Group[])[]
  readonly drum: Three.Group
  readonly glow: Three.MeshStandardMaterial
  readonly rest: Three.Vector3
  readonly direction: Three.Vector3
}

const CORE_RADIUS = .2
const SEGMENTS = [.46, .36, .28] as const
const THUMB_SEGMENTS = [.34, .27, .22] as const

// Segmented shell around the core: rows of short luminous dashes plus a fresnel rim.
const SHELL_VERTEX = 'varying vec3 vLocal; varying vec3 vNormalView; varying vec3 vView; void main(){ vLocal = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.); vNormalView = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }'
const SHELL_FRAGMENT = `uniform vec3 uColor; uniform float uLevel; uniform float uTime; varying vec3 vLocal; varying vec3 vNormalView; varying vec3 vView;
void main(){
  float lat = asin(clamp(vLocal.y, -1., 1.)), lon = atan(vLocal.z, vLocal.x);
  float row = fract(lat * 7. / 3.14159 + .5), cell = fract(lon * 18. / 6.28318 + uTime * .03 + floor(lat * 7. / 3.14159) * .37);
  float dash = smoothstep(.35, .45, row) * smoothstep(.65, .55, row) * smoothstep(.15, .25, cell) * smoothstep(.75, .65, cell);
  float rim = pow(1. - abs(dot(vNormalView, vView)), 2.);
  gl_FragColor = vec4(uColor * (dash * 1.6 + rim * .7) * uLevel, 1.);
}`
// Camera-facing halo with slowly turning rays; billboarded in view space so it never shows an edge.
const HALO_VERTEX = 'uniform float uSize; varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }'
const HALO_FRAGMENT = `uniform vec3 uColor; uniform float uLevel; uniform float uRays; uniform float uTime; varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x);
  float glow = exp(-r * 7.) * 1.6 + exp(-r * 2.4) * .4;
  float rays = (pow(abs(sin(a * 9. + uTime * .25)), 12.) + .7 * pow(abs(sin(a * 14. - uTime * .18 + 1.3)), 24.)) * exp(-r * 2.6) * uRays * 1.6;
  gl_FragColor = vec4(uColor * (glow + rays) * uLevel * smoothstep(1., .7, r), 1.);
}`

// Dark slate studio backdrop: a soft lift behind the core and a vignette toward the edges.
const BACKDROP_VERTEX = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
const BACKDROP_FRAGMENT = `uniform vec3 uBase; uniform vec3 uWarm; uniform float uGlow; varying vec3 vDir;
void main(){ float behind = max(0., -vDir.z); float lift = pow(behind, 6.); vec3 col = uBase * (.55 + 1.1 * lift) + uWarm * pow(behind, 40.) * .06 * uGlow; gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`

/** Scene content only: the shared Three bridge owns lighting setup, cameras and the render path. */
export class RoboticBirthScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly group: Three.Group
  private readonly metal: Three.MeshStandardMaterial
  private readonly dark: Three.MeshStandardMaterial
  private readonly hands: Hand[] = []
  private readonly core: Three.Group
  private readonly coreSphere: Three.Mesh<Three.SphereGeometry, Three.MeshBasicMaterial>
  private readonly shell: Three.ShaderMaterial
  private readonly halo: Three.ShaderMaterial
  private readonly light: Three.PointLight
  private readonly backdrop: Three.ShaderMaterial
  private readonly scratch: { q: Three.Quaternion; m: Three.Matrix4; x: Three.Vector3; y: Three.Vector3; z: Three.Vector3 }
  private disposed = false

  constructor(lib: Cinema2ThreeLibrary, root: Three.Object3D) {
    const T = this.T = lib.THREE
    this.scratch = { q: new T.Quaternion(), m: new T.Matrix4(), x: new T.Vector3(), y: new T.Vector3(), z: new T.Vector3() }
    this.group = new T.Group(); this.group.name = 'robotic-birth'; root.add(this.group)
    this.metal = this.mat(new T.MeshStandardMaterial({ roughness: .3, metalness: .72 }))
    this.dark = this.mat(new T.MeshStandardMaterial({ color: 0x1b1e22, roughness: .42, metalness: .8 }))

    this.backdrop = this.mat(new T.ShaderMaterial({ vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, side: T.BackSide, depthWrite: false,
      uniforms: { uBase: { value: new T.Color() }, uWarm: { value: new T.Color() }, uGlow: { value: 1 } } }))
    const backdrop = new T.Mesh(this.geo(new T.SphereGeometry(30, 32, 16)), this.backdrop); backdrop.name = 'robotic-birth-backdrop'; backdrop.renderOrder = -100; this.group.add(backdrop)

    // Hands cradle the core from above and below: each palm faces the core, the fingers reach past it and curl around it. The upper
    // hand comes in from the right, the lower from the left, so the two read as one turning gesture.
    this.hands.push(this.buildHand('upper', 1, new T.Vector3(-.15, -1, .12), new T.Vector3(-1, 0, .35), .66))
    this.hands.push(this.buildHand('lower', -1, new T.Vector3(.12, 1, -.08), new T.Vector3(.9, .1, .45), .66))

    // Core: a hot sphere, a segmented shell, a camera-facing halo and a warm light that falls on the hands.
    this.core = new T.Group(); this.core.name = 'robotic-birth-core'; this.group.add(this.core)
    this.coreSphere = new T.Mesh(this.geo(new T.SphereGeometry(CORE_RADIUS, 48, 32)), this.mat(new T.MeshBasicMaterial({ toneMapped: false })))
    this.coreSphere.name = 'robotic-birth-core-sphere'; this.core.add(this.coreSphere)
    this.shell = this.mat(new T.ShaderMaterial({ vertexShader: SHELL_VERTEX, fragmentShader: SHELL_FRAGMENT, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uColor: { value: new T.Color() }, uLevel: { value: 1 }, uTime: { value: 0 } } }))
    const shell = new T.Mesh(this.geo(new T.SphereGeometry(CORE_RADIUS * 1.22, 48, 32)), this.shell); shell.name = 'robotic-birth-core-shell'; this.core.add(shell)
    this.halo = this.mat(new T.ShaderMaterial({ vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending,
      uniforms: { uColor: { value: new T.Color() }, uLevel: { value: 1 }, uRays: { value: .6 }, uTime: { value: 0 }, uSize: { value: 1.3 } } }))
    const halo = new T.Mesh(this.geo(new T.PlaneGeometry(1, 1)), this.halo); halo.name = 'robotic-birth-core-halo'; halo.frustumCulled = false; halo.renderOrder = 10; this.core.add(halo)
    this.light = new T.PointLight(0xffc27a, 10, 7, 2); this.light.name = 'robotic-birth-core-light'; this.core.add(this.light)
  }

  private geo<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.add(geometry); return geometry }
  private mat<M extends Three.Material>(material: M): M { this.materials.add(material); return material }

  private buildHand(name: Hand['name'], mirror: 1 | -1, palmFacing: Three.Vector3, reach: Three.Vector3, distance: number): Hand {
    const T = this.T
    const glow = this.mat(new T.MeshStandardMaterial({ color: 0x1a120a, emissive: 0xffa040, emissiveIntensity: 2, roughness: .5, metalness: .2 }))
    const mesh = (geometry: Three.BufferGeometry, material: Three.Material, parent: Three.Object3D, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(this.geo(geometry), material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m
    }
    const across = (m: Three.Mesh) => { m.rotation.z = Math.PI / 2; return m }

    // Local frame: wrist at the origin, fingers along +Y, palm facing +Z, armoured back facing -Z.
    const root = new T.Group(); root.name = `robotic-birth-hand-${name}`; this.group.add(root)
    const wrist = new T.Group(); root.add(wrist)
    mesh(new T.SphereGeometry(.2, 24, 16), this.dark, wrist)
    const wristRing = mesh(new T.TorusGeometry(.215, .022, 8, 40), glow, wrist, 0, .06); wristRing.rotation.x = Math.PI / 2

    // Palm block with a domed dorsal plate, a knuckle bar and three amber status lights on the back.
    mesh(new T.BoxGeometry(.86, .78, .2), this.metal, wrist, 0, .5)
    mesh(new T.SphereGeometry(.5, 32, 16), this.metal, wrist, 0, .52, -.08).scale.set(.9, .82, .2)
    across(mesh(new T.CylinderGeometry(.075, .075, .94, 20), this.dark, wrist, 0, .92))
    for (let i = 0; i < 3; i++) mesh(new T.BoxGeometry(.2, .024, .02), glow, wrist, 0, .36 + i * .1, -.185)
    // Palm-side actuators visible between the fingers' bases.
    for (const x of [-.3, 0, .3]) across(mesh(new T.CylinderGeometry(.04, .04, .14, 12), this.dark, wrist, x, .2, .13))

    const fingers: Three.Group[][] = []
    const finger = (parent: Three.Object3D, lengths: readonly number[], scale: number) => {
      const joints: Three.Group[] = []
      let link: Three.Object3D = parent, previous = 0
      lengths.forEach((raw, j) => {
        const length = raw * scale, joint = new T.Group(); joint.position.y = previous; link.add(joint); joints.push(joint)
        across(mesh(new T.CylinderGeometry(.088, .088, .2, 20), this.dark, joint))
        across(mesh(new T.CylinderGeometry(.05, .05, .214, 16), glow, joint))
        mesh(new T.CapsuleGeometry(.068, Math.max(.01, length - .17), 6, 16), this.metal, joint, 0, length / 2)
        // Dorsal armour plate with a single amber sensor near its end.
        mesh(new T.BoxGeometry(.11, length * .58, .035), this.metal, joint, 0, length * .5, -.066)
        mesh(new T.SphereGeometry(.018, 10, 8), glow, joint, 0, length * .78, -.088)
        if (j === lengths.length - 1) {
          mesh(new T.SphereGeometry(.07, 20, 14), this.dark, joint, 0, length)
          const tip = mesh(new T.TorusGeometry(.045, .011, 6, 24), glow, joint, 0, length + .03); tip.rotation.x = Math.PI / 2
        }
        link = joint; previous = length
      })
      return joints
    }
    for (const { x, length } of ROBOTIC_BIRTH_FINGERS) {
      const base = new T.Group(); base.position.set(x * mirror, .93, 0); base.rotation.z = -x * mirror * .3; wrist.add(base)
      fingers.push(finger(base, SEGMENTS, length))
    }
    // Thumb: from the palm's side, angled out and forward so it opposes the fingers.
    const thumbBase = new T.Group(); thumbBase.position.set(.46 * mirror, .32, .08); thumbBase.rotation.set(.35, 0, -.95 * mirror); wrist.add(thumbBase)
    mesh(new T.SphereGeometry(.1, 16, 12), this.dark, thumbBase)
    fingers.push(finger(thumbBase, THUMB_SEGMENTS, 1))

    // Forearm: tapered sleeve, ribbed rings, an amber band and two pistons, ending in a drum shoulder joint with a field of amber lights.
    mesh(new T.CylinderGeometry(.24, .3, 2.2, 32), this.metal, root, 0, -1.15)
    for (const y of [-.38, -.92, -1.5]) { const ring = mesh(new T.TorusGeometry(.275, .035, 10, 40), this.dark, root, 0, y); ring.rotation.x = Math.PI / 2 }
    const band = mesh(new T.TorusGeometry(.285, .014, 8, 48), glow, root, 0, -.66); band.rotation.x = Math.PI / 2
    for (const side of [-1, 1]) mesh(new T.CylinderGeometry(.035, .035, 1.6, 12), this.dark, root, side * .2, -1.1, .2)
    const drum = new T.Group(); drum.position.y = -2.4; root.add(drum)
    mesh(new T.CylinderGeometry(.66, .66, .44, 48), this.metal, drum)
    mesh(new T.CylinderGeometry(.5, .5, .46, 40), this.dark, drum)
    const dot = this.geo(new T.SphereGeometry(.03, 8, 6)), dots: [number, number][] = []
    for (const [radius, count] of [[.2, 8], [.32, 14], [.44, 20]] as const) for (let i = 0; i < count; i++) dots.push([radius, i / count * Math.PI * 2])
    const lights = new T.InstancedMesh(dot, glow, dots.length), place = new T.Object3D()
    dots.forEach(([radius, angle], i) => { place.position.set(Math.cos(angle) * radius, .235, Math.sin(angle) * radius); place.updateMatrix(); lights.setMatrixAt(i, place.matrix) })
    drum.add(lights)

    // Orientation: the palm (+Z) faces the core from `distance` away, the fingers (+Y) reach along `reach` (made perpendicular to the palm).
    const z = palmFacing.clone().normalize()
    const y = reach.clone().addScaledVector(z, -reach.dot(z)).normalize()
    const x = new T.Vector3().crossVectors(y, z).normalize()
    root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
    // The palm's centre (local y = .5) sits on the line from the core against the palm's facing.
    const rest = z.clone().multiplyScalar(-distance).addScaledVector(y, -.5)
    root.position.copy(rest)
    return { name, root, wrist, fingers, drum, glow, rest, direction: z }
  }

  apply(performance: RoboticBirthPerformance, _quality: Cinema2RenderQualityLevel): void {
    if (this.disposed) return
    const T = this.T, pose = performance.pose(), master = performance.n('intensity', .85)
    const set = (color: Three.Color, rgb: Rgb, scale = 1) => color.setRGB(rgb[0]! * scale, rgb[1]! * scale, rgb[2]! * scale, T.SRGBColorSpace)
    set(this.metal.color, performance.color('metal'))
    set(this.backdrop.uniforms.uBase!.value as Three.Color, performance.color('background'))
    set(this.backdrop.uniforms.uWarm!.value as Three.Color, performance.color('core'))
    const joints = performance.color('joints'), coreColor = performance.color('core')
    const jointLevel = performance.n('joint-lights', .7) * master
    this.hands.forEach((hand, i) => {
      this.pose(hand, i === 0 ? pose.upper : pose.lower)
      set(hand.glow.emissive, joints)
      // The two hands' lights breathe in opposite phase.
      hand.glow.emissiveIntensity = 3.2 * jointLevel * (i === 0 ? pose.jointGlow : 1.55 - pose.jointGlow * .55)
      hand.drum.rotation.y = performance.time * (i === 0 ? .22 : -.18)
    })
    const glow = pose.coreGlow * master
    this.core.scale.setScalar(performance.n('core-size', 1, .6, 1.5) * pose.coreScale)
    set(this.coreSphere.material.color, coreColor, 2.4 * glow)
    set(this.shell.uniforms.uColor!.value as Three.Color, coreColor)
    this.shell.uniforms.uLevel!.value = .9 * glow
    this.shell.uniforms.uTime!.value = performance.phase
    this.core.rotation.y = performance.time * .15
    set(this.halo.uniforms.uColor!.value as Three.Color, coreColor)
    this.halo.uniforms.uLevel!.value = performance.n('core-light', .8) * glow
    this.halo.uniforms.uRays!.value = performance.n('core-rays', .6)
    this.halo.uniforms.uTime!.value = performance.time
    set(this.light.color, coreColor)
    this.light.intensity = 14 * performance.n('core-light', .8) * glow
  }

  private pose(hand: Hand, pose: RoboticBirthHandPose): void {
    hand.root.position.copy(hand.rest).addScaledVector(hand.direction, pose.advance)
    hand.wrist.rotation.set(pose.wristBend, pose.wristRoll, 0)
    hand.fingers.forEach((joints, f) => joints.forEach((joint, j) => { joint.rotation.x = (pose.curls[f] ?? 0) * ROBOTIC_BIRTH_JOINT_SHARE[j]! }))
  }

  inspect() {
    const world = new this.T.Vector3()
    return {
      hands: this.hands.map(hand => ({ name: hand.name, wrist: hand.root.position.toArray(), tip: hand.fingers[1]!.at(-1)!.getWorldPosition(world).toArray(), curl: hand.fingers[1]![0]!.rotation.x })),
      coreScale: this.core.scale.x, coreLight: this.light.intensity,
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.light.dispose()
  }
}
