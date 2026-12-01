import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_ARC_ANGEL_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2ArcAngelPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { DEFAULT_MI_FRAME } from '../../features/musicIntelligence/constants'
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../support/NightshiftMusicFixture'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
let timestamp = 0, targetTime = 0, musicTime = 0, sequence = 0, eventId = 0, revision = 0, cached = ''
let music: Partial<NightshiftFixtureOptions> = {}, sourcePresent = false, paused = false, bpm = 120, sync = true
let published = DEFAULT_MI_FRAME
const audio = new Cinema2AudioIntelligenceBridge({
  getFrame: () => {
    if (!sourcePresent) return DEFAULT_MI_FRAME
    const key = `${revision}:${musicTime.toFixed(9)}`
    if (key !== cached) {
      published = nightshiftMusicFixture({ ...music, timeSec: musicTime, frameId: ++sequence, trackId: music.trackId ?? 'arc-angel-review', advanceBeatGrid: true })
      published.rhythm = { ...published.rhythm, bpm, beatIndex: Math.floor(musicTime * bpm / 60), beatPhase: (musicTime * bpm / 60) % 1 }
      cached = key
    }
    return published
  },
  getPublicationMeta: () => ({ sequence, publishedAtMs: timestamp, publisherId: 'arc-angel-review', kind: 'frame' }),
})
const create = (serializedParameterState?: string) => Cinema2Runtime.create(canvas, {
  presetId: CINEMA2_ARC_ANGEL_PRESET_ID, serializedParameterState, renderQuality: new URLSearchParams(location.search).get('quality') === 'low' ? 'low' : 'high', diagnosticsEnabled: true, audioIntelligenceBridge: audio,
  randomness: { mode: 'deterministic', seed: 'original-arc-angel' },
  requestAnimationFrame: callback => requestAnimationFrame(() => { const previous = timestamp; timestamp = Math.min(targetTime, timestamp + 1000 / 30); if (sourcePresent && !paused) musicTime += (timestamp - previous) / 1000; callback(timestamp) }),
  transportSource: { getState: () => ({ sourcePresent, playing: sourcePresent && !paused, paused, analysisActive: sourcePresent, trackId: sourcePresent ? music.trackId ?? 'arc-angel-review' : null, timeSec: sourcePresent ? musicTime : timestamp / 1000, animationActive: !paused, bpm, bpmSync: sync }) },
})
const first = create(); if (!first.runtime) throw new Error(String(first.error))
let runtime = first.runtime
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 })
const tick = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
resize(); runtime.start(); addEventListener('resize', resize)
const api = {
  snapshot: () => ({ runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), camera: runtime.getCameraRuntimeSnapshot().camera, mood: runtime.getMoodFrame(), resources: runtime.getResourceManagerSnapshot(), saved: runtime.getParameterState().serialize() }),
  async set(name: string, value: unknown) { const result = runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`arc-angel-${name}`), value); if (!result.ok) throw new Error(JSON.stringify(result.diagnostics)); await tick(); await tick() },
  async advance(seconds: number) { targetTime = timestamp + seconds * 1000; while (timestamp < targetTime - .01) await tick(); await tick(); await tick() },
  music(options: Partial<NightshiftFixtureOptions> & { active?: boolean }) { sourcePresent = options.active !== false; music = { ...music, ...options }; revision++ },
  event(kind: NightshiftFixtureOptions['event']) { music = { ...music, event: kind, eventId: ++eventId, eventTime: musicTime + .1 }; revision++ },
  timing(options: { paused?: boolean; bpm?: number; sync?: boolean }) { if (options.paused != null) paused = options.paused; if (options.bpm != null) bpm = options.bpm; if (options.sync != null) sync = options.sync },
  seek(time: number) { musicTime = time; revision++ },
  restart() { const saved = runtime.getParameterState().serialize(); runtime.dispose(); timestamp = targetTime = musicTime = 0; revision++; const result = create(saved); if (!result.runtime) throw new Error(String(result.error)); runtime = result.runtime; resize(); runtime.start() },
  capture() { return new Promise<string>(resolve => requestAnimationFrame(() => { targetTime = timestamp; resolve(canvas.toDataURL('image/png')) })) },
  dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
}
Object.assign(window, { arcAngelReview: api })
addEventListener('pagehide', () => runtime.dispose(), { once: true })
