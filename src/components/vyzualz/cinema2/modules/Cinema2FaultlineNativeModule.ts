import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2FaultlinePerformance } from './faultline/Cinema2FaultlinePerformance'
import { Cinema2FaultlineScene } from './faultline/Cinema2FaultlineScene'
import { FAULTLINE_ROCK_ASSET_ID, faultlineRockMaterial } from './faultline/Cinema2FaultlineRock'
import { loadCinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'

export const CINEMA2_FAULTLINE_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('faultline-native')
const rockAssets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)

export const cinema2FaultlineNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_FAULTLINE_MODULE_TYPE_ID,
  version: 1,
  create(context) {
    const performance = new Cinema2FaultlinePerformance(i => context.randomness.sample('faultline-pattern-order', i))
    let setup: { library: Awaited<ReturnType<typeof loadCinema2ThreeLibrary>>; rock: Cinema2ThreeLoadedAsset } | null = null
    let content: Cinema2FaultlineScene | null = null
    let bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, revision = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({
      code: 'CINEMA2_FAULTLINE_SCENE_FAILED',
      message: error instanceof Error ? error.message : String(error), path: `module.${context.module.id}`,
    })
    const releaseRock = () => {
      if (setup) rockAssets.release(setup.rock)
      setup = null
    }
    return {
      lifecycle: {
        update: update => performance.update(update),
        dispose() { disposed = true; performance.reset(); if (!bridge) releaseRock() },
      },
      render: { providers: [{
        id: `${context.module.id}:fractured-type`, moduleId: context.module.id, intent: 'world',
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(async library => {
              const rock = await rockAssets.acquire(library, FAULTLINE_ROCK_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high')
              if (disposed) { rockAssets.release(rock); return }
              setup = { library, rock }
            }).catch(error => { if (!disposed) report(error) })
          }
          if (setup && !bridge) {
            const { library, rock } = setup, scene = new library.THREE.Group()
            try {
              const material = faultlineRockMaterial(rock)
              bridge = context.resources.acquire('faultline:scene', 'FaultlineThreeScene', gl => new Cinema2ThreeSceneBridge(gl, library, [{
                asset: { id: 'faultline-procedural', scene, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(scene) },
                node: null, preserveMaterials: true,
              }], {
                hdr: true, strictShaderPreparation: true,
                modelController: {
                  attach: root => { content = new Cinema2FaultlineScene(library, root, material) },
                  beforeDraw: quality => content?.apply(performance, quality),
                  prepareRender: (_renderer, renderedScene) => content?.prepare(renderedScene),
                  dispose: () => content?.dispose(),
                  estimateAdditionalGpuBytes: () => content?.estimateGpuBytes() ?? 0,
                },
              }), value => { try { value.dispose() } finally { releaseRock() } })
            } catch (error) { content?.dispose(); releaseRock(); report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .25) * 1.8 })
            if (content && revision !== content.rebuilds) {
              revision = content.rebuilds
              context.resources.reportGpuBytes(bridge.estimateGpuBytes())
            }
          }
        },
      }] },
      getDiagnostics: () => [
        ...diagnostics,
        ...(content?.replacementCount ? [{ code: 'CINEMA2_FAULTLINE_FONT_FALLBACK', message: `${content.replacementCount} unsupported font glyphs use the bundled ? fallback.`, path: `module.${context.module.id}.text` }] : []),
        ...(content?.truncated ? [{ code: 'CINEMA2_FAULTLINE_TEXT_TRUNCATED', message: 'FAULTLINE displays the first 64 Unicode characters.', path: `module.${context.module.id}.text` }] : []),
      ],
      inspect: () => ({ ...performance.inspect(), ...content?.inspect(), rockAssetId: FAULTLINE_ROCK_ASSET_ID, rockMaterialLoaded: setup != null, renderReady: bridge?.ready === true, loading: starting && !bridge }),
    }
  },
}
