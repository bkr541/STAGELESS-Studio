import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { AppIcon } from '../../components/shared/icons/AppIcon'
import { ConfirmDialog } from '../../components/vyzualz/react/controls/ConfirmDialog'
import { IconChipButton } from '../../components/vyzualz/react/controls/IconChipButton'
import { UnderlineDropdown } from '../../components/vyzualz/react/controls/UnderlineDropdown'
import { UnderlineTabs, type UnderlineTabOption } from '../../components/vyzualz/react/controls/UnderlineTabs'

/**
 * The shared layout of every Admin Console page: breadcrumb, title, one line of purpose and the page's main action; then the page's own tabs, toolbar and
 * records; a footer line of counts; and, over the page, the drawer for the record being worked on.
 */
export function AdminPage({ crumb, title, description, action, footer, drawer, children }: {
  crumb: string; title: string; description: string; action?: ReactNode; footer?: ReactNode; drawer?: ReactNode; children: ReactNode
}) {
  return (
    <section className="adm-page" aria-label={title}>
      {/* While a drawer is open the page behind it takes no clicks and no focus. */}
      <div className="adm-page-content" ref={element => { element?.toggleAttribute('inert', Boolean(drawer)) }}>
        <header className="adm-page-head">
          <div className="adm-page-heading">
            <p className="adm-crumb">Admin Console / {crumb}</p>
            <h2 className="adm-page-title">{title}</h2>
            <p className="adm-page-sub">{description}</p>
          </div>
          {action}
        </header>
        {children}
        {footer && <footer className="adm-foot">{footer}</footer>}
      </div>
      {drawer}
    </section>
  )
}

/** The "···" at the end of a record row: opens the record in the drawer, as clicking the row does. */
export function RowOpenButton({ label, expanded, controls, onOpen }: { label: string; expanded?: boolean; controls?: string; onOpen: () => void }) {
  return (
    <button type="button" className="adm-row-action" aria-label={label} title="Open details" aria-expanded={expanded} aria-controls={controls}
      onClick={event => { event.stopPropagation(); onOpen() }}>
      <AppIcon kind="more" size={16} color="currentColor" aria-hidden="true" />
    </button>
  )
}

/** The page's main action, top right. */
export function AdminPrimaryAction({ children, onClick, disabled }: { children: string; onClick: () => void; disabled?: boolean }) {
  return <IconChipButton labeled tone="primary" disabled={disabled} onClick={onClick} icon={<AppIcon kind="plus" size={12} color="currentColor" aria-hidden="true" />}>{children}</IconChipButton>
}

/** The record drawer: slides over the page from the right. Closes with its × button, the dimmed page behind it, or Escape. */
export function AdminDrawer<T extends string>({ id, label, eyebrow, title, tabs, tab, onTab, onClose, footer, children }: {
  id?: string; label: string; eyebrow: string; title: ReactNode
  tabs?: readonly UnderlineTabOption<T>[]; tab?: T; onTab?: (tab: T) => void
  onClose: () => void; footer?: ReactNode; children: ReactNode
}) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    return () => { if (opener?.isConnected) opener.focus() }
  }, [])
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    // An open menu or confirmation inside the drawer takes Escape for itself.
    if ((event.target as HTMLElement).closest('[role="listbox"], [role="alertdialog"], [aria-expanded="true"]')) return
    event.stopPropagation()
    onClose()
  }
  return (
    <div className="adm-overlay" onKeyDown={onKeyDown}>
      <button type="button" className="adm-scrim" tabIndex={-1} aria-label="Close the drawer" onClick={onClose} />
      <aside id={id} ref={panel} className="adm-drawer" role="dialog" aria-label={label} tabIndex={-1}>
        <header className="adm-drawer-head">
          <div className="adm-drawer-heading">
            <p className="adm-crumb">{eyebrow}</p>
            <h3 className="adm-drawer-title">{title}</h3>
          </div>
          <button type="button" className="adm-drawer-close" aria-label="Close" onClick={onClose}><AppIcon kind="close" size={12} color="currentColor" aria-hidden="true" /></button>
        </header>
        {tabs && tab !== undefined && onTab && <UnderlineTabs ariaLabel={`${label} sections`} tabs={tabs} activeTab={tab} onChange={onTab} className="adm-drawer-tabs dv-underline-tabs--wrap" />}
        <div className="adm-drawer-body rv-inspector-scroll">{children}</div>
        {footer && <footer className="adm-drawer-foot">{footer}</footer>}
      </aside>
    </div>
  )
}

/** The footer's usual pair: Close, then the drawer's one main action. */
export function DrawerActions({ onClose, children, busy }: { onClose: () => void; children?: ReactNode; busy?: boolean }) {
  return <div className="adm-drawer-actions"><IconChipButton labeled disabled={busy} onClick={onClose}>Close</IconChipButton>{children}</div>
}

/** Asked before closing a drawer would throw typed changes away. */
export function DiscardChangesDialog({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  return <ConfirmDialog title="Discard unsaved changes?" message="What you changed in this drawer has not been saved." confirmLabel="Discard" cancelLabel="Keep editing" onCancel={onKeep} onConfirm={onDiscard} />
}

/** Shows and hides the page's filter row, and says how many filters are on. */
export function FiltersButton({ open, count, controls, onToggle }: { open: boolean; count: number; controls: string; onToggle: () => void }) {
  return (
    <IconChipButton labeled tone={open || count > 0 ? 'primary' : 'default'} aria-expanded={open} aria-controls={open ? controls : undefined} onClick={onToggle}
      icon={<AppIcon kind="sliders" size={12} color="currentColor" aria-hidden="true" />}>{count > 0 ? `Filters (${count})` : 'Filters'}</IconChipButton>
  )
}

/** A sort dropdown with the arrow that flips its direction. */
export function SortControl({ id, label, value, options, direction, onChange, onDirection }: {
  id: string; label: string; value: string; options: { value: string; label: string }[]; direction: 'asc' | 'desc'
  onChange: (value: string) => void; onDirection: () => void
}) {
  return (
    <div className="adm-sort-control">
      <UnderlineDropdown id={id} value={value} onChange={onChange} ariaLabel={label} menuLabel="Sort" title="Sort" size="dense" menuWidth={190} menuAlign="end" showDescriptions={false} options={options} />
      <button type="button" className="adm-sort-direction" aria-label={direction === 'asc' ? 'Sorted ascending. Switch to descending' : 'Sorted descending. Switch to ascending'}
        title={direction === 'asc' ? 'Ascending' : 'Descending'} onClick={onDirection}>
        <AppIcon kind={direction === 'asc' ? 'up' : 'down'} size={14} color="currentColor" aria-hidden="true" />
      </button>
    </div>
  )
}
