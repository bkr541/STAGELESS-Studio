import type { Cinema2GravitonPerformance } from './Cinema2GravitonPerformance'
export const gravitSeed = (i: number) => ((i + 1) * .61803398875) % 1
export interface GravitonFieldBounds { x: number; y: number; z: number; cy: number }
/** Analytic routes, no integration drift or wrapping through the hero. Caller supplies a reusable output. */
export function gravitPose(i: number, phase: number, p: Cinema2GravitonPerformance, bounds: GravitonFieldBounds, out: Float64Array) {
  const seed = gravitSeed(i), cohort = i % 3, w = p.weights
  const angle = phase * (1 + cohort * .15) + seed * Math.PI * 2
  const radius = .55 + p.n('fieldRadius', .6) * .75
  const clearance = .24 + p.n('captureDistance', .3) * .6
  const wave = Math.pow(.5 + .5 * Math.sin(phase * 2 - seed * .7), 4)
  let x = 0, y = 0, z = 0
  for (let pattern = 0; pattern < 10; pattern++) {
    const weight = w[pattern]!; if (weight < .00001) continue
    let r = radius, a = angle, depth = 1, offset = 0
    if (pattern === 0) r *= 1 - p.n('attractionStrength', .54) * (.25 + .25 * Math.sin(phase * .7))
    if (pattern === 1) r += wave * p.n('repulsionStrength', .62) * .65
    if (pattern === 3) { r = .28; depth = .4; a += cohort * .5 }
    if (pattern === 4) { r = .22 + .18 * (1 - Math.sin(phase * .4)); a = seed * Math.PI * 2 + Math.sin(phase) * .045 }
    if (pattern === 5) { depth = 1.8; a += Math.sin(phase + seed * 3) * .4; r *= .75 + .25 * Math.cos(phase + seed * 2) }
    if (pattern === 6) { depth = 1.25; a = phase * (cohort === 1 ? -1.15 : 1) + seed * Math.PI * 2 + cohort * 1.1 }
    if (pattern === 7) { offset = Math.sin(phase * .8) * .8; r *= .7 + .25 * Math.cos(phase * .8 + cohort * Math.PI) }
    if (pattern === 8) {
      // Recycle only after fading completely outside the field. Analytic cohort age is transport-bound.
      const age = (phase * .12 + seed) % 1
      r += cohort === 0 ? Math.min(1, age / .75) * 1.8 : 0
    }
    if (pattern === 9) { a = seed * Math.PI * 2 + phase * .18; r *= 1.12; depth = .65 }
    r += (p.kick * .24 + p.drop * .55) * p.n('repulsionStrength', .62) - p.pressure * p.n('attractionStrength', .54) * .22
    r *= .88 + gravitSeed(i * 7 + 31) * .26 + cohort * .12
    const rx = bounds.x + clearance + Math.max(.12, r) * .85
    const ry = bounds.y + clearance + Math.max(.12, r) * .75
    const inclination = (cohort - 1) * (.22 + p.n('inclinationSpread', .42) * .7)
    x += (Math.cos(a) * rx + offset) * weight
    y += (Math.sin(a) * ry + Math.cos(a) * inclination * .4) * weight
    z += (Math.sin(a + inclination) * (bounds.z + .6) * depth * Math.sin(inclination + .35) - .5) * weight
  }
  // Smoothly blended routes must also remain outside the front-facing exclusion ellipse.
  const hx = bounds.x + clearance + .18, hy = bounds.y + clearance + .18
  const norm = Math.hypot(x / hx, y / hy)
  if (norm < 1) { if (norm < .00001) { x = hx; y = 0 } else { x /= norm; y /= norm } }
  const age = (phase * .12 + seed) % 1
  const fade = w[8]! * (cohort === 0 ? Math.max(0, 1 - Math.min(1, age / .12, (1 - age) / .12)) : 0)
  out[0] = x; out[1] = y + bounds.cy; out[2] = Math.max(-3.2, Math.min(1.8, z)); out[3] = 1 - fade
}
