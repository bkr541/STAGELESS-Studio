import { analyzeArrangement } from './analyzeArrangement'
self.onmessage = event => {
  try { self.postMessage({ result: analyzeArrangement(event.data.input, event.data.motif) }) }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : String(error) }) }
}
