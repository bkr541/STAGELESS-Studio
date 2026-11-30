import { useId, type ReactNode } from 'react'
import { IconChipButton } from '../react/controls/IconChipButton'

/**
 * A settings row whose control is an icon-only action. It uses ToggleRow's markup (label on the left, control on the
 * right, optional description below), so action buttons line up exactly with the toggles in the same group.
 */
export function SettingsActionRow({ label, icon, onClick, description, descriptionRole, disabled, title }: {
  label: string
  icon: ReactNode
  onClick: () => void
  description?: ReactNode
  /** 'status' announces description changes (e.g. "Copied to clipboard."). */
  descriptionRole?: 'status'
  disabled?: boolean
  title?: string
}) {
  const id = useId()
  return (
    <div className={`rv-ctrl-toggle-row${disabled ? ' rv-ctrl-toggle-row--disabled' : ''}`}>
      <div className="rv-ctrl-toggle-line">
        <span className="rv-ctrl-label-cluster">
          <span className="rv-ctrl-label" id={`${id}-label`}>{label}</span>
        </span>
        <IconChipButton
          className="dv-icon-chip--icon-only"
          icon={icon}
          onClick={onClick}
          disabled={disabled}
          title={title ?? label}
          aria-labelledby={`${id}-label`}
          aria-describedby={description ? `${id}-description` : undefined}
        />
      </div>
      {description && (
        <span id={`${id}-description`} className="rv-ctrl-description" role={descriptionRole} aria-live={descriptionRole ? 'polite' : undefined}>
          {description}
        </span>
      )}
    </div>
  )
}
