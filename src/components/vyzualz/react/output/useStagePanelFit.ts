import { useLayoutEffect, type RefObject } from 'react'
import type { PerformanceSize } from './performanceOutputGeometry'

/** The least the track map keeps in a window too short for both; the Visualizer panel narrows to leave it. */
export const MIN_FILLED_SURFACE_HEIGHT = 112
const PANEL_RATIO = 16 / 9

/** The largest panel whose picture area (inside its border) is 16:9, leaving `reserved` px under it. */
export function fitStagePanel(column: PerformanceSize, reserved: number, border: number): PerformanceSize {
  const tallest = Math.max(0, column.height - reserved - border)
  const inner = Math.min(tallest, Math.max(0, column.width - border) / PANEL_RATIO)
  return { width: inner * PANEL_RATIO + border, height: inner + border }
}

/**
 * Sizes the Visualizer panel to 16:9 and leaves the rest of the centre column to the timeline workspace.
 * `surfaceHeight` is what the user dragged the timeline to: asking for more than the leftover narrows the panel.
 * Publishes the size on the column; reactView.css applies it.
 */
export function useStagePanelFit(columnRef: RefObject<HTMLElement | null>, { enabled, expanded, surfaceHeight, hasWorkspace }: {
  enabled: boolean
  expanded: boolean
  hasWorkspace: boolean
  surfaceHeight: number | null
}) {
  useLayoutEffect(() => {
    const column = columnRef.current
    if (!column || !enabled) return
    const stage = column.querySelector<HTMLElement>(':scope > .rv-canvas-wrap')
    if (!stage) return
    const workspace = column.querySelector<HTMLElement>(':scope > .rv-lower-workspace')
    const toolbar = workspace?.querySelector<HTMLElement>('.rv-lower-workspace-toolbar') ?? null
    const clear = () => {
      column.removeAttribute('data-stage-fit')
      column.style.removeProperty('--rv-stage-fit-width')
      column.style.removeProperty('--rv-stage-fit-height')
    }
    const measure = () => {
      const size = { width: column.clientWidth, height: column.clientHeight }
      if (size.width <= 0 || size.height <= 0) return clear()
      const below = workspace
        ? (parseFloat(getComputedStyle(column).rowGap) || 0)
          + (workspace.offsetHeight - workspace.clientHeight)
          + (toolbar?.offsetHeight ?? 0)
          + (expanded ? surfaceHeight ?? MIN_FILLED_SURFACE_HEIGHT : 0)
        : 0
      const panel = fitStagePanel(size, below, stage.offsetHeight - stage.clientHeight)
      column.style.setProperty('--rv-stage-fit-width', `${panel.width}px`)
      column.style.setProperty('--rv-stage-fit-height', `${panel.height}px`)
      column.setAttribute('data-stage-fit', expanded ? 'fill' : 'centred')
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(column)
    if (toolbar) observer?.observe(toolbar)
    return () => { observer?.disconnect(); clear() }
  }, [columnRef, enabled, expanded, surfaceHeight, hasWorkspace])
}
