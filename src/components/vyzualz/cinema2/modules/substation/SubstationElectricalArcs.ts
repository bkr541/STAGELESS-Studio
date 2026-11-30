import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { SubstationLook } from './SubstationPerformance'
import type { substationTerminals } from './SubstationNetwork'

const STEPS = 16
const BRANCH_STEPS = 4
const PER_LINK = STEPS + BRANCH_STEPS
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Bounded, depth-tested 3D discharges. All endpoints are fixed to the metal terminal caps.
 * Geometry is reused; the clock is the preset's existing beat clock, never wall time. */
export class SubstationElectricalArcs {
  private readonly geometry: Three.CylinderGeometry
  private readonly coreMaterial: Three.MeshBasicMaterial
  private readonly haloMaterial: Three.MeshBasicMaterial
  private readonly core: Three.InstancedMesh
  private readonly halo: Three.InstancedMesh
  private readonly a: Three.Vector3
  private readonly b: Three.Vector3
  private readonly delta: Three.Vector3
  private readonly midpoint: Three.Vector3
  private readonly scale: Three.Vector3
  private readonly rotation: Three.Quaternion
  private readonly matrix: Three.Matrix4
  private readonly up: Three.Vector3
  private readonly color: Three.Color
  private readonly haloColor: Three.Color
  private readonly points: Three.Vector3[]
  private readonly tip: Three.Vector3
  private readonly previous: Three.Vector3
  private readonly next: Three.Vector3

  constructor(library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly terminals: ReturnType<typeof substationTerminals>) {
    const T = library.THREE, count = (terminals.length - 1) * PER_LINK
    this.geometry = new T.CylinderGeometry(1, 1, 1, 6, 1, true)
    this.coreMaterial = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
    this.haloMaterial = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })
    this.core = new T.InstancedMesh(this.geometry, this.coreMaterial, count)
    this.halo = new T.InstancedMesh(this.geometry, this.haloMaterial, count)
    this.core.name = 'substation-arc-core'; this.halo.name = 'substation-arc-halo'
    for (const mesh of [this.core, this.halo]) { mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false; parent.add(mesh) }
    this.a = new T.Vector3(); this.b = new T.Vector3(); this.delta = new T.Vector3(); this.midpoint = new T.Vector3(); this.scale = new T.Vector3()
    this.rotation = new T.Quaternion(); this.matrix = new T.Matrix4(); this.up = new T.Vector3(0, 1, 0)
    this.color = new T.Color(); this.haloColor = new T.Color(); this.tip = new T.Vector3(); this.previous = new T.Vector3(); this.next = new T.Vector3()
    this.points = Array.from({ length: STEPS + 1 }, () => new T.Vector3())
  }

  private segment(index: number, a: Three.Vector3, b: Three.Vector3, power: number, branch: boolean, quality: string) {
    const length = this.delta.subVectors(b, a).length()
    this.midpoint.addVectors(a, b).multiplyScalar(0.5)
    if (length > 1e-6) this.rotation.setFromUnitVectors(this.up, this.delta.multiplyScalar(1 / length)); else this.rotation.identity()
    const radius = power > 0.015 ? (branch ? 0.012 : 0.022) * (0.65 + power * 0.5) : 0
    this.matrix.compose(this.midpoint, this.rotation, this.scale.set(radius, radius > 0 ? length + radius * 1.5 : 0, radius))
    this.core.setMatrixAt(index, this.matrix); this.core.setColorAt(index, this.color)
    const haloRadius = quality === 'low' ? 0 : radius * 3.4
    this.matrix.compose(this.midpoint, this.rotation, this.scale.set(haloRadius, haloRadius > 0 ? length : 0, haloRadius))
    this.halo.setMatrixAt(index, this.matrix); this.halo.setColorAt(index, this.haloColor)
  }

  apply(look: Readonly<SubstationLook>, energy: Three.Color, quality: string): void {
    const active = look.active === true && look.master > 0
    this.core.visible = active; this.halo.visible = active && quality !== 'low'
    if (!active) return
    const tick = Math.floor((look.beat ?? 0) * 12)
    const noise = (link: number, k: number, axis: number) => { const v = Math.sin((tick * 17.13 + link * 37.91 + k * 11.7 + axis * 73.3)) * 43758.5453; return (v - Math.floor(v)) * 2 - 1 }
    for (let link = 0; link < this.terminals.length - 1; link++) {
      const left = this.terminals[link]!, right = this.terminals[link + 1]!
      const charge = Math.max(look.sectorLight[left.sector] ?? 0, look.sectorLight[right.sector] ?? 0)
      // The existing routed light levels carry pattern authority; high/transient provide short discharge accents.
      const drive = clamp((charge - 0.24) * 1.6 + (look.high ?? 0) * 0.22 + (look.transient ?? 0) * 0.36)
      const power = clamp((drive - 0.12 - Math.max(0, noise(link, 0, 3)) * 0.28) * 1.9) * look.master
      this.color.copy(energy).lerp(this.haloColor.setRGB(0.75, 0.90, 1), 0.82).multiplyScalar(power * 5)
      this.haloColor.copy(energy).multiplyScalar(power * 3.5)
      this.a.set(left.x, left.top, left.z); this.b.set(right.x, right.top, right.z)
      for (let k = 0; k <= STEPS; k++) {
        const t = k / STEPS, envelope = Math.sin(t * Math.PI), point = this.points[k]!.lerpVectors(this.a, this.b, t)
        point.y += envelope * (0.18 + noise(link, k, 0) * 0.25); point.z += envelope * noise(link, k, 1) * 0.17
        if (k > 0) this.segment(link * PER_LINK + k - 1, this.points[k - 1]!, point, power, false, quality)
      }
      const start = this.points[6]!
      this.previous.copy(start); this.tip.copy(start).add(this.delta.set(noise(link, 6, 2) * 0.48, 0.48, 0.25))
      for (let k = 1; k <= BRANCH_STEPS; k++) {
        this.next.lerpVectors(start, this.tip, k / BRANCH_STEPS); this.next.x += noise(link, k, 4) * 0.07
        this.segment(link * PER_LINK + STEPS + k - 1, this.previous, this.next, power * 0.45, true, quality); this.previous.copy(this.next)
      }
    }
    for (const mesh of [this.core, this.halo]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  dispose(): void {
    this.core.removeFromParent(); this.halo.removeFromParent(); this.core.dispose(); this.halo.dispose()
    this.geometry.dispose(); this.coreMaterial.dispose(); this.haloMaterial.dispose()
  }
}
