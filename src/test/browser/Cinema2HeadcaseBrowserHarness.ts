import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime';
import { cinema2NativePresetRegistry } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry';
import { CINEMA2_HEADCASE_PRESET_ID, headcaseParameterId } from '../../components/vyzualz/cinema2/presets/Cinema2HeadcasePreset';
import type { Cinema2JsonValue } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest';
let timestamp = 0, time = 0, paused = false;
const result = Cinema2Runtime.create(document.querySelector<HTMLCanvasElement>('#scene')!, {
    presetId: CINEMA2_HEADCASE_PRESET_ID, presetRegistry: cinema2NativePresetRegistry, renderQuality: 'high',
    requestAnimationFrame: callback => requestAnimationFrame(() => callback(timestamp)),
    transportSource: { getState: () => ({ sourcePresent: false, playing: !paused, paused, analysisActive: false, animationActive: !paused, trackId: null, timeSec: time, bpm: 120, bpmSync: false }) },
});
if (!result.runtime)
    throw Error(`headcase initialization failed: ${result.error}`);
const runtime = result.runtime;
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 });
resize();
addEventListener('resize', resize);
runtime.start();
const tick = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
Object.assign(globalThis, { headcaseReview: {
        snapshot: () => ({ modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), camera: runtime.getCameraRuntimeSnapshot(), resources: runtime.getResourceManagerSnapshot() }),
        async seek(seconds: number) { time = seconds; timestamp += 100; await tick(); await tick(); },
        async pause(value: boolean) { paused = value; timestamp += 100; await tick(); await tick(); },
        async set(name: string, value: Cinema2JsonValue) { const r = runtime.getParameterState().setPersistentValue(headcaseParameterId(name), value); timestamp += 100; await tick(); await tick(); return r; },
        dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot(); },
    } });
addEventListener('pagehide', () => runtime.dispose(), { once: true });
