import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  HOLLOWKING_ARM, HOLLOWKING_ROOTS, hollowkingClamp, hollowkingEase, hollowkingGroundHeight, hollowkingHash,
} from './HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingMerge, hollowkingSpike, hollowkingTriangles, hollowkingTube,
} from './HollowkingGeometry'
import type { HollowkingPose } from './HollowkingPerformance'

export interface HollowkingSurfaces {
  readonly bark: Three.MeshStandardMaterial
  /** Splinter wood: teeth, talons and antler tines. */
  readonly pale: Three.MeshStandardMaterial
  readonly moss: Three.MeshStandardMaterial
}

const CHEST_Y = 2.4
const FACE_Y = 5.9
const TRUNK = { from: 2.0, to: 9.5 } as const
/** Trunk radius up the body. */
const PROFILE: readonly (readonly [number, number])[] = [[-0.7, 3.2], [0, 2.7], [0.9, 2.05], [2.2, 1.78], [3.6, 1.62], [5, 1.72], [6.2, 1.72], [7.4, 1.5], [8.6, 1.18], [9.5, 0.82]]
export function hollowkingTrunkRadius(y: number) {
  if (y <= PROFILE[0]![0]) return PROFILE[0]![1]
  for (let i = 1; i < PROFILE.length; i++) {
    const [y1, r1] = PROFILE[i]!, [y0, r0] = PROFILE[i - 1]!
    if (y <= y1) return r0 + (r1 - r0) * ((y - y0) / (y1 - y0))
  }
  return PROFILE[PROFILE.length - 1]![1]
}

const blob = (dx: number, dy: number, w: number, h: number, power = 2) => hollowkingEase(1 - (Math.abs(dx / w) ** power + Math.abs(dy / h) ** power))
/** The carved face: how far the surface is pushed in (negative) at a horizontal distance from centre and a height from the face line. */
export function hollowkingFaceField(s: number, h: number) {
  let depth = 0, shade = 0
  for (const side of [-1, 1]) {
    const dx = s - side * 0.68, dy = h - 0.45, tilt = side * 0.4
    const c = Math.cos(tilt), n = Math.sin(tilt)
    const eye = blob(dx * c + dy * n, dy * c - dx * n, 0.66, 0.36)
    depth -= 0.55 * eye; shade = Math.max(shade, eye)
  }
  const mouth = blob(s, h + 0.82 - 0.24 * (s / 1.4) ** 2, 1.45, 0.72, 4)
  depth -= 0.85 * mouth; shade = Math.max(shade, mouth)
  // The drop the jaw opens into.
  const gape = blob(s, h + 1.45, 0.9, 0.6)
  depth -= 0.45 * gape; shade = Math.max(shade, gape * 0.8)
  depth += 0.34 * blob(s, h - 0.02, 0.3, 0.55)
  return { depth, shade }
}

const wrap = (a: number) => a > Math.PI ? a - Math.PI * 2 : a
const trunkLean = (y: number) => -0.45 * hollowkingEase((y - 7) / 2.6)

