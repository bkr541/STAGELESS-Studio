import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { ArcAngelPerformance } from './ArcAngelPerformance'
import { clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import { arcAngelFlight, arcAngelSpin } from './ArcAngelFlight'
import { arcAngelCrystalRim } from './ArcAngelCrystal'
import type { ArcAngelChiOrbs } from './ArcAngelOrbs'

type Shape = 'tetrahedron' | 'diamond' | 'orb'
type Item = { shape: Shape; position: Three.Vector3; size: number; dim: number; blend: number; seed: number; index: number }
type Cage = { frame: Three.InstancedMesh; core: Three.InstancedMesh; bars: Three.Matrix4[]; inlays: Three.Matrix4[] }
const hash = (n: number) => { const x = Math.sin(n * 91.73 + 4.21) * 43758.5453; return x - Math.floor(x) }
/** Field cages are smaller than the seven hero ones, so their bars are heavier to stay visible at a distance. */
const BAR_WIDTH = 1.8
/** Keeps the figure and its wings clear; everything else in the camera's reach is open for the field. */
const crowdsFigure = (x: number, y: number, z: number) => Math.abs(x) < 5.5 && y > -5 && y < 4.5 && z > -9

/** Depth layers of a jittered lattice: a near ring, a middle and a far volume, both flanks, and a loose layer above, below and in the front corners for when the camera swings round. */
function layout(T: Cinema2ThreeLibrary['THREE']): Item[] {
  const layers = [
    { xs: [-8.8, -6, 6, 8.8], ys: [-5, -1.6, 2.2, 5.4], z: -1.4, depth: 1.4, size: [.26, .5] },
    { xs: [-13, -8.5, -4, .5, 5, 9.5, 13.5], ys: [-6.2, -1.6, 3, 7.4], z: -6.5, depth: 1.8, size: [.34, .72] },
    { xs: [-19, -12, -5, 3, 11, 18], ys: [-8.5, -1.5, 5.5, 11.5], z: -13, depth: 2.2, size: [.55, 1.05] },
    { xs: [-15, 15], ys: [-4.5, 1, 6.5], z: -1.5, depth: 2.2, size: [.4, .75] },
    { xs: [-4, 1.5], ys: [.8], z: -11, depth: .8, size: [.45, .8] },
    { xs: [-10, -3.5, 4, 10.5], ys: [-7, 7.8], z: .9, depth: 1.3, size: [.26, .5] },
    { xs: [-9.6, 9.6], ys: [-4.6, .6, 6], z: 3.3, depth: .5, size: [.24, .36] },
    { xs: [-13, -11, 11, 13], ys: [-3.5, 1.5, 6.5], z: 2.6, depth: .8, size: [.3, .55] },
  ] as const
  const items: Item[] = []
  let cell = 0
  for (const layer of layers) for (const column of layer.xs) for (const row of layer.ys) {
    cell++
    const x = column + (hash(cell) - .5) * 1.8, y = row + (hash(cell + 101) - .5) * 1.8, z = layer.z + (hash(cell + 211) - .5) * 2 * layer.depth
    if (crowdsFigure(x, y, z)) continue
    const index = items.length
    items.push({
      shape: (['tetrahedron', 'orb', 'diamond', 'orb', 'diamond', 'orb', 'tetrahedron'] as const)[index % 7]!,
      position: new T.Vector3(x, y, z), size: layer.size[0] + (layer.size[1] - layer.size[0]) * hash(cell + 307),
      dim: 1 - .3 * clamp01((-z - 2) / 13), blend: clamp01(.5 + x / 10), seed: hash(cell + 401) * Math.PI * 2, index,
    })
  }
  return items
}

/** The wider field of floating objects: a handful of instanced draws, however many objects it holds. */
export class ArcAngelCelestialField {
  private readonly items: Item[]
  private readonly cages = new Map<Shape, Cage>()
  private readonly orbs: { mesh: Three.InstancedMesh; material: Three.MeshStandardMaterial; cool: boolean }[] = []
  private readonly frameMaterial: Three.MeshStandardMaterial
  private readonly coreMaterial: Three.MeshBasicMaterial
  private readonly object: Three.Object3D
  private readonly axis: Three.Vector3
  private readonly matrix: Three.Matrix4
  private readonly color: Three.Color

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D, shapes: {
    beam: Three.BufferGeometry; orb: Three.BufferGeometry; edges: Readonly<Record<'tetrahedron' | 'diamond', readonly (readonly [Three.Vector3, Three.Vector3])[]>>
  }, material: <M extends Three.Material>(m: M) => M) {
    const T = lib.THREE
    this.items = layout(T); this.object = new T.Object3D(); this.axis = new T.Vector3(); this.matrix = new T.Matrix4(); this.color = new T.Color()
    const root = new T.Group(); root.name = 'arc-angel-celestial-field'; parent.add(root)
    this.frameMaterial = material(new T.MeshStandardMaterial({ metalness: .45, roughness: .3 }))
    this.coreMaterial = material(new T.MeshBasicMaterial())
    const instanced = (name: string, geometry: Three.BufferGeometry, surface: Three.Material, count: number) => {
      const mesh = new T.InstancedMesh(geometry, surface, count); mesh.name = `arc-angel-field-${name}`
      mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(mesh); return mesh
    }
    const up = new T.Vector3(0, 1, 0), direction = new T.Vector3()
    for (const shape of ['tetrahedron', 'diamond'] as const) {
      const count = this.items.filter(item => item.shape === shape).length * shapes.edges[shape].length
      const local = (width: number, inlay: boolean) => shapes.edges[shape].map(([start, end]) => {
        direction.subVectors(end, start); const length = direction.length()
        this.object.position.addVectors(start, end).multiplyScalar(.5)
        if (inlay) this.object.position.z += .038 * BAR_WIDTH
        this.object.quaternion.setFromUnitVectors(up, direction.normalize()); this.object.scale.set(width, length, width); this.object.updateMatrix()
        return this.object.matrix.clone()
      })
      this.cages.set(shape, { frame: instanced(`${shape}-bars`, shapes.beam, this.frameMaterial, count), core: instanced(`${shape}-light`, shapes.beam, this.coreMaterial, count), bars: local(BAR_WIDTH, false), inlays: local(BAR_WIDTH * .45, true) })
    }
    const orbCount = this.items.filter(item => item.shape === 'orb').length
    for (const cool of [false, true]) {
      // See-through crystal, so the energy inside shows.
      const surface = arcAngelCrystalRim(material(new T.MeshStandardMaterial({ flatShading: true, vertexColors: true, metalness: .25, roughness: .46, transparent: true, opacity: .42, depthWrite: false })))
      this.orbs.push({ mesh: Object.assign(instanced(cool ? 'orbs-cool' : 'orbs-warm', shapes.orb, surface, orbCount), { renderOrder: 3 }), material: surface, cool })
    }
  }

  get count() { return this.items.length }

  apply(p: ArcAngelPerformance, gain: number, quality: string, warm: Three.Color, cool: Three.Color, orbs: ArcAngelChiOrbs | null) {
    const n = (key: string, fallback: number) => p.n(key, fallback), phase = p.phase, time = p.ambient ?? phase
    const response = (key: string) => p.response[key] ?? 0
    const motion = p.safety * n('movement', .95), float = motion * n('platform-movement', .6), spin = motion * n('fixture-movement', .7)
    const formation = n('fragment-formation', .7), light = gain * n('platform-lighting', .8)
    const hit = clamp01(response('kick') * .4 + response('snare') * .28 + response('drop') * .7) * n('flash-accents', .45)
    const bass = clamp01((response('sub') + response('bass')) * .5), high = clamp01((response('high') + response('air')) * .5)
    const used = new Map<Three.InstancedMesh, number>()
    const place = (mesh: Three.InstancedMesh, matrix: Three.Matrix4, color: Three.Color) => {
      const slot = used.get(mesh) ?? 0; mesh.setMatrixAt(slot, matrix); mesh.setColorAt(slot, color); used.set(mesh, slot + 1)
    }
    let glow = 0
    for (const item of this.items) {
      // Low quality keeps every other object, so all depth layers stay populated.
      if (quality === 'low' && item.index % 2) continue
      const { seed, index } = item
      arcAngelFlight(this.object.position, item.position, seed, index, time, float)
      arcAngelSpin(this.object, this.axis, seed, index, time, spin)
      this.object.scale.setScalar(item.size * (.65 + .5 * formation)); this.object.updateMatrix()
      const level = .75 + .6 * blendArcAngelStage(p.weights, phase, index * 2, index % 4).fragment + (index % 2 ? high : bass) + hit
      glow += level
      orbs?.add(this.object.position, this.object.scale.x * (item.shape === 'orb' ? .6 : .46), seed)
      if (item.shape === 'orb') {
        place(this.orbs[item.blend > .5 ? 1 : 0]!.mesh, this.object.matrix, this.color.setScalar(item.dim))
        continue
      }
      const cage = this.cages.get(item.shape)!
      this.color.copy(warm).lerp(cool, item.blend)
      const lit = this.color.clone().multiplyScalar(light * (5 + hit) * level * item.dim)
      for (const bar of cage.bars) place(cage.frame, this.matrix.multiplyMatrices(this.object.matrix, bar), this.color.setScalar(item.dim))
      for (const inlay of cage.inlays) place(cage.core, this.matrix.multiplyMatrices(this.object.matrix, inlay), lit)
    }
    const structural = p.color('structural'), body = p.color('body'), space = this.lib.THREE.SRGBColorSpace
    this.frameMaterial.color.setRGB(structural[0]!, structural[1]!, structural[2]!, space).lerp(this.color.setScalar(.65), .5)
    const mean = glow / Math.max(1, quality === 'low' ? Math.ceil(this.items.length / 2) : this.items.length)
    for (const orb of this.orbs) {
      orb.material.color.setRGB(body[0]!, body[1]!, body[2]!, space)
      orb.material.emissive.copy(orb.cool ? cool : warm).multiplyScalar(light * (.1 + Math.max(0, mean - .6) * .22))
    }
    for (const mesh of [...this.orbs.map(orb => orb.mesh), ...[...this.cages.values()].flatMap(cage => [cage.frame, cage.core])]) {
      mesh.count = used.get(mesh) ?? 0; mesh.visible = formation > 0 && mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    for (const cage of this.cages.values()) cage.core.visible &&= n('platform-lighting', .8) > 0
  }
}
