import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_SHARDS_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2ShardsPreset'
import { CINEMA2_SHARDS_MEDIA_SLOT } from '../../components/vyzualz/cinema2/modules/shards/ShardsDomain'
import { cinema2StableId, type Cinema2ParameterId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { AudioFeatureBus } from '../../features/musicIntelligence/AudioFeatureBus'
import { nightshiftMusicFixture } from '../support/NightshiftMusicFixture'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const track = 'shards-review', bpm = 128
let time = 0, stamp = 0, sequence = 0, playing = true, sourcePresent = true, callback: FrameRequestCallback | null = null
// Review music: a steady kick/snare/downbeat grid, adjustable levels, and one-shot drops that are fired from the review script.
const review = { energy: 0.72, bass: 0.6, high: 0.55, build: 0, kicks: true }
let pendingDrop = 0, dropCount = 0

function publish() {
  const position = time * bpm / 60, beat = Math.floor(position), onBeat = position - beat < bpm / 60 / 30
  const drop = pendingDrop > 0
  if (drop) pendingDrop--
  const event = drop ? 'drop' : onBeat && review.kicks ? (beat % 4 === 0 ? 'downbeat' : beat % 2 ? 'snare' : 'kick') : null
  const base = nightshiftMusicFixture({ timeSec: time, frameId: ++sequence, trackId: track, bpm, energy: review.energy, bass: review.bass, high: review.high, build: review.build, advanceBeatGrid: true, event, eventId: drop ? 1000 + dropCount++ : beat, eventTime: time })
  AudioFeatureBus.setFrame({ ...base, sourceId: track, trackId: track })
}
/** Three distinct test pictures, so it is visible which shard carries what. */
function picture(label: string, a: string, b: string, size: [number, number] = [1280, 720]) {
  const c = document.createElement('canvas'); [c.width, c.height] = size
  const g = c.getContext('2d')!, fill = g.createLinearGradient(0, 0, c.width, c.height)
  fill.addColorStop(0, a); fill.addColorStop(1, b); g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height)
  g.strokeStyle = '#ffffff55'; g.lineWidth = 6
  for (let x = 0; x < c.width; x += 120) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke() }
  g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(c.width * 0.74, c.height * 0.34, c.height * 0.17, 0, 7); g.fill()
  g.fillStyle = '#fff'; g.font = `900 ${Math.round(c.height * 0.3)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, c.width / 2, c.height * 0.62)
  return { id: label, label, kind: 'image' as const, url: c.toDataURL('image/png') }
}
const chosen = picture('LIVE', '#3a0d63', '#ff5a3c')
const pooled = [picture('BASS', '#04364a', '#22d3a6'), picture('DROP', '#4a0420', '#3c7bff', [900, 900])]
let poolOn = true
const result = Cinema2Runtime.create(canvas, {
  mediaPoolSource: { getSelection: () => poolOn ? ({ id: 'review-pool', mediaIds: pooled.map(p => p.id) }) : null, resolve: async id => pooled.find(p => p.id === id) ?? null },
  presetId: CINEMA2_SHARDS_PRESET_ID, renderQuality: new URLSearchParams(location.search).get('quality') === 'low' ? 'low' : 'high', diagnosticsEnabled: true,
  randomness: { mode: 'deterministic', seed: 'shards-review' }, audioIntelligenceBridge: new Cinema2AudioIntelligenceBridge(),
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
  shardsReview: {
    async advance(seconds: number) { for (let t = 0; t < seconds - 1e-7; t += 1 / 30) await step(Math.min(1 / 30, seconds - t)) },
    async draw() { await step() },
    async set(name: string, value: unknown) {
      const outcome = runtime.getParameterState().setPersistentValue(cinema2StableId<Cinema2ParameterId>(`shards-${name}`), value)
      if (!outcome.ok) throw Error(JSON.stringify(outcome.diagnostics))
      await step()
    },
    async music(patch: Partial<typeof review>) { Object.assign(review, patch); await step() },
    async media(on: boolean) { if (on) await runtime.getMediaSlotRuntime().replace(CINEMA2_SHARDS_MEDIA_SLOT, chosen); else runtime.getMediaSlotRuntime().remove(CINEMA2_SHARDS_MEDIA_SLOT); await step() },
    async pool(on: boolean) { poolOn = on; await step() },
    async drop() { pendingDrop = 2; await step() },
    async transport(value: { playing?: boolean; sourcePresent?: boolean }) { ({ playing = playing, sourcePresent = sourcePresent } = value); await step() },
    snapshot: () => ({ modules: runtime.getModuleRuntimeSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), resources: runtime.getResourceManagerSnapshot() }),
    capture: () => { callback?.(stamp); return canvas.toDataURL('image/png') },
    dispose() { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
  },
})
