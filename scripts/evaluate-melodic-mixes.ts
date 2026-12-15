import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createBasicPitchProvider } from '../src/features/musicIntelligence/melodic/providers/basicPitch'
import { analyzeMelodic } from '../src/features/musicIntelligence/melodic/analyzeMelodic'
import { mixMelodicPcm, resampleMelodicPcm } from '../src/features/musicIntelligence/melodic/pcm'
import { controlledMelodicMix, melodicChallenge } from '../src/test/fixtures/melodic/mixes'
import { scoreMelodicNotes } from '../src/test/support/MelodicMetrics'
import assert from 'node:assert/strict'
const output = 'artifacts/melodic-acceptance'
await mkdir(output, { recursive: true })
const provider = await createBasicPitchProvider(new Uint8Array(await readFile('public/models/melodic/nmp.onnx')))
const controlled = [], observations = [], challenges = []
try {
  for (const bpm of [142, 148, 150, 156]) for (const drumsOnly of [false, true]) {
    const mix = controlledMelodicMix(bpm, 22050, drumsOnly), pcm = mixMelodicPcm(mix.channels).mono
    const key = createHash('sha256').update(new Uint8Array(pcm.buffer)).digest('hex')
    const artifact = await analyzeMelodic(pcm, mix.durationSec, key, provider, () => {})
    const report = { id: mix.id, ...scoreMelodicNotes(mix.truth, artifact.notes), processingMs: artifact.diagnostics.processingMs }
    controlled.push(report)
    await writeFile(`${output}/${mix.id}.json`, JSON.stringify({ truth: mix.truth, estimates: artifact.notes, report }, null, 2))
  }
  const challenge = melodicChallenge()
  const challengeArtifact = await analyzeMelodic(challenge.channels[0], challenge.durationSec, 'generated-challenge-v1', provider, () => {})
  challenges.push({ id: challenge.id, ...scoreMelodicNotes(challenge.truth, challengeArtifact.notes), processingMs: challengeArtifact.diagnostics.processingMs })
  await writeFile(`${output}/${challenge.id}.json`, JSON.stringify({ truth: challenge.truth, estimates: challengeArtifact.notes, report: challenges[0] }, null, 2))
  for (const path of process.argv.slice(2)) {
    const source = await readFile(path), bytes = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-ar', '22050', '-ac', '1', 'pipe:1'], { maxBuffer: 256 * 1024 * 1024 })
    const pcm = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    const artifact = await analyzeMelodic(pcm, pcm.length / 22050, createHash('sha256').update(source).digest('hex'), provider, () => {})
    observations.push({ path, sourceSha256: createHash('sha256').update(source).digest('hex'), durationSec: artifact.durationSec, notes: artifact.notes.length, pitchRange: [artifact.diagnostics.pitchMin, artifact.diagnostics.pitchMax], roles: Object.fromEntries(['bass', 'lead', 'unknown'].map(r => [r, artifact.notes.filter(n => n.role === r).length])), processingMs: artifact.diagnostics.processingMs, accuracy: 'Unscored: prior local reference mix has no aligned note truth.' })
  }
} finally { await provider.release() }
await writeFile(`${output}/transcription.json`, JSON.stringify({ controlled, challenges, observations }, null, 2))
console.log(JSON.stringify({ controlled, challenges, observations }, null, 2))
for (const report of controlled) {
  if (!report.truthCount) assert.equal(report.estimatedCount, 0, `${report.id}: percussion false notes`)
  else {
    assert.ok(report.exactMidiOnset.f1 >= .90, `${report.id}: onset F1 below .90`)
    assert.ok(report.temporalPitchAccuracy >= .95, `${report.id}: exact MIDI pitch below .95`)
    assert.ok(report.medianOnsetErrorMs! <= 40, `${report.id}: onset median above 40ms`)
    assert.ok(report.medianDurationErrorMs! <= 70, `${report.id}: duration median above 70ms`)
    assert.ok(report.harmonyNotes.recall! >= .85, `${report.id}: simultaneous harmony pitch recall below .85`)
  }
}
