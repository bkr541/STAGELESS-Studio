import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { RoboticBirthHandPose } from './RoboticBirthDomain'
import type { RoboticBirthPerformance } from './RoboticBirthPerformance'

type Rgb = readonly number[]

interface Hand {
  readonly name: 'upper' | 'lower'
  /** At the palm centre: hover, reach and wrist motion happen here. */
  readonly pivot: Three.Group
  /** Joints of the shipped hand (`finger-<f>-joint-<j>`): f 0 thumb, 1 index … 4 little; j 0 knuckle … 3 tip. */
  readonly joints: readonly (readonly Three.Object3D[])[]
  readonly rest: Three.Vector3
  readonly facing: Three.Vector3
}

/** Core radius in world units. */
const CORE_RADIUS = .24
/** World units per model unit: the shipped prosthetic is 2 units from elbow to fingertip. */
const HAND_SCALE = 1.7
/** Palm centre in the shipped hand's palm space (fingers along +Z, palm facing -Y). */
const PALM_CENTRE = [.02, 0, .2] as const
/** Share of a finger's curl change taken by each joint (knuckle → tip), and the curl the shipped rest pose already shows. */
const FINGER_SHARE = [.3, .5, .6, .5] as const
const THUMB_SHARE = [.35, .5, .5] as const
const REST_CURL = .76
/** A cupping curl added on top of the shipped (nearly straight) rest pose, per joint, so the fingers cradle the core at rest. */
const FINGER_CUP = [.2, .35, .4, .3] as const
const THUMB_CUP = [.15, .25, .25] as const
/** Pose order is index, middle, ring, little, thumb; the shipped hand numbers the thumb 0. */
const POSE_TO_FINGER = [1, 2, 3, 4, 0] as const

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


/**
 * Scene content only: the shared Three bridge owns lighting setup, cameras and the render path. The hands are clones of the shipped
 * "Etherium Hand Prosthetic" (cinema2-robotic-birth-hand); their geometry and textures belong to the asset lease, and this scene only
 * moves their joint nodes and swaps in its own glowing copy of the gold material.
 */
