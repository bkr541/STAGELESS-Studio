import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import { Cinema2MediaSlotRuntime, type Cinema2ManagedMediaResource } from '../media/Cinema2MediaSlotRuntime'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { buildAscension } from './metropolis/MetropolisCity'
import { CINEMA2_METROPOLIS_MODULE_TYPE_ID, METRO_SCREEN_COUNT, METROPOLIS_PRESET_KEY } from './metropolis/MetropolisDomain'
import { MetropolisPerformance } from './metropolis/MetropolisPerformance'
import { METROPOLIS_POOL_SLOTS, MetropolisPool } from './metropolis/MetropolisPool'
import { MetropolisScene } from './metropolis/MetropolisScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_METROPOLIS_MODULE_VERSION = 1
/** Only a whisper of the studio environment, for a sheen on the metal. */
const overrides = { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.1 }

/**
 * METROPOLIS's native module: the code-built city inside the shared Three scene bridge, drawn by MetropolisScene and driven by
 * MetropolisPerformance. The screens show the selected media pool, or else the single `screenMedia` source on all four.
 */
export const cinema2MetropolisNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_METROPOLIS_MODULE_TYPE_ID, version: CINEMA2_METROPOLIS_MODULE_VERSION,
  create(context) {
    const city = buildAscension()
    const performance = new MetropolisPerformance(city, i => context.randomness.sample('metropolis-pattern-order', i))
    const source = context.mediaPoolSource
    const pool = source ? context.resources.acquire('metropolis:pool', 'MetropolisMediaPool', gl => new MetropolisPool(source, new Cinema2MediaSlotRuntime(gl, METROPOLIS_POOL_SLOTS)), value => value.dispose()) : null
    const feeds: (Readonly<Cinema2ManagedMediaResource> | null)[] = Array.from({ length: METRO_SCREEN_COUNT }, () => null)
    let library: Cinema2ThreeLibrary | null = null, scene: MetropolisScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let loading = false, disposed = false, reported = -1, buildMs = -1, elapsed = 0, paused = false
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (code: string, error: unknown) => diagnostics.push({ code, message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const fillFeeds = () => {
      const pooled = pool?.getResources() ?? []
      const single = context.media.get('screenMedia')
      // A drop moves each pool item to the next screen.
      for (let i = 0; i < feeds.length; i++) feeds[i] = pooled.length ? pooled[(i + performance.drops) % pooled.length]! : single
    }
    return {
      lifecycle: {
        update(update) {
          elapsed = update.frame.elapsedTimeSec; paused = update.frame.transport?.playing !== true
          performance.update(update)
          pool?.update(paused)
        },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === METROPOLIS_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:city`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!loading) {
            loading = true
            void loadCinema2ThreeLibrary().then(lib => { if (!disposed) library = lib }, error => { if (!disposed) report('CINEMA2_METROPOLIS_LIBRARY_FAILED', error) })
          }
          if (!bridge && library) {
            const lib = library, world = new lib.THREE.Group()
            try {
              bridge = context.resources.acquire('metropolis:scene', 'MetropolisCity', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'metropolis-city', scene: world, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(world) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: root => { const started = globalThis.performance.now(); scene = new MetropolisScene(lib, root, city); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: () => { fillFeeds(); scene?.apply(performance, feeds, elapsed) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; library = null; report('CINEMA2_METROPOLIS_SCENE_FAILED', error); return }
          }
          if (bridge) {
            bridge.draw(execution, overrides)
            if (bridge.ready) {
              const bytes = bridge.estimateGpuBytes() + (pool?.getResources().reduce((sum, r) => sum + r.width * r.height * 4, 0) ?? 0)
              if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) }
            }
          }
        },
      }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.modules' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs, triangles: scene?.triangles() ?? 0, userMedia: feeds.some(Boolean) }),
    }
  },
}
