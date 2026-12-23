import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_CARDSTORM_PRESET_ID, CINEMA2_CARDSTORM_MEDIA_SLOT } from '../../components/vyzualz/cinema2/presets/Cinema2CardstormPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { AudioFeatureBus } from '../../features/musicIntelligence/AudioFeatureBus'
import { nightshiftMusicFixture } from '../support/NightshiftMusicFixture'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const track = 'cardstorm-review', bpm = 128
let time = 0, stamp = 0, sequence = 0, playing = true, sourcePresent = true, callback: FrameRequestCallback | null = null
// Review music: a steady kick/snare/downbeat grid, adjustable levels, and one-shot drops that are fired from the review script.
const music = { energy: 0.72, bass: 0.6, high: 0.55, build: 0, kicks: true }
let pendingDrop = 0, dropCount = 0

function publish() {
  const position = time * bpm / 60, beat = Math.floor(position), onBeat = position - beat < bpm / 60 / 30
  const drop = pendingDrop > 0
  if (drop) pendingDrop--
  const event = drop ? 'drop' : onBeat && music.kicks ? (beat % 4 === 0 ? 'downbeat' : beat % 2 ? 'snare' : 'kick') : null
  const base = nightshiftMusicFixture({ timeSec: time, frameId: ++sequence, trackId: track, bpm, energy: music.energy, bass: music.bass, high: music.high, build: music.build, advanceBeatGrid: true, event, eventId: drop ? 1000 + dropCount++ : beat, eventTime: time })
  AudioFeatureBus.setFrame({ ...base, sourceId: track, trackId: track })
}
const result = Cinema2Runtime.create(canvas, {
  presetId: CINEMA2_CARDSTORM_PRESET_ID, renderQuality: new URLSearchParams(location.search).get('quality') === 'low' ? 'low' : 'high', diagnosticsEnabled: true,
  randomness: { mode: 'deterministic', seed: 'cardstorm-review' }, audioIntelligenceBridge: new Cinema2AudioIntelligenceBridge(),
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
  cardstormReview: {
    async advance(seconds: number) { for (let t = 0; t < seconds - 1e-7; t += 1 / 30) await step(Math.min(1 / 30, seconds - t)) },
    async draw() { await step() },
    async set(name: string, value: unknown) {
      const outcome = runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`cardstorm-${name}`), value)
      if (!outcome.ok) throw Error(JSON.stringify(outcome.diagnostics))
      await step()
    },
    async music(patch: Partial<typeof music>) { Object.assign(music, patch); await step() },
    /** Assigns an SVG to the suit slot exactly as the Source panel does, or clears it. */
    async suit(svg: string | null) {
      const media = runtime.getMediaSlotRuntime(), slot = CINEMA2_CARDSTORM_MEDIA_SLOT
      if (svg == null) media.remove(slot)
      else await media.replace(slot, { id: 'review-suit', label: 'Review suit', kind: 'svg', url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, mimeType: 'image/svg+xml' })
      await step()
    },
    async drop() { pendingDrop = 2; await step() },
    async transport(value: { playing?: boolean; sourcePresent?: boolean }) { ({ playing = playing, sourcePresent = sourcePresent } = value); await step() },
    snapshot: () => ({ modules: runtime.getModuleRuntimeSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), resources: runtime.getResourceManagerSnapshot() }),
    capture: () => { callback?.(stamp); return canvas.toDataURL('image/png') },
    dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
  },
})
