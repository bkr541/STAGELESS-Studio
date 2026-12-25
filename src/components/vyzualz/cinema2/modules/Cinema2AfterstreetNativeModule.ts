import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { AS_SIGNS, afterstreetSignAssetId, CINEMA2_AFTERSTREET_MODULE_TYPE_ID, type AfterstreetSignModel } from './afterstreet/AfterstreetDomain'
import { disposeAfterstreetTextures, loadAfterstreetTextures, type AfterstreetTextures } from './afterstreet/AfterstreetMaterials'
import { AfterstreetPerformance, AFTERSTREET_PRESET_KEY } from './afterstreet/AfterstreetPerformance'
import { AfterstreetScene } from './afterstreet/AfterstreetScene'
import { cloneCinema2AssetScene } from './three/Cinema2ThreeAnimation'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { cinema2ThreeEnvironmentRegistry, CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from './three/Cinema2ThreeEnvironmentRegistry'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)
type SignModels = Record<AfterstreetSignModel, import('three').Object3D>
type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
export const CINEMA2_AFTERSTREET_MODULE_VERSION = 1
/**
 * AFTERSTREET's native module: the night alley, its painted wall and the city behind (AfterstreetScene) inside the shared Three
 * scene bridge, driven by AfterstreetPerformance. One bridge per activation through the shared resource manager; no second canvas or context.
 */
export const cinema2AfterstreetNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_AFTERSTREET_MODULE_TYPE_ID, version: CINEMA2_AFTERSTREET_MODULE_VERSION,
  validate: () => [],
  create(context) {
    const performance = new AfterstreetPerformance(i => context.randomness.sample('afterstreet-pattern-order', i))
    let setup: { library: Cinema2ThreeLibrary; merge: Merge; textures: AfterstreetTextures; models: SignModels } | null = null
    let held: Cinema2ThreeLoadedAsset[] = []
    /** Textures belong to the scene once it is built; until then, they are let go here. */
    const release = () => {
      if (setup && !scene) disposeAfterstreetTextures(setup.textures)
      held.forEach(asset => assets.release(asset)); held = []; setup = null
    }
    /** The sign models, each as its own copy; every one acquired is remembered so it can be released. */
    const loadSigns = async (library: Cinema2ThreeLibrary, quality: Parameters<typeof assets.acquire>[2]) => {
      const loaded = await Promise.allSettled(AS_SIGNS.map(sign => assets.acquire(library, afterstreetSignAssetId(sign.model), quality)))
      held = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
      const failed = loaded.find(result => result.status === 'rejected')
      if (failed || disposed) { release(); if (failed && !disposed) throw (failed as PromiseRejectedResult).reason; return null }
      const copies = await Promise.all(held.map(asset => cloneCinema2AssetScene(asset.scene)))
      return Object.fromEntries(AS_SIGNS.map((sign, i) => [sign.model, copies[i]!])) as SignModels
    }
    let scene: AfterstreetScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1, buildMs = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_AFTERSTREET_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (!bridge) release()
          if (getMusicalPerformance()?.score.presetId === AFTERSTREET_PRESET_KEY) publishMusicalPerformance(null)
        },
      },
      render: { providers: [{
        id: `${context.module.id}:block`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            const quality = execution.lightingEnvironment?.quality ?? 'high'
            void (async () => {
              try {
                const [library, { mergeGeometries }] = await Promise.all([loadCinema2ThreeLibrary(), import('three/examples/jsm/utils/BufferGeometryUtils.js')])
                if (disposed) return
                const models = await loadSigns(library, quality)
                if (!models) return
                const textures = await loadAfterstreetTextures(library, quality)
                if (disposed) disposeAfterstreetTextures(textures)
                else setup = { library, merge: mergeGeometries, textures, models }
              } catch (error) { if (!disposed) report(error) }
            })()
          }
          if (setup && !bridge) {
            const { library, merge, textures, models } = setup, root = new library.THREE.Group()
            try {
              bridge = context.resources.acquire('afterstreet:scene', 'AfterstreetBlock', gl => new Cinema2ThreeSceneBridge(gl, library, [{ asset: { id: 'afterstreet-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                environmentUrl: quality => cinema2ThreeEnvironmentRegistry.resolveUrl(CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, quality),
                modelController: {
                  attach: r => { const started = globalThis.performance.now(); scene = new AfterstreetScene(library, merge, r, textures, models); buildMs = Math.round(globalThis.performance.now() - started) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, world) => { scene?.prepareRender(renderer as import('three').WebGLRenderer, world as import('three').Scene) },
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => { value.dispose(); release() })
            } catch (error) { if (scene) { scene.dispose(); scene = null; setup = null } else release(); report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.035 + 0.025 * performance.engage })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes() + (scene?.reflectionBytes ?? 0); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.modules' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.ready === true, sceneBuildMs: buildMs, letters: scene?.letterCount ?? 0 }),
    }
  },
}
