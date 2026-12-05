import { useState } from 'react'
import { useVisualStore } from '../../../stores/visualStore'
import { RENDER_QUALITY_OPTIONS, isRenderQuality } from '../../../features/systemSettings/systemSettingsTypes'
import { AppIcon } from '../../shared/icons/AppIcon'
import { SelectRow } from '../react/ReactControlRows'

const QUALITY_OPTIONS = RENDER_QUALITY_OPTIONS.map(level => ({ value: level, label: level }))

/** The phone's own settings, behind a header button. Quality belongs to this device only; it is not copied from or to the account. */
export function MobileSettingsButton() {
  const [open, setOpen] = useState(false)
  const renderQuality = useVisualStore(state => state.renderQuality)
  const setRenderQuality = useVisualStore(state => state.setRenderQuality)
  return <>
    <button type="button" // The header-notifications class is what makes a header chip clickable, and keeps this button identical to the bell beside it.
      className="vsm-settings-btn vz-header-status-chip vz-header-chip vz-header-chip--square vz-header-notifications"
      aria-label="Phone settings" title="Phone settings" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <AppIcon kind="settings" size={18} />
    </button>
    {open && <div className="mobile-settings fw-surface" role="group" aria-label="Phone settings">
      <SelectRow label="Quality" value={renderQuality} options={QUALITY_OPTIONS}
        onChange={value => { if (isRenderQuality(value)) setRenderQuality(value) }}
        description={renderQuality === 'Auto' ? 'This phone adjusts detail to keep frames smooth.' : `This phone always renders at ${renderQuality} quality.`} />
    </div>}
  </>
}
