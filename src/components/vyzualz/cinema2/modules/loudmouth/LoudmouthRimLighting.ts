import type { LoudmouthLook, LoudmouthPattern } from './LoudmouthPerformance'

export const LOUDMOUTH_RIM_SEGMENTS = 64
const TAU = Math.PI * 2
const pulse = (cycle: number) => Math.max(0, Math.cos(cycle * TAU)) ** 8

/** Physical angular addresses on the hero rim, driven by the existing shared
 * performance phase and resolved musical envelopes. No independent clock. */
export function loudmouthRimLevel(pattern: LoudmouthPattern, segment: number, phase: number, music: Pick<LoudmouthLook, 'bass' | 'kick' | 'snare' | 'high' | 'drop'>) {
  const a = segment / LOUDMOUTH_RIM_SEGMENTS, angle = a * TAU
  let level: number
  switch (pattern) {
    case 'call-response': level = .42 + .52 * Math.max(0, Math.cos(angle) * Math.sin(phase * Math.PI / 2)); break
    case 'cone-cascade': level = .20 + .73 * pulse(a - phase * .24) + .20 * pulse(a - phase * .24 + .18); break
    case 'screen-fold': level = .24 + .70 * Math.abs(Math.sin(angle * 2)) * (.5 + .5 * Math.cos(phase * .8 + Math.cos(angle) * 2)); break
    case 'liquid-circuit': level = .37 + .48 * (.5 + .5 * Math.sin(angle * 3 - phase * .65 + Math.sin(angle * 2 + phase * .3))); break
    case 'crowd-chant': level = .22 + .75 * pulse(phase / 3 - Math.floor(a * 3) / 3); break
    case 'stutter-step': level = .26 + .66 * (.5 + .5 * Math.tanh(Math.sin(phase * TAU + Math.floor(a * 8) * Math.PI / 2) * 3)); break
    case 'open-wide': level = .44 + .50 * Math.max(0, Math.cos(angle * 2 - Math.sin(phase * .55) * Math.PI)); break
    case 'negative-space': level = .035 + .51 * pulse(a + phase * .08) + .20 * pulse(a + phase * .08 + .5); break
  }
  const accent = music.bass * .10 + music.kick * .23 * (.4 + .6 * pulse(a - phase * .24)) + music.snare * .17 * (.5 + .5 * Math.cos(angle * 4)) + music.high * .06 + music.drop * .25
  return Math.max(0, Math.min(1, level + accent))
}
