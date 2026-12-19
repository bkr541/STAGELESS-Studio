import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { AFTERSTREET_ASSET_ID, CINEMA2_AFTERSTREET_MODULE_TYPE_ID } from './afterstreet/AfterstreetDomain'
import { AfterstreetPerformance, AFTERSTREET_PRESET_KEY } from './afterstreet/AfterstreetPerformance'
import { AfterstreetScene } from './afterstreet/AfterstreetScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { cloneCinema2AssetScene } from './three/Cinema2ThreeAnimation'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
export const CINEMA2_AFTERSTREET_MODULE_VERSION = 1
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })

/**
 * AFTERSTREET's native module: the procedural night block and the supplied graffiti sculpture (AfterstreetScene) inside the shared Three
 * scene bridge, driven by AfterstreetPerformance. One bridge per activation through the shared resource manager; no second canvas or context.
 */
export const cinema2AfterstreetNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_AFTERSTREET_MODULE_TYPE_ID, version: CINEMA2_AFTERSTREET_MODULE_VERSION,
  validate: module => module.config?.asset === AFTERSTREET_ASSET_ID
    ? []
    : [{ code: 'CINEMA2_AFTERSTREET_ASSET_REQUIRED', message: 'AFTERSTREET requires its attributed graffiti sculpture.', path: '$.config.asset' }],
  create(context) {
    const performance = new AfterstreetPerformance(i => context.randomness.sample('afterstreet-pattern-order', i))
    let setup: { library: Cinema2ThreeLibrary; merge: Merge; model: import('three').Object3D } | null = null
    let asset: Cinema2ThreeLoadedAsset | null = null
    let scene: AfterstreetScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_AFTERSTREET_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const release = () => { if (asset) { assets.release(asset); asset = null } setup = null }
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (!bridge) release()
          if (getMusicalPerformance()?.score.presetId === AFTERSTREET_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:block`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            const quality = execution.lightingEnvironment?.quality ?? 'high'
            void (async () => {
              let acquired: Cinema2ThreeLoadedAsset | null = null
              try {
                const [library, { mergeGeometries }] = await Promise.all([loadCinema2ThreeLibrary(), import('three/examples/jsm/utils/BufferGeometryUtils.js')])
                if (disposed) return
                acquired = await assets.acquire(library, AFTERSTREET_ASSET_ID, quality)
                if (disposed) { assets.release(acquired); return }
                const model = await cloneCinema2AssetScene(acquired.scene)
                if (disposed) { assets.release(acquired); return }
                asset = acquired; acquired = null
                setup = { library, merge: mergeGeometries, model }
              } catch (error) { if (acquired) assets.release(acquired); if (!disposed) report(error) }
            })()
          }
          if (setup && !bridge) {
            const { library, merge, model } = setup, root = new library.THREE.Group()
            try {
              bridge = context.resources.acquire('afterstreet:scene', 'AfterstreetBlock', gl => new Cinema2ThreeSceneBridge(gl, library, [{ asset: { id: 'afterstreet-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: quality => cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, quality),
                modelController: {
                  attach: r => { const started = globalThis.performance.now(); scene = new AfterstreetScene(library, merge, r, model); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, world) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, world as import('three').Scene) },
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => { value.dispose(); release() })
            } catch (error) { scene?.dispose(); scene = null; release(); report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.3 + 0.25 * performance.engage })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.config.asset' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs, asset: asset?.id ?? null, letters: scene?.letterCount ?? 0 }),
    }
  },
}
