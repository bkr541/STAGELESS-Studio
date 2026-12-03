import { createStore } from 'zustand/vanilla'
import { parseUserModelBinding, serializeUserModelBinding, type UserModelBinding } from './Cinema2ModelBinding'
import { cinema2UserModelCache, type Cinema2UserModelCache, type Cinema2UserModelLease } from './Cinema2UserModelCache'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { classifyCinema2UserModelError } from './Cinema2UserModelResolver'

export const LIVE_MODEL_MEMORY_BUDGET = 256 * 1024 * 1024
const MAX_SELECTIONS = 32
const storageKey = (userId: string) => `stageless:live-models:v1:${userId}`
type ModelBinding = Extract<UserModelBinding, { kind: 'user-model' }>
export interface LiveModelPreparation {
  status: 'queued' | 'preparing' | 'ready' | 'error'
  memoryBytes: number
  message: string | null
}
export interface LiveModelPreparationSnapshot {
  userId: string | null
  models: Record<string, LiveModelPreparation>
  preferenceError: string | null
}
interface Options {
  cache?: Pick<Cinema2UserModelCache, 'setLiveAccount' | 'invalidateLiveUse' | 'retainForLiveUse' | 'refreshLiveUse'>
  loadLibrary?: () => Promise<Cinema2ThreeLibrary>
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  memoryBudget?: number
}
const queued = (): LiveModelPreparation => ({ status: 'queued', memoryBytes: 0, message: null })

/** Owns selected model leases independently of presets and the Media Manager. Only pinned references persist. */
export class Cinema2LiveModelPreparation {
  readonly store = createStore<LiveModelPreparationSnapshot>(() => ({ userId: null, models: {}, preferenceError: null }))
  readonly memoryBudget: number
  private readonly cache: NonNullable<Options['cache']>
  private readonly loadLibrary: () => Promise<Cinema2ThreeLibrary>
  private readonly storage: Options['storage']
  private readonly leases = new Map<string, Cinema2UserModelLease>()
  private readonly jobs = new Map<string, AbortController>()
  private generation = 0
  private running = false
  private validation: AbortController | null = null

  constructor(options: Options = {}) {
    this.cache = options.cache ?? cinema2UserModelCache
    this.loadLibrary = options.loadLibrary ?? loadCinema2ThreeLibrary
    this.storage = options.storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
    this.memoryBudget = options.memoryBudget ?? LIVE_MODEL_MEMORY_BUDGET
  }

  setAccount(userId: string | null): void {
    this.generation++
    this.validation?.abort()
    for (const job of this.jobs.values()) job.abort()
    this.jobs.clear()
    this.cache.setLiveAccount(userId)
    for (const lease of this.leases.values()) lease.release()
    this.leases.clear()
    const models: LiveModelPreparationSnapshot['models'] = {}
    let preferenceError: string | null = null
    if (userId) {
      try {
        const raw = this.storage?.getItem(storageKey(userId))
        if (raw) {
          const saved: unknown = JSON.parse(raw)
          if (!saved || typeof saved !== 'object' || !('version' in saved) || saved.version !== 1 || !('bindings' in saved) || !Array.isArray(saved.bindings) || saved.bindings.length > MAX_SELECTIONS) throw new Error('Invalid saved selections.')
          const bindings = saved.bindings.map(value => {
            const binding = parseUserModelBinding(value)
            if (binding.kind !== 'user-model') throw new Error('Invalid saved model.')
            return serializeUserModelBinding(binding)
          })
          for (const key of bindings) models[key] = queued()
        }
      } catch { preferenceError = 'Saved Live Use selections could not be restored.' }
    }
    this.store.setState({ userId, models, preferenceError })
    void this.drain()
  }

  enable(binding: ModelBinding): void {
    const state = this.store.getState(), key = serializeUserModelBinding(binding)
    if (!state.userId || state.models[key]) return
    if (Object.keys(state.models).length >= MAX_SELECTIONS) {
      this.store.setState({ preferenceError: `Live Use supports up to ${MAX_SELECTIONS} saved model versions.` })
      return
    }
    this.store.setState({ models: { ...state.models, [key]: queued() } })
    this.persist()
    void this.drain()
  }

