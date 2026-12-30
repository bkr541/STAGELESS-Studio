/**
 * What packs the wood round the tangle: thorn thickets on the floor, a wall of thin dead trunks behind them and briers hanging from the
 * canopy. All of it is instanced from a few shapes, laid out once from fixed seeds, and nearly black so it reads as silhouette.
 */
import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { woodlandSightClearance } from '../blackbloom/BlackbloomForest'
import { hollowkingHash } from '../hollowking/HollowkingDomain'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { BRIARSTORM_VIEW_KEYS, BRIARSTORM_VIEWS, briarstormGroundHeight } from './BriarstormDomain'
import { BriarstormMesher } from './BriarstormMesher'

const SHARE: Readonly<Record<Cinema2RenderQualityLevel, number>> = { low: 0.4, medium: 0.68, high: 1, export: 1 } as Record<Cinema2RenderQualityLevel, number>
export const BRIARSTORM_THICKET_COUNTS = { clumps: 190, carpet: 120, snags: 440, hanging: 96 } as const

interface Spot { x: number; y: number; z: number; turn: number; size: number; tall: number }

export class BriarstormThicket {
  readonly root: Three.Group
  private readonly material: Three.MeshStandardMaterial
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly meshes: { mesh: Three.InstancedMesh; count: number }[] = []
  private quality: Cinema2RenderQualityLevel | null = null

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'briarstorm-thicket'
    parent.add(this.root)
    this.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 })
    const views = BRIARSTORM_VIEW_KEYS.map(key => BRIARSTORM_VIEWS[key].position)
    const offLens = (x: number, z: number, by: number) => views.every(view => Math.hypot(x - view[0], z - view[2]) > by)

    // Thorn thickets crowd the floor right up to the vines; in front of them they stay low enough to see over.
    this.place(3, v => this.clump(v), this.scatter(BRIARSTORM_THICKET_COUNTS.clumps, 901, 4.5, 27,
      (x, z) => !(Math.abs(x) < 5 && z > -2.5 && z < 7.5) && offLens(x, z, 4.5),
      (i, x, z) => {
        const front = z > 5 && Math.abs(x) < 13
        return { size: 0.7 + hollowkingHash(i, 905) * 0.8, tall: front ? 0.45 : 0.8 + hollowkingHash(i, 906) * 0.9 }
      }))
    // A low mat of briers over the clearing itself, under the vines, so no bare floor shows.
    this.place(3, v => this.mat(v), this.scatter(BRIARSTORM_THICKET_COUNTS.carpet, 931, 0, 14,
      (x, z) => Math.abs(x) < 8 && z > -4 && z < 13 && offLens(x, z, 3.5), i => ({ size: 0.8 + hollowkingHash(i, 935) * 0.7, tall: 0.6 + hollowkingHash(i, 936) * 0.5 })))
    // Dead trunks, shoulder to shoulder, so no open ground or sky shows between the great trees.
    this.place(4, v => this.snag(v), this.scatter(BRIARSTORM_THICKET_COUNTS.snags, 911, 9, 46,
      (x, z) => offLens(x, z, 5.5) && woodlandSightClearance(views, x, z) > (z > 0 ? 5 : 1.5) && !(z < 0 && Math.abs(x) < 6 && Math.hypot(x, z) < 12),
      i => ({ size: 0.7 + hollowkingHash(i, 915) * 0.7, tall: 0.8 + hollowkingHash(i, 916) * 0.6 })))
    // Briers trailing down out of the canopy, above the reach of the vines.
    const hung = this.scatter(BRIARSTORM_THICKET_COUNTS.hanging, 921, 3, 24, (x, z) => z < 7 && offLens(x, z, 6), i => ({ size: 0.8 + hollowkingHash(i, 925) * 0.8, tall: 1 }))
    this.place(3, v => this.hanging(v), hung.map((spot, i) => ({ ...spot, y: 10.5 + hollowkingHash(i, 926) * 4.5 + (spot.z > 0 ? 1.5 : 0) })))
  }

  private scatter(count: number, seed: number, inner: number, outer: number, keep: (x: number, z: number) => boolean, shape: (i: number, x: number, z: number) => { size: number; tall: number }): Spot[] {
    const spots: Spot[] = []
    for (let i = 0; spots.length < count && i < count * 9; i++) {
      const a = hollowkingHash(i, seed) * Math.PI * 2, r = Math.sqrt(inner * inner + hollowkingHash(i, seed + 1) * (outer * outer - inner * inner))
      const x = Math.sin(a) * r, z = Math.cos(a) * r
      if (keep(x, z)) spots.push({ x, z, y: briarstormGroundHeight(x, z) - 0.05, turn: hollowkingHash(i, seed + 2) * Math.PI * 2, ...shape(i, x, z) })
    }
    return spots
  }

  private place(variants: number, build: (v: number) => Three.BufferGeometry, spots: readonly Spot[]) {
    const T = this.library.THREE
    const matrix = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), position = new T.Vector3(), scale = new T.Vector3()
    for (let v = 0; v < variants; v++) {
      const geometry = build(v); this.geometries.push(geometry)
      const own = spots.filter((_, i) => i % variants === v)
      const mesh = new T.InstancedMesh(geometry, this.material, own.length)
      own.forEach((s, i) => mesh.setMatrixAt(i, matrix.compose(position.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn), scale.set(s.size, s.size * s.tall, s.size))))
      mesh.frustumCulled = false; mesh.receiveShadow = true
      this.root.add(mesh)
      this.meshes.push({ mesh, count: own.length })
    }
  }

  /** Arching thorned canes from one root. */
  private clump(v: number) {
    const made = new BriarstormMesher(this.library)
    for (let c = 0; c < 7; c++) {
      const seed = v * 31 + c, a = c * 2.4 + v + hollowkingHash(seed, 931), reach = 0.8 + hollowkingHash(seed, 932) * 1.5, height = 0.7 + hollowkingHash(seed, 933) * 1.6
      const at = (k: number, turn: number, y: number) => [Math.sin(a + turn) * reach * k, y, Math.cos(a + turn) * reach * k] as const
      made.cane([[0, -0.1, 0], at(0.25, 0, height * 0.85), at(0.6, 0.5, height), at(0.9, 0.9, height * 0.6), at(1.05, 1.5, height * 0.15)],
        { radius: 0.05 + hollowkingHash(seed, 934) * 0.04, segments: 10, sides: 4, thorns: 8, thorn: 0.2, seed: seed + 940, tone: [0.5, 0.42, 0.55] })
    }
    return made.geometry()
  }

  /** Briers creeping flat over the ground. */
  private mat(v: number) {
    const made = new BriarstormMesher(this.library)
    for (let c = 0; c < 5; c++) {
      const seed = v * 23 + c, a = c * 1.3 + v + hollowkingHash(seed, 941), reach = 1 + hollowkingHash(seed, 942) * 1.2, height = 0.18 + hollowkingHash(seed, 943) * 0.5
      const at = (k: number, turn: number, y: number) => [Math.sin(a + turn) * reach * k, y, Math.cos(a + turn) * reach * k] as const
      made.cane([[0, -0.05, 0], at(0.35, 0.3, height), at(0.7, -0.2, height * 0.4), at(1.1, 0.4, height * 0.8)],
        { radius: 0.045, segments: 8, sides: 3, thorns: 7, thorn: 0.19, seed: seed + 945, tone: [0.55, 0.45, 0.58] })
    }
    return made.geometry()
  }

  /** A thin, crooked dead trunk with a few bare limbs. */
  private snag(v: number) {
    const made = new BriarstormMesher(this.library)
    const height = 11 + hollowkingHash(v, 951) * 7, kink = (hollowkingHash(v, 952) - 0.5) * 2.6, lean = (hollowkingHash(v, 953) - 0.5) * 3.5
    const trunk = [[0, -0.4, 0], [kink * 0.6, height * 0.28, kink * 0.3], [-kink * 0.5, height * 0.55, 0], [lean, height, lean * 0.4]] as const
    const curve = made.curve(trunk)
    made.cane(trunk, { radius: 0.16 + hollowkingHash(v, 954) * 0.1, segments: 8, sides: 5, thorns: 0, thorn: 0, seed: v, tone: [0.42, 0.4, 0.5] })
    for (let b = 0; b < 5; b++) {
      const from = curve.getPoint(0.22 + b * 0.15), a = b * 2.5 + v, reach = 1.2 + hollowkingHash(b, 955 + v) * 2.6
      made.cane([[from.x, from.y, from.z], [from.x + Math.sin(a) * reach * 0.6, from.y + reach * 0.15, from.z + Math.cos(a) * reach * 0.6],
        [from.x + Math.sin(a + 0.5) * reach, from.y + reach * (hollowkingHash(b, 956 + v) - 0.2), from.z + Math.cos(a + 0.5) * reach]],
      { radius: 0.07, segments: 4, sides: 3, thorns: 0, thorn: 0, seed: b, tone: [0.42, 0.4, 0.5] })
    }
    return made.geometry()
  }

  /** Thorned strands hanging from a knot, with one cane strung across them. */
  private hanging(v: number) {
    const made = new BriarstormMesher(this.library)
    for (let c = 0; c < 5; c++) {
      const seed = v * 17 + c, x = (c - 2) * 0.55, drop = 1.8 + hollowkingHash(seed, 961) * 3.4, sway = (hollowkingHash(seed, 962) - 0.5) * 1.4
      made.cane([[x * 0.4, 1.5, 0], [x, 0, sway * 0.3], [x + sway, -drop * 0.55, sway], [x + sway * 0.3, -drop, sway * 0.5]],
        { radius: 0.045, segments: 8, sides: 3, thorns: 6, thorn: 0.19, seed: seed + 970, tone: [0.5, 0.42, 0.55] })
    }
    made.cane([[-2.4, 0.4, 0.2], [-0.8, -0.6, -0.3], [0.9, -0.2, 0.3], [2.5, 0.8, 0]], { radius: 0.09, segments: 10, sides: 4, thorns: 8, thorn: 0.28, seed: v + 981, tone: [0.45, 0.4, 0.52] })
    return made.geometry()
  }

  apply(quality: Cinema2RenderQualityLevel, bark: Three.Color, forest: Three.Color) {
    this.material.color.copy(bark).lerp(forest, 0.4).multiplyScalar(2.4)
    if (quality === this.quality) return
    this.quality = quality
    for (const item of this.meshes) item.mesh.count = Math.floor(item.count * (SHARE[quality] ?? 1))
  }

  triangles() {
    return this.meshes.reduce((sum, { mesh }) => sum + (mesh.geometry.index!.count / 3) * mesh.count, 0)
  }

  dispose() {
    for (const { mesh } of this.meshes) mesh.dispose()
    this.geometries.forEach(g => g.dispose())
    this.material.dispose()
    this.root.removeFromParent()
  }
}
