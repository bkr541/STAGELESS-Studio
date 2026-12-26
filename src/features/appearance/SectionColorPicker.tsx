import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { SECTION_COLOR_PRESETS } from './sectionColors'

// The same footprint as the standard colour picker popover (PaletteColorRow in ReactControlRows.tsx).
const POPOVER_WIDTH = 264
const POPOVER_GAP = 8
const POPOVER_MARGIN = 12

interface SectionColorPickerProps {
  /** Names the colour block and its popover, e.g. "Drop color". */
  label: string
  value: string
  /** STAGELESS's own colour for this row, marked in the grid; omit for the user's own names. */
  defaultColor?: string
  onChange: (color: string) => void
}

/** A rectangular colour block that opens a popover of preset colours. */
export function SectionColorPicker({ label, value, defaultColor, onChange }: SectionColorPickerProps) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const close = (restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  // Below the block with their right edges aligned, or above when there is more room there.
  useLayoutEffect(() => {
    if (!open) { setPosition(null); return }
    const trigger = triggerRef.current
    const ownerWindow = trigger?.ownerDocument.defaultView
    if (!trigger || !ownerWindow) return
    const place = () => {
      const popover = popoverRef.current
      if (!popover) return
      const rect = trigger.getBoundingClientRect()
      const { width, height } = popover.getBoundingClientRect()
      const below = ownerWindow.innerHeight - rect.bottom - POPOVER_GAP - POPOVER_MARGIN
      const above = rect.top - POPOVER_GAP - POPOVER_MARGIN
      const top = below >= height || below >= above ? rect.bottom + POPOVER_GAP : Math.max(POPOVER_MARGIN, rect.top - POPOVER_GAP - height)
      const left = Math.max(POPOVER_MARGIN, Math.min(rect.right - width, ownerWindow.innerWidth - width - POPOVER_MARGIN))
      setPosition({ left, top })
    }
    place()
    ownerWindow.addEventListener('resize', place)
    ownerWindow.addEventListener('scroll', place, true)
    return () => {
      ownerWindow.removeEventListener('resize', place)
      ownerWindow.removeEventListener('scroll', place, true)
    }
  }, [open])

  // Focus the current colour once the popover can take focus.
  const placed = position !== null
  useEffect(() => {
    if (!placed) return
    const popover = popoverRef.current
    const target = popover?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ?? popover?.querySelector('button')
    target?.focus()
  }, [placed])

  // Outside press and Escape close it. The key listener runs before the settings window's own, which would otherwise
  // close the whole window on Escape and pull Tab out of the popover.
  useEffect(() => {
    if (!open) return
    const ownerDocument = triggerRef.current?.ownerDocument
    if (!ownerDocument) return
    const onPointerDown = (event: Event) => {
      const target = event.target as Node | null
      if (target && (popoverRef.current?.contains(target) || triggerRef.current?.contains(target))) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Tab') return
      event.preventDefault()
      event.stopPropagation()
      close(true)
    }
    ownerDocument.addEventListener('pointerdown', onPointerDown, true)
    ownerDocument.addEventListener('keydown', onKeyDown, true)
    return () => {
      ownerDocument.removeEventListener('pointerdown', onPointerDown, true)
      ownerDocument.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  /** Arrow keys move through the grid of eight columns. */
  const moveFocus = (key: string, from: number) => {
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 } as Record<string, number>)[key]
    if (!step) return false
    popoverRef.current?.querySelectorAll('button')[from + step]?.focus()
    return true
  }

  const current = value.toLowerCase()
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="vsm-section-color-block"
        style={{ background: value }}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-color={current}
        onClick={() => setOpen(isOpen => !isOpen)}
      />
      {open && triggerRef.current && createPortal((
        <div
          ref={popoverRef}
          className="rv-ctrl-palette-popover vsm-section-color-popover"
          data-ui-theme={triggerRef.current.closest('[data-ui-theme]')?.getAttribute('data-ui-theme') ?? undefined}
          data-ui-typography={triggerRef.current.closest('[data-ui-typography]')?.getAttribute('data-ui-typography') ?? undefined}
          role="dialog"
          aria-label={label}
          style={{ position: 'fixed', left: position?.left ?? 0, top: position?.top ?? 0, width: POPOVER_WIDTH, visibility: position ? 'visible' : 'hidden' } satisfies CSSProperties}
        >
          <div className="vsm-section-color-grid">
            {SECTION_COLOR_PRESETS.map((preset, index) => (
              <button
                key={preset}
                type="button"
                className={`vsm-section-color-preset${preset === defaultColor ? ' is-default' : ''}`}
                style={{ background: preset }}
                aria-label={preset === defaultColor ? `${preset} (default)` : preset}
                title={preset === defaultColor ? 'Default color' : undefined}
                aria-pressed={preset === current}
                onClick={() => { onChange(preset); close(true) }}
                onKeyDown={event => { if (moveFocus(event.key, index)) event.preventDefault() }}
              />
            ))}
          </div>
        </div>
      ), triggerRef.current.ownerDocument.body)}
    </>
  )
}