  disable(binding: ModelBinding): void {
    const key = serializeUserModelBinding(binding)
    this.jobs.get(key)?.abort()
    this.leases.get(key)?.release()
    this.leases.delete(key)
    const models = { ...this.store.getState().models }
    delete models[key]
    this.store.setState({ models })
    this.persist()
  }

  retry(binding: ModelBinding): void {
    const key = serializeUserModelBinding(binding)
    if (this.store.getState().models[key]?.status !== 'error') return
    this.update(key, queued())
    void this.drain()
  }

  /** Library mutations invalidate borrowing immediately; background checks renew only still-authorized pinned versions. */
  async refresh(invalidate = false): Promise<void> {
    this.validation?.abort()
    const validation = this.validation = new AbortController(), generation = this.generation
    const userId = this.store.getState().userId
    if (invalidate) {
      this.cache.invalidateLiveUse()
      // A model deleted while its download/decoder was pending must reauthorize
      // before it can become Ready, too.
      for (const [key, job] of this.jobs) {
        job.abort()
        if (this.store.getState().models[key]?.status === 'preparing') this.update(key, queued())
      }
    }
    if (!userId) return
    for (const [key, lease] of this.leases) {
      try {
        await this.cache.refreshLiveUse(parseUserModelBinding(key) as ModelBinding, userId, validation.signal)
      } catch (error) {
        if (validation.signal.aborted || generation !== this.generation) return
        if (this.leases.get(key) !== lease) continue
        const problem = classifyCinema2UserModelError(error)
        if (problem.status === 'missing' || problem.status === 'unauthorized') {
          lease.release()
          this.leases.delete(key)
          this.update(key, { status: 'error', memoryBytes: 0, message: problem.message })
        }
        // A network failure is not evidence of deletion. The authorization expires;
        // a runtime acquire falls back to its usual authorization until a check succeeds.
      }
      if (validation.signal.aborted || generation !== this.generation) return
    }
  }

  private update(key: string, value: LiveModelPreparation): void {
    const { models } = this.store.getState()
    if (models[key]) this.store.setState({ models: { ...models, [key]: value } })
  }

  private persist(): void {
    const { userId, models } = this.store.getState()
    if (!userId) return
    try {
      if (!this.storage) throw new Error('Local storage unavailable.')
      this.storage.setItem(storageKey(userId), JSON.stringify({ version: 1, bindings: Object.keys(models) }))
      this.store.setState({ preferenceError: null })
    } catch { this.store.setState({ preferenceError: 'Live Use selections could not be saved on this device. They apply only to this session.' }) }
  }

  private async drain(): Promise<void> {
    if (this.running) return
    this.running = true
    try {
      for (;;) {
        const state = this.store.getState(), userId = state.userId
        const key = Object.keys(state.models).find(key => state.models[key].status === 'queued')
        if (!userId || !key) break
        const generation = this.generation, controller = new AbortController()
        this.jobs.set(key, controller)
        this.update(key, { status: 'preparing', memoryBytes: 0, message: null })
        let lease: Cinema2UserModelLease | null = null
        try {
          // Yield before preparing each model so a long restore queue does not monopolize the UI.
          await new Promise<void>(resolve => setTimeout(resolve, 0))
          if (controller.signal.aborted) continue
          const library = await this.loadLibrary()
          if (controller.signal.aborted) continue
          lease = await this.cache.retainForLiveUse(library, parseUserModelBinding(key) as ModelBinding, userId, controller.signal)
          if (controller.signal.aborted || generation !== this.generation) continue
          const used = [...this.leases.values()].reduce((sum, held) => sum + held.asset.gpuBytes, 0)
          if (used + lease.asset.gpuBytes > this.memoryBudget) throw new Error('Live Use memory budget reached. Turn off another model, then retry.')
          this.leases.set(key, lease)
          this.update(key, { status: 'ready', memoryBytes: lease.asset.gpuBytes, message: null })
          lease = null
        } catch (error) {
          if (!controller.signal.aborted && generation === this.generation) this.update(key, { status: 'error', memoryBytes: 0, message: classifyCinema2UserModelError(error).message })
        } finally {
          lease?.release()
          if (this.jobs.get(key) === controller) this.jobs.delete(key)
        }
      }
    } finally { this.running = false }
  }
}

export const cinema2LiveModelPreparation = new Cinema2LiveModelPreparation()
