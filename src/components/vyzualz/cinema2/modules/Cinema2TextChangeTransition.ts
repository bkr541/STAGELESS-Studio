/**
 * Typed-text change transitions (System Settings → Transitions → Animate text changes).
 *
 * Each typed-text preset designs its own transition; this file only supplies the shared timing: it notices when the committed text changes, keeps the
 * outgoing text while the change plays, and reports progress on the wall clock, so a change typed while the music is paused still completes.
 * The first text a renderer sees (preset load, restore) and any change made with animation off appear at once.
 */
import type { Cinema2ModuleFrameReadContext } from './Cinema2ModuleContracts'

export interface Cinema2TextChange<T> {
  readonly from: T
  readonly to: T
  /** 0 → 1 across the transition. */
  readonly progress: number
}

/**
 * The clock text changes run on: the frame timestamp, which keeps advancing while the music is stopped or paused (the runtime's `elapsedTimeSec`
 * holds still then, which would freeze a change typed between songs).
 */
export function cinema2TextClockSec(frame: Readonly<Pick<Cinema2ModuleFrameReadContext, 'timestampMs'>>): number {
  return frame.timestampMs / 1000
}

/** Whether the host asked for text changes to animate. Hosts that predate the setting (tests, isolated previews) change text at once. */
export function cinema2TextTransitionsEnabled(frame: Readonly<Pick<Cinema2ModuleFrameReadContext, 'transport'>> | null | undefined): boolean {
  return frame?.transport?.textTransitions === true
}

export class Cinema2TextChangeTracker<T> {
  private key: string | null = null
  private current: T | null = null
  private change: { from: T; start: number } | null = null

  constructor(private readonly durationSec: number) {}

  /**
   * `key` identifies the text alone; `value` is what the renderer draws for it (a layout, a string). Styling edits that keep the key flow into the
   * incoming value without restarting the change. A second change during a change starts from the text that was arriving.
   */
  update(key: string, value: T, timeSec: number, animate: boolean): Cinema2TextChange<T> | null {
    if (key !== this.key) {
      this.change = this.key !== null && animate && this.current !== null ? { from: this.current, start: timeSec } : null
      this.key = key
    }
    this.current = value
    if (!this.change) return null
    const progress = (timeSec - this.change.start) / this.durationSec
    if (!(progress >= 0 && progress < 1) || !animate) { this.change = null; return null }
    return { from: this.change.from, to: value, progress }
  }

  /** Forget the shown text, so the next text appears at once (a context restore, a new runtime). */
  reset(): void {
    this.key = null
    this.current = null
    this.change = null
  }
}

export const clamp01 = (value: number) => value < 0 ? 0 : value > 1 ? 1 : value
export const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t) }

/**
 * Local progress of item `index` of `count` when items start one after another across `window` (0 → 1) and each takes `share` of that window.
 * With one item it simply spans the window.
 */
export function staggered(progress: number, index: number, count: number, share = 0.45): number {
  if (count <= 1) return clamp01(progress)
  const start = (1 - share) * (index / (count - 1))
  return clamp01((progress - start) / share)
}

/** A fixed pseudo-random value in [-1, 1] for an item, so a transition looks the same every time it plays. */
export function scatter(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}
