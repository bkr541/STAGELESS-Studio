import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CARDSTORM_PRESET_KEY, CINEMA2_CARDSTORM_MODULE_TYPE_ID } from './cardstorm/CardstormDomain'
import { CardstormPerformance } from './cardstorm/CardstormPerformance'
import { CardstormScene } from './cardstorm/CardstormScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_CARDSTORM_MODULE_VERSION = 1

/**
 * CARDSTORM's native module: the instanced 3D deck (CardstormScene) inside the shared Three scene bridge, driven by CardstormPerformance.
 * The optional `suitArt` media slot replaces the suit pips. One bridge per activation through the shared resource manager.
 */
export const cinema2CardstormNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_CARDSTORM_MODULE_TYPE_ID, version: CINEMA2_CARDSTORM_MODULE_VERSION,
  create(context) {
    const performance = new CardstormPerformance()
    let library: Cinema2ThreeLibrary | null = null, scene: CardstormScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, elapsed = 0
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_CARDSTORM_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { elapsed = update.frame.elapsedTimeSec; performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === CARDSTORM_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:deck`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(loaded => { if (!disposed) library = loaded }).catch(error => { if (!disposed) report(error) })
          }
          if (library && !bridge) {
            const loaded = library, root = new loaded.THREE.Group()
            try {
              bridge = context.resources.acquire('cardstorm:scene', 'CardstormDeck', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'cardstorm-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: r => { scene = new CardstormScene(loaded, r) },
                  beforeDraw: () => { scene?.apply(performance, context.media.get('suitArt'), elapsed) },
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
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, customSuit: scene?.customSuit ?? false }),
    }
  },
}
