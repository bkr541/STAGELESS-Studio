import { cpus, platform, arch } from 'node:os'
import { mkdir, writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import { readFile } from 'node:fs/promises'
import { BASIC_PITCH } from '../src/features/musicIntelligence/melodic/config'
import { createBasicPitchProvider } from '../src/features/musicIntelligence/melodic/providers/basicPitch'
import { analyzeMelodic } from '../src/features/musicIntelligence/melodic/analyzeMelodic'
import { bindMelodicArtifact, sampleMelodicAt, clearMelodicBinding } from '../src/features/musicIntelligence/melodic/runtime'
import type { MelodicArtifact, MelodicNote } from '../src/features/musicIntelligence/melodic/types'
import { DEFAULT_MI_FRAME } from '../src/features/musicIntelligence/constants'
import { AudioFeatureBus } from '../src/features/musicIntelligence/AudioFeatureBus'
import { Cinema2AudioIntelligenceBridge } from '../src/components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { melodicSyntheticPcm } from '../src/test/fixtures/melodic/synthetic'
const output = 'artifacts/melodic-intelligence'
await mkdir(output, { recursive: true })
const provider = await createBasicPitchProvider(new Uint8Array(await readFile('public/models/melodic/nmp.onnx')))
const before = process.memoryUsage(), pcm = new Float32Array(180 * BASIC_PITCH.sampleRate), unit = melodicSyntheticPcm()
for (let start = 0; start < pcm.length; start += unit.length) pcm.set(unit.subarray(0, Math.min(unit.length, pcm.length - start)), start)
const started = performance.now()
const artifact = await analyzeMelodic(pcm, 180, 'a'.repeat(64), provider, () => {})
const inferenceMs = performance.now() - started
await provider.release()
const scenarios = []
for (const [name, count, duration] of [['normal', 10000, .15], ['overflow', 50000, 2]] as const) {
  const notes: MelodicNote[] = Array.from({ length: count }, (_, i) => ({ id: String(i), startSec: i * 300 / count, endSec: Math.min(301, i * 300 / count + duration), midi: 24 + i % 65, strength: .8, pitchConfidence: null, role: 'unknown', roleConfidence: null, streamId: 'mix', evidence: 'mix-polyphonic' }))
  const fixture: MelodicArtifact = { ...artifact, revision: `${name}:${count}`, durationSec: 301, notes, coverage: { startSec: 0, endSec: 301, complete: true }, diagnostics: { ...artifact.diagnostics, pitchMin: 24, pitchMax: 88, noteCount: count } }
  const indexStart = performance.now(); bindMelodicArtifact(fixture, 'bench', 'bench'); const indexMs = performance.now() - indexStart
  const bridge = new Cinema2AudioIntelligenceBridge(), timings: number[] = []
  for (let i = 0; i < 5000; i++) {
    const timeSec = 1 + i / 60, t = performance.now()
    AudioFeatureBus.setFrame({ ...DEFAULT_MI_FRAME, sourceId: 'bench', trackId: 'bench', timeSec, frameId: i, capabilities: { ...DEFAULT_MI_FRAME.capabilities!, melodicNotes: true }, melodic: sampleMelodicAt('bench', 'bench', timeSec, true) })
    bridge.capture(i); timings.push(performance.now() - t)
  }
  timings.sort((a, b) => a - b)
  scenarios.push({ name, count, indexMs, medianMs: timings[2500], p95Ms: timings[4750], maxMs: timings[4999] })
}
clearMelodicBinding(); AudioFeatureBus.reset()
const report = { environment: { node: process.version, platform: platform(), arch: arch(), cpu: cpus()[0]?.model, backend: 'onnx-wasm', threads: 1 }, generatedAudio: { durationSec: 180, sampleRate: BASIC_PITCH.sampleRate, noteCount: artifact.notes.length, inferenceMs }, scenarios, memory: { rssBeforePcm: before.rss, rssAfter: process.memoryUsage().rss, peakProcessRssBytes: process.resourceUsage().maxRSS * 1024, limitation: 'Process RSS includes Vite/Node and WASM. This is not a five-minute stereo peak-additional-memory measurement.' }, limitations: ['Single generated 3-minute track, not latency median/p95 over a music dataset.', 'No simultaneous Cinema GPU, cast/record, mobile, or canvas benchmark.'] }
await writeFile(`${output}/benchmark.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
