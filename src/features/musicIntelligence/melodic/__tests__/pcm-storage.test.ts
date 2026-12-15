import { afterEach, describe, expect, it, vi } from 'vitest'
import { indexedDB, IDBObjectStore } from 'fake-indexeddb'
import { melodicContentKey } from '../identity'
import { mixMelodicPcm, resampleMelodicPcm, validateMelodicPcm } from '../pcm'
import { clearMelodicMemory, deleteMelodic, readMelodic, validMelodicArtifact, writeMelodic } from '../storage'
import { melodicFixture } from './fixtures'
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); clearMelodicMemory() })
describe('melodic PCM and sidecar', () => {
  it('rejects malformed PCM, preserves source arrays and detects antiphase deterministically', () => {
    const a = new Float32Array([.5, -.5]), b = new Float32Array([-.5, .5])
    const result = mixMelodicPcm([a, b]); expect(result.channelFallback).toBe(true); expect(result.mono).toEqual(a); expect(result.mono).not.toBe(a)
    expect(() => validateMelodicPcm([new Float32Array([NaN])], 22050, 1 / 22050)).toThrow()
    expect(() => validateMelodicPcm([a], 0, 1)).toThrow()
    expect(() => validateMelodicPcm([a, new Float32Array(1)], 22050, 2 / 22050)).toThrow()
  })
  for (const rate of [44100, 48000, 96000]) it(`resamples ${rate} Hz with stable duration and alias suppression`, () => {
    const input = new Float32Array(rate / 10)
    for (let i = 0; i < input.length; i++) input[i] = Math.sin(2 * Math.PI * 14000 * i / rate)
    const output = resampleMelodicPcm(input, rate)
    expect(Math.abs(output.length / 22050 - input.length / rate)).toBeLessThanOrEqual(1 / 22050)
    const rms = Math.sqrt(output.slice(100, -100).reduce((s, n) => s + n * n, 0) / (output.length - 200))
    expect(rms).toBeLessThan(.01)
  })
  it('hashes channel/sample content instead of session IDs or grid data', async () => {
    const a = new Float32Array([.1, .2]), b = new Float32Array([.1, .3])
    expect(await melodicContentKey([a], 22050)).toBe(await melodicContentKey([a.slice()], 22050))
    expect(await melodicContentKey([a], 22050)).not.toBe(await melodicContentKey([b], 22050))
    expect(await melodicContentKey([a], 22050)).not.toBe(await melodicContentKey([a], 44100))
  })
  it('validates corruption, notes, confidence, stream evidence, version and silence', async () => {
    const a = await melodicFixture(); expect(validMelodicArtifact(a)).toBe(true); expect(validMelodicArtifact(await melodicFixture([]))).toBe(true)
    for (const patch of [{ schemaVersion: 2 }, { notes: [{ ...a.notes[0], midi: 128 }] }, { notes: [{ ...a.notes[0], startSec: NaN }] }, { notes: [{ ...a.notes[0], pitchConfidence: 2 }] }, { model: { ...a.model, sha256: 'wrong' } }, { notes: [a.notes[0], a.notes[0]] }]) expect(validMelodicArtifact({ ...a, ...patch })).toBe(false)
  })
  it('persists atomically, isolates accounts, reloads, and deletes', async () => {
    vi.stubGlobal('indexedDB', indexedDB)
    const a = await melodicFixture(); expect(await writeMelodic('a', a)).toBe(true); clearMelodicMemory()
    expect((await readMelodic('a', a.revision))?.result).toEqual(a); expect(await readMelodic('b', a.revision)).toBeNull()
    await deleteMelodic('a', a.revision); expect(await readMelodic('a', a.revision)).toBeNull()
  })
  it('keeps a bounded session fallback when IDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined)
    const a = await melodicFixture(); expect(await writeMelodic('session', a)).toBe(false)
    expect((await readMelodic('session', a.revision))?.persistent).toBe(false)
  })
  it('retains usable session notes when a persistent write exceeds quota', async () => {
    vi.stubGlobal('indexedDB', indexedDB)
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Cache quota reached', 'QuotaExceededError') })
    const a = await melodicFixture(); expect(await writeMelodic('quota', a)).toBe(false)
    put.mockRestore()
    expect(await readMelodic('quota', a.revision)).toEqual({ result: a, persistent: false })
  })
  it('rejects a corrupt persisted row after session memory is cleared', async () => {
    vi.stubGlobal('indexedDB', indexedDB)
    const a = await melodicFixture(); await writeMelodic('corrupt', a); clearMelodicMemory()
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = indexedDB.open('stageless-melodic-analysis', 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('results', 'readwrite')
      tx.objectStore('results').put({ key: `corrupt:${a.revision}`, scope: 'corrupt', result: { ...a, notes: [{ ...a.notes[0], midi: 128 }] }, access: Date.now(), bytes: 100 })
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error)
    }); db.close()
    expect(await readMelodic('corrupt', a.revision)).toBeNull()
  })
  it('evicts old session entries at the configured record limit', async () => {
    vi.stubGlobal('indexedDB', undefined)
    const a = await melodicFixture()
    for (let i = 0; i < 18; i++) await writeMelodic(`lru-${i}`, a)
    expect(await readMelodic('lru-0', a.revision)).toBeNull(); expect(await readMelodic('lru-1', a.revision)).toBeNull()
    expect((await readMelodic('lru-17', a.revision))?.result).toEqual(a)
  })
})
