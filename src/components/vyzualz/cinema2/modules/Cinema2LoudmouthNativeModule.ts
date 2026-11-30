import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2MediaSlotRuntime } from '../media/Cinema2MediaSlotRuntime'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { OverdrivePool, CINEMA2_ACOUSTIC_POOL_SLOTS } from './Cinema2OverdriveNativeModule'
import { LoudmouthPerformance } from './loudmouth/LoudmouthPerformance'
import { LoudmouthScene } from './loudmouth/LoudmouthScene'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'

type ReflectorClass = typeof import('three/examples/jsm/objects/Reflector.js')['Reflector']
type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
export const CINEMA2_LOUDMOUTH_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('loudmouth-native')
export const cinema2LoudmouthNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_LOUDMOUTH_MODULE_TYPE_ID, version: 1,
  create(context) {
    const performance = new LoudmouthPerformance(i => context.randomness.sample('loudmouth-pattern-order', i))
    const pool = context.mediaPoolSource ? context.resources.acquire('loudmouth:pool', 'AcousticMediaPool', gl => new OverdrivePool(context.mediaPoolSource!, new Cinema2MediaSlotRuntime(gl, CINEMA2_ACOUSTIC_POOL_SLOTS)), p => p.dispose()) : null
    let setup: { library: Cinema2ThreeLibrary; merge: Merge; Reflector: ReflectorClass } | null = null, scene: LoudmouthScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, aspect = 16 / 9, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_LOUDMOUTH_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    return {
      lifecycle: {
        update(update) { performance.update(update); const p = performance.poolFrame; pool?.update(p.identity, p.event, p.reset, p.paused, performance.look.mode === 'pool' || performance.look.mode === 'auto') },
        dispose() { disposed = true; performance.reset() },
      },
      render: { providers: [{
        id: `${context.module.id}:wall`, moduleId: context.module.id, intent: 'world' as const,
        execute(execution) {
          if (disposed || diagnostics.length) return
          aspect = execution.camera?.aspect ?? execution.width / Math.max(1, execution.height)
          if (!starting) { starting = true; void Promise.all([loadCinema2ThreeLibrary(), import('three/examples/jsm/utils/BufferGeometryUtils.js'), import('three/examples/jsm/objects/Reflector.js')]).then(([library, { mergeGeometries }, { Reflector }]) => { if (!disposed) setup = { library, merge: mergeGeometries, Reflector } }).catch(error => { if (!disposed) report(error) }) }
          if (setup && !bridge) {
            const { library, merge, Reflector } = setup, root = new library.THREE.Group()
            try {
              bridge = context.resources.acquire('loudmouth:scene', 'LoudmouthSoundWall', gl => new Cinema2ThreeSceneBridge(gl, library, [{ asset: { id: 'loudmouth-geometry', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true, modelController: {
                  attach: r => { scene = new LoudmouthScene(library, merge, r, Reflector) },
                  beforeDraw: quality => { const look = performance.look, direct = context.media.get('coreMedia'), usePool = look.mode === 'pool' || (look.mode === 'auto' && context.mediaPoolSource?.getSelection() != null), media = usePool ? pool?.resource ?? null : direct; scene?.apply({ ...look, mode: look.mode === 'auto' ? media ? 'media' : 'procedural' : look.mode }, media, quality, aspect) },
                  estimateAdditionalGpuBytes: () => scene?.estimateAdditionalGpuBytes() ?? 0,
                  dispose: () => scene?.dispose(),
                },
              }), value => value.dispose())
            } catch (error) { scene?.dispose(); scene = null; report(error); return }
          }
          if (bridge) {
            const look = performance.look
            bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: .36 * look.reflection * look.intensity * (look.pattern === 'negative-space' ? .45 : 1) })
            if (bridge.ready) { const bytes = bridge.estimateGpuBytes() + (pool?.resource ? pool.resource.width * pool.resource.height * 4 : 0); if (bytes !== reported) { reported = bytes; context.resources.reportGpuBytes(bytes) } }
          }
        },
      }] },
      getDiagnostics: () => diagnostics,
      inspect: () => ({ ...performance.inspect(), renderReady: bridge?.ready === true && scene?.speakersReady === true, userMedia: context.media.get('coreMedia') != null, poolReady: pool?.resource != null }),
    }
  },
}
