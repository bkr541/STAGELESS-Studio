import type { Cinema2ModuleDiagnostic, Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts';
import { HAUMEA_ASSET_ID, HAUMEA_MODULE_TYPE_ID } from './haumea/HaumeaDomain';
import { HaumeaPerformance } from './haumea/HaumeaPerformance';
import { HaumeaScene } from './haumea/HaumeaScene';
import { Cinema2ThreeAssetCache, type Cinema2ThreeLoadedAsset } from './three/Cinema2ThreeAssetCache';
import { cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetManifest';
import { loadCinema2ThreeLibrary, type Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary';
import { Cinema2ThreeSceneBridge, CINEMA2_THREE_DEFAULT_OVERRIDES } from './three/Cinema2ThreeSceneBridge';
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 });
/** The original Haumea GLB, rendered exclusively by Cinema's shared Three bridge. */
export const cinema2HaumeaNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
    typeId: HAUMEA_MODULE_TYPE_ID, version: 1,
    create(context) {
        const performance = new HaumeaPerformance(i => context.randomness.sample('haumea-pattern-order', i));
        let library: Cinema2ThreeLibrary | null = null, asset: Cinema2ThreeLoadedAsset | null = null;
        let scene: HaumeaScene | null = null, bridge: Cinema2ThreeSceneBridge | null = null;
        let starting = false, disposed = false, reported = -1;
        const diagnostics: Cinema2ModuleDiagnostic[] = [];
        const release = () => { if (asset) {
            assets.release(asset);
            asset = null;
        } };
        const report = (error: unknown) => diagnostics.push({ code: 'CINEMA2_HAUMEA_FAILED', message: error instanceof Error ? error.message : String(error), path: '$.modules' });
        return {
            lifecycle: { update(update) { performance.update(update); }, dispose() { disposed = true; if (!bridge)
                    release(); } },
            render: { providers: [{ id: `${context.module.id}:system`, moduleId: context.module.id, intent: 'world' as const, execute(execution) {
                            if (disposed || diagnostics.length)
                                return;
                            if (!starting) {
                                starting = true;
                                void (async () => {
                                    let acquired: Cinema2ThreeLoadedAsset | null = null;
                                    try {
                                        const lib = await loadCinema2ThreeLibrary();
                                        if (disposed)
                                            return;
                                        acquired = await assets.acquire(lib, HAUMEA_ASSET_ID, execution.lightingEnvironment?.quality ?? 'high');
                                        if (disposed) {
                                            assets.release(acquired);
                                            return;
                                        }
                                        asset = acquired;
                                        library = lib;
                                        acquired = null;
                                    }
                                    catch (error) {
                                        if (acquired)
                                            assets.release(acquired);
                                        if (!disposed)
                                            report(error);
                                    }
                                })();
                            }
                            if (library && asset && !bridge) {
                                const lib = library, source = asset;
                                try {
                                    scene = new HaumeaScene(lib);
                                    bridge = context.resources.acquire('haumea:scene', 'HaumeaThreeScene', gl => new Cinema2ThreeSceneBridge(gl, lib, [{ asset: source, node: null, preserveMaterials: true }], {
                                        hdr: true,
                                        modelController: { afterVisibility: true, attach: (root, _user, clips) => scene?.attach(root, clips), detach: root => scene?.detach(root), beforeDraw: quality => scene?.apply(performance, quality), dispose: () => scene?.dispose() },
                                    }), value => { value.dispose(); release(); });
                                }
                                catch (error) {
                                    scene?.dispose();
                                    release();
                                    report(error);
                                    return;
                                }
                            }
                            if (bridge) {
                                bridge.draw(execution, { ...CINEMA2_THREE_DEFAULT_OVERRIDES, environmentIntensity: 0 });
                                if (bridge.ready) {
                                    const bytes = bridge.estimateGpuBytes() + (scene?.estimateGpuBytes() ?? 0);
                                    if (bytes !== reported) {
                                        reported = bytes;
                                        context.resources.reportGpuBytes(bytes);
                                    }
                                }
                            }
                        } }] },
            getDiagnostics: () => diagnostics,
            inspect: () => ({ ...performance.inspect(), ...scene?.inspect(), state: bridge?.ready ? 'ready' : 'loading', renderReady: bridge?.ready === true }),
        };
    },
};
