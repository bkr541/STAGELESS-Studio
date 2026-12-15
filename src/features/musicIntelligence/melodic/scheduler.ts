import { MELODIC_LIMITS } from './config'
import { validMelodicArtifact } from './storage'
import type { MelodicState, MelodicWorkerRequest, MelodicWorkerResponse, MelodicPcmChunk } from './types'
export const EMPTY_MELODIC_STATE: MelodicState = { trackId: null, contentKey: null, revision: null, status: 'not_analyzed', stage: null, progress: 0, error: null, result: null, cached: false, persistent: false }
interface Job { trackId: string; getBuffer: () => AudioBuffer | undefined; force: boolean }
interface WorkerPort {
  onmessage: ((event: MessageEvent<MelodicWorkerResponse>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
  postMessage(message: MelodicWorkerRequest | MelodicPcmChunk, transfer: Transferable[]): void
  terminate(): void
}
/** One heavy worker. Queued jobs retain accessors, never a second decoded-buffer cache. */
export class MelodicScheduler {
  private queue: Job[] = []
  private worker: WorkerPort | null = null
  private running: Job | null = null
  private jobId = 0
  private selected: string | null = null
  private blocked = true
  private scope = 'local'
  private completed = new Map<string, { buffer: WeakRef<AudioBuffer>; state: MelodicState }>()
  constructor(private readonly publish: (state: MelodicState) => void,
    private readonly createWorker: () => WorkerPort = () => new Worker(new URL('./melodic.worker.ts', import.meta.url), { type: 'module' })) {}
  setScope(scope: string): void { if (scope !== this.scope) { this.cancelAll(); this.completed.clear(); this.scope = scope } }
  setSelected(trackId: string | null): void {
    if (this.selected === trackId) return
    this.selected = trackId
    if (this.running && this.running.trackId !== trackId) this.stop(true)
    this.queue.sort((a, b) => Number(b.trackId === trackId) - Number(a.trackId === trackId))
    this.publish({ ...EMPTY_MELODIC_STATE, trackId, status: trackId ? 'queued' : 'unavailable', stage: trackId ? 'Waiting for local audio' : 'Loaded file audio required' })
    if (this.queue.some(j => j.trackId === trackId)) this.pump()
  }
  setBlocked(blocked: boolean): void {
    this.blocked = blocked
    if (blocked && this.running) this.stop(true)
    this.pump()
  }
  enqueue(trackId: string, getBuffer: () => AudioBuffer | undefined, force = false): void {
    if (this.running?.trackId === trackId && !force) return
    const buffer = getBuffer(), previous = this.completed.get(trackId)
    if (!force && buffer && previous?.buffer.deref() === buffer) { if (this.selected === trackId) this.publish(previous.state); return }
    if (force && this.running?.trackId === trackId) this.stop(false)
    if (trackId === this.selected && this.running && this.running.trackId !== trackId) this.stop(true)
    this.queue = this.queue.filter(j => j.trackId !== trackId)
    const job = { trackId, getBuffer, force }
    if (trackId === this.selected) this.queue.unshift(job); else this.queue.push(job)
    this.pump()
  }
  retain(trackIds: ReadonlySet<string>): void {
    this.queue = this.queue.filter(j => trackIds.has(j.trackId))
    for (const key of this.completed.keys()) if (!trackIds.has(key)) this.completed.delete(key)
    if (this.running && !trackIds.has(this.running.trackId)) this.stop(false)
  }
  /** Upload-only PCM is admitted only when it can start immediately, so pending uploads never accumulate decoded buffers. */
  enqueueUpload(trackId: string, buffer: AudioBuffer): boolean {
    if (this.blocked || this.running || this.queue.length) return false
    this.enqueue(`upload:${trackId}`, () => buffer)
    return true
  }
  private stop(requeue: boolean): void {
    this.jobId++; this.worker?.terminate(); this.worker = null
    if (this.running && requeue) this.queue.unshift(this.running)
    this.running = null
  }
  cancelAll(): void { this.stop(false); this.queue = []; this.publish({ ...EMPTY_MELODIC_STATE, status: 'cancelled' }) }
  dispose(): void { this.cancelAll(); this.completed.clear() }
  private pump(): void {
    if (this.worker || this.blocked) {
      if (this.blocked && this.selected && this.queue.some(j => j.trackId === this.selected)) this.publish({ ...EMPTY_MELODIC_STATE, trackId: this.selected, status: 'queued', stage: 'Waiting for idle audio analysis and paused playback' })
      return
    }
    const job = this.queue.shift()
    if (!job) return
    const buffer = job.getBuffer()
    const publish = (patch: Partial<MelodicState>) => { if (this.selected === job.trackId) this.publish({ ...EMPTY_MELODIC_STATE, trackId: job.trackId, ...patch }) }
    if (!buffer) { publish({ status: 'unavailable', stage: 'Decoded source audio unavailable' }); this.pump(); return }
    if (buffer.duration > MELODIC_LIMITS.durationSec || buffer.length * buffer.numberOfChannels * 4 > MELODIC_LIMITS.sourceBytes) { publish({ status: 'unavailable', error: 'Local note analysis supports up to 20 minutes and 256 MiB of decoded PCM.' }); this.pump(); return }
    try {
      const id = ++this.jobId, scope = this.scope, worker = this.createWorker()
      this.worker = worker; this.running = job
      publish({ status: 'analyzing', stage: 'Preparing local analysis' })
      const finish = () => { worker.terminate(); if (this.worker === worker) { this.worker = null; this.running = null }; this.pump() }
      worker.onmessage = ({ data }) => {
        if (this.worker !== worker || id !== this.jobId || data.jobId !== id || scope !== this.scope) return
        if ('requestPcm' in data) {
          const { startSample, endSample, channel } = data.requestPcm
          if (job.getBuffer() !== buffer || !Number.isInteger(startSample) || !Number.isInteger(endSample) || startSample < 0 || endSample > buffer.length || endSample <= startSample || endSample - startSample > buffer.sampleRate * 8 + 512 || channel !== null && (!Number.isInteger(channel) || channel < 0 || channel >= buffer.numberOfChannels)) { publish({ status: 'failed', error: 'Invalid or stale melodic PCM window.' }); finish(); return }
          const indexes = channel === null ? Array.from({ length: buffer.numberOfChannels }, (_, i) => i) : [channel]
          try {
            const channels = indexes.map(ch => buffer.getChannelData(ch).slice(startSample, endSample))
            worker.postMessage({ type: 'pcm-chunk', jobId: id, startSample, channels }, channels.map(c => c.buffer))
          } catch (error) { publish({ status: 'failed', error: error instanceof Error ? error.message : 'Local audio handoff failed.' }); finish() }
        } else if ('error' in data) { publish({ status: 'failed', error: data.error }); finish() }
        else if ('result' in data) {
          if (job.getBuffer() !== buffer || !validMelodicArtifact(data.result) || Math.abs(data.result.durationSec - buffer.duration) > 1 / buffer.sampleRate) { publish({ status: 'failed', error: 'Invalid or stale local notes.' }); finish(); return }
          const state: MelodicState = { ...EMPTY_MELODIC_STATE, trackId: job.trackId, result: data.result, revision: data.result.revision, contentKey: data.result.contentKey, status: data.result.coverage.complete ? 'complete' : 'partial', stage: data.cached ? 'Cached local estimates' : 'Local estimates ready', progress: 1, cached: data.cached, persistent: data.persistent }
          this.completed.delete(job.trackId); this.completed.set(job.trackId, { buffer: new WeakRef(buffer), state })
          while (this.completed.size > MELODIC_LIMITS.cacheRecords) this.completed.delete(this.completed.keys().next().value!)
          if (this.selected === job.trackId) this.publish(state)
          finish()
        } else if ('progress' in data) publish({ status: 'analyzing', stage: data.stage, progress: data.progress })
      }
      worker.onerror = e => { if (this.worker === worker && id === this.jobId) { publish({ status: 'failed', error: e.message || 'Local note worker unavailable.' }); finish() } }
      // Never transfer the engine's backing storage.
      const streaming = buffer.length * buffer.numberOfChannels * 4 > 16 * 1024 * 1024
      const channels = streaming ? [] : Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i).slice())
      // Resolve against the document, not the emitted worker's /assets/ directory.
      const modelUrl = new URL(`${import.meta.env.BASE_URL}models/melodic/nmp.onnx`, globalThis.document?.baseURI ?? globalThis.location?.href ?? 'http://localhost/').href
      worker.postMessage({ jobId: id, scope, modelUrl, trackId: job.trackId, channels, sourceSamples: buffer.length, channelCount: buffer.numberOfChannels, streaming, sampleRate: buffer.sampleRate, durationSec: buffer.duration, force: job.force }, channels.map(c => c.buffer))
    } catch (error) { this.stop(false); publish({ status: 'failed', error: error instanceof Error ? error.message : 'Local notes unavailable.' }); this.pump() }
  }
}
let uploadOwner: MelodicScheduler | null = null
export function ownMelodicUploads(owner: MelodicScheduler): () => void { uploadOwner = owner; return () => { if (uploadOwner === owner) uploadOwner = null } }
export const queueUploadedMelodicAnalysis = (trackId: string, buffer: AudioBuffer): boolean => uploadOwner?.enqueueUpload(trackId, buffer) ?? false
