import type { SharedPerformanceContext } from '../../../../features/performanceCore'

/**
 * How fast a free-running CANVAS scene moves with BPM Sync on, as a multiple of its authored speed (120 BPM).
 * 1 when the track has no usable beat grid, so the scene keeps moving as it does with the toggle off.
 */
export function resolveCanvasTempoRate(context: SharedPerformanceContext | null): number {
  if (!context?.capabilities.beatGrid || context.confidence.grid <= .15 || !(context.bpm > 0)) return 1
  return Math.min(2, Math.max(.5, context.bpm / 120))
}
