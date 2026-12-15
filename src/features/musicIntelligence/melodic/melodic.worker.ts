import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { BASIC_PITCH } from './config'
import { melodicContentKey, melodicRevision, melodicConfigHash } from './identity'
import { mixMelodicPcm, resampleMelodicPcm, validateMelodicPcm } from './pcm'
import { createBasicPitchProvider } from './providers/basicPitch'
import { analyzeMelodic } from './analyzeMelodic'
import { readMelodic, validMelodicArtifact, writeMelodic } from './storage'
import { prepareStreamingMelodicPcm } from './streamingPcm'
import type { MelodicWorkerRequest, MelodicWorkerResponse, MelodicPcmChunk } from './types'
let chunkReceiver: { jobId: number; start: number; resolve: (channels: Float32Array[]) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null
let activeJob: number | null = null
self.onmessage = async (event: MessageEvent<MelodicWorkerRequest | MelodicPcmChunk>) => {
  if ('type' in event.data) {
    const receiver = chunkReceiver
    if (receiver && event.data.jobId === receiver.jobId) {
      clearTimeout(receiver.timer); chunkReceiver = null
      if (event.data.startSample !== receiver.start) receiver.reject(new Error('Melodic PCM chunk position mismatch.'))
      else receiver.resolve(event.data.channels)
    }
    return
  }
  const { jobId, scope, force, modelUrl, channels, sampleRate, durationSec, streaming, sourceSamples, channelCount } = event.data
  if (activeJob !== null) return
  activeJob = jobId
  const send = (message: MelodicWorkerResponse) => self.postMessage(message)
  let provider: Awaited<ReturnType<typeof createBasicPitchProvider>> | null = null
  try {
    send({ jobId, stage: 'Verifying audio identity', progress: .02 })
    let contentKey: string, pcm: Float32Array, channelFallback = false
    if (streaming) {
      const prepared = await prepareStreamingMelodicPcm({ sampleRate, samples: sourceSamples!, channelCount: channelCount!, durationSec }, (startSample, endSample, channel) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => { chunkReceiver = null; reject(new Error('Melodic PCM handoff timed out.')) }, 30000)
        chunkReceiver = { jobId, start: startSample, resolve, reject, timer }; send({ jobId, requestPcm: { startSample, endSample, channel } })
      }), p => send({ jobId, stage: 'Preparing bounded local audio', progress: .02 + p * .06 }))
      contentKey = prepared.contentKey; pcm = prepared.pcm; channelFallback = prepared.channelFallback
    } else {
      validateMelodicPcm(channels, sampleRate, durationSec)
      contentKey = await melodicContentKey(channels, sampleRate)
      const mixed = mixMelodicPcm(channels); channelFallback = mixed.channelFallback
      pcm = resampleMelodicPcm(mixed.mono, sampleRate)
      channels.length = 0
    }
    const revision = await melodicRevision(contentKey)
    const cached = force ? null : await readMelodic(scope, revision)
    if (cached && cached.result.contentKey === contentKey && cached.result.model.configHash === await melodicConfigHash()) { send({ jobId, ...cached, cached: true }); return }
    send({ jobId, stage: 'Loading local model', progress: .1 })
    const model = new URL(modelUrl), workerLocation = new URL(self.location.href)
    if (model.protocol !== workerLocation.protocol || model.host !== workerLocation.host) throw new Error('Melodic model must be bundled on this origin.')
    const response = await fetch(model)
    if (!response.ok) throw new Error('Bundled melodic model unavailable.')
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.length !== 230444) throw new Error('Unexpected melodic model size.')
    provider = await createBasicPitchProvider(bytes, new URL(ortWasmUrl, self.location.href).href)
    const result = await analyzeMelodic(pcm, durationSec, contentKey, provider, p => send({ jobId, stage: 'Transcribing local audio', progress: .1 + p * .85 }))
    if (channelFallback) result.diagnostics.warningCodes = [...result.diagnostics.warningCodes, 'ANTIPHASE_CHANNEL_FALLBACK']
    if (!validMelodicArtifact(result) || result.model.sha256 !== BASIC_PITCH.sha256) throw new Error('Invalid melodic artifact.')
    send({ jobId, stage: 'Saving local notes', progress: .98 })
    const persistent = await writeMelodic(scope, result)
    send({ jobId, result, cached: false, persistent })
  } catch (error) { send({ jobId, error: error instanceof Error ? error.message : 'Melodic analysis failed.' }) }
  finally { activeJob = null; await provider?.release() }
}