export class RoboticBirthScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly group: Three.Group
  private readonly hands: Hand[] = []
  private readonly gold: Three.MeshStandardMaterial[] = []
  private readonly core: Three.Group
  private readonly coreSphere: Three.Mesh<Three.SphereGeometry, Three.MeshBasicMaterial>
  private readonly shell: Three.ShaderMaterial
  private readonly halo: Three.ShaderMaterial
  private readonly light: Three.PointLight
  private readonly backdrop: Three.ShaderMaterial
  private disposed = false

  constructor(lib: Cinema2ThreeLibrary, root: Three.Object3D, template: Three.Object3D) {
    const T = this.T = lib.THREE
    this.group = new T.Group(); this.group.name = 'robotic-birth'; root.add(this.group)
    this.backdrop = this.mat(new T.ShaderMaterial({ vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, side: T.BackSide, depthWrite: false,
      uniforms: { uBase: { value: new T.Color() }, uWarm: { value: new T.Color() }, uGlow: { value: 1 } } }))
    const backdrop = new T.Mesh(this.geo(new T.SphereGeometry(30, 32, 16)), this.backdrop); backdrop.name = 'robotic-birth-backdrop'; backdrop.renderOrder = -100; this.group.add(backdrop)

    // Hands cradle the core on a diagonal: the upper hand descends from the top right, the lower (a mirrored copy) rises from the bottom
    // left, so the two read as one turning gesture. Each palm faces the core and tilts toward the camera to show the cupped fingers.
    this.hands.push(this.buildHand(template, 'upper', 1, new T.Vector3(-.4, -1, .45), new T.Vector3(-1, -.5, .25), .6))
    this.hands.push(this.buildHand(template, 'lower', -1, new T.Vector3(.4, 1, .4), new T.Vector3(.85, .55, .3), .6))

    // Core: a hot sphere, a segmented shell, a camera-facing halo and a warm light that falls on the hands.
    this.core = new T.Group(); this.core.name = 'robotic-birth-core'; this.group.add(this.core)
    this.coreSphere = new T.Mesh(this.geo(new T.SphereGeometry(CORE_RADIUS, 48, 32)), this.mat(new T.MeshBasicMaterial({ toneMapped: false })))
    this.coreSphere.name = 'robotic-birth-core-sphere'; this.core.add(this.coreSphere)
    this.shell = this.mat(new T.ShaderMaterial({ vertexShader: SHELL_VERTEX, fragmentShader: SHELL_FRAGMENT, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uColor: { value: new T.Color() }, uLevel: { value: 1 }, uTime: { value: 0 } } }))
    const shell = new T.Mesh(this.geo(new T.SphereGeometry(CORE_RADIUS * 1.22, 48, 32)), this.shell); shell.name = 'robotic-birth-core-shell'; this.core.add(shell)
    this.halo = this.mat(new T.ShaderMaterial({ vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending,
      uniforms: { uColor: { value: new T.Color() }, uLevel: { value: 1 }, uRays: { value: .6 }, uTime: { value: 0 }, uSize: { value: 1.5 } } }))
    const halo = new T.Mesh(this.geo(new T.PlaneGeometry(1, 1)), this.halo); halo.name = 'robotic-birth-core-halo'; halo.frustumCulled = false; halo.renderOrder = 10; this.core.add(halo)
    this.light = new T.PointLight(0xffc27a, 10, 8, 2); this.light.name = 'robotic-birth-core-light'; this.light.castShadow = false; this.core.add(this.light)
  }

  private geo<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.add(geometry); return geometry }
  private mat<M extends Three.Material>(material: M): M { this.materials.add(material); return material }

  private buildHand(template: Three.Object3D, name: Hand['name'], mirror: 1 | -1, palmFacing: Three.Vector3, reach: Three.Vector3, distance: number): Hand {
    const T = this.T
    const model = template.clone(true); model.name = `robotic-birth-hand-model-${name}`
    const joints = [0, 1, 2, 3, 4].map(f => [0, 1, 2, 3].map(j => model.getObjectByName(`finger-${f}-joint-${j}`)).filter((joint): joint is Three.Object3D => !!joint))
    const palm = joints[1]?.[0]?.parent
    if (!palm) throw new Error('ROBOTIC BIRTH hand asset is missing its finger joints.')
    // Clones share the lease's geometry and textures. The gold cables get this scene's own emissive copy (the warm joint lights).
    model.traverse(object => {
      const mesh = object as Three.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true; mesh.receiveShadow = true
      const material = mesh.material as Three.MeshStandardMaterial
      if (material?.name === 'Gold') { const glow = this.mat(material.clone()); glow.emissive = new T.Color(1, .6, .25); this.gold.push(glow); mesh.material = glow }
    })

    // Measure the palm frame on the model (mirrored for the lower hand), in the space the orientation is applied to.
    const flip = new T.Group(); flip.scale.x = mirror; flip.add(model); flip.updateMatrixWorld(true)
    const at = (x: number, y: number, z: number) => palm.localToWorld(new T.Vector3(x, y, z))
    const origin = at(0, 0, 0), fingers = at(0, 0, 1).sub(origin).normalize(), palmNormal = at(0, -1, 0).sub(origin).normalize(), centre = at(...PALM_CENTRE)
    const modelBasis = new T.Matrix4().makeBasis(new T.Vector3().crossVectors(fingers, palmNormal), fingers, palmNormal)
    const z = palmFacing.clone().normalize(), y = reach.clone().addScaledVector(z, -reach.dot(z)).normalize()
    const targetBasis = new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z)
    const rotation = new T.Quaternion().setFromRotationMatrix(targetBasis.multiply(modelBasis.transpose()))

    // pivot (palm centre, world) → container (oriented, scaled, offset so the palm centre sits on the pivot) → flip → model.
    const pivot = new T.Group(); pivot.name = `robotic-birth-hand-${name}`; this.group.add(pivot)
    const container = new T.Group(); container.quaternion.copy(rotation); container.scale.setScalar(HAND_SCALE)
    container.position.copy(centre).multiplyScalar(-HAND_SCALE).applyQuaternion(rotation)
    container.add(flip); pivot.add(container)
    const rest = z.clone().multiplyScalar(-distance)
    pivot.position.copy(rest)
    return { name, pivot, joints, rest, facing: z }
  }

  apply(performance: RoboticBirthPerformance, _quality: Cinema2RenderQualityLevel): void {
    if (this.disposed) return
    const T = this.T, pose = performance.pose(), master = performance.n('intensity', .85)
    const set = (color: Three.Color, rgb: Rgb, scale = 1) => color.setRGB(rgb[0]! * scale, rgb[1]! * scale, rgb[2]! * scale, T.SRGBColorSpace)
    set(this.backdrop.uniforms.uBase!.value as Three.Color, performance.color('background'))
    set(this.backdrop.uniforms.uWarm!.value as Three.Color, performance.color('core'))
    const joints = performance.color('joints'), coreColor = performance.color('core')
    const jointLevel = performance.n('joint-lights', .7) * master
    this.hands.forEach((hand, i) => this.pose(hand, i === 0 ? pose.upper : pose.lower))
    // The gold cables carry the warm light; the two hands breathe in opposite phase.
    this.gold.forEach((material, i) => { set(material.emissive, joints); material.emissiveIntensity = 1.6 * jointLevel * (i === 0 ? pose.jointGlow : 1.55 - pose.jointGlow * .55) })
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
    this.light.intensity = 16 * performance.n('core-light', .8) * glow
  }

  private pose(hand: Hand, pose: RoboticBirthHandPose): void {
    hand.pivot.position.copy(hand.rest).addScaledVector(hand.facing, pose.advance)
    hand.pivot.rotation.set(pose.wristBend, pose.wristRoll, 0)
    // The shipped rest pose is already a relaxed curl: the performance opens and closes the fingers around it.
    POSE_TO_FINGER.forEach((finger, i) => {
      const share = finger === 0 ? THUMB_SHARE : FINGER_SHARE, cup = finger === 0 ? THUMB_CUP : FINGER_CUP, change = (pose.curls[i] ?? REST_CURL) - REST_CURL
      hand.joints[finger]?.forEach((joint, j) => { joint.rotation.x = Math.max(-.35, Math.min(1.1, (cup[j] ?? 0) + change * (share[j] ?? 0))) })
    })
  }

  inspect() {
    const world = new this.T.Vector3()
    return {
      hands: this.hands.map(hand => ({ name: hand.name, palm: hand.pivot.position.toArray(), tip: hand.joints[2]!.at(-1)!.getWorldPosition(world).toArray(), curl: hand.joints[2]![1]!.rotation.x, joints: hand.joints.flat().length })),
      coreScale: this.core.scale.x, coreLight: this.light.intensity,
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    // Only what this scene created: the hand clones' geometry and textures belong to the asset lease.
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.light.dispose()
  }
}
