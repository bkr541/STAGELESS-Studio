import { analyzeMotifs, nativeComparison } from './analyzeMotifs'
import type { MotifInput } from './types'
self.onmessage = (event: MessageEvent<{ input: MotifInput; channels: Float32Array[]; sampleRate: number; comparisonOnly?: boolean }>) => {
  try {
    const { input, channels, sampleRate } = event.data
    if (event.data.comparisonOnly) { self.postMessage({ nativeSections: nativeComparison(input) }); return }
    const result = analyzeMotifs(input, channels, sampleRate, (stage, progress) => self.postMessage({ stage, progress }))
    self.postMessage({ result })
  } catch (error) { self.postMessage({ error: error instanceof Error ? error.message : String(error) }) }
}
