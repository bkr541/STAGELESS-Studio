import { AppIcon } from '../../shared/icons/AppIcon'
import { IconChipButton } from '../react/controls/IconChipButton'

export function MobileCastButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  // The header-notifications class is what makes a header chip clickable, and keeps this button identical to the bell beside it.
  return <button type="button" className="vsm-settings-btn vz-header-status-chip vz-header-chip vz-header-chip--square vz-header-notifications"
    aria-label="Show on a TV" title="Show on a TV" aria-expanded={open} onClick={onToggle}>
    <AppIcon kind="cast" size={18} />
  </button>
}

/**
 * How to put the visuals on a TV. A web page cannot start Screen Mirroring, so this is a guide: the user turns it on in Control Center, and
 * Full screen shows a clean picture for it. Rendered beside the header, not among its actions, whose button styles would reshape these.
 */
export function MobileCastPanel({ onFullscreen, hasScene, userAgent = navigator.userAgent }: {
  onFullscreen: () => void
  hasScene: boolean
  userAgent?: string
}) {
  const steps = /Android/i.test(userAgent)
    ? ['Swipe down from the top of the screen', 'Tap Cast, Screen Cast or Smart View', 'Choose your TV', 'Turn your phone sideways']
    : ['Swipe down from the top-right corner', 'Tap the Screen Mirroring button', 'Choose your TV', 'Turn your phone sideways']
  return <div className="mobile-header-panel mobile-cast-panel fw-surface" role="group" aria-label="Show on a TV">
    <strong className="mobile-cast-title">Show on a TV</strong>
    <ol className="mobile-cast-steps">{steps.map(step => <li key={step}>{step}</li>)}</ol>
    <IconChipButton labeled tone="primary" icon={<AppIcon kind="open" size={16} />} disabled={!hasScene} onClick={onFullscreen}>Full screen</IconChipButton>
    <p className="mobile-cast-note">{hasScene
      ? 'The TV shows your whole phone screen. In full screen, tap to show the pads; they hide again on their own.'
      : 'Choose a scene first.'}</p>
  </div>
}
