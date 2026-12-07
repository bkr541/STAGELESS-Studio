import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2FaultlinePerformance } from './faultline/Cinema2FaultlinePerformance'
import { Cinema2FaultlineScene } from './faultline/Cinema2FaultlineScene'
import { FAULTLINE_SURFACE_ASSET_ID, faultlineSurfaceMaterial } from './faultline/Cinema2FaultlineSurface'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { loadCinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'

const surfaceAssets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)
export const CINEMA2_FAULTLINE_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('faultline-native')

export const cinema2FaultlineNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_FAULTLINE_MODULE_TYPE_ID,
  version: 1,
  create(context) {
    const performance = new Cinema2FaultlinePerformance(i => context.randomness.sample('faultline-pattern-order', i))
    let setup: {library:Awaited<ReturnType<typeof loadCinema2ThreeLibrary>>;asset:Cinema2ThreeLoadedAsset} | null = null
    let content: Cinema2FaultlineScene | null = null
    let bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, revision = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({
      code: 'CINEMA2_FAULTLINE_SCENE_FAILED',
      message: error instanceof Error ? error.message : String(error), path: `module.${context.module.id}`,
    })
    const releaseSurface=()=>{if(setup)surfaceAssets.release(setup.asset);setup=null}
    return {
      lifecycle: {
        update: update => performance.update(update),
        dispose() { disposed = true; performance.reset(); if(!bridge)releaseSurface() },
      },
      render: { providers: [{
        id: `${context.module.id}:fractured-type`, moduleId: context.module.id, intent: 'world',
        execute(execution) {
          if (disposed || diagnostics.length) return
          if (!starting) {
            starting = true
            void loadCinema2ThreeLibrary().then(async library => {
              const asset=await surfaceAssets.acquire(library,FAULTLINE_SURFACE_ASSET_ID,execution.lightingEnvironment?.quality??'high')
              if(disposed){surfaceAssets.release(asset);return}
              setup = {library,asset}
            }).catch(error => { if (!disposed) report(error) })
          }
          if (setup && !bridge) {
            const {library,asset} = setup, scene = new library.THREE.Group()
            try {
              const surface=faultlineSurfaceMaterial(asset)
              bridge = context.resources.acquire('faultline:scene', 'FaultlineThreeScene', gl => new Cinema2ThreeSceneBridge(gl, library, [{
                asset: { id: 'faultline-procedural', scene, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(scene) },
                node: null, preserveMaterials: true,
              }], {
                hdr: true, strictShaderPreparation: true,
                modelController: {
                  attach: root => { content = new Cinema2FaultlineScene(library, root, surface) },
                  beforeDraw: quality => content?.apply(performance, quality),
                  prepareRender: (_renderer, renderedScene) => content?.prepare(renderedScene),
                  dispose: () => content?.dispose(),
                  estimateAdditionalGpuBytes: () => (content?.estimateGpuBytes() ?? 0)+(setup?.asset.gpuBytes??0),
                },
              }), value => {try{value.dispose()}finally{releaseSurface()}})
            } catch (error) { content?.dispose(); releaseSurface(); report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .12) * 1.8 })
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
      inspect: () => ({ ...performance.inspect(), ...content?.inspect(), materialMode: 'procedural-graphite', environmentSurfaceAssetId:FAULTLINE_SURFACE_ASSET_ID,surfaceMaterialLoaded:setup!=null,requiredAssetIds:[FAULTLINE_SURFACE_ASSET_ID], renderReady: bridge?.ready === true, loading: starting && !bridge }),
    }
  },
}
