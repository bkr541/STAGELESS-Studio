import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { melodicSyntheticPcm, melodicGroundTruth } from '../../../../test/fixtures/melodic/synthetic'
import reference from '../../../../test/fixtures/melodic/basic-pitch-reference.json'
import { createBasicPitchProvider } from '../providers/basicPitch'
import { decodeBasicPitch, melodicNoteLabel, midiToHz } from '../noteEvents'
describe('real pinned Basic Pitch ONNX / WASM inference', () => {
  it('matches the upstream Python reference and distinguishes octave, sustain, short notes and triad', async () => {
    const bytes = new Uint8Array(await readFile('public/models/melodic/nmp.onnx'))
    const provider = await createBasicPitchProvider(bytes)
    try {
      const output = await provider.infer(melodicSyntheticPcm(), () => {})
      const notes = decodeBasicPitch(output, 4)
      expect(notes).toHaveLength(reference.notes.length)
      reference.notes.forEach((n, i) => {
        expect(notes[i].midi).toBe(n.midi); expect(notes[i].startSec).toBeCloseTo(n.startSec, 7)
        expect(notes[i].endSec).toBeCloseTo(n.endSec, 7); expect(notes[i].strength).toBeCloseTo(n.strength, 3)
      })
      for (const truth of melodicGroundTruth) expect(notes.some(n => n.midi === truth.midi && Math.abs(n.startSec - truth.startSec) <= .05)).toBe(true)
      expect(notes.find(n => n.midi === 45)!.endSec - notes.find(n => n.midi === 45)!.startSec).toBeGreaterThan(1.5)
      expect(notes.find(n => n.midi === 64)!.endSec - notes.find(n => n.midi === 64)!.startSec).toBeLessThan(.15)
      expect(notes.filter(n => n.startSec < 2.5 && n.endSec > 2.5)).toHaveLength(3)
      expect(decodeBasicPitch(await provider.infer(new Float32Array(22050), () => {}), 1)).toEqual([])
      expect(midiToHz(45)).toBe(110); expect(midiToHz(64)).toBeCloseTo(329.6276, 4)
      expect(melodicNoteLabel(45)).toBe('A2'); expect(melodicNoteLabel(64)).toBe('E4')
    } finally { await provider.release() }
  }, 30000)
  it('rejects model corruption before loading a session', async () => {
    await expect(createBasicPitchProvider(new Uint8Array([1, 2, 3]))).rejects.toThrow('checksum')
  })
})
