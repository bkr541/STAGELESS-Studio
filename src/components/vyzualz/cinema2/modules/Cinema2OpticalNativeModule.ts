import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_OPTICAL_MODULE_TYPE_ID } from './optical/OpticalDomain'
import { OpticalPerformance } from './optical/OpticalPerformance'
import { OpticalScene } from './optical/OpticalScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

/** Fully original scene content. The shared Three bridge remains the only rendering authority. */
export const cinema2OpticalNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_OPTICAL_MODULE_TYPE_ID, version: 1,
  validate: module => module.config?.geometry === 'original-led-chamber' ? [] : [{ code: 'OPTICAL_GEOMETRY_REQUIRED', message: 'OPTICAL requires its original procedural geometry.', path: '$.config.geometry' }],
  create(context) {
    const performance = new OpticalPerformance(i => context.randomness.sample('optical-pattern-order', i))
    let disposed = false, starting = false, failed = false, reported = -1
    let library: Cinema2ThreeLibrary | null = null
    let bridge: Cinema2ThreeSceneBridge | null = null, scene: OpticalScene | null = null
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const fail = (error: unknown) => { failed = true; diagnostics.push({ code: 'OPTICAL_SCENE_BUILD_FAILED', path: '$.config.geometry', message: error instanceof Error ? error.message : String(error) }) }
    return {
      lifecycle: { update(update) { performance.update(update) }, dispose() { disposed = true; library = null } },
      render: { providers: [{ id: `${context.module.id}:optical`, moduleId: context.module.id, intent: 'world', execute(execution) {
        if (disposed || failed) return
        if (!starting) {
          starting = true
          void loadCinema2ThreeLibrary().then(lib => { if (!disposed) library = lib }, error => { if (!disposed) fail(error) })
        }
        if (!bridge && library) {
          const lib = library, root = new lib.THREE.Group()
          try {
            bridge = context.resources.acquire('optical:scene', 'OpticalThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'optical-original-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
              hdr: true,
              modelController: { afterVisibility: true, attach: r => { scene = new OpticalScene(lib, r) }, beforeDraw: (quality, camera) => scene?.apply(performance, quality, camera), dispose: () => scene?.dispose() },
            }), value => value.dispose())
          } catch (error) { scene?.dispose(); fail(error); return }
        }
        if (bridge) {
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .26) })
          if (bridge.ready && reported < 0) { reported = bridge.estimateGpuBytes(); context.resources.reportGpuBytes(reported) }
        }
      } }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.config.geometry' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true, geometry: 'original-led-chamber' }),
    }
  },
}
