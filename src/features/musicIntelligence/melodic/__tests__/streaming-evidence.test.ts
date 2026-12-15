import { describe, expect, it } from 'vitest'
import { melodicContentKey } from '../identity'
import { mixMelodicPcm, resampleMelodicPcm } from '../pcm'
import { prepareStreamingMelodicPcm } from '../streamingPcm'
import { refineMelodicNotes } from '../tonalEvidence'
import { note } from './fixtures'
import { scoreMelodicNotes } from '../../../../test/support/MelodicMetrics'
describe('bounded PCM and independent evidence', () => {
  for (const rate of [22050, 48000]) for (const antiphase of [false, true]) it(`keeps hash, sample timing and channel policy across chunk boundaries at ${rate} Hz / antiphase ${antiphase}`, async () => {
    const channels = [new Float32Array(rate * 9), new Float32Array(rate * 9)]
    for (let i = 0; i < channels[0].length; i++) { channels[0][i] = .3 * Math.sin(2 * Math.PI * 110 * i / rate); channels[1][i] = channels[0][i] * (antiphase ? -1 : .5) }
    let maximumWindow = 0, requests = 0
    const result = await prepareStreamingMelodicPcm({ samples: channels[0].length, channelCount: 2, sampleRate: rate, durationSec: 9 }, async (start, end, ch) => {
      maximumWindow = Math.max(maximumWindow, end - start); requests++
      return (ch === null ? channels : [channels[ch]]).map(c => c.slice(start, end))
    })
    const expected = resampleMelodicPcm(mixMelodicPcm(channels).mono, rate)
    expect(result.contentKey).toBe(await melodicContentKey(channels, rate))
    expect(result.channelFallback).toBe(antiphase); expect(result.pcm.length).toBe(expected.length)
    let error = 0
    for (let i = 0; i < expected.length; i++) error = Math.max(error, Math.abs(expected[i] - result.pcm[i]))
    expect(error).toBeLessThan(1e-6); expect(maximumWindow).toBeLessThan(rate * 8 + 512); expect(requests).toBe(antiphase ? 4 : 2)
  })
  it('rejects malformed stream windows instead of inventing duration or identity', async () => {
    await expect(prepareStreamingMelodicPcm({ samples: 22050, channelCount: 2, sampleRate: 22050, durationSec: 1 }, async () => [new Float32Array(1)])).rejects.toThrow('channels')
  })
  it('corroborates polyphony, rejects noise/silence, and merges only continuous pitch energy', () => {
    const rate = 22050, pcm = new Float32Array(rate * 2)
    for (let i = 0; i < pcm.length; i++) pcm[i] = .3 * Math.sin(2 * Math.PI * 110 * i / rate) + .2 * Math.sin(2 * Math.PI * 329.62756 * i / rate)
    const refined = refineMelodicNotes([note('a', 45, .2, .8), note('b', 64, .3, .4), note('c', 45, .8, 1.8)], pcm, rate)
    expect(refined.notes.map(n => n.midi)).toEqual([45, 64]); expect(refined.mergedNotes).toBe(1)
    expect(refined.notes[0].endSec).toBe(1.8)
    expect(refineMelodicNotes([note('fake', 45, .2, 1)], new Float32Array(rate * 2), rate).notes).toHaveLength(0)
    const rearticulated = new Float32Array(rate * 2)
    for (let i = 0; i < rearticulated.length; i++) {
      const t = i / rate, envelope = Math.min(1, Math.abs(t - .8) / .014)
      rearticulated[i] = .3 * envelope * Math.sin(2 * Math.PI * 110 * t)
    }
    expect(refineMelodicNotes([note('a', 45, .2, .8), note('b', 45, .8, 1.8)], rearticulated, rate).notes).toHaveLength(2)
  })
  it('scores duplicates once and keeps timing misses visible in recall', () => {
    const truth = [{ midi: 45, startSec: .2, endSec: 1.8 }, { midi: 64, startSec: .3, endSec: .4 }]
    const score = scoreMelodicNotes(truth, [note('a', 45, .2, 1.8), note('duplicate', 45, .21, 1.8)])
    expect(score.exactMidiOnset).toEqual({ precision: .5, recall: .5, f1: .5 }); expect(score.shortNotes.recall).toBe(0)
    expect(score.duplicateEstimates).toBe(1); expect(score.temporalPitchAccuracy).toBe(1)
  })
})
