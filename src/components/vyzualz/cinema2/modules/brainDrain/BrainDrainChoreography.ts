/**
 * The android's body language. It is a malevolent machine gathering power and letting it out: head bowed with the eyes up, a slow coil that
 * shudders as the charge builds, then a violent release, chest out and arms flung wide. It never bounces to the beat. Music drives the same
 * two poses (a build coils it, a drop unleashes it) and hits land as jolts.
 *
 * Each pattern is its own ritual, counted in beats. This file only describes a pose; the scene smooths it and puts it on the rig. Angles are
 * radians, travel is scene units. "L" is the arm on the left of the screen.
 */
import { BRAIN_DRAIN_PATTERNS, type BrainDrainPattern } from './BrainDrainDomain'

export const BRAIN_DRAIN_BODY_KEYS = [
  // Whole body: side to side, rise, lunge toward the camera, turn, hunch forward, lean sideways.
  'sway', 'bob', 'surge', 'yaw', 'pitch', 'roll',
  // Head: chin down (positive) or thrown back, turn, cock to one side.
  'headNod', 'headTurn', 'headTilt',
  // Arms: lift out to the side, swing forward, bend the elbow forward, throw the forearm out, claw the hand.
  'lRaise', 'lSwing', 'lElbow', 'lFlare', 'lWrist', 'rRaise', 'rSwing', 'rElbow', 'rFlare', 'rWrist',
  'lHip', 'rHip', 'knees',
  // Power: how full the charge is, how hard it is pouring out, and how much the frame shudders under it.
  'charge', 'release', 'tremble',
] as const
export type BrainDrainBodyKey = typeof BRAIN_DRAIN_BODY_KEYS[number]
export type BrainDrainBody = Record<BrainDrainBodyKey, number>

export const restBrainDrainBody = (): BrainDrainBody => Object.fromEntries(BRAIN_DRAIN_BODY_KEYS.map(key => [key, 0])) as BrainDrainBody

const PI = Math.PI
const { sin, max, min } = Math
const clamp = (value: number) => max(0, min(1, value))
const smooth = (value: number) => { const x = clamp(value); return x * x * (3 - 2 * x) }
const cycle = (beat: number, beats: number) => ((beat / beats) % 1 + 1) % 1

/** The same value for both arms. */
const arms = (raise: number, swing: number, elbow: number, flare: number, wrist: number): Partial<BrainDrainBody> =>
  ({ lRaise: raise, rRaise: raise, lSwing: swing, rSwing: swing, lElbow: elbow, rElbow: elbow, lFlare: flare, rFlare: flare, lWrist: wrist, rWrist: wrist })
const pose = (values: Partial<BrainDrainBody>): BrainDrainBody => ({ ...restBrainDrainBody(), ...values })

/** Waiting: hunched a little, chin down, hands open at its sides. */
const STANCE = pose({ ...arms(-.19, .01, .63, -.28, .6), headNod: .3, pitch: .1, knees: .1, lHip: .06, rHip: -.03 })
/** Gathering: folded over the reactor, clawed hands cupped around it, elbows out, knees drawn up. */
const COIL = pose({ ...arms(-.13, .3, .89, -1.45, .9), headNod: .4, pitch: .28, bob: -.1, surge: -.14, knees: .42, lHip: .18, rHip: .04, charge: 1, tremble: 1 })
/** Unleashed: chest out, head back, arms flung wide and behind, the whole frame driven at the viewer. */
const BURST = pose({ ...arms(.66, -.46, .2, .34, .9), headNod: -.34, pitch: -.2, bob: .12, surge: .22, lHip: -.06, rHip: -.1, release: 1, tremble: .55 })

const mix = (from: BrainDrainBody, to: BrainDrainBody, amount: number) => {
  if (amount > 0) for (const key of BRAIN_DRAIN_BODY_KEYS) from[key] += (to[key] - from[key]) * amount
  return from
}

/** One charge and release every `beats`: a long climb, a snap, a short hold, then back down. */
export function brainDrainPowerCycle(beat: number, beats: number) {
  const c = cycle(beat, beats)
  if (c < .72) return { charge: smooth(c / .72), release: 0 }
  const snap = smooth((c - .72) / .08)
  return { charge: 1 - snap, release: c < .82 ? snap : 1 - smooth((c - .82) / .18) }
}

