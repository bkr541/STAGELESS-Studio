import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_FIVE_AM_MODULE_TYPE_ID, FIVE_AM_ASSET_ID, FIVE_AM_ELEMENT_COUNT } from './fiveAm/FiveAmDomain'
import { FIVE_AM_PRESET_KEY, FiveAmPerformance } from './fiveAm/FiveAmPerformance'
import { FiveAmScene } from './fiveAm/FiveAmScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_FIVE_AM_MODULE_VERSION = 1
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)
/** The warehouse is lit only by its own lighting elements and a dim fill, so the image-based light stays almost off. */
const overrides = { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.02 }

/**
 * 5AM's native module: the supplied abandoned warehouse (a shipped GLB) inside the shared Three scene bridge, with 56 audio-driven
 * lighting elements added by FiveAmScene and driven by FiveAmPerformance. One bridge per activation through the shared resource
 * manager; no second canvas or context.
 */
export const cinema2FiveAmNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_FIVE_AM_MODULE_TYPE_ID, version: CINEMA2_FIVE_AM_MODULE_VERSION,
  create(context) {
    const performance = new FiveAmPerformance(i => context.randomness.sample('five-am-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, held: Cinema2ThreeLoadedAsset | null = null, scene: FiveAmScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let loading = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (code: string, error: unknown) => diagnostics.push({ code, message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (!bridge && held) { assets.release(held); held = null }
          if (getMusicalPerformance()?.score.presetId === FIVE_AM_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:world`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!loading) {
            loading = true
            void (async () => {
              let asset: Cinema2ThreeLoadedAsset | null = null
              try {
                const lib = await loadCinema2ThreeLibrary()
                if (disposed) return
                asset = await assets.acquire(lib, FIVE_AM_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high')
                if (disposed) { assets.release(asset); return }
                library = lib; held = asset
              } catch (error) { if (asset) assets.release(asset); if (!disposed) report('CINEMA2_FIVE_AM_ASSET_FAILED', error) }
            })()
          }
          if (!bridge && library && held) {
            const asset = held, lib = library
            try {
              bridge = context.resources.acquire('five-am:scene', 'FiveAmWorld', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset, node: null }], {
                hdr: true,
                environmentUrl: null,
                modelController: {
                  attach: root => { const started = globalThis.performance.now(); scene = new FiveAmScene(lib, root); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, world) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, world as import('three').Scene) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => { value.dispose(); assets.release(asset) })
            } catch (error) { scene?.dispose(); scene = null; assets.release(asset); held = null; report('CINEMA2_FIVE_AM_SCENE_FAILED', error); return }
          }
          if (bridge) {
            bridge.draw(execution, overrides)
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.modules' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs, elementCount: FIVE_AM_ELEMENT_COUNT }),
    }
  },
}
