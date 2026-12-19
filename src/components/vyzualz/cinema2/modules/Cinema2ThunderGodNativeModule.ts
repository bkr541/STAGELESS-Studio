import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_THUNDER_GOD_MODULE_TYPE_ID } from './thunderGod/ThunderGodDomain'
import { ThunderGodPerformance, THUNDER_GOD_PRESET_KEY } from './thunderGod/ThunderGodPerformance'
import { ThunderGodScene } from './thunderGod/ThunderGodScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
export const CINEMA2_THUNDER_GOD_MODULE_VERSION = 1

/**
 * THUNDER GOD's native module: the procedural storm sanctuary (ThunderGodScene) inside the shared Three scene bridge, driven by
 * ThunderGodPerformance. One bridge per activation through the shared resource manager; no second canvas or context.
 */
export const cinema2ThunderGodNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_THUNDER_GOD_MODULE_TYPE_ID, version: CINEMA2_THUNDER_GOD_MODULE_VERSION,
  create(context) {
    const performance = new ThunderGodPerformance(i => context.randomness.sample('thunder-god-pattern-order', i))
    let setup: { library: Cinema2ThreeLibrary; merge: Merge } | null = null, scene: ThunderGodScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_THUNDER_GOD_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === THUNDER_GOD_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:sanctuary`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void Promise.all([loadCinema2ThreeLibrary(), import('three/examples/jsm/utils/BufferGeometryUtils.js')])
              .then(([library, { mergeGeometries }]) => { if (!disposed) setup = { library, merge: mergeGeometries } })
              .catch(error => { if (!disposed) report(error) })
          }
          if (setup && !bridge) {
            const { library, merge } = setup, root = new library.THREE.Group()
            try {
              bridge = context.resources.acquire('thunder-god:scene', 'ThunderGodSanctuary', gl => new Cinema2ThreeSceneBridge(gl, library, [{ asset: { id: 'thunder-god-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: quality => cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, quality),
                modelController: {
                  attach: r => { const started = globalThis.performance.now(); scene = new ThunderGodScene(library, merge, r); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, world) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, world as import('three').Scene) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.16 + 0.24 * performance.engage })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs }),
    }
  },
}