/** One pattern's ritual at beat `b`. */
export function brainDrainRitual(pattern: BrainDrainPattern, b: number): BrainDrainBody {
  const out = { ...STANCE }
  const add = (values: Partial<BrainDrainBody>) => { for (const [key, value] of Object.entries(values) as [BrainDrainBodyKey, number][]) out[key] += value }
  const ritual = (beats: number) => { const { charge, release } = brainDrainPowerCycle(b, beats); mix(out, COIL, charge); mix(out, BURST, release) }
  switch (pattern) {
    case 'dormant-circuit': {
      // Brooding: it barely moves, and its head hunts the room well before the body follows.
      add({ headNod: .1, headTurn: .5 * sin(b * PI / 8), headTilt: .12 * sin(b * PI / 16), yaw: .2 * sin(b * PI / 8 - 1), pitch: .03 * sin(b * PI / 4),
        lElbow: .07 * sin(b * PI / 4), rElbow: .07 * sin(b * PI / 4), bob: .05 * sin(b * PI / 8), charge: .2 + .12 * sin(b * PI / 4), tremble: .05 })
      break
    }
    case 'neural-pulse': ritual(8); add({ yaw: .14 * sin(b * PI / 16), headTurn: .1 * sin(b * PI / 8) }); break
    case 'synaptic-cascade': {
      // Summoning: one clawed hand is raised and held toward the viewer, then the other.
      const lift = (offset: number) => { const t = cycle(b - offset, 8) * 2; return t < 1 ? smooth(t / .35) * (1 - smooth((t - .75) / .25)) : 0 }
      const l = lift(0), r = lift(4)
      add({ lRaise: .28 * l, lSwing: .41 * l, lElbow: .37 * l, lFlare: .47 * l, lWrist: .4 * l, rRaise: .28 * r, rSwing: .41 * r, rElbow: .37 * r, rFlare: .47 * r, rWrist: .4 * r,
        headTurn: .34 * (r - l), headTilt: .26 * (l - r), yaw: .3 * (l - r), surge: .16 * (l + r), charge: .35 + .35 * (l + r), tremble: .2 + .25 * (l + r) })
      break
    }
    case 'cortex-bloom': {
      // Ascension: it rises slowly off the coil with its arms spreading, holds above the room, then sinks back.
      const c = cycle(b, 16), rise = smooth(c / .72) * (1 - smooth((c - .86) / .14)), crown = smooth((c - .6) / .14) * (1 - smooth((c - .84) / .14))
      mix(out, COIL, .45 * (1 - rise))
      mix(out, pose({ ...arms(.84, -.08, .42, .5, .8), headNod: -.3, pitch: -.14, bob: .34, surge: .18, charge: 1, tremble: .5 }), rise)
      out.release = .8 * crown
      break
    }
    case 'memory-loop': {
      // Stalking: the head turns first, the torso follows, and the near hand reaches out.
      const look = sin(b * PI / 4), reach = max(0, sin(b * PI / 4 - .5)) ** 2, other = max(0, -sin(b * PI / 4 - .5)) ** 2
      add({ headTurn: .55 * look, yaw: .46 * sin(b * PI / 4 - .8), headTilt: .18 * sin(b * PI / 4 + 1.2), headNod: .06, pitch: .09, sway: .16 * sin(b * PI / 4 - 1.1),
        lSwing: .85 * reach, lElbow: .3 * reach, lRaise: .24 * reach, lWrist: .5 * reach, rSwing: .85 * other, rElbow: .3 * other, rRaise: .24 * other, rWrist: .5 * other,
        surge: .2 * (reach + other), knees: .12, charge: .35, tremble: .15 })
      break
    }
    case 'feedback-spiral': {
      // Torment: it wrenches its arms across itself and tears them apart, the head snapping from side to side.
      ritual(4)
      const snap = sin(b * PI / 2) ** 5
      add({ yaw: .42 * sin(b * PI / 4), roll: .14 * sin(b * PI / 4), headTurn: .42 * snap, headTilt: -.3 * snap, lSwing: .25 * sin(b * PI / 2), rSwing: -.25 * sin(b * PI / 2), tremble: .2 })
      break
    }
    case 'signal-collapse': {
      // Collapse: folded in on itself and shaking, barely holding what it has drawn in.
      const hold = .5 + .5 * sin(b * PI / 4)
      mix(out, COIL, .82 + .18 * hold)
      add({ headTurn: .22 * sin(b * PI / 2) ** 5, roll: .06 * sin(b * PI / 4), pitch: .05 * hold, tremble: .25 * hold })
      break
    }
    case 'reboot': ritual(4); add({ surge: .1 * out.release, lRaise: .06 * out.release, rRaise: .06 * out.release, headNod: -.1 * out.release }); break
  }
  return out
}

/** The blended pattern ritual, taken over by the music. `response` holds the shared 0..1 audio channels. */
export function brainDrainBody(weights: readonly number[], beat: number, response: Readonly<Record<string, number>>): BrainDrainBody {
  const out = restBrainDrainBody(), a = (key: string) => clamp(response[key] ?? 0)
  BRAIN_DRAIN_PATTERNS.forEach(({ value }, i) => {
    const weight = weights[i] ?? 0
    if (!weight) return
    const ritual = brainDrainRitual(value, beat)
    for (const key of BRAIN_DRAIN_BODY_KEYS) out[key] += ritual[key] * weight
  })
  // The track outranks the pattern: a build winds it up, a drop lets everything out.
  const drop = a('drop')
  mix(out, COIL, a('build') * (1 - drop))
  mix(out, BURST, drop)
  // Jolts, not bounces: a hit snaps the head and shakes the frame.
  const kick = a('kick'), snare = a('snare'), downbeat = a('downbeat'), heat = .5 * a('energy') + .5 * a('bass')
  out.headNod += .12 * kick
  out.surge += .07 * kick + .08 * downbeat
  out.pitch += .05 * downbeat
  out.headTilt += .18 * snare
  out.headTurn += .12 * snare
  out.yaw += .18 * a('phrase')
  out.tremble = min(1.4, out.tremble * (.7 + .5 * heat) + .45 * kick + .25 * a('high'))
  out.charge = clamp(out.charge + .2 * heat)
  for (const side of ['l', 'r'] as const) {
    out[`${side}Wrist`] += .45 * snare
    out[`${side}Raise`] = max(-.35, min(.9, out[`${side}Raise`] + .1 * downbeat + .08 * a('mid')))
    out[`${side}Elbow`] = max(0, min(1.45, out[`${side}Elbow`]))
  }
  return out
}

/** Eases the worn pose toward the wanted one. Releases arrive fast; everything else moves with weight. */
export class BrainDrainBodySmoother {
  private pose: BrainDrainBody | null = null
  step(target: BrainDrainBody, seconds: number) {
    if (!this.pose) return this.pose = { ...target }
    const rate = 5 + 13 * clamp(target.release), blend = 1 - Math.exp(-max(0, seconds) * rate)
    for (const key of BRAIN_DRAIN_BODY_KEYS) this.pose[key] += (target[key] - this.pose[key]) * blend
    return this.pose
  }
}
