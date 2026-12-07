import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { prepareCinema2UserModel } from '../../model/Cinema2UserModelPreparation'

export const CRYSTAL_DUST_SHEDDING_LIMITS = { low: 384, medium: 1024, high: 2048 } as const
export const CRYSTAL_DUST_WAVE_LIMIT = 4
const random = (i: number) => { let n = Math.imul(i + 1789, 374761393); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }

/** Four traveling particle displacement fronts, triggered only by canonical musical event identities. */
export class CrystalDustShockwaves {
  readonly fronts: T.Vector4[]
  private cursor = 0
  private lastKick: string | null = null
  private lastDrop: string | null = null
  constructor(lib: Cinema2ThreeLibrary) { this.fronts = Array.from({ length: CRYSTAL_DUST_WAVE_LIMIT }, () => new lib.THREE.Vector4()) }
  reset() { for (const wave of this.fronts) wave.set(0, 0, .6, 0); this.cursor = 0; this.lastKick = this.lastDrop = null }
  advance(delta: number, speed: number, kick: string | null, drop: string | null, radius: number, enabled: boolean, safety: number) {
    const freshKick = kick !== null && kick !== this.lastKick, freshDrop = drop !== null && drop !== this.lastDrop
    if (kick !== null) this.lastKick = kick
    if (drop !== null) this.lastDrop = drop
    const dt = delta * speed
    for (const wave of this.fronts) {
      wave.x += dt * 3.2; wave.w += dt; wave.y *= Math.exp(-dt * .62)
      if (wave.w > 5 || wave.y < .005) wave.y = 0
    }
    if (!enabled || safety === 0) return
    if (freshDrop || freshKick) {
      this.fronts[this.cursor].set(radius, (freshDrop ? 1.5 : .4) * safety, freshDrop ? .8 : .4, 0)
      this.cursor = (this.cursor + 1) % this.fronts.length
    }
  }
  get active() { return this.fronts.filter(wave => wave.y > .005).length }
}

/** Surface samples are prepared once per model. Only newly born particles upload; detached grains keep their birth transform. */
export class CrystalDustShedding {
  readonly geometry: T.BufferGeometry
  private readonly positions: T.BufferAttribute
  private readonly velocities: T.BufferAttribute
  private readonly births: T.BufferAttribute
  private samples = new Float32Array(0)
  private normals = new Float32Array(0)
  private model: T.Object3D | null = null
  private readonly relative: T.Matrix4
  private readonly normalMatrix: T.Matrix3
  private readonly position: T.Vector3
  private readonly normal: T.Vector3
  private credit = 0
  private emitted = 0
  private budget = CRYSTAL_DUST_SHEDDING_LIMITS.high as number
  problem: string | null = null
  constructor(private readonly lib: Cinema2ThreeLibrary, private readonly parent: T.Object3D) {
    const THREE = lib.THREE, count = CRYSTAL_DUST_SHEDDING_LIMITS.high
    this.geometry = new THREE.BufferGeometry()
    this.positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.velocities = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.births = new THREE.BufferAttribute(new Float32Array(count).fill(-1000), 1).setUsage(THREE.DynamicDrawUsage)
    const seeds = new Float32Array(count * 4)
    for (let i = 0; i < seeds.length; i++) seeds[i] = random(i)
    this.geometry.setAttribute('position', this.positions); this.geometry.setAttribute('aVelocity', this.velocities)
    this.geometry.setAttribute('aBorn', this.births); this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4))
    this.geometry.setDrawRange(0, count)
    this.relative = new THREE.Matrix4(); this.normalMatrix = new THREE.Matrix3(); this.position = new THREE.Vector3(); this.normal = new THREE.Vector3()
  }
  attach(model: T.Object3D) {
    this.detach(); this.problem = null
    try {
      let deforming = false
      model.traverse(object => { const mesh = object as T.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean }; if (mesh.isSkinnedMesh || mesh.isInstancedMesh) deforming = true })
      if (deforming) throw new Error('Surface shedding supports static meshes; the model, dust currents and shockwaves remain available.')
      const prepared = prepareCinema2UserModel(this.lib, model, CRYSTAL_DUST_SHEDDING_LIMITS.high)
      try {
        this.samples = prepared.samplePositions.slice(); this.normals = prepared.sampleNormals.slice()
        for (let i = 0; i < this.samples.length; i += 3) { this.samples[i] += prepared.center.x; this.samples[i + 1] += prepared.center.y; this.samples[i + 2] += prepared.center.z }
        this.model = model
      } finally { prepared.dispose() }
    } catch (error) { this.problem = error instanceof Error ? error.message : 'Model surface sampling is unavailable.' }
  }
  reset() { this.credit = this.emitted = 0; (this.births.array as Float32Array).fill(-1000); this.births.needsUpdate = true }
  detach() { this.reset(); this.model = null; this.samples = this.normals = new Float32Array(0) }
  advance(delta: number, phase: number, rate: number, quality: 'low' | 'medium' | 'high') {
    const budget = CRYSTAL_DUST_SHEDDING_LIMITS[quality]
    if (budget !== this.budget) { this.reset(); this.budget = budget }
    this.geometry.setDrawRange(0, budget)
    if (!this.model || !this.samples.length || rate <= 0) { this.credit = 0; return }
    this.credit = Math.min(budget, this.credit + delta * rate)
    const count = Math.floor(this.credit); this.credit -= count
    if (!count) return
    this.parent.updateWorldMatrix(true, false); this.model.updateWorldMatrix(true, false)
    this.relative.copy(this.parent.matrixWorld).invert().multiply(this.model.matrixWorld); this.normalMatrix.getNormalMatrix(this.relative)
    for (let i = 0; i < count; i++) {
      const serial = this.emitted++, slot = serial % budget, sample = Math.floor(random(serial * 7) * this.samples.length / 3) * 3
      this.position.fromArray(this.samples, sample).applyMatrix4(this.relative)
      this.normal.fromArray(this.normals, sample).applyNormalMatrix(this.normalMatrix)
      this.position.addScaledVector(this.normal, .012)
      this.positions.setXYZ(slot, this.position.x, this.position.y, this.position.z)
      this.normal.multiplyScalar(.2 + .35 * random(serial * 7 + 1))
      this.velocities.setXYZ(slot, this.normal.x, this.normal.y + .055, this.normal.z)
      // Spread births across the frame rather than emitting a visible row at one timestamp.
      this.births.setX(slot, phase - delta * (1 - (i + .5) / count))
    }
    this.positions.needsUpdate = this.velocities.needsUpdate = this.births.needsUpdate = true
  }
  inspect(phase: number) {
    let live = 0
    for (let i = 0; i < this.budget; i++) { const age = phase - this.births.getX(i); if (age >= 0 && age < 4 + 4 * this.geometry.getAttribute('aSeed').getZ(i)) live++ }
    return { samples: this.samples.length / 3, live, capacity: this.budget, emitted: this.emitted, problem: this.problem }
  }
  dispose() { this.detach(); this.geometry.dispose() }
}
