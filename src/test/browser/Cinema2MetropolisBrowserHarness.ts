import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_METROPOLIS_MEDIA_SLOT, CINEMA2_METROPOLIS_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2MetropolisPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { AudioFeatureBus } from '../../features/musicIntelligence/AudioFeatureBus'
import { nightshiftMusicFixture } from '../support/NightshiftMusicFixture'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const track = 'metropolis-review', bpm = 128
let forced: string | null = null
let time = 0, stamp = 0, sequence = 0, playing = true, sourcePresent = true, callback: FrameRequestCallback | null = null

function publish() {
  const position = time * bpm / 60, beat = Math.floor(position), onBeat = position - beat < bpm / 60 / 30
  const base = nightshiftMusicFixture({ timeSec: time, frameId: ++sequence, trackId: track, bpm, energy: .72, bass: .6, high: .55, advanceBeatGrid: true, event: forced ? (forced as 'drop') : onBeat ? (beat % 4 === 0 ? 'downbeat' : beat % 2 ? 'snare' : 'kick') : null, eventId: forced ? 9000 + sequence : beat, eventTime: time })
  AudioFeatureBus.setFrame({ ...base, sourceId: track, trackId: track })
}
const result = Cinema2Runtime.create(canvas, {
  presetId: CINEMA2_METROPOLIS_PRESET_ID, renderQuality: new URLSearchParams(location.search).get('quality') === 'low' ? 'low' : 'high', diagnosticsEnabled: true,
  randomness: { mode: 'deterministic', seed: 'metropolis-review' }, audioIntelligenceBridge: new Cinema2AudioIntelligenceBridge(),
  requestAnimationFrame: next => { callback = next; return sequence }, cancelAnimationFrame: () => { callback = null },
  transportSource: { getState: () => ({ sourcePresent, playing, paused: false, analysisActive: playing, animationActive: true, timeSec: time, trackId: track, bpm, bpmSync: true }) },
})
if (!result.runtime) throw Error(JSON.stringify(result.error))
const runtime = result.runtime
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 })
resize(); runtime.start(); addEventListener('resize', resize)
async function step(delta = 0) {
  stamp += delta * 1000
  if (playing) time += delta
  publish()
  const next = callback
  if (!next) throw Error('Runtime stopped')
  next(stamp)
  await new Promise<void>(done => requestAnimationFrame(() => done()))
}
await step()
Object.assign(window, {
  metropolisReview: {
    async advance(seconds: number) { for (let t = 0; t < seconds - 1e-7; t += 1 / 30) await step(Math.min(1 / 30, seconds - t)) },
    async draw() { await step() },
    async force(name: string | null) { forced = name; await step() },
    async set(name: string, value: unknown) {
      const outcome = runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`metropolis-${name}`), value)
      if (!outcome.ok) throw Error(JSON.stringify(outcome.diagnostics))
      await step()
    },
    async media(url: string) {
      await runtime.getMediaSlotRuntime().replace(CINEMA2_METROPOLIS_MEDIA_SLOT, { id: 'review-media', label: 'Review media', kind: 'image', url }, { fit: 'cover' })
      await step()
    },
    async transport(value: { playing?: boolean; sourcePresent?: boolean }) { ({ playing = playing, sourcePresent = sourcePresent } = value); await step() },
    snapshot: () => ({ modules: runtime.getModuleRuntimeSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), resources: runtime.getResourceManagerSnapshot() }),
    capture: () => { callback?.(stamp); return canvas.toDataURL('image/png') },
    dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
  },
})
