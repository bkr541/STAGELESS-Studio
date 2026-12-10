import { AppIcon } from '../../../shared/icons/AppIcon'
import { Children, Fragment, cloneElement, isValidElement, useId, useState, type ReactNode } from 'react'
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
  /** The affected object's name or saved identity, shown in the supporting message. */
  subject?: string
  tone?: NoticeCardTone
  role?: 'status' | 'alert'
  ariaLabel?: string
  onDismiss?: () => void
  dismissLabel?: string
  onOpen?: () => void
  openLabel?: string
  /** A button for what the notice asks (an icon chip). It sits in the card's right column, between the close button and the details arrow. */
  action?: ReactNode
  /** More about this specific problem. Adds a down arrow at the bottom of the right column; the details open below the description. */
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

/** True when a node holds anything to show: text other than whitespace, or any element. */
function hasContent(node: ReactNode): boolean {
  return Children.toArray(node).some(child => (typeof child === 'string' ? child.trim().length > 0 : true))
}

/**
 * The card's buttons live in its right column, so any `IconChipButton` a producer wrote into the supporting content (a Retry chip after the
 * text, a Save chip in a button wrapper) is lifted out of it, keeping its order; a wrapper left empty is dropped. Only plain HTML elements and
 * fragments are searched: a chip inside another component stays where it is. New cards should pass their button as `action`.
 */
export function extractNoticeActions(node: ReactNode, actions: ReactNode[] = []): { rest: ReactNode[]; actions: ReactNode[] } {
  const rest: ReactNode[] = []
  for (const child of Children.toArray(node)) {
    if (!isValidElement<{ children?: ReactNode }>(child)) { rest.push(child); continue }
    if (child.type === IconChipButton) { actions.push(child); continue }
    const searchable = child.type === Fragment || typeof child.type === 'string'
    if (!searchable || child.props.children == null) { rest.push(child); continue }
    const before = actions.length
    const inner = extractNoticeActions(child.props.children, actions).rest
    if (actions.length === before) { rest.push(child); continue }
    if (child.type === Fragment) rest.push(...inner)
    else if (hasContent(inner)) rest.push(cloneElement(child, undefined, inner))
  }
  return { rest, actions }
}

/** Every action button on a card is the regular, uncoloured chip: a producer's `tone="primary"` (or a primary / danger class) is dropped here, and the CSS keeps any other button neutral too. */
function quietNoticeAction(node: ReactNode): ReactNode {
  if (!isValidElement<{ tone?: string; className?: string }>(node) || node.type !== IconChipButton) return node
  const className = (node.props.className ?? '').split(/\s+/).filter(name => name && name !== 'dv-icon-chip--primary' && name !== 'dv-icon-chip--danger').join(' ')
  return cloneElement(node, { tone: 'default', className: className || undefined })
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
  subject,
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
  const { rest, actions } = extractNoticeActions(children)
  const body = <div className="dv-notice-body">{subject?.trim() && <span className="dv-notice-subject">{subject.trim()}: </span>}{!hasNoticeText(rest) && <>{FALLBACK_COPY[tone].body}{' '}</>}{rest}</div>
  return (
    <div className={`dv-notice${className ? ` ${className}` : ''}`} data-tone={tone} role={role} aria-label={ariaLabel}>
      <div className="dv-notice-hdr">
        <span className="dv-notice-icon"><NoticeCardIcon /></span>
        <strong className="dv-notice-title">{hasNoticeText(title) ? title : FALLBACK_COPY[tone].title}</strong>
      </div>
      {body}
      {details && detailsOpen && <div id={detailsId} className="dv-notice-details">{details}</div>}
      <div className="dv-notice-side">
        <div className="dv-notice-side-top">
          {onDismiss && <button type="button" className="dv-notice-dismiss" onClick={onDismiss} aria-label={dismissLabel} title={dismissLabel}><AppIcon kind="close" size={16} color="currentColor" /></button>}
        </div>
        <div className="dv-notice-action">
          {quietNoticeAction(action)}
          {actions.map(quietNoticeAction)}
          {onOpen && <IconChipButton className="dv-notice-open" onClick={onOpen} aria-label={openLabel} title={openLabel} icon={<AppIcon kind="open" size={12} />} />}
        </div>
        <div className="dv-notice-side-bottom">
          {details && (
            <button type="button" className="dv-notice-details-toggle" aria-expanded={detailsOpen} aria-controls={detailsId} aria-label={detailsOpen ? 'Hide Details' : 'Show Details'} title={detailsOpen ? 'Hide Details' : 'Show Details'} onClick={() => setDetailsOpen(open => !open)}>
              <AppIcon kind="chevronDown" size={16} color="currentColor" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
