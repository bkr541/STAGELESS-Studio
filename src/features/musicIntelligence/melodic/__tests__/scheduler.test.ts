import { describe, expect, it } from 'vitest'
import { MelodicScheduler } from '../scheduler'
import type { MelodicState, MelodicWorkerRequest, MelodicWorkerResponse } from '../types'
import { melodicFixture } from './fixtures'
class FakeWorker {
  onmessage: ((event: MessageEvent<MelodicWorkerResponse>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  request: MelodicWorkerRequest | null = null
  terminated = false
  postMessage(request: MelodicWorkerRequest) { this.request = request }
  terminate() { this.terminated = true }
  send(data: MelodicWorkerResponse) { this.onmessage?.({ data } as MessageEvent<MelodicWorkerResponse>) }
}
const pcm = new Float32Array(220500)
const buffer = { duration: 10, length: pcm.length, numberOfChannels: 1, sampleRate: 22050, getChannelData: () => pcm } as unknown as AudioBuffer
describe('melodic queue and lifecycle', () => {
  it('deduplicates, copies PCM, pauses CPU work, and ignores cancelled replies', async () => {
    const workers: FakeWorker[] = [], states: MelodicState[] = []
    const scheduler = new MelodicScheduler(s => states.push(s), () => { const w = new FakeWorker(); workers.push(w); return w })
    scheduler.setSelected('a'); scheduler.enqueue('a', () => buffer); scheduler.enqueue('a', () => buffer)
    expect(workers).toHaveLength(0); scheduler.setBlocked(false); expect(workers).toHaveLength(1)
    const first = workers[0], request = first.request!
    expect(request.channels[0]).not.toBe(pcm); expect(pcm.byteLength).toBe(882000)
    scheduler.setBlocked(true); expect(first.terminated).toBe(true)
    first.send({ jobId: request.jobId, result: await melodicFixture(), cached: false, persistent: true })
    expect(states.at(-1)?.result).toBeNull()
    scheduler.setBlocked(false); const second = workers[1]
    second.send({ jobId: second.request!.jobId, result: await melodicFixture(), cached: false, persistent: true })
    expect(states.at(-1)?.status).toBe('complete'); expect(second.terminated).toBe(true)
    scheduler.enqueue('a', () => buffer); expect(workers).toHaveLength(2)
    scheduler.dispose()
  })
  it('preempts background work for active selection and isolates account switches', async () => {
    const workers: FakeWorker[] = [], states: MelodicState[] = []
    const scheduler = new MelodicScheduler(s => states.push(s), () => { const w = new FakeWorker(); workers.push(w); return w })
    scheduler.setBlocked(false); scheduler.enqueue('background', () => buffer)
    scheduler.setSelected('active'); expect(workers[0].terminated).toBe(true)
    scheduler.enqueue('active', () => buffer); expect(workers[1].request?.trackId).toBe('active')
    scheduler.setScope('other-account'); workers[1].send({ jobId: workers[1].request!.jobId, result: await melodicFixture(), cached: false, persistent: true })
    expect(states.at(-1)?.result).toBeNull(); scheduler.dispose()
  })
  it('fails locally on worker errors and retries without changing base analysis', () => {
    const workers: FakeWorker[] = [], states: MelodicState[] = []
    const scheduler = new MelodicScheduler(s => states.push(s), () => { const w = new FakeWorker(); workers.push(w); return w })
    scheduler.setSelected('a'); scheduler.setBlocked(false); scheduler.enqueue('a', () => buffer)
    workers[0].send({ jobId: workers[0].request!.jobId, error: 'model missing' }); expect(states.at(-1)?.status).toBe('failed')
    scheduler.enqueue('a', () => buffer, true); expect(workers[1].request?.force).toBe(true)
    scheduler.retain(new Set()); expect(workers[1].terminated).toBe(true); scheduler.dispose()
  })
})
