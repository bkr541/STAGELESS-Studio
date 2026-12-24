import { LIL_BOY_PATTERNS, type LilBoyPattern } from './LilBoyPatterns'

export type LilBoyTauntKind = 'stare' | 'rush' | 'peekaboo' | 'headbutt'
/** Which patterns fly LIL BOY into the lens, and how many beats after the pattern starts. Redline charges at once, on the drop. */
export const LIL_BOY_TAUNTS: Readonly<Partial<Record<LilBoyPattern, { readonly kind: LilBoyTauntKind; readonly first: number }>>> = {
  'lock-on': { kind: 'stare', first: 8 }, redline: { kind: 'rush', first: 0 }, patrol: { kind: 'peekaboo', first: 8 }, overload: { kind: 'headbutt', first: 8 },
}
/** A taunt lasts two bars and returns every eight while its pattern holds. */
export const LIL_BOY_TAUNT_BEATS = 8
export const LIL_BOY_TAUNT_EVERY = 32
/** Distance from the lens to the face at the closest point of a held taunt, in metres. */
export const LIL_BOY_TAUNT_DISTANCE = 2.3

export interface LilBoyTaunt {
  /** 0 at its usual station, 1 at the lens. */
  approach: number
  /** 1 while hidden below the frame. */
  duck: number
  /** Extra metres toward the lens (negative pulls back). */
  lunge: number
  /** Cocked head, radians. */
  tilt: number
  /** 0..1 closure of one eyelid. */
  wink: number
  /** 0..1 angry brows. */
  scowl: number
  /** 0..1 jaw drop. */
  chomp: number
  /** 0..1 shake of the view. */
  jolt: number
}
export const LIL_BOY_NO_TAUNT: Readonly<LilBoyTaunt> = Object.freeze({ approach: 0, duck: 0, lunge: 0, tilt: 0, wink: 0, scowl: 0, chomp: 0, jolt: 0 })

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const ease = (from: number, to: number, t: number) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x) }
/** A rounded rise and fall between two beats. */
const bump = (from: number, to: number, t: number) => t <= from || t >= to ? 0 : Math.sin(Math.PI * (t - from) / (to - from)) ** 2

/** The authored taunt `t` beats after it begins. Pure: pause holds it and every replay matches. */
export function lilBoyTaunt(kind: LilBoyTauntKind, t: number): LilBoyTaunt {
  const pose = { ...LIL_BOY_NO_TAUNT }
  if (!(t >= 0 && t < LIL_BOY_TAUNT_BEATS)) return pose
  const leave = 1 - ease(6, 8, t)
  switch (kind) {
    case 'stare': // A slow creep, a cocked head and one wink.
      pose.approach = ease(0, 4, t) * (1 - ease(6.5, 8, t))
      pose.tilt = .24 * ease(2.5, 4, t) * (1 - ease(6, 7, t))
      pose.wink = ease(4.5, 4.75, t) * (1 - ease(5.4, 5.65, t))
      pose.scowl = .8 * pose.approach
      break
    case 'rush': { // Charges, then chomps on every beat.
      pose.approach = ease(0, 1, t) * leave
      const bite = t >= 1 && t < 6 ? Math.exp(-(t % 1) * 4) : 0
      pose.chomp = bite; pose.lunge = .35 * bite; pose.jolt = .5 * bite; pose.scowl = pose.approach
      break
    }
    case 'peekaboo': // Sinks out of sight under the lens, pops up into it and winks.
      pose.approach = ease(0, 1.5, t) * leave
      pose.duck = ease(0, 1.2, t) * (1 - ease(3, 3.35, t))
      pose.lunge = .3 * bump(3.1, 3.9, t)
      pose.tilt = .18 * Math.sin((t - 3.4) * Math.PI) * ease(3.4, 3.8, t) * leave
      pose.wink = ease(5, 5.2, t) * (1 - ease(5.7, 5.9, t))
      break
    case 'headbutt': // Draws back and knocks on the glass twice.
      pose.approach = .95 * ease(0, 2, t) * (1 - ease(6.5, 8, t))
      for (const hit of [3, 5]) {
        const x = t - hit
        pose.lunge += .85 * bump(-.2, .5, x) - .4 * bump(-.9, -.1, x)
        if (x >= 0) pose.jolt = Math.max(pose.jolt, Math.exp(-x * 5) * ease(0, .08, x))
      }
      pose.scowl = pose.approach
      break
  }
  return pose
}

/** Beats since the most recent taunt of `pattern` began, given when that pattern took over; null when it has none running. */
export function lilBoyTauntTime(pattern: LilBoyPattern, phase: number, since: number): number | null {
  const taunt = LIL_BOY_TAUNTS[pattern]
  if (!taunt) return null
  // Scheduled taunts start on a bar of the shared phase; the drop charge starts the moment its pattern does.
  const start = taunt.first === 0 ? since : Math.round(since / 4) * 4 + taunt.first
  if (phase < start) return null
  const t = (phase - start) % LIL_BOY_TAUNT_EVERY
  return t < LIL_BOY_TAUNT_BEATS ? t : null
}

/** The blend across whichever patterns are cross-fading, so a pattern change eases the character home. */
export function lilBoyTauntBlend(weights: readonly number[], phase: number, since: (pattern: LilBoyPattern) => number): LilBoyTaunt {
  const result = { ...LIL_BOY_NO_TAUNT }
  LIL_BOY_PATTERNS.forEach(({ value }, i) => {
    const weight = weights[i] ?? 0, t = weight > 0 ? lilBoyTauntTime(value, phase, since(value)) : null
    if (t === null) return
    const pose = lilBoyTaunt(LIL_BOY_TAUNTS[value]!.kind, t)
    for (const key of Object.keys(result) as (keyof LilBoyTaunt)[]) result[key] += pose[key] * weight
  })
  return result
}
