import { describe, expect, it, vi } from 'vitest'
import { MelodicScheduler } from '../scheduler'
import type { MelodicState, MelodicWorkerRequest, MelodicWorkerResponse, MelodicPcmChunk } from '../types'
import { melodicFixture } from './fixtures'
class FakeWorker {
  onmessage: ((event: MessageEvent<MelodicWorkerResponse>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  request: MelodicWorkerRequest | null = null
  chunks: MelodicPcmChunk[] = []
  terminated = false
  postMessage(request: MelodicWorkerRequest | MelodicPcmChunk) { if ('type' in request) this.chunks.push(request); else this.request = request }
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
  it('rejects a completed result after the source buffer was replaced under the same track ID', async () => {
    const worker = new FakeWorker(), states: MelodicState[] = []
    let current = buffer
    const scheduler = new MelodicScheduler(s => states.push(s), () => worker)
    scheduler.setSelected('a'); scheduler.setBlocked(false); scheduler.enqueue('a', () => current)
    current = { ...buffer } as AudioBuffer
    worker.send({ jobId: worker.request!.jobId, result: await melodicFixture(), cached: false, persistent: true })
    expect(states.at(-1)).toMatchObject({ status: 'failed', result: null }); expect(worker.terminated).toBe(true)
    scheduler.dispose()
  })
  it('ignores messages from a worker that already finished, including errors', async () => {
    const worker = new FakeWorker(), publish = vi.fn()
    const scheduler = new MelodicScheduler(publish, () => worker)
    scheduler.setSelected('a'); scheduler.setBlocked(false); scheduler.enqueue('a', () => buffer)
    const result = { jobId: worker.request!.jobId, result: await melodicFixture(), cached: false, persistent: true }
    worker.send(result); const calls = publish.mock.calls.length
    worker.send(result); worker.onerror?.({ message: 'late error' } as ErrorEvent)
    expect(publish).toHaveBeenCalledTimes(calls); expect(publish.mock.calls.at(-1)![0].status).toBe('complete')
    scheduler.dispose()
  })
})

describe('bounded PCM handoff lifecycle', () => {
  const channel = new Float32Array(48000 * 45)
  const large = { duration: 45, length: channel.length, numberOfChannels: 2, sampleRate: 48000, getChannelData: () => channel } as unknown as AudioBuffer
  function setup(getBuffer = () => large) {
    const worker = new FakeWorker(), states: MelodicState[] = []
    const scheduler = new MelodicScheduler(s => states.push(s), () => worker)
    scheduler.setSelected('large'); scheduler.setBlocked(false); scheduler.enqueue('large', getBuffer)
    return { scheduler, worker, states, request: worker.request! }
  }
  it('copies only a requested window and releases ownership on cancellation', () => {
    const { scheduler, worker, request } = setup()
    expect(request.streaming).toBe(true); expect(request.channels).toEqual([])
    worker.send({ jobId: request.jobId, requestPcm: { startSample: 48000, endSample: 96000, channel: null } })
    expect(worker.chunks[0].channels).toHaveLength(2)
    expect(worker.chunks[0].channels[0].length).toBe(48000); expect(worker.chunks[0].channels[0].buffer).not.toBe(channel.buffer)
    scheduler.setBlocked(true)
    worker.send({ jobId: request.jobId, requestPcm: { startSample: 96000, endSample: 144000, channel: 1 } })
    expect(worker.chunks).toHaveLength(1); expect(channel.byteLength).toBe(48000 * 45 * 4)
    scheduler.dispose()
  })
  it.each([
    { startSample: -1, endSample: 100, channel: null },
    { startSample: 0, endSample: 48000 * 9, channel: null },
    { startSample: 0, endSample: channel.length + 1, channel: null },
    { startSample: 100, endSample: 100, channel: null },
    { startSample: 0, endSample: 100, channel: 2 },
  ])('rejects malformed source window %j', requestPcm => {
    const { scheduler, worker, states, request } = setup()
    worker.send({ jobId: request.jobId, requestPcm })
    expect(states.at(-1)).toMatchObject({ status: 'failed', result: null }); expect(worker.chunks).toEqual([]); expect(worker.terminated).toBe(true)
    scheduler.dispose()
  })
  it('rejects stale source windows and contains channel-read failures', () => {
    let current = large
    const stale = setup(() => current); current = { ...large } as AudioBuffer
    stale.worker.send({ jobId: stale.request.jobId, requestPcm: { startSample: 0, endSample: 100, channel: null } })
    expect(stale.states.at(-1)?.status).toBe('failed'); expect(stale.worker.chunks).toHaveLength(0); stale.scheduler.dispose()
    const unreadable = { ...large, getChannelData: () => { throw new Error('PCM no longer readable') } } as AudioBuffer
    const failed = setup(() => unreadable)
    expect(() => failed.worker.send({ jobId: failed.request.jobId, requestPcm: { startSample: 0, endSample: 100, channel: null } })).not.toThrow()
    expect(failed.states.at(-1)).toMatchObject({ status: 'failed', error: 'PCM no longer readable', result: null }); expect(failed.worker.terminated).toBe(true)
    failed.scheduler.dispose()
  })
})
