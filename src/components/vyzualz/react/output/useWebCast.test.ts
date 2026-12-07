// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { useWebCast, type WebCastController } from './useWebCast'

const api = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('../../../../lib/supabase', () => ({
  supabaseConfigured: true,
  supabase: {
    functions: { invoke: api.invoke },
    auth: {
      getSession: async () => ({ data: { session: { user: { is_anonymous: false } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  },
}))

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('applies quality settings only after the receiver answer and releases capture on stop', async () => {
  vi.useFakeTimers()
  const descriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'captureStream')
  Object.defineProperty(HTMLCanvasElement.prototype, 'captureStream', { configurable: true, value() {} })
  const track = { kind: 'video', contentHint: '' }
  const stream = { getVideoTracks: () => [track] } as unknown as MediaStream
  const release = vi.fn()
  const capture = vi.fn(() => ({ stream, stop: release }))
  const getParameters = vi.fn(() => ({ encodings: [{}] }))
  const setParameters = vi.fn(async () => undefined)
  const sender = { track, getParameters, setParameters }
  let peer: FakePeer
  class FakePeer {
    iceGatheringState = 'complete'
    connectionState = 'connected'
    currentRemoteDescription: RTCSessionDescriptionInit | null = null
    localDescription = { toJSON: () => ({ type: 'offer', sdp: 'offer' }) }
    constructor() { peer = this }
    addTrack = vi.fn(() => sender)
    getSenders = () => [sender]
    createOffer = async () => ({ type: 'offer', sdp: 'offer' })
    setLocalDescription = async () => undefined
    setRemoteDescription = async (answer: RTCSessionDescriptionInit) => { this.currentRemoteDescription = answer }
    close = vi.fn()
  }
  vi.stubGlobal('RTCPeerConnection', FakePeer)
  let offered = false
  api.invoke.mockImplementation(async (_name: string, { body }: { body: { action: string } }) => {
    let data: unknown = {}
    if (body.action === 'create') data = { id: 'cast', iceServers: [] }
    if (body.action === 'hostPoll') data = {
      receiverId: 'receiver', approved: true, hasOffer: offered,
      answer: offered ? { type: 'answer', sdp: 'answer' } : null,
    }
    if (body.action === 'offer') offered = true
    return { data, error: null }
  })
  let controller: WebCastController
  function Harness() { controller = useWebCast(capture, true); return null }
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => { root.render(createElement(Harness)) })
    await act(async () => { await controller.start('16:9') })
    expect(track.contentHint).toBe('detail')
    expect(offered).toBe(true)
    expect(getParameters).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(1800) })
    expect(peer!.currentRemoteDescription?.type).toBe('answer')
    expect(setParameters).toHaveBeenCalledWith(expect.objectContaining({
      degradationPreference: 'maintain-resolution',
      encodings: [expect.objectContaining({ maxBitrate: 24_000_000, scaleResolutionDownBy: 1 })],
    }))
    await act(async () => { controller.stop() })
    expect(peer!.close).toHaveBeenCalled()
    expect(release).toHaveBeenCalledTimes(1)
  } finally {
    await act(async () => { root.unmount() })
    if (descriptor) Object.defineProperty(HTMLCanvasElement.prototype, 'captureStream', descriptor)
    else Reflect.deleteProperty(HTMLCanvasElement.prototype, 'captureStream')
  }
})
