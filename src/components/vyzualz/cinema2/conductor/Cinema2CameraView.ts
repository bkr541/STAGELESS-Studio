import { Cinema2MoodChooser, type Cinema2MoodFrame } from './Cinema2MoodConductor'
import type { Cinema2CameraViewFeel } from './Cinema2MoodPolicy'

export interface Cinema2CameraViewInput {
  /** The user's saved Camera View (never written to). */
  readonly saved: string
  /** The views the preset can show (its authored rigs). A listed view that is not one of these is ignored. */
  readonly available: ReadonlySet<string>
  /** The views that suit each feel, from the Camera View's `autoCameraViews` metadata. */
  readonly views: Readonly<Record<Cinema2CameraViewFeel, readonly string[]>>
  /** The preset's Auto Performance toggle. */
  readonly autoPerformance: boolean
  readonly mood: Readonly<Cinema2MoodFrame> | null | undefined
  readonly deltaTimeSec: number
  /** What makes the choice repeatable: the track. */
  readonly seed: string
}

export interface Cinema2CameraViewState {
  readonly view: string
  /** True while the music, not the saved value, is choosing. */
  readonly automatic: boolean
  /** The feel the current view was chosen for, for the Inspector tooltip. */
  readonly reason: Cinema2CameraViewFeel | null
}

/** Seconds a view is held before the next musical boundary may change it. Longer than a pattern, since a camera cut is a bigger event. */
export const CINEMA2_CAMERA_VIEW_MIN_HOLD_SEC = 10

/**
 * "Auto Performance chooses the Camera View". With the toggle on and a mood (a track with evidence), the music picks among the views the preset
 * authored for the passage's feel, only on a musical boundary (a drop, a section change, a phrase), holding each at least
 * `CINEMA2_CAMERA_VIEW_MIN_HOLD_SEC`, never repeating the current view while another suits, and the same track always gives the same show. With the
 * toggle off, or no mood, the result is exactly the saved view. Switching toggle or track starts from the saved view again.
 */
export class Cinema2CameraViewResolver {
  private chooser: Cinema2MoodChooser<string> | null = null
  private chooserViews: string | null = null
  private current: string | null = null
  private reason: Cinema2CameraViewFeel | null = null
  private seed: string | null = null
  private state: Readonly<Cinema2CameraViewState> | null = null

  update(input: Readonly<Cinema2CameraViewInput>): Readonly<Cinema2CameraViewState> {
    const filtered = Object.fromEntries((Object.keys(input.views) as Cinema2CameraViewFeel[]).map(feel => [feel, input.views[feel].filter(view => input.available.has(view))])) as Record<Cinema2CameraViewFeel, string[]>
    const key = JSON.stringify(filtered)
    if (!this.chooser || this.chooserViews !== key) {
      this.chooser = new Cinema2MoodChooser<string>({ options: filtered, minHoldSec: CINEMA2_CAMERA_VIEW_MIN_HOLD_SEC })
      this.chooserViews = key
    }
    // Off, or a different track: the saved view stands and the music starts again from it.
    if (!input.autoPerformance || input.seed !== this.seed) {
      this.chooser.reset(); this.current = null; this.reason = null; this.seed = input.seed
    }
    if (!input.autoPerformance) {
      this.state = Object.freeze({ view: input.saved, automatic: false, reason: null })
      return this.state
    }
    // Without a mood (a pause, a silent stop) the last choice is held; it never snaps back to the saved view mid-show.
    if (this.current === null || !input.available.has(this.current)) this.current = input.saved
    const next = this.chooser.update(input.mood ?? null, this.current, input.deltaTimeSec, input.seed)
    if (next && input.available.has(next)) { this.current = next; this.reason = input.mood!.feel }
    this.state = Object.freeze({ view: this.current, automatic: this.reason !== null, reason: this.reason })
    return this.state
  }

  /** The last resolved state, or null before the first update. */
  get snapshot(): Readonly<Cinema2CameraViewState> | null { return this.state }

  reset(): void { this.chooser?.reset(); this.current = null; this.reason = null; this.seed = null; this.state = null }
}
