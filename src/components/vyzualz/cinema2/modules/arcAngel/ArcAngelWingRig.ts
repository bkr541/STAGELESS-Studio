import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

export type ArcAngelWingTargets = readonly { joints: readonly Three.Group[]; side: number }[]
export type ArcAngelArmSegments = readonly { start: Three.Object3D; end: Three.Object3D; radius: number }[]

/** Uniform fit of the supplied pair (about 4 units across) to the scene, about its front-most point between the shoulders. */
const SCALE = 4.32, ANCHOR = [0, 1.15, -.04] as const
/** Where the pair sits on the sternum pivot, and the depth it keeps behind the back. */
const MOUNT_Y = .55, MOUNT_Z = -.55
/** Bone pivots along one wing in source units: shoulder, wrist of the wing, primaries. */
const BONES = [[.1, 1.15], [.7, 1.3], [1.25, 1.5]] as const
/** The choreography joints describe the old three-part wing; the supplied wing takes their movement away from this rest pose. */
const REST_Y = .0936, REST_Z = .0324
/** A small standing lift at the shoulder, so the pair rises out of the back as the reference wings do. */
const REST_LIFT = .18
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** The supplied feathered wings, skinned per side to three bones that follow the existing wing choreography. */
export class ArcAngelWingRig {
  readonly root: Three.Group
  readonly material: Three.MeshStandardMaterial
  private readonly geometry: Three.BufferGeometry[] = []
  private readonly skeletons: Three.Skeleton[] = []
  private readonly bones = new Map<number, Three.Bone[]>()
  private readonly point: Three.Vector3
  private readonly start: Three.Vector3
  private readonly end: Three.Vector3
  private readonly inverse: Three.Matrix4
  private triangles = 0
  private disposed = false

