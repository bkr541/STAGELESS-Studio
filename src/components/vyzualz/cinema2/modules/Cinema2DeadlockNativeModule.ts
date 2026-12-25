import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_DEADLOCK_MODULE_TYPE_ID } from './deadlock/DeadlockDomain'
import { DEADLOCK_PRESET_KEY, DeadlockPerformance } from './deadlock/DeadlockPerformance'
import { DeadlockScene } from './deadlock/DeadlockScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_DEADLOCK_MODULE_VERSION = 1
/** The chamber is lit by its three rear lights only. */
const overrides = { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0 }

/**
 * DEADLOCK's native module: the code-built chamber inside the shared Three scene bridge, drawn by DeadlockScene and driven by
 * DeadlockPerformance. One bridge per activation through the shared resource manager; no second canvas or context.
 */
export const cinema2DeadlockNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_DEADLOCK_MODULE_TYPE_ID, version: CINEMA2_DEADLOCK_MODULE_VERSION,
  create(context) {
    const performance = new DeadlockPerformance(i => context.randomness.sample('deadlock-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, scene: DeadlockScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let loading = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (code: string, error: unknown) => diagnostics.push({ code, message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === DEADLOCK_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:world`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!loading) {
            loading = true
            void loadCinema2ThreeLibrary().then(lib => { if (!disposed) library = lib }, error => { if (!disposed) report('CINEMA2_DEADLOCK_LIBRARY_FAILED', error) })
          }
          if (!bridge && library) {
            const lib = library, world = new lib.THREE.Group()
            try {
              bridge = context.resources.acquire('deadlock:scene', 'DeadlockWorld', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'deadlock-chamber', scene: world, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(world) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: null,
                modelController: {
                  attach: root => { const started = globalThis.performance.now(); scene = new DeadlockScene(lib, root); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, stage) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, stage as import('three').Scene) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; library = null; report('CINEMA2_DEADLOCK_SCENE_FAILED', error); return }
          }
          if (bridge) {
            bridge.draw(execution, overrides)
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.modules' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs, triangles: scene?.triangles() ?? 0 }),
    }
  },
}
