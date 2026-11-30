import type * as Three from 'three'
import { Cinema2TextChangeTracker, smooth } from '../Cinema2TextChangeTransition'

/**
 * The 512 × 128 text raster shown on the OVERDRIVE / LIMIT BREAK spherical LED display.
 * A typed change rolls across the display like an LED board (Settings → Transitions → Animate text changes):
 * - `up` (OVERDRIVE): the old message scrolls up and off while the new one rises into view from below;
 * - `left` (LIMIT BREAK): a ticker, with the old message running off to the left as the new one runs in from the right.
 */
export type OverdriveTextRoll = 'up' | 'left'
export const OVERDRIVE_TEXT_CHANGE_SECONDS = 1

const WIDTH = 512, HEIGHT = 128

export class OverdriveDisplayText {
  private readonly changes = new Cinema2TextChangeTracker<string>(OVERDRIVE_TEXT_CHANGE_SECONDS)
  private paintedKey: string | null = null

  constructor(private readonly roll: OverdriveTextRoll) {}

  /** Repaints the texture only when what it shows changes: once per text, and once per pixel of travel while a change rolls. */
  update(texture: Three.DataTexture, text: string, clockSec: number, animate: boolean): void {
    const change = this.changes.update(text, text, clockSec, animate)
    const travel = change ? Math.round(smooth(change.progress) * (this.roll === 'up' ? HEIGHT : WIDTH)) : 0
    const key = change ? `${change.from}\u0000${text}\u0000${travel}` : text
    if (key === this.paintedKey) return
    this.paintedKey = key
    if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT
    const c = canvas.getContext('2d'); if (!c) return
    c.fillStyle = '#000'; c.fillRect(0, 0, WIDTH, HEIGHT)
    c.font = 'bold 86px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'
    const draw = (value: string, dx: number, dy: number) => c.fillText(value.slice(0, 40), WIDTH / 2 + dx, HEIGHT / 2 + dy, 490)
    if (!change) draw(text, 0, 0)
    else if (this.roll === 'up') { draw(change.from, 0, -travel); draw(text, 0, HEIGHT - travel) }
    else { draw(change.from, -travel, 0); draw(text, WIDTH - travel, 0) }
    const d = c.getImageData(0, 0, WIDTH, HEIGHT).data, out = texture.image.data as Uint8Array
    for (let y = 0; y < HEIGHT; y++) out.set(d.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), (HEIGHT - 1 - y) * WIDTH * 4)
    texture.needsUpdate = true
  }
}
