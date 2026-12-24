import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { LilBoySentinelLasers, type LilBoyWorldCamera } from './LilBoySentinelLasers'
import { LilBoyWarBay } from './LilBoyWarBay'
import { LIL_BOY_TAUNT_DISTANCE, type LilBoyTaunt } from './LilBoyTaunt'
import { LIL_BOY_CAMERA, lilBoyExpression } from './LilBoyDomain'
import { lilBoyClearanceTarget } from './LilBoyClearance'
import { LilBoySentinels } from './LilBoySentinels'
import type { LilBoyPerformance } from './LilBoyPerformance'

type Rgb = readonly number[]
type Point = readonly [number, number]

const TAU = Math.PI * 2
/** How far the formation may trail the camera while it turns, and how quickly it catches up (seconds). */
export const LIL_BOY_MAX_FACING_LAG = 35 * Math.PI / 180
const FACING_LAG_SECONDS = 1.4
/** How far the skull turns or tips on its own to hold the viewer's eye; the lenses take up the rest. */
const HEAD_TURN = .3, HEAD_TIP = .22
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** The point of the face, at eye level, that a close-up brings to the lens. */
const FACE_POINT = [0, .4, .7] as const
/** How far it sinks to drop out of frame at close range. */
const DUCK_DEPTH = 3.4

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
  /** The character, its sentinels and every ray. It turns to face the camera while the bay around it stays put. */
  private readonly stage: Three.Group
  private readonly bay: LilBoyWarBay
  private readonly shell: Three.MeshStandardMaterial
  private readonly armor: Three.MeshStandardMaterial
  private readonly stageCamera: Three.Vector3
  private readonly faceLight: Three.PointLight
  private readonly stageTarget: Three.Vector3
  private readonly forward: Three.Vector3
  private readonly station: Three.Vector3
  private readonly lens: Three.Vector3
  private readonly facePoint: Three.Vector3
  private readonly closeQuaternion: Three.Quaternion
  private readonly closeEuler: Three.Euler
  private facing = 0
  private facingEpoch = -1
  private lastFacingTime = 0
  private readonly mech: Three.Group
  private readonly head: Three.Group
  private readonly faceParts: { lens: Three.Mesh; halo: Three.ShaderMaterial; upper: Three.Object3D; lower: Three.Object3D; brow: Three.Object3D; x: number }[] = []
  private readonly bayLights: Three.MeshStandardMaterial
  private readonly jaw: Three.Group
  private readonly barrels: Three.Group
  private readonly cannons: Three.Group[] = []
  private readonly flames: Three.Group[] = []
  private readonly body: Three.MeshStandardMaterial
  private readonly trim: Three.MeshStandardMaterial
  private readonly panel: Three.MeshStandardMaterial
  private readonly eyes: Three.MeshBasicMaterial
  private readonly badge: Three.MeshStandardMaterial
  private readonly eyeHalo: Three.ShaderMaterial
  private readonly silver: Three.MeshStandardMaterial
  private readonly padRing: Three.MeshStandardMaterial
  private readonly redSources: Three.PointLight[] = []
  private readonly evasion: Three.Vector3
  private readonly heroBounds: Three.Box3
  private lastEvasionTime: number | null = null
  private evasionEpoch = -1
  private flightMode: 'hold' | 'climb' | 'retreat' = 'hold'
  private readonly mainLasers: LilBoySentinelLasers
  private readonly gunMounts: Three.Group[] = []
  private readonly muzzles: Three.Group[] = []
  private readonly aimPoint: Three.Vector3
  private readonly aimQuaternion: Three.Quaternion
  private readonly aimBase: Three.Quaternion
  private readonly rayOrigin: Three.Vector3
  private readonly rayTarget: Three.Vector3
  private readonly rayForward: Three.Vector3
  private readonly sentinels: LilBoySentinels
  private expression = lilBoyExpression(0, 0)
  private disposed = false

  constructor(lib: Cinema2ThreeLibrary, root: Three.Object3D) {
    const T = this.T = lib.THREE
    this.evasion=new T.Vector3();this.heroBounds=new T.Box3()
    this.aimPoint=new T.Vector3();this.aimQuaternion=new T.Quaternion();this.aimBase=new T.Quaternion();this.rayOrigin=new T.Vector3();this.rayTarget=new T.Vector3();this.rayForward=new T.Vector3()
    this.group = new T.Group(); this.group.name = 'lil-boy'; root.add(this.group)
    this.stage = new T.Group(); this.stage.name = 'lil-boy-formation'; this.group.add(this.stage)
    this.stageCamera = new T.Vector3()
    this.stageTarget = new T.Vector3(); this.forward = new T.Vector3(); this.station = new T.Vector3(); this.lens = new T.Vector3(); this.facePoint = new T.Vector3()
    this.closeQuaternion = new T.Quaternion(); this.closeEuler = new T.Euler(0, 0, 0, 'YXZ')
    // Stands in for the bay's fixed key as the character turns away from it, from the same quarter relative to the face.
    this.faceLight = new T.PointLight(0xffffff, 0, 14, 2); this.faceLight.name = 'lil-boy-face-light'; this.faceLight.position.set(-3, 4, 5); this.stage.add(this.faceLight)
    this.body = this.metal(.66, .53, false); this.body.name = 'lil-boy-charcoal-coat'
    this.trim = this.metal(.78, .40, false); this.trim.name = 'lil-boy-black-hardware'
    this.silver = this.metal(.92, .28, true); this.silver.name = 'lil-boy-brushed-silver'
    this.badge = this.metal(.78, .46, true); this.badge.name = 'lil-boy-satin-badge'
    this.eyeHalo = this.mat(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tint: { value: new T.Color(1, 0, 0) }, gain: { value: 0 } }, vertexShader: 'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vUV;uniform vec3 tint;uniform float gain;void main(){vec2 q=(vUV-.5)*2.;float r=length(q);float halo=exp(-r*r*6.)*(1.-smoothstep(.55,1.,r));gl_FragColor=vec4(tint,halo*gain);\n#include <colorspace_fragment>\n}' }))
    const cavity = this.mat(new T.MeshStandardMaterial({ color: 0x08090b, roughness: .88, metalness: .05 }))
    this.panel = this.mat(new T.MeshPhysicalMaterial({ color: 0x030303, emissive: 0xff0010, emissiveIntensity: 1.4, roughness: .6, metalness: 0, specularIntensity: 0 }))
    this.panel.name = 'lil-boy-red-inlays'
    this.eyes = this.mat(new T.MeshBasicMaterial({ toneMapped: false }))
    this.padRing = this.metal(.9, .25, true); this.padRing.name = 'lil-boy-silver-pad-ring'
    this.shell = this.metal(.55, .62, false); this.shell.name = 'lil-boy-bay-shell'
    this.armor = this.metal(.62, .48, false); this.armor.name = 'lil-boy-bay-armor'
    this.bay = new LilBoyWarBay(lib, this.group, { shell: this.shell, armor: this.armor, frame: this.trim, accent: this.badge })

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

    this.mech = new T.Group(); this.mech.name = 'lil-boy-mech'; this.stage.add(this.mech)
    this.head = new T.Group(); this.head.name = 'lil-boy-head'; this.mech.add(this.head)

    // Skull: a chamfered slab with octagonal eye sockets and a notched nose, dark inside, eyes that glow from deep in the sockets.
    const skullOutline: Point[] = [[-.78, 1], [.78, 1], [1, .78], [1, -.05], [.88, -.42], [.6, -.62], [-.6, -.62], [-.88, -.42], [-1, -.05], [-1, .78]]
    mesh(slab(shape(skullOutline, [octagon(-.43, .4, .3), octagon(.43, .4, .3), [[-.1, -.14], [.1, -.14], [0, .08]]]), 1.1, .07), this.body, this.head, 0, 0, 0, 'lil-boy-skull')
    mesh(new T.BoxGeometry(1.7, 1, .06), cavity, this.head, 0, .3, -.25)
    const lidShape = shape([[-.285, 0], [.285, 0], [.285, .12], [.12, .285], [-.12, .285], [-.285, .12]])
    const lidGeometry = this.geo(slab(lidShape, .04, .008))
    for (const x of [-.43, .43]) {
      const lens = mesh(new T.CircleGeometry(.17, 8), this.mat(this.eyes.clone()), this.head, x, .4, -.2, 'lil-boy-eye')
      // Iris rings and a pupil ride on the lens, so they follow the gaze.
      mesh(new T.TorusGeometry(.105, .012, 6, 8), cavity, lens, 0, 0, .012, 'lil-boy-iris')
      mesh(new T.TorusGeometry(.142, .007, 6, 8), cavity, lens, 0, 0, .012, 'lil-boy-iris')
      mesh(new T.CircleGeometry(.042, 8), cavity, lens, 0, 0, .014, 'lil-boy-pupil')
      const haloMaterial = this.mat(this.eyeHalo.clone())
      const halo = mesh(new T.PlaneGeometry(.8, .8), haloMaterial, this.head, x, .4, .645, 'lil-boy-eye-halo'); halo.castShadow = false; halo.receiveShadow = false
      const upper = mesh(lidGeometry, this.body, this.head, x, .71, .64, 'lil-boy-upper-eyelid')
      const lower = mesh(lidGeometry, this.body, this.head, x, .09, .64, 'lil-boy-lower-eyelid'); lower.rotation.z = Math.PI
      upper.visible = lower.visible = false
      const brow = mesh(new T.BoxGeometry(.46, .065, .08), this.trim, this.head, x, .76, .65, 'lil-boy-brow')
      this.faceParts.push({ lens, halo: haloMaterial, upper, lower, brow, x })
      const source = new T.PointLight(0xff0010, .3, 1.5, 2); source.position.set(x, .4, .12); this.head.add(source); this.redSources.push(source)
    }
    mesh(new T.BoxGeometry(.025, .42, .03), cavity, this.head, 0, .8, .62)

    // Panel seams and rivets, so the face still holds up when it fills the lens.
    const seam = (x1: number, y1: number, x2: number, y2: number) => {
      const groove = mesh(new T.BoxGeometry(Math.hypot(x2 - x1, y2 - y1), .016, .012), cavity, this.head, (x1 + x2) / 2, (y1 + y2) / 2, .622, 'lil-boy-face-seam')
      groove.rotation.z = Math.atan2(y2 - y1, x2 - x1)
    }
    seam(-.42, -.56, .42, -.56)
    for (const side of [-1, 1]) {
      seam(side * .84, .96, side * .84, .56); seam(side * .84, .56, side * .98, .42)
      seam(side * .72, .12, side * .97, .02); seam(side * .22, .9, side * .66, .9)
      for (const [x, y] of [[.9, .84], [.9, .2], [.55, -.54], [.14, .9]] as const) {
        mesh(new T.CylinderGeometry(.028, .028, .02, 8), this.silver, this.head, side * x, y, .625, 'lil-boy-face-rivet').rotation.x = Math.PI / 2
      }
    }

    // The grin: a dark mouth band following the smile, and a row of chunky teeth that drop open on the chomp.
    const xs = Array.from({ length: 9 }, (_, i) => -.78 + i * .195)
    mesh(slab(shape([...xs.map(x => [x, grinTop(x) + .02] as const), ...[...xs].reverse().map(x => [x, grinBottom(x) - .02] as const)]), .03, 0), cavity, this.head, 0, 0, .625)
    this.jaw = new T.Group(); this.jaw.name = 'lil-boy-grin'; this.head.add(this.jaw)
    for (let i = 0; i < 7; i++) {
      const x = -.66 + i * .22, top = grinTop(x), bottom = grinBottom(x)
      const tooth = mesh(new T.BoxGeometry(.19, (top - bottom) * .86, .14), this.silver, this.jaw, x, (top + bottom) / 2, .66, 'lil-boy-silver-tooth')
      tooth.rotation.z = Math.atan(.37 * 2 * x / .78 ** 2 / 2)
    }

    // Cap: a chamfered crown over the skull with a band, a top ridge and a little grinning emblem.
    mesh(slab(shape([[-.82, 0], [.82, 0], [.82, .42], [.6, .64], [-.6, .64], [-.82, .42]]), .95, .05), this.body, this.head, 0, 1.06, 0, 'lil-boy-cap')
    mesh(new T.BoxGeometry(1.78, .14, 1.04), this.trim, this.head, 0, 1.07)
    mesh(new T.BoxGeometry(.5, .08, .5), this.trim, this.head, 0, 1.73)
    const emblem = mesh(new T.CylinderGeometry(.17, .17, .05, 8), this.badge, this.head, 0, 1.4, .53); emblem.rotation.x = Math.PI / 2
    for (const x of [-.06, .06]) mesh(new T.BoxGeometry(.06, .035, .02), cavity, this.head, x, 1.43, .56)
    mesh(new T.BoxGeometry(.16, .035, .02), cavity, this.head, 0, 1.35, .56)

    // Recessed red channels trace the cap, forehead and collar instead of tinting the whole shell.
    mesh(new T.BoxGeometry(1.68, .025, .02), this.panel, this.head, 0, 1.08, .55, 'lil-boy-cap-inlay')
    mesh(new T.BoxGeometry(.014, .39, .012), this.panel, this.head, 0, .83, .64, 'lil-boy-forehead-inlay')
    for (const side of [-1, 1]) mesh(new T.BoxGeometry(.015, .40, .018), this.panel, this.head, side * 1.11, .31, .40, 'lil-boy-side-inlay')
    for (const [y, level] of [[1.08, .10], [-.68, .16]]) {
      const source = new T.PointLight(0xff0010, level, 1.5, 2); source.position.set(0, y!, .7); this.head.add(source); this.redSources.push(source)
    }

    // Rear armor and recessed vents remain tangible when the shared camera circles behind the character.
    mesh(new T.BoxGeometry(1.45, 1.18, .16), this.trim, this.head, 0, .24, -.64, 'lil-boy-rear-armor')
    for (let i = 0; i < 5; i++) mesh(new T.BoxGeometry(.85, .025, .02), this.panel, this.head, 0, .1 + i * .13, -.73, 'lil-boy-rear-vent')
    const neck = mesh(new T.TorusGeometry(.47, .075, 8, 24), this.silver, this.mech, 0, -.58, -.05, 'lil-boy-neck-gimbal'); neck.rotation.x = Math.PI / 2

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
      mesh(new T.CircleGeometry(.034, 8), this.panel, this.barrels, x, y, .703, 'lil-boy-spinner-bore')
      mesh(new T.BoxGeometry(.018, .018, .57), this.panel, this.barrels, Math.cos(a) * .245, Math.sin(a) * .245, .22, 'lil-boy-spinner-inlay')
    }

    // Twin cannon (screen right): two octagonal tubes on separate slides so each can recoil.
    const cannon = new T.Group(); cannon.position.set(1.62, .25, .15); cannon.rotation.y = 1; this.mech.add(cannon)
    mesh(new T.BoxGeometry(.52, .78, .5), this.trim, cannon, 0, 0, -.18)
    for (const y of [.2, -.2]) {
      const slide = new T.Group(); slide.position.y = y; cannon.add(slide); this.cannons.push(slide)
      mesh(tube(.17, .17, 1), this.body, slide, 0, 0, .35)
      mesh(tube(.195, .195, .1), this.trim, slide, 0, 0, .82)
      mesh(new T.CircleGeometry(.115, 8), cavity, slide, 0, 0, .872)
      mesh(new T.CircleGeometry(.085, 8), this.panel, slide, 0, 0, .874, 'lil-boy-cannon-bore')
      mesh(new T.TorusGeometry(.174, .012, 6, 32), this.panel, slide, 0, 0, -.10, 'lil-boy-cannon-cuff')
    }

    this.gunMounts.push(spinner,cannon)
    for(const [parent,point]of [[this.barrels,[.17,0,.72]],[this.cannons[0]!,[0,0,.89]],[this.cannons[1]!,[0,0,.89]]]as const){const marker=new T.Group();marker.position.set(point[0]!,point[1]!,point[2]!);parent.add(marker);this.muzzles.push(marker)}

    // Collar under the grin with stepped light slots on each side and a centre block.
    mesh(slab(shape([[-1.15, -.45], [1.15, -.45], [1.15, -.72], [.85, -.95], [-.85, -.95], [-1.15, -.72]]), .9, .05), this.trim, this.mech, 0, 0, -.12, 'lil-boy-collar')
    for (const side of [-1, 1]) [[.1, .17], [.08, .14], [.06, .11]].forEach(([w, h], i) => mesh(new T.BoxGeometry(w!, h!, .03), this.panel, this.mech, side * (1.0 - i * .15), -.64, .39))
    mesh(new T.BoxGeometry(.44, .4, .62), this.trim, this.mech, 0, -1.02, .02)
    mesh(new T.BoxGeometry(.2, .05, .03), this.panel, this.mech, 0, -.95, .34)

    const collarPath = [[-.99, -.77], [-.80, -.90], [.80, -.90], [.99, -.77]] as const
    for (let i = 1; i < collarPath.length; i++) {
      const start = new T.Vector3(...collarPath[i - 1]!, .405), end = new T.Vector3(...collarPath[i]!, .405), direction = end.clone().sub(start)
      const inlay = mesh(new T.CylinderGeometry(.009, .009, direction.length(), 6), this.panel, this.mech, 0, 0, 0, 'lil-boy-collar-inlay')
      inlay.position.copy(start).add(end).multiplyScalar(.5); inlay.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
    }
    // Silver physical thruster cones with red emitter cuffs; legacy motion/control IDs stay compatible.
    const flameOuter = new T.ConeGeometry(.24, .8, 48); flameOuter.rotateX(Math.PI); flameOuter.translate(0, -.4, 0); this.geometries.add(flameOuter)
    for (const [x, y] of [[-.78, -1.08], [0, -1.28], [.78, -1.08]] as const) {
      mesh(new T.CylinderGeometry(.27, .27, .13, 8), this.trim, this.mech, x, y)
      mesh(new T.CylinderGeometry(.2, .25, .22, 8), this.body, this.mech, x, y - .17)
      const flame = new T.Group(); flame.name = 'lil-boy-flame'; flame.position.set(x, y - .28, 0); this.mech.add(flame); this.flames.push(flame)
      const cone = new T.Mesh(flameOuter, this.silver); cone.name = 'lil-boy-silver-thruster'; cone.castShadow = true; cone.receiveShadow = true; flame.add(cone)
      mesh(new T.TorusGeometry(.252, .012, 6, 48), this.panel, this.mech, x, y - .265, 0, 'lil-boy-thruster-cuff').rotation.x = Math.PI / 2
    }

    // Hover pad below: a low disc with a lit ring that pulses on the beat.
    mesh(new T.CylinderGeometry(1.35, 1.45, .1, 48), this.trim, this.group, 0, -2.85, 0, 'lil-boy-pad')
    mesh(new T.TorusGeometry(1.02, .035, 8, 96), this.padRing, this.group, 0, -2.79, 0).rotation.x = Math.PI / 2
    // World-space docking bay: floor, inset radial guides and perimeter beacons give orbit travel measurable parallax.
    mesh(new T.CylinderGeometry(6.35, 6.45, .12, 64), this.trim, this.group, 0, -3.09, 0, 'lil-boy-bay-floor')
    this.bayLights = this.mat(new T.MeshStandardMaterial({ color: 0x080809, metalness: .45, roughness: .5, emissive: 0xff0010 }))
    for (const radius of [4.6, 6.15]) mesh(new T.TorusGeometry(radius, .012, 5, 96), this.bayLights, this.group, 0, -3.015, 0, 'lil-boy-bay-guide').rotation.x = Math.PI / 2
    for (let i = 0; i < 8; i++) {
      const angle = i * TAU / 8, x = Math.cos(angle) * 6.05, z = Math.sin(angle) * 6.05
      mesh(new T.CylinderGeometry(.14, .19, .75, 6), this.body, this.group, x, -2.65, z, 'lil-boy-bay-beacon')
      mesh(new T.CylinderGeometry(.08, .08, .32, 6), this.bayLights, this.group, x, -2.34, z)
      const stripe = mesh(new T.BoxGeometry(.018, .012, 1.1), this.silver, this.group, Math.cos(angle) * 5.35, -3.015, Math.sin(angle) * 5.35)
      stripe.rotation.y = Math.PI / 2 - angle
    }
    this.sentinels = new LilBoySentinels(lib, this.stage, { body: this.body, trim: this.trim, armor: this.badge })
    this.mainLasers=new LilBoySentinelLasers(lib,this.stage,3,true)
  }

  private geo<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.add(geometry); return geometry }
  private mat<M extends Three.Material>(material: M): M { this.materials.add(material); return material }

  /** Object-space micrograin and directional brushing, inside the shared PBR material pipeline. */
  private metal(metalness: number, roughness: number, brushed: boolean) {
    const material = this.mat(new this.T.MeshStandardMaterial({ metalness, roughness, flatShading: !brushed }))
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 lilMetalPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlilMetalPosition=position;')
      shader.fragmentShader = 'varying vec3 lilMetalPosition;\n' + shader.fragmentShader
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 cell=floor(lilMetalPosition*vec3(${brushed ? '180.,34.,180.' : '150.,150.,150.'}));
        float metalGrain=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
        float metalBrush=${brushed ? 'sin(lilMetalPosition.x*500.+metalGrain*.5)' : '0.'};
        roughnessFactor=clamp(roughnessFactor+(metalGrain-.5)*${brushed ? '.008' : '.045'}+metalBrush*.002,.16,.9);
        diffuseColor.rgb*=${brushed ? '.999+metalGrain*.002' : '.975+metalGrain*.035'};
      `)
    }
    material.customProgramCacheKey = () => `lil-boy-industrial-${brushed ? 'brushed' : 'coated'}`
    return material
  }

  apply(performance: LilBoyPerformance, _quality: Cinema2RenderQualityLevel, camera?: LilBoyWorldCamera): void {
    if (this.disposed) return
    const T = this.T, pose = performance.pose(), master = performance.n('intensity', .85)
    const set = (color: Three.Color, rgb: Rgb, scale = 1) => color.setRGB(rgb[0]!, rgb[1]!, rgb[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    set(this.body.color, performance.color('body')); set(this.trim.color, performance.color('trim'))
    set(this.shell.color, performance.color('background'), 2.6); set(this.armor.color, performance.color('background'), 5)
    this.bay.apply(performance)
    const glow = performance.color('glow'), silver = performance.color('flame')
    const facing = this.turnToward(performance, camera)
    this.stage.rotation.y = 0; this.stage.updateWorldMatrix(true, false)
    const viewer: LilBoyWorldCamera = { position: [this.stageCamera.x, this.stageCamera.y, this.stageCamera.z] }
    set(this.silver.color, silver); this.badge.color.copy(this.silver.color).multiplyScalar(.55); set(this.padRing.color, silver)
    const eyeSetting = performance.n('eye-glow', .6), eyePulse = eyeSetting > 0 ? pose.eyes / eyeSetting : 0
    const eyeLevel = eyeSetting * (2.0 + 1.2 * Math.min(2, eyePulse)) * master

    set(this.eyes.color, glow, eyeLevel)
    const taunt = performance.taunt, safety = performance.safety
    // Reduced Motion shortens the whole flight rather than removing it.
    const near = Math.min(1, taunt.approach) * safety
    this.group.position.set(0, 0, 0)
    this.mech.position.set(pose.lateral, pose.lift, pose.depth)
    this.mech.rotation.set(pose.pitch, pose.yaw, pose.roll)
    if (near > 0 || taunt.duck > 0) this.flyToLens(taunt, near, safety)
    // Away from the fixed key, or right up at the lens, the formation's own light carries the face.
    this.faceLight.position.set(-3, 4, 5).lerp(this.lens.set(this.mech.position.x - 1.2, this.mech.position.y + 1.3, this.mech.position.z + 2.4), near)
    this.faceLight.intensity = 70 * (1 - Math.cos(facing)) / 2 * (1 - near) + 48 * near
    const expression = this.expression = lilBoyExpression(performance.phase, performance.n('face-motion', .75) * performance.safety, performance.on('blinking'))
    // Face Motion also owns the eye contact, so zero still holds a neutral face.
    const contact = Math.min(1, performance.n('face-motion', .75) * 1.5) * performance.safety
    const flat = Math.hypot(this.stageCamera.x - this.mech.position.x, this.stageCamera.z - this.mech.position.z)
    const turn = wrap(Math.atan2(this.stageCamera.x - this.mech.position.x, this.stageCamera.z - this.mech.position.z) - this.mech.rotation.y) * contact
    const tip = (-Math.atan2(this.stageCamera.y - this.mech.position.y - .4, flat) - this.mech.rotation.x) * contact
    this.head.rotation.set(clamp(tip, HEAD_TIP) + expression.pitch * .5, clamp(turn, HEAD_TURN) + expression.yaw * .4, expression.roll)
    const gazeX = expression.gazeX * .4 + clamp((turn - clamp(turn, HEAD_TURN)) * .25, .06)
    const gazeY = expression.gazeY - clamp((tip - clamp(tip, HEAD_TIP)) * .25, .04)
    // Up close the body is already square to the lens, so the skull only cocks to one side.
    this.head.rotation.x *= 1 - near; this.head.rotation.y *= 1 - near
    this.head.rotation.z += taunt.tilt * contact
    const wink = performance.on('blinking') && contact > 0 ? taunt.wink : 0
    const scowl = taunt.scowl * Math.min(1, contact)
    const bite = pose.chomp + taunt.chomp * safety * performance.n('grin', 1)
    this.jaw.position.y = -.11 * bite
    this.jaw.rotation.x = .10 * bite
    this.faceParts.forEach((eye, i) => {
      const blink = i === 0 ? Math.max(expression.leftBlink, wink) : expression.rightBlink
      eye.lens.position.set(eye.x + gazeX * (1 - near), .4 + gazeY * (1 - near), -.2)
      ;(eye.lens.material as Three.MeshBasicMaterial).color.copy(this.eyes.color).multiplyScalar(1 - blink)
      eye.upper.position.y = .4 + .31 * (1 - blink); eye.lower.position.y = .4 - .31 * (1 - blink)
      eye.upper.visible = eye.lower.visible = blink > .002
      const mirror = i === 0 ? 1 : -1
      eye.brow.position.y = .76 + mirror * expression.brow * (1 - scowl) - .04 * scowl
      // A scowl drops the inner ends toward the nose.
      eye.brow.rotation.z = mirror * ((.08 + expression.brow) * (1 - scowl) - .32 * scowl)
      set(eye.halo.uniforms.tint!.value as Three.Color, glow)
      eye.halo.uniforms.gain!.value = eyeLevel * performance.n('bloom', .26) * .55 * (1 - blink) * (1 - .6 * near)
    })
    this.barrels.rotation.z = pose.spin
    this.cannons[0]!.position.z = -.2 * pose.recoilUpper
    this.cannons[1]!.position.z = -.2 * pose.recoilLower

    set(this.bayLights.emissive, glow); this.bayLights.emissiveIntensity = .22 * performance.n('panel-lights', .7) * master
    set(this.panel.emissive, glow); this.panel.emissiveIntensity = 2.4 * performance.n('panel-lights', .7) * master * (.75 + .25 * pose.pad)
    set(this.eyes.color, glow, eyeLevel)
    set(this.eyeHalo.uniforms.tint!.value as Three.Color, glow); this.eyeHalo.uniforms.gain!.value = eyeLevel * performance.n('bloom', .26) * .55
    this.flames.forEach(group => {
      // The existing extension program now moves a metal nozzle; its diameter and finish stay stable.
      group.scale.set(1, .55 + .42 * pose.flame + .35 * near, 1)
      group.rotation.y = 0
    })
    set(this.padRing.emissive, silver); this.padRing.emissiveIntensity = (.06 + .22 * pose.pad) * performance.n('pad-light', .7) * master * (1+.5*(performance.response.bar??0))
    this.redSources.forEach((source, i) => { set(source.color, glow); source.intensity = i < 2 ? eyeLevel * .32 * (1 - (i === 0 ? Math.max(expression.leftBlink, wink) : expression.rightBlink)) : performance.n('panel-lights', .7) * master * (i === 2 ? .18 : .28) })
    this.sentinels.apply(performance, viewer)
    if(this.evasionEpoch!==performance.epoch){this.evasion.set(0,0,0);this.lastEvasionTime=null;this.evasionEpoch=performance.epoch}
    const flight=lilBoyClearanceTarget(this.sentinels.inspectLasers()),delta=this.lastEvasionTime===null?0:Math.min(.1,Math.max(0,performance.time-this.lastEvasionTime))
    this.lastEvasionTime=performance.time;this.flightMode=flight.mode
    if(performance.safety===0)this.evasion.set(0,0,0)
    else {
      const alpha=1-Math.exp(-delta*(flight.mode==='hold'?3:14)*Math.max(.5,performance.safety))
      this.evasion.y+=(flight.y*performance.safety-this.evasion.y)*alpha;this.evasion.z+=(flight.z-this.evasion.z)*alpha
    }
    const dodge=1-near
    this.mech.position.y+=this.evasion.y*dodge;this.mech.position.z+=this.evasion.z*dodge;this.mech.rotation.x+=this.evasion.z*.028*performance.safety*dodge
    for(const [i,muzzle]of this.muzzles.entries()){
      const attack=this.mainLasers.aim(i,performance,i===0?-1:1,viewer),mount=this.gunMounts[i===0?0:1]!
      if(i<2){
        mount.rotation.set(0,i===0?-1:1,0);this.aimBase.copy(mount.quaternion)
        if(performance.musicPresent&&performance.safety>0){
          mount.lookAt(this.stage.localToWorld(this.aimPoint.copy(attack.target)));this.aimQuaternion.copy(mount.quaternion)
          mount.quaternion.slerpQuaternions(this.aimBase,this.aimQuaternion,performance.n('weapon-aim',1)*performance.safety*(.7+.3*(performance.response.mid??0))*(1-near))
        }
      }
      muzzle.updateWorldMatrix(true,false);muzzle.getWorldPosition(this.rayOrigin);muzzle.getWorldQuaternion(this.aimQuaternion)
      this.rayForward.set(0,0,1).applyQuaternion(this.aimQuaternion);this.stage.worldToLocal(this.rayOrigin)
      this.rayTarget.copy(this.rayOrigin).addScaledVector(this.rayForward,Math.min(9,Math.max(2,this.rayOrigin.distanceTo(attack.target))))
      this.mainLasers.retarget(i,this.rayTarget);this.mainLasers.draw(i,performance,this.rayOrigin)
    }
    this.mech.updateWorldMatrix(true,true);this.heroBounds.setFromObject(this.mech);this.sentinels.clipLasers(performance,this.heroBounds)
    this.stage.rotation.y = facing
    // The knock on the glass shakes the whole view; Reduced Motion leaves it still.
    const shake = safety === 1 ? taunt.jolt : 0
    this.group.position.set(.07 * shake * Math.sin(performance.phase * 47), .05 * shake * Math.cos(performance.phase * 61), 0)
  }

  /**
   * Blends the character from its station to a close-up square in front of the lens, then places the face light for it. Works in
   * formation space, where the camera has already been rotated; `stageCamera` and `stageTarget` were set by `turnToward`.
   */
  private flyToLens(taunt: LilBoyTaunt, near: number, safety: number) {
    this.forward.subVectors(this.stageTarget, this.stageCamera).normalize()
    // Face the lens dead on: yaw toward the camera and tip up to its height.
    this.closeEuler.set(Math.asin(this.forward.y), Math.atan2(-this.forward.x, -this.forward.z), 0, 'YXZ')
    this.closeQuaternion.setFromEuler(this.closeEuler)
    this.station.copy(this.mech.position)
    this.lens.copy(this.stageCamera).addScaledVector(this.forward, LIL_BOY_TAUNT_DISTANCE - taunt.lunge * safety)
    this.facePoint.set(...FACE_POINT).applyQuaternion(this.closeQuaternion)
    this.lens.sub(this.facePoint)
    this.mech.position.lerpVectors(this.station, this.lens, near)
    this.mech.position.y -= DUCK_DEPTH * taunt.duck * safety
    this.mech.quaternion.slerp(this.closeQuaternion, near)
  }

  /**
   * Yaw that keeps the formation watching the camera: it trails a moving camera slightly, never by more than the lag limit, holds
   * while time is held, snaps on a fresh performance and stays square under Lock Off. Also records the camera in formation space.
   */
  private turnToward(performance: LilBoyPerformance, camera?: LilBoyWorldCamera) {
    const [x, y, z] = camera?.position ?? LIL_BOY_CAMERA.position
    const azimuth = Math.atan2(x, z)
    if (performance.safety === 0) this.facing = 0
    else if (this.facingEpoch !== performance.epoch) this.facing = azimuth
    else {
      let behind = wrap(azimuth - this.facing)
      if (Math.abs(behind) > LIL_BOY_MAX_FACING_LAG) { this.facing += behind - clamp(behind, LIL_BOY_MAX_FACING_LAG); behind = clamp(behind, LIL_BOY_MAX_FACING_LAG) }
      const delta = Math.min(.1, Math.max(0, performance.time - this.lastFacingTime))
      this.facing = wrap(this.facing + behind * (1 - Math.exp(-delta / FACING_LAG_SECONDS)))
    }
    this.facingEpoch = performance.safety === 0 ? -1 : performance.epoch
    this.lastFacingTime = performance.time
    const sin = Math.sin(this.facing), cos = Math.cos(this.facing), [tx, ty, tz] = camera?.target ?? LIL_BOY_CAMERA.target
    this.stageCamera.set(x * cos - z * sin, y, x * sin + z * cos)
    this.stageTarget.set(tx * cos - tz * sin, ty, tx * sin + tz * cos)
    return this.facing
  }

  inspect() {
    return { facing: this.facing, shake: this.group.position.toArray(), position:this.mech.position.toArray(),headRotation:this.head.rotation.toArray().slice(0,3),face:this.expression, clearance:{mode:this.flightMode,offset:this.evasion.toArray(),bounds:{min:this.heroBounds.min.toArray(),max:this.heroBounds.max.toArray()}},lasers: [...this.sentinels.inspectLasers(),...this.mainLasers.inspect()], sentinels: this.sentinels.inspect(), lift: this.mech.position.y, yaw: this.mech.rotation.y, spin: this.barrels.rotation.z, recoil: this.cannons.map(c => c.position.z), flame: this.flames[0]?.scale.y ?? 0, grin: this.jaw.position.y }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.mainLasers.dispose()
    this.sentinels.dispose()
    this.bay.dispose()
    this.group.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
  }
}
