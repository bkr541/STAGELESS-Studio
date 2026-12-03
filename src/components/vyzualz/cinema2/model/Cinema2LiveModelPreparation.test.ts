import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Cinema2LiveModelPreparation } from './Cinema2LiveModelPreparation'
import { Cinema2UserModelError } from './Cinema2UserModelResolver'
import { serializeUserModelBinding } from './Cinema2ModelBinding'
import type { Cinema2UserModelLease } from './Cinema2UserModelCache'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2ThreeLoadedAsset } from '../modules/three/Cinema2ThreeAssetCache'
import { MODEL_ID, USER_A, USER_B } from '../../../../features/models/__tests__/modelAssetFixtures'

const binding = { kind: 'user-model' as const, modelAssetId: MODEL_ID, version: 1 }
const key = serializeUserModelBinding(binding)
const library = {} as Cinema2ThreeLibrary
const model = (bytes = 10) => ({ gpuBytes: bytes }) as Cinema2ThreeLoadedAsset
const settle = () => vi.runAllTimersAsync()
let instances: Cinema2LiveModelPreparation[] = []
function setup(memoryBudget = 100) {
  const releases: ReturnType<typeof vi.fn>[] = []
  const cache = {
    setLiveAccount: vi.fn(), invalidateLiveUse: vi.fn(), refreshLiveUse: vi.fn(async () => {}),
    retainForLiveUse: vi.fn(async (_library: Cinema2ThreeLibrary, _binding: typeof binding, _userId: string, _signal: AbortSignal): Promise<Cinema2UserModelLease> => { const release = vi.fn(); releases.push(release); return { asset: model(), release } }),
  }
  const loadLibrary = vi.fn(async () => library)
  const preparation = new Cinema2LiveModelPreparation({ cache, loadLibrary, storage: localStorage, memoryBudget })
  instances.push(preparation)
  return { preparation, cache, releases, loadLibrary }
}
beforeEach(() => { vi.useFakeTimers(); localStorage.clear() })
afterEach(() => { for (const preparation of instances) preparation.setAccount(null); instances = []; vi.useRealTimers() })

describe('Live Use model preparation', () => {
  it('restores exact pinned selections in a new session and isolates accounts', async () => {
    const first = setup()
    first.preparation.setAccount(USER_A)
    first.preparation.enable(binding)
    await settle()
    expect(first.preparation.store.getState().models[key]).toMatchObject({ status: 'ready', memoryBytes: 10 })
    const stored = localStorage.getItem(`stageless:live-models:v1:${USER_A}`)!
    expect(JSON.parse(stored)).toEqual({ version: 1, bindings: [key] })
    first.preparation.setAccount(null)
    expect(first.releases[0]).toHaveBeenCalledOnce()
    const next = setup()
    next.preparation.setAccount(USER_B)
    await settle()
    expect(next.loadLibrary).not.toHaveBeenCalled()
    next.preparation.setAccount(USER_A)
    await settle()
    expect(next.cache.retainForLiveUse).toHaveBeenCalledWith(library, binding, USER_A, expect.any(AbortSignal))
    expect(next.preparation.store.getState().models[key].status).toBe('ready')
  })

  it('prepares sequentially and rejects excess retained memory without evicting Ready models', async () => {
    const { preparation, cache, releases } = setup(15)
    const other = { ...binding, version: 2 }, otherKey = serializeUserModelBinding(other)
    preparation.setAccount(USER_A)
    preparation.enable(binding); preparation.enable(other)
    await settle()
    expect(preparation.store.getState().models[key].status).toBe('ready')
    expect(preparation.store.getState().models[otherKey]).toMatchObject({ status: 'error', memoryBytes: 0 })
    expect(releases[0]).not.toHaveBeenCalled()
    expect(releases[1]).toHaveBeenCalledOnce()
    preparation.disable(binding)
    preparation.retry(other)
    await settle()
    expect(cache.retainForLiveUse).toHaveBeenCalledTimes(3)
    expect(preparation.store.getState().models[otherKey].status).toBe('ready')
  })

  it('cancels pending work on disable and releases stale completion after an account switch', async () => {
    const { preparation, cache } = setup()
    let complete!: (value: { asset: Cinema2ThreeLoadedAsset; release: () => void }) => void
    cache.retainForLiveUse.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
    preparation.setAccount(USER_A); preparation.enable(binding)
    await settle()
    const signal = cache.retainForLiveUse.mock.calls[0][3]
    preparation.disable(binding)
    expect(signal.aborted).toBe(true)
    preparation.setAccount(USER_B)
    const release = vi.fn()
    complete({ asset: model(), release })
    await settle()
    expect(release).toHaveBeenCalledOnce()
    expect(preparation.store.getState()).toMatchObject({ userId: USER_B, models: {} })
  })

  it('invalidates grants immediately on mutation and fails deleted models while retaining transient network failures', async () => {
    const { preparation, cache, releases } = setup()
    preparation.setAccount(USER_A); preparation.enable(binding)
    await settle()
    cache.refreshLiveUse.mockRejectedValueOnce(new Error('Network unavailable'))
    const refresh = preparation.refresh(true)
    expect(cache.invalidateLiveUse).toHaveBeenCalledOnce()
    await refresh
    expect(preparation.store.getState().models[key].status).toBe('ready')
    cache.refreshLiveUse.mockRejectedValueOnce(new Cinema2UserModelError('missing', 'Model deleted.'))
    await preparation.refresh(true)
    expect(releases[0]).toHaveBeenCalledOnce()
    expect(preparation.store.getState().models[key]).toMatchObject({ status: 'error', message: 'Model deleted.' })
  })

  it('reauthorizes models changed while preparation was still pending', async () => {
    const { preparation, cache } = setup()
    let complete!: (value: Cinema2UserModelLease) => void
    cache.retainForLiveUse.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
    preparation.setAccount(USER_A); preparation.enable(binding)
    await settle()
    const signal = cache.retainForLiveUse.mock.calls[0][3]
    await preparation.refresh(true)
    expect(signal.aborted).toBe(true)
    const release = vi.fn()
    cache.retainForLiveUse.mockRejectedValueOnce(new Cinema2UserModelError('missing', 'Model deleted.'))
    complete({ asset: model(), release })
    await settle()
    expect(release).toHaveBeenCalledOnce()
    expect(preparation.store.getState().models[key]).toMatchObject({ status: 'error', memoryBytes: 0, message: 'Model deleted.' })
  })

  it('rejects malformed saved selections and reports unavailable preference storage', async () => {
    localStorage.setItem(`stageless:live-models:v1:${USER_A}`, JSON.stringify({ version: 1, bindings: ['https://private.invalid/model.glb'] }))
    const { preparation, loadLibrary } = setup()
    preparation.setAccount(USER_A)
    await settle()
    expect(loadLibrary).not.toHaveBeenCalled()
    expect(preparation.store.getState().preferenceError).toContain('could not be restored')
    const storage = { getItem: () => null, setItem: () => { throw new Error('Quota exceeded') } }
    const limited = new Cinema2LiveModelPreparation({ storage })
    instances.push(limited)
    limited.setAccount(USER_A)
    limited.enable(binding)
    expect(limited.store.getState().preferenceError).toContain('only to this session')
    limited.setAccount(null)
    await settle()
  })
})
