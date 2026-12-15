import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Cinema2InspectorPanel } from '../../components/vyzualz/react/Cinema2InspectorPanel'
import { createCinema2DesignParentGroupModel } from '../../components/vyzualz/cinema2/parameters/Cinema2InspectorModel'
import '../../styles/typography.css'
import '../../styles.css'
import '../../styles/vyzualz.css'
import '../../styles/reactView.css'
import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_BACKROOMS_PRESET_ID, CINEMA2_BACKROOMS_PRESET_MANIFEST } from '../../components/vyzualz/cinema2/presets/Cinema2BackroomsPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { DEFAULT_MI_FRAME } from '../../features/musicIntelligence/constants'
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../support/NightshiftMusicFixture'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const reviewStep = new URLSearchParams(location.search).has('walk') ? 100 : 1000 / 30
let timestamp = 0, targetTime = 0, musicTime = 0, sequence = 0, eventId = 0, revision = 0, cached = ''
let music: Partial<NightshiftFixtureOptions> = {}, sourcePresent = false, paused = false, bpm = 120, sync = true
let published = DEFAULT_MI_FRAME
const audio = new Cinema2AudioIntelligenceBridge({
  getFrame: () => {
    if (!sourcePresent) return DEFAULT_MI_FRAME
    const key = `${revision}:${musicTime.toFixed(9)}`
    if (key !== cached) {
      published = nightshiftMusicFixture({ ...music, timeSec: musicTime, frameId: ++sequence, trackId: music.trackId ?? 'backrooms-review', advanceBeatGrid: true })
      published.rhythm = { ...published.rhythm, bpm, beatIndex: Math.floor(musicTime * bpm / 60), beatPhase: (musicTime * bpm / 60) % 1 }
      cached = key
    }
    return published
  },
  getPublicationMeta: () => ({ sequence, publishedAtMs: timestamp, publisherId: 'backrooms-review', kind: 'frame' }),
})
const create = (serializedParameterState?: string) => Cinema2Runtime.create(canvas, {
  presetId: CINEMA2_BACKROOMS_PRESET_ID, serializedParameterState, renderQuality: new URLSearchParams(location.search).get('quality') === 'low' ? 'low' : new URLSearchParams(location.search).get('quality') === 'medium' ? 'medium' : 'high', diagnosticsEnabled: true, audioIntelligenceBridge: audio,
  randomness: { mode: 'deterministic', seed: 'backrooms-android' },
  requestAnimationFrame: callback => requestAnimationFrame(() => { const previous = timestamp; timestamp = Math.min(targetTime, timestamp + reviewStep); if (sourcePresent && !paused) musicTime += (timestamp - previous) / 1000; callback(timestamp) }),
  transportSource: { getState: () => ({ sourcePresent, playing: sourcePresent && !paused, paused, analysisActive: sourcePresent, trackId: sourcePresent ? music.trackId ?? 'backrooms-review' : null, timeSec: sourcePresent ? musicTime : timestamp / 1000, animationActive: !paused, bpm, bpmSync: sync }) },
})
const first = create(); if (!first.runtime) throw new Error(String(first.error))
let runtime = first.runtime
const host = document.createElement('div')
host.id = 'backrooms-inspector'
host.style.cssText = 'position:fixed;right:0;top:0;bottom:0;width:380px;overflow:auto;background:#11191d;color:white;padding:12px;display:none;z-index:100'
document.body.append(host)
const inspector = createRoot(host)
const refresh = () => inspector.render(createElement(Cinema2InspectorPanel, { runtime, surface: 'design', sharedAudioAnalysis: false }))
refresh()
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 })
const tick = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
resize(); runtime.start(); addEventListener('resize', resize)
const api = {
  snapshot: () => ({ definitions: CINEMA2_BACKROOMS_PRESET_MANIFEST.parameters, groups: createCinema2DesignParentGroupModel(runtime.getCompiledPresetPlan(), runtime.getParameterState().getSnapshot()), live: runtime.getCompiledPresetPlan().targets.targets.filter(t => t.kind !== 'parameter').map(t => ({ entity: t.entityId, property: t.property, parameterId: t.parameterId, value: runtime.getTargetResolver().resolve(t.id).value })), runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), camera: runtime.getCameraRuntimeSnapshot().camera, mood: runtime.getMoodFrame(), resources: runtime.getResourceManagerSnapshot(), saved: runtime.getParameterState().serialize() }),
  async set(name: string, value: unknown) { const result = runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`backrooms-${name}`), value); if (!result.ok) throw new Error(JSON.stringify(result.diagnostics)); refresh(); await tick(); await tick() },
  async advance(seconds: number) { targetTime = timestamp + seconds * 1000; while (timestamp < targetTime - .01) await tick(); await tick(); await tick() },
  music(options: Partial<NightshiftFixtureOptions> & { active?: boolean }) { sourcePresent = options.active !== false; music = { ...music, ...options }; revision++ },
  event(kind: NightshiftFixtureOptions['event']) { music = { ...music, event: kind, eventId: ++eventId, eventTime: musicTime + .1 }; revision++ },
  timing(options: { paused?: boolean; bpm?: number; sync?: boolean }) { if (options.paused != null) paused = options.paused; if (options.bpm != null) bpm = options.bpm; if (options.sync != null) sync = options.sync },
  seek(time: number) { musicTime = time; revision++ },
  restart() { const saved = runtime.getParameterState().serialize(); runtime.dispose(); timestamp = targetTime = musicTime = 0; revision++; const result = create(saved); if (!result.runtime) throw new Error(String(result.error)); runtime = result.runtime; resize(); runtime.start(); refresh() },
  showInspector(show: boolean) { host.style.display = show ? 'block' : 'none'; refresh() },
  capture() { return new Promise<string>(resolve => requestAnimationFrame(() => { targetTime = timestamp; resolve(canvas.toDataURL('image/png')) })) },
  dispose() { inspector.unmount(); runtime.dispose(); return runtime.getResourceManagerSnapshot() },
}
Object.assign(window, { backroomsReview: api })
addEventListener('pagehide', () => runtime.dispose(), { once: true })
