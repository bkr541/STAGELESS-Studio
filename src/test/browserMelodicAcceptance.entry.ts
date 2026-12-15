import { Cinema2Runtime } from '../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_GLASSFALL_PRESET_ID } from '../components/vyzualz/cinema2/presets/Cinema2GlassfallPreset'
import { MusicIntelligenceAnalyserFramePump } from '../features/musicIntelligence/MusicIntelligenceAnalyserFramePump'
import { musicIntelligenceEngine } from '../features/musicIntelligence/MusicIntelligenceEngine'
import { AudioFeatureBus } from '../features/musicIntelligence/AudioFeatureBus'
import { bindMelodicArtifact, clearMelodicBinding, queryMelodicRange, sampleMelodicAt } from '../features/musicIntelligence/melodic/runtime'
import type { MelodicArtifact, MelodicWorkerResponse } from '../features/musicIntelligence/melodic/types'
import { controlledMelodicMix } from './fixtures/melodic/mixes'
import { drawMelodicCanvas } from '../components/vyzualz/react/trackTimeline/trackTimelineMelodicCanvas'
const sceneCanvas = document.querySelector<HTMLCanvasElement>('#scene')!, roll = document.querySelector<HTMLCanvasElement>('#roll')!
let context: AudioContext | null = null, buffer: AudioBuffer | null = null, source: AudioBufferSourceNode | null = null
let analyser: AnalyserNode | null = null, started = 0, runtime: Cinema2Runtime | null = null, artifact: MelodicArtifact | null = null
const pump = new MusicIntelligenceAnalyserFramePump({ engine: musicIntelligenceEngine, publisherId: 'melodic-acceptance' })
const intervals: number[] = [], sampleTimes: number[] = [], canvasTimes: number[] = []
let lastFrame = 0, lastTime = 0, frameId = 0, running = false, raf = 0
let recorder: MediaRecorder | null = null, stream: MediaStream | null = null, peers: RTCPeerConnection[] = [], recordedBytes = 0
const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))] ?? null
const currentTime = () => context && source ? Math.min(buffer!.duration, context.currentTime - started) : 0
const sample = (time: number) => {
  const start = performance.now()
  if (analyser && context) pump.sample({ analyser, audioTime: time, isPlaying: true, trackIdentity: 'acceptance' })
  sampleTimes.push(performance.now() - start)
}
function tick(now: number) {
  if (!running) return
  if (lastFrame) intervals.push(now - lastFrame)
  lastFrame = now; lastTime = currentTime(); frameId++
  const specTime = performance.now(), notes = queryMelodicRange('acceptance', 'acceptance', Math.max(0, lastTime - 2), lastTime + 4)
  const ctx = roll.getContext('2d')!
  drawMelodicCanvas(ctx, { notes, viewport: { startSec: Math.max(0, lastTime - 2), endSec: lastTime + 4 }, minMidi: 24, maxMidi: 88, width: roll.width, height: roll.height, mode: 'notes', labels: true, colors: { bass: '#61d6aa', lead: '#4ac7db', harmony: '#c5adf0', other: '#9baeb8', unknown: '#9baeb8', vocal: '#61d6aa' }, text: '#e8eef0', grid: '#273338' }, lastTime, null)
  canvasTimes.push(performance.now() - specTime)
  raf = requestAnimationFrame(tick)
}
async function transcribe() {
  if (!buffer) throw new Error('Prepare decoded PCM first.')
  return new Promise<MelodicArtifact>((resolve, reject) => {
    const worker = new Worker(new URL('../features/musicIntelligence/melodic/melodic.worker.ts', import.meta.url), { type: 'module' })
    const timeout = setTimeout(() => { worker.terminate(); reject(new Error('Five-minute worker timed out.')) }, 180000)
    worker.onmessage = ({ data }: MessageEvent<MelodicWorkerResponse>) => {
      if ('requestPcm' in data) {
        const { startSample, endSample, channel } = data.requestPcm
        const channels = (channel === null ? [0, 1] : [channel]).map(ch => buffer!.getChannelData(ch).slice(startSample, endSample))
        worker.postMessage({ type: 'pcm-chunk', jobId: 1, startSample, channels }, channels.map(c => c.buffer))
      } else if ('result' in data || 'error' in data) { clearTimeout(timeout); worker.terminate(); if ('error' in data) reject(new Error(data.error)); else { artifact = data.result; resolve(data.result) } }
    }
    worker.onerror = e => { clearTimeout(timeout); worker.terminate(); reject(new Error(e.message)) }
    worker.postMessage({ jobId: 1, scope: 'acceptance', trackId: 'acceptance', modelUrl: new URL(`${import.meta.env.BASE_URL}models/melodic/nmp.onnx`, document.baseURI).href, force: true, channels: [], streaming: true, sourceSamples: buffer!.length, channelCount: buffer!.numberOfChannels, sampleRate: buffer!.sampleRate, durationSec: buffer!.duration })
  })
}
Object.assign(window, { melodicAcceptance: {
  async prepare() {
    context = new AudioContext({ sampleRate: 48000 })
    const unit = controlledMelodicMix(150, 48000)
    buffer = context.createBuffer(2, 48000 * 300, 48000)
    for (let ch = 0; ch < 2; ch++) { const pcm = buffer.getChannelData(ch); for (let at = 0; at < pcm.length; at += unit.channels[ch].length) pcm.set(unit.channels[ch].subarray(0, Math.min(unit.channels[ch].length, pcm.length - at)), at) }
    return { sampleRate: buffer.sampleRate, channels: 2, durationSec: buffer.duration, decodedPcmBytes: buffer.length * 8 }
  },
  async transcribe() { const start = performance.now(), result = await transcribe(); return { durationMs: performance.now() - start, notes: result.notes.length, diagnostics: result.diagnostics } },
  async cinema(populated: boolean) {
    if (!context || !buffer) throw new Error('Prepare first.')
    if (!source) {
      // Match the app's independent decoded analysis PCM and playback ownership.
      // Acquiring the analysis AudioBuffer for playback would detach its channel views
      // and cause a Web Audio copy-on-access during the measurement itself.
      const playback = context.createBuffer(2, buffer.length, buffer.sampleRate)
      for (let ch = 0; ch < 2; ch++) playback.copyToChannel(buffer.getChannelData(ch), ch)
      source = context.createBufferSource(); source.buffer = playback
      analyser = context.createAnalyser(); analyser.fftSize = 2048
      const mute = context.createGain(); mute.gain.value = 0; source.connect(analyser); analyser.connect(mute); mute.connect(context.destination)
      musicIntelligenceEngine.setSourceId('acceptance', 'acceptance'); await context.resume(); started = context.currentTime; source.start()
    }
    if (populated && artifact) bindMelodicArtifact(artifact, 'acceptance', 'acceptance'); else clearMelodicBinding()
    if (!runtime) {
      const created = Cinema2Runtime.create(sceneCanvas, { presetId: CINEMA2_GLASSFALL_PRESET_ID, renderQuality: 'low', diagnosticsEnabled: true,
        requestAnimationFrame: callback => requestAnimationFrame(now => { sample(currentTime()); callback(now) }),
        transportSource: { getState: () => ({ sourcePresent: true, playing: true, paused: false, animationActive: true, analysisActive: true, trackId: 'acceptance', timeSec: currentTime(), bpm: 150, bpmSync: false }) },
      })
      if (!created.runtime) throw new Error(created.error)
      runtime = created.runtime; runtime.resize({ width: 960, height: 540, dpr: 1 }); runtime.start()
    }
    running = true; if (!raf) raf = requestAnimationFrame(tick)
    intervals.length = 0; sampleTimes.length = 0; canvasTimes.length = 0; lastFrame = 0
  },
  stats() { return { frames: intervals.length, intervalP95Ms: percentile(intervals, .95), sampleP95Ms: percentile(sampleTimes, .95), canvasP95Ms: percentile(canvasTimes, .95), signalAvailable: runtime?.getAudioIntelligenceFrame()?.melodic?.available, performance: runtime?.getPerformanceSnapshot(), modules: runtime?.getModuleRuntimeSnapshot(), recordedBytes, rtcStates: peers.map(p => p.connectionState), timeSec: currentTime() } },
  async output() {
    stream = sceneCanvas.captureStream(30); recorder = new MediaRecorder(stream)
    recorder.ondataavailable = e => { recordedBytes += e.data.size }; recorder.start(250)
    const sender = new RTCPeerConnection({ iceServers: [] }), receiver = new RTCPeerConnection({ iceServers: [] }); peers = [sender, receiver]
    sender.onicecandidate = e => { if (e.candidate) void receiver.addIceCandidate(e.candidate) }
    receiver.onicecandidate = e => { if (e.candidate) void sender.addIceCandidate(e.candidate) }
    receiver.ontrack = e => { const video = document.createElement('video'); video.muted = true; video.srcObject = new MediaStream([e.track]); document.body.append(video); void video.play() }
    stream.getTracks().forEach(track => sender.addTrack(track, stream!))
    await sender.setLocalDescription(await sender.createOffer()); await receiver.setRemoteDescription(sender.localDescription!)
    await receiver.setLocalDescription(await receiver.createAnswer()); await sender.setRemoteDescription(receiver.localDescription!)
  },
  sampleBenchmark() {
    const times: number[] = [], sourceTime = currentTime()
    for (let i = 0; i < 2000; i++) { const start = performance.now(); sampleMelodicAt('acceptance', 'acceptance', sourceTime + i / 60, true); times.push(performance.now() - start) }
    return { samples: times.length, p95Ms: percentile(times, .95) }
  },
  async dispose() { running = false; cancelAnimationFrame(raf); recorder?.stop(); peers.forEach(p => p.close()); stream?.getTracks().forEach(t => t.stop()); runtime?.dispose(); pump.dispose(); source?.stop(); await context?.close(); clearMelodicBinding(); AudioFeatureBus.reset() },
} })
