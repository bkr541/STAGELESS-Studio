import { Children, forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { iconChipIconKind, iconChipLabelText } from './iconChipIcon'
import './canonicalControls.css'

export interface IconChipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 'primary' is the tone-filled emphasis state; 'default' is the quiet, neutral chip. */
  tone?: 'primary' | 'default'
  /** The glyph. When omitted it is chosen from the label (see iconChipIcon.ts). */
  icon?: ReactNode
  /**
   * Draws the label next to the icon instead of icon-only. Use it where the action's words matter and a bare icon would be
   * ambiguous: confirmation dialogs and other confirm / cancel prompts. Everywhere else a chip is icon-only.
   */
  labeled?: boolean
}

/**
 * Canonical DRMVYZ action button from Layout Lab's "Icon Chip" treatment. It is icon-only, like Media Manager's Edit transform
 * toolbar: the children are the action's name, kept as the tooltip, the accessible name and visually hidden text. A `labeled` chip
 * draws that name beside the icon (confirmation dialogs).
 */
export const IconChipButton = forwardRef<HTMLButtonElement, IconChipButtonProps>(function IconChipButton({
  tone = 'default',
  icon,
  labeled = false,
  className = '',
  type = 'button',
  children,
  title,
  ...props
}, ref) {
  // Children with text are the action's name; children without text (an <AppIcon> passed as a child) are the glyph itself.
  const parts = Children.toArray(children)
  const named = parts.filter(part => iconChipLabelText(part) !== '')
  const drawn = parts.filter(part => iconChipLabelText(part) === '')
  const label = iconChipLabelText(named)
  const glyph = icon ?? (drawn.length ? drawn : label ? <AppIcon kind={iconChipIconKind(label)} size={16} color="currentColor" /> : null)
  const classes = ['dv-icon-chip', labeled ? 'dv-icon-chip--labeled' : 'dv-icon-chip--icon-only', tone === 'primary' ? 'dv-icon-chip--primary' : '', className].filter(Boolean).join(' ')
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      className={classes}
      title={title ?? (label || undefined)}
      aria-label={props['aria-label'] ?? (label || undefined)}
    >
      {glyph != null && <span className="dv-icon-chip__icon" aria-hidden="true">{glyph}</span>}
      {label && <span className="dv-icon-chip__label">{named}</span>}
    </button>
  )
})
