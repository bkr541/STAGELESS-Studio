import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_ARC_ANGEL_MODULE_TYPE_ID } from './arcAngel/ArcAngelDomain'
import { ArcAngelPerformance } from './arcAngel/ArcAngelPerformance'
import { ArcAngelScene } from './arcAngel/ArcAngelScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'

const bodyAssets=new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)
const bodyAssetId='cinema2-arc-angel-body',wingAssetId='cinema2-arc-angel-wings'

/** Original celestial scene with an attributed supplied body and wings; the shared bridge owns rendering. */
export const cinema2ArcAngelNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_ARC_ANGEL_MODULE_TYPE_ID, version: 1,
  // Accept old saved module config without ever loading its former asset.
  validate: module => module.config?.geometry === 'original-automaton' || module.config?.asset === 'cinema2-arc-angel' ? [] : [{ code: 'ARC_ANGEL_GEOMETRY_REQUIRED', message: 'ARC ANGEL requires its celestial scene configuration.', path: '$.config.geometry' }],
  create(context) {
    const performance = new ArcAngelPerformance(i => context.randomness.sample('arc-angel-pattern-order', i))
    let disposed = false, starting = false, failed = false, reported = -1
    let library: Cinema2ThreeLibrary | null = null
    let bodyAsset:Cinema2ThreeLoadedAsset|null=null,wingAsset:Cinema2ThreeLoadedAsset|null=null
    let bridge: Cinema2ThreeSceneBridge | null = null, scene: ArcAngelScene | null = null
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const fail = (error: unknown) => { failed = true; diagnostics.push({ code: 'ARC_ANGEL_SCENE_BUILD_FAILED', path: '$.config.geometry', message: error instanceof Error ? error.message : String(error) }) }
    return {
      lifecycle: { update(update) { performance.update(update) }, dispose() { disposed = true; library = null; if(bodyAsset){bodyAssets.release(bodyAsset);bodyAsset=null} if(wingAsset){bodyAssets.release(wingAsset);wingAsset=null} } },
      render: { providers: [{ id: `${context.module.id}:celestial`, moduleId: context.module.id, intent: 'world', execute(execution) {
        if (disposed || failed) return
        if (!starting) {
          starting = true
          void loadCinema2ThreeLibrary().then(async lib => {
            if(disposed)return
            for(const id of [bodyAssetId,wingAssetId]){
              const asset=await bodyAssets.acquire(lib,id,'high')
              if(disposed){bodyAssets.release(asset);return}
              if(id===bodyAssetId)bodyAsset=asset;else wingAsset=asset
            }
            library=lib
          }).catch(error => { if (!disposed) fail(error) })
        }
        if (!bridge && library) {
          const lib = library, root = new lib.THREE.Group()
          try {
            bridge = context.resources.acquire('arc-angel:scene', 'ArcAngelThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'arc-angel-original-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
              hdr: true,
              modelController: { afterVisibility: true, attach: r => { scene = new ArcAngelScene(lib, r, bodyAsset!.scene, wingAsset!.scene) }, beforeDraw: quality => scene?.apply(performance, quality), dispose: () => scene?.dispose() },
            }), value => value.dispose())
          } catch (error) { scene?.dispose(); fail(error); return }
        }
        if (bridge) {
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .26) })
          if (bridge.ready && reported < 0) { reported = bridge.estimateGpuBytes(); context.resources.reportGpuBytes(reported) }
        }
      } }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.config.geometry' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true, geometry: 'original-automaton' }),
    }
  },
}
