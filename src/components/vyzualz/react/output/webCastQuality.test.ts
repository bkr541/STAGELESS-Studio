import { describe, expect, it, vi } from 'vitest'
import { configureWebCastVideoSender } from './webCastQuality'

function mockSender(encodings: RTCRtpEncodingParameters[] = [{ rid: 'main', active: true }]) {
  const getParameters = vi.fn(() => ({
    transactionId: 'negotiated', codecs: [], headerExtensions: [], rtcp: {},
    encodings: encodings.map(encoding => ({ ...encoding })),
  } as RTCRtpSendParameters))
  const setParameters = vi.fn(async (_parameters: RTCRtpSendParameters) => undefined)
  const sender = { getParameters, setParameters } as unknown as RTCRtpSender
  return { sender, getParameters, setParameters }
}

describe('web cast video quality', () => {
  it('preserves negotiated encoding identifiers while requesting full-resolution 1080p60 headroom', async () => {
    const { sender, setParameters } = mockSender()
    await configureWebCastVideoSender(sender)
    expect(setParameters).toHaveBeenCalledWith(expect.objectContaining({
      transactionId: 'negotiated', degradationPreference: 'maintain-resolution',
      encodings: [{ rid: 'main', active: true, maxBitrate: 24_000_000, maxFramerate: 60, scaleResolutionDownBy: 1 }],
    }))
  })

  it('retries with a fresh transaction when the optional degradation preference is unsupported', async () => {
    const { sender, getParameters, setParameters } = mockSender()
    setParameters.mockRejectedValueOnce(new Error('Unsupported preference'))
    await configureWebCastVideoSender(sender)
    expect(getParameters).toHaveBeenCalledTimes(2)
    expect(setParameters).toHaveBeenCalledTimes(2)
    const retry = setParameters.mock.calls[1][0]
    expect(retry).not.toHaveProperty('degradationPreference')
    expect(retry.encodings[0]).toMatchObject({ maxBitrate: 24_000_000, scaleResolutionDownBy: 1 })
  })

  it('does not invent encodings before negotiation and reports the fallback', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const { sender, setParameters } = mockSender([])
      await configureWebCastVideoSender(sender)
      expect(setParameters).not.toHaveBeenCalled()
      expect(warning).toHaveBeenCalledWith(expect.stringContaining('browser defaults'), expect.any(Error))
    } finally { warning.mockRestore() }
  })

  it('keeps playback available if the browser rejects all quality settings', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const { sender, setParameters } = mockSender()
      setParameters.mockRejectedValue(new Error('Encoder unavailable'))
      await expect(configureWebCastVideoSender(sender)).resolves.toBeUndefined()
      expect(warning).toHaveBeenCalledTimes(1)
    } finally { warning.mockRestore() }
  })
})
