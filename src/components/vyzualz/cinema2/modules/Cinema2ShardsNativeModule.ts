import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import { Cinema2MediaSlotRuntime } from '../media/Cinema2MediaSlotRuntime'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2EverywherePool, EVERYWHERE_POOL_SLOTS } from './everywhere/Cinema2EverywherePool'
import { CINEMA2_SHARDS_MODULE_TYPE_ID, SHARDS_ASSET_ID, SHARDS_PRESET_KEY, SHARDS_VIEWS } from './shards/ShardsDomain'
import { readShardsWindow } from './shards/ShardsGeometry'
import { ShardsPerformance } from './shards/ShardsPerformance'
import { SH_MAX_FEEDS, ShardsScene, type ShardsFeed } from './shards/ShardsScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_SHARDS_MODULE_VERSION = 1

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)

/**
 * SHARDS' native module: the shipped window model inside the shared Three scene bridge, broken and rebuilt by ShardsPerformance, wearing
 * the chosen media and up to three items of a selected media pool.
 */
export const cinema2ShardsNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_SHARDS_MODULE_TYPE_ID, version: CINEMA2_SHARDS_MODULE_VERSION,
  create(context) {
    const performance = new ShardsPerformance()
    const source = context.mediaPoolSource
    // Runtime-local decode channels for the workspace's selected pool; never authored or persisted slots.
    const pool = source
      ? context.resources.acquire('shards:pool', 'ShardsMediaPool', gl => new Cinema2EverywherePool(source, new Cinema2MediaSlotRuntime(gl, EVERYWHERE_POOL_SLOTS)), value => value.dispose())
      : null
    let library: Cinema2ThreeLibrary | null = null, asset: Cinema2ThreeLoadedAsset | null = null
    let scene: ShardsScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, seenReset = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_SHARDS_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })

    /** The chosen media first, then the pool's decoded items, without repeats. */
    const feeds = (): ShardsFeed[] => {
      const out: ShardsFeed[] = []
      for (const resource of [context.media.get('windowMedia'), ...(pool?.getResources() ?? [])]) {
        if (resource && out.length < SH_MAX_FEEDS && !out.some(other => other.source.id === resource.source.id)) out.push(resource)
      }
      return out
    }

    return {
      lifecycle: {
        update(update) {
          performance.update(update)
          if (pool) {
            const reset = performance.resetCount !== seenReset
            seenReset = performance.resetCount
            // The pool brings new pictures each time the window has closed again.
            pool.update(String(performance.resetCount), performance.stage === 'intact' ? `cycle:${performance.cycle}` : null, reset, !performance.running, false)
          }
        },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === SHARDS_PRESET_KEY) publishMusicalPerformance(null)
          if (asset) { assets.release(asset); asset = null }
        },
      },
      render: { providers: [{
        id: `${context.module.id}:window`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void (async () => {
              const loaded = await loadCinema2ThreeLibrary()
              const model = await assets.acquire(loaded, SHARDS_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high')
              if (disposed) { assets.release(model); return }
              library = loaded; asset = model
            })().catch(error => { if (!disposed) report(error) })
          }
          if (library && asset && !bridge) {
            const loaded = library, model = asset
            try {
              bridge = context.resources.acquire('shards:scene', 'ShardsWindow', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: model, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: root => {
                    const window = readShardsWindow(root)
                    // The scene draws its own shard meshes; the stored geometry is only the source.
                    for (const child of root.children) child.visible = false
                    scene = new ShardsScene(loaded, root, window)
                  },
                  beforeDraw: (_quality, camera) => {
                    const front = SHARDS_VIEWS.front.radius
                    scene?.apply(performance, camera?.position ?? [0, 0, front], feeds(), context.media.get('windowMedia') != null)
                  },
                  prepareRender: renderer => { scene?.bindFeeds(renderer) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, CINEMA2_THREE_DEFAULT_OVERRIDES)
            if (bridge.ready) {
              const bytes = bridge.estimateGpuBytes() + (pool?.getResources().reduce((sum, r) => sum + (r ? r.width * r.height * 4 : 0), 0) ?? 0)
              if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) }
            }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene != null, shards: scene?.meshes.length ?? 0, feeds: feeds().length, yaw: scene?.yaw ?? 0 }),
    }
  },
}
