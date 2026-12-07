// 1080p60 generative visuals need more headroom than a typical webcam stream.
// This is a ceiling; WebRTC congestion control still chooses the actual bitrate.
const WEB_CAST_MAX_BITRATE = 24_000_000
const WEB_CAST_MAX_FPS = 60

/** Apply only after the receiver answer: never invent unnegotiated encodings. */
export async function configureWebCastVideoSender(sender: RTCRtpSender): Promise<void> {
  const apply = async (preserveResolution: boolean) => {
    // Fetch a fresh transaction for each attempt, including compatibility retries.
    const parameters = sender.getParameters()
    if (!parameters.encodings?.length) throw new Error('No negotiated video encoding')
    for (const encoding of parameters.encodings) {
      encoding.maxBitrate = WEB_CAST_MAX_BITRATE
      encoding.maxFramerate = WEB_CAST_MAX_FPS
      encoding.scaleResolutionDownBy = 1
    }
    if (preserveResolution) parameters.degradationPreference = 'maintain-resolution'
    else delete parameters.degradationPreference
    await sender.setParameters(parameters)
  }
  try {
    await apply(true)
  } catch {
    // Some receivers/runtimes do not implement degradationPreference. Keep the
    // bitrate and scale settings even when that optional preference is rejected.
    try { await apply(false) }
    catch (error) { console.warn('[web-cast] Video quality settings unavailable; using browser defaults', error) }
  }
}
