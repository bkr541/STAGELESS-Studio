import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AppIcon } from '../../../shared/icons/AppIcon'
import '../../shared/notificationDrawer.css'

const EXIT_FALLBACK_MS = 450

/**
 * The Track Timeline's Audio Intelligence panel: a right-edge drawer drawn like the Notifications drawer. It starts below
 * the view header, so the header button that opens it can also close it. Its content stays mounted while closed, which
 * keeps the groups the user collapsed and the scroll position.
 */
export function TrackTimelineAnalysisDrawer({ id, open, onClose, children }: { id: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  const closing = shown && !open
  const overlayRef = useRef<HTMLDivElement>(null)

  // On the drawer's own document (the timeline is a pop-up window), and stopped there: the window's Escape closes the pop-up.
  useEffect(() => {
    if (!open) return
    const ownerDocument = overlayRef.current?.ownerDocument
    if (!ownerDocument) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }
    ownerDocument.addEventListener('keydown', onKeyDown)
    return () => ownerDocument.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  // For when no exit animation runs (animations disabled).
  useEffect(() => {
    if (!closing) return
    const timer = window.setTimeout(() => setShown(false), EXIT_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [closing])

  return (
    <div ref={overlayRef} id={id} className={`vz-notifications-overlay vz-notifications-overlay--container ttv-analysis-overlay${closing ? ' is-closing' : ''}`} hidden={!shown}>
      <button type="button" className="vz-notifications-scrim" aria-label="Close Audio Intelligence" onClick={onClose} />
      <aside
        className="vz-notifications-drawer ttv-analysis-drawer"
        role="dialog"
        aria-label="Audio Intelligence"
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && closing) setShown(false)
        }}
      >
        <header className="vz-notifications-header">
          <span>Audio Intelligence</span>
          <button type="button" className="vz-notifications-close" onClick={onClose} aria-label="Close Audio Intelligence"><AppIcon kind="close" size={12} /></button>
        </header>
        <div
          className="ttv-analysis-panel-body"
          tabIndex={0}
          role="region"
          aria-label="Scrollable Audio Intelligence details"
        >
          {children}
        </div>
      </aside>
    </div>
  )
}
