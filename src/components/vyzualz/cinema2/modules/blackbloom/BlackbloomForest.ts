import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { hollowkingClamp, hollowkingEase, hollowkingHash, hollowkingNoise } from '../hollowking/HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingLeafTexture, hollowkingMerge, hollowkingSpike, hollowkingTriangles,
  hollowkingTube,
} from '../hollowking/HollowkingGeometry'
import { BLACKBLOOM_VIEW_KEYS, BLACKBLOOM_VIEWS, blackbloomGroundHeight } from './BlackbloomDomain'

const SHARE: Readonly<Record<Cinema2RenderQualityLevel, number>> = { low: 0.4, medium: 0.68, high: 1, export: 1 } as Record<Cinema2RenderQualityLevel, number>

type Point = readonly [number, number, number]

/** How far a spot on the floor is from the nearest camera's line to the middle of the clearing. */
export function woodlandSightClearance(views: readonly Point[], x: number, z: number) {
  let nearest = Infinity
  for (const [cx, , cz] of views) {
    const ex = cx * 1.15, ez = cz * 1.15, length = ex * ex + ez * ez
    const t = hollowkingClamp((x * ex + z * ez) / length)
    nearest = Math.min(nearest, Math.hypot(x - ex * t, z - ez * t))
  }
  return nearest
}

/** What a scene changes about the wood round its subject. */
export interface BlackbloomForestLayout {
  /** Camera positions: trees stay off their lines and undergrowth off their lenses. */
  readonly views: readonly Point[]
  ground(x: number, z: number): number
  /** False where the floor belongs to the subject. */
  clear(x: number, z: number): boolean
  /** False where a tree would stand against the subject's silhouette. */
  open(x: number, z: number): boolean
  /** The great trunks that frame the establishing shot: x, z, turn, size, variant. */
  readonly frames: readonly (readonly [number, number, number, number, number])[]
  /** Clusters of glowing fungus. */
  readonly caps: number
  /** False leaves the floor without fallen leaves. */
  readonly litter?: boolean
  /** How much grows here, where a scene wants other than the bloom's open wood. */
  readonly density?: Partial<WoodlandDensity>
}

export interface WoodlandDensity {
  /** Great trees, and the radii they stand between. */
  trees: number
  ring: readonly [number, number]
  /** How far trunks keep off a camera's line, in front of the middle and behind it. */
  lineClear: readonly [number, number]
  /** Sprays of foliage per tree. */
  leaves: number
  ferns: number
  tufts: number
  brambles: number
}

const WOODLAND_DENSITY: WoodlandDensity = { trees: 128, ring: [10.5, 62], lineClear: [7, 4.5], leaves: 18, ferns: 460, tufts: 3400, brambles: 48 }

const BLACKBLOOM_LAYOUT: BlackbloomForestLayout = {
  views: BLACKBLOOM_VIEW_KEYS.map(key => BLACKBLOOM_VIEWS[key].position),
  ground: blackbloomGroundHeight,
  clear: () => true,
  // The sky is left open behind the mouth so the petals cut out against the haze.
  open: (x, z) => !(z < 0 && Math.abs(x) < 7.5 && Math.hypot(x, z) < 27),
  frames: [[-9.6, 4.2, 0.9, 1.2, 1], [10.4, 0.6, 3.9, 1.15, 3], [-13.5, -6, 2.1, 1.1, 0]],
  caps: 54,
}

export const blackbloomSightClearance = (x: number, z: number) => woodlandSightClearance(BLACKBLOOM_LAYOUT.views, x, z)

interface Spot { x: number; z: number; y: number; turn: number; size: number; variant: number }

function scatter(ground: (x: number, z: number) => number, count: number, seed: number, inner: number, outer: number, keep: (x: number, z: number, i: number) => boolean, size: (i: number) => number, variants = 1): Spot[] {
  const spots: Spot[] = []
  for (let i = 0; spots.length < count && i < count * 8; i++) {
    const a = hollowkingHash(i, seed) * Math.PI * 2, r = Math.sqrt(inner * inner + hollowkingHash(i, seed + 1) * (outer * outer - inner * inner))
    const x = Math.sin(a) * r, z = Math.cos(a) * r
    if (!keep(x, z, i)) continue
    spots.push({ x, z, y: ground(x, z), turn: hollowkingHash(i, seed + 2) * Math.PI * 2, size: size(i), variant: Math.floor(hollowkingHash(i, seed + 3) * variants) })
  }
  return spots
}

