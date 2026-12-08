import type { CanopyPatternId } from './Cinema2CanopyDomain'
import type { CanopyFixture } from './Cinema2CanopyLayout'
export interface CanopyPatternSample { rest: number; motion: number; glow: number }
export interface CanopyPatternContext { phase: number; symmetry: boolean; skew: number }
const TAU = Math.PI * 2
function shape(pattern: CanopyPatternId, f: CanopyFixture, c: CanopyPatternContext, phase: number): number {
  const a = f.angle, p = TAU * phase / 8
  const lean = c.symmetry ? 0 : .18 * Math.sin(a + p * .25 + c.skew)
  switch (pattern) {
    case 'waterfall': return -.85 * Math.cos(p) + lean
    case 'crosswave': return .85 * Math.sin((c.symmetry ? 2 : 1)*a - p) + lean
    case 'crown': return .62 * Math.cos(a) * Math.cos(p * .5) + lean
    case 'splitWings': return .52 * Math.cos(Math.floor(f.index / 4) * Math.PI / 2 - p) + .16 + lean
    case 'checkerLift': return .68 * Math.cos(p * .5) + .08 * Math.cos(a * 4) + lean
    case 'downpour': {
      const distance = Math.atan2(Math.sin(a - p), Math.cos(a - p))
      return -.34 + .95 * Math.exp(-distance * distance / .45) + lean
    }
  }
}
/** Six deterministic lighting fronts; no per-panel randomness, local timing or geometry deformation. */
export function evaluateCanopyPattern(pattern: CanopyPatternId, fixture: Readonly<CanopyFixture>, context: Readonly<CanopyPatternContext>, out: CanopyPatternSample = { rest: 0, motion: 0, glow: 0 }): CanopyPatternSample {
  out.rest = shape(pattern, fixture, context, 0)
  const live = shape(pattern, fixture, context, Math.max(0, context.phase))
  out.motion = live - out.rest
  out.glow = .5 + live * .5
  return out
}