  constructor(library: Cinema2ThreeLibrary, source: Three.Object3D, private readonly parent: Three.Object3D, private readonly restAngles: readonly number[]) {
    const T = library.THREE
    this.point = new T.Vector3(); this.start = new T.Vector3(); this.end = new T.Vector3(); this.inverse = new T.Matrix4()
    const meshes: Three.Mesh[] = []
    source.updateWorldMatrix(true, true); source.traverse(o => { if ((o as Three.Mesh).isMesh) meshes.push(o as Three.Mesh) })
    if (meshes.length !== 1) throw new Error('ARC ANGEL wings require their single source mesh.')
    const sourceMaterial = meshes[0]!.material as Three.MeshStandardMaterial
    // Cut out the painted feather edges rather than blending: overlapping feather cards would otherwise sort wrongly.
    this.material = new T.MeshStandardMaterial({ map: sourceMaterial.map ?? null, emissiveMap: sourceMaterial.map ?? null, emissive: 0xffffff, emissiveIntensity: 0, metalness: .05, roughness: .78, alphaTest: .35, side: T.DoubleSide })
    this.root = new T.Group(); this.root.name = 'arc-angel-supplied-wings'; this.root.position.set(0, MOUNT_Y, MOUNT_Z); parent.add(this.root)
    const full = meshes[0]!.geometry.clone().applyMatrix4(meshes[0]!.matrixWorld)
    const positions = full.getAttribute('position'), index = full.getIndex()!
    for (const side of [-1, 1]) {
      const remap = new Map<number, number>(), used: number[] = [], faces: number[] = []
      for (let i = 0; i < index.count; i += 3) {
        const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
        if (ids.reduce((sum, id) => sum + positions.getX(id), 0) * side <= 0) continue
        for (const id of ids) { if (!remap.has(id)) { remap.set(id, used.length); used.push(id) } faces.push(remap.get(id)!) }
      }
      const geometry = new T.BufferGeometry(), count = used.length
      const fitted = new Float32Array(count * 3), skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4)
      used.forEach((id, i) => {
        fitted.set([(positions.getX(id) - ANCHOR[0]) * SCALE, (positions.getY(id) - ANCHOR[1]) * SCALE, (positions.getZ(id) - ANCHOR[2]) * SCALE], i * 3)
        const x = Math.abs(positions.getX(id)), tip = smooth(.95, 1.55, x), middle = Math.max(0, smooth(.35, 1, x) - tip)
        skinIndex.set([0, 1, 2, 0], i * 4); skinWeight.set([1 - middle - tip, middle, tip, 0], i * 4)
      })
      geometry.setAttribute('position', new T.BufferAttribute(fitted, 3))
      for (const name of ['normal', 'uv'] as const) {
        const attribute = full.getAttribute(name), values = new Float32Array(count * attribute.itemSize)
        used.forEach((id, i) => { for (let c = 0; c < attribute.itemSize; c++) values[i * attribute.itemSize + c] = attribute.getComponent(id, c) })
        geometry.setAttribute(name, new T.BufferAttribute(values, attribute.itemSize))
      }
      geometry.setAttribute('skinIndex', new T.BufferAttribute(skinIndex, 4)); geometry.setAttribute('skinWeight', new T.BufferAttribute(skinWeight, 4))
      geometry.setIndex(faces); this.geometry.push(geometry); this.triangles += faces.length / 3
      const pivots = BONES.map(([x, y]) => new T.Vector3((side * x - ANCHOR[0]) * SCALE, (y - ANCHOR[1]) * SCALE, 0))
      const bones = pivots.map((pivot, i) => {
        const bone = new T.Bone(); bone.name = `arc-angel-wing-bone-${side}-${i}`
        bone.position.copy(pivot); if (i) bone.position.sub(pivots[i - 1]!)
        return bone
      })
      this.root.add(bones[0]!); bones[0]!.add(bones[1]!); bones[1]!.add(bones[2]!); this.bones.set(side, bones)
      const mesh = new T.SkinnedMesh(geometry, this.material); mesh.name = `arc-angel-feathered-wing-${side}`
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh)
      this.root.updateWorldMatrix(true, true)
      const skeleton = new T.Skeleton(bones); skeleton.calculateInverses(); this.skeletons.push(skeleton)
      mesh.bind(skeleton, mesh.matrixWorld)
    }
    full.dispose()
  }

  /** `ripple` adds the secondary feather movement, growing toward the tips; `arms` are the live arm volumes the wings stay behind. */
  update(wings: ArcAngelWingTargets, ripple: (side: number, section: number) => number, arms: ArcAngelArmSegments) {
    for (const wing of wings) this.bones.get(wing.side)!.forEach((bone, section) => {
      const rotation = wing.joints[section]!.rotation
      bone.rotation.set(rotation.x * .8, (rotation.y - REST_Y) * wing.side * .8, ((rotation.z - this.restAngles[section]! - REST_Z) * .8 + (section ? 0 : REST_LIFT) + ripple(wing.side, section)) * wing.side)
    })
    this.parent.updateWorldMatrix(true, true); this.inverse.copy(this.parent.matrixWorld).invert()
    // The whole pair retreats only as far as the arm reaching furthest back needs; the minimum of moving joints is continuous.
    let front = MOUNT_Z
    for (const { start, end, radius } of arms) {
      this.start.setFromMatrixPosition(start.matrixWorld).applyMatrix4(this.inverse); this.end.setFromMatrixPosition(end.matrixWorld).applyMatrix4(this.inverse)
      // Carry the segment on past its end so the hand beyond the wrist is covered too.
      this.point.copy(this.end).sub(this.start).multiplyScalar(.5).add(this.end)
      front = Math.min(front, this.start.z - radius - .08, this.end.z - radius - .08, this.point.z - radius - .08)
    }
    this.root.position.z = front
    this.root.updateWorldMatrix(true, true)
  }

  inspect() { return { wingTopology: 'supplied-feather-skinned', wingTriangles: this.triangles } }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.root.removeFromParent()
    for (const geometry of this.geometry) geometry.dispose()
    for (const skeleton of this.skeletons) skeleton.dispose()
    // The painted texture belongs to the asset cache.
    this.material.dispose()
  }
}
