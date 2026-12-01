import type { Object3D } from 'three'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_ROBOTIC_BIRTH_ASSET_ID, CINEMA2_ROBOTIC_BIRTH_MODULE_TYPE_ID } from './roboticBirth/RoboticBirthDomain'
import { RoboticBirthPerformance } from './roboticBirth/RoboticBirthPerformance'
import { RoboticBirthScene } from './roboticBirth/RoboticBirthScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })

/** ROBOTIC BIRTH: the shipped prosthetic hand (twice) around a procedural core. The shared Three bridge remains the only rendering authority. */
export const cinema2RoboticBirthNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_ROBOTIC_BIRTH_MODULE_TYPE_ID, version: 1,
  validate: module => module.config?.asset === CINEMA2_ROBOTIC_BIRTH_ASSET_ID
    ? []
    : [{ code: 'ROBOTIC_BIRTH_ASSET_REQUIRED', message: 'ROBOTIC BIRTH requires its shipped hand model.', path: '$.config.asset' }],
  create(context) {
    const performance = new RoboticBirthPerformance()
    let disposed = false, starting = false, failed = false, reported = -1
    let asset: Cinema2ThreeLoadedAsset | null = null, library: Cinema2ThreeLibrary | null = null, template: Object3D | null = null
    let bridge: Cinema2ThreeSceneBridge | null = null, scene: RoboticBirthScene | null = null
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const release = () => { if (asset) { assets.release(asset); asset = null } template = null }
    const fail = (code: string, error: unknown) => { failed = true; diagnostics.push({ code, path: '$.config.asset', message: error instanceof Error ? error.message : String(error) }) }
    return {
      lifecycle: { update(update) { performance.update(update) }, dispose() { disposed = true; if (!bridge) release() } },
      render: { providers: [{ id: `${context.module.id}:hands`, moduleId: context.module.id, intent: 'world', execute(execution) {
        if (disposed || failed) return
        if (!starting) {
          starting = true
          void (async () => {
            let acquired: Cinema2ThreeLoadedAsset | null = null
            try {
              const lib = await loadCinema2ThreeLibrary(); if (disposed) return
              acquired = await assets.acquire(lib, CINEMA2_ROBOTIC_BIRTH_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high')
              if (disposed) { assets.release(acquired); return }
              asset = acquired; template = acquired.scene; library = lib; acquired = null
            } catch (error) { if (acquired) assets.release(acquired); if (!disposed) fail('ROBOTIC_BIRTH_ASSET_LOAD_FAILED', error) }
          })()
        }
        if (!bridge && asset && template && library) {
          const lib = library, hand = template, root = new lib.THREE.Group()
          try {
            bridge = context.resources.acquire('robotic-birth:scene', 'RoboticBirthThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'robotic-birth-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
              hdr: true,
              modelController: { afterVisibility: true, attach: r => { scene = new RoboticBirthScene(lib, r, hand) }, beforeDraw: quality => scene?.apply(performance, quality), dispose: () => scene?.dispose() },
            }), value => { value.dispose(); release() })
          } catch (error) { scene?.dispose(); release(); fail('ROBOTIC_BIRTH_SCENE_BUILD_FAILED', error); return }
        }
        if (bridge) {
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .8) })
          if (bridge.ready && reported < 0) { reported = bridge.estimateGpuBytes(); context.resources.reportGpuBytes(reported) }
        }
      } }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.config.asset' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true, asset: asset?.id ?? null }),
    }
  },
}
