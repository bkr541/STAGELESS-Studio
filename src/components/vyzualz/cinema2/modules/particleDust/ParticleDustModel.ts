import type * as Three from 'three'
import { useModelEditorStore } from '../../../../../features/models/state/modelEditorStore'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { applyCinema2FakeDiamondMaterial } from '../../model/Cinema2FakeDiamondMaterial'
import { Cinema2UserModelSlot, type Cinema2UserModelSlotSnapshot } from '../../model/Cinema2UserModelSlot'
import type { Cinema2UserModelCache } from '../../model/Cinema2UserModelCache'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry, CINEMA2_STAGELESS_LOGO_ASSET_ID } from '../three/Cinema2ThreeAssetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { Cinema2UserModelTextureTier } from '../three/Cinema2UserModelTextureTier'
import { sampleParticleDustSurface } from './ParticleDustDomain'

/** The space the typed wordmark occupies. A model is fitted into it, turning footprint included, so the orbit never crops it. */
export const PARTICLE_DUST_MODEL_SIZE = Object.freeze({ width: 5.4, height: 3.45 })
/** About as many surface grains as the default two-line wordmark. */
const MODEL_GRAINS = 12288

export interface ParticleDustModelDependencies {
  assets: Pick<Cinema2ThreeAssetCache, 'acquire' | 'release'>
  cache?: Cinema2UserModelCache
  subscribeAccount?: (listener: () => void) => () => void
  subscribeLibrary: (listener: () => void) => () => void
}

const defaultDependencies = (): ParticleDustModelDependencies => ({
  assets: logoAssets,
  subscribeLibrary: listener => useModelEditorStore.subscribe((next, previous) => { if (next.libraryRevision !== previous.libraryRevision) listener() }),
})
const logoAssets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })

/**
 * Particle Dust's 3D model source: the shared user-model slot (the shipped STAGELESS logo until a model is pinned) placed where the wordmark sits.
 * Nothing loads until the model source is first selected. Each mesh owns its materials, so the dust dissolve can patch them without touching cached ones.
 */
export class ParticleDustModel {
  readonly root: Three.Group
  meshes: Three.Mesh[] = []
  /** Changes whenever the meshes do, so the grains are sampled again. */
  revision = 0
  failure: string | null = null
  private slot: Cinema2UserModelSlot | null = null
  private logo: Cinema2ThreeLoadedAsset | null = null
  private materials: Three.Material[] = []
  private readonly textures: Cinema2UserModelTextureTier
  private readonly unsubscribeLibrary: () => void
  private binding: unknown
  private quality: Cinema2RenderQualityLevel | null = null
  private loading = false
  private disposed = false

  /** `release` runs before the current meshes and materials are discarded. */
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly release: () => void,
    private readonly dependencies: ParticleDustModelDependencies = defaultDependencies()) {
    this.root = new library.THREE.Group()
    this.root.name = 'ParticleDustModel'
    this.textures = new Cinema2UserModelTextureTier(library.THREE)
    this.unsubscribeLibrary = dependencies.subscribeLibrary(() => this.slot?.revalidate())
  }

  select(binding: unknown, quality: Cinema2RenderQualityLevel): void {
    if (this.disposed) return
    this.binding = binding
    if (this.slot) this.slot.select(binding)
    else if (!this.loading) {
      this.loading = true
      void this.dependencies.assets.acquire(this.library, CINEMA2_STAGELESS_LOGO_ASSET_ID, quality).then(logo => {
        if (this.disposed) { this.dependencies.assets.release(logo); return }
        this.logo = logo
        this.slot = new Cinema2UserModelSlot(this.library, asset => this.attach(asset), this.dependencies.cache, this.dependencies.subscribeAccount, logo)
        this.slot.select(this.binding)
      }).catch(error => { if (!this.disposed) this.failure = error instanceof Error ? error.message : String(error) })
    }
    if (quality !== this.quality && this.materials.length) { this.textures.apply(this.materials, quality); this.quality = quality }
  }

  getSnapshot(): Cinema2UserModelSlotSnapshot | null { return this.slot?.getSnapshot() ?? null }

  /** Rest-pose surface points in scene space. Meshes share the budget by area and are interleaved, so any prefix covers the whole model. */
  sampleSurface(total = MODEL_GRAINS): number[] {
    const T = this.library.THREE
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), triangle = new T.Triangle(a, b, c)
    this.root.updateMatrixWorld(true)
    const areas = this.meshes.map(mesh => {
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index
      let area = 0
      for (let i = 0, count = index?.count ?? position?.count ?? 0; i + 2 < count; i += 3) {
        for (const [offset, vertex] of [a, b, c].entries()) vertex.fromBufferAttribute(position, index ? index.getX(i + offset) : i + offset).applyMatrix4(mesh.matrixWorld)
        area += triangle.getArea()
      }
      return area
    })
    const whole = areas.reduce((sum, area) => sum + area, 0)
    if (!(whole > 0)) return []
    const grains: { order: number; x: number; y: number; z: number }[] = []
    this.meshes.forEach((mesh, meshIndex) => {
      const count = Math.round(total * areas[meshIndex]! / whole)
      if (!count) return
      const samples = sampleParticleDustSurface(mesh.geometry, count)
      for (let i = 0; i < samples.length / 3; i++) {
        a.fromArray(samples, i * 3).applyMatrix4(mesh.matrixWorld)
        grains.push({ order: (i + .5) / count, x: a.x, y: a.y, z: a.z })
      }
    })
    return grains.sort((left, right) => left.order - right.order).flatMap(grain => [grain.x, grain.y, grain.z])
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.unsubscribeLibrary()
    this.slot?.stop()
    this.attach(null) // The meshes leave the scene before their leases are returned.
    this.slot?.dispose(); this.slot = null
    if (this.logo) { this.dependencies.assets.release(this.logo); this.logo = null }
  }

  private attach(asset: Cinema2ThreeLoadedAsset | null): void {
    this.release()
    this.root.clear()
    this.textures.release()
    for (const material of this.materials.splice(0)) material.dispose()
    this.meshes = []
    this.quality = null
    this.revision++
    if (!asset) return
    const T = this.library.THREE, model = asset.scene.clone(true)
    model.traverseVisible(object => {
      const mesh = object as Three.Mesh
      if (!mesh.isMesh) return
      const owned = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map(material => {
        const clone = material.clone()
        applyCinema2FakeDiamondMaterial(T, clone)
        this.materials.push(clone)
        return clone
      })
      mesh.material = Array.isArray(mesh.material) ? owned : owned[0]!
      this.meshes.push(mesh)
    })
    this.root.position.set(0, 0, 0)
    this.root.scale.setScalar(1)
    this.root.add(model)
    this.root.updateMatrixWorld(true)
    const bounds = new T.Box3().setFromObject(this.root)
    if (bounds.isEmpty()) return
    const size = bounds.getSize(new T.Vector3()), footprint = Math.hypot(size.x, size.z)
    const fit = Math.min(footprint > 0 ? PARTICLE_DUST_MODEL_SIZE.width / footprint : Infinity, size.y > 0 ? PARTICLE_DUST_MODEL_SIZE.height / size.y : Infinity)
    if (!Number.isFinite(fit)) return
    this.root.scale.setScalar(fit)
    this.root.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-fit)
    this.root.updateMatrixWorld(true)
  }
}
