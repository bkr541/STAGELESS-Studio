import { useModelEditorStore } from '../../../../features/models/state/modelEditorStore'
import { Cinema2TypedModelContent } from '../model/Cinema2TypedModelContent'
import { Cinema2UserModelSlot } from '../model/Cinema2UserModelSlot'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition, Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts'
import { CINEMA2_GRAVITY_FIELD_MODULE_TYPE_ID } from './gravityField/GravityFieldDomain'
import { GravityFieldPerformance } from './gravityField/GravityFieldPerformance'
import { parseGravityLightningClip, type GravityLightningClip } from './gravityField/GravityFieldLightning'
import { GravityFieldScene } from './gravityField/GravityFieldScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry, CINEMA2_STAGELESS_LOGO_ASSET_ID } from './three/Cinema2ThreeAssetManifest'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })

/** GRAVITY FIELD: the user's model (the shipped logo until they pick one) in suspended metal and obsidian fragments. The shared Three bridge is the only renderer. */
export const cinema2GravityFieldNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_GRAVITY_FIELD_MODULE_TYPE_ID, version: 1,
  create(context) {
    const performance = new GravityFieldPerformance(i => context.randomness.sample('gravity-field-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, logo: Cinema2ThreeLoadedAsset | null = null
    let scene: GravityFieldScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null, slot: Cinema2UserModelSlot | null = null
    let lightning:GravityLightningClip|null=null
    const loading=new AbortController()
    let starting = false, disposed = false, reported = -1
    // The model slot or typed 3D text, never both; typed text hides the slot, so a model that finishes loading late never replaces it.
    let content: Cinema2TypedModelContent | null = null, latest: Cinema2ModuleUpdateContext | null = null
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const releaseLogo = () => { if (logo) { assets.release(logo); logo = null } }
    const report = (code: string, error: unknown) => diagnostics.push({ code, message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const unsubscribeLibrary = useModelEditorStore.subscribe((next, previous) => { if (next.libraryRevision !== previous.libraryRevision) slot?.revalidate() })
    return {
      lifecycle: { update(update) { latest = update; performance.update(update); content?.update(update.frame, update.parameters) }, dispose() { disposed = true; loading.abort();lightning=null;unsubscribeLibrary(); slot?.stop(); if (!bridge) releaseLogo() } },
      render: { providers: [{ id: `${context.module.id}:field`, moduleId: context.module.id, intent: 'world' as const, execute(execution) {
        if (disposed || diagnostics.length) return
        if (!starting) {
          starting = true
          void (async () => {
            let acquired: Cinema2ThreeLoadedAsset | null = null
            try {
              const [lib,clip] = await Promise.all([loadCinema2ThreeLibrary(),fetch('/cinema2/geometry/gravity-field-lightning.bin',{signal:loading.signal}).then(async response=>{if(!response.ok)throw new Error(`Lightning arcs failed to load: ${response.status}`);return parseGravityLightningClip(await response.arrayBuffer())})]); if (disposed) return
              lightning=clip
              acquired = await assets.acquire(lib, CINEMA2_STAGELESS_LOGO_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high')
              if (disposed) { assets.release(acquired); return }
              logo = acquired; library = lib; acquired = null
            } catch (error) { if (acquired) assets.release(acquired); if (!disposed) report('CINEMA2_GRAVITY_FIELD_FAILED', error) }
          })()
        }
        if (library && logo && lightning && !bridge) {
          const lib = library, root = new lib.THREE.Group(), defaultAsset = logo
          try {
            bridge = context.resources.acquire('gravity-field:scene', 'GravityFieldThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'gravity-field-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
              hdr: true,
              modelController: { afterVisibility: true, attach: (r, user) => { if (user) scene?.attachModel(r); else scene = new GravityFieldScene(lib, r, lightning!) }, detach: r => scene?.detachModel(r), beforeDraw: (quality,camera) => scene?.apply(performance, quality,camera), prepareRender:(renderer,world)=>scene?.prepareRender(renderer,world), dispose: () => scene?.dispose() },
            }), value => { value.dispose(); content?.dispose(); content = null; slot?.dispose(); slot = null; releaseLogo() })
            const show = (asset: Cinema2ThreeLoadedAsset | null) => bridge?.replaceUserModel(asset ? { asset, node: null, preserveMaterials: true, userModel: true } : null)
            const models = slot = new Cinema2UserModelSlot(lib, asset => { if (!content?.textActive) show(asset) }, undefined, undefined, defaultAsset)
            content = new Cinema2TypedModelContent(lib, { selectModel: (binding, reselect) => models.select(binding, reselect), showText: show })
            if (latest) content.update(latest.frame, latest.parameters)
          } catch (error) { scene?.dispose(); report('CINEMA2_GRAVITY_FIELD_SCENE_BUILD_FAILED', error); return }
        }
        if (bridge) {
          bridge.setUserModelPresentation(performance.text('material-mode', 'original'))
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .25) })
          if (bridge.ready) { const bytes = bridge.estimateGpuBytes() + (scene?.estimateGpuBytes() ?? 0); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
        }
      } }] },
      getDiagnostics: () => { const snapshot = slot?.getSnapshot(); return snapshot && snapshot.status !== 'ready' ? [...diagnostics, { code: `CINEMA2_USER_MODEL_${snapshot.status.toUpperCase()}`, path: `module.${context.module.id}.userModel`, message: snapshot.message ?? 'Loading the pinned private model…' }] : diagnostics },
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true, userModel: slot?.getSnapshot(), userModelMaterials: bridge?.inspectUserModelMaterials() }),
    }
  },
}
