import type { Cinema2ModuleDiagnostic, Cinema2ModuleInstance, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { CINEMA2_WORD_SALAD_MODULE_TYPE_ID } from './wordSalad/WordSaladGeometry'
import { loadWordSaladFonts, type WordSaladFonts } from './wordSalad/WordSaladTypography'
import { WordSaladScene } from './wordSalad/WordSaladScene'
import { WordSaladPerformance } from './wordSalad/WordSaladPerformance'

export const cinema2WordSaladNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_WORD_SALAD_MODULE_TYPE_ID, version: 1,
  create(context) {
    const performance = new WordSaladPerformance(i => context.randomness.sample('word-salad-pattern-order', i))
    let library: Cinema2ThreeLibrary | null = null, fonts: WordSaladFonts | null = null
    let scene: WordSaladScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_WORD_SALAD_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const instance: Cinema2ModuleInstance & { inspect(): unknown } = {
      lifecycle: { update: update => performance.update(update), dispose() { disposed = true; performance.reset() } },
      render: { providers: [{ id: `${context.module.id}:typography`, moduleId: context.module.id, intent: 'world', execute(execution) {
        if (disposed || diagnostics.length) return
        if (!starting) {
          starting = true
          void Promise.all([loadCinema2ThreeLibrary(), loadWordSaladFonts()]).then(([lib, loaded]) => {
            if (!disposed) { library = lib; fonts = loaded }
          }).catch(error => { if (!disposed) report(error) })
        }
        if (library && fonts && !bridge) {
          const lib = library, loaded = fonts, root = new lib.THREE.Group()
          try {
            bridge = context.resources.acquire('word-salad:scene', 'WordSaladThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{
              asset: { id: 'word-salad-procedural', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) },
              node: null, preserveMaterials: true,
            }], { hdr: true, strictShaderPreparation: true, modelController: {
              afterVisibility: true,
              attach: target => { scene = new WordSaladScene(lib, target, loaded) },
              beforeDraw: quality => scene?.apply(performance, quality),
              dispose: () => scene?.dispose(),
            } }), value => value.dispose())
          } catch (error) { scene?.dispose(); report(error); return }
        }
        if (bridge) {
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0 })
          const bytes = scene?.estimateGpuBytes() ?? 0
          if (bytes !== reported) { context.resources.reportGpuBytes(bytes); reported = bytes }
        }
      } }] },
      getDiagnostics: () => [...diagnostics, ...(performance.lines.length && performance.textError ? [{
        code: 'CINEMA2_WORD_SALAD_TEXT', message: performance.textError, path: '$.parameters.word-salad-text',
      }] : [])],
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true }),
    }
    return instance
  },
}
