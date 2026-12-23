import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_RAWR_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2RawrPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { AudioFeatureBus } from '../../features/musicIntelligence/AudioFeatureBus'
import { nightshiftMusicFixture } from '../support/NightshiftMusicFixture'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const track = 'rawr-review', bpm = 128
let time = 0, stamp = 0, sequence = 0, playing = true, sourcePresent = true, callback: FrameRequestCallback | null = null
// Review music: a steady kick/snare/downbeat grid and one analyzed drop that the review script places ahead of time.
const review = { energy: 0.72, bass: 0.6, high: 0.55, build: 0, kicks: true }
let dropAt: number | null = null, dropCount = 0

function publish() {
  const position = time * bpm / 60, beat = Math.floor(position), onBeat = position - beat < bpm / 60 / 30
  const event = onBeat && review.kicks ? (beat % 4 === 0 ? 'downbeat' : beat % 2 ? 'snare' : 'kick') : null
  const base = nightshiftMusicFixture({ timeSec: time, frameId: ++sequence, trackId: track, bpm, energy: review.energy, bass: review.bass, high: review.high, build: review.build, advanceBeatGrid: true, event, eventId: beat, eventTime: time })
  const moments = dropAt == null ? [] : [{ id: `review-drop-${dropCount}`, timeSec: dropAt, type: 'drop_impact' as const, confidence: 0.95, source: 'manual' as const }]
  AudioFeatureBus.setFrame({ ...base, sourceId: track, trackId: track, analysisCapabilities: { ...base.analysisCapabilities!, semanticMoments: true }, semanticMoments: moments })
}
const result = Cinema2Runtime.create(canvas, {
  presetId: CINEMA2_RAWR_PRESET_ID, renderQuality: new URLSearchParams(location.search).get('quality') === 'low' ? 'low' : 'high', diagnosticsEnabled: true,
  randomness: { mode: 'deterministic', seed: 'rawr-review' }, audioIntelligenceBridge: new Cinema2AudioIntelligenceBridge(),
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
  rawrReview: {
    async advance(seconds: number) { for (let t = 0; t < seconds - 1e-7; t += 1 / 30) await step(Math.min(1 / 30, seconds - t)) },
    async draw() { await step() },
    async set(name: string, value: unknown) {
      const outcome = runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`rawr-${name}`), value)
      if (!outcome.ok) throw Error(JSON.stringify(outcome.diagnostics))
      await step()
    },
    async music(patch: Partial<typeof review>) { Object.assign(review, patch); await step() },
    /** An analyzed drop this many seconds ahead. */
    async dropIn(seconds: number) { dropCount++; dropAt = time + seconds; await step() },
    async transport(value: { playing?: boolean; sourcePresent?: boolean }) { ({ playing = playing, sourcePresent = sourcePresent } = value); await step() },
    snapshot: () => ({ modules: runtime.getModuleRuntimeSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), resources: runtime.getResourceManagerSnapshot() }),
    capture: () => { callback?.(stamp); return canvas.toDataURL('image/png') },
    dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
  },
})