/** The whole creature: sculpted once, then only posed. */
export class HollowkingEntity {
  readonly root: Three.Group
  private readonly chest: Three.Group
  private readonly jaw: Three.Group
  private readonly crowns: Three.Group[] = []
  private readonly tines: Three.Group[] = []
  private readonly arms: { upper: Three.Mesh; fore: Three.Mesh; elbow: Three.Mesh; hand: Three.Group; fingers: Three.Group[] }[] = []
  private readonly roots: { group: Three.Group; angle: number; length: number }[] = []
  private readonly beards: Three.Object3D[] = []
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly owned: (Three.Material | Three.Texture)[] = []
  private readonly eyeMaterial: Three.MeshBasicMaterial
  private readonly eyeCoreMaterial: Three.MeshBasicMaterial
  private readonly veinMaterial: Three.MeshBasicMaterial
  private readonly glowMaterial: Three.SpriteMaterial
  private readonly mouthMaterial: Three.ShaderMaterial
  private readonly eyeColor: Three.Color
  private readonly v: Record<'shoulder' | 'target' | 'dir' | 'pole' | 'elbow' | 'wrist' | 'x' | 'y' | 'z' | 'base' | 'anchor' | 'rest', Three.Vector3>
  private readonly q: Three.Quaternion
  private readonly basis: Three.Matrix4
  /** Entity-space wrist and talon-tip positions of the last pose, for tests and the impact light. */
  readonly wrists: Three.Vector3[]

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: HollowkingSurfaces) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'hollowking-entity'
    this.chest = new T.Group(); this.chest.position.y = CHEST_Y
    this.jaw = new T.Group()
    this.root.add(this.chest); parent.add(this.root)
    this.v = Object.fromEntries(['shoulder', 'target', 'dir', 'pole', 'elbow', 'wrist', 'x', 'y', 'z', 'base', 'anchor', 'rest'].map(k => [k, new T.Vector3()])) as never
    this.q = new T.Quaternion(); this.basis = new T.Matrix4(); this.eyeColor = new T.Color()
    this.wrists = [new T.Vector3(), new T.Vector3()]

    this.eyeMaterial = this.own(new T.MeshBasicMaterial({ color: 0xff7425, toneMapped: false, side: T.DoubleSide, fog: false }))
    this.eyeCoreMaterial = this.own(new T.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false, side: T.DoubleSide, fog: false }))
    this.veinMaterial = this.own(new T.MeshBasicMaterial({ color: 0xff7425, toneMapped: false }))
    const halo = new Uint8Array(64 * 64 * 4)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const d = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31.5), i = (y * 64 + x) * 4
      halo[i] = halo[i + 1] = halo[i + 2] = 255; halo[i + 3] = Math.round(255 * (1 - d) ** 2.4)
    }
    const haloTexture = this.own(new T.DataTexture(halo, 64, 64, T.RGBAFormat)); haloTexture.needsUpdate = true
    this.glowMaterial = this.own(new T.SpriteMaterial({ map: haloTexture, color: 0xff7425, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }))
    this.mouthMaterial = this.own(new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(0xff5a12) }, uGlow: { value: 0.6 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uGlow; uniform float uTime; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 p=(vUv-vec2(0.5,0.22))*vec2(2.3,2.6);
          float heart=exp(-dot(p,p)*2.6);
          float flicker=0.45+1.1*noise(vUv*vec2(11.0,7.0)+vec2(0.0,-uTime*1.4));
          float fibre=smoothstep(0.25,0.8,noise(vec2(vUv.x*38.0, vUv.y*4.0)));
          vec3 c=mix(vec3(0.012,0.003,0.0), uColor*uGlow*1.7, heart*flicker*(0.3+0.7*fibre));
          gl_FragColor=vec4(c,1.0);
        }`,
    }))

    this.buildTrunk()
    this.buildFace()
    this.buildCrown()
    this.buildArms()
    this.buildRoots(parent)
    this.root.traverse(o => { const mesh = o as Three.Mesh; if (mesh.isMesh && (mesh.material === surfaces.bark || mesh.material === surfaces.pale)) { mesh.castShadow = true; mesh.receiveShadow = true } })
  }

  private own<M extends Three.Material | Three.Texture>(value: M): M { this.owned.push(value); return value }
  private mesh(geometry: Three.BufferGeometry, material: Three.Material, parent: Three.Object3D) {
    this.geometries.push(geometry)
    const mesh = new this.library.THREE.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }

  private limb(points: readonly (readonly [number, number, number])[], from: number, to: number, seed: number, options: { segments?: number; sides?: number; moss?: number; relief?: number; swell?: number; capEnd?: boolean } = {}) {
    const T = this.library.THREE, { segments = 30, sides = 24, moss = 0.6, relief = 0.34, swell = 0, capEnd = true } = options
    const path = hollowkingCurve(T, points)
    const r = (t: number) => from + (to - from) * t + swell * Math.sin(Math.PI * t)
    const bark = (t: number, a: number) => hollowkingBarkRelief(a, t * 5, r(t), seed)
    return hollowkingTube(T, {
      path, segments, sides, capEnd,
      radius: (t, a) => r(t) * (1 + relief * bark(t, a)),
      color: (t, a, p) => hollowkingBarkColor(bark(t, a), p, moss, seed),
    })
  }

  private surfaceRadius(y: number, angle: number) {
    const base = hollowkingTrunkRadius(y)
    // Buttresses swell out of the foot of the trunk.
    const flare = 1 + 0.3 * hollowkingEase((2.2 - y) / 2.6) * Math.pow(Math.abs(Math.cos(angle * 3.5 + 0.4)), 3)
    return base * flare
  }

  private buildTrunk() {
    const T = this.library.THREE
    const trunk = (from: number, to: number, segments: number, sides: number, parent: Three.Object3D, offset: number, shrink: number) => {
      const at = (t: number) => from + (to - from) * t
      const detail = (t: number, angle: number) => {
        const y = at(t), a = wrap(angle), base = this.surfaceRadius(y, a) * shrink
        const relief = hollowkingBarkRelief(angle, y, base, 3)
        const face = Math.abs(a) < 1.6 ? hollowkingFaceField(a * base, y - FACE_Y) : { depth: 0, shade: 0 }
        return { base, relief, face }
      }
      this.mesh(hollowkingTube(T, {
        path: t => new T.Vector3(0, at(t) - offset, trunkLean(at(t))),
        segments, sides,
        radius: (t, a) => { const d = detail(t, a); return Math.max(0.2, d.base * (1 + 0.2 * d.relief * (1 - 0.6 * d.face.shade)) + d.face.depth) },
        color: (t, a, p) => {
          const d = detail(t, a), [r, g, b] = hollowkingBarkColor(d.relief, p, d.face.shade > 0.05 ? 0 : 0.75, 3)
          const k = 1 - 0.93 * hollowkingEase(d.face.shade * 1.5)
          return [r * k, g * k, b * k]
        },
      }), this.surfaces.bark, parent)
    }
    trunk(-0.7, 2.7, 36, 96, this.root, 0, 1)
    trunk(TRUNK.from, TRUNK.to, 148, 156, this.chest, CHEST_Y, 0.985)
    // The splintered break at the top of the trunk.
    const splinters: Three.BufferGeometry[] = []
    for (let i = 0; i < 13; i++) {
      const a = i / 13 * Math.PI * 2 + hollowkingHash(i, 4), r = 0.62 * (0.6 + hollowkingHash(i, 5) * 0.5)
      const spike = hollowkingSpike(T, 0.55 + hollowkingHash(i, 6) * 1.15, 0.27, [Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35], [Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12], [0.85, 0.8, 0.75], [1.5, 1.2, 0.9], i)
      spike.translate(Math.sin(a) * r, TRUNK.to - 0.2 - CHEST_Y, Math.cos(a) * r + trunkLean(TRUNK.to))
      splinters.push(spike)
    }
    this.mesh(hollowkingMerge(T, splinters), this.surfaces.bark, this.chest)
  }

  /** A point on the face, in chest space. */
  private face(s: number, h: number, lift: number): [number, number, number] {
    const y = FACE_Y + h, radius = this.surfaceRadius(y, 0), angle = s / radius, r = radius + lift
    return [Math.sin(angle) * r, y - CHEST_Y, Math.cos(angle) * r + trunkLean(y)]
  }

  private buildFace() {
    const T = this.library.THREE, pale = this.surfaces.pale, bark = this.surfaces.bark
    const ivory = [1.25, 0.98, 0.66] as const, root = [0.34, 0.2, 0.1] as const
    for (const side of [-1, 1]) {
      // A heavy frowning brow: high at the temple, driving down to the nose.
      this.mesh(this.limb([this.face(side * 1.75, 1.45, -0.05), this.face(side * 1.05, 1.18, 0.34), this.face(side * 0.5, 0.86, 0.4), this.face(side * 0.08, 0.3, 0.22)], 0.3, 0.2, 11 + side, { swell: 0.12, moss: 0.35 }), bark, this.chest)
      this.mesh(this.limb([this.face(side * 1.62, 0.72, 0), this.face(side * 1.84, -0.25, 0.2), this.face(side * 1.55, -1.12, 0.2), this.face(side * 1.0, -1.72, -0.05)], 0.27, 0.15, 17 + side, { swell: 0.1, moss: 0.35 }), bark, this.chest)
      // The eye: an angular slit glowing deep in its socket.
      const slit = (scale: number) => {
        const shape = new T.Shape()
        const points: [number, number][] = [[-0.5, -0.12], [-0.12, 0.12], [0.5, 0.24], [0.28, -0.04], [-0.08, -0.15]]
        points.forEach(([x, y], i) => i ? shape.lineTo(x * side * scale, y * scale) : shape.moveTo(x * side * scale, y * scale))
        shape.closePath()
        return new T.ShapeGeometry(shape)
      }
      const [x, y, z] = this.face(side * 0.68, 0.45, -0.3)
      const eye = this.mesh(slit(1), this.eyeMaterial, this.chest)
      eye.position.set(x, y, z); eye.rotation.y = side * 0.36
      const core = this.mesh(slit(0.45), this.eyeCoreMaterial, this.chest)
      core.position.set(x, y + 0.01, z + 0.012); core.rotation.y = side * 0.36
      const halo = new T.Sprite(this.glowMaterial)
      halo.position.set(x, y, z + 0.2); halo.scale.set(1.35, 0.8, 1)
      this.chest.add(halo)
    }
    this.mesh(hollowkingKnot(T, 0.24, 8, 3, 0.2).scale(0.9, 1.35, 0.8).translate(...this.face(0, 0.02, 0.06)), bark, this.chest)

    const lip = (s: number) => -0.16 + 0.26 * (s / 1.4) ** 2
    this.mesh(this.limb([-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map(s => this.face(s, lip(s), 0.02)), 0.16, 0.16, 23, { swell: 0.05, moss: 0.2, segments: 48, sides: 14 }), bark, this.chest)

    const teeth: Three.BufferGeometry[] = []
    for (let i = 0; i < 11; i++) {
      const s = -1.15 + i * 0.23 + (hollowkingHash(i, 31) - 0.5) * 0.06
      const fang = i === 2 || i === 8
      const tooth = hollowkingSpike(T, (fang ? 0.82 : 0.36) + hollowkingHash(i, 32) * 0.18, fang ? 0.13 : 0.095, [(hollowkingHash(i, 33) - 0.5) * 0.2, -1, 0.06], [-s * 0.04, 0, 0.1], root, ivory, i, 7)
      tooth.translate(...this.face(s, lip(s) - 0.08, -0.14))
      teeth.push(tooth)
    }
    this.mesh(hollowkingMerge(T, teeth), pale, this.chest)

    // Ember throat behind the teeth.
    const throat = new T.PlaneGeometry(1, 1, 28, 12)
    const position = throat.getAttribute('position') as Three.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const s = position.getX(i) * 2.5, h = -0.85 + position.getY(i) * 1.5
      const [x, y, z] = this.face(s, h, -0.66 - 0.05 * (s / 1.25) ** 2)
      position.setXYZ(i, x, y, z)
    }
    this.mesh(throat, this.mouthMaterial, this.chest)

    // The jaw hinges deep inside the trunk.
    const hinge = this.face(0, -0.85, -1.3)
    this.jaw.position.set(...hinge)
    this.chest.add(this.jaw)
    const local = (p: [number, number, number]): [number, number, number] => [p[0] - hinge[0], p[1] - hinge[1], p[2] - hinge[2]]
    const chin = (s: number) => -1.58 + 0.86 * Math.abs(s / 1.5) ** 2.2
    this.mesh(this.limb([-1.55, -1, -0.4, 0.4, 1, 1.55].map(s => local(this.face(s, chin(s), 0.08))), 0.2, 0.2, 29, { swell: 0.17, segments: 52, sides: 20, moss: 0.3 }), bark, this.jaw)
    const lower: Three.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) {
      const s = -0.98 + i * 0.245, fang = i === 1 || i === 7
      const tooth = hollowkingSpike(T, (fang ? 0.68 : 0.3) + hollowkingHash(i, 41) * 0.16, fang ? 0.12 : 0.085, [(hollowkingHash(i, 42) - 0.5) * 0.2, 1, 0.08], [-s * 0.05, 0, 0.08], root, ivory, i, 7)
      tooth.translate(...local(this.face(s, chin(s) + 0.16, -0.06)))
      lower.push(tooth)
    }
    this.mesh(hollowkingMerge(T, lower), pale, this.jaw)
    this.beards.push(this.beard(this.jaw, [-0.8, -0.3, 0.2, 0.75].map(s => local(this.face(s, chin(s) - 0.2, 0.05))), 0.95, 43))

    // Fissures where the heartwood burns through: jagged cracks with short side splits.
    const veins: Three.BufferGeometry[] = []
    const crack = (path: readonly [number, number][], width: number, seed: number) => {
      const points: Three.Vector3[] = []
      for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < 4; k++) {
        const n = i * 4 + k, t = k / 4, [s0, h0] = path[i]!, [s1, h1] = path[i + 1]!
        const jag = k ? (hollowkingHash(n, seed) - 0.5) * 0.26 : 0
        points.push(new T.Vector3(...this.face(s0 + (s1 - s0) * t + jag, h0 + (h1 - h0) * t + (k ? (hollowkingHash(n, seed + 1) - 0.5) * 0.08 : 0), 0.13)))
      }
      points.push(new T.Vector3(...this.face(path[path.length - 1]![0], path[path.length - 1]![1], 0.1)))
      const at = (t: number) => {
        const f = Math.min(points.length - 1.0001, t * (points.length - 1)), i = Math.floor(f)
        return points[i]!.clone().lerp(points[i + 1]!, f - i)
      }
      veins.push(hollowkingTube(T, { path: at, radius: t => Math.max(0.003, width * (1 - t * 0.85)), segments: points.length * 2, sides: 4 }))
    }
    for (const side of [-1, 1]) {
      crack([[side * 0.2, -1.95], [side * 0.55, -2.4], [side * 0.34, -2.85], [side * 0.7, -3.5], [side * 0.6, -3.9]], 0.034, 51 + side)
      crack([[side * 0.55, -2.4], [side * 0.95, -2.7], [side * 1.02, -3.1]], 0.018, 55 + side)
      crack([[side * 1.75, -0.2], [side * 2.05, -0.75], [side * 1.95, -1.35], [side * 2.3, -2]], 0.022, 61 + side)
      crack([[side * 0.12, 1.0], [side * 0.34, 1.45], [side * 0.26, 1.95], [side * 0.6, 2.45]], 0.024, 71 + side)
      crack([[side * 0.34, 1.45], [side * 0.75, 1.75], [side * 0.84, 2.1]], 0.012, 75 + side)
    }
    this.mesh(hollowkingMerge(T, veins), this.veinMaterial, this.chest)
  }

  /** Strands of moss and root hair hanging from points on a part. */
  private beard(parent: Three.Object3D, points: readonly (readonly [number, number, number])[], length: number, seed: number) {
    const T = this.library.THREE, strands: Three.BufferGeometry[] = []
    const group = new T.Group(); parent.add(group)
    points.forEach(([x, y, z], i) => {
      for (let k = 0; k < 4; k++) {
        const n = i * 4 + k, ox = (hollowkingHash(n, seed) - 0.5) * 0.36, l = length * (0.45 + hollowkingHash(n, seed + 1) * 0.8)
        const curve = hollowkingCurve(T, [[x + ox, y, z], [x + ox * 1.3, y - l * 0.45, z + (hollowkingHash(n, seed + 2) - 0.5) * 0.2], [x + ox * 1.1, y - l, z + 0.04]])
        strands.push(hollowkingTube(T, { path: curve, radius: t => 0.024 * (1 - t * 0.85), segments: 8, sides: 4, color: t => [0.6 + t * 0.5, 0.8 + t * 0.6, 0.45] }))
      }
    })
    this.mesh(hollowkingMerge(T, strands), this.surfaces.moss, group)
    return group
  }

  private buildCrown() {
    const T = this.library.THREE
    for (const side of [-1, 1]) {
      const pivot = new T.Group(); pivot.position.set(side * 0.55, 8.15 - CHEST_Y, -0.2)
      this.chest.add(pivot); this.crowns.push(pivot)
      const main: [number, number, number][] = [[0, 0, 0], [side * 0.95, 0.75, 0.05], [side * 2.05, 1.15, -0.1], [side * 2.95, 2.0, -0.2], [side * 3.55, 3.15, 0.1]]
      const path = hollowkingCurve(T, main)
      this.mesh(this.limb(main, 0.66, 0.11, 81 + side, { segments: 60, sides: 28, moss: 0.55 }), this.surfaces.bark, pivot)
      const tineGroup = new T.Group(); pivot.add(tineGroup); this.tines.push(tineGroup)
      const tines: Three.BufferGeometry[] = []
      const tine = (t: number, direction: [number, number, number], length: number, radius: number, seed: number) => {
        const from = path(t)
        const spike = hollowkingSpike(T, length, radius, direction, [-direction[0] * 0.12, 0.3, 0.05], [0.2, 0.13, 0.08], [0.92, 0.76, 0.52], seed)
        spike.translate(from.x, from.y, from.z)
        tines.push(spike)
      }
      tine(0.32, [side * 0.05, 1, 0.1], 1.5, 0.27, 1)
      tine(0.55, [side * 0.9, -0.15, 0.3], 0.9, 0.17, 2)
      tine(0.68, [-side * 0.25, 1, -0.05], 1.75, 0.2, 3)
      tine(0.86, [side * 0.95, 0.35, 0.15], 1.05, 0.14, 4)
      tine(0.97, [side * 0.35, 1, 0.05], 1.15, 0.13, 5)
      tine(0.45, [side * 0.2, 0.55, -0.8], 1.1, 0.16, 6)
      this.mesh(hollowkingMerge(T, tines), this.surfaces.pale, tineGroup)
      this.beards.push(this.beard(pivot, [0.4, 0.62, 0.8].map(t => { const p = path(t); return [p.x, p.y - 0.25, p.z] as [number, number, number] }), 1.2, 91 + side))
    }
  }

  private buildArms() {
    const T = this.library.THREE, { upper, fore } = HOLLOWKING_ARM
    for (const side of [-1, 1]) {
      const i = side < 0 ? 0 : 1
      this.mesh(hollowkingKnot(T, 0.95, 101 + i).translate(side * 1.4, 4.75 - CHEST_Y, 0.1), this.surfaces.bark, this.chest)
      const upperMesh = this.mesh(this.limb([[0, 0, 0], [side * 0.14, upper * 0.5, 0.1], [0, upper, 0]], 0.72, 0.46, 111 + i, { swell: 0.06 }), this.surfaces.bark, this.root)
      const foreGeometry = [this.limb([[0, 0, 0], [-side * 0.1, fore * 0.5, 0.08], [0, fore, 0]], 0.5, 0.42, 121 + i, { swell: 0.1 })]
      for (let k = 0; k < 4; k++) {
        const a = hollowkingHash(k, 122 + i) * Math.PI * 2
        const thorn = hollowkingSpike(T, 0.45 + hollowkingHash(k, 123) * 0.5, 0.11, [Math.cos(a), 0.35, Math.sin(a)], [0, 0.35, 0], [0.6, 0.45, 0.3], [1.6, 1.25, 0.85], k)
        thorn.translate(Math.cos(a) * 0.38, fore * (0.2 + k * 0.18), Math.sin(a) * 0.38)
        foreGeometry.push(thorn)
      }
      const foreMesh = this.mesh(hollowkingMerge(T, foreGeometry), this.surfaces.bark, this.root)
      const elbow = this.mesh(hollowkingKnot(T, 0.55, 131 + i), this.surfaces.bark, this.root)
      this.beards.push(this.beard(elbow, [[0, -0.35, -0.1], [side * 0.3, -0.3, 0.1]], 1.1, 133 + i))

      const hand = new T.Group(); this.root.add(hand)
      this.mesh(hollowkingKnot(T, 0.56, 141 + i, 4, 0.35).scale(1.2, 1.05, 0.8).translate(0, 0.18, 0), this.surfaces.bark, hand)
      const fingers: Three.Group[] = []
      for (let f = 0; f < 4; f++) {
        const thumb = f === 3
        const x = thumb ? -side * 0.5 : (f - 1) * 0.36 * side
        const finger = new T.Group()
        finger.position.set(x, thumb ? 0.05 : 0.45, thumb ? 0.15 : 0)
        finger.rotation.z = thumb ? side * 0.95 : -x * 0.55
        hand.add(finger); fingers.push(finger)
        const reach = thumb ? 0.55 : 0.82 + hollowkingHash(f, 142 + i) * 0.22
        this.mesh(this.limb([[0, 0, 0], [0, reach * 0.55, -0.04], [0, reach, 0.14]], 0.22, 0.13, 143 + f, { segments: 14, sides: 14, moss: 0.2 }), this.surfaces.bark, finger)
        const talon = hollowkingSpike(T, thumb ? 0.9 : 1.45, 0.14, [0, 1, 0.12], [0, -0.06, 0.55], [0.22, 0.14, 0.08], [1.08, 0.9, 0.6], f, 10)
        talon.translate(0, reach - 0.06, 0.14)
        this.mesh(talon, this.surfaces.pale, finger)
      }
      this.arms.push({ upper: upperMesh, fore: foreMesh, elbow, hand, fingers })
    }
  }

  private buildRoots(world: Three.Object3D) {
    const T = this.library.THREE
    const angles = [34, -34, 68, -68, 104, -104, 150, -150], lengths = [5.4, 5.7, 4.9, 4.5, 4.6, 5.0, 4.2, 4.4]
    for (let i = 0; i < HOLLOWKING_ROOTS; i++) {
      const length = lengths[i]!, group = new T.Group(); group.name = `hollowking-root-${i}`
      world.add(group)
      const wig = (hollowkingHash(i, 151) - 0.5) * 0.7
      const points: [number, number, number][] = [[0, 0, -0.5], [wig * 0.4, 0.18, length * 0.24], [-wig * 0.6, -0.45, length * 0.52], [wig * 0.5, -0.88, length * 0.78], [0, -1.05, length]]
      const path = hollowkingCurve(T, points)
      const parts = [this.limb(points, 0.66, 0.035, 152 + i, { segments: 52, sides: 24, moss: 0.95, capEnd: true })]
      for (let k = 0; k < 6; k++) {
        const t = 0.18 + k * 0.12, at = path(t), side = k % 2 ? 1 : -1
        const thorn = hollowkingSpike(T, 0.35 + hollowkingHash(k, 153 + i) * 0.55, 0.11 * (1 - t * 0.5), [side * 0.8, 0.75, 0.3], [0, 0.2, 0.25], [0.55, 0.42, 0.28], [1.45, 1.15, 0.8], k)
        thorn.translate(at.x + side * 0.25 * (1 - t), at.y + 0.12, at.z)
        parts.push(thorn)
      }
      const mesh = this.mesh(hollowkingMerge(T, parts), this.surfaces.bark, group)
      mesh.castShadow = true; mesh.receiveShadow = true
      this.roots.push({ group, angle: angles[i]! * Math.PI / 180, length })
    }
  }

  pose(pose: HollowkingPose, time: number, colors: { ember: Three.Color }) {
    const T = this.library.THREE, v = this.v
    this.root.position.set(0, pose.rise, pose.advance)
    this.chest.rotation.set(pose.lean, pose.twist, pose.roll)
    this.chest.scale.setScalar(1 + pose.breathe * 0.012)
    this.jaw.rotation.x = pose.jaw
    this.crowns.forEach((crown, i) => {
      const side = i ? 1 : -1
      crown.rotation.set(-pose.crownPitch, 0, -side * pose.crownSpread)
      this.tines[i]!.rotation.set(-pose.crownLagPitch * 0.4, 0, -side * pose.crownLag * 0.35)
    })
    this.beards.forEach((beard, i) => { beard.rotation.z = Math.sin(time * 1.3 + i * 1.7) * 0.035 + pose.roll * -0.6; beard.rotation.x = Math.sin(time * 0.9 + i) * 0.03 - pose.lean * 0.7 })

    this.chest.updateMatrix()
    const { upper, fore } = HOLLOWKING_ARM
    this.arms.forEach((arm, i) => {
      const side = i ? 1 : -1, wanted = pose.arms[i]!
      v.shoulder.set(side * 1.65, 4.75 - CHEST_Y, 0.25).applyMatrix4(this.chest.matrix)
      v.target.set(wanted.x, wanted.y, wanted.z)
      v.dir.copy(v.target).sub(v.shoulder)
      const reach = hollowkingClamp(v.dir.length(), Math.abs(upper - fore) + 0.25, upper + fore - 0.05)
      v.dir.normalize()
      v.pole.set(side, 0.15, -0.55)
      v.pole.addScaledVector(v.dir, -v.pole.dot(v.dir)).normalize()
      const cos = hollowkingClamp((upper * upper + reach * reach - fore * fore) / (2 * upper * reach), -1, 1)
      v.elbow.copy(v.shoulder).addScaledVector(v.dir, upper * cos).addScaledVector(v.pole, upper * Math.sqrt(1 - cos * cos))
      v.wrist.copy(v.shoulder).addScaledVector(v.dir, reach)
      this.wrists[i]!.copy(v.wrist)
      v.y.set(0, 1, 0)
      arm.upper.position.copy(v.shoulder); arm.upper.quaternion.setFromUnitVectors(v.y, v.z.copy(v.elbow).sub(v.shoulder).normalize())
      arm.elbow.position.copy(v.elbow)
      v.x.copy(v.wrist).sub(v.elbow).normalize()
      arm.fore.position.copy(v.elbow); arm.fore.quaternion.setFromUnitVectors(v.y, v.x)
      // The talons hang forward and down, whatever the forearm does.
      v.y.copy(v.x).lerp(v.z.set(-side * 0.12, -0.55, 0.83), 0.55).normalize()
      v.z.set(-side * 0.25, -0.85, -0.45)
      v.z.addScaledVector(v.y, -v.z.dot(v.y)).normalize()
      v.x.crossVectors(v.y, v.z)
      this.basis.makeBasis(v.x, v.y, v.z)
      arm.hand.position.copy(v.wrist)
      arm.hand.quaternion.setFromRotationMatrix(this.basis)
      arm.fingers.forEach((finger, f) => { finger.rotation.x = wanted.curl * (f === 3 ? 0.6 : 1) - 0.1 + Math.sin(time * 1.6 + f + i * 2) * 0.025 })
    })

    // Roots run from the moving base to their anchors, so a planted foot never slides.
    this.roots.forEach((root, i) => {
      const sin = Math.sin(root.angle), cos = Math.cos(root.angle), out = 1.55 + root.length, lift = pose.rootLift[i]!
      v.base.set(sin * 1.55, 1.0 + pose.rise, cos * 1.55 + pose.advance)
      const ax = sin * out, az = cos * out + pose.rootAnchor[i]!
      v.anchor.set(ax, hollowkingGroundHeight(ax, az) + lift - 0.02, az)
      v.dir.copy(v.anchor).sub(v.base)
      const distance = v.dir.length(), stretch = Math.sqrt(Math.max(1, distance * distance - 1.05 * 1.05)) / root.length
      v.rest.set(0, -1.05, root.length * stretch).normalize()
      root.group.position.copy(v.base)
      this.q.setFromUnitVectors(v.rest, v.dir.normalize())
      root.group.quaternion.copy(this.q)
      root.group.scale.set(1, 1, stretch)
    })

    // Light from inside: eyes, the throat and the fissures.
    const eyes = pose.eyes
    this.eyeColor.copy(colors.ember)
    this.eyeMaterial.color.copy(this.eyeColor).multiplyScalar(0.3 + eyes * 0.95)
    this.eyeCoreMaterial.color.copy(this.eyeColor).lerp(new T.Color(1, 0.92, 0.75), 0.55).multiplyScalar(0.3 + eyes * 1.25)
    this.glowMaterial.color.copy(this.eyeColor)
    this.glowMaterial.opacity = hollowkingClamp(0.12 + eyes * 0.14)
    this.veinMaterial.color.copy(this.eyeColor).multiplyScalar(0.06 + pose.veins * 1.9)
    ;(this.mouthMaterial.uniforms.uColor!.value as Three.Color).copy(this.eyeColor)
    this.mouthMaterial.uniforms.uGlow!.value = 0.25 + eyes * 0.14 + pose.jaw * 1.3
    this.mouthMaterial.uniforms.uTime!.value = time
  }

  triangles() {
    return this.geometries.reduce((sum, g) => sum + hollowkingTriangles(g), 0)
  }

  dispose() {
    this.geometries.forEach(g => g.dispose())
    this.owned.forEach(m => m.dispose())
    for (const root of this.roots) root.group.removeFromParent()
    this.root.removeFromParent()
  }
}