export interface BlackbloomForestMaterials {
  readonly bark: Three.MeshStandardMaterial
  readonly soil: Three.MeshStandardMaterial
}

/** The corrupted wood round the bloom. Laid out once from fixed seeds; only wind and impacts move it. */
export class BlackbloomForest {
  readonly root: Three.Group
  private readonly density: WoodlandDensity
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly owned: (Three.Material | Three.Texture)[] = []
  private readonly scaled: { mesh: Three.InstancedMesh; count: number; fixed: boolean }[] = []
  private readonly uniforms: { uTime: { value: number }; uWind: { value: number }; uPush: { value: number } }
  private readonly growth: Three.MeshStandardMaterial
  private readonly glowcap: Three.MeshStandardMaterial
  readonly treeSpots: Spot[] = []
  private quality: Cinema2RenderQualityLevel | null = null

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: BlackbloomForestMaterials, private readonly layout: BlackbloomForestLayout = BLACKBLOOM_LAYOUT) {
    const T = library.THREE
    this.density = { ...WOODLAND_DENSITY, ...layout.density }
    this.root = new T.Group(); this.root.name = 'blackbloom-forest'
    parent.add(this.root)
    this.uniforms = { uTime: { value: 0 }, uWind: { value: 0.4 }, uPush: { value: 0 } }
    this.growth = this.alive({ vertexColors: true, side: T.DoubleSide, roughness: 0.78, metalness: 0 }, 1.6, 0.5)
    this.glowcap = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 })
    this.owned.push(this.glowcap)
    this.buildGround()
    this.buildTrees()
    this.buildUndergrowth()
    this.buildRocks()
    this.buildCaps()
  }

  /** A material that sways with the wind and leans away from the flower when it strikes. */
  private alive(options: Three.MeshStandardMaterialParameters, sway: number, flinch: number) {
    const material = new this.library.THREE.MeshStandardMaterial(options)
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = 'uniform float uTime; uniform float uWind; uniform float uPush;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        vec4 world = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          world = instanceMatrix * world;
        #endif
        float bend = clamp(position.y * ${sway.toFixed(3)}, 0.0, 1.5);
        world.x += sin(uTime*1.3 + world.x*0.41 + world.z*0.29) * uWind * bend * 0.16;
        world.z += cos(uTime*1.07 + world.x*0.23 - world.z*0.37) * uWind * bend * 0.11;
        float away = length(world.xz);
        world.xz += world.xz / max(away, 0.5) * uPush * bend * ${flinch.toFixed(3)} * exp(-away * 0.08);
        vec4 mvPosition = modelViewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;`)
    }
    material.customProgramCacheKey = () => `blackbloom-alive-${sway}-${flinch}`
    this.owned.push(material)
    return material
  }

  private instances(geometry: Three.BufferGeometry, material: Three.Material, spots: readonly Spot[], options: { tint?: (i: number) => [number, number, number]; fixed?: boolean; squash?: (s: Spot, i: number) => [number, number, number]; lift?: (s: Spot, i: number) => number; tilt?: number; shadow?: boolean } = {}) {
    const T = this.library.THREE
    if (!this.geometries.includes(geometry)) this.geometries.push(geometry)
    const mesh = new T.InstancedMesh(geometry, material, spots.length)
    const matrix = new T.Matrix4(), q = new T.Quaternion(), euler = new T.Euler(), position = new T.Vector3(), scale = new T.Vector3(), color = new T.Color()
    spots.forEach((s, i) => {
      const [sx, sy, sz] = options.squash?.(s, i) ?? [1, 1, 1]
      const tilt = options.tilt ?? 0
      euler.set((hollowkingHash(i, 701) - 0.5) * tilt, s.turn, (hollowkingHash(i, 702) - 0.5) * tilt)
      matrix.compose(position.set(s.x, s.y + (options.lift?.(s, i) ?? 0), s.z), q.setFromEuler(euler), scale.set(s.size * sx, s.size * sy, s.size * sz))
      mesh.setMatrixAt(i, matrix)
      if (options.tint) { const [r, g, b] = options.tint(i); mesh.setColorAt(i, color.setRGB(r, g, b)) }
    })
    mesh.castShadow = options.shadow === true; mesh.receiveShadow = true
    mesh.frustumCulled = false
    this.root.add(mesh)
    this.scaled.push({ mesh, count: spots.length, fixed: options.fixed === true })
    return mesh
  }

  private buildGround() {
    const T = this.library.THREE
    const geometry = new T.PlaneGeometry(180, 180, 160, 160)
    geometry.rotateX(-Math.PI / 2)
    const position = geometry.getAttribute('position') as Three.BufferAttribute, uv = geometry.getAttribute('uv') as Three.BufferAttribute
    const color: number[] = []
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), r = Math.hypot(x, z)
      position.setY(i, this.layout.ground(x, z))
      uv.setXY(i, x / 6, -z / 6)
      const moss = hollowkingEase((hollowkingNoise(x * 0.3 + 12, z * 0.3 + 3) - 0.42) * 3.2)
      // Churned, stained earth where the stem goes in.
      const earth = hollowkingEase((5.5 - r) / 3.5)
      const shade = (0.7 + hollowkingNoise(x * 0.9, z * 0.9) * 0.6) * (1 - 0.3 * hollowkingEase((r - 16) / 22))
      color.push(shade * (0.9 - 0.45 * moss + 0.2 * earth), shade * (0.78 + 0.34 * moss - 0.22 * earth), shade * (0.82 - 0.18 * moss - 0.08 * earth))
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geometry.computeVertexNormals()
    this.geometries.push(geometry)
    const ground = new T.Mesh(geometry, this.surfaces.soil)
    ground.receiveShadow = true
    this.root.add(ground)
  }

  /** One twisted tree: a furrowed trunk with a root flare and bare, forking limbs. */
  private tree(v: number) {
    const T = this.library.THREE
    const height = 15 + hollowkingHash(v, 711) * 8, radius = 0.28 + hollowkingHash(v, 712) * 0.26
    const lean = (hollowkingHash(v, 713) - 0.5) * 3, kink = (hollowkingHash(v, 714) - 0.5) * 2.2
    const path = hollowkingCurve(T, [[0, -0.5, 0], [kink * 0.45, height * 0.22, kink * 0.25], [-kink * 0.55, height * 0.5, -kink * 0.2], [lean * 0.3, height * 0.75, 0.3], [lean, height, lean * 0.3]])
    const limb = (p: (t: number) => Three.Vector3, from: number, to: number, segments: number, sides: number, seed: number, flare: number) => {
      const r = (t: number) => from + (to - from) * t
      return hollowkingTube(T, {
        path: p, segments, sides, tile: 1.8, capEnd: true,
        radius: (t, a) => r(t) * (1 + flare * Math.max(0, 1 - t * 13) * (1 + Math.pow(Math.abs(Math.cos(a * 2.5 + v)), 3))) * (1 + 0.3 * hollowkingBarkRelief(a, t * 9, r(t), seed)),
        color: (t, a, point) => hollowkingBarkColor(hollowkingBarkRelief(a, t * 9, r(t), seed), point, 0.65, seed),
      })
    }
    const parts = [limb(path, radius, radius * 0.3, 32, 12, v + 50, 1.1)]
    for (let b = 0; b < 6; b++) {
      const t = 0.27 + b * 0.12, from = path(t), a = b * 2.4 + v * 1.7, reach = 1.8 + hollowkingHash(b, 715 + v) * 3.4
      const mid: [number, number, number] = [from.x + Math.sin(a) * reach * 0.5, from.y + reach * 0.15, from.z + Math.cos(a) * reach * 0.5]
      const end: [number, number, number] = [from.x + Math.sin(a) * reach, from.y + reach * 0.75, from.z + Math.cos(a) * reach]
      parts.push(limb(hollowkingCurve(T, [[from.x, from.y, from.z], mid, end]), radius * (1 - t) * 0.7, 0.015, 9, 6, b + v, 0))
      parts.push(limb(hollowkingCurve(T, [mid, [mid[0] + Math.sin(a + 1.2) * reach * 0.25, mid[1] + reach * 0.28, mid[2] + Math.cos(a + 1.2) * reach * 0.25], [mid[0] + Math.sin(a + 1.5) * reach * 0.4, mid[1] + reach * 0.7, mid[2] + Math.cos(a + 1.5) * reach * 0.4]]), radius * (1 - t) * 0.3, 0.01, 6, 5, b + v + 9, 0))
    }
    return { geometry: hollowkingMerge(T, parts), path, height }
  }

  private buildTrees() {
    const T = this.library.THREE
    const variants = Array.from({ length: 5 }, (_, v) => this.tree(v))
    // Kept off every camera's line.
    const { views, ground, open: unblocked } = this.layout
    const { lineClear, ring, trees, leaves: sprays } = this.density
    const open = (x: number, z: number) => woodlandSightClearance(views, x, z) > lineClear[z > 0 ? 0 : 1] && unblocked(x, z)
    const spots = scatter(ground, trees, 721, ring[0], ring[1], open, i => 0.7 + hollowkingHash(i, 725) * 0.75, variants.length)
    // Great dark trunks that frame the establishing shot, as in the reference.
    for (const [x, z, turn, size, variant] of this.layout.frames) spots.unshift({ x, z, y: ground(x, z), turn, size, variant })
    this.treeSpots.push(...spots)
    variants.forEach((variant, v) => this.instances(variant.geometry, this.surfaces.bark, spots.filter(s => s.variant === v), { shadow: true }))

    // Sparse, ragged foliage high in the branches.
    const texture = hollowkingLeafTexture(T); this.owned.push(texture)
    const leaf = this.alive({ map: texture, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.8, metalness: 0 }, 0.35, 0.25)
    const spray = hollowkingMerge(T, [0, 1, 2].map(i => {
      const plane = new T.PlaneGeometry(1, 1)
      plane.rotateX(-0.9 + i * 0.6); plane.rotateY(i * 2.1); plane.translate((i - 1) * 0.18, i * 0.1, 0)
      return plane
    }))
    const leaves: Spot[] = []
    spots.forEach((tree, n) => {
      const variant = variants[tree.variant]!
      for (let k = 0; k < sprays; k++) {
        const i = n * sprays + k, t = 0.55 + hollowkingHash(i, 731) * 0.45, at = variant.path(t)
        const a = hollowkingHash(i, 732) * Math.PI * 2, out = hollowkingHash(i, 733) * 3.2
        const c = Math.cos(tree.turn), s = Math.sin(tree.turn)
        const x = tree.x + (at.x * c + at.z * s) * tree.size + Math.sin(a) * out, z = tree.z + (-at.x * s + at.z * c) * tree.size + Math.cos(a) * out
        const y = tree.y + at.y * tree.size + (hollowkingHash(i, 734) - 0.35) * 2
        if (y < 7.5 || woodlandSightClearance(views, x, z) < 2.5 || Math.hypot(x, z) < 9) continue
        leaves.push({ x, z, y, turn: a, size: 0.45 + hollowkingHash(i, 735) * 0.85, variant: 0 })
      }
    })
    const shuffled = leaves.map((s, i) => [hollowkingHash(i, 736), s] as const).sort((a, b) => a[0] - b[0]).map(e => e[1])
    this.instances(spray, leaf, shuffled, { tilt: 0.9, tint: i => { const k = 0.3 + hollowkingHash(i, 737) * 0.7; return [0.1 * k, 0.2 * k, 0.17 * k] } })
  }

  private blades(build: (tri: (a: number[], b: number[], c: number[], tone: number[]) => void) => void) {
    const T = this.library.THREE
    const position: number[] = [], color: number[] = [], uv: number[] = []
    build((a, b, c, tone) => { position.push(...a, ...b, ...c); uv.push(0, 0, 1, 0, 0.5, 1); color.push(...tone, ...tone, ...tone) })
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geometry.computeVertexNormals()
    return geometry
  }

  /** True where no camera sits on top of the spot. */
  private clearOfLens(x: number, z: number, by = 4) {
    return this.layout.views.every(view => Math.hypot(x - view[0], z - view[2]) > by)
  }

  private buildUndergrowth() {
    const T = this.library.THREE, { ground, clear, views } = this.layout
    // Arching fronds with real leaflets, dark green bruising to plum.
    const fern = this.blades(tri => {
      for (let f = 0; f < 7; f++) {
        const a = f / 7 * Math.PI * 2 + hollowkingHash(f, 741), length = 0.85 + hollowkingHash(f, 742) * 0.5
        const out = [Math.sin(a), Math.cos(a)], side = [out[1]!, -out[0]!]
        const at = (t: number) => [out[0]! * t * length, Math.sin(t * 2.4) * 0.6 * length, out[1]! * t * length]
        for (let k = 1; k < 9; k++) {
          const t = k / 10, p = at(t), n = at(t + 0.1), w = 0.19 * (1 - t) + 0.035
          for (const s of [-1, 1]) tri(p, [p[0]! + side[0]! * s * w + out[0]! * 0.07, p[1]! - w * 0.25, p[2]! + side[1]! * s * w + out[1]! * 0.07], n, [0.09 + t * 0.14, 0.2 - t * 0.06, 0.13 + t * 0.02])
        }
      }
    })
    const tuft = this.blades(tri => {
      for (let b = 0; b < 11; b++) {
        const a = hollowkingHash(b, 751) * Math.PI * 2, r = hollowkingHash(b, 752) * 0.17, h = 0.2 + hollowkingHash(b, 753) * 0.36, lean = 0.08 + hollowkingHash(b, 754) * 0.2
        const x = Math.sin(a) * r, z = Math.cos(a) * r, sx = Math.cos(a) * 0.022, sz = -Math.sin(a) * 0.022
        tri([x - sx, 0, z - sz], [x + sx, 0, z + sz], [x + Math.sin(a) * lean, h, z + Math.cos(a) * lean], [0.12, 0.23, 0.15])
      }
    })
    this.instances(fern, this.growth, scatter(ground, this.density.ferns, 761, 6.5, 32, (x, z, i) => clear(x, z) && this.clearOfLens(x, z) && (hollowkingNoise(x * 0.3 + 4, z * 0.3) > 0.44 || hollowkingHash(i, 762) > 0.82), i => 0.55 + hollowkingHash(i, 763) * 0.95), { tilt: 0.2 })
    this.instances(tuft, this.growth, scatter(ground, this.density.tufts, 771, 3.2, 32, (x, z) => clear(x, z) && hollowkingNoise(x * 0.42 + 5, z * 0.42) > 0.4, i => 0.6 + hollowkingHash(i, 773) * 1.1), { tilt: 0.3 })

    // Hooked brambles coiling out of the floor.
    if (this.density.brambles) {
      const bramble = hollowkingMerge(T, Array.from({ length: 4 }, (_, k) => {
        const a = k * 1.7 + 0.4, r = 0.9 + hollowkingHash(k, 781) * 0.8, h = 0.5 + hollowkingHash(k, 782) * 0.8
        const path = hollowkingCurve(T, [[0, -0.1, 0], [Math.sin(a) * r * 0.35, h, Math.cos(a) * r * 0.35], [Math.sin(a + 0.4) * r * 0.8, h * 0.9, Math.cos(a + 0.4) * r * 0.8], [Math.sin(a + 0.9) * r, h * 0.3, Math.cos(a + 0.9) * r]])
        const parts = [hollowkingTube(T, { path, segments: 22, sides: 6, capEnd: true, radius: t => 0.055 * (1 - t) + 0.008, color: () => [0.5, 0.3, 0.32] })]
        for (let i = 1; i < 8; i++) {
          const t = i / 8.5, from = path(t)
          const thorn = hollowkingSpike(T, 0.17, 0.028, [Math.sin(i * 2.6), 0.7, Math.cos(i * 2.6)], [0, -0.25, 0], [0.5, 0.3, 0.3], [1.1, 0.6, 0.5], i, 5)
          thorn.translate(from.x, from.y, from.z)
          parts.push(thorn)
        }
        return hollowkingMerge(T, parts)
      }))
      this.instances(bramble, this.surfaces.bark, scatter(ground, this.density.brambles, 783, 6.5, 24, (x, z) => clear(x, z) && woodlandSightClearance(views, x, z) > 2.2 && this.clearOfLens(x, z, 5), i => 0.6 + hollowkingHash(i, 784) * 0.8), { shadow: true, fixed: true })
    }

    // Dead leaves on the floor.
    if (this.layout.litter === false) return
    const litter = new T.PlaneGeometry(0.22, 0.12); litter.rotateX(-Math.PI / 2)
    litter.setAttribute('color', new T.Float32BufferAttribute(new Array(litter.getAttribute('position').count * 3).fill(1), 3))
    const dead = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9, metalness: 0 }); this.owned.push(dead)
    this.instances(litter, dead, scatter(ground, 1600, 791, 2.2, 23, (x, z) => clear(x, z), i => 0.6 + hollowkingHash(i, 792) * 1.2), {
      lift: () => 0.035, tilt: 0.45, tint: i => { const k = 0.25 + hollowkingHash(i, 793) * 0.75; return [0.22 * k, 0.09 * k, 0.11 * k] },
    })
  }

  private buildRocks() {
    const T = this.library.THREE, { ground, clear, views } = this.layout
    const rock = hollowkingKnot(T, 0.55, 801, 2, 1, 1.4)
    this.instances(rock, this.surfaces.soil, scatter(ground, 80, 802, 5.2, 27, (x, z) => clear(x, z) && (woodlandSightClearance(views, x, z) > 1.5 || Math.hypot(x, z) < 9) && this.clearOfLens(x, z), i => 0.3 + hollowkingHash(i, 803) ** 2 * 1.6), {
      shadow: true, tilt: 0.6, squash: (_, i) => [1 + hollowkingHash(i, 804) * 0.5, 0.55, 1], lift: s => -0.05 * s.size,
      tint: i => { const k = 0.55 + hollowkingHash(i, 805) * 0.55; return [0.45 * k, 0.72 * k, 0.55 * k] },
    })
  }

  /** Clusters of small glowing fungus: the flower's colour creeping into the floor. */
  private buildCaps() {
    const T = this.library.THREE
    const cluster = hollowkingMerge(T, Array.from({ length: 6 }, (_, i) => {
      const a = i * 2.39996, r = 0.06 + i * 0.05, h = 0.12 + hollowkingHash(i, 811) * 0.2, size = 0.05 + hollowkingHash(i, 812) * 0.055
      const x = Math.sin(a) * r, z = Math.cos(a) * r
      const stalk = new T.CylinderGeometry(size * 0.22, size * 0.32, h, 6); stalk.translate(x, h / 2, z)
      const cap = new T.SphereGeometry(size, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55); cap.scale(1, 0.75, 1); cap.translate(x, h, z)
      for (const [part, tone] of [[stalk, 0.2], [cap, 1]] as const) part.setAttribute('color', new T.Float32BufferAttribute(new Array(part.getAttribute('position').count * 3).fill(tone), 3))
      return hollowkingMerge(T, [stalk, cap])
    }))
    this.instances(cluster, this.glowcap, scatter(this.layout.ground, this.layout.caps, 813, 2.6, 17, (x, z) => this.layout.clear(x, z) && hollowkingNoise(x * 0.5 + 8, z * 0.5 + 2) > 0.45 && this.clearOfLens(x, z, 5), i => 0.7 + hollowkingHash(i, 814) * 1.1), { tilt: 0.2 })
  }

  apply(time: number, wind: number, push: number, glow: number, quality: Cinema2RenderQualityLevel, moss: Three.Color, venom: Three.Color) {
    this.uniforms.uTime.value = time
    this.uniforms.uWind.value = wind
    this.uniforms.uPush.value = push
    // The palette's moss colour tints the living undergrowth.
    this.growth.color.copy(moss).multiplyScalar(7)
    this.glowcap.color.copy(venom).multiplyScalar(0.2)
    this.glowcap.emissive.copy(venom).multiplyScalar(glow)
    if (quality !== this.quality) {
      this.quality = quality
      for (const item of this.scaled) item.mesh.count = item.fixed ? item.count : Math.floor(item.count * (SHARE[quality] ?? 1))
    }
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
    for (const item of this.scaled) item.mesh.dispose()
    this.geometries.forEach(g => g.dispose())
    this.owned.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
