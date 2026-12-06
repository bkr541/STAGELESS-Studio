import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** The row height used until a real row has been measured. */
const FALLBACK_ROW_HEIGHT = 76
/** Rows kept above and below the visible ones, so a short scroll never shows an empty gap. */
const BUFFER_ROWS = 8

interface Measured { top: number; height: number; head: number; row: number }

/**
 * Renders only the table rows near the viewport. The Scene Catalog lists every shipped scene (186), each with a thumbnail, and some thumbnails are drawn live; keeping
 * every row in the page made scrolling stall for seconds. The rows are the same height, so the rows above and below the window are stood in for by one spacer each.
 * While the scroll area has no height yet (before the first layout, or in a test DOM) every row is rendered.
 */
export function useWindowedRows(count: number, enabled: boolean) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  // The row height is read from the first row once, then kept: re-reading it on every render would let a row a pixel taller or shorter move the window back and forth.
  const calibrated = useRef(false)
  const [measured, setMeasured] = useState<Measured>({ top: 0, height: 0, head: 0, row: FALLBACK_ROW_HEIGHT })

  const measure = useCallback(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const row = calibrated.current ? null : wrap.querySelector<HTMLElement>('tbody tr[data-preset-id]')
    if (row?.offsetHeight) calibrated.current = true
    const head = wrap.querySelector<HTMLElement>('thead')
    setMeasured(current => {
      const next = { top: wrap.scrollTop, height: wrap.clientHeight, head: head?.offsetHeight ?? current.head, row: row?.offsetHeight || current.row }
      return next.top === current.top && next.height === current.height && next.head === current.head && next.row === current.row ? current : next
    })
  }, [])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!enabled || !wrap) return
    let frame = 0
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure() }) }
    wrap.addEventListener('scroll', schedule, { passive: true })
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
    observer?.observe(wrap)
    measure()
    return () => { wrap.removeEventListener('scroll', schedule); observer?.disconnect(); if (frame) cancelAnimationFrame(frame) }
  }, [enabled, measure])

  // A new list (a filter, a sort) can change what the window should be; measuring again settles it.
  useLayoutEffect(() => { if (enabled) measure(); else calibrated.current = false }, [count, enabled, measure])

  const windowed = enabled && measured.height > 0
  const rowHeight = measured.row
  const bodyTop = Math.max(0, measured.top - measured.head)
  const first = windowed ? Math.min(Math.max(0, count - 1), Math.max(0, Math.floor(bodyTop / rowHeight) - BUFFER_ROWS)) : 0
  const last = windowed ? Math.min(count, Math.ceil((bodyTop + measured.height) / rowHeight) + BUFFER_ROWS) : count

  /** Scrolls the list just far enough that the row at `index` is fully showing (used when the arrow keys move the selection). */
  const ensureVisible = useCallback((index: number) => {
    const wrap = wrapRef.current
    if (!wrap || index < 0) return
    const head = wrap.querySelector<HTMLElement>('thead')?.offsetHeight ?? 0
    const top = head + index * rowHeight, bottom = top + rowHeight
    if (top - head < wrap.scrollTop) wrap.scrollTop = top - head
    else if (bottom > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = bottom - wrap.clientHeight
  }, [rowHeight])

  return { wrapRef, windowed, first, last, topPad: first * rowHeight, bottomPad: Math.max(0, count - last) * rowHeight, ensureVisible }
}
