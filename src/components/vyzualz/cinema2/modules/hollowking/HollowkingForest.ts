import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { HOLLOWKING_VIEW_KEYS, HOLLOWKING_VIEWS, hollowkingClamp, hollowkingEase, hollowkingGroundHeight, hollowkingHash, hollowkingNoise } from './HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingLeafTexture, hollowkingMerge, hollowkingTriangles, hollowkingTube,
} from './HollowkingGeometry'

const SHARE: Readonly<Record<Cinema2RenderQualityLevel, number>> = { low: 0.42, medium: 0.7, high: 1, export: 1 } as Record<Cinema2RenderQualityLevel, number>

/** How far a spot on the floor is from the nearest camera's line to the creature. */
export function hollowkingSightClearance(x: number, z: number) {
  let nearest = Infinity
  for (const key of HOLLOWKING_VIEW_KEYS) {
    const [cx, , cz] = HOLLOWKING_VIEWS[key].position
    // A little past the lens, so nothing stands just behind it either.
    const ex = cx * 1.15, ez = cz * 1.15, length = ex * ex + ez * ez
    const t = hollowkingClamp((x * ex + z * ez) / length)
    nearest = Math.min(nearest, Math.hypot(x - ex * t, z - ez * t))
  }
  return nearest
}

interface Spot { x: number; z: number; y: number; turn: number; size: number; variant: number }

function scatter(count: number, seed: number, inner: number, outer: number, keep: (x: number, z: number, i: number) => boolean, size: (i: number) => number, variants = 1): Spot[] {
  const spots: Spot[] = []
  for (let i = 0; spots.length < count && i < count * 6; i++) {
    const a = hollowkingHash(i, seed) * Math.PI * 2, r = Math.sqrt(inner * inner + hollowkingHash(i, seed + 1) * (outer * outer - inner * inner))
    const x = Math.sin(a) * r, z = Math.cos(a) * r
    if (!keep(x, z, i)) continue
    spots.push({ x, z, y: hollowkingGroundHeight(x, z), turn: hollowkingHash(i, seed + 2) * Math.PI * 2, size: size(i), variant: Math.floor(hollowkingHash(i, seed + 3) * variants) })
  }
  return spots
}

export interface HollowkingForestMaterials {
  readonly bark: Three.MeshStandardMaterial
  readonly soil: Three.MeshStandardMaterial
}

