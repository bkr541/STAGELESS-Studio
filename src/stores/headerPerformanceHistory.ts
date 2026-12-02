import { useSyncExternalStore } from 'react'

/**
 * A rolling 30-second record of the header's render and CPU readings, for the sparklines in the RENDER / FPS and QUALITY / CPU
 * popovers. The header records into it while it is mounted; the popovers only read it. Snapshots are immutable, so React sees
 * every change. Nothing is stored beyond the window, and nothing is persisted.
 */
export const HEADER_HISTORY_WINDOW_MS = 30_000
/** Readings closer together than this are dropped, which bounds the buffer (about 150 points a series). */
const MIN_GAP_MS = 200

export interface HeaderHistoryPoint { readonly t: number; readonly v: number }
export interface HeaderPerformanceHistory {
  readonly fps: readonly HeaderHistoryPoint[]
  readonly frameMs: readonly HeaderHistoryPoint[]
  readonly cpu: readonly HeaderHistoryPoint[]
}
export interface HeaderHistorySummary { readonly count: number; readonly average: number; readonly min: number; readonly max: number }

const EMPTY: HeaderPerformanceHistory = Object.freeze({ fps: [], frameMs: [], cpu: [] })
let snapshot: HeaderPerformanceHistory = EMPTY
const listeners = new Set<() => void>()

function append(series: readonly HeaderHistoryPoint[], value: number | null | undefined, now: number): readonly HeaderHistoryPoint[] {
  const cutoff = now - HEADER_HISTORY_WINDOW_MS
  const kept = series.length && series[0]!.t < cutoff ? series.filter(point => point.t >= cutoff) : series
  if (value == null || !Number.isFinite(value) || !Number.isFinite(now)) return kept
  const last = kept[kept.length - 1]
  if (last && now - last.t < MIN_GAP_MS) return kept
  return [...kept, { t: now, v: value }]
}

function publish(next: HeaderPerformanceHistory): void {
  snapshot = next
  for (const listener of [...listeners]) listener()
}

/** Records the current frame rate and frame time (null = not measured yet). */
export function recordHeaderRender(fps: number | null, frameMs: number | null, now: number = Date.now()): void {
  const next = { fps: append(snapshot.fps, fps, now), frameMs: append(snapshot.frameMs, frameMs, now), cpu: snapshot.cpu }
  if (next.fps !== snapshot.fps || next.frameMs !== snapshot.frameMs) publish(next)
}

/** Records the whole-app CPU percentage (0 to 100). */
export function recordHeaderCpu(percent: number, now: number = Date.now()): void {
  const cpu = append(snapshot.cpu, percent, now)
  if (cpu !== snapshot.cpu) publish({ ...snapshot, cpu })
}

export function getHeaderPerformanceHistory(): HeaderPerformanceHistory { return snapshot }
export function subscribeHeaderPerformanceHistory(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function useHeaderPerformanceHistory(): HeaderPerformanceHistory {
  return useSyncExternalStore(subscribeHeaderPerformanceHistory, getHeaderPerformanceHistory, getHeaderPerformanceHistory)
}
export function resetHeaderPerformanceHistory(): void { publish(EMPTY) }

/** Average, lowest and highest of the points still inside the window at `now`; null when there are none. */
export function summarizeHeaderHistory(points: readonly HeaderHistoryPoint[], now: number = Date.now()): HeaderHistorySummary | null {
  const cutoff = now - HEADER_HISTORY_WINDOW_MS
  let count = 0, sum = 0, min = Infinity, max = -Infinity
  for (const point of points) {
    if (point.t < cutoff) continue
    count++; sum += point.v; if (point.v < min) min = point.v; if (point.v > max) max = point.v
  }
  return count ? { count, average: sum / count, min, max } : null
}
