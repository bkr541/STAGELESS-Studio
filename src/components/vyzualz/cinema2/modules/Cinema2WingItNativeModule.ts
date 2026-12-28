import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { CINEMA2_WING_IT_MODULE_TYPE_ID, WING_IT_PRESET_KEY } from './wingIt/WingItDomain'
import { WingItPerformance } from './wingIt/WingItPerformance'
import { WingItScene } from './wingIt/WingItScene'

export const CINEMA2_WING_IT_MODULE_VERSION = 1

/**
 * WING IT's native module: the butterfly flocks (WingItScene) inside the shared Three scene bridge, driven by WingItPerformance.
 * One bridge per activation through the shared resource manager.
 */
export const cinema2WingItNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_WING_IT_MODULE_TYPE_ID, version: CINEMA2_WING_IT_MODULE_VERSION,
  create(context) {
    const performance = new WingItPerformance()
    const loading = new AbortController()
    let library: Cinema2ThreeLibrary | null = null, scene: WingItScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_WING_IT_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; loading.abort(); performance.reset()
          if (getMusicalPerformance()?.score.presetId === WING_IT_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:swarm`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(loaded => { if (!disposed) library = loaded }).catch(error => { if (!disposed) report(error) })
          }
          if (library && !bridge) {
            const loaded = library, root = new loaded.THREE.Group()
            try {
              bridge = context.resources.acquire('wing-it:scene', 'WingItSwarm', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'wing-it-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: r => {
                    scene = new WingItScene(loaded, r)
                    void scene.load(loading.signal).catch(error => { if (!disposed) report(error) })
                  },
                  beforeDraw: () => { scene?.apply(performance) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, CINEMA2_THREE_DEFAULT_OVERRIDES)
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, drawn: scene?.drawn() ?? 0 }),
    }
  },
}