/** The open woodland round the clearing. Laid out once from fixed seeds; only wind and impacts move it. */
export class HollowkingForest {
  readonly root: Three.Group
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly owned: (Three.Material | Three.Texture)[] = []
  private readonly scaled: { mesh: Three.InstancedMesh; count: number; fixed: boolean }[] = []
  private readonly uniforms: { uTime: { value: number }; uWind: { value: number }; uImpact: { value: Three.Vector4[] } }
  private readonly foliage: Three.MeshStandardMaterial[] = []
  readonly treeSpots: Spot[] = []
  private quality: Cinema2RenderQualityLevel | null = null

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: HollowkingForestMaterials) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'hollowking-forest'
    parent.add(this.root)
    this.uniforms = { uTime: { value: 0 }, uWind: { value: 0.4 }, uImpact: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] } }
    this.buildGround()
    this.buildTrees()
    this.buildUndergrowth()
    this.buildRocks()
  }

  /** A material that sways with the wind and flinches away from an impact. */
  private alive(options: Three.MeshStandardMaterialParameters, sway: number, flinch: number) {
    const material = new this.library.THREE.MeshStandardMaterial(options)
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = 'uniform float uTime; uniform float uWind; uniform vec4 uImpact[3];\n' + shader.vertexShader.replace('#include <project_vertex>', `
        vec4 world = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          world = instanceMatrix * world;
        #endif
        float bend = clamp(position.y * ${sway.toFixed(3)}, 0.0, 1.5);
        world.x += sin(uTime*1.3 + world.x*0.41 + world.z*0.29) * uWind * bend * 0.16;
        world.z += cos(uTime*1.07 + world.x*0.23 - world.z*0.37) * uWind * bend * 0.11;
        for (int i = 0; i < 3; i++) {
          vec2 away = world.xz - uImpact[i].xy;
          float d = length(away), age = uImpact[i].z;
          float ring = exp(-pow(d - age*11.0, 2.0)*0.45) * uImpact[i].w * exp(-age*2.2);
          world.xz += away / max(d, 0.5) * ring * bend * ${flinch.toFixed(3)};
          world.y -= ring * bend * ${(flinch * 0.5).toFixed(3)};
        }
        vec4 mvPosition = modelViewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;`)
    }
    material.customProgramCacheKey = () => `hollowking-alive-${sway}-${flinch}`
    this.owned.push(material); this.foliage.push(material)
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
      euler.set((hollowkingHash(i, 201) - 0.5) * tilt, s.turn, (hollowkingHash(i, 202) - 0.5) * tilt)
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
    const geometry = new T.PlaneGeometry(130, 130, 200, 200)
    geometry.rotateX(-Math.PI / 2)
    const position = geometry.getAttribute('position') as Three.BufferAttribute, uv = geometry.getAttribute('uv') as Three.BufferAttribute
    const color: number[] = []
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), r = Math.hypot(x, z)
      position.setY(i, hollowkingGroundHeight(x, z))
      uv.setXY(i, x / 6.5, -z / 6.5)
      const moss = hollowkingEase((hollowkingNoise(x * 0.33 + 2, z * 0.33 + 8) - 0.45) * 3.5)
      // Bare churned earth where the roots go in.
      const earth = hollowkingEase((5.5 - r) / 3.5)
      const shade = (0.75 + hollowkingNoise(x * 0.9, z * 0.9) * 0.5) * (1 - 0.35 * hollowkingEase((r - 14) / 20))
      color.push(shade * (1.05 - 0.4 * moss + 0.25 * earth), shade * (0.92 + 0.2 * moss - 0.12 * earth), shade * (0.78 - 0.3 * moss - 0.18 * earth))
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geometry.computeVertexNormals()
    this.geometries.push(geometry)
    const ground = new T.Mesh(geometry, this.surfaces.soil)
    ground.receiveShadow = true
    this.root.add(ground)
  }

  private buildTrees() {
    const T = this.library.THREE
    const variants = Array.from({ length: 5 }, (_, v) => {
      const height = 15 + hollowkingHash(v, 211) * 7, radius = 0.34 + hollowkingHash(v, 212) * 0.22
      const lean = (hollowkingHash(v, 213) - 0.5) * 2.2, kink = (hollowkingHash(v, 214) - 0.5) * 1.3
      const path = hollowkingCurve(T, [[0, -0.4, 0], [kink * 0.3, height * 0.25, kink * 0.2], [-kink * 0.5, height * 0.55, 0], [lean, height, lean * 0.3]])
      const trunk = (p: (t: number) => Three.Vector3, from: number, to: number, segments: number, sides: number, seed: number, flare: number) => {
        const r = (t: number) => from + (to - from) * t
        return hollowkingTube(T, {
          path: p, segments, sides, tile: 1.8, capEnd: true,
          radius: (t, a) => r(t) * (1 + flare * Math.max(0, 1 - t * 14) * (1 + Math.pow(Math.abs(Math.cos(a * 2.5 + v)), 3))) * (1 + 0.28 * hollowkingBarkRelief(a, t * 9, r(t), seed)),
          color: (t, a, point) => hollowkingBarkColor(hollowkingBarkRelief(a, t * 9, r(t), seed), point, 0.7, seed),
        })
      }
      const parts = [trunk(path, radius, radius * 0.4, 30, 12, v, 0.9)]
      for (let b = 0; b < 6; b++) {
        const t = 0.3 + b * 0.11, from = path(t), a = b * 2.4 + v, reach = 2 + hollowkingHash(b, 215 + v) * 3.2
        const branch = hollowkingCurve(T, [[from.x, from.y, from.z], [from.x + Math.sin(a) * reach * 0.5, from.y + reach * 0.2, from.z + Math.cos(a) * reach * 0.5], [from.x + Math.sin(a) * reach, from.y + reach * 0.7, from.z + Math.cos(a) * reach]])
        parts.push(trunk(branch, radius * (1 - t) * 0.65, 0.02, 9, 6, b + v, 0))
      }
      return { geometry: hollowkingMerge(T, parts), path, height }
    })

    // An open wood: trunks are kept off every camera's line and thin out toward the creature.
    // Behind the creature the wood stands well back, so the crown is cut out against the misted sky.
    const spots = scatter(105, 221, 12, 54, (x, z) => hollowkingSightClearance(x, z) > (z > 0 ? 7.5 : 5) && !(z < 0 && Math.abs(x) < 8 - z * 0.12 && Math.hypot(x, z) < 34), i => 0.7 + hollowkingHash(i, 225) * 0.75, variants.length)
    // Two dark sentries frame the establishing shot.
    spots.push({ x: -13.2, z: 4.5, y: hollowkingGroundHeight(-13.2, 4.5), turn: 1.2, size: 1.15, variant: 1 }, { x: 13.6, z: 3.2, y: hollowkingGroundHeight(13.6, 3.2), turn: 4.1, size: 1.2, variant: 3 })
    this.treeSpots.push(...spots)
    variants.forEach((variant, v) => {
      const own = spots.filter(s => s.variant === v)
      this.instances(variant.geometry, this.surfaces.bark, own, { fixed: true, shadow: true })
    })

    // Leaves: crossed sprays at the crowns, along branches and drooping from above.
    const texture = hollowkingLeafTexture(T); this.owned.push(texture)
    const material = this.alive({ map: texture, color: 0xffffff, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.82, metalness: 0 }, 0.35, 0.3)
    const spray = (() => {
      const parts = [0, 1, 2].map(i => {
        const plane = new T.PlaneGeometry(1, 1)
        plane.rotateX(-0.7 + i * 0.5); plane.rotateY(i * 2.1)
        plane.translate(0, i * 0.08, 0)
        return plane
      })
      return hollowkingMerge(T, parts)
    })()
    const leaves: Spot[] = []
    spots.forEach((tree, n) => {
      const variant = variants[tree.variant]!
      for (let k = 0; k < 26; k++) {
        const i = n * 26 + k, t = 0.48 + hollowkingHash(i, 231) * 0.52, at = variant.path(t)
        const a = hollowkingHash(i, 232) * Math.PI * 2, out = hollowkingHash(i, 233) * 3.4
        const c = Math.cos(tree.turn), s = Math.sin(tree.turn)
        const x = tree.x + (at.x * c + at.z * s) * tree.size + Math.sin(a) * out, z = tree.z + (-at.x * s + at.z * c) * tree.size + Math.cos(a) * out
        if (hollowkingSightClearance(x, z) < 2.6 || Math.hypot(x, z) < 8) continue
        leaves.push({ x, z, y: tree.y + at.y * tree.size + (hollowkingHash(i, 234) - 0.4) * 2.2, turn: a, size: 0.55 + hollowkingHash(i, 235) * 1.15, variant: 0 })
      }
    })
    const shuffled = leaves.map((s, i) => [hollowkingHash(i, 236), s] as const).sort((a, b) => a[0] - b[0]).map(e => e[1])
    this.instances(spray, material, shuffled, { tilt: 0.7, tint: i => { const k = 0.35 + hollowkingHash(i, 237) * 0.65; return [0.2 * k, 0.42 * k, 0.25 * k] } })
  }

  private buildUndergrowth() {
    const T = this.library.THREE
    // A fern: arching fronds with real leaflets.
    const fern = (() => {
      const position: number[] = [], color: number[] = [], uv: number[] = []
      const tri = (a: number[], b: number[], c: number[], tone: number) => {
        position.push(...a, ...b, ...c); uv.push(0, 0, 1, 0, 0.5, 1)
        for (let i = 0; i < 3; i++) color.push(tone * 0.55, tone, tone * 0.5)
      }
      for (let f = 0; f < 7; f++) {
        const a = f / 7 * Math.PI * 2 + hollowkingHash(f, 241), length = 0.8 + hollowkingHash(f, 242) * 0.45
        const out = [Math.sin(a), Math.cos(a)], side = [out[1]!, -out[0]!]
        const at = (t: number) => [out[0]! * t * length, Math.sin(t * 2.4) * 0.55 * length, out[1]! * t * length]
        for (let k = 1; k < 9; k++) {
          const t = k / 10, p = at(t), n = at(t + 0.1), w = 0.2 * (1 - t) + 0.04
          for (const s of [-1, 1]) tri(p, [p[0]! + side[0]! * s * w + out[0]! * 0.07, p[1]! - w * 0.25, p[2]! + side[1]! * s * w + out[1]! * 0.07], n, 0.6 + t * 0.5)
        }
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      geometry.computeVertexNormals()
      return geometry
    })()
    const tuft = (() => {
      const position: number[] = [], color: number[] = [], uv: number[] = []
      for (let b = 0; b < 11; b++) {
        const a = hollowkingHash(b, 251) * Math.PI * 2, r = hollowkingHash(b, 252) * 0.16, h = 0.22 + hollowkingHash(b, 253) * 0.34, lean = 0.08 + hollowkingHash(b, 254) * 0.18
        const x = Math.sin(a) * r, z = Math.cos(a) * r, sx = Math.cos(a) * 0.022, sz = -Math.sin(a) * 0.022
        position.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x + Math.sin(a) * lean, h, z + Math.cos(a) * lean)
        uv.push(0, 0, 1, 0, 0.5, 1)
        color.push(0.25, 0.4, 0.2, 0.25, 0.4, 0.2, 0.75, 1, 0.55)
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      geometry.computeVertexNormals()
      return geometry
    })()
    const green = this.alive({ vertexColors: true, color: 0x4d6c46, side: T.DoubleSide, roughness: 0.8, metalness: 0 }, 1.6, 0.55)
    const clearOfLens = (x: number, z: number) => HOLLOWKING_VIEW_KEYS.every(k => Math.hypot(x - HOLLOWKING_VIEWS[k].position[0], z - HOLLOWKING_VIEWS[k].position[2]) > 4)
    this.instances(fern, green, scatter(520, 261, 6.8, 30, (x, z, i) => clearOfLens(x, z) && (hollowkingNoise(x * 0.3, z * 0.3) > 0.42 || hollowkingHash(i, 262) > 0.8), i => 0.6 + hollowkingHash(i, 263) * 0.9), { tilt: 0.2 })
    this.instances(tuft, green, scatter(3200, 271, 3.4, 30, (x, z) => hollowkingNoise(x * 0.45 + 5, z * 0.45) > 0.4, i => 0.6 + hollowkingHash(i, 273) * 1.1), { tilt: 0.25 })

    // Fallen leaves and twigs on the floor.
    const litter = new T.PlaneGeometry(0.2, 0.11); litter.rotateX(-Math.PI / 2)
    litter.setAttribute('color', new T.Float32BufferAttribute(new Array(litter.getAttribute('position').count * 3).fill(1), 3))
    const dead = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.92, metalness: 0 }); this.owned.push(dead)
    this.instances(litter, dead, scatter(1500, 281, 2.5, 22, () => true, i => 0.6 + hollowkingHash(i, 282) * 1.2), {
      lift: () => 0.035, tilt: 0.45, tint: i => { const k = 0.3 + hollowkingHash(i, 283) * 0.7; return [0.42 * k, 0.26 * k, 0.1 * k] },
    })
  }

  private buildRocks() {
    const T = this.library.THREE
    const rock = hollowkingKnot(T, 0.55, 301, 3, 1, 1.4)
    this.instances(rock, this.surfaces.soil, scatter(70, 302, 5.5, 26, (x, z) => hollowkingSightClearance(x, z) > 1.5 || Math.hypot(x, z) < 9, i => 0.35 + hollowkingHash(i, 303) ** 2 * 1.6), {
      shadow: true, tilt: 0.6, squash: (_, i) => [1 + hollowkingHash(i, 304) * 0.5, 0.55, 1], lift: s => -0.05 * s.size,
      tint: i => { const k = 0.6 + hollowkingHash(i, 305) * 0.5; return [0.55 * k, 0.75 * k, 0.55 * k] },
    })
    // Two fallen trunks at the edge of the clearing.
    for (const [from, to, seed] of [[[-15, 0.45, -3], [-7.5, 0.35, -8.5], 311], [[8.5, 0.4, -7.5], [15.5, 0.5, -1], 312]] as const) {
      const path = hollowkingCurve(T, [[...from], [(from[0] + to[0]) / 2, 0.55, (from[2] + to[2]) / 2 + 0.4], [...to]])
      const relief = (t: number, a: number) => hollowkingBarkRelief(a, t * 6, 0.6, seed)
      const geometry = hollowkingTube(T, { path, segments: 30, sides: 20, front: [0, 1, 0], capEnd: true, radius: (t, a) => (0.62 - t * 0.18) * (1 + 0.3 * relief(t, a)), color: (t, a, p) => hollowkingBarkColor(relief(t, a), p, 1, seed) })
      this.geometries.push(geometry)
      const log = new T.Mesh(geometry, this.surfaces.bark)
      log.castShadow = true; log.receiveShadow = true
      this.root.add(log)
    }
  }

  apply(time: number, wind: number, impacts: readonly { x: number; z: number; age: number; strength: number }[], quality: Cinema2RenderQualityLevel, green: Three.Color) {
    this.uniforms.uTime.value = time
    this.uniforms.uWind.value = wind
    this.uniforms.uImpact.value.forEach((slot, i) => {
      const hit = impacts[i]
      if (hit) slot.set(hit.x, hit.z, hit.age, hit.strength); else slot.set(0, 0, 0, 0)
    })
    // The palette's forest colour tints the living undergrowth.
    this.foliage[1]?.color.copy(green).multiplyScalar(1.05)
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
