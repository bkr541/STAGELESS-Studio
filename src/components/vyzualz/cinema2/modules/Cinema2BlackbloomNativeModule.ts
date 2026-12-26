import type * as Three from 'three'
import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import { BLACKBLOOM_PRESET_KEY, CINEMA2_BLACKBLOOM_MODULE_TYPE_ID } from './blackbloom/BlackbloomDomain'
import { BlackbloomPerformance } from './blackbloom/BlackbloomPerformance'
import { BlackbloomScene } from './blackbloom/BlackbloomScene'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
// The clearing shares HOLLOWKING's bark and forest floor photographs, so BLACKBLOOM ships no textures of its own.
import { loadHollowkingTextures } from './Cinema2HollowkingNativeModule'
import type { HollowkingTextures } from './hollowking/HollowkingScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_BLACKBLOOM_MODULE_VERSION = 1

/** BLACKBLOOM's native module: the clearing and its flower (BlackbloomScene) inside the shared Three scene bridge. */
export const cinema2BlackbloomNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_BLACKBLOOM_MODULE_TYPE_ID, version: CINEMA2_BLACKBLOOM_MODULE_VERSION,
  create(context) {
    const performance = new BlackbloomPerformance()
    let library: Cinema2ThreeLibrary | null = null, textures: HollowkingTextures | null = null
    let scene: BlackbloomScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_BLACKBLOOM_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const release = () => {
      if (textures) Object.values(textures).forEach(texture => texture.dispose())
      textures = null
    }

    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === BLACKBLOOM_PRESET_KEY) publishMusicalPerformance(null)
          // With a bridge, its own disposal releases what the scene still draws from.
          if (!bridge) release()
        },
      },
      render: { providers: [{
        id: `${context.module.id}:clearing`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void (async () => {
              const loaded = await loadCinema2ThreeLibrary()
              const got = await loadHollowkingTextures(loaded, execution.lightingEnvironment?.quality ?? 'high')
              if (disposed) { Object.values(got).forEach(texture => texture.dispose()); return }
              textures = got; library = loaded
            })().catch(error => { if (!disposed) report(error) })
          }
          if (library && textures && !bridge) {
            const loaded = library, maps = textures
            const root = new loaded.THREE.Group()
            try {
              bridge = context.resources.acquire('blackbloom:scene', 'BlackbloomClearing', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'blackbloom-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: parent => { scene = new BlackbloomScene(loaded, parent, maps) },
                  beforeDraw: quality => { scene?.apply(performance, quality) },
                  prepareRender: (renderer, world) => { scene?.prepare(renderer, world) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => { value.dispose(); release() })
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.1 })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene != null, triangles: scene?.triangles() ?? 0 }),
    }
  },
}
