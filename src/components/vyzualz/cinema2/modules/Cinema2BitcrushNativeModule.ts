import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_BITCRUSH_MODULE_TYPE_ID } from './bitcrush/BitcrushDomain'
import { BitcrushPerformance, BITCRUSH_PRESET_KEY } from './bitcrush/BitcrushPerformance'
import { BitcrushScene } from './bitcrush/BitcrushScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_BITCRUSH_MODULE_VERSION = 1

/**
 * BITCRUSH's native module: the procedural block idol and its data landscape (BitcrushScene) inside the shared Three scene bridge, driven by
 * BitcrushPerformance. One bridge per activation through the shared resource manager; no second canvas, context, analyzer or frame loop.
 */
export const cinema2BitcrushNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_BITCRUSH_MODULE_TYPE_ID, version: CINEMA2_BITCRUSH_MODULE_VERSION,
  create(context) {
    const performance = new BitcrushPerformance()
    let library: Cinema2ThreeLibrary | null = null, scene: BitcrushScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_BITCRUSH_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === BITCRUSH_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:world`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(loaded => { if (!disposed) library = loaded }).catch(error => { if (!disposed) report(error) })
          }
          if (library && !bridge) {
            const loaded = library, root = new loaded.THREE.Group()
            try {
              bridge = context.resources.acquire('bitcrush:scene', 'BitcrushWorld', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'bitcrush-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: quality => cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, quality),
                modelController: {
                  attach: r => { const started = globalThis.performance.now(); scene = new BitcrushScene(loaded, r); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, world) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, world as import('three').Scene) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            // The idol is lit by the scene's own rig; the neutral studio environment is only a faint fill.
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.05 + 0.1 * performance.engage })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs }),
    }
  },
}
