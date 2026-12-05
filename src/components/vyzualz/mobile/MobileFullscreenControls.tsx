import { useCallback, useEffect, useRef, useState } from 'react'
import { AppIcon } from '../../shared/icons/AppIcon'
import { IconChipButton } from '../react/controls/IconChipButton'
import { MobilePadsPage } from './MobilePadsPage'

export const MOBILE_FULLSCREEN_CONTROLS_MS = 5000

/**
 * Over the full-screen visuals: nothing until the screen is tapped, then the pads and an Exit button, which hide again after a few seconds
 * without a touch. They are on the TV too while mirroring, which is why they do not stay.
 */
export function MobileFullscreenControls({ onExit }: { onExit: () => void }) {
  const [shown, setShown] = useState(false)
  const timer = useRef<number | null>(null)
  const clear = () => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null }
  const show = useCallback(() => {
    clear()
    setShown(true)
    timer.current = window.setTimeout(() => setShown(false), MOBILE_FULLSCREEN_CONTROLS_MS)
  }, [])
  useEffect(() => clear, [])

  return <div className="mobile-fullscreen" data-shown={shown || undefined}>
    {!shown && <button type="button" className="mobile-fullscreen-reveal" aria-label="Show controls" onClick={show} />}
    {/* Kept mounted while hidden, so the pad bank stays where it was left. */}
    <div className="mobile-fullscreen-panel" aria-hidden={!shown} onPointerDown={show}
      onClick={event => { if (event.target === event.currentTarget) { clear(); setShown(false) } }}>
      <IconChipButton labeled className="mobile-fullscreen-exit" icon={<AppIcon kind="close" size={16} />} onClick={onExit}>Exit full screen</IconChipButton>
      <MobilePadsPage />
    </div>
  </div>
}
