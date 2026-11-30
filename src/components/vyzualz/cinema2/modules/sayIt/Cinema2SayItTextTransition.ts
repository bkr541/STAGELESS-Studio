import type { Cinema2SayItGlyphPose } from './Cinema2SayItMotion'
import { clamp01, scatter, smooth, staggered } from '../Cinema2TextChangeTransition'

/**
 * Typed-text change transitions for the presets built on SAY IT's glyph core. Each preset passes its own style:
 * - `tumble` (SAY IT): the old word tumbles apart, spinning out and away; the new word flies in from scattered and assembles letter by letter.
 * - `sink` (SUBMERGE): the old letters sink and sway down out of view; the new ones rise from below and settle with a buoyant overshoot.
 * - `orbit` (ORBITAL): the old word slides on around the planet; the new word comes around from the other side and lands in place.
 * - `power` (LIVEWIRE): letters fold back off like switches in reading order, then the new letters spring upright one after another. Letters keep their
 *   height above the floor, because LIVEWIRE stands the whole word on its lowest letter.
 */
export type Cinema2SayItTextTransitionStyle = 'tumble' | 'sink' | 'orbit' | 'power'

export const CINEMA2_SAY_IT_TEXT_TRANSITION_SECONDS = 1.4
/** The outgoing word leaves during the first part; the new word arrives over the rest, overlapping so the stage is never empty. */
const LEAVE_END = 0.55
const ARRIVE_START = 0.35
/** Letters never reach scale 0, so the glyph set (and its GPU resources) stays the same for the whole transition. */
const HIDDEN_SCALE = 1e-4

type Pose = Readonly<Cinema2SayItGlyphPose>
type V3 = readonly [number, number, number]

const add = (a: V3, b: V3): [number, number, number] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const backOut = (t: number) => { const c = 1.4; const u = clamp01(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u }

function place(pose: Pose, offset: V3, spin: V3, scale: number, id = pose.id): Pose {
  return Object.freeze({ ...pose, id, position: Object.freeze(add(pose.position, offset)), rotation: Object.freeze(add(pose.rotation, spin)), scale: Math.max(HIDDEN_SCALE, pose.scale * scale) })
}

function leave(pose: Pose, t: number, index: number, style: Cinema2SayItTextTransitionStyle, travel: number): Pose {
  const e = smooth(t)
  const id = `out:${pose.id}`
  switch (style) {
    case 'tumble':
      return place(pose, [scatter(index, 1) * 2.2 * e, (0.6 + scatter(index, 2) * 1.1) * e, scatter(index, 3) * 1.6 * e],
        [scatter(index, 4) * Math.PI * 1.6 * e, scatter(index, 5) * Math.PI * e, scatter(index, 6) * Math.PI * e], 1 - e, id)
    case 'sink':
      return place(pose, [Math.sin(e * Math.PI * 2 + index) * 0.14 * e, -2.4 * e * e, -0.3 * e], [0.55 * e, 0, scatter(index, 7) * 0.5 * e], 1 - e * e, id)
    case 'orbit':
      return place(pose, [travel * e * e, 0, 0], [0, 0, 0], 1 - e, id)
    case 'power':
      return place(pose, [0, 0, -0.15 * e], [-Math.PI * 0.5 * e, 0, 0], 1 - e, id)
  }
}

function arrive(pose: Pose, t: number, index: number, style: Cinema2SayItTextTransitionStyle, travel: number): Pose {
  const e = smooth(t), away = 1 - e
  switch (style) {
    case 'tumble':
      return place(pose, [scatter(index, 11) * 2.4 * away, (scatter(index, 12) * 1.4 - 0.4) * away, (1.2 + scatter(index, 13)) * away],
        [scatter(index, 14) * Math.PI * 1.4 * away, scatter(index, 15) * Math.PI * away, scatter(index, 16) * Math.PI * 0.8 * away], backOut(t))
    case 'sink':
      return place(pose, [Math.sin(t * Math.PI * 2 + index) * 0.1 * away, -2.2 * (1 - backOut(t)), 0], [-0.4 * away, 0, scatter(index, 17) * 0.4 * away], Math.min(1, t * 2.5))
    case 'orbit':
      return place(pose, [-travel * (1 - backOut(t)), 0, 0], [0, 0, 0], e)
    case 'power':
      return place(pose, [0, 0, -0.15 * away], [Math.PI * 0.5 * (1 - backOut(t)), 0, 0], Math.min(1, t * 3))
  }
}

/**
 * The glyph poses for one frame of a text change: every incoming letter, then every outgoing letter (ids prefixed `out:`), each moved by
 * the style. `progress` runs 0 → 1; `width` is the wider of the two words, for the distance ORBITAL slides them.
 */
export function transitionCinema2SayItPoses(
  outgoing: readonly Pose[],
  incoming: readonly Pose[],
  progress: number,
  style: Cinema2SayItTextTransitionStyle,
  width: number,
): readonly Pose[] {
  const leaving = clamp01(progress / LEAVE_END)
  const arriving = clamp01((progress - ARRIVE_START) / (1 - ARRIVE_START))
  const share = style === 'power' ? 0.3 : 0.5
  const travel = Math.max(2.5, width * 1.1)
  // The new word comes first: SAY IT's glyph budget keeps the leading letters, so a long change never drops letters of the message.
  return Object.freeze([
    ...incoming.map((pose, index) => arrive(pose, staggered(arriving, index, incoming.length, share), index, style, travel)),
    ...outgoing.map((pose, index) => leave(pose, staggered(leaving, index, outgoing.length, share), index, style, travel)),
  ])
}
