import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { hollowkingClamp, hollowkingEase, hollowkingHash, hollowkingNoise } from '../hollowking/HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingMerge, hollowkingSpike, hollowkingTriangles, hollowkingTube,
} from '../hollowking/HollowkingGeometry'
import {
  BLACKBLOOM_HEAD_HEIGHT, BLACKBLOOM_PETALS, BLACKBLOOM_TENDRILS, BLACKBLOOM_WAVES, blackbloomGroundHeight, blackbloomPetalAngle,
} from './BlackbloomDomain'
import type { BlackbloomPose } from './BlackbloomPerformance'
import { blackbloomGlowTexture, blackbloomPetalTextures } from './BlackbloomTextures'

const ALONG = 30
const ACROSS = 16
const EDGE_HOOKS = [0.27, 0.43, 0.59, 0.75] as const
const TEETH = 16
const INNER_TEETH = 11
const FILAMENTS = 13
const TENDRIL_SEGMENTS = 40
const TENDRIL_SIDES = 9
const TENDRIL_THORNS = 8

/** One leaf of the mouth: a petal or the sepal behind it. */
interface BladeShape {
  length: number
  width: number
  /** Where it hinges, out from the middle of the mouth, and how far in front of it. */
  root: number
  depth: number
  cup: number
  thickness: number
  seed: number
}

/** The state of a blade this frame. `closure` is radians-like: 0 open, about 1.3 a shut bud, below 0 flung back. */
interface BladeState { closure: number; curl: number; twist: number }

/** Where the midrib runs: height, depth and slope at each row. */
interface Spine { y: Float32Array; z: Float32Array; slope: Float32Array; narrow: number; twist: number }

const newSpine = (): Spine => ({ y: new Float32Array(ALONG + 1), z: new Float32Array(ALONG + 1), slope: new Float32Array(ALONG + 1), narrow: 1, twist: 0 })

function layBlade(shape: BladeShape, state: BladeState, spine: Spine) {
  const c = state.closure, base = 0.1 + 0.72 * c, curl = 0.2 + 0.7 * state.curl + 0.45 * c
  // Hooked tips: the last fifth turns forward.
  const slopeAt = (u: number) => base + curl * Math.pow(u, 1.5) + 0.6 * hollowkingEase((u - 0.8) / 0.2)
  let y = shape.root, z = shape.depth
  const step = shape.length / ALONG
  for (let i = 0; i <= ALONG; i++) {
    spine.y[i] = y; spine.z[i] = z; spine.slope[i] = slopeAt(i / ALONG)
    const mid = slopeAt((i + 0.5) / ALONG)
    y += Math.cos(mid) * step; z += Math.sin(mid) * step
  }
  spine.narrow = 1 - 0.4 * hollowkingClamp(c / 1.3)
  spine.twist = state.twist
}

/** Half width at u: a lancet, widest about a third of the way out, drawn to a point. */
const bladeWidth = (shape: BladeShape, u: number) => shape.width * Math.pow(Math.max(0, Math.sin(Math.PI * hollowkingClamp(0.14 + 0.86 * Math.pow(u, 0.85)))), 0.78)

/** A point on the blade: u along, v across (-1..1). `back` is the outer skin. Writes into out. */
function bladePoint(shape: BladeShape, spine: Spine, u: number, v: number, back: boolean, out: Three.Vector3) {
  const row = hollowkingClamp(u) * ALONG, i = Math.min(ALONG - 1, Math.floor(row)), f = row - i
  const y = spine.y[i]! + (spine.y[i + 1]! - spine.y[i]!) * f
  const z = spine.z[i]! + (spine.z[i + 1]! - spine.z[i]!) * f
  const slope = spine.slope[i]! + (spine.slope[i + 1]! - spine.slope[i]!) * f
  const w = bladeWidth(shape, u) * spine.narrow, a = Math.abs(v)
  // Cupped, with a raised midrib, ribs fanning toward the tip and a ragged, rippled margin.
  let h = shape.cup * v * v * w
    + 0.13 * Math.exp(-v * v / 0.012) * (1 - u)
    + 0.035 * Math.sin((u * 8.5 - a * 3.1) * Math.PI) * (1 - a) * Math.min(1, u * 5)
    + 0.13 * Math.sin(u * 21 + shape.seed + Math.sign(v) * 1.7) * a * a * a * (1 - u * 0.6)
  if (back) h -= shape.thickness * Math.sqrt(Math.max(0, 1 - u)) * (1 - 0.78 * v * v * v * v) + 0.012
  const x = v * w * (1 + 0.035 * Math.sin(u * 37 + shape.seed * 3 + v) * a * a)
  const turn = spine.twist * u, co = Math.cos(turn), si = Math.sin(turn)
  const across = x * co - h * si, lift = x * si + h * co
  return out.set(across, y - lift * Math.sin(slope), z + lift * Math.cos(slope))
}

