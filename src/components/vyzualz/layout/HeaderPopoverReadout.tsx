import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { InfoPopover } from '../../shared/InfoPopover'
import './HeaderReadout.css'

/**
 * A header readout that opens a live, non-blocking information popover (the same shell HEALTH uses). `children` are the readout's
 * values as they show in the header; `popover` is the body, mounted only while open so it can subscribe to live data freely.
 */
export function HeaderPopoverReadout({ label, title, ariaLabel, readout, popoverTitle, headerIcon, footer, popover, children }: {
  label: string
  title?: string
  ariaLabel: string
  /** Identifies the readout in `data-performance-readout`. */
  readout: string
  popoverTitle: string
  headerIcon: ReactNode
  footer?: ReactNode
  popover: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = `vz-readout-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  useEffect(() => {
    if (!open) return
    const owner = trigger.current?.ownerDocument, win = owner?.defaultView
    if (!owner || !win) return
    const frame = win.requestAnimationFrame(() => owner.getElementById(id)?.querySelector<HTMLButtonElement>('button')?.focus())
    return () => win.cancelAnimationFrame(frame)
  }, [id, open])

  return <>
    <button type="button" ref={trigger} className="vz-header-readout vz-health-trigger" data-performance-readout={readout} title={title}
      aria-label={ariaLabel} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(value => !value)}>
      <span className="vz-header-readout-label">{label}</span>
      <span className="vz-header-readout-values">{children}</span>
    </button>
    <InfoPopover id={id} open={open} anchorRef={trigger} title={popoverTitle} closeLabel={`Close ${popoverTitle.toLowerCase()}`}
      placement="below" align="end" width={320} offset={8} className="vz-health-popover vz-perf-popover" showBackdrop={false}
      onOpenChange={setOpen} headerIcon={headerIcon} footer={footer}>
      {popover}
    </InfoPopover>
  </>
}
