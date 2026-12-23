import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_RAWR_MODULE_TYPE_ID, RAWR_BANYAN_ASSET_ID, RAWR_FOLIAGE_ASSET_ID, RAWR_PRESET_KEY, RAWR_TREX_ASSET_ID } from './rawr/RawrDomain'
import { RawrPerformance } from './rawr/RawrPerformance'
import { RawrScene } from './rawr/RawrScene'
import { cloneCinema2AssetScene } from './three/Cinema2ThreeAnimation'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_RAWR_MODULE_VERSION = 1

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry)

/** RAWR's native module: the jungle clearing and its T-Rex (RawrScene) inside the shared Three scene bridge, driven by RawrPerformance. */
export const cinema2RawrNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_RAWR_MODULE_TYPE_ID, version: CINEMA2_RAWR_MODULE_VERSION,
  create(context) {
    const performance = new RawrPerformance()
    let library: Cinema2ThreeLibrary | null = null, held: Cinema2ThreeLoadedAsset[] = []
    let dinosaur: import('three').Object3D | null = null
    let scene: RawrScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_RAWR_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const release = () => {
      dinosaur?.traverse(object => { const mesh = object as import('three').SkinnedMesh; if (mesh.isSkinnedMesh) mesh.skeleton.dispose() })
      dinosaur = null
      for (const asset of held) assets.release(asset)
      held = []
    }

    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === RAWR_PRESET_KEY) publishMusicalPerformance(null)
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
              const quality = execution.lightingEnvironment?.quality ?? 'high'
              const results = await Promise.allSettled([RAWR_TREX_ASSET_ID, RAWR_BANYAN_ASSET_ID, RAWR_FOLIAGE_ASSET_ID].map(id => assets.acquire(loaded, id, quality)))
              const got = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
              const failed = results.find(result => result.status === 'rejected')
              if (disposed || failed) {
                for (const asset of got) assets.release(asset)
                if (failed && !disposed) report((failed as PromiseRejectedResult).reason)
                return
              }
              const clone = await cloneCinema2AssetScene(got[0]!.scene)
              if (disposed) { for (const asset of got) assets.release(asset); return }
              held = got; dinosaur = clone; library = loaded
            })().catch(error => { if (!disposed) report(error) })
          }
          if (library && dinosaur && held.length === 3 && !bridge) {
            const loaded = library, trex = dinosaur, [rex, banyan, foliage] = held as [Cinema2ThreeLoadedAsset, Cinema2ThreeLoadedAsset, Cinema2ThreeLoadedAsset]
            const root = new loaded.THREE.Group()
            try {
              const clip = rex.animations[0]
              if (!clip) throw new Error('The T-Rex file has no animation.')
              bridge = context.resources.acquire('rawr:scene', 'RawrClearing', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'rawr-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: parent => { scene = new RawrScene(loaded, parent, { trex, clip, banyan: banyan.scene, foliage: foliage.scene }) },
                  beforeDraw: (quality, camera) => { if (camera) scene?.apply(performance, quality, camera.position, camera.target, performance.sway) },
                  cameraOrbitRadians: () => scene?.sway ?? 0,
                  prepareRender: (renderer, world) => { scene?.prepare(renderer, world) },
                  inspect: () => ({ triangles: scene?.triangles() ?? 0 }),
                  dispose: () => { scene?.dispose(); scene = null },
                },
              }), value => { value.dispose(); release() })
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0.25 })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene != null, triangles: scene?.triangles() ?? 0, jaw: scene?.dinosaur.jawAngle ?? 0 }),
    }
  },
}
