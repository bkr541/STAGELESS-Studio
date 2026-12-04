import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge';
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../support/NightshiftMusicFixture';
import { DEFAULT_MI_FRAME } from '../../features/musicIntelligence/constants';
import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime';
import { cinema2NativePresetRegistry } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry';
import { CINEMA2_HEADCASE_PRESET_ID, headcaseParameterId } from '../../components/vyzualz/cinema2/presets/Cinema2HeadcasePreset';
import type { Cinema2JsonValue } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest';
let timestamp = 0, time = 0, paused = false;
let music: Partial<NightshiftFixtureOptions> | null = null;
const bridge=new Cinema2AudioIntelligenceBridge({getPublicationMeta:()=>({sequence:Math.round(timestamp),publishedAtMs:timestamp,publisherId:"headcase-fixture",kind:"frame"}),getFrame:()=>music?nightshiftMusicFixture({...music,timeSec:time,frameId:Math.round(timestamp),trackId:"headcase-fixture",advanceBeatGrid:true}):DEFAULT_MI_FRAME});
const result = Cinema2Runtime.create(document.querySelector<HTMLCanvasElement>('#scene')!, {
    audioIntelligenceBridge:bridge,presetId: CINEMA2_HEADCASE_PRESET_ID, presetRegistry: cinema2NativePresetRegistry, renderQuality: 'high',
    requestAnimationFrame: callback => requestAnimationFrame(() => callback(timestamp)),
    transportSource: { getState: () => ({ sourcePresent: music!==null, playing: !paused, paused, analysisActive: music!==null, animationActive: !paused, trackId: music?"headcase-fixture":null, timeSec: time, bpm: 120, bpmSync: false }) },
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
        music(value: Partial<NightshiftFixtureOptions> | null){music=value;},
        async advance(steps:number){for(let i=0;i<steps;i++){time+=.1;timestamp+=100;await tick();await tick();}},
        snapshot: () => ({ modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), camera: runtime.getCameraRuntimeSnapshot(), resources: runtime.getResourceManagerSnapshot() }),
        async seek(seconds: number) { time = seconds; timestamp += 100; await tick(); await tick(); },
        async pause(value: boolean) { paused = value; timestamp += 100; await tick(); await tick(); },
        async set(name: string, value: Cinema2JsonValue) { const r = runtime.getParameterState().setPersistentValue(headcaseParameterId(name), value); timestamp += 100; await tick(); await tick(); return r; },
        dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot(); },
    } });
addEventListener('pagehide', () => runtime.dispose(), { once: true });
