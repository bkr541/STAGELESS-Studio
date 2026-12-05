import { useCallback, useEffect, useState } from 'react'

/** A phone held sideways. The height limit keeps tablets and desktop windows out. */
export const MOBILE_SIDEWAYS_QUERY = '(orientation: landscape) and (max-height: 600px)'

const query = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(MOBILE_SIDEWAYS_QUERY) : null
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')

/**
 * The phone's full-screen visuals: on by turning the phone sideways, or from the Cast panel. Leaving while sideways keeps it off until the
 * phone has been upright again. While it is on, the screen is kept awake (a locked phone stops mirroring) and the page may draw under the
 * notch and home bar.
 */
export function useMobileFullscreen(hasScene: boolean) {
  const [sideways, setSideways] = useState(() => query()?.matches === true)
  const [requested, setRequested] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const media = query()
    if (!media) return
    const apply = () => {
      // An on-screen keyboard can make an upright phone's viewport wider than tall; that is not the phone being turned.
      if (media.matches && typing()) return
      setSideways(media.matches)
      if (!media.matches) setDismissed(false)
    }
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  const fullscreen = hasScene && (requested || (sideways && !dismissed))
  const enter = useCallback(() => { setRequested(true); setDismissed(false) }, [])
  const exit = useCallback(() => { setRequested(false); if (query()?.matches) setDismissed(true) }, [])

  useEffect(() => {
    if (!fullscreen) return
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    const original = viewport?.content
    if (viewport && original !== undefined) viewport.content = `${original}, viewport-fit=cover`

    let lock: WakeLockSentinel | null = null
    let ended = false
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock?.request('screen')
        if (ended) await next?.release()
        else lock = next ?? null
      } catch { /* The browser may refuse (low battery) or not support it. */ }
    }
    void keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => {
      ended = true
      document.removeEventListener('visibilitychange', keepAwake)
      void lock?.release().catch(() => {})
      if (viewport && original !== undefined) viewport.content = original
    }
  }, [fullscreen])

  return { fullscreen, enter, exit }
}