/** The grid for a blade: the inner skin is group 0, the outer skin and rim group 1. */
function bladeGeometry(THREE: typeof Three) {
  const row = ACROSS + 1, count = row * (ALONG + 1)
  const uv = new Float32Array(count * 4), color = new Float32Array(count * 6), index: number[] = []
  for (let i = 0; i <= ALONG; i++) for (let j = 0; j <= ACROSS; j++) {
    const u = i / ALONG, v = j / ACROSS * 2 - 1, at = i * row + j
    // Dark at the throat, hot through the middle, bruised again at the tip.
    const hot = Math.exp(-Math.pow((u - 0.4) / 0.3, 2)), edge = 1 - 0.35 * hollowkingEase((Math.abs(v) - 0.55) / 0.45)
    const tip = hollowkingEase((u - 0.62) / 0.38)
    for (const side of [0, 1]) {
      const n = at + side * count
      uv[n * 2] = (v + 1) / 2; uv[n * 2 + 1] = u
      color[n * 3] = (0.42 + 0.95 * hot + 0.25 * tip) * edge
      color[n * 3 + 1] = (0.4 + 0.5 * hot + 0.25 * tip) * edge
      color[n * 3 + 2] = (0.55 + 0.6 * hot + 0.05 * tip) * edge
    }
  }
  for (let i = 0; i < ALONG; i++) for (let j = 0; j < ACROSS; j++) {
    const a = i * row + j
    index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
  }
  const front = index.length
  for (let i = 0; i < ALONG; i++) for (let j = 0; j < ACROSS; j++) {
    const a = count + i * row + j
    index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
  }
  // The rim joins the two skins down both edges.
  for (let i = 0; i < ALONG; i++) {
    const left = i * row, right = i * row + ACROSS
    index.push(left, left + row, left + count, left + count, left + row, left + row + count)
    index.push(right, right + count, right + row, right + count, right + row + count, right + row)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
  geometry.setIndex(index)
  geometry.addGroup(0, front, 0)
  geometry.addGroup(front, index.length - front, 1)
  return geometry
}

interface Blade { mesh: Three.Mesh; geometry: Three.BufferGeometry; shape: BladeShape; spine: Spine; angle: number; last: number }
interface Tendril { azimuth: number; base: number; end: number; arch: number; length: number; radius: number; geometry: Three.BufferGeometry }

export interface BlackbloomFlowerColors {
  plum: Three.Color
  moss: Three.Color
  venom: Three.Color
}

export interface BlackbloomFlowerMaterials {
  readonly bark: Three.MeshStandardMaterial
  readonly fang: Three.MeshStandardMaterial
}

/** The flower: stem, mouth, petals, fangs, throat, roots and whip tendrils, posed from the performance. */
export class BlackbloomFlower {
  readonly root: Three.Group
  readonly head: Three.Group
  readonly petals: Blade[] = []
  private readonly sepals: Blade[] = []
  private readonly stem: Three.Group
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.Material[] = []
  private readonly textures: Three.Texture[] = []
  private readonly skin: Three.MeshStandardMaterial
  private readonly hide: Three.MeshStandardMaterial
  private readonly throat: Three.MeshStandardMaterial
  private readonly lip: Three.MeshStandardMaterial
  private readonly calyx: Three.MeshStandardMaterial
  private readonly filament: Three.MeshStandardMaterial
  private readonly core: Three.MeshBasicMaterial
  private readonly halo: Three.SpriteMaterial
  private readonly hooks: Three.InstancedMesh
  private readonly teeth: Three.InstancedMesh
  private readonly thorns: Three.InstancedMesh
  private readonly filaments: Three.Mesh[] = []
  private readonly tendrils: Tendril[] = []
  private readonly sap: { uWave: { value: Three.Vector2[] }; uSap: { value: number }; uRim: { value: Three.Color } }
  private readonly v: Record<'a' | 'b' | 'c' | 'x' | 'y' | 'z', Three.Vector3>
  private readonly matrix: Three.Matrix4

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: BlackbloomFlowerMaterials) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'blackbloom-flower'
    parent.add(this.root)
    this.stem = new T.Group(); this.stem.name = 'blackbloom-stem'
    this.head = new T.Group(); this.head.name = 'blackbloom-head'
    this.head.position.y = BLACKBLOOM_HEAD_HEIGHT
    this.root.add(this.stem); this.stem.add(this.head)
    this.v = { a: new T.Vector3(), b: new T.Vector3(), c: new T.Vector3(), x: new T.Vector3(), y: new T.Vector3(), z: new T.Vector3() }
    this.matrix = new T.Matrix4()

    const painted = blackbloomPetalTextures(T)
    this.textures.push(painted.skin, painted.sap, painted.height)
    this.sap = { uWave: { value: Array.from({ length: BLACKBLOOM_WAVES }, () => new T.Vector2(-1, 0)) }, uSap: { value: 0.3 }, uRim: { value: new T.Color() } }
    this.skin = this.flesh(new T.MeshStandardMaterial({
      vertexColors: true, map: painted.skin, emissiveMap: painted.sap, bumpMap: painted.height, bumpScale: 3.5, roughness: 0.52, metalness: 0,
    }), true)
    this.hide = this.flesh(new T.MeshStandardMaterial({ vertexColors: true, map: painted.skin, bumpMap: painted.height, bumpScale: 5, roughness: 0.74, metalness: 0 }), false)
    this.throat = new T.MeshStandardMaterial({ vertexColors: true, map: painted.skin, bumpMap: painted.height, bumpScale: 4, roughness: 0.5, metalness: 0, side: T.DoubleSide })
    this.lip = new T.MeshStandardMaterial({ vertexColors: true, bumpMap: painted.height, bumpScale: 9, roughness: 0.58, metalness: 0 })
    this.calyx = new T.MeshStandardMaterial({ vertexColors: true, map: painted.skin, bumpMap: painted.height, bumpScale: 8, roughness: 0.78, metalness: 0, side: T.DoubleSide })
    this.filament = new T.MeshStandardMaterial({ color: 0x3a0a1c, roughness: 0.45, metalness: 0 })
    this.core = new T.MeshBasicMaterial({ toneMapped: false })
    const glow = blackbloomGlowTexture(T); this.textures.push(glow)
    this.halo = new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
    this.materials.push(this.skin, this.hide, this.throat, this.lip, this.calyx, this.filament, this.core, this.halo)

    this.buildBlades()
    this.buildMouth()
    this.buildStem()
    this.buildRoots()

    const fang = this.own(hollowkingSpike(T, 0.82, 0.135, [0, 1, 0], [0, 0, 0.3], [0.3, 0.12, 0.14], [1.15, 1.12, 1.05], 3, 9))
    const hook = this.own(hollowkingSpike(T, 0.5, 0.09, [0, 1, 0], [0, 0, 0.38], [0.16, 0.05, 0.08], [0.82, 0.66, 0.6], 5, 7))
    const instances = (geometry: Three.BufferGeometry, count: number, name: string) => {
      const mesh = new T.InstancedMesh(geometry, surfaces.fang, count)
      mesh.name = name; mesh.castShadow = true; mesh.frustumCulled = false
      return mesh
    }
    this.hooks = instances(hook, BLACKBLOOM_PETALS * EDGE_HOOKS.length * 2, 'blackbloom-hooks')
    this.teeth = instances(fang, TEETH + INNER_TEETH, 'blackbloom-teeth')
    this.head.add(this.hooks, this.teeth)
    this.thorns = instances(hook, BLACKBLOOM_TENDRILS * TENDRIL_THORNS, 'blackbloom-tendril-thorns')
    this.root.add(this.thorns)
    this.buildTendrils()
  }

  private own<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.push(geometry); return geometry }

  /** Moist tissue: a velvet rim of light, and sap that travels along the veins. */
  private flesh(material: Three.MeshStandardMaterial, veined: boolean) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.sap)
      let glow = 'totalEmissiveRadiance += uRim * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.0);'
      if (veined) glow = `float along = vEmissiveMapUv.y; float run = uSap;
        for (int i = 0; i < ${BLACKBLOOM_WAVES}; i++) run += uWave[i].y * exp(-pow((along - uWave[i].x) * 9.0, 2.0));
        totalEmissiveRadiance *= run;
        ${glow}`
      shader.fragmentShader = `uniform vec3 uRim; uniform float uSap; uniform vec2 uWave[${BLACKBLOOM_WAVES}];\n`
        + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`)
    }
    material.customProgramCacheKey = () => `blackbloom-flesh-${veined}`
    return material
  }

  private buildBlades() {
    const T = this.library.THREE
    const add = (list: Blade[], shape: BladeShape, angle: number, materials: Three.Material[], name: string) => {
      const geometry = this.own(bladeGeometry(T))
      const mesh = new T.Mesh(geometry, materials)
      mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false
      mesh.rotation.z = -angle
      this.head.add(mesh)
      list.push({ mesh, geometry, shape, spine: newSpine(), angle, last: Number.NaN })
    }
    for (let i = 0; i < BLACKBLOOM_PETALS; i++) {
      // Alternate petals sit a little behind and reach a little differently, so the mouth is layered.
      const behind = i % 2, size = 1 + (hollowkingHash(i, 601) - 0.5) * 0.1
      add(this.petals, { length: (behind ? 3.75 : 4.05) * size, width: (behind ? 1.25 : 1.4) * size, root: 1.18, depth: behind ? -0.22 : 0, cup: 0.46, thickness: 0.2, seed: i * 2.3 }, blackbloomPetalAngle(i), [this.skin, this.hide], `blackbloom-petal-${i}`)
    }
    for (let i = 0; i < BLACKBLOOM_PETALS; i++) {
      add(this.sepals, { length: 4 + hollowkingHash(i, 602) * 0.7, width: 0.58, root: 1.1, depth: -0.6, cup: 0.75, thickness: 0.14, seed: i * 5.1 }, blackbloomPetalAngle(i + 0.5), [this.calyx, this.calyx], `blackbloom-sepal-${i}`)
    }
  }

  private shapeBlade(blade: Blade, state: BladeState) {
    // Nothing to rebuild while it holds still.
    const key = Math.round(state.closure * 500) * 1e6 + Math.round(state.curl * 500) * 1e3 + Math.round(state.twist * 500)
    layBlade(blade.shape, state, blade.spine)
    if (blade.last === key) return
    blade.last = key
    const position = blade.geometry.getAttribute('position') as Three.BufferAttribute, point = this.v.a
    const row = ACROSS + 1, count = row * (ALONG + 1)
    for (let i = 0; i <= ALONG; i++) for (let j = 0; j <= ACROSS; j++) {
      const u = i / ALONG, v = j / ACROSS * 2 - 1, at = i * row + j
      bladePoint(blade.shape, blade.spine, u, v, false, point); position.setXYZ(at, point.x, point.y, point.z)
      bladePoint(blade.shape, blade.spine, u, v, true, point); position.setXYZ(at + count, point.x, point.y, point.z)
    }
    position.needsUpdate = true
    blade.geometry.computeVertexNormals()
  }

  /** A funnel or cup round the mouth's axis. */
  private cup(radius: (t: number) => number, depth: (t: number) => number, ridges: number, rough: number, color: (t: number, ridge: number) => [number, number, number], rings = 24, sides = 56) {
    const T = this.library.THREE
    const position: number[] = [], uv: number[] = [], colors: number[] = [], index: number[] = []
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
      const t = i / rings, a = (j % sides) / sides * Math.PI * 2
      const ridge = Math.sin(a * ridges + t * 5) * Math.sin(Math.PI * t)
      const r = radius(t) * (1 + rough * ridge + (hollowkingNoise(Math.cos(a) * 3 + 11, Math.sin(a) * 3, t * 7) - 0.5) * 0.16)
      position.push(Math.sin(a) * r, Math.cos(a) * r, depth(t))
      uv.push(j / sides * 6, t)
      colors.push(...color(t, ridge))
    }
    const row = sides + 1
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
      const a = i * row + j
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    return this.own(geometry)
  }

  private buildMouth() {
    const T = this.library.THREE
    // The gullet: a ridged funnel that falls back into the dark.
    const gullet = new T.Mesh(this.cup(t => 1.4 * Math.pow(1 - t, 0.6) + 0.14, t => 0.14 - 2.1 * t, 14, 0.11,
      (t, ridge) => { const k = 1 - 0.9 * hollowkingEase(t * 1.25); return [(1.05 + ridge * 0.4) * k, (0.5 + ridge * 0.2) * k, (0.65 + ridge * 0.2) * k] }), this.throat)
    gullet.receiveShadow = true
    this.head.add(gullet)
    const calyx = new T.Mesh(this.cup(t => 1.62 - 1.05 * Math.pow(t, 1.3), t => -0.14 - 2.1 * t, 9, 0.13,
      (t, ridge) => { const k = 0.85 + ridge * 0.5 - t * 0.2; return [0.9 * k, 0.9 * k, 0.75 * k] }), this.surfaces.bark)
    calyx.castShadow = true
    this.head.add(calyx)
    // A fleshy, puckered lip.
    const lip = new T.Mesh(this.own(hollowkingTube(T, {
      path: t => new T.Vector3(Math.sin(t * Math.PI * 2) * 1.42, Math.cos(t * Math.PI * 2) * 1.42, 0.06 + Math.sin(t * Math.PI * 16) * 0.05),
      radius: (t, a) => 0.2 + 0.1 * Math.pow(Math.abs(Math.sin(t * Math.PI * 13 + Math.sin(t * 40) * 0.8)), 2) + (hollowkingNoise(t * 46, a * 2.2) - 0.5) * 0.19,
      segments: 112, sides: 16, tile: 1.6, color: t => { const k = 0.55 + 0.75 * hollowkingNoise(t * 38, 3); return [k, k * 0.55, k * 0.72] },
    })), this.lip)
    lip.castShadow = true; lip.receiveShadow = true
    this.head.add(lip)

    // Luminous stamens standing out of the dark.
    for (let i = 0; i < FILAMENTS; i++) {
      const a = i * 2.39996, r = 0.08 + 0.5 * Math.sqrt((i + 0.5) / FILAMENTS), length = 0.75 + hollowkingHash(i, 611) * 0.55
      const out: [number, number] = [Math.sin(a), Math.cos(a)]
      const path = hollowkingCurve(T, [[0, 0, 0], [out[0] * 0.08, out[1] * 0.08 - 0.05, length * 0.45], [out[0] * 0.32, out[1] * 0.32 + 0.06, length]])
      const stalk = hollowkingTube(T, { path, segments: 10, sides: 5, radius: t => 0.028 - 0.014 * t })
      const bulb = new T.SphereGeometry(0.06, 8, 6); bulb.scale(1, 1, 1.5); bulb.translate(out[0] * 0.32, out[1] * 0.32 + 0.06, length)
      bulb.setAttribute('color', new T.Float32BufferAttribute(new Array(bulb.getAttribute('position').count * 3).fill(1), 3))
      const mesh = new T.Mesh(this.own(hollowkingMerge(T, [stalk, bulb])), this.filament)
      mesh.position.set(out[0] * r, out[1] * r, -1.35)
      this.filaments.push(mesh); this.head.add(mesh)
    }
    const core = new T.Mesh(this.own(new T.SphereGeometry(0.3, 20, 14)), this.core)
    core.position.z = -1.75
    this.head.add(core)
    const halo = new T.Sprite(this.halo)
    halo.position.z = -0.6; halo.scale.setScalar(2.6)
    this.head.add(halo)
  }

  private buildStem() {
    const T = this.library.THREE
    const spine = hollowkingCurve(T, [[0.1, -0.7, 0.2], [0.75, 1.2, -1.15], [-0.55, 2.8, -2.05], [0.2, 4.15, -2.7], [0, BLACKBLOOM_HEAD_HEIGHT, -2.05]])
    const thick = (t: number) => 0.92 - 0.3 * t
    const parts: Three.BufferGeometry[] = [hollowkingTube(T, {
      path: spine, segments: 64, sides: 36, tile: 2,
      radius: (t, a) => thick(t) * (1 + Math.max(0, 0.22 - t) * 4 * (0.5 + Math.pow(Math.abs(Math.cos(a * 2.5)), 3))) * (1 + 0.3 * hollowkingBarkRelief(a + t * 5, t * 9, thick(t), 41)),
      color: (t, a, p) => hollowkingBarkColor(hollowkingBarkRelief(a + t * 5, t * 9, thick(t), 41), p, 0.7, 41),
    })]
    // Three vines wound round it, each bristling.
    for (let k = 0; k < 3; k++) {
      const at = (t: number) => {
        const centre = spine(t), a = t * 9 + k * Math.PI * 2 / 3, r = thick(t) * 1.02 + 0.05
        return centre.add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r))
      }
      parts.push(hollowkingTube(T, { path: at, segments: 90, sides: 9, capEnd: true, tile: 1.4, radius: t => 0.15 - 0.08 * t, color: () => [0.7, 0.95, 0.6] }))
      for (let i = 0; i < 12; i++) {
        const t = 0.05 + i * 0.075, from = at(t), out = from.clone().sub(spine(t)).normalize()
        const thorn = hollowkingSpike(T, 0.42, 0.075, [out.x, 0.25, out.z], [0, 0.3, 0], [0.6, 0.45, 0.35], [1.4, 0.85, 0.65], i + k * 13, 6)
        thorn.translate(from.x, from.y, from.z)
        parts.push(thorn)
      }
    }
    const mesh = new T.Mesh(this.own(hollowkingMerge(T, parts)), this.surfaces.bark)
    mesh.castShadow = true; mesh.receiveShadow = true
    this.stem.add(mesh)
    // The swelling where the head sits.
    const burl = new T.Mesh(this.own(hollowkingKnot(T, 0.85, 43, 5, 0.6, 2)), this.surfaces.bark)
    burl.position.set(0, BLACKBLOOM_HEAD_HEIGHT, -2.15); burl.castShadow = true
    this.stem.add(burl)
  }

  private buildRoots() {
    const T = this.library.THREE
    const parts: Three.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + 0.33 + (hollowkingHash(i, 621) - 0.5) * 0.3, length = 3.6 + hollowkingHash(i, 622) * 3.2
      const at = (k: number, side: number, lift: number): [number, number, number] => {
        const b = a + side, x = Math.sin(b) * length * k, z = Math.cos(b) * length * k
        return [x, blackbloomGroundHeight(x, z) + lift, z]
      }
      const path = hollowkingCurve(T, [[0, 1.3, 0], at(0.22, 0.1, 0.55), at(0.5, -0.14, 0.14), at(0.76, 0.12, 0.3), at(1, -0.05, -0.12)])
      const thick = (t: number) => 0.58 * Math.pow(1 - t, 0.9) + 0.03
      parts.push(hollowkingTube(T, {
        path, segments: 40, sides: 14, front: [0, 1, 0], capEnd: true, tile: 1.6,
        radius: (t, angle) => thick(t) * (1 + 0.32 * hollowkingBarkRelief(angle, t * 8, thick(t), 47 + i)),
        color: (t, angle, p) => hollowkingBarkColor(hollowkingBarkRelief(angle, t * 8, thick(t), 47 + i), p, 0.85, 47 + i),
      }))
      for (let k = 1; k < 5; k++) {
        const t = k * 0.18, from = path(t)
        const thorn = hollowkingSpike(T, 0.5 * (1 - t * 0.5), 0.085 * (1 - t * 0.4), [(hollowkingHash(k, 623 + i) - 0.5), 1, (hollowkingHash(k, 624 + i) - 0.5)], [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [0.55, 0.4, 0.32], [1.3, 0.8, 0.62], i * 7 + k, 6)
        thorn.translate(from.x, from.y + thick(t) * 0.7, from.z)
        parts.push(thorn)
      }
    }
    const mesh = new T.Mesh(this.own(hollowkingMerge(T, parts)), this.surfaces.bark)
    mesh.name = 'blackbloom-roots'; mesh.castShadow = true; mesh.receiveShadow = true
    this.root.add(mesh)
  }

  private buildTendrils() {
    const T = this.library.THREE
    // Two raised whips reach to the sides; four crawl out across the clearing. No two are alike.
    const specs: readonly [number, number, number, number, number, number][] = [
      [1.52, 2.4, 3.9, 0.35, 7.4, 0.36], [-1.46, 2.15, 3.3, 0.6, 7.0, 0.38], [0.82, 0.7, 0.25, 0.55, 5.6, 0.27],
      [-0.94, 0.55, 0.35, 0.45, 6.1, 0.29], [2.24, 1.5, 1.4, 2.2, 6.0, 0.3], [-2.36, 1.3, 0.9, 2.6, 6.4, 0.3],
    ]
    const row = TENDRIL_SIDES + 1
    for (const [azimuth, base, end, arch, length, radius] of specs) {
      const count = row * (TENDRIL_SEGMENTS + 1), uv = new Float32Array(count * 2), color = new Float32Array(count * 3), index: number[] = []
      for (let i = 0; i <= TENDRIL_SEGMENTS; i++) for (let j = 0; j <= TENDRIL_SIDES; j++) {
        const n = i * row + j, t = i / TENDRIL_SEGMENTS, groove = 0.82 + 0.3 * hollowkingHash(j % TENDRIL_SIDES, 631) + 0.12 * hollowkingNoise(t * 22, j)
        uv[n * 2] = j / TENDRIL_SIDES; uv[n * 2 + 1] = t * length / 1.6
        color[n * 3] = groove * (1 + t * 0.35); color[n * 3 + 1] = groove * (1 - t * 0.1); color[n * 3 + 2] = groove * (0.9 + t * 0.1)
      }
      for (let i = 0; i < TENDRIL_SEGMENTS; i++) for (let j = 0; j < TENDRIL_SIDES; j++) {
        const a = i * row + j
        index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
      }
      const geometry = this.own(new T.BufferGeometry())
      geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3))
      geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3))
      geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
      geometry.setAttribute('color', new T.BufferAttribute(color, 3))
      geometry.setIndex(index)
      const mesh = new T.Mesh(geometry, this.surfaces.bark)
      mesh.name = `blackbloom-tendril-${this.tendrils.length}`; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false
      this.root.add(mesh)
      this.tendrils.push({ azimuth, base, end, arch, length, radius, geometry })
    }
  }

  /** Where tendril i is at t: anchored at the stem, with a travelling lash. */
  private tendrilPoint(i: number, t: number, pose: BlackbloomPose, time: number, out: Three.Vector3) {
    const s = this.tendrils[i]!, sin = Math.sin(s.azimuth), cos = Math.cos(s.azimuth)
    const reach = s.length * pose.reach, age = pose.lash[i * 2]!, strength = pose.lash[i * 2 + 1]!
    const front = Math.max(0, t - age * 2.4), wave = strength * Math.exp(-age * 2.4) * Math.exp(-((t - age * 2.4) ** 2) / 0.028) * hollowkingClamp(t * 4)
    const sway = (Math.sin(t * 5.5 + time * (0.8 + i * 0.07) + i * 2.1) * 0.32 + Math.sin(t * 11 - time * 0.6 + i) * 0.1) * t
    const side = sway + wave * 0.9 * (i % 2 ? -1 : 1) + front * 0.02 * pose.breathe
    const r = 0.35 + reach * t
    let y = s.base * (1 - t) + s.end * t + s.arch * Math.sin(Math.PI * t) + Math.sin(time * 0.9 + i * 1.7 + t * 3) * 0.14 * t + wave * 2 + Math.pow(t, 4) * 0.95
    // The two raised whips stay behind the petals until they are clear of them; the low ones leave from behind the stem.
    const back = i < 2 ? 2.1 * (1 - t * t * t) : 1.3 * (1 - hollowkingClamp(t * 1.8))
    const x = sin * r + cos * side, z = cos * r - sin * side - back
    y = Math.max(y, blackbloomGroundHeight(x, z) + s.radius * (1 - t) + 0.05)
    return out.set(x, y, z)
  }

  private layTendrils(pose: BlackbloomPose, time: number) {
    const { a: here, b: ahead, c: offset, x: normal, y: binormal, z: tangent } = this.v
    const row = TENDRIL_SIDES + 1, q = this.library.THREE
    const up = new q.Vector3(0, 1, 0)
    this.tendrils.forEach((tendril, i) => {
      const position = tendril.geometry.getAttribute('position') as Three.BufferAttribute, normals = tendril.geometry.getAttribute('normal') as Three.BufferAttribute
      for (let s = 0; s <= TENDRIL_SEGMENTS; s++) {
        const t = s / TENDRIL_SEGMENTS
        this.tendrilPoint(i, t, pose, time, here)
        this.tendrilPoint(i, Math.min(1, t + 0.012), pose, time, ahead)
        if (s === TENDRIL_SEGMENTS) this.tendrilPoint(i, t - 0.012, pose, time, ahead).sub(here).negate()
        else ahead.sub(here)
        tangent.copy(ahead).normalize()
        normal.copy(up).addScaledVector(tangent, -tangent.y)
        if (normal.lengthSq() < 1e-4) normal.set(1, 0, 0)
        normal.normalize()
        binormal.crossVectors(tangent, normal)
        const radius = s === TENDRIL_SEGMENTS ? 0.004 : tendril.radius * Math.pow(1 - t, 0.75) * (1 + 0.14 * Math.sin(t * 40 + i)) + 0.012
        for (let j = 0; j <= TENDRIL_SIDES; j++) {
          const angle = (j % TENDRIL_SIDES) / TENDRIL_SIDES * Math.PI * 2
          offset.copy(normal).multiplyScalar(Math.cos(angle)).addScaledVector(binormal, Math.sin(angle))
          const n = s * row + j
          normals.setXYZ(n, offset.x, offset.y, offset.z)
          position.setXYZ(n, here.x + offset.x * radius, here.y + offset.y * radius, here.z + offset.z * radius)
        }
      }
      position.needsUpdate = true; normals.needsUpdate = true
      for (let k = 0; k < TENDRIL_THORNS; k++) {
        const t = 0.16 + k * 0.1, angle = k * 2.4 + i
        this.tendrilPoint(i, t, pose, time, here)
        tangent.copy(this.tendrilPoint(i, t + 0.02, pose, time, ahead)).sub(here).normalize()
        normal.copy(up).addScaledVector(tangent, -tangent.y).normalize()
        binormal.crossVectors(tangent, normal)
        offset.copy(normal).multiplyScalar(Math.abs(Math.cos(angle))).addScaledVector(binormal, Math.sin(angle))
        const radius = tendril.radius * Math.pow(1 - t, 0.75)
        here.addScaledVector(offset, radius * 0.7)
        this.place(this.thorns, i * TENDRIL_THORNS + k, here, offset.addScaledVector(tangent, 0.45), tangent, 1.15 - t * 0.6)
      }
    })
    this.thorns.instanceMatrix.needsUpdate = true
  }

  /** Sets instance n at `at`, pointing its length along `direction` and hooking toward `hook`. */
  private place(mesh: Three.InstancedMesh, n: number, at: Three.Vector3, direction: Three.Vector3, hook: Three.Vector3, size: number) {
    const y = direction.normalize(), z = hook.addScaledVector(y, -hook.dot(y))
    if (z.lengthSq() < 1e-5) z.set(y.y, -y.x, 0)
    z.normalize()
    const x = this.v.b.crossVectors(y, z)
    this.matrix.makeBasis(x, y, z)
    this.matrix.scale(this.v.c.setScalar(size))
    this.matrix.setPosition(at)
    mesh.setMatrixAt(n, this.matrix)
  }

  private layHooks(pose: BlackbloomPose) {
    const T = this.library.THREE, axis = new T.Vector3(0, 0, 1)
    const at = new T.Vector3(), direction = new T.Vector3(), forward = new T.Vector3()
    let n = 0
    this.petals.forEach(blade => {
      for (const u of EDGE_HOOKS) for (const side of [-1, 1]) {
        bladePoint(blade.shape, blade.spine, u, side * 0.97, false, at)
        const slope = blade.spine.slope[Math.round(u * ALONG)]!
        // Out from the edge, raked toward the tip, lifted off the face.
        direction.set(side * 0.72, Math.cos(slope) * 0.5, Math.sin(slope) * 0.5)
        forward.set(0, -Math.sin(slope), Math.cos(slope))
        direction.addScaledVector(forward, 0.5 + pose.hookTwist * side)
        at.applyAxisAngle(axis, -blade.angle); direction.applyAxisAngle(axis, -blade.angle); forward.applyAxisAngle(axis, -blade.angle)
        this.place(this.hooks, n, at, direction, forward, (1.45 - u) * (0.7 + 0.65 * hollowkingHash(n, 651)) * (1 + pose.fang * 0.8))
        n++
      }
    })
    this.hooks.instanceMatrix.needsUpdate = true
  }

  private layTeeth(pose: BlackbloomPose) {
    const at = new this.library.THREE.Vector3(), direction = new this.library.THREE.Vector3(), hook = new this.library.THREE.Vector3()
    for (let i = 0; i < TEETH + INNER_TEETH; i++) {
      const inner = i >= TEETH, k = inner ? i - TEETH : i
      const a = (k + (inner ? 0.5 : 0)) / (inner ? INNER_TEETH : TEETH) * Math.PI * 2 + (hollowkingHash(i, 641) - 0.5) * 0.12
      const x = Math.sin(a), y = Math.cos(a)
      // A shut mouth folds its fangs across; a snare drives them out.
      const tilt = hollowkingClamp((inner ? 0.62 : 0.98) - pose.teethClose * 0.8, 0.05, 1.35)
      const radius = (inner ? 0.9 : 1.36) - pose.fang * 0.55
      at.set(x * radius, y * radius, (inner ? -0.42 : 0.16) + pose.fang)
      direction.set(-x * Math.cos(tilt), -y * Math.cos(tilt), Math.sin(tilt))
      hook.set(-x, -y, -0.35)
      this.place(this.teeth, i, at, direction, hook, (inner ? 0.62 : 1) * (0.82 + hollowkingHash(i, 642) * 0.4) * (1 + pose.fang * 0.7))
    }
    this.teeth.instanceMatrix.needsUpdate = true
  }

  pose(pose: BlackbloomPose, time: number, colors: BlackbloomFlowerColors) {
    this.stem.rotation.set(pose.leanX, 0, pose.leanZ)
    this.head.position.y = BLACKBLOOM_HEAD_HEIGHT + pose.lift
    this.head.scale.setScalar(1 + pose.breathe * 0.008)
    let average = 0, twist = 0
    this.petals.forEach((blade, i) => {
      average += pose.closure[i]!; twist += pose.twist[i]!
      this.shapeBlade(blade, { closure: pose.closure[i]!, curl: pose.curl, twist: pose.twist[i]! })
    })
    average /= BLACKBLOOM_PETALS; twist /= BLACKBLOOM_PETALS
    for (const blade of this.sepals) this.shapeBlade(blade, { closure: average * 0.72 - 0.14, curl: pose.curl * 0.8, twist: -twist })
    this.layHooks(pose)
    this.layTeeth(pose)
    this.layTendrils(pose, time)
    this.filaments.forEach((mesh, i) => {
      mesh.rotation.set(Math.sin(time * 1.7 + i * 1.9) * 0.09 + pose.throat * 0.03, Math.sin(time * 1.3 + i * 2.7) * 0.09, 0)
      mesh.scale.z = 0.85 + pose.throat * 0.22 + average * 0.1
    })

    // The tint lifts the dark swatch into living tissue.
    this.skin.color.copy(colors.plum).multiplyScalar(6.2)
    this.hide.color.copy(colors.plum).multiplyScalar(2.6)
    this.throat.color.copy(colors.plum).multiplyScalar(5)
    this.lip.color.copy(colors.plum).multiplyScalar(3.6)
    this.calyx.color.copy(colors.plum).lerp(colors.moss, 0.82).multiplyScalar(5)
    this.throat.emissive.copy(colors.venom).multiplyScalar(0.012 + pose.throat * 0.03)
    this.skin.emissive.copy(colors.venom)
    this.sap.uSap.value = pose.veins
    this.sap.uRim.value.copy(colors.venom).multiplyScalar(0.07 + pose.throat * 0.05)
    this.sap.uWave.value.forEach((wave, i) => wave.set(pose.waves[i * 2]!, pose.waves[i * 2 + 1]!))
    this.filament.emissive.copy(colors.venom).multiplyScalar(0.3 + pose.throat * 2.6)
    this.core.color.copy(colors.venom).multiplyScalar(0.25 + pose.throat * 3)
    this.halo.color.copy(colors.venom)
    this.halo.opacity = hollowkingClamp(0.06 + pose.throat * 0.3) * (1 - 0.8 * hollowkingClamp(average))
  }

  /** The mouth's petal tip in the flower's own space, for spore bursts. */
  tip(i: number, out: Three.Vector3) {
    const blade = this.petals[((i % BLACKBLOOM_PETALS) + BLACKBLOOM_PETALS) % BLACKBLOOM_PETALS]!
    bladePoint(blade.shape, blade.spine, 0.97, 0, false, out)
    return out.applyAxisAngle(this.v.z.set(0, 0, 1), -blade.angle).add(this.head.position)
  }

  triangles() {
    let total = 0
    this.root.traverse(o => {
      const mesh = o as Three.InstancedMesh
      if (mesh.isMesh) total += hollowkingTriangles(mesh.geometry) * (mesh.isInstancedMesh ? mesh.count : 1)
    })
    return total
  }

  dispose() {
    this.hooks.dispose(); this.teeth.dispose(); this.thorns.dispose()
    this.geometries.forEach(g => g.dispose())
    this.materials.forEach(m => m.dispose())
    this.textures.forEach(t => t.dispose())
    this.root.removeFromParent()
  }
}
