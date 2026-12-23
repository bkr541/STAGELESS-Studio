import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_TYPEFAULT_MODULE_TYPE_ID, TYPEFAULT_PRESET_KEY, typefaultNearestView } from './typefault/TypefaultDomain'
import { TypefaultPerformance } from './typefault/TypefaultPerformance'
import { TypefaultScene } from './typefault/TypefaultScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_TYPEFAULT_MODULE_VERSION = 1

/**
 * TYPEFAULT's native module: the lit 3D word (TypefaultScene) inside the shared Three scene bridge, driven by TypefaultPerformance. The
 * scene follows the camera: whichever Camera View the engine's camera is at (chosen by hand or by the music) gets that view's staging.
 */
export const cinema2TypefaultNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_TYPEFAULT_MODULE_TYPE_ID, version: CINEMA2_TYPEFAULT_MODULE_VERSION,
  create(context) {
    const performance = new TypefaultPerformance(i => context.randomness.sample('typefault-arrangement', i))
    let library: Cinema2ThreeLibrary | null = null, scene: TypefaultScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, elapsed = 0
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_TYPEFAULT_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { elapsed = update.frame.elapsedTimeSec; performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === TYPEFAULT_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:stage`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(loaded => { if (!disposed) library = loaded }).catch(error => { if (!disposed) report(error) })
          }
          if (library && !bridge) {
            const loaded = library, root = new loaded.THREE.Group()
            try {
              bridge = context.resources.acquire('typefault:scene', 'TypefaultStage', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'typefault-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: r => { scene = new TypefaultScene(loaded, r) },
                  beforeDraw: (_quality, camera) => { scene?.apply(performance, camera ? typefaultNearestView(camera.position) : scene.currentView ?? 'rupture', elapsed) },
                  // The stage's own key light casts the shadows that make each letter sit against what holds it.
                  prepareRender: renderer => { renderer.shadowMap.enabled = true },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.05 })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, view: scene?.currentView ?? null }),
    }
  },
}
