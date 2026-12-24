import { useModelEditorStore } from '../../../../features/models/state/modelEditorStore'
import { Cinema2UserModelSlot } from '../model/Cinema2UserModelSlot'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry, CINEMA2_STAGELESS_LOGO_ASSET_ID } from './three/Cinema2ThreeAssetManifest'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { CINEMA2_TYPEPOP_MODULE_TYPE_ID, TYPEPOP_PRESET_KEY } from './typepop/TypepopDomain'
import { TypepopPerformance } from './typepop/TypepopPerformance'
import { TypepopScene } from './typepop/TypepopScene'
import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })

export const CINEMA2_TYPEPOP_MODULE_VERSION = 1

/**
 * TYPEPOP: a wall of deeply extruded blocks that push toward the lens with the music. The blocks are the typed words, or a block cut to the outline of the
 * user's model, with the model itself standing in relief in the middle. The shared Three bridge is the only renderer.
 */
export const cinema2TypepopNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_TYPEPOP_MODULE_TYPE_ID, version: CINEMA2_TYPEPOP_MODULE_VERSION,
  create(context) {
    const performance = new TypepopPerformance(i => context.randomness.sample('typepop-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, logo: Cinema2ThreeLoadedAsset | null = null
    let scene: TypepopScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null, slot: Cinema2UserModelSlot | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const releaseLogo = () => { if (logo) { assets.release(logo); logo = null } }
    const report = (code: string, error: unknown) => diagnostics.push({ code, message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const unsubscribeLibrary = useModelEditorStore.subscribe((next, previous) => { if (next.libraryRevision !== previous.libraryRevision) slot?.revalidate() })
    const selectModel = () => { if (performance.content.kind === 'model') slot?.select(performance.content.binding) }
    return {
      lifecycle: {
        update(update) { performance.update(update); selectModel() },
        dispose() {
          disposed = true; unsubscribeLibrary(); slot?.stop()
          if (getMusicalPerformance()?.score.presetId === TYPEPOP_PRESET_KEY) publishMusicalPerformance(null)
          if (!bridge) releaseLogo()
        },
      },
      render: { providers: [{ id: `${context.module.id}:wall`, moduleId: context.module.id, intent: 'world' as const, execute(execution) {
        if (disposed || diagnostics.length) return
        if (!starting) {
          starting = true
          void (async () => {
            let acquired: Cinema2ThreeLoadedAsset | null = null
            try {
              const lib = await loadCinema2ThreeLibrary(); if (disposed) return
              acquired = await assets.acquire(lib, CINEMA2_STAGELESS_LOGO_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high')
              if (disposed) { assets.release(acquired); return }
              logo = acquired; library = lib; acquired = null
            } catch (error) { if (acquired) assets.release(acquired); if (!disposed) report('CINEMA2_TYPEPOP_FAILED', error) }
          })()
        }
        if (library && logo && !bridge) {
          const lib = library, root = new lib.THREE.Group(), defaultAsset = logo
          try {
            bridge = context.resources.acquire('typepop:scene', 'TypepopThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'typepop-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
              hdr: true,
              modelController: { afterVisibility: true, attach: (r, user) => { if (user) scene?.attachModel(r); else scene = new TypepopScene(lib, r) }, detach: r => scene?.detachModel(r), beforeDraw: (_quality, camera) => scene?.apply(performance, camera), dispose: () => scene?.dispose() },
            }), value => { value.dispose(); slot?.dispose(); slot = null; releaseLogo() })
            slot = new Cinema2UserModelSlot(lib, asset => bridge?.replaceUserModel(asset ? { asset, node: null, preserveMaterials: true, userModel: true } : null), undefined, undefined, defaultAsset)
            selectModel()
          } catch (error) { scene?.dispose(); report('CINEMA2_TYPEPOP_SCENE_BUILD_FAILED', error); return }
        }
        if (bridge) {
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: .5 })
          if (bridge.ready) { const bytes = bridge.estimateGpuBytes(); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
        }
      } }] },
      getDiagnostics: () => {
        const snapshot = slot?.getSnapshot()
        return snapshot && snapshot.status !== 'ready' && performance.content.kind === 'model'
          ? [...diagnostics, { code: `CINEMA2_USER_MODEL_${snapshot.status.toUpperCase()}`, path: `module.${context.module.id}.userModel`, message: snapshot.message ?? 'Loading the pinned private model…' }] : diagnostics
      },
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true, userModel: slot?.getSnapshot() }),
    }
  },
}
