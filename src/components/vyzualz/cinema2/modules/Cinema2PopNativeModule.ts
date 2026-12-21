import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_POP_MODULE_TYPE_ID } from './pop/PopDomain'
import { PopPerformance, POP_PRESET_KEY } from './pop/PopPerformance'
import { PopScene } from './pop/PopScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_POP_MODULE_VERSION = 1

/**
 * POP!'s native module: the procedural comic page (PopScene) inside the shared Three scene bridge, driven by PopPerformance. One bridge per
 * activation through the shared resource manager; no downloaded assets, no second canvas or context.
 */
export const cinema2PopNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_POP_MODULE_TYPE_ID, version: CINEMA2_POP_MODULE_VERSION,
  validate: () => [],
  create(context) {
    const performance = new PopPerformance(i => context.randomness.sample('pop-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null
    let scene: PopScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_POP_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === POP_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:page`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(loaded => { if (!disposed) library = loaded }, error => { if (!disposed) report(error) })
          }
          if (library && !bridge) {
            const three = library, root = new three.THREE.Group()
            try {
              bridge = context.resources.acquire('pop:scene', 'PopPage', gl => new Cinema2ThreeSceneBridge(gl, three, [{ asset: { id: 'pop-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: quality => cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, quality),
                modelController: {
                  attach: r => { scene = new PopScene(three, r) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => { value.dispose() })
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.35 })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.config' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, stickers: scene?.stickerCount ?? 0 }),
    }
  },
}
