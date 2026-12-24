import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_FIVE_AM_MODULE_TYPE_ID, FIVE_AM_ELEMENT_COUNT } from './fiveAm/FiveAmDomain'
import { FIVE_AM_PRESET_KEY, FiveAmPerformance } from './fiveAm/FiveAmPerformance'
import { FiveAmScene } from './fiveAm/FiveAmScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_FIVE_AM_MODULE_VERSION = 1
/** The warehouse is lit by its own lights only, so the image-based light stays almost off. */
const overrides = { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.02 }

/**
 * 5AM's native module: a code-built warehouse tunnel inside the shared Three scene bridge, with 158 audio-driven lighting
 * elements added by FiveAmScene and driven by FiveAmPerformance. One bridge per activation through the shared resource
 * manager; no second canvas or context.
 */
export const cinema2FiveAmNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_FIVE_AM_MODULE_TYPE_ID, version: CINEMA2_FIVE_AM_MODULE_VERSION,
  create(context) {
    const performance = new FiveAmPerformance(i => context.randomness.sample('five-am-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, scene: FiveAmScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let loading = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (code: string, error: unknown) => diagnostics.push({ code, message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === FIVE_AM_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:world`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!loading) {
            loading = true
            void loadCinema2ThreeLibrary().then(lib => { if (!disposed) library = lib }, error => { if (!disposed) report('CINEMA2_FIVE_AM_LIBRARY_FAILED', error) })
          }
          if (!bridge && library) {
            const lib = library, world = new lib.THREE.Group()
            try {
              bridge = context.resources.acquire('five-am:scene', 'FiveAmWorld', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'five-am-hall', scene: world, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(world) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: null,
                modelController: {
                  attach: root => { const started = globalThis.performance.now(); scene = new FiveAmScene(lib, root); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, stage) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, stage as import('three').Scene) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; library = null; report('CINEMA2_FIVE_AM_SCENE_FAILED', error); return }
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
