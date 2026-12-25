import type { Object3D } from 'three'
import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'
import { BRAIN_DRAIN_ASSET_ID, BRAIN_DRAIN_CHAMBER_ASSET_ID, BRAIN_DRAIN_HERO_SIZE, brainDrainHeroPoint, CINEMA2_BRAIN_DRAIN_MODULE_TYPE_ID } from './brainDrain/BrainDrainDomain'
import { BrainDrainPerformance } from './brainDrain/BrainDrainPerformance'
import { BrainDrainScene } from './brainDrain/BrainDrainScene'
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest'
import { cloneCinema2AssetScene } from './three/Cinema2ThreeAnimation'
import { describeCinema2LoadedModel } from './three/Cinema2ThreeAssetMetadata'
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge'

const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })

/** BRAIN DRAIN: a prepared articulated android, the activation chamber it floats in, live hoses and selective energy sources. The shared Three bridge remains the only rendering authority. */
export const cinema2BrainDrainNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_BRAIN_DRAIN_MODULE_TYPE_ID, version: 1,
  validate: module => [
    ...(module.config?.asset === BRAIN_DRAIN_ASSET_ID ? [] : [{ code: 'BRAIN_DRAIN_ASSET_REQUIRED', message: 'BRAIN DRAIN requires its prepared, attributed android.', path: '$.config.asset' }]),
    ...(module.config?.chamber === BRAIN_DRAIN_CHAMBER_ASSET_ID ? [] : [{ code: 'BRAIN_DRAIN_CHAMBER_REQUIRED', message: 'BRAIN DRAIN requires its prepared activation chamber.', path: '$.config.chamber' }]),
  ],
  create(context) {
    const performance = new BrainDrainPerformance(i => context.randomness.sample('brain-drain-pattern-order', i))
    let disposed = false, starting = false, failed = false, reported = -1
    let asset: Cinema2ThreeLoadedAsset | null = null, room: Cinema2ThreeLoadedAsset | null = null, library: Cinema2ThreeLibrary | null = null, template: Object3D | null = null
    let bridge: Cinema2ThreeSceneBridge | null = null, scene: BrainDrainScene | null = null
    let areaLightTables: { init(): void } | null = null
    const diagnostics: Cinema2ModuleDiagnostic[] = []
    const release = () => { for (const held of [asset, room]) if (held) assets.release(held); asset = room = null; template = null }
    const fail = (code: string, error: unknown) => { failed = true; diagnostics.push({ code, path: '$.config.asset', message: error instanceof Error ? error.message : String(error) }) }
    return {
      lifecycle: { update(update) { performance.update(update) }, dispose() { disposed = true; if (!bridge) release() } },
      render: { providers: [{ id: `${context.module.id}:android`, moduleId: context.module.id, intent: 'world', execute(execution) {
        if (disposed || failed) return
        if (!starting) {
          starting = true
          void (async () => {
            const acquired: Cinema2ThreeLoadedAsset[] = []
            const discard = () => { for (const held of acquired.splice(0)) assets.release(held) }
            try {
              const lib = await loadCinema2ThreeLibrary(); if (disposed) return
              areaLightTables = await lib.loadAreaLightTables(); if (disposed) return
              for (const id of [BRAIN_DRAIN_ASSET_ID, BRAIN_DRAIN_CHAMBER_ASSET_ID]) {
                acquired.push(await assets.acquire(lib, id, execution.lightingEnvironment?.quality ?? 'high'))
                if (disposed) { discard(); return }
              }
              const cloned = await cloneCinema2AssetScene(acquired[0]!.scene)
              if (disposed) { cloned.traverse(o => { const mesh = o as import('three').SkinnedMesh; if (mesh.isSkinnedMesh) mesh.skeleton.dispose() }); discard(); return }
              ;[asset, room] = acquired.splice(0) as [Cinema2ThreeLoadedAsset, Cinema2ThreeLoadedAsset]; template = cloned; library = lib
            } catch (error) { discard(); if (!disposed) fail('BRAIN_DRAIN_ASSET_LOAD_FAILED', error) }
          })()
        }
        if (!bridge && asset && room && template && library) {
          const lib = library, android = template, chamber = room.scene, root = new lib.THREE.Group()
          try {
            bridge = context.resources.acquire('brain-drain:scene', 'BrainDrainThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: { id: 'brain-drain-world', scene: root, animations: [], triangleCount: 0, gpuBytes: 0, metadata: describeCinema2LoadedModel(root) }, node: null, preserveMaterials: true }], {
              hdr: true,
              areaLightTables,
              panels: [
                { position: [-3,4,4], target: [0,.7,0], width: 2.6, height: 6, color: [.97,.99,1], intensity: 1.1 },
                { position: [3,1,3], target: [0,.5,0], width: 1.2, height: 5, color: [.72,.80,.84], intensity: .45 },
                { position: [0,3,-2], target: [0,.5,0], width: 3, height: 4, color: [57/255,1,20/255], intensity: 2.5 },
              // The studio strips are laid out around the android, so they grow and move out with it.
              ].map(panel => ({ ...panel, position: [...brainDrainHeroPoint(...panel.position as [number,number,number])] as [number,number,number], target: [...brainDrainHeroPoint(...panel.target as [number,number,number])] as [number,number,number], width: panel.width * BRAIN_DRAIN_HERO_SIZE, height: panel.height * BRAIN_DRAIN_HERO_SIZE, color: panel.color as [number,number,number] })),
              modelController: { afterVisibility: true, attach: r => { scene = new BrainDrainScene(lib, r, android, chamber.clone(true)) }, beforeDraw: quality => scene?.apply(performance, quality), dispose: () => scene?.dispose() },
            }), value => { value.dispose(); release() })
          } catch (error) { scene?.dispose(); release(); fail('BRAIN_DRAIN_SCENE_BUILD_FAILED', error); return }
        }
        if (bridge) {
          bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: performance.n('reflection', .35), panelIntensity: performance.n('rim-light', .55) * (1 - .96 * (performance.response.silence ?? 0)) })
          if (bridge.ready && reported < 0) { reported = bridge.estimateGpuBytes(); context.resources.reportGpuBytes(reported) }
        }
      } }] },
      getDiagnostics: () => [...diagnostics, ...(bridge?.getDiagnostics().map(d => ({ ...d, path: '$.config.asset' })) ?? [])],
      inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), renderReady: bridge?.ready === true, asset: asset?.id ?? null }),
    }
  },
}
