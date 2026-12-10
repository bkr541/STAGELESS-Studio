import type { Cinema2ThreeLoadedAsset } from '../modules/three/Cinema2ThreeAssetCache'
import { disposeObject } from '../modules/three/Cinema2ThreeAssetCache'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { checkAbort } from '../../../../features/models/geometry/modelQualityBudget'
import type { UserModelBinding } from './Cinema2ModelBinding'
import { Cinema2UserModelResolver, type AuthorizedUserModel } from './Cinema2UserModelResolver'
export interface Cinema2UserModelLease { asset: Cinema2ThreeLoadedAsset; modelName?: string; release(): void }
interface Entry { holders: number; controller: AbortController; promise: Promise<Cinema2ThreeLoadedAsset>; asset: Cinema2ThreeLoadedAsset | null; modelName?: string }
type ModelBinding = Extract<UserModelBinding, { kind: 'user-model' }>
const liveKey = (binding: ModelBinding) => `${binding.modelAssetId}:${binding.version}`
/** Private models have no idle data. Live Use owns an explicit lease and a short-lived session authorization. */
export class Cinema2UserModelCache {
  private readonly entries = new Map<string, Entry>()
  private liveAccount: string | null = null
  private readonly prepared = new Map<string, { entry: Entry; expiresAt: number }>()
  private readonly livePins = new Map<string, { entry: Entry; holders: number }>()
  constructor(readonly resolver = new Cinema2UserModelResolver()) {}
  setLiveAccount(userId: string | null): void { this.liveAccount = userId; this.livePins.clear(); this.invalidateLiveUse() }
  invalidateLiveUse(): void { this.prepared.clear() }
  async retainForLiveUse(library: Cinema2ThreeLibrary, binding: ModelBinding, userId: string, signal: AbortSignal): Promise<Cinema2UserModelLease> {
    const authorized = await this.resolver.authorize(binding, signal); checkAbort(signal)
    if (authorized.userId !== userId || this.liveAccount !== userId) throw new Error('The account changed while preparing the model.')
    const lease = await this.acquireAuthorized(library, binding, authorized, signal)
    if (this.liveAccount !== userId || signal.aborted) { lease.release(); throw new Error('Model preparation cancelled.') }
    const key = liveKey(binding), entry = this.entries.get(`${userId}:${key}`)!
    const pin = this.livePins.get(key) ?? { entry, holders: 0 }
    pin.holders++
    this.livePins.set(key, pin)
    const prepared = { entry, expiresAt: Date.now() + 60_000 }
    this.prepared.set(key, prepared)
    let released = false
    return { asset: lease.asset, release: () => {
      if (released) return
      released = true
      if (--pin.holders === 0 && this.livePins.get(key) === pin) { this.livePins.delete(key); this.prepared.delete(key) }
      lease.release()
    } }
  }
  async refreshLiveUse(binding: ModelBinding, userId: string, signal: AbortSignal): Promise<void> {
    const key = liveKey(binding), pin = this.livePins.get(key)
    if (!pin) return
    const authorized = await this.resolver.authorize(binding, signal); checkAbort(signal)
    if (authorized.userId !== userId || this.liveAccount !== userId) throw new Error('The account changed while checking the model.')
    if (this.livePins.get(key) === pin) this.prepared.set(key, { entry: pin.entry, expiresAt: Date.now() + 60_000 })
  }
  async acquire(library: Cinema2ThreeLibrary, binding: ModelBinding, signal: AbortSignal): Promise<Cinema2UserModelLease> {
    checkAbort(signal)
    const prepared = this.liveAccount && this.prepared.get(liveKey(binding))
    if (prepared && prepared.expiresAt > Date.now()) return this.hold(prepared.entry, signal)
    const authorized = await this.resolver.authorize(binding, signal); checkAbort(signal)
    return this.acquireAuthorized(library, binding, authorized, signal)
  }
  private acquireAuthorized(library: Cinema2ThreeLibrary, binding: ModelBinding, authorized: AuthorizedUserModel, signal: AbortSignal): Promise<Cinema2UserModelLease> {
    const key = `${authorized.userId}:${binding.modelAssetId}:${binding.version}`
    let entry = this.entries.get(key)
    if (!entry) {
      const created: Entry = { holders: 0, controller: new AbortController(), asset: null, modelName: authorized.asset.name, promise: Promise.resolve(null as never) }
      created.promise = this.resolver.load(library, authorized, created.controller.signal).then(asset => {
        created.asset = asset
        if (!created.holders) disposeObject(asset.scene)
        return asset
      }).catch(error => { if (this.entries.get(key) === created) this.entries.delete(key); throw error })
      this.entries.set(key, created); entry = created
    }
    return this.hold(entry, signal)
  }
  private async hold(held: Entry, signal: AbortSignal): Promise<Cinema2UserModelLease> {
    held.holders++
    let released = false
    const release = () => { if (released) return; released = true; held.holders--; if (!held.holders) { held.controller.abort(); for (const [key, entry] of this.entries) if (entry === held) this.entries.delete(key); for (const [key, prepared] of this.prepared) if (prepared.entry === held) this.prepared.delete(key); if (held.asset) disposeObject(held.asset.scene) } }
    try {
      const asset = await new Promise<Cinema2ThreeLoadedAsset>((resolve, reject) => {
        const abort = () => { release(); reject(new DOMException('Model selection cancelled.', 'AbortError')) }
        signal.addEventListener('abort', abort, { once: true })
        held.promise.then(value => { signal.removeEventListener('abort', abort); resolve(value) }, error => { signal.removeEventListener('abort', abort); reject(error) })
        if (signal.aborted) abort()
      })
      checkAbort(signal); return { asset, modelName: held.modelName, release }
    } catch (error) { release(); throw error }
  }
  getSnapshot(): { entryCount: number; heldCount: number } { return { entryCount: this.entries.size, heldCount: [...this.entries.values()].reduce((sum, entry) => sum + entry.holders, 0) } }
}
export const cinema2UserModelCache = new Cinema2UserModelCache()
