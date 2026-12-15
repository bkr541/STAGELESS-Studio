import type { InferenceSession } from 'onnxruntime-web'
import { BASIC_PITCH } from '../config'
import { sha256 } from '../identity'
import type { PitchActivations, TranscriptionProvider } from './contracts'

/** The worker owns one WASM session. The factory also permits real Node/WASM golden verification without browser globals. */
export async function createBasicPitchProvider(modelBytes: Uint8Array, wasmUrl?: string): Promise<TranscriptionProvider> {
  if (await sha256(modelBytes as Uint8Array<ArrayBuffer>) !== BASIC_PITCH.sha256) throw new Error('Melodic model checksum mismatch.')
  const ort = await import('onnxruntime-web/wasm')
  ort.env.wasm.numThreads = 1
  ort.env.wasm.proxy = false
  if (wasmUrl) ort.env.wasm.wasmPaths = { wasm: wasmUrl }
  const session: InferenceSession = await ort.InferenceSession.create(modelBytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  if (!session.inputNames.includes(BASIC_PITCH.input) || !Object.values(BASIC_PITCH.outputs).every(name => session.outputNames.includes(name))) { await session.release(); throw new Error('Unexpected melodic model graph.') }
  return {
    async infer(pcm, progress, signal): Promise<PitchActivations> {
      // Matches pinned Python get_audio_input + unwrap_output: 3840 leading samples,
      // windows every 36164 samples, discard 15 frames at either edge, trim valid output.
      const frameCount = Math.floor(pcm.length / BASIC_PITCH.windowHop * BASIC_PITCH.validFrames)
      const frames = new Float32Array(frameCount * 88), onsets = new Float32Array(frameCount * 88)
      const input = new Float32Array(BASIC_PITCH.samples)
      let written = 0
      for (let offset = -3840; offset < pcm.length && written < frameCount; offset += BASIC_PITCH.windowHop) {
        if (signal?.aborted) throw new DOMException('Melodic analysis cancelled.', 'AbortError')
        input.fill(0)
        const left = Math.max(0, offset), right = Math.min(pcm.length, offset + input.length)
        input.set(pcm.subarray(left, right), left - offset)
        const tensor = new ort.Tensor('float32', input, [1, BASIC_PITCH.samples, 1])
        const output = await session.run({ [BASIC_PITCH.input]: tensor })
        try {
          for (const [key, width] of [['note', 88], ['onset', 88], ['contour', 264]] as const) {
            const value = output[BASIC_PITCH.outputs[key]]
            if (!value || value.dims.join(',') !== `1,172,${width}` || value.type !== 'float32') throw new Error('Malformed melodic output tensor.')
            for (const v of value.data as Float32Array) if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error('Invalid melodic activation.')
          }
          const count = Math.min(BASIC_PITCH.validFrames, frameCount - written)
          frames.set((output[BASIC_PITCH.outputs.note].data as Float32Array).subarray(15 * 88, (15 + count) * 88), written * 88)
          onsets.set((output[BASIC_PITCH.outputs.onset].data as Float32Array).subarray(15 * 88, (15 + count) * 88), written * 88)
          written += count
        } finally { tensor.dispose(); Object.values(output).forEach(t => t.dispose()) }
        progress(written / frameCount)
      }
      return { frames, onsets, frameCount }
    },
    release: () => session.release(),
  }
}
