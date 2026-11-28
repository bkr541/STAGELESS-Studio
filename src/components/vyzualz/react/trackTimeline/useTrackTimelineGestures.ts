import { useEffect, useRef, type RefObject } from 'react'
import { moveTrackTimelineViewport, normalizeTrackTimelineViewport, type TrackTimelineViewport } from './trackTimelineViewport'
/** Coalesced playhead-centered zoom across every lane, including a portaled owner window. */
export function useTrackTimelineGestures(ref: RefObject<HTMLDivElement | null>, viewport: TrackTimelineViewport, duration: number, minimum: number, time: () => number, update: (v: TrackTimelineViewport) => void) {
  const latest = useRef({ viewport, duration, minimum, time, update }); latest.current = { viewport, duration, minimum, time, update }
  useEffect(() => {
    const node = ref.current, win = node?.ownerDocument.defaultView
    if (!node || !win) return
    let frame = 0, factor = 1, lastGesture = 0, suppressUntil = 0, gestureScale = 1, lastDistance = 0
    const pointers = new Map<number, { x: number; y: number }>()
    const inSurface = (e: Event) => e.target instanceof win.Element && !!e.target.closest('.ttv-detail-workspace,.ttv-overview-stack')
    const zoom = (scale: number) => {
      factor *= scale; suppressUntil = win.performance.now() + 350
      if (frame) return
      frame = win.requestAnimationFrame(() => {
        frame = 0; const s = latest.current, width = Math.max(s.minimum, Math.min(s.duration, (s.viewport.endSec - s.viewport.startSec) * factor)); factor = 1
        const current = s.time(), start = Math.max(0, Math.min(s.duration - width, current - width / 2))
        s.update(normalizeTrackTimelineViewport({ startSec: start, endSec: start + width }, s.duration, s.minimum))
      })
    }
    const wheel = (e: WheelEvent) => {
      if (!inSurface(e)) return
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); e.stopPropagation(); if (win.performance.now() - lastGesture > 80) zoom(Math.exp(e.deltaY * .01)) }
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.deltaX !== 0) { e.preventDefault(); const s = latest.current; s.update(moveTrackTimelineViewport(s.viewport, s.viewport.startSec + e.deltaX * (s.viewport.endSec - s.viewport.startSec) / 600, s.duration)) }
    }
    const gesture = (e: Event) => {
      if (!inSurface(e)) return
      e.preventDefault(); e.stopPropagation(); lastGesture = win.performance.now()
      const scale = (e as Event & { scale: number }).scale
      if (e.type === 'gesturestart') gestureScale = 1
      else if (e.type === 'gesturechange' && scale > 0) { zoom(gestureScale / scale); gestureScale = scale }
    }
    const pointerDown = (e: PointerEvent) => { if (e.pointerType === 'touch' && inSurface(e)) { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pointers.size === 2) lastDistance = distance() } }
    const distance = () => { const p = [...pointers.values()]; return p.length === 2 ? Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) : 0 }
    const pointerMove = (e: PointerEvent) => { if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const d = distance(); if (d && lastDistance) { e.preventDefault(); zoom(lastDistance / d) } lastDistance = d }
    const pointerUp = (e: PointerEvent) => { pointers.delete(e.pointerId); lastDistance = 0 }
    const click = (e: MouseEvent) => { if (inSurface(e) && win.performance.now() < suppressUntil) { e.preventDefault(); e.stopPropagation() } }
    node.addEventListener('wheel', wheel, { passive: false, capture: true })
    for (const name of ['gesturestart', 'gesturechange', 'gestureend']) node.addEventListener(name, gesture, { passive: false, capture: true })
    node.addEventListener('pointerdown', pointerDown, true); node.addEventListener('pointermove', pointerMove, { passive: false, capture: true })
    win.addEventListener('pointerup', pointerUp); win.addEventListener('pointercancel', pointerUp); node.addEventListener('click', click, true)
    return () => {
      if (frame) win.cancelAnimationFrame(frame)
      node.removeEventListener('wheel', wheel, true)
      for (const name of ['gesturestart', 'gesturechange', 'gestureend']) node.removeEventListener(name, gesture, true)
      node.removeEventListener('pointerdown', pointerDown, true); node.removeEventListener('pointermove', pointerMove, true); win.removeEventListener('pointerup', pointerUp); win.removeEventListener('pointercancel', pointerUp); node.removeEventListener('click', click, true)
    }
  }, [ref])
}
