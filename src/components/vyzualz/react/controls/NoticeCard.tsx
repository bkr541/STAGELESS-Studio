import { AppIcon } from '../../../shared/icons/AppIcon'
import { Children, Fragment, isValidElement, useId, useState, type ReactNode } from 'react'
import { IconChipButton } from './IconChipButton'
import './canonicalControls.css'

// ── NoticeCard ────────────────────────────────────────────────────────────
//
// Canonical DRMVYZ warning/notification treatment. Production source of
// truth for Layout Lab → Template's "Inline Flag" notice style: a thin
// tone-colored accent line, a small icon, a required title, and body copy.

export type NoticeCardTone = 'info' | 'warning' | 'error' | 'success'

export interface NoticeCardProps {
  title: ReactNode
  tone?: NoticeCardTone
  role?: 'status' | 'alert'
  ariaLabel?: string
  onDismiss?: () => void
  dismissLabel?: string
  onOpen?: () => void
  openLabel?: string
  /** A button for what the notice asks (an icon chip), shown to the right of the supporting text on the same row. */
  action?: ReactNode
  /** More about this specific problem. Adds "Show Details" at the card's bottom right, which opens it downward. */
  details?: ReactNode
  className?: string
  /** Supporting explanation; empty or action-only content receives visible fallback copy. */
  children?: ReactNode
}

/** Empty fragments, conditional branches and action-only content are not supporting copy. */
export function hasNoticeText(node: ReactNode): boolean {
  return Children.toArray(node).some(child => {
    if (typeof child === 'string') return child.trim().length > 0
    if (typeof child === 'number') return true
    if (!isValidElement<{ children?: ReactNode }>(child)) return false
    if (child.type === Fragment) return hasNoticeText(child.props.children)
    // Custom components/icons may render nothing; never count an action as explanatory text.
    return typeof child.type === 'string' && !['button', 'svg', 'input', 'img', 'select'].includes(child.type)
      && hasNoticeText(child.props.children)
  })
}

const FALLBACK_COPY: Record<NoticeCardTone, { title: string; body: string }> = {
  info: { title: 'Status update', body: 'Review the related workspace for details about this status.' },
  success: { title: 'Action completed', body: 'The requested action completed successfully.' },
  warning: { title: 'Review required', body: 'Review the related settings before continuing with this action.' },
  error: { title: 'Action needs attention', body: 'Review the related workspace and resolve this issue before trying again.' },
}

function NoticeCardIcon() {
  return <AppIcon kind="info" />
}

export interface NoticeDetailGroup { heading: string; rows: readonly { label: string; value: string }[] }

/** Labelled facts for a card's `details`: one heading per item, then a label and value per row. */
export function NoticeDetailList({ groups }: { groups: readonly NoticeDetailGroup[] }) {
  return <>{groups.map((group, index) => (
    <section key={`${group.heading}-${index}`} className="dv-notice-detail-group">
      <h4 className="dv-notice-detail-heading">{group.heading}</h4>
      <dl>{group.rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
    </section>
  ))}</>
}

export function NoticeCard({
  title,
  tone = 'info',
  role = 'status',
  ariaLabel,
  onDismiss,
  dismissLabel = 'Dismiss',
  onOpen,
  openLabel = 'Open',
  action,
  details,
  className = '',
  children,
}: NoticeCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const detailsId = useId()
  const body = <div className="dv-notice-body">{!hasNoticeText(children) && <>{FALLBACK_COPY[tone].body}{' '}</>}{children}</div>
  return (
    <div className={`dv-notice${className ? ` ${className}` : ''}`} data-tone={tone} role={role} aria-label={ariaLabel}>
      <div className="dv-notice-hdr">
        <span className="dv-notice-icon"><NoticeCardIcon /></span>
        <strong className="dv-notice-title">{hasNoticeText(title) ? title : FALLBACK_COPY[tone].title}</strong>
        {onDismiss && (
          <IconChipButton className="dv-notice-dismiss" onClick={onDismiss} aria-label={dismissLabel} icon={<AppIcon kind="close" size={12} />} />
        )}
      </div>
      {action ? <div className="dv-notice-row">{body}<div className="dv-notice-action">{action}</div></div> : body}
      {details && (
        <>
          <div className="dv-notice-footer">
            <button type="button" className="dv-notice-details-toggle" aria-expanded={detailsOpen} aria-controls={detailsId} onClick={() => setDetailsOpen(open => !open)}>
              {detailsOpen ? 'Hide Details' : 'Show Details'}
            </button>
          </div>
          {detailsOpen && <div id={detailsId} className="dv-notice-details">{details}</div>}
        </>
      )}
      {onOpen && (
        <div className="dv-notice-actions">
          <IconChipButton className="dv-notice-open" onClick={onOpen} aria-label={openLabel} title={openLabel} icon={<AppIcon kind="open" size={12} />} />
        </div>
      )}
    </div>
  )
}
