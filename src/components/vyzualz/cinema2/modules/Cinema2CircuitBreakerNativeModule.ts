import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CircuitBreakerPerformance } from './circuitBreaker/CircuitBreakerPerformance'
import { CircuitBreakerScene } from './circuitBreaker/CircuitBreakerScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_CIRCUIT_BREAKER_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('circuit-breaker-native')
export const CINEMA2_CIRCUIT_BREAKER_MODULE_VERSION = 1

/**
 * CIRCUIT BREAKER's native module: the procedural board inside the shared Three scene bridge, lit by the preset's choreography.
 * The optional `chipArt` media slot puts the user's SVG on the processor die in place of its dot grid.
 */
export const cinema2CircuitBreakerNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_CIRCUIT_BREAKER_MODULE_TYPE_ID, version: CINEMA2_CIRCUIT_BREAKER_MODULE_VERSION,
  create(context) {
    const performance = new CircuitBreakerPerformance(i => context.randomness.sample('circuit-breaker-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, scene: CircuitBreakerScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_CIRCUIT_BREAKER_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() { disposed = true; performance.reset() },
      },
      render: { providers: [{
        id: `${context.module.id}:board`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary()
              .then(loaded => { if (!disposed) library = loaded })
              .catch(error => { if (!disposed) report(error) })
          }
          if (library && !bridge) {
            const three = library, root = new three.THREE.Group()
            try {
              bridge = context.resources.acquire('circuit-breaker:scene', 'CircuitBreakerBoard', gl => new Cinema2ThreeSceneBridge(gl, three, [{ asset: { id: 'circuit-breaker-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: quality => cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, quality),
                modelController: {
                  attach: r => { scene = new CircuitBreakerScene(three, r) },
                  beforeDraw: quality => { scene?.apply(performance.look, quality, context.media.get('chipArt')) },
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
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, customLogo: scene?.customLogo ?? false }),
    }
  },
}
