import type * as Three from 'three'
import { cinema2TextureAssetRegistry } from '../assets/Cinema2TextureAssetManifest'
import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import type { Cinema2RenderQualityLevel } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { CINEMA2_HOLLOWKING_MODULE_TYPE_ID, HOLLOWKING_PRESET_KEY } from './hollowking/HollowkingDomain'
import { HollowkingPerformance } from './hollowking/HollowkingPerformance'
import { HollowkingScene, type HollowkingTextures } from './hollowking/HollowkingScene'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

export const CINEMA2_HOLLOWKING_MODULE_VERSION = 1

const MAPS = { barkColor: 'bark-color', barkNormal: 'bark-normal', soilColor: 'soil-color', soilNormal: 'soil-normal' } as const

/** The bark and forest floor photographs (`assets/cinema2/cinema2-hollowking-*`, CC0 from Poly Haven). The caller disposes them. */
export async function loadHollowkingTextures(library: Cinema2ThreeLibrary, quality: Cinema2RenderQualityLevel): Promise<HollowkingTextures> {
  const T = library.THREE, loader = new T.TextureLoader(), made: Three.Texture[] = []
  try {
    const entries = await Promise.all(Object.entries(MAPS).map(async ([key, name]) => {
      const record = cinema2TextureAssetRegistry.resolve(`cinema2-hollowking-${name}`, quality)
      if (!record) throw new Error(`HOLLOWKING texture ${name} is not registered.`)
      const texture = await loader.loadAsync(record.url)
      texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.anisotropy = 8
      if (name.endsWith('color')) texture.colorSpace = T.SRGBColorSpace
      made.push(texture)
      return [key, texture] as const
    }))
    return Object.fromEntries(entries) as unknown as HollowkingTextures
  } catch (error) { made.forEach(texture => texture.dispose()); throw error }
}

/** HOLLOWKING's native module: the clearing and its creature (HollowkingScene) inside the shared Three scene bridge. */
export const cinema2HollowkingNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_HOLLOWKING_MODULE_TYPE_ID, version: CINEMA2_HOLLOWKING_MODULE_VERSION,
  create(context) {
    const performance = new HollowkingPerformance()
    let library: Cinema2ThreeLibrary | null = null, textures: HollowkingTextures | null = null
    let scene: HollowkingScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null
    let starting = false, disposed = false, reported = -1
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_HOLLOWKING_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' })
    const release = () => {
      if (textures) Object.values(textures).forEach(texture => texture.dispose())
      textures = null
    }

    return {
      lifecycle: {
        update(update) { performance.update(update) },
        dispose() {
          disposed = true; performance.reset()
          if (getMusicalPerformance()?.score.presetId === HOLLOWKING_PRESET_KEY) publishMusicalPerformance(null)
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
              bridge = context.resources.acquire('hollowking:scene', 'HollowkingClearing', gl => new Cinema2ThreeSceneBridge(gl, loaded, [{ asset: { id: 'hollowking-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
                hdr: true,
                modelController: {
                  attach: parent => { scene = new HollowkingScene(loaded, parent, maps) },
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
